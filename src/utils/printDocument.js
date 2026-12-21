// Cetak dokumen sederhana (kuitansi / rekap) lewat jendela print browser.
// Pengguna memilih "Simpan sebagai PDF" di dialog cetak.
function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function printDocument({ title, subtitle = '', rows = [], footer = '' }) {
  const win = window.open('', '_blank', 'width=820,height=1000');
  if (!win) return false;
  const bodyRows = rows
    .map(
      (row) => `<tr><td>${escapeHtml(row.label)}</td><td style="text-align:right;font-weight:600">${escapeHtml(row.value)}</td></tr>`
    )
    .join('');
  win.document.write(`<!doctype html>
<html lang="id"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
  body{font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#0f172a;margin:40px}
  h1{font-size:22px;margin:0 0 4px}.sub{color:#64748b;font-size:13px;margin-bottom:24px}
  table{width:100%;border-collapse:collapse;font-size:14px}
  td{padding:10px 4px;border-bottom:1px solid #e2e8f0}
  .brand{color:#2563eb;font-weight:800;font-size:18px;margin-bottom:16px}
  .footer{margin-top:28px;color:#64748b;font-size:12px}
  @media print{body{margin:16px}}
</style></head><body>
<div class="brand">CeKost</div>
<h1>${escapeHtml(title)}</h1>
<div class="sub">${escapeHtml(subtitle)}</div>
<table>${bodyRows}</table>
<div class="footer">${escapeHtml(footer)}</div>
<script>window.onload=function(){window.print()}</'+'script>
</body></html>`);
  win.document.close();
  return true;
}
