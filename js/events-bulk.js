function bindBulkEvents() {
  // Bulk Actions & Select All
  document.getElementById('txSelectAll').addEventListener('change', e => {
    const checked = e.target.checked;
    document.querySelectorAll('#allTxBody .tx-select-cb').forEach(cb => {
      cb.checked = checked;
      const id = String(cb.dataset.id);
      if (checked) selectedTxIds.add(id);
      else selectedTxIds.delete(id);
    });
    updateBulkBar(Array.from(document.querySelectorAll('#allTxBody .tx-select-cb')).map(cb => String(cb.dataset.id)));
  });

  document.getElementById('btnBulkClearSel').addEventListener('click', () => {
    selectedTxIds.clear();
    renderTransactions();
  });

  document.getElementById('btnBulkApplyCat').addEventListener('click', () => {
    if (selectedTxIds.size === 0) return;
    const cat = document.getElementById('txBulkCatSelect').value;
    const changed = [];
    state.transactions.forEach(t => {
      if (selectedTxIds.has(String(t.id))) {
        t.category = cat;
        changed.push(t);
      }
    });
    saveState();
    if (changed.length > 0 && sbUser && sbClient && state.sbAutoSync !== false) {
      const ids = changed.map(x => String(x.id));
      for (let i = 0; i < ids.length; i += 100) {
        sbClient.from('transactions').update({ category: cat }).in('id', ids.slice(i, i + 100)).eq('user_id', sbUser.id).then(({ error }) => {
          if (error) showToast(`Supabase bulk update failed: ${error.message}`, 'warn');
        });
      }
    }
    renderAll();
    showToast(`Updated category to ${cat} for ${changed.length} transaction${changed.length === 1 ? '' : 's'}`);
  });

  document.getElementById('btnBulkApplyBank').addEventListener('click', () => {
    if (selectedTxIds.size === 0) return;
    const bank = document.getElementById('txBulkBankSelect').value;
    let count = 0;
    state.transactions.forEach(t => {
      if (selectedTxIds.has(String(t.id))) {
        t.bank = bank;
        count++;
      }
    });
    saveState();
    renderAll();
    showToast(bank ? `Assigned ${count} transaction${count === 1 ? '' : 's'} to ${bank}` : `Cleared bank on ${count} transaction${count === 1 ? '' : 's'}`);
  });

  document.getElementById('btnBulkToggleTransfer').addEventListener('click', () => {
    if (selectedTxIds.size === 0) return;
    const targets = state.transactions.filter(t => selectedTxIds.has(String(t.id)));
    if (targets.length === 0) return;
    const allCurrentlyTransfer = targets.every(t => Boolean(t.isTransfer));
    const nextVal = !allCurrentlyTransfer;
    targets.forEach(t => { t.isTransfer = nextVal; });
    saveState();
    if (sbUser && sbClient && state.sbAutoSync !== false) {
      const ids = targets.map(x => String(x.id));
      for (let i = 0; i < ids.length; i += 100) {
        sbClient.from('transactions').update({ is_transfer: nextVal }).in('id', ids.slice(i, i + 100)).eq('user_id', sbUser.id).then(({ error }) => {
          if (error) showToast(`Supabase bulk update failed: ${error.message}`, 'warn');
        });
      }
    }
    renderAll();
    showToast(`${nextVal ? 'Excluded' : 'Included'} ${targets.length} transaction${targets.length === 1 ? '' : 's'} as transfer`);
  });

  document.getElementById('btnBulkDelete').addEventListener('click', () => {
    const targets = state.transactions.filter(t => selectedTxIds.has(String(t.id)));
    requestDeleteTransactions(targets);
  });

  // Full JSON Backup & Restore
  document.getElementById('btnBackupJson').addEventListener('click', () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      transactions: state.transactions,
      rules: state.rules,
      wealthItems: state.wealthItems || [],
      recurringItems: state.recurringItems || [],
      savingsGoals: state.savingsGoals || [],
      ious: state.ious || [],
      bankAccounts: state.bankAccounts || [],
      budget: state.budget,
      categoryBudgets: state.categoryBudgets || {},
      openingBalance: state.openingBalance || 0,
      balanceAsOfDate: state.balanceAsOfDate || ''
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rupeeflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Full JSON backup downloaded');
  });

  const restoreInput = document.getElementById('restoreJsonInput');
  document.getElementById('btnRestoreJson').addEventListener('click', () => restoreInput.click());
  restoreInput.addEventListener('change', async e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || !Array.isArray(data.transactions)) {
        showToast('Invalid backup file', 'error');
        return;
      }
      state.transactions = data.transactions;
      if (Array.isArray(data.rules)) state.rules = data.rules;
      if (Array.isArray(data.wealthItems)) state.wealthItems = data.wealthItems;
      if (Array.isArray(data.recurringItems)) state.recurringItems = data.recurringItems;
      if (Array.isArray(data.savingsGoals)) state.savingsGoals = data.savingsGoals;
      if (Array.isArray(data.ious)) state.ious = data.ious;
      if (Array.isArray(data.bankAccounts)) state.bankAccounts = data.bankAccounts;
      if (Number(data.budget) > 0) state.budget = Number(data.budget);
      if (data.categoryBudgets && typeof data.categoryBudgets === 'object') state.categoryBudgets = data.categoryBudgets;
      if (data.openingBalance !== undefined) state.openingBalance = Number(data.openingBalance) || 0;
      if (typeof data.balanceAsOfDate === 'string') state.balanceAsOfDate = data.balanceAsOfDate;
      state.isDemo = false;
      selectedTxIds.clear();
      saveState();
      renderAll();
      if (sbUser && sbClient && state.sbAutoSync !== false) {
        maybeAutoPush(state.transactions);
        (state.wealthItems || []).forEach(w => upsertWealthSupabase(w));
      }
      showToast(`Restored ${state.transactions.length} transactions from backup`);
    } catch (err) {
      showToast('Could not read JSON backup file', 'error');
    } finally {
      restoreInput.value = '';
    }
  });

}
