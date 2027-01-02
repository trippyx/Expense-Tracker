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

function updateModalBankLabel() {
  const lbl = document.getElementById('mBankLabel');
  if (!lbl) return;
  const isDebit = document.getElementById('mType').value === 'debit';
  lbl.innerHTML = `${isDebit ? 'Debited from Bank' : 'Credited to Bank'} <span class="font-normal text-slate-400">(Opt)</span>`;
}

document.getElementById('mType').addEventListener('change', () => {
  const isDebit = document.getElementById('mType').value === 'debit';
  const target = findLinkedTarget(document.getElementById('mWealthLinkId').value);
  if (target && (target.kind === 'investment' || target.kind === 'goal')) {
    document.getElementById('mWealthAction').value = isDebit ? 'add' : 'subtract';
  }
  updateModalBankLabel();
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
      document.getElementById('mType').value = 'debit';
      document.getElementById('mCat').value = 'Investment';
      document.getElementById('mWealthAction').value = 'add';
      updateModalBankLabel();
    } else if (target.kind === 'goal') {
      document.getElementById('mType').value = 'debit';
      document.getElementById('mWealthAction').value = 'add';
      updateModalBankLabel();
    }
  }
  updateWealthPreview();
});

document.getElementById('mCat').addEventListener('change', e => {
  if (e.target.value !== 'Investment' || document.getElementById('mEditId').value) return;
  const linkSel = document.getElementById('mWealthLinkId');
  if (!linkSel || linkSel.value) return;
  const invs = (Array.isArray(state.wealthItems) ? state.wealthItems : []).filter(w => w.kind === 'investment');
  const desc = (document.getElementById('mDesc').value || '').trim().toLowerCase();
  const match = invs.length === 1
    ? invs[0]
    : invs.find(inv => desc && (desc.includes(inv.name.toLowerCase()) || inv.name.toLowerCase().includes(desc)));
  if (match) {
    linkSel.value = `investment:${match.id}`;
    linkSel.dispatchEvent(new Event('change'));
  }
});

document.getElementById('mWealthAction').addEventListener('change', e => {
  const target = findLinkedTarget(document.getElementById('mWealthLinkId').value);
  if (target && target.kind !== 'loan') {
    document.getElementById('mType').value = e.target.value === 'add' ? 'debit' : 'credit';
  }
  updateWealthPreview();
});
document.getElementById('mAmount').addEventListener('input', updateWealthPreview);

document.getElementById('btnQuickAddBank').addEventListener('click', () => {
  const row = document.getElementById('mQuickBankRow');
  row.classList.toggle('hidden');
  if (!row.classList.contains('hidden')) document.getElementById('mQuickBankInput').focus();
});

document.getElementById('btnSaveQuickBank').addEventListener('click', () => {
  const inp = document.getElementById('mQuickBankInput');
  const name = inp.value.trim();
  if (!name) return;
  if (!Array.isArray(state.bankAccounts)) state.bankAccounts = [];
  if (!state.bankAccounts.some(b => b.name.toLowerCase() === name.toLowerCase())) {
    state.bankAccounts.push({ id: 'bank_' + Date.now(), name, openingBalance: 0 });
    saveState();
  }
  populateBankSelects();
  document.getElementById('mBank').value = name;
  inp.value = '';
  document.getElementById('mQuickBankRow').classList.add('hidden');
  renderDashboard();
  showToast(`Added bank: ${name}`);
});

function renderModalTagSuggestions() {
  const container = document.getElementById('mNoteTagSuggestions');
  const noteInp = document.getElementById('mNote');
  if (!container || !noteInp) return;
  const counts = {};
  (Array.isArray(state.transactions) ? state.transactions : []).forEach(t => {
    const matches = String(t.note || '').match(/#[a-zA-Z0-9_-]+/g);
    if (matches) {
      matches.forEach(tag => {
        const lower = tag.toLowerCase();
        counts[lower] = (counts[lower] || 0) + 1;
      });
    }
  });
  const tags = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8).map(e => e[0]);
  if (tags.length === 0) {
    container.classList.add('hidden');
    container.innerHTML = '';
    return;
  }
  const activeMatches = (noteInp.value.match(/#[a-zA-Z0-9_-]+/g) || []).map(x => x.toLowerCase());
  container.classList.remove('hidden');
  container.innerHTML = tags.map(tag => {
    const isSelected = activeMatches.includes(tag);
    return `<button type="button" data-modal-tag="${escapeHtml(tag)}" class="px-2 py-0.5 rounded-full text-[11px] font-semibold border transition ${isSelected ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}">${escapeHtml(tag)}</button>`;
  }).join('');
  container.querySelectorAll('[data-modal-tag]').forEach(btn => {
    btn.addEventListener('click', e => {
      const tag = e.currentTarget.dataset.modalTag;
      const cur = noteInp.value.trim();
      const parts = cur ? cur.split(/\s+/) : [];
      const idx = parts.findIndex(p => p.toLowerCase() === tag);
      if (idx >= 0) {
        parts.splice(idx, 1);
      } else {
        parts.push(tag);
      }
      noteInp.value = parts.join(' ');
      renderModalTagSuggestions();
    });
  });
}
document.getElementById('mNote').addEventListener('input', renderModalTagSuggestions);

const openAdd = () => {
  document.getElementById('manualTxForm').reset();
  document.getElementById('mEditId').value = '';
  document.getElementById('addModalTitle').textContent = 'Add Transaction';
  document.getElementById('btnSaveManualTx').textContent = 'Save Entry';
  document.getElementById('mDate').value = new Date().toISOString().slice(0, 10);
  document.getElementById('mWealthLinkId').value = '';
  populateBankSelects();
  document.getElementById('mBank').value = '';
  document.getElementById('mQuickBankRow').classList.add('hidden');
  updateModalBankLabel();
  refreshModalWealthLinks();
  renderModalTagSuggestions();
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
  populateBankSelects();
  document.getElementById('mBank').value = tx.bank || '';
  document.getElementById('mQuickBankRow').classList.add('hidden');
  updateModalBankLabel();
  document.getElementById('mTransfer').checked = Boolean(tx.isTransfer);
  document.getElementById('mWealthLinkId').value = '';
  refreshModalWealthLinks();
  renderModalTagSuggestions();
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
  populateBankSelects();
  document.getElementById('mBank').value = tx.bank || '';
  document.getElementById('mQuickBankRow').classList.add('hidden');
  updateModalBankLabel();
  document.getElementById('mTransfer').checked = Boolean(tx.isTransfer);
  refreshModalWealthLinks();
  renderModalTagSuggestions();
  document.getElementById('addModal').classList.remove('hidden');
};
