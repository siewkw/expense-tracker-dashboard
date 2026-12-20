import { useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { Button, Card, PageHeader } from '../components/ui';
import { downloadTextFile, toCsv, toExcelHtml, type CsvRow } from '../lib/csv';
import { readAllLedger } from '../lib/ledger';
import { exportEntry } from '../lib/refunds';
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
    const { data, error } = await readAllLedger(user.id);
    setExporting(false);
    if (error) {
      setMessage(`Export failed. ${error.message}`);
      return;
    }
    const allRows: CsvRow[] = data.map(exportEntry);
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
