// Desktop month controls zero-fill the year while it is being typed.
export function isCompleteMonth(value: string) {
  return /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value);
}

export function daysInMonth(dateString: string) {
  const [year, month] = dateString.split('-').map(Number);
  if (month === 2) {
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    return leap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function monthRange(value: string) {
  if (!isCompleteMonth(value)) return null;
  return { start: `${value}-01`, end: `${value}-${daysInMonth(value)}` };
}

export function nextMonthStart(value: string) {
  if (!isCompleteMonth(value) || value === '9999-12') return null;
  const [year, month] = value.split('-').map(Number);
  return month === 12
    ? `${year + 1}-01-01`
    : `${year}-${String(month + 1).padStart(2, '0')}-01`;
}
