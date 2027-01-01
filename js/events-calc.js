function bindCalcEvents() {
  // Loan Prepayment Simulator
  const prepayModal = document.getElementById('prepayModal');
  const simulateLoan = (balance, emi, annualRate, lumpSum, extraMonthly) => {
    let P = Math.max(0, (Number(balance) || 0) - (Number(lumpSum) || 0));
    const E = (Number(emi) || 0) + (Number(extraMonthly) || 0);
    const r = ((Number(annualRate) || 0) / 100) / 12;
    if (P <= 0) return { months: 0, interest: 0, valid: true };
    if (E <= 0) return { months: 0, interest: 0, valid: false, reason: 'Add a monthly EMI to simulate.' };
    if (r > 0 && E <= P * r) return { months: 0, interest: 0, valid: false, reason: 'EMI is less than monthly interest.' };
    let months = 0;
    let totalInterest = 0;
    while (P > 0.01 && months < 600) {
      const interest = P * r;
      totalInterest += interest;
      P = P + interest - E;
      months++;
    }
    return { months, interest: Math.round(totalInterest), valid: true };
  };
  const updatePrepayResult = () => {
    const sel = document.getElementById('prepayLoanSelect');
    const box = document.getElementById('prepayResultBox');
    const loans = (Array.isArray(state.wealthItems) ? state.wealthItems : []).filter(w => w.kind === 'loan');
    const loan = loans.find(l => l.id === sel.value);
    if (!loan) {
      box.innerHTML = '<p class="text-slate-400 text-center py-2">Add a loan in Wealth first to simulate prepayments.</p>';
      return;
    }
    const lump = Math.max(0, parseFloat(document.getElementById('prepayLumpInput').value) || 0);
    const extra = Math.max(0, parseFloat(document.getElementById('prepayExtraInput').value) || 0);
    const base = simulateLoan(loan.amount, loan.emi, loan.rate, 0, 0);
    const sim = simulateLoan(loan.amount, loan.emi, loan.rate, lump, extra);
    if (!base.valid) {
      box.innerHTML = `<p class="text-rose-600 font-medium">${escapeHtml(base.reason)}</p>`;
      return;
    }
    const monthsSaved = Math.max(0, base.months - sim.months);
    const interestSaved = Math.max(0, base.interest - sim.interest);
    box.innerHTML = `
      <div class="flex justify-between"><span class="text-slate-500">Current Payoff:</span><span class="font-semibold text-slate-800">${base.months} EMIs (${formatINR(base.interest)} interest)</span></div>
      <div class="flex justify-between"><span class="text-slate-500">With Prepayment:</span><span class="font-bold text-emerald-600">${sim.months} EMIs (${formatINR(sim.interest)} interest)</span></div>
      <div class="pt-2 border-t border-slate-200 flex justify-between items-center">
        <span class="font-semibold text-slate-700">You Save:</span>
        <span class="font-bold text-emerald-700">${monthsSaved} mo earlier · ${formatINR(interestSaved)}</span>
      </div>`;
  };
  const closePrepay = () => prepayModal.classList.add('hidden');
  document.getElementById('btnOpenPrepayModal').addEventListener('click', () => {
    const loans = (Array.isArray(state.wealthItems) ? state.wealthItems : []).filter(w => w.kind === 'loan');
    const sel = document.getElementById('prepayLoanSelect');
    sel.innerHTML = loans.length
      ? loans.map(l => `<option value="${escapeHtml(l.id)}">${escapeHtml(l.name)} — ${formatINR(l.amount)} @ ${Number(l.rate) || 0}%</option>`).join('')
      : '<option value="">No loans added</option>';
    updatePrepayResult();
    prepayModal.classList.remove('hidden');
  });
  ['prepayLoanSelect', 'prepayLumpInput', 'prepayExtraInput'].forEach(id => {
    document.getElementById(id).addEventListener('input', updatePrepayResult);
    document.getElementById(id).addEventListener('change', updatePrepayResult);
  });
  document.getElementById('btnClosePrepayModal').addEventListener('click', closePrepay);
  prepayModal.addEventListener('click', e => { if (e.target === prepayModal) closePrepay(); });

  // SIP & Compounding Calculator
  const sipModal = document.getElementById('sipModal');
  const updateSipResult = () => {
    const current = Math.max(0, parseFloat(document.getElementById('sipCurrentInput').value) || 0);
    const monthly = Math.max(0, parseFloat(document.getElementById('sipMonthlyInput').value) || 0);
    const annualRate = Math.max(0, parseFloat(document.getElementById('sipRateInput').value) || 0);
    const years = Math.max(1, Math.min(50, parseInt(document.getElementById('sipYearsInput').value, 10) || 1));
    const months = years * 12;
    const r = (annualRate / 100) / 12;

    const fvCurrent = r > 0 ? current * Math.pow(1 + r, months) : current;
    const fvSip = r > 0 ? monthly * ((Math.pow(1 + r, months) - 1) / r) * (1 + r) : monthly * months;
    const totalValue = Math.round(fvCurrent + fvSip);
    const totalInvested = Math.round(current + monthly * months);
    const estGains = Math.max(0, totalValue - totalInvested);

    document.getElementById('sipResultBox').innerHTML = `
      <div class="flex justify-between"><span class="text-slate-500">Total Invested:</span><span class="font-semibold text-slate-800">${formatINR(totalInvested)}</span></div>
      <div class="flex justify-between"><span class="text-slate-500">Est. Wealth Gain:</span><span class="font-semibold text-emerald-600">+${formatINR(estGains)}</span></div>
      <div class="pt-2 border-t border-slate-200 flex justify-between items-center">
        <span class="font-semibold text-slate-700">Future Value (${years}y):</span>
        <span class="text-sm font-bold text-emerald-700">${formatINR(totalValue)}</span>
      </div>`;
  };
  const closeSip = () => sipModal.classList.add('hidden');
  document.getElementById('btnOpenSipModal').addEventListener('click', () => {
    const invTotal = (Array.isArray(state.wealthItems) ? state.wealthItems : [])
      .filter(w => w.kind === 'investment')
      .reduce((s, w) => s + (Number(w.amount) || 0), 0);
    document.getElementById('sipCurrentInput').value = Math.round(invTotal);
    updateSipResult();
    sipModal.classList.remove('hidden');
  });
  ['sipCurrentInput', 'sipMonthlyInput', 'sipRateInput', 'sipYearsInput'].forEach(id => {
    document.getElementById(id).addEventListener('input', updateSipResult);
  });
  document.getElementById('btnCloseSipModal').addEventListener('click', closeSip);
  sipModal.addEventListener('click', e => { if (e.target === sipModal) closeSip(); });

  // Confirm Log Recurring Modal
  const recLogModal = document.getElementById('recLogConfirmModal');
  const closeRecLogModal = () => {
    pendingRecLogId = null;
    recLogModal.classList.add('hidden');
  };
  document.getElementById('btnCancelRecLog').addEventListener('click', closeRecLogModal);
  recLogModal.addEventListener('click', e => { if (e.target === recLogModal) closeRecLogModal(); });
  document.getElementById('btnConfirmRecLog').addEventListener('click', () => {
    const id = pendingRecLogId;
    closeRecLogModal();
    if (id) logRecurringItem(id);
  });

  // Confirm Delete Transaction Modal
  const delTxModal = document.getElementById('delTxConfirmModal');
  const closeDelTxModal = () => {
    pendingDeleteTxItems = [];
    delTxModal.classList.add('hidden');
  };
  document.getElementById('btnCancelDelTx').addEventListener('click', closeDelTxModal);
  delTxModal.addEventListener('click', e => { if (e.target === delTxModal) closeDelTxModal(); });
  document.getElementById('btnConfirmDelTx').addEventListener('click', () => {
    const items = pendingDeleteTxItems.slice();
    closeDelTxModal();
    if (items.length > 0) deleteTransactionsWithUndo(items);
  });

  // Global Escape key to close any open modal
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    ['addModal', 'confirmModal', 'delTxConfirmModal', 'recLogConfirmModal', 'banksModal', 'pdfPasswordModal', 'catBudgetModal', 'prepayModal', 'sipModal', 'installAppModal', 'mobileMoreSheet']
      .forEach(id => document.getElementById(id)?.classList.add('hidden'));
  });

  // Category Budgets Modal
  const catBudgetModal = document.getElementById('catBudgetModal');
  const closeCatBudgetModal = () => catBudgetModal.classList.add('hidden');
  document.getElementById('btnOpenCatBudgets').addEventListener('click', () => {
    const caps = state.categoryBudgets && typeof state.categoryBudgets === 'object' ? state.categoryBudgets : {};
    const expCats = CATEGORIES.filter(c => !['Opening Balance', 'Income / Salary', 'Refund / Cashback', 'Transfer / CC Bill'].includes(c));
    document.getElementById('catBudgetInputs').innerHTML = expCats.map(c => `
      <div class="flex items-center justify-between gap-3">
        <label class="text-xs font-medium text-slate-700 truncate">${escapeHtml(c)}</label>
        <input type="number" min="0" step="500" data-cat="${escapeHtml(c)}" value="${caps[c] ? Number(caps[c]) : ''}" placeholder="No limit" class="w-28 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500" />
      </div>
    `).join('');
    catBudgetModal.classList.remove('hidden');
  });
  document.getElementById('btnCloseCatBudgetModal').addEventListener('click', closeCatBudgetModal);
  document.getElementById('btnCancelCatBudgetModal').addEventListener('click', closeCatBudgetModal);
  catBudgetModal.addEventListener('click', e => { if (e.target === catBudgetModal) closeCatBudgetModal(); });
  document.getElementById('catBudgetForm').addEventListener('submit', e => {
    e.preventDefault();
    const nextCaps = {};
    document.querySelectorAll('#catBudgetInputs input[data-cat]').forEach(inp => {
      const val = parseFloat(inp.value);
      if (val > 0) nextCaps[inp.dataset.cat] = val;
    });
    state.categoryBudgets = nextCaps;
    saveState();
    closeCatBudgetModal();
    renderDashboard();
    showToast('Category caps saved');
  });

}
