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

  // Bank Accounts Modal
  const banksModal = document.getElementById('banksModal');
  const renderBanksModalList = () => {
    const container = document.getElementById('banksModalList');
    if (!container) return;
    const { banks } = getBankBalances(state.balanceAsOfDate || '');
    const configured = Array.isArray(state.bankAccounts) ? state.bankAccounts : [];
    if (configured.length === 0 && banks.length === 0) {
      container.innerHTML = '<p class="text-xs text-slate-400 text-center py-6">No bank accounts added yet. Add HDFC, ICICI, SBI, etc. above.</p>';
      return;
    }
    container.innerHTML = banks.map(b => `
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <p class="text-xs font-bold text-slate-900 truncate">${escapeHtml(b.name)}</p>
          <p class="text-[11px] text-slate-500 tabular-nums">Current: <span class="font-semibold ${b.balance < 0 ? 'text-rose-600' : 'text-emerald-700'}">${b.balance < 0 ? '-' : ''}${formatINR(Math.abs(b.balance))}</span></p>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          ${b.configured ? `
            <input type="number" step="0.01" data-bank-open="${escapeHtml(b.id)}" class="w-24 px-2 py-1 rounded border border-slate-200 bg-white text-xs text-right tabular-nums" value="${b.opening}" title="Opening balance (₹)" />
            <button type="button" data-bank-del="${escapeHtml(b.id)}" class="p-1 text-slate-400 hover:text-rose-600" title="Remove bank">×</button>
          ` : `<span class="text-[10px] text-slate-400">From tx</span>`}
        </div>
      </div>
    `).join('');
    container.querySelectorAll('[data-bank-open]').forEach(inp => {
      inp.addEventListener('change', e => {
        const b = (state.bankAccounts || []).find(x => x.id === e.currentTarget.dataset.bankOpen);
        if (b) {
          b.openingBalance = parseFloat(e.currentTarget.value) || 0;
          saveState();
          renderDashboard();
          renderBanksModalList();
          showToast(`Updated ${b.name} opening balance`);
        }
      });
    });
    container.querySelectorAll('[data-bank-del]').forEach(btn => {
      btn.addEventListener('click', e => {
        const id = e.currentTarget.dataset.bankDel;
        state.bankAccounts = (state.bankAccounts || []).filter(x => x.id !== id);
        saveState();
        renderDashboard();
        renderBanksModalList();
        showToast('Bank removed');
      });
    });

    const assignWrap = document.getElementById('assignUnassignedWrap');
    const unassignedList = state.transactions.filter(t => !(t.bank || '').trim() && t.id !== 'opening_balance_inflow');
    if (assignWrap && unassignedList.length > 0 && banks.length > 0) {
      assignWrap.classList.remove('hidden');
      document.getElementById('assignUnassignedCount').textContent = `${unassignedList.length} unassigned transaction${unassignedList.length === 1 ? '' : 's'} — move all to:`;
      document.getElementById('assignUnassignedBankSelect').innerHTML = banks.map(b => `<option value="${escapeHtml(b.name)}">${escapeHtml(b.name)}</option>`).join('');
    } else if (assignWrap) {
      assignWrap.classList.add('hidden');
    }
  };
  const closeBanksModal = () => banksModal.classList.add('hidden');
  document.getElementById('btnAssignUnassignedBank').addEventListener('click', () => {
    const bankName = document.getElementById('assignUnassignedBankSelect').value;
    if (!bankName) return;
    let count = 0;
    state.transactions.forEach(t => {
      if (!(t.bank || '').trim() && t.id !== 'opening_balance_inflow') {
        t.bank = bankName;
        count++;
      }
    });
    saveState();
    renderAll();
    renderBanksModalList();
    showToast(`Assigned ${count} transaction${count === 1 ? '' : 's'} to ${bankName}`);
  });
  document.getElementById('btnOpenBanksModal').addEventListener('click', () => {
    renderBanksModalList();
    banksModal.classList.remove('hidden');
  });
  document.getElementById('btnCloseBanksModal').addEventListener('click', closeBanksModal);
  banksModal.addEventListener('click', e => { if (e.target === banksModal) closeBanksModal(); });
  document.getElementById('addBankForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('bankNameInput').value.trim();
    const openingBalance = parseFloat(document.getElementById('bankOpeningInput').value) || 0;
    if (!name) return;
    if (!Array.isArray(state.bankAccounts)) state.bankAccounts = [];
    const existing = state.bankAccounts.find(b => b.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      existing.openingBalance = openingBalance;
    } else {
      state.bankAccounts.push({ id: 'bank_' + Date.now(), name, openingBalance });
    }
    saveState();
    e.target.reset();
    renderDashboard();
    renderBanksModalList();
    showToast(`Saved bank: ${name}`);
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
