// ============== CSV EXPORT ============== 
function exportCsv() {
  const header = ['Date', 'Description', 'Category', 'Bank', 'Type', 'Amount', 'Transfer', 'Source', 'Note'];
  const rows = state.transactions
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(t => [t.date, `"${String(t.description).replace(/"/g, '""')}"`, t.category, `"${String(t.bank || '').replace(/"/g, '""')}"`, t.type, t.amount, t.isTransfer ? 'Yes' : 'No', t.source, `"${String(t.note || '').replace(/"/g, '""')}"`]);
  const csv = [header.join(','), ...rows.map(r => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rupeeflow_expenses_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('CSV exported');
}

// ============== COPY HELPER ==============
function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => showToast('Apps Script copied to clipboard')).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast('Apps Script copied to clipboard');
  } catch (e) {
    showToast('Select the code block and press Ctrl+C', 'warn');
  }
  ta.remove();
}

