// Quote every cell that needs it, and defuse cells a spreadsheet would run as a formula.
function cell(value) {
  let s = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

// the BOM makes Excel open the file as UTF-8
export const toCsv = (headers, rows) => `﻿${[headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
