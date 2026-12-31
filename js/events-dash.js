function bindDashboardEvents() {
  // Dashboard controls
  document.getElementById('dashMonthFilter').addEventListener('change', renderDashboard);
  document.getElementById('btnToggleDashAnalytics').addEventListener('click', () => {
    const wrap = document.getElementById('dashAnalyticsWrap');
    const lbl = document.getElementById('dashAnalyticsToggleLabel');
    const isHidden = wrap.classList.toggle('hidden');
    lbl.textContent = isHidden ? 'Show' : 'Hide';
    if (!isHidden) renderDashboard();
  });
  document.getElementById('btnToggleTxFilters').addEventListener('click', () => {
    document.getElementById('txExtraFilters').classList.toggle('hidden');
  });
  document.getElementById('btnCopySummary').addEventListener('click', () => {
    const period = document.getElementById('dashMonthFilter').value;
    const list = period === 'all' ? state.transactions : state.transactions.filter(t => monthKey(t.date) === period);
    const expenses = list.filter(t => t.type === 'debit' && !t.isTransfer).reduce((s, t) => s + t.amount, 0);
    const income = list.filter(t => t.type === 'credit' && !t.isTransfer).reduce((s, t) => s + t.amount, 0);
    const net = income - expenses;
    const catTotals = {};
    list.filter(t => t.type === 'debit' && !t.isTransfer).forEach(t => {
      catTotals[t.category || 'Other'] = (catTotals[t.category || 'Other'] || 0) + t.amount;
    });
    const top3 = Object.entries(catTotals).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([c, amt], i) => `${i + 1}. ${c}: ${formatINR(amt)}`).join('\n');
    const periodTitle = period === 'all' ? 'All Months' : monthLabel(period);
    const bal = document.getElementById('kpiCurrentBalance').textContent;
    const nw = document.getElementById('nwTotal').textContent;
    const summary = [
      `RupeeFlow Summary (${periodTitle})`,
      `Income: ${formatINR(income)}`,
      `Expenses: ${formatINR(expenses)}`,
      `Net Cashflow: ${net < 0 ? '-' : ''}${formatINR(Math.abs(net))}`,
      `Current Balance: ${bal} | Net Worth: ${nw}`,
      top3 ? `Top Categories:\n${top3}` : ''
    ].filter(Boolean).join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(summary).then(() => showToast('Financial summary copied!')).catch(() => fallbackCopy(summary));
    } else {
      fallbackCopy(summary);
    }
  });
  document.getElementById('btnEditBalance').addEventListener('click', () => {
    window.isBalanceEditing = !window.isBalanceEditing;
    renderDashboard();
    if (window.isBalanceEditing) {
      document.getElementById('openingBalanceInput').focus();
    }
  });
  document.getElementById('openingBalanceForm').addEventListener('submit', e => {
    e.preventDefault();
    window.isBalanceEditing = false;
    const val = parseFloat(document.getElementById('openingBalanceInput').value);
    const asOf = document.getElementById('balanceAsOfInput').value || new Date().toISOString().slice(0, 10);
    if (isNaN(val) || val < 0) {
      showToast('Enter a valid balance amount (0 or higher).', 'warn');
      return;
    }
    state.openingBalance = val;
    state.balanceAsOfDate = document.getElementById('balanceAsOfInput').value || '';
    // Remove previous opening balance entry so it updates cleanly instead of duplicating
    state.transactions = state.transactions.filter(t => t.id !== 'opening_balance_inflow');
    if (val > 0) {
      const entry = {
        id: 'opening_balance_inflow',
        date: asOf,
        description: 'Opening Balance (Inflow)',
        type: 'credit',
        amount: val,
        category: 'Opening Balance',
        source: 'manual',
        isTransfer: false
      };
      state.transactions.unshift(entry);
      // Upsert to Supabase if connected (replace old opening balance row by id)
      if (sbUser && sbClient && state.sbAutoSync !== false) {
        sbClient.from('transactions').upsert({
          id: entry.id,
          user_id: sbUser.id,
          date: entry.date,
          description: entry.description,
          type: entry.type,
          amount: entry.amount,
          category: entry.category,
          source: entry.source,
          is_transfer: false,
          fingerprint: fingerprint(entry)
        }, { onConflict: 'id' }).then(({ error }) => {
          if (error) showToast(`Saved locally; Supabase sync error: ${error.message}`, 'warn');
        });
      }
      showToast(`Opening balance inflow of ${formatINR(val)} saved & applied!`);
    } else {
      if (sbUser && sbClient && state.sbAutoSync !== false) {
        sbClient.from('transactions').delete().eq('id', 'opening_balance_inflow').eq('user_id', sbUser.id).then(() => {});
      }
      showToast('Opening balance cleared');
    }
    saveState();
    renderAll();
  });
  document.getElementById('balanceAsOfInput').addEventListener('change', e => {
    state.balanceAsOfDate = e.target.value || '';
    saveState();
    renderDashboard();
  });
  document.getElementById('btnClearBalanceDate').addEventListener('click', () => {
    state.balanceAsOfDate = '';
    document.getElementById('balanceAsOfInput').value = '';
    saveState();
    renderDashboard();
    showToast('Balance now counts all transactions');
  });

  document.getElementById('budgetInput').addEventListener('input', e => {
    const v = Number(e.target.value);
    if (v > 0) {
      state.budget = v;
      saveState();
      renderDashboard();
    }
  });

}
