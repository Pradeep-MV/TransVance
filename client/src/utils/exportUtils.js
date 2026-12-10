import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export const exportToExcel = ({ filename, sheetName = 'Report', columns, rows }) => {
  const formattedRows = rows.map((row) => {
    const obj = {};
    for (const col of columns) {
      obj[col] = row[col] ?? '';
    }
    return obj;
  });

  const worksheet = XLSX.utils.json_to_sheet(formattedRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, `${filename}.xlsx`);
};

export const exportToPDF = ({ title, subtitle = '', filename, columns, rows }) => {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });

  doc.setFontSize(15);
  doc.setTextColor(15, 41, 74);
  doc.text('TransVance Logistics Pvt. Ltd.', 14, 15);

  doc.setFontSize(12);
  doc.setTextColor(30, 41, 59);
  doc.text(title, 14, 23);

  if (subtitle) {
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(subtitle, 14, 29);
  }

  const body = rows.map((row) => columns.map((col) => String(row[col] ?? '')));

  autoTable(doc, {
    head: [columns],
    body,
    startY: subtitle ? 34 : 28,
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 41, 74], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(`${filename}.pdf`);
};

const escapeHtml = (str) =>
  String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export const printTabularReport = ({ title, subtitle = '', columns, rows }) => {
  const win = window.open('', '_blank', 'width=1000,height=720');
  if (!win) return false;

  const ths = columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
  const trs = rows
    .map((r) => `<tr>${columns.map((c) => `<td>${escapeHtml(r[c] ?? '')}</td>`).join('')}</tr>`)
    .join('');

  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>${escapeHtml(title)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
          .hdr { border-bottom: 2px solid #0f294a; padding-bottom: 10px; margin-bottom: 16px; }
          h2 { margin: 0; color: #0f294a; }
          .sub { font-size: 12px; color: #475569; margin-top: 4px; }
          table { width: 100%; border-collapse: collapse; margin-top: 12px; }
          th, td { border: 1px solid #cbd5e1; padding: 7px 9px; font-size: 12px; text-align: left; }
          th { background: #0f294a; color: #ffffff; }
          tr:nth-child(even) { background: #f8fafc; }
        </style>
      </head>
      <body>
        <div class="hdr">
          <h2>TransVance ERP — ${escapeHtml(title)}</h2>
          <div class="sub">${escapeHtml(subtitle || 'Generated from live MongoDB records')}</div>
        </div>
        <table>
          <thead><tr>${ths}</tr></thead>
          <tbody>${trs}</tbody>
        </table>
        <script>window.onload = function(){ window.print(); }</script>
      </body>
    </html>
  `);
  win.document.close();
  return true;
};
