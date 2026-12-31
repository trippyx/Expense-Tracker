// Manual Transaction Modal helpers
const findLinkedTarget = (val) => {
  if (!val) return null;
  const [kind, id] = val.split(':');
  if (kind === 'goal') {
    const g = (Array.isArray(state.savingsGoals) ? state.savingsGoals : []).find(x => x.id === id);
    return g ? { kind: 'goal', item: g, balance: Number(g.saved) || 0 } : null;
  }
  const w = (Array.isArray(state.wealthItems) ? state.wealthItems : []).find(x => x.id === id);
  return w ? { kind: w.kind, item: w, balance: Number(w.amount) || 0 } : null;
};

const updateWealthPreview = () => {
  const actionRow = document.getElementById('mWealthActionRow');
  const actionSel = document.getElementById('mWealthAction');
  const preview = document.getElementById('mWealthPreview');
  const target = findLinkedTarget(document.getElementById('mWealthLinkId').value);
  if (!target) {
    actionRow.classList.add('hidden');
    preview.textContent = '';
    return;
  }
  actionRow.classList.remove('hidden');
  actionSel.classList.toggle('hidden', target.kind === 'loan');
  const amt = parseFloat(document.getElementById('mAmount').value) || 0;
  const action = target.kind === 'loan' ? 'subtract' : actionSel.value;
  const next = action === 'add'
    ? Math.round((target.balance + amt) * 100) / 100
    : Math.max(0, Math.round((target.balance - amt) * 100) / 100);
  const sign = action === 'add' ? '+' : '−';
  preview.textContent = amt > 0
    ? `${target.item.name}: ${formatINR(target.balance)} → ${formatINR(next)} (${sign}${formatINR(amt)})`
    : `${target.item.name}: Current ${formatINR(target.balance)}`;
};

const refreshModalWealthLinks = () => {
  const isEditing = Boolean(document.getElementById('mEditId').value);
  const wrap = document.getElementById('mWealthLinkWrap');
  const sel = document.getElementById('mWealthLinkId');
  if (isEditing) {
    sel.value = '';
    wrap.classList.add('hidden');
    updateWealthPreview();
    return;
  }

  const items = Array.isArray(state.wealthItems) ? state.wealthItems : [];
  const loans = items.filter(w => w.kind === 'loan');
  const invs = items.filter(w => w.kind === 'investment');
  const goals = Array.isArray(state.savingsGoals) ? state.savingsGoals : [];
  if (loans.length === 0 && invs.length === 0 && goals.length === 0) {
    sel.value = '';
    wrap.classList.add('hidden');
    updateWealthPreview();
    return;
  }

  const prevVal = sel.value;
  let html = `<option value="">None — don't adjust any balance</option>`;
  if (loans.length > 0) {
    html += `<optgroup label="Loans">` +
      loans.map(l => `<option value="loan:${escapeHtml(l.id)}">Loan: ${escapeHtml(l.name)} (${formatINR(l.amount)} left)</option>`).join('') +
      `</optgroup>`;
  }
  if (invs.length > 0) {
    html += `<optgroup label="Investments">` +
      invs.map(inv => `<option value="investment:${escapeHtml(inv.id)}">Inv: ${escapeHtml(inv.name)} (${formatINR(inv.amount)})</option>`).join('') +
      `</optgroup>`;
  }
  if (goals.length > 0) {
    html += `<optgroup label="Savings Goals">` +
      goals.map(g => `<option value="goal:${escapeHtml(g.id)}">Goal: ${escapeHtml(g.name)} (${formatINR(g.saved)} / ${formatINR(g.target)})</option>`).join('') +
      `</optgroup>`;
  }
  sel.innerHTML = html;
  if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) sel.value = prevVal;
  wrap.classList.remove('hidden');
  updateWealthPreview();
};

document.getElementById('mType').addEventListener('change', () => {
  const isDebit = document.getElementById('mType').value === 'debit';
  const target = findLinkedTarget(document.getElementById('mWealthLinkId').value);
  if (target && (target.kind === 'investment' || target.kind === 'goal')) {
    document.getElementById('mWealthAction').value = isDebit ? 'add' : 'subtract';
  }
  updateWealthPreview();
});

document.getElementById('mWealthLinkId').addEventListener('change', e => {
  const target = findLinkedTarget(e.target.value);
  if (target) {
    if (target.kind === 'loan') {
      document.getElementById('mType').value = 'debit';
      document.getElementById('mCat').value = 'Loan';
      document.getElementById('mWealthAction').value = 'subtract';
    } else if (target.kind === 'investment') {
      document.getElementById('mType').value = 'credit';
      document.getElementById('mCat').value = 'Investment';
      document.getElementById('mWealthAction').value = 'subtract';
    } else if (target.kind === 'goal') {
      document.getElementById('mType').value = 'debit';
      document.getElementById('mWealthAction').value = 'add';
    }
  }
  updateWealthPreview();
});

document.getElementById('mWealthAction').addEventListener('change', e => {
  const target = findLinkedTarget(document.getElementById('mWealthLinkId').value);
  if (target && target.kind !== 'loan') {
    document.getElementById('mType').value = e.target.value === 'add' ? 'debit' : 'credit';
  }
  updateWealthPreview();
});
document.getElementById('mAmount').addEventListener('input', updateWealthPreview);

const openAdd = () => {
  document.getElementById('manualTxForm').reset();
  document.getElementById('mEditId').value = '';
  document.getElementById('addModalTitle').textContent = 'Add Transaction';
  document.getElementById('btnSaveManualTx').textContent = 'Save Entry';
  document.getElementById('mDate').value = new Date().toISOString().slice(0, 10);
  document.getElementById('mWealthLinkId').value = '';
  refreshModalWealthLinks();
  document.getElementById('addModal').classList.remove('hidden');
};
window.openDuplicateTxModal = (id) => {
  const tx = state.transactions.find(x => String(x.id) === String(id));
  if (!tx) return;
  document.getElementById('mEditId').value = '';
  document.getElementById('addModalTitle').textContent = 'Duplicate Transaction';
  document.getElementById('btnSaveManualTx').textContent = 'Save Entry';
  document.getElementById('mDate').value = new Date().toISOString().slice(0, 10);
  document.getElementById('mType').value = tx.type || 'debit';
  document.getElementById('mAmount').value = tx.amount ?? '';
  document.getElementById('mDesc').value = tx.description || '';
  document.getElementById('mNote').value = tx.note || '';
  document.getElementById('mCat').value = CATEGORIES.includes(tx.category) ? tx.category : 'Other';
  document.getElementById('mTransfer').checked = Boolean(tx.isTransfer);
  document.getElementById('mWealthLinkId').value = '';
  refreshModalWealthLinks();
  document.getElementById('addModal').classList.remove('hidden');
};
window.openEditTxModal = (id) => {
  const tx = state.transactions.find(x => String(x.id) === String(id));
  if (!tx) return;
  document.getElementById('mEditId').value = tx.id;
  document.getElementById('addModalTitle').textContent = 'Edit Transaction';
  document.getElementById('btnSaveManualTx').textContent = 'Update Entry';
  document.getElementById('mDate').value = tx.date || new Date().toISOString().slice(0, 10);
  document.getElementById('mType').value = tx.type || 'debit';
  document.getElementById('mAmount').value = tx.amount ?? '';
  document.getElementById('mDesc').value = tx.description || '';
  document.getElementById('mNote').value = tx.note || '';
  document.getElementById('mCat').value = CATEGORIES.includes(tx.category) ? tx.category : 'Other';
  document.getElementById('mTransfer').checked = Boolean(tx.isTransfer);
  refreshModalWealthLinks();
  document.getElementById('addModal').classList.remove('hidden');
};
