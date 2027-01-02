// ============== SUPABASE CLOUD SYNC ==============
let sbClient = null;
let sbUser = null;

function initSupabaseClient() {
  const url = (document.getElementById('sbUrlInput').value || state.sbUrl || '').trim();
  const key = (document.getElementById('sbKeyInput').value || state.sbKey || '').trim();
  if (!url || !key || !url.startsWith('https://') || !window.supabase) return null;
  if (!sbClient || state.sbUrl !== url || state.sbKey !== key) {
    state.sbUrl = url;
    state.sbKey = key;
    saveState();
    sbClient = window.supabase.createClient(url, key);
  }
  return sbClient;
}

function updateSupabaseUI() {
  const urlEl = document.getElementById('sbUrlInput');
  const keyEl = document.getElementById('sbKeyInput');
  if (urlEl && !urlEl.value && state.sbUrl) urlEl.value = state.sbUrl;
  if (keyEl && !keyEl.value && state.sbKey) keyEl.value = state.sbKey;
  const autoCb = document.getElementById('sbAutoSyncCb');
  if (autoCb) autoCb.checked = state.sbAutoSync !== false;

  const pill = document.getElementById('sbStatusPill');
  const authBox = document.getElementById('sbAuthBox');
  const connBar = document.getElementById('sbConnectedBar');
  const hdrLabel = document.getElementById('headerSyncLabel');
  const hdrBtn = document.getElementById('btnHeaderSync');

  if (sbUser) {
    pill.textContent = 'Connected';
    pill.className = 'self-start sm:self-auto px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-100 text-indigo-800';
    authBox.classList.add('hidden');
    connBar.classList.remove('hidden');
    connBar.classList.add('flex');
    document.getElementById('sbUserEmail').textContent = sbUser.email || 'Account';
    hdrLabel.textContent = 'Supabase Synced';
    hdrBtn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-xs font-semibold hover:bg-indigo-100 whitespace-nowrap shrink-0';
  } else {
    pill.textContent = 'Not Connected';
    pill.className = 'self-start sm:self-auto px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-200 text-slate-700';
    authBox.classList.remove('hidden');
    connBar.classList.add('hidden');
    connBar.classList.remove('flex');
  }
}

async function sbPull(silent = false) {
  const client = initSupabaseClient();
  if (!client || !sbUser) { if (!silent) showToast('Sign in to Supabase first.', 'warn'); return; }
  try {
    const { data, error } = await client
      .from('transactions')
      .select('*')
      .eq('user_id', sbUser.id)
      .order('date', { ascending: false })
      .range(0, 4999);
    if (error) throw error;

    let wData = null;
    let wErr = null;
    try {
      const res = await client.from('wealth_items').select('*').eq('user_id', sbUser.id);
      wData = res.data;
      wErr = res.error;
    } catch (we) { wErr = we; }

    const appRow = (!wErr && Array.isArray(wData)) ? wData.find(w => w.kind === 'app_state') : null;
    const hasRemoteData = (Array.isArray(data) && data.length > 0) || Boolean(appRow);

    if (hasRemoteData) {
      state.transactions = (data || []).map(r => ({
        id: String(r.id),
        date: String(r.date).slice(0, 10),
        description: String(r.description || ''),
        type: r.type === 'credit' ? 'credit' : 'debit',
        amount: Number(r.amount) || 0,
        category: r.category || 'Other',
        source: r.source || 'statement',
        isTransfer: Boolean(r.is_transfer)
      }));
      if (typeof selectedTxIds !== 'undefined') selectedTxIds.clear();
    }

    if (!wErr && Array.isArray(wData)) {
      let bundle = null;
      if (appRow && appRow.category) {
        try { bundle = JSON.parse(appRow.category); } catch (pe) {}
      }
      const loanExtras = (bundle && bundle.loanExtras) || {};
      state.wealthItems = wData
        .filter(w => w.kind === 'investment' || w.kind === 'loan')
        .map(w => {
          const extra = loanExtras[String(w.id)] || {};
          return {
            id: String(w.id), kind: w.kind, name: String(w.name), category: String(w.category || 'Other'),
            amount: Number(w.amount) || 0, emi: Number(w.emi) || 0,
            rate: Number(extra.rate) || 0, dueDay: Number(extra.dueDay) || 0,
            bank: extra.bank || ''
          };
        });
      if (bundle) {
        if (Array.isArray(bundle.recurringItems)) state.recurringItems = bundle.recurringItems;
        if (Array.isArray(bundle.savingsGoals)) state.savingsGoals = bundle.savingsGoals;
        if (Array.isArray(bundle.ious)) state.ious = bundle.ious;
        if (Array.isArray(bundle.bankAccounts)) state.bankAccounts = bundle.bankAccounts;
        if (bundle.categoryBudgets && typeof bundle.categoryBudgets === 'object') state.categoryBudgets = bundle.categoryBudgets;
        if (Number(bundle.budget) > 0) state.budget = Number(bundle.budget);
        if (Array.isArray(bundle.rules)) state.rules = bundle.rules;
        if (bundle.openingBalance !== undefined) state.openingBalance = Number(bundle.openingBalance) || 0;
        if (typeof bundle.balanceAsOfDate === 'string') state.balanceAsOfDate = bundle.balanceAsOfDate;
        if (bundle.txExtras && typeof bundle.txExtras === 'object') {
          state.transactions.forEach(t => {
            const ex = bundle.txExtras[String(t.id)];
            if (ex) {
              if (ex.note) t.note = ex.note;
              if (ex.bank) t.bank = ex.bank;
              if (ex.linkedWealthId) t.linkedWealthId = ex.linkedWealthId;
              if (ex.linkedWealthDelta) t.linkedWealthDelta = Number(ex.linkedWealthDelta) || 0;
              if (ex.recurringId) t.recurringId = ex.recurringId;
              if (ex.recurringMonth) t.recurringMonth = ex.recurringMonth;
            }
          });
        }
      }
    }

    state.sbLastSync = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    saveState(true);
    renderAll();
    if (!silent) {
      const recN = (state.recurringItems || []).length;
      const goalN = (state.savingsGoals || []).length;
      showToast(`Synced ${state.transactions.length} tx · ${recN} recurring · ${goalN} goals`);
    }
  } catch (err) {
    if (!silent) showToast(`Supabase pull failed: ${err.message}`, 'error');
  }
}

async function sbPush(txList = null, silent = false) {
  const client = initSupabaseClient();
  if (!client || !sbUser) { if (!silent) showToast('Sign in to Supabase first.', 'warn'); return; }
  const isFullPush = txList === null;
  const list = txList || state.transactions;
  try {
    if (isFullPush) {
      // Remove remote transactions that were deleted locally
      const { data: remoteIdsData } = await client.from('transactions').select('id').eq('user_id', sbUser.id).range(0, 4999);
      if (Array.isArray(remoteIdsData)) {
        const localIdSet = new Set(list.map(t => String(t.id)));
        const toDeleteIds = remoteIdsData.map(r => String(r.id)).filter(id => !localIdSet.has(id));
        for (let i = 0; i < toDeleteIds.length; i += 200) {
          await client.from('transactions').delete().in('id', toDeleteIds.slice(i, i + 200)).eq('user_id', sbUser.id);
        }
      }
    }

    const usedFps = new Set();
    const rows = list.map(t => {
      let fp = fingerprint(t);
      if (usedFps.has(fp)) fp = `${fp}|${t.id}`;
      usedFps.add(fp);
      return {
        id: String(t.id),
        user_id: sbUser.id,
        date: t.date,
        description: t.description,
        type: t.type,
        amount: Number(t.amount) || 0,
        category: t.category || 'Other',
        source: t.source || 'statement',
        is_transfer: Boolean(t.isTransfer),
        fingerprint: fp
      };
    });
    const chunkSize = 500;
    for (let i = 0; i < rows.length; i += chunkSize) {
      const chunk = rows.slice(i, i + chunkSize);
      const { error } = isFullPush
        ? await client.from('transactions').upsert(chunk, { onConflict: 'id', ignoreDuplicates: false })
        : await client.from('transactions').upsert(chunk, { onConflict: 'user_id,fingerprint', ignoreDuplicates: true });
      if (error) throw error;
    }
    state.sbLastSync = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    saveState(true);
    if (isFullPush) {
      const { data: remoteW } = await client.from('wealth_items').select('id, kind').eq('user_id', sbUser.id);
      if (Array.isArray(remoteW)) {
        const localWIds = new Set((state.wealthItems || []).map(w => String(w.id)));
        const delWIds = remoteW
          .filter(w => (w.kind === 'investment' || w.kind === 'loan') && !localWIds.has(String(w.id)))
          .map(w => String(w.id));
        for (let i = 0; i < delWIds.length; i += 100) {
          await client.from('wealth_items').delete().in('id', delWIds.slice(i, i + 100)).eq('user_id', sbUser.id);
        }
      }
    }
    if (Array.isArray(state.wealthItems) && state.wealthItems.length > 0) {
      const wRows = state.wealthItems.map(w => ({
        id: String(w.id), user_id: sbUser.id, kind: w.kind, name: w.name,
        category: w.category || 'Other', amount: Number(w.amount) || 0, emi: Number(w.emi) || 0
      }));
      await client.from('wealth_items').upsert(wRows, { onConflict: 'id' });
    }
    await pushAppStateBundle();
    if (!silent) showToast(`Saved ${rows.length} transaction${rows.length === 1 ? '' : 's'} & all settings to Supabase!`);
  } catch (err) {
    if (!silent) showToast(`Supabase push failed: ${err.message}`, 'error');
  }
}

function setStartupSyncLoader(visible) {
  const el = document.getElementById('startupSyncLoader');
  if (!el) return;
  if (visible) {
    el.classList.remove('hidden', 'opacity-0');
  } else {
    el.classList.add('opacity-0');
    setTimeout(() => el.classList.add('hidden'), 240);
  }
}

async function tryRestoreSupabaseSession() {
  const client = initSupabaseClient();
  if (!client) return;
  const hasCreds = Boolean(state.sbUrl && state.sbKey);
  let safetyTimer = null;
  if (hasCreds) {
    setStartupSyncLoader(true);
    safetyTimer = setTimeout(() => setStartupSyncLoader(false), 10000);
  }
  try {
    const { data } = await client.auth.getSession();
    if (data && data.session && data.session.user) {
      sbUser = data.session.user;
      updateSupabaseUI();
      const hdrLabel = document.getElementById('headerSyncLabel');
      if (hdrLabel) hdrLabel.textContent = 'Syncing…';
      await sbPull(true);
      updateSupabaseUI();
    }
  } catch (e) { /* Ignore */ }
  finally {
    if (safetyTimer) clearTimeout(safetyTimer);
    setStartupSyncLoader(false);
  }
}

function maybeAutoPush(txList) {
  if (sbUser && sbClient && state.sbAutoSync !== false && Array.isArray(txList) && txList.length > 0) {
    sbPush(txList, true);
  }
}

