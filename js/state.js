function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.transactions)) return parsed;
    }
  } catch (e) {
    // Ignore storage errors in sandboxed iframes
  }
  return {
    transactions: [],
    rules: DEFAULT_RULES.slice(),
    wealthItems: [],
    recurringItems: [],
    savingsGoals: [],
    ious: [],
    bankAccounts: [],
    budget: 45000,
    categoryBudgets: {},
    duplicatesSkipped: 0,
    isDemo: false,
    sheetUrl: '',
    sheetToken: '',
    sheetAutoSync: true,
    lastSyncAt: '',
    openingBalance: 0,
    balanceAsOfDate: '',
    sbUrl: '',
    sbKey: '',
    sbAutoSync: true,
    sbLastSync: '' 
  };
}

state = loadState();

let appStateSyncTimer = null;

function buildAppStateBundle() {
  const loanExtras = {};
  (Array.isArray(state.wealthItems) ? state.wealthItems : []).forEach(w => {
    if ((w.kind === 'loan' && (Number(w.rate) > 0 || Number(w.dueDay) > 0)) || w.bank) {
      loanExtras[String(w.id)] = { rate: Number(w.rate) || 0, dueDay: Number(w.dueDay) || 0, bank: w.bank || '' };
    }
  });
  const txExtras = {};
  (Array.isArray(state.transactions) ? state.transactions : []).forEach(t => {
    if (t.note || t.bank || t.linkedWealthId || t.recurringId) {
      txExtras[String(t.id)] = {
        note: t.note || '',
        bank: t.bank || '',
        linkedWealthId: t.linkedWealthId || '',
        linkedWealthDelta: Number(t.linkedWealthDelta) || 0,
        recurringId: t.recurringId || '',
        recurringMonth: t.recurringMonth || ''
      };
    }
  });
  return {
    recurringItems: Array.isArray(state.recurringItems) ? state.recurringItems : [],
    savingsGoals: Array.isArray(state.savingsGoals) ? state.savingsGoals : [],
    ious: Array.isArray(state.ious) ? state.ious : [],
    bankAccounts: Array.isArray(state.bankAccounts) ? state.bankAccounts : [],
    categoryBudgets: state.categoryBudgets && typeof state.categoryBudgets === 'object' ? state.categoryBudgets : {},
    budget: Number(state.budget) || 45000,
    rules: Array.isArray(state.rules) ? state.rules : [],
    openingBalance: Number(state.openingBalance) || 0,
    balanceAsOfDate: state.balanceAsOfDate || '',
    loanExtras,
    txExtras
  };
}

async function pushAppStateBundle() {
  if (!sbUser || !sbClient) return;
  const bundle = buildAppStateBundle();
  const { error } = await sbClient.from('wealth_items').upsert({
    id: 'app_state_v1_' + sbUser.id,
    user_id: sbUser.id,
    kind: 'app_state',
    name: 'RupeeFlow State',
    category: JSON.stringify(bundle),
    amount: 0,
    emi: 0
  }, { onConflict: 'id' });
  if (error) throw error;
}

function scheduleAppStateSync() {
  if (!sbUser || !sbClient || state.sbAutoSync === false) return;
  clearTimeout(appStateSyncTimer);
  appStateSyncTimer = setTimeout(() => {
    pushAppStateBundle().catch(() => {});
  }, 600);
}

function saveState(skipCloudSync = false) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    // Ignore storage errors
  }
  if (!skipCloudSync) scheduleAppStateSync();
}

