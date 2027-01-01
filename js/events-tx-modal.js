function bindTxModalEvents() {
  const closeAdd = () => {
    document.getElementById('mEditId').value = '';
    document.getElementById('addModal').classList.add('hidden');
  };
  ['btnAddDesktop', 'btnAddMobile', 'btnAddTxTab'].forEach(id => document.getElementById(id).addEventListener('click', openAdd));
  ['btnCloseAddModal', 'btnCancelAddModal'].forEach(id => document.getElementById(id).addEventListener('click', closeAdd));

  document.getElementById('manualTxForm').addEventListener('submit', e => {
    e.preventDefault();
    const editId = document.getElementById('mEditId').value;
    const date = document.getElementById('mDate').value;
    const type = document.getElementById('mType').value;
    const amount = parseFloat(document.getElementById('mAmount').value);
    const description = document.getElementById('mDesc').value.trim();
    const note = document.getElementById('mNote').value.trim();
    const category = document.getElementById('mCat').value;
    const bank = document.getElementById('mBank').value;
    const isTransfer = document.getElementById('mTransfer').checked;
    if (!date || !description || !(amount > 0)) return;

    if (editId) {
      const tx = state.transactions.find(x => String(x.id) === String(editId));
      if (!tx) return;
      tx.date = date;
      tx.type = type;
      tx.amount = amount;
      tx.description = description;
      tx.note = note;
      tx.category = category;
      tx.bank = bank;
      tx.isTransfer = isTransfer;
      saveState();
      if (sbUser && sbClient && state.sbAutoSync !== false) {
        const nextFp = fingerprint(tx);
        const payload = {
          date: tx.date,
          description: tx.description,
          amount: tx.amount,
          type: tx.type,
          category: tx.category,
          is_transfer: tx.isTransfer,
          fingerprint: nextFp
        };
        sbClient.from('transactions').update(payload).eq('id', String(tx.id)).eq('user_id', sbUser.id).then(({ error }) => {
          if (error && (error.code === '23505' || /duplicate/i.test(error.message || ''))) {
            sbClient.from('transactions').update({ ...payload, fingerprint: `${nextFp}|${tx.id}` }).eq('id', String(tx.id)).eq('user_id', sbUser.id).then(({ error: err2 }) => {
              if (err2) showToast(`Supabase update failed: ${err2.message}`, 'warn');
            });
          } else if (error) {
            showToast(`Supabase update failed: ${error.message}`, 'warn');
          }
        });
      }
      e.target.reset();
      closeAdd();
      renderAll();
      showToast('Transaction updated');
      return;
    }

    const newEntry = {
      id: 'tx_' + Date.now(),
      date, description, note, amount, type, category, bank, isTransfer, source: 'manual'
    };
    const target = findLinkedTarget(document.getElementById('mWealthLinkId').value);
    const wealthAction = document.getElementById('mWealthAction').value;
    let wealthMsg = '';
    if (target) {
      if (target.kind === 'loan') {
        target.item.amount = Math.max(0, Math.round((target.balance - amount) * 100) / 100);
        newEntry.linkedWealthId = target.item.id;
        newEntry.linkedWealthDelta = -amount;
        upsertWealthSupabase(target.item);
        wealthMsg = ` · Reduced "${target.item.name}" by ${formatINR(amount)}`;
      } else if (target.kind === 'investment') {
        const delta = wealthAction === 'add' ? amount : -amount;
        target.item.amount = Math.max(0, Math.round((target.balance + delta) * 100) / 100);
        newEntry.linkedWealthId = target.item.id;
        newEntry.linkedWealthDelta = delta;
        upsertWealthSupabase(target.item);
        wealthMsg = wealthAction === 'add'
          ? ` · Added ${formatINR(amount)} to "${target.item.name}"`
          : ` · Debited ${formatINR(amount)} from "${target.item.name}"`;
      } else if (target.kind === 'goal') {
        const delta = wealthAction === 'add' ? amount : -amount;
        target.item.saved = Math.max(0, Math.round((target.balance + delta) * 100) / 100);
        newEntry.linkedWealthId = target.item.id;
        newEntry.linkedWealthDelta = delta;
        wealthMsg = wealthAction === 'add'
          ? ` · Added ${formatINR(amount)} to "${target.item.name}"`
          : ` · Withdrew ${formatINR(amount)} from "${target.item.name}"`;
      }
    }
    state.transactions.push(newEntry);
    maybeAutoPush([newEntry]);
    state.isDemo = false;
    saveState();
    e.target.reset();
    closeAdd();
    renderAll();
    showToast('Transaction added' + wealthMsg);
  });

  // Clear Demo Data Modal
  document.getElementById('btnClearDemo').addEventListener('click', () => document.getElementById('confirmModal').classList.remove('hidden'));
  document.getElementById('btnCancelClear').addEventListener('click', () => document.getElementById('confirmModal').classList.add('hidden'));
  document.getElementById('btnConfirmClear').addEventListener('click', () => {
    state.transactions = [];
    state.openingBalance = 0;
    state.duplicatesSkipped = 0;
    state.isDemo = false;
    if (Array.isArray(state.recurringItems)) {
      state.recurringItems.forEach(r => { r.lastLoggedMonth = ''; });
    }
    selectedTxIds.clear();
    saveState();
    if (sbUser && sbClient && state.sbAutoSync !== false) {
      sbClient.from('transactions').delete().eq('user_id', sbUser.id).then(({ error }) => {
        if (error) showToast(`Supabase clear failed: ${error.message}`, 'warn');
      });
    }
    document.getElementById('confirmModal').classList.add('hidden');
    renderAll();
    showToast('All transactions cleared');
  });

}
