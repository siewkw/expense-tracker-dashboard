import { useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { Button, Card, PageHeader } from '../components/ui';
import { downloadTextFile, toCsv, toExcelHtml, type CsvRow } from '../lib/csv';
import { supabase } from '../lib/supabase';
import { useAuth } from '../providers/AuthProvider';
import { useLanguage } from '../providers/LanguageProvider';

export function ExportTransactions() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState('');

  async function exportRows(format: 'csv' | 'excel') {
    if (!user || exporting) return;
    setMessage('');
    setExporting(true);
    const allRows: CsvRow[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await supabase
        .from('transactions')
        .select('occurred_on,type,amount,category,merchant,payment_method,notes,tags')
        .eq('user_id', user.id)
        .order('occurred_on', { ascending: false })
        .range(offset, offset + 999);

      if (error) {
        setMessage(`Export failed. ${error.message}`);
        setExporting(false);
        return;
      }

      const batch = data ?? [];
      allRows.push(
        ...batch.map((transaction) => ({
          date: transaction.occurred_on,
          type: transaction.type,
          amount: String(transaction.amount),
          category: transaction.category,
          merchant: transaction.merchant ?? '',
          payment_method: transaction.payment_method ?? '',
          notes: transaction.notes ?? '',
          tags: transaction.tags.join('|'),
        })),
      );
      if (batch.length < 1000) break;
    }

    setExporting(false);
    if (allRows.length === 0) {
      setMessage('No transactions available to export.');
      return;
    }

    if (format === 'csv') {
      downloadTextFile('finance-transactions.csv', toCsv(allRows), 'text/csv;charset=utf-8');
      return;
    }

    downloadTextFile('finance-transactions.xls', toExcelHtml(allRows), 'application/vnd.ms-excel;charset=utf-8');
  }

  return (
    <>
      <PageHeader title="Export" description="Download your transactions as CSV or an Excel-compatible file." />
      {message ? <p role="status" className="mb-4 rounded-md bg-brand-50 px-3 py-2 text-sm text-brand-700">{t(message)}</p> : null}
      <Card>
        <div className="grid max-w-sm gap-3">
          <Button type="button" className="min-h-11" onClick={() => exportRows('csv')} disabled={exporting}>
            <Download size={16} />
            {t(exporting ? 'Preparing...' : 'Export CSV')}
          </Button>
          <Button type="button" className="min-h-11 bg-slate-700 hover:bg-slate-800" onClick={() => exportRows('excel')} disabled={exporting}>
            <FileSpreadsheet size={16} />
            {t(exporting ? 'Preparing...' : 'Export Excel')}
          </Button>
        </div>
      </Card>
    </>
  );
}
