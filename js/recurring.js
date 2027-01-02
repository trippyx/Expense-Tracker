function currentMonthStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

let pendingRecLogId = null;

function requestLogRecurring(id) {
  const list = Array.isArray(state.recurringItems) ? state.recurringItems : [];
  const item = list.find(r => r.id === id);
  if (!item) return;
  pendingRecLogId = id;
  const linked = item.linkedWealthId && Array.isArray(state.wealthItems)
    ? state.wealthItems.find(x => x.id === item.linkedWealthId)
    : null;
  const wealthNote = linked
    ? (linked.kind === 'loan' ? ` This will also reduce "${linked.name}" by ${formatINR(item.amount)}.` : ` This will also update "${linked.name}".`)
    : '';
  document.getElementById('recLogConfirmText').textContent = `Log "${item.name}" for ${formatINR(item.amount)} (Day ${Number(item.day) || 1})?${wealthNote}`;
  document.getElementById('recLogConfirmModal').classList.remove('hidden');
}

function getRecurringBank(r) {
  if (!r) return '';
  if (r.bank && String(r.bank).trim()) return String(r.bank).trim();
  if (r.linkedWealthId && Array.isArray(state.wealthItems)) {
    const w = state.wealthItems.find(x => x.id === r.linkedWealthId);
    if (w && w.bank && String(w.bank).trim()) return String(w.bank).trim();
  }
  return '';
}

function logRecurringItem(id) {
  const list = Array.isArray(state.recurringItems) ? state.recurringItems : [];
  const item = list.find(r => r.id === id);
  if (!item) return;

  const curMonth = currentMonthStr();
  const today = new Date();
  const day = Math.min(28, Math.max(1, Number(item.day) || today.getDate()));
  const txDate = `${curMonth}-${String(Math.min(day, new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate())).padStart(2, '0')}`;
  const amount = Number(item.amount) || 0;
  if (!(amount > 0)) return;

  const newEntry = {
    id: 'tx_rec_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    date: txDate,
    description: item.name,
    amount,
    type: item.type || 'debit',
    category: item.category || 'Bills & Utilities',
    bank: getRecurringBank(item),
    isTransfer: false,
    source: 'manual',
    recurringId: item.id,
    recurringMonth: curMonth
  };

  let wealthMsg = '';
  if (item.linkedWealthId && Array.isArray(state.wealthItems)) {
    const w = state.wealthItems.find(x => x.id === item.linkedWealthId);
    if (w) {
      const delta = w.kind === 'loan' ? -amount : (newEntry.type === 'debit' ? amount : -amount);
      w.amount = Math.max(0, Math.round(((Number(w.amount) || 0) + delta) * 100) / 100);
      newEntry.linkedWealthId = w.id;
      newEntry.linkedWealthDelta = delta;
      upsertWealthSupabase(w);
      wealthMsg = w.kind === 'loan'
        ? ` · Reduced "${w.name}" by ${formatINR(amount)}`
        : ` · Updated "${w.name}"`;
    }
  }

  item.lastLoggedMonth = curMonth;
  state.transactions.push(newEntry);
  maybeAutoPush([newEntry]);
  state.isDemo = false;
  saveState();
  renderAll();
  showToast(`Logged "${item.name}" (${formatINR(amount)})` + wealthMsg);
}

function summarizeRecurringBuckets(list) {
  const wItems = Array.isArray(state.wealthItems) ? state.wealthItems : [];
  let inv = 0;
  let loan = 0;
  let bill = 0;
  list.filter(r => r.type !== 'credit').forEach(r => {
    const amt = Number(r.amount) || 0;
    const linked = r.linkedWealthId ? wItems.find(w => w.id === r.linkedWealthId) : null;
    if ((linked && linked.kind === 'investment') || r.category === 'Investment') {
      inv += amt;
    } else if ((linked && linked.kind === 'loan') || r.category === 'Loan') {
      loan += amt;
    } else {
      bill += amt;
    }
  });
  return { inv, loan, bill, total: inv + loan + bill };
}

function renderDashboardRecurring() {
  const card = document.getElementById('dashRecurringCard');
  const listEl = document.getElementById('dashRecurringList');
  if (!card || !listEl) return;
  const items = Array.isArray(state.recurringItems) ? state.recurringItems : [];
  const curMonth = currentMonthStr();
  const pending = items.filter(r => r.lastLoggedMonth !== curMonth).sort((a, b) => (Number(a.day) || 1) - (Number(b.day) || 1));
  if (pending.length === 0) {
    card.classList.add('hidden');
    listEl.innerHTML = '';
    return;
  }
  card.classList.remove('hidden');
  const { inv, loan, bill, total } = summarizeRecurringBuckets(pending);
  const subParts = [`${pending.length} pending`];
  if (inv > 0) subParts.push(`Inv ${formatINR(inv)}`);
  if (loan > 0) subParts.push(`Loans ${formatINR(loan)}`);
  if (bill > 0) subParts.push(`Bills ${formatINR(bill)}`);
  subParts.push(`Total ${formatINR(total)}`);
  document.getElementById('dashRecurringSub').textContent = subParts.join(' · ');
  const todayDay = new Date().getDate();
  listEl.innerHTML = pending.slice(0, 6).map(r => {
    const dueDay = Number(r.day) || 1;
    const isDueOrPast = todayDay >= dueDay;
    const bankName = getRecurringBank(r);
    return `
    <div class="shrink-0 w-56 sm:w-auto rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2.5">
      <div class="min-w-0">
        <p class="text-xs font-semibold text-slate-900 flex items-center gap-1.5 min-w-0">
          <span class="w-1.5 h-1.5 rounded-full shrink-0 ${isDueOrPast ? 'bg-amber-500' : 'bg-emerald-500'}"></span>
          <span class="truncate">${escapeHtml(r.name)}</span>
          ${bankName ? `<span class="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700 font-semibold">${escapeHtml(bankName)}</span>` : ''}
        </p>
        <p class="text-[11px] text-slate-500 tabular-nums mt-0.5">Day ${dueDay} · <span class="font-semibold text-slate-700">${formatINR(r.amount)}</span></p>
      </div>
      <button type="button" data-rec-log="${escapeHtml(r.id)}" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold shrink-0">Log</button>
    </div>`;
  }).join('');
  listEl.querySelectorAll('[data-rec-log]').forEach(btn => {
    btn.addEventListener('click', e => requestLogRecurring(e.currentTarget.dataset.recLog));
  });
}

function renderRecurring() {
  const tbody = document.getElementById('recTableBody');
  const mobileList = document.getElementById('recMobileList');
  if (!tbody) return;
  const items = Array.isArray(state.recurringItems) ? state.recurringItems : [];
  const wealthSel = document.getElementById('recWealthLink');
  if (wealthSel) {
    const prev = wealthSel.value;
    const wItems = Array.isArray(state.wealthItems) ? state.wealthItems : [];
    wealthSel.innerHTML = `<option value="">None — just log transaction</option>` +
      wItems.map(w => `<option value="${escapeHtml(w.id)}">${w.kind === 'loan' ? 'Loan: ' : 'Inv: '}${escapeHtml(w.name)}</option>`).join('');
    if (prev && wItems.some(w => w.id === prev)) wealthSel.value = prev;
  }

  const { inv, loan, bill, total } = summarizeRecurringBuckets(items);
  const invSubEl = document.getElementById('invMonthlySubtitle');
  if (invSubEl) {
    invSubEl.textContent = inv > 0 ? `Monthly SIP / Invest: ${formatINR(inv)}` : 'Mutual funds, stocks, FD, PPF, gold';
  }
  const recParts = [];
  if (inv > 0) recParts.push(`Inv ${formatINR(inv)}`);
  if (loan > 0) recParts.push(`Loans ${formatINR(loan)}`);
  if (bill > 0) recParts.push(`Bills ${formatINR(bill)}`);
  recParts.push(`${formatINR(total)} / mo`);
  document.getElementById('recTotalBadge').textContent = recParts.join(' · ');

  if (items.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="px-3 py-6 text-center text-slate-400">No recurring bills, SIPs, or EMIs added yet.</td></tr>';
    if (mobileList) mobileList.innerHTML = '<div class="py-5 text-center text-xs text-slate-400">No recurring bills, SIPs, or EMIs added yet.</div>';
    return;
  }

  const curMonth = currentMonthStr();
  const todayDay = new Date().getDate();
  const sorted = items.slice().sort((a, b) => (Number(a.day) || 1) - (Number(b.day) || 1));
  if (mobileList) {
    mobileList.innerHTML = sorted.map(r => {
      const isLogged = r.lastLoggedMonth === curMonth;
      const dueDay = Number(r.day) || 1;
      const isDueOrPast = !isLogged && todayDay >= dueDay;
      const bankName = getRecurringBank(r);
      return `
        <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="w-10 h-10 rounded-xl flex flex-col items-center justify-center shrink-0 border ${isLogged ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : (isDueOrPast ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-slate-100 border-slate-200 text-slate-600')}">
              <span class="text-[9px] font-semibold uppercase leading-none opacity-75">Day</span>
              <span class="text-xs font-bold tabular-nums leading-tight">${dueDay}</span>
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 min-w-0">
                <p class="text-sm font-bold text-slate-900 truncate">${escapeHtml(r.name)}</p>
                ${bankName ? `<span class="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700 font-semibold">${escapeHtml(bankName)}</span>` : ''}
              </div>
              <p class="text-[11px] text-slate-500 truncate">${escapeHtml(r.category || 'Bills & Utilities')}</p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <div class="text-right">
              <div class="text-sm font-bold tabular-nums ${r.type === 'credit' ? 'text-emerald-600' : 'text-slate-900'}">${r.type === 'credit' ? '+' : ''}${formatINR(r.amount)}</div>
              ${isLogged
                ? `<span class="inline-block text-[10px] font-semibold text-emerald-600">✓ Logged</span>`
                : `<button type="button" data-rec-log="${escapeHtml(r.id)}" class="mt-0.5 px-2.5 py-0.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold">Log</button>`}
            </div>
            <button type="button" data-rec-edit="${escapeHtml(r.id)}" class="text-slate-400 hover:text-indigo-600 p-1 shrink-0" title="Rename"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
            <button type="button" data-rec-del="${escapeHtml(r.id)}" class="text-slate-400 hover:text-rose-600 p-1 shrink-0" title="Delete">×</button>
          </div>
        </div>`;
    }).join('');
  }
  tbody.innerHTML = sorted.map(r => {
    const isLogged = r.lastLoggedMonth === curMonth;
    const dueDay = Number(r.day) || 1;
    const isDueOrPast = !isLogged && todayDay >= dueDay;
    const bankName = getRecurringBank(r);
    return `
      <tr>
        <td class="px-3 py-2.5">
          <div class="flex items-center gap-2 min-w-0">
            <span class="w-2 h-2 rounded-full shrink-0 ${isLogged ? 'bg-emerald-500' : (isDueOrPast ? 'bg-amber-500' : 'bg-slate-300')}"></span>
            <span class="text-xs font-semibold text-slate-900 truncate">${escapeHtml(r.name)}</span>
          </div>
        </td>
        <td class="px-3 py-2.5">
          <span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold tabular-nums ${isLogged ? 'bg-emerald-50 text-emerald-700' : (isDueOrPast ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600')}">Day ${dueDay}</span>
        </td>
        <td class="px-3 py-2.5 text-slate-500">
          <span class="text-xs">${escapeHtml(r.category || 'Bills & Utilities')}</span>
          ${bankName ? `<span class="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700 font-semibold">${escapeHtml(bankName)}</span>` : ''}
        </td>
        <td class="px-3 py-2.5 text-right font-bold tabular-nums ${r.type === 'credit' ? 'text-emerald-600' : 'text-slate-900'}">${r.type === 'credit' ? '+' : ''}${formatINR(r.amount)}</td>
        <td class="px-3 py-2.5 text-center">
          ${isLogged
            ? `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">✓ Logged</span>`
            : `<button type="button" data-rec-log="${escapeHtml(r.id)}" class="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold">Log</button>`}
        </td>
        <td class="px-2 py-2.5 text-right whitespace-nowrap">
          <button type="button" data-rec-edit="${escapeHtml(r.id)}" class="text-slate-400 hover:text-indigo-600 p-1" title="Rename"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
          <button type="button" data-rec-del="${escapeHtml(r.id)}" class="text-slate-400 hover:text-rose-600 p-1" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
        </td>
      </tr>
    `;
  }).join('');

  document.querySelectorAll('#recTableBody [data-rec-edit], #recMobileList [data-rec-edit]').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = e.currentTarget.dataset.recEdit;
      const rec = (state.recurringItems || []).find(r => r.id === id);
      if (!rec) return;
      requestPrompt(
        'Rename recurring item',
        'Update the name shown in Due This Month and Scheduled EMIs.',
        rec.name,
        next => {
          if (next && next.trim()) {
            rec.name = next.trim();
            saveState();
            renderRecurring();
            renderDashboardRecurring();
            showToast('Updated recurring name');
          }
        }
      );
    });
  });
  document.querySelectorAll('#recTableBody [data-rec-log], #recMobileList [data-rec-log]').forEach(btn => {
    btn.addEventListener('click', e => requestLogRecurring(e.currentTarget.dataset.recLog));
  });
  document.querySelectorAll('#recTableBody [data-rec-del], #recMobileList [data-rec-del]').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = e.currentTarget.dataset.recDel;
      const rec = (state.recurringItems || []).find(r => r.id === id);
      requestConfirm(
        'Delete recurring item?',
        `Delete "${rec ? rec.name : 'this item'}" from scheduled Bills, SIPs & EMIs?`,
        () => {
          state.recurringItems = (state.recurringItems || []).filter(r => r.id !== id);
          saveState();
          renderRecurring();
          renderDashboardRecurring();
          showToast('Recurring item removed');
        }
      );
    });
  });
}

