import { CalendarDays, ChevronDown } from 'lucide-react';
import { Field, Input } from './ui';
import { TravelReportingToggle } from './TravelReportingToggle';

type PeriodProps = {
  startDate: string;
  endDate: string;
  setStartDate: (date: string) => void;
  setEndDate: (date: string) => void;
  includeTravelExpenses: boolean;
  setIncludeTravelExpenses: (include: boolean) => void;
};

function shortDate(date: string) {
  return date ? new Date(`${date}T00:00:00`).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: '2-digit' }) : '…';
}

export function PeriodPicker({ startDate, endDate, setStartDate, setEndDate, includeTravelExpenses, setIncludeTravelExpenses }: PeriodProps) {
  return (
    <details className="period-picker">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-white px-3 text-xs font-semibold">
        <CalendarDays size={16} className="text-brand-600" />
        <span className="sr-only">Date range</span>
        {shortDate(startDate)} – {shortDate(endDate)}
        <ChevronDown size={15} />
      </summary>
      <div className="period-controls mt-3 grid max-w-sm gap-3">
        <div className="period-dates grid grid-cols-2 gap-3">
          <Field label="From"><Input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></Field>
          <Field label="To"><Input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} /></Field>
        </div>
        <TravelReportingToggle checked={includeTravelExpenses} onChange={setIncludeTravelExpenses} />
      </div>
    </details>
  );
}
