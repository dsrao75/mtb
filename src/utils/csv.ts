/**
 * CSV export with spreadsheet formula-injection protection (SEC-02, MT-06).
 * Any cell that a spreadsheet might evaluate (leading = + - @ tab or CR) is
 * prefixed with a single quote; every cell is quoted and inner quotes doubled.
 */
export function csvCell(value: string | number | null | undefined): string {
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '""';
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function toCsv(rows: (string | number | null | undefined)[][]): string {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
