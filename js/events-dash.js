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
    container.innerHTML = banks.map(b => {
      const netTx = Math.round((b.credits - b.debits) * 100) / 100;
      return `
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-2">
        <div class="min-w-0">
          <p class="text-xs font-bold text-slate-900 truncate">${escapeHtml(b.name)}</p>
          <p class="text-[11px] text-slate-500 tabular-nums">Net tx: ${netTx < 0 ? '-' : '+'}${formatINR(Math.abs(netTx))}</p>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <input type="number" step="0.01" data-bank-name="${escapeHtml(b.name)}" data-bank-net="${netTx}" class="w-28 px-2 py-1 rounded border border-slate-200 bg-white text-xs font-semibold text-right tabular-nums" value="${b.balance}" title="Current balance (₹)" />
          ${b.configured ? `<button type="button" data-bank-del="${escapeHtml(b.id)}" class="p-1 text-slate-400 hover:text-rose-600" title="Remove bank">×</button>` : ''}
        </div>
      </div>`;
    }).join('');
    container.querySelectorAll('[data-bank-name]').forEach(inp => {
      inp.addEventListener('change', e => {
        const bName = e.currentTarget.dataset.bankName;
        const netTx = parseFloat(e.currentTarget.dataset.bankNet) || 0;
        const targetBal = parseFloat(e.currentTarget.value);
        if (isNaN(targetBal)) return;
        if (!Array.isArray(state.bankAccounts)) state.bankAccounts = [];
        let b = state.bankAccounts.find(x => x.name.toLowerCase() === bName.toLowerCase());
        const nextOpening = Math.round((targetBal - netTx) * 100) / 100;
        if (b) {
          b.openingBalance = nextOpening;
        } else {
          state.bankAccounts.push({ id: 'bank_' + Date.now(), name: bName, openingBalance: nextOpening });
        }
        saveState();
        renderDashboard();
        renderBanksModalList();
        showToast(`Set ${bName} balance to ${formatINR(targetBal)}`);
      });
    });
    container.querySelectorAll('[data-bank-del]').forEach(btn => {
      btn.addEventListener('click', e => {
        const id = e.currentTarget.dataset.bankDel;
        const target = (state.bankAccounts || []).find(x => x.id === id);
        requestConfirm(
          'Remove bank?',
          `Remove "${target ? target.name : 'this bank'}"? Its transactions will become unassigned.`,
          () => {
            const delKey = target ? String(target.name || '').trim().toLowerCase() : '';
            state.bankAccounts = (state.bankAccounts || []).filter(x => x.id !== id);
            if (delKey) {
              state.transactions.forEach(t => {
                if (String(t.bank || '').trim().toLowerCase() === delKey) t.bank = '';
              });
            }
            saveState();
            renderAll();
            renderBanksModalList();
            showToast('Bank removed');
          },
          'Yes, Remove'
        );
      });
    });

    const assignWrap = document.getElementById('assignUnassignedWrap');
    const unassignedList = state.transactions.filter(t => !(t.bank || '').trim());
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
      if (!(t.bank || '').trim()) {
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
    const rawBal = document.getElementById('bankOpeningInput').value;
    if (!name) return;
    if (!Array.isArray(state.bankAccounts)) state.bankAccounts = [];
    const normKey = name.toLowerCase();
    const asOf = state.balanceAsOfDate || '';
    const netTx = (asOf ? state.transactions.filter(t => t.date >= asOf) : state.transactions)
      .filter(t => !t.isTransfer && String(t.bank || '').trim().toLowerCase() === normKey)
      .reduce((s, t) => s + (t.type === 'credit' ? Number(t.amount) || 0 : -(Number(t.amount) || 0)), 0);
    const hasTarget = rawBal !== '' && !isNaN(parseFloat(rawBal));
    const openingBalance = hasTarget ? Math.round((parseFloat(rawBal) - netTx) * 100) / 100 : 0;
    const existing = state.bankAccounts.find(b => b.name.toLowerCase() === normKey);
    if (existing) {
      if (hasTarget) existing.openingBalance = openingBalance;
    } else {
      state.bankAccounts.push({ id: 'bank_' + Date.now(), name, openingBalance });
    }
    state.transactions.forEach(t => {
      if (String(t.bank || '').trim().toLowerCase() === normKey) t.bank = existing ? existing.name : name;
    });
    saveState();
    e.target.reset();
    renderAll();
    renderBanksModalList();
    showToast(`Saved bank: ${name}`);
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
