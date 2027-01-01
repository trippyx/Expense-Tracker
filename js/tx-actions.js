function updateBulkBar(visibleIds = []) {
  const validIds = new Set(state.transactions.map(t => String(t.id)));
  Array.from(selectedTxIds).forEach(id => { if (!validIds.has(id)) selectedTxIds.delete(id); });
  const bar = document.getElementById('txBulkBar');
  const countEl = document.getElementById('txBulkCount');
  const selectAll = document.getElementById('txSelectAll');
  if (selectedTxIds.size > 0) {
    bar.classList.remove('hidden');
    countEl.textContent = `${selectedTxIds.size} selected`;
  } else {
    bar.classList.add('hidden');
  }
  if (selectAll) {
    selectAll.checked = visibleIds.length > 0 && visibleIds.every(id => selectedTxIds.has(String(id)));
  }
}

function applyLinkedWealthDelta(txList, direction) {
  let adjusted = 0;
  txList.forEach(tx => {
    if (!tx || !tx.linkedWealthId || !Number(tx.linkedWealthDelta)) return;
    const w = Array.isArray(state.wealthItems) ? state.wealthItems.find(x => x.id === tx.linkedWealthId) : null;
    if (w) {
      w.amount = Math.max(0, Math.round(((Number(w.amount) || 0) + direction * Number(tx.linkedWealthDelta)) * 100) / 100);
      upsertWealthSupabase(w);
      adjusted++;
      return;
    }
    const g = Array.isArray(state.savingsGoals) ? state.savingsGoals.find(x => x.id === tx.linkedWealthId) : null;
    if (g) {
      g.saved = Math.max(0, Math.round(((Number(g.saved) || 0) + direction * Number(tx.linkedWealthDelta)) * 100) / 100);
      adjusted++;
    }
  });
  return adjusted;
}

let pendingDeleteTxItems = [];

function requestDeleteTransactions(items) {
  if (!items || items.length === 0) return;
  pendingDeleteTxItems = items.slice();
  const titleEl = document.getElementById('delTxConfirmTitle');
  const textEl = document.getElementById('delTxConfirmText');
  if (items.length === 1) {
    const t = items[0];
    titleEl.textContent = 'Delete transaction?';
    textEl.textContent = `Delete "${t.description}" (${formatINR(t.amount)})? Any linked Loan, Investment, Goal, or Recurring status will be reverted.`;
  } else {
    titleEl.textContent = `Delete ${items.length} transactions?`;
    textEl.textContent = `This will remove ${items.length} selected transactions from your ledger and Supabase, and revert any linked wealth balances.`;
  }
  document.getElementById('delTxConfirmModal').classList.remove('hidden');
}

function deleteTransactionsWithUndo(itemsToDelete) {
  if (!itemsToDelete || itemsToDelete.length === 0) return;
  const snapshot = itemsToDelete.map(x => ({ ...x }));
  const delIds = new Set(snapshot.map(x => String(x.id)));
  const deletedOpeningEntry = snapshot.find(x => x.id === 'opening_balance_inflow');
  const prevOpeningBalance = state.openingBalance;
  if (deletedOpeningEntry) {
    state.openingBalance = 0;
  }
  state.transactions = state.transactions.filter(x => !delIds.has(String(x.id)));
  snapshot.forEach(x => selectedTxIds.delete(String(x.id)));
  const adjustedCount = applyLinkedWealthDelta(snapshot, -1);
  if (Array.isArray(state.recurringItems)) {
    snapshot.forEach(tx => {
      if (!tx.recurringId) return;
      const r = state.recurringItems.find(x => x.id === tx.recurringId);
      if (r && (!tx.recurringMonth || r.lastLoggedMonth === tx.recurringMonth)) {
        r.lastLoggedMonth = '';
      }
    });
  }
  saveState();
  if (sbUser && sbClient && state.sbAutoSync !== false) {
    const ids = Array.from(delIds);
    for (let i = 0; i < ids.length; i += 100) {
      sbClient.from('transactions').delete().in('id', ids.slice(i, i + 100)).eq('user_id', sbUser.id).then(({ error }) => {
        if (error) showToast(`Supabase delete failed: ${error.message}`, 'warn');
      });
    }
  }
  renderAll();
  const baseLabel = snapshot.length === 1 ? 'Transaction deleted' : `${snapshot.length} transactions deleted`;
  const wealthNote = adjustedCount > 0 ? ` · Reverted ${adjustedCount} wealth balance${adjustedCount === 1 ? '' : 's'}` : '';
  showToast(baseLabel + wealthNote, 'success', {
    actionLabel: 'Undo',
    onAction: () => {
      const existing = new Set(state.transactions.map(x => String(x.id)));
      const toRestore = snapshot.filter(x => !existing.has(String(x.id)));
      if (toRestore.length === 0) return;
      if (deletedOpeningEntry) {
        state.openingBalance = prevOpeningBalance;
      }
      state.transactions.push(...toRestore);
      applyLinkedWealthDelta(toRestore, 1);
      if (Array.isArray(state.recurringItems)) {
        toRestore.forEach(tx => {
          if (!tx.recurringId || !tx.recurringMonth) return;
          const r = state.recurringItems.find(x => x.id === tx.recurringId);
          if (r) r.lastLoggedMonth = tx.recurringMonth;
        });
      }
      saveState();
      maybeAutoPush(toRestore);
      renderAll();
      showToast(`Restored ${toRestore.length} transaction${toRestore.length === 1 ? '' : 's'}`);
    }
  });
}

function sourceBadge(source) {
  if (source === 'gmail') return '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-100">Gmail</span>';
  if (source === 'statement') return '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">Statement</span>';
  return '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">Manual</span>';
}

// ============== RENDERING ==============
function populateSelects() {
  const catOpts = CATEGORIES.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  document.getElementById('txCatFilter').innerHTML = `<option value="all">All Categories</option>` + catOpts;
  document.getElementById('txBulkCatSelect').innerHTML = catOpts;
  document.getElementById('ruleCategory').innerHTML = catOpts;
  document.getElementById('mCat').innerHTML = catOpts;
  const recCat = document.getElementById('recCat');
  if (recCat) recCat.innerHTML = catOpts;
}

function renderAll() {
  // Clean mode: no demo banner
  renderMonthFilter();
  renderDashboard();
  renderTransactions();
  renderRules();
  renderWealth();
  updateSupabaseUI();
  lucide.createIcons();
}

function renderMonthFilter() {
  const sel = document.getElementById('dashMonthFilter');
  const prev = sel.value || 'all';
  const months = Array.from(new Set(state.transactions.map(t => monthKey(t.date)).filter(Boolean))).sort().reverse();
  sel.innerHTML = `<option value="all">All Months (${months.length})</option>` +
    months.map(m => `<option value="${m}">${monthLabel(m)}</option>`).join('');
  if (prev === 'all' || months.includes(prev)) sel.value = prev;
  else sel.value = 'all';
}

