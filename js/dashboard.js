function renderDashboard() {
  const period = document.getElementById('dashMonthFilter').value;
  const list = period === 'all' ? state.transactions : state.transactions.filter(t => monthKey(t.date) === period);

  const expenses = list.filter(t => t.type === 'debit' && !t.isTransfer).reduce((s, t) => s + t.amount, 0);
  const income = list.filter(t => t.type === 'credit' && !t.isTransfer).reduce((s, t) => s + t.amount, 0);
  const net = income - expenses;
  const savingsRate = income > 0 ? Math.round((net / income) * 100) : null;

  document.getElementById('kpiExpenses').textContent = formatINR(expenses);
  document.getElementById('kpiIncome').textContent = formatINR(income);
  document.getElementById('kpiNet').textContent = (net < 0 ? '-' : '') + formatINR(Math.abs(net));
  document.getElementById('kpiNet').className = `mt-2 sm:mt-3 text-lg sm:text-2xl font-bold tabular-nums truncate ${net < 0 ? 'text-rose-600' : 'text-emerald-700'}`;
  document.getElementById('kpiSavingsRate').textContent = savingsRate !== null ? `Savings rate: ${savingsRate}%` : 'Savings rate: —';

  const stmtCount = list.filter(t => t.source === 'statement').length;
  const manualCount = list.filter(t => t.source === 'manual').length;
  document.getElementById('kpiCount').textContent = list.length;
  document.getElementById('kpiSourceSplit').textContent = `${stmtCount} stmt · ${manualCount} manual · ${state.duplicatesSkipped} dup skipped`;

  // Live Current Account Balance (Opening Balance is stored as a credit inflow entry, so Credits - Debits = Current Balance)
  const asOf = state.balanceAsOfDate || '';
  const balTx = asOf ? state.transactions.filter(t => t.date >= asOf) : state.transactions;
  const balCredits = balTx.filter(t => t.type === 'credit' && !t.isTransfer).reduce((s, t) => s + t.amount, 0);
  const balDebits = balTx.filter(t => t.type === 'debit' && !t.isTransfer).reduce((s, t) => s + t.amount, 0);
  const currentBal = balCredits - balDebits;
  const openEntry = state.transactions.find(t => t.id === 'opening_balance_inflow');

  const obInput = document.getElementById('openingBalanceInput');
  const aoInput = document.getElementById('balanceAsOfInput');
  if (document.activeElement !== obInput) obInput.value = openEntry ? openEntry.amount : (Number(state.openingBalance) || '');
  if (document.activeElement !== aoInput) aoInput.value = asOf;

  const curBalEl = document.getElementById('kpiCurrentBalance');
  curBalEl.textContent = (currentBal < 0 ? '-' : '') + formatINR(Math.abs(currentBal));
  curBalEl.className = `mt-2 text-3xl font-bold tracking-tight tabular-nums ${currentBal < 0 ? 'text-rose-300' : 'text-white'}`;
  const sinceTxt = asOf ? ` since ${formatDateShort(asOf)}` : ' across all entries';
  const openTxt = openEntry ? ` · Opening inflow: ${formatINR(openEntry.amount)}` : '';
  document.getElementById('balanceBreakdown').textContent = `${formatINR(balCredits)} total inflow − ${formatINR(balDebits)} total outflow${sinceTxt}${openTxt}`;

  const balForm = document.getElementById('openingBalanceForm');
  const balEditBtn = document.getElementById('btnEditBalance');
  if (balForm && balEditBtn) {
    const showForm = currentBal === 0 || window.isBalanceEditing;
    balForm.classList.toggle('hidden', !showForm);
    balEditBtn.classList.toggle('hidden', currentBal === 0);
    const span = balEditBtn.querySelector('span');
    if (span) span.textContent = window.isBalanceEditing ? 'Close' : 'Edit';
  }

  renderBankBreakdown(asOf);

  // Net Worth summary strip (Bank Balance + Investments - Loans)
  const wItems = Array.isArray(state.wealthItems) ? state.wealthItems : [];
  const invItems = wItems.filter(w => w.kind === 'investment');
  const loanItems = wItems.filter(w => w.kind === 'loan');
  const invTotal = invItems.reduce((sum, w) => sum + (Number(w.amount) || 0), 0);
  const loanTotal = loanItems.reduce((sum, w) => sum + (Number(w.amount) || 0), 0);
  const emiTotal = loanItems.reduce((sum, w) => sum + (Number(w.emi) || 0), 0);
  const totalAssets = Math.max(0, currentBal) + invTotal;
  const netWorth = currentBal + invTotal - loanTotal;

  const nwEl = document.getElementById('nwTotal');
  nwEl.textContent = (netWorth < 0 ? '-' : '') + formatINR(Math.abs(netWorth));
  nwEl.className = `mt-0.5 text-lg font-bold tabular-nums ${netWorth < 0 ? 'text-rose-600' : 'text-slate-900'}`;
  document.getElementById('nwInvestments').textContent = formatINR(invTotal);
  document.getElementById('nwInvCount').textContent = `${invItems.length} item${invItems.length === 1 ? '' : 's'} · Manage →`;
  document.getElementById('nwLoans').textContent = formatINR(loanTotal);
  document.getElementById('nwLoanMeta').textContent = `${formatINR(emiTotal)}/mo EMI · Manage →`;

  const barTotal = totalAssets + loanTotal;
  const assetPct = barTotal > 0 ? Math.round((totalAssets / barTotal) * 100) : 100;
  const debtPct = barTotal > 0 ? 100 - assetPct : 0;
  document.getElementById('nwAssetsBar').style.width = `${assetPct}%`;
  document.getElementById('nwDebtBar').style.width = `${debtPct}%`;
  document.getElementById('nwAssetsLabel').textContent = `Assets: ${formatINR(totalAssets)} (${assetPct}%)`;
  document.getElementById('nwDebtLabel').textContent = `Debt: ${formatINR(loanTotal)} (${debtPct}%)`;

  // Budget bar (scales against selected period: if All Months, use latest month)
  document.getElementById('budgetInput').value = state.budget;
  let budgetExpense = expenses;
  let budgetSub = 'Selected period expenses vs monthly cap.';
  let budgetList = list;
  let budgetPeriodLabel = period === 'all' ? 'All Months' : monthLabel(period);
  if (period === 'all' && state.transactions.length > 0) {
    const latestM = Array.from(new Set(state.transactions.map(t => monthKey(t.date)).filter(Boolean))).sort().pop();
    budgetList = state.transactions.filter(t => monthKey(t.date) === latestM);
    budgetExpense = budgetList
      .filter(t => t.type === 'debit' && !t.isTransfer)
      .reduce((s, t) => s + t.amount, 0);
    budgetSub = `Showing latest month (${monthLabel(latestM)}) against your monthly budget.`;
    budgetPeriodLabel = monthLabel(latestM);
  }
  const pct = state.budget > 0 ? Math.round((budgetExpense / state.budget) * 100) : 0;
  const barFill = document.getElementById('budgetBarFill');
  barFill.style.width = `${Math.min(pct, 100)}%`;
  barFill.className = `h-full rounded-full transition-all duration-300 ${pct > 100 ? 'bg-rose-500' : pct > 80 ? 'bg-amber-500' : 'bg-emerald-500'}`;
  document.getElementById('budgetSubtitle').textContent = budgetSub;
  document.getElementById('budgetUsedLabel').textContent = `${formatINR(budgetExpense)} spent of ${formatINR(state.budget)}`;
  document.getElementById('budgetPctLabel').textContent = `${pct}% of budget`;

  renderCategoryBudgets(budgetList, budgetPeriodLabel);
  renderInsights(period, list);
  renderDashboardRecurring();
  renderDashboardGoals();

  // Recent Transactions (top 6)
  const recent = list.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const recentBody = document.getElementById('recentTxBody');
  const recentMobile = document.getElementById('recentTxMobileList');
  if (recent.length === 0) {
    recentBody.innerHTML = `<tr><td colspan="5" class="px-5 py-8 text-center text-xs text-slate-400">No transactions yet. Upload a bank statement or parse a Gmail alert to begin.</td></tr>`;
    if (recentMobile) recentMobile.innerHTML = `<div class="px-4 py-8 text-center text-sm text-slate-400">No transactions yet. Tap + Add or Upload to begin.</div>`;
  } else {
    if (recentMobile) {
      recentMobile.innerHTML = recent.map(t => `
        <div class="px-4 py-3 flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="text-sm font-semibold text-slate-900 break-words leading-snug">${escapeHtml(t.description)}</p>
            ${t.note ? `<p class="text-xs text-emerald-700 mt-0.5">${escapeHtml(t.note)}</p>` : ''}
            <p class="text-xs text-slate-500 mt-0.5">${formatDateShort(t.date)} · ${escapeHtml(t.category)}${t.isTransfer ? ' · Transfer' : ''}</p>
          </div>
          <span class="text-sm font-bold tabular-nums shrink-0 ${t.isTransfer ? 'text-slate-400 line-through' : t.type === 'credit' ? 'text-emerald-600' : 'text-rose-600'}">
            ${t.type === 'credit' ? '+' : '-'}${formatINR(t.amount)}
          </span>
        </div>
      `).join('');
    }
    recentBody.innerHTML = recent.map(t => `
      <tr class="hover:bg-slate-50/70">
        <td class="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">${formatDateShort(t.date)}</td>
        <td class="px-5 py-3 text-xs font-medium text-slate-900 min-w-[220px] max-w-md whitespace-normal break-words leading-snug">${escapeHtml(t.description)} ${t.isTransfer ? '<span class="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">Transfer</span>' : ''}</td>
        <td class="px-5 py-3 text-xs text-slate-600 whitespace-nowrap">${escapeHtml(t.category)}</td>
        <td class="px-5 py-3 whitespace-nowrap">${sourceBadge(t.source)}</td>
        <td class="px-5 py-3 text-xs font-semibold text-right whitespace-nowrap tabular-nums ${t.isTransfer ? 'text-slate-400 line-through' : t.type === 'credit' ? 'text-emerald-600' : 'text-rose-600'}">
          ${t.type === 'credit' ? '+' : '-'}${formatINR(t.amount)}
        </td>
      </tr>
    `).join('');
  }

  renderCharts(list);
}

function getBankBalances(asOf = '') {
  const configured = Array.isArray(state.bankAccounts) ? state.bankAccounts : [];
  const bankMap = new Map();
  configured.forEach(b => {
    bankMap.set(b.name, { id: b.id, name: b.name, opening: Number(b.openingBalance) || 0, credits: 0, debits: 0, configured: true });
  });
  let unassignedCredits = 0;
  let unassignedDebits = 0;
  const txList = asOf ? state.transactions.filter(t => t.date >= asOf) : state.transactions;
  txList.forEach(t => {
    if (t.isTransfer || t.id === 'opening_balance_inflow') return;
    const bankName = (t.bank || '').trim();
    if (bankName) {
      if (!bankMap.has(bankName)) {
        bankMap.set(bankName, { id: '', name: bankName, opening: 0, credits: 0, debits: 0, configured: false });
      }
      const entry = bankMap.get(bankName);
      if (t.type === 'credit') entry.credits += Number(t.amount) || 0;
      else entry.debits += Number(t.amount) || 0;
    } else {
      if (t.type === 'credit') unassignedCredits += Number(t.amount) || 0;
      else unassignedDebits += Number(t.amount) || 0;
    }
  });
  const banks = Array.from(bankMap.values()).map(b => ({
    ...b,
    balance: Math.round((b.opening + b.credits - b.debits) * 100) / 100
  }));
  return {
    banks,
    unassignedNet: Math.round((unassignedCredits - unassignedDebits) * 100) / 100,
    hasUnassigned: unassignedCredits > 0 || unassignedDebits > 0
  };
}

function populateBankSelects() {
  const banks = Array.isArray(state.bankAccounts) ? state.bankAccounts : [];
  const names = Array.from(new Set([
    ...banks.map(b => b.name),
    ...state.transactions.map(t => (t.bank || '').trim()).filter(Boolean)
  ]));
  const opts = `<option value="">— Unassigned —</option>` +
    names.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
  ['mBank', 'mapBankAccount', 'recBank', 'txBulkBankSelect'].forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = opts;
    if (prev && names.includes(prev)) sel.value = prev;
  });
}

function renderBankBreakdown(asOf = '') {
  populateBankSelects();
  const strip = document.getElementById('bankBreakdownStrip');
  if (!strip) return;
  const { banks, unassignedNet, hasUnassigned } = getBankBalances(asOf);
  if (banks.length === 0) {
    strip.classList.add('hidden');
    strip.innerHTML = '';
    return;
  }
  strip.classList.remove('hidden');
  let html = banks.map(b => `
    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/10 text-[11px] text-slate-200 tabular-nums">
      <span class="font-semibold text-white">${escapeHtml(b.name)}:</span>
      <span class="${b.balance < 0 ? 'text-rose-300' : 'text-emerald-300'} font-bold">${b.balance < 0 ? '-' : ''}${formatINR(Math.abs(b.balance))}</span>
    </span>
  `).join('');
  if (hasUnassigned) {
    html += `
      <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] text-slate-300 tabular-nums">
        <span>Unassigned:</span>
        <span class="font-semibold">${unassignedNet < 0 ? '-' : ''}${formatINR(Math.abs(unassignedNet))}</span>
      </span>`;
  }
  strip.innerHTML = html;
}

