/* global __dirname, process, console, setTimeout */
// Run only against a disposable local cluster. See docs/refunds.md.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const { Client } = require('pg');

async function connect(database) {
  const client = new Client({ host: '127.0.0.1', port: 54931, database, user: 'postgres', ssl: false });
  await client.connect();
  return client;
}

async function asUser(db, id) {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
  await db.query('set role authenticated');
}

async function run() {
  assert.equal(process.env.DISPOSABLE_REFUND_TEST, 'yes');
  const name = 'refundtest' + Date.now();
  const admin = await connect('postgres');
  await admin.query('create database ' + name);
  await admin.end();
  const db = await connect(name);
  const other = await connect(name);
  const q = (sql, params) => db.query(sql, params);
  const one = async (sql, params) => (await q(sql, params)).rows[0];
  const alice = randomUUID(), bob = randomUUID(), purchase = randomUUID(), race = randomUUID();
  try {
    await q(`do $$ begin
      if not exists (select from pg_roles where rolname='authenticated') then
        create role authenticated; create role anon; create role service_role bypassrls;
      end if;
    end $$;
    create schema auth;
    create table auth.users(id uuid primary key, raw_user_meta_data jsonb default '{}', email text);
    create function auth.uid() returns uuid language sql stable as
      $$select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
    grant usage on schema auth to authenticated, anon;
    alter default privileges in schema public grant all on tables to authenticated, anon;`);
    const dir = join(__dirname, '../supabase/migrations');
    const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
    const migrate = filename => q(readFileSync(join(dir, filename), 'utf8'));
    for (const filename of files) {
      if (filename.includes('linked_expense_refunds')) break;
      await migrate(filename);
    }
    await q('insert into auth.users(id) values ($1),($2)', [alice, bob]);
    await q(`insert into transactions(id, user_id, occurred_on, amount, category)
      values ($1,$2,'2025-01-29',100.01,'Books'), ($3,$2,'2025-03-01',10,'Race')`, [purchase, alice, race]);
    await q(`insert into transactions(user_id, occurred_on, amount, category, type)
      values ($1,'2025-02-02',10,'Books','expense'), ($1,'2025-02-02',60,'Food','expense'),
      ($1,'2025-02-01',1000,'Income','income'), ($1,'2025-02-01',40,'Hidden','expense'),
      ($1,'2025-02-01',500,'Credit Card Repayment','expense'), ($1,'2025-02-01',10,'Transfer','transfer'),
      ($2,'2025-02-02',900,'Other','expense')`, [alice, bob]);
    const original = await one('select * from transactions where id=$1', [purchase]);
    await migrate(files.find(f => f.includes('linked_expense_refunds')));
    await q("insert into categories(user_id,name,color,exclude_from_dashboard) values ($1,'Hidden','#000000',true)", [alice]);
    const trip = (await one(`insert into trips(user_id,name,destination,start_date,end_date,total_budget,
      home_currency,destination_currency,default_exchange_rate)
      values ($1,'Test','Test','2025-02-01','2025-02-02',300,'MYR','USD',4) returning id`, [alice])).id;
    const abroad = (await one(`insert into transactions(user_id,occurred_on,amount,category,trip_id,
      original_amount,original_currency,exchange_rate,home_currency_amount)
      values ($1,'2025-02-01',100,'Flight',$2,25,'USD',4,100) returning id`, [alice, trip])).id;
    await q('set role anon');
    await assert.rejects(q('select * from transaction_ledger'), { code: '42501' });
    await assert.rejects(q('select * from expense_refunds'), { code: '42501' });
    await asUser(db, alice);
    await asUser(other, bob);
    const insert = `insert into expense_refunds(transaction_id,amount,refunded_on,request_id)
      values ($1,$2,$3,$4) returning id`;
    const add = (id, amount, date = '2025-02-02', request = randomUUID()) => q(insert, [id, amount, date, request]);
    const fail = (promise, code = '23514') => assert.rejects(promise, { code });
    const idFor = async category => (await one('select id from transactions where category=$1', [category])).id;
    for (const value of ['0', '-1', '0.001', 'NaN', 'Infinity', '100.02']) await fail(add(purchase, value));
    for (const date of ['2025-01-28','2999-01-01']) await fail(add(purchase, 1, date));
    for (const category of ['Income','Transfer','Credit Card Repayment']) await fail(add(await idFor(category), 1));
    await fail(other.query(insert, [purchase, 1, '2025-02-02', randomUUID()]));
    await fail(q('insert into expense_refunds(user_id) values ($1)', [bob]), '42501');
    const request = randomUUID();
    await add(purchase, 10, '2025-01-29', request);
    await fail(add(purchase, 10, '2025-01-29', request), '23505');
    await add(purchase, 30.01);
    await add(purchase, 60, '2025-02-03');
    await fail(add(purchase, 0.01));
    await add(abroad, 25);
    await add(await idFor('Hidden'), 5);
    await add(await idFor('Food'), 10);
    await fail(q('update expense_refunds set amount=0.01'), '42501');
    assert.equal((await other.query('select * from expense_refunds')).rowCount, 0);
    assert.equal((await other.query('delete from expense_refunds')).rowCount, 0);
    assert.equal((await other.query('select * from transaction_ledger')).rowCount, 1);
    for (const edit of ["amount=200","type='income'","occurred_on='2025-02-04'","category='Other'"]) {
      await fail(q('update transactions set ' + edit + ' where id=$1', [purchase]));
    }
    await fail(q('delete from transactions where id=$1', [purchase]), '23503');
    assert.deepEqual(await one('select * from transactions where id=$1', [purchase]), original);
    const period = async (start, end, spending, income, travel = false, dashboard = true) => {
      const rpc = dashboard ? 'get_dashboard' : 'get_transaction';
      const args = [start, end, travel];
      const result = await one('select * from ' + rpc + '_period_summary($1,$2,$3)', args);
      assert.deepEqual([+result.spending, +result.income], [spending, income]);
      for (const kind of ['daily', 'category']) {
        const totals = await one('select sum(spending) as spent from ' + rpc + '_' + kind + '_summary($1,$2,$3)', args);
        assert.equal(+totals.spent, spending);
      }
      console.log(rpc, args, result);
    };
    await period('2025-01-29','2025-01-29',90.01,0);
    await period('2025-02-02','2025-02-02',29.99,0);
    await period('2025-02-03','2025-02-03',-60,0);
    await period('2025-02-01','2025-02-28',-30.01,1000);
    await period('2025-02-01','2025-02-28',44.99,1000,true);
    await period('2025-02-01','2025-02-28',4.99,1000,false,false);
    await period('2025-02-01','2025-02-28',79.99,1000,true,false);
    await period('2025-01-01','2025-02-28',60,1000);
    const cats = await q("select * from get_dashboard_category_summary('2025-02-01','2025-02-28')");
    assert.deepEqual(cats.rows.map(row => [row.category, +row.spending]), [['Food',50],['Books',-80.01]]);
    const history = await one('select refunds from transaction_ledger where id=$1', [purchase]);
    assert.deepEqual(history.refunds.map(r => r.amount), [60,30.01,10]);
    assert.equal(+(await one('select sum(home_currency_amount) as net from transaction_ledger where trip_id=$1',[trip])).net,75);
    assert.equal(+(await one("select current_spending from get_spending_anomalies('2025-02-01','2025-02-28') where category='Food'")).current_spending,50);
    await fail(q(`insert into expense_refunds(transaction_id,amount,refunded_on,request_id) values
      ($1,6,'2025-03-01',gen_random_uuid()),($1,5,'2025-03-01',gen_random_uuid())`, [race]));
    await asUser(other, alice);
    await q('begin');
    await add(race, 7, '2025-03-01');
    const pending = fail(other.query(insert, [race, 5, '2025-03-01', randomUUID()]));
    const wait = async () => {
      for (let i = 0; i < 100; i++) {
        if ((await one('select pg_backend_pid() = any(pg_blocking_pids($1)) as blocked', [other.processID])).blocked) return;
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      assert.fail('Second session did not block on the purchase');
    };
    await wait();
    await q('commit');
    await pending;
    await q('begin');
    await add(race, 3, '2025-03-01');
    const edit = fail(other.query('update transactions set amount=8 where id=$1', [race]));
    await wait();
    await q('commit');
    await edit;
    await period('2025-03-01','2025-03-01',0,0);
    assert.equal((await q('delete from expense_refunds where transaction_id=$1', [race])).rowCount, 2);
    await period('2025-03-01','2025-03-01',10,0);
    await q("update transactions set amount=9 where id=$1", [race]);
    await period('2025-03-01','2025-03-01',9,0);
    console.log('PASS ownership, exact cents, signed periods, history, edits, deletion, race and correction');
  } finally {
    await db.end();
    await other.end();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
