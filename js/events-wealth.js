function bindWealthEvents() {
  // Tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  const setWealthSection = (section = 'all') => {
    document.querySelectorAll('#wealthSubNav [data-wealth-tab]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.wealthTab === section);
    });
    document.querySelectorAll('#tab-wealth [data-wealth-section]').forEach(sec => {
      sec.classList.toggle('hidden', section !== 'all' && sec.dataset.wealthSection !== section);
    });
  };
  document.querySelectorAll('#wealthSubNav [data-wealth-tab]').forEach(btn => {
    btn.addEventListener('click', () => setWealthSection(btn.dataset.wealthTab));
  });

  document.getElementById('btnViewAllTx').addEventListener('click', () => switchTab('transactions'));
  document.getElementById('btnJumpInvestments').addEventListener('click', () => { switchTab('wealth'); setWealthSection('assets'); });
  document.getElementById('btnJumpLoans').addEventListener('click', () => { switchTab('wealth'); setWealthSection('assets'); });
  document.getElementById('btnJumpRecurring').addEventListener('click', () => { switchTab('wealth'); setWealthSection('recurring'); });
  document.getElementById('btnJumpGoals').addEventListener('click', () => { switchTab('wealth'); setWealthSection('goals'); });

  document.querySelectorAll('[data-toggle-form]').forEach(btn => {
    btn.addEventListener('click', e => {
      const form = document.getElementById(e.currentTarget.dataset.toggleForm);
      if (!form) return;
      const isHidden = form.classList.toggle('hidden');
      if (!isHidden) form.classList.add('grid');
      e.currentTarget.textContent = isHidden ? '+ Add' : 'Close';
    });
  });

  document.getElementById('addGoalForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('goalName').value.trim();
    const target = parseFloat(document.getElementById('goalTarget').value);
    const saved = Math.max(0, parseFloat(document.getElementById('goalSaved').value) || 0);
    const deadline = document.getElementById('goalDeadline').value || '';
    if (!name || !(target > 0)) return;
    if (!Array.isArray(state.savingsGoals)) state.savingsGoals = [];
    state.savingsGoals.push({
      id: 'goal_' + Date.now(),
      name,
      target,
      saved,
      deadline
    });
    saveState();
    e.target.reset();
    renderGoals();
    renderDashboardGoals();
    showToast(`Added goal: ${name}`);
  });

  document.getElementById('addIouForm').addEventListener('submit', e => {
    e.preventDefault();
    const person = document.getElementById('iouPerson').value.trim();
    const note = document.getElementById('iouNote').value.trim();
    const amount = parseFloat(document.getElementById('iouAmount').value);
    const direction = document.getElementById('iouDirection').value;
    if (!person || !note || !(amount > 0)) return;
    if (!Array.isArray(state.ious)) state.ious = [];
    state.ious.unshift({
      id: 'iou_' + Date.now(),
      person,
      note,
      amount,
      direction,
      settled: false
    });
    saveState();
    e.target.reset();
    renderIous();
    showToast(`Added IOU with ${person}`);
  });

  document.getElementById('recWealthLink').addEventListener('change', e => {
    const id = e.target.value;
    if (!id || !Array.isArray(state.wealthItems)) return;
    const w = state.wealthItems.find(x => x.id === id);
    if (!w) return;
    document.getElementById('recCat').value = w.kind === 'loan' ? 'Loan' : 'Investment';
    document.getElementById('recType').value = 'debit';
  });

  document.getElementById('addRecurringForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('recName').value.trim();
    const amount = parseFloat(document.getElementById('recAmount').value);
    const day = Math.min(31, Math.max(1, parseInt(document.getElementById('recDay').value, 10) || 1));
    const type = document.getElementById('recType').value;
    const category = document.getElementById('recCat').value;
    const bank = document.getElementById('recBank') ? document.getElementById('recBank').value : '';
    const linkedWealthId = document.getElementById('recWealthLink').value;
    if (!name || !(amount > 0)) return;
    if (!Array.isArray(state.recurringItems)) state.recurringItems = [];
    state.recurringItems.push({
      id: 'rec_' + Date.now(),
      name,
      amount,
      day,
      type,
      category,
      bank,
      linkedWealthId: linkedWealthId || '',
      lastLoggedMonth: ''
    });
    saveState();
    e.target.reset();
    document.getElementById('recDay').value = '5';
    renderRecurring();
    renderDashboardRecurring();
    lucide.createIcons();
    showToast(`Added recurring item: ${name}`);
  });
  document.getElementById('addInvForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('invName').value.trim();
    const category = document.getElementById('invCat').value;
    const amount = Math.max(0, parseFloat(document.getElementById('invAmount').value) || 0);
    const bank = document.getElementById('invBank') ? document.getElementById('invBank').value : '';
    if (!name) return;
    const item = { id: 'inv_' + Date.now(), kind: 'investment', name, category, amount, emi: 0, bank };
    if (!Array.isArray(state.wealthItems)) state.wealthItems = [];
    state.wealthItems.push(item);
    syncLoanToRecurring(item);
    saveState();
    upsertWealthSupabase(item);
    e.target.reset();
    renderDashboard();
    renderWealth();
    showToast(`Added investment: ${name}`);
  });
  document.getElementById('addLoanForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('loanName').value.trim();
    const category = document.getElementById('loanCat').value;
    const amount = Math.max(0, parseFloat(document.getElementById('loanAmount').value) || 0);
    const emi = Math.max(0, parseFloat(document.getElementById('loanEmi').value) || 0);
    const rate = Math.max(0, Math.min(100, parseFloat(document.getElementById('loanRate').value) || 0));
    const rawDay = parseInt(document.getElementById('loanDueDay').value, 10);
    const dueDay = rawDay > 0 ? Math.min(31, Math.max(1, rawDay)) : 0;
    const bank = document.getElementById('loanBank') ? document.getElementById('loanBank').value : '';
    if (!name) return;
    const item = { id: 'loan_' + Date.now(), kind: 'loan', name, category, amount, emi, rate, dueDay, bank };
    if (!Array.isArray(state.wealthItems)) state.wealthItems = [];
    state.wealthItems.push(item);
    syncLoanToRecurring(item);
    saveState();
    upsertWealthSupabase(item);
    e.target.reset();
    renderDashboard();
    renderWealth();
    showToast(`Added loan: ${name}`);
  });

}
