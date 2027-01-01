const editingWealthIds = new Set();

function renderWealth() {
  if (!Array.isArray(state.wealthItems)) state.wealthItems = [];
  const invs = state.wealthItems.filter(w => w.kind === 'investment');
  const loans = state.wealthItems.filter(w => w.kind === 'loan');
  const invSum = invs.reduce((s, w) => s + (Number(w.amount) || 0), 0);
  const loanSum = loans.reduce((s, w) => s + (Number(w.amount) || 0), 0);
  const emiSum = loans.reduce((s, w) => s + (Number(w.emi) || 0), 0);

  const balTx = state.balanceAsOfDate ? state.transactions.filter(t => t.date >= state.balanceAsOfDate) : state.transactions;
  const curBal = balTx.filter(t => t.type === 'credit' && !t.isTransfer).reduce((s, t) => s + t.amount, 0) -
                 balTx.filter(t => t.type === 'debit' && !t.isTransfer).reduce((s, t) => s + t.amount, 0);
  const nw = curBal + invSum - loanSum;

  document.getElementById('invTotalBadge').textContent = formatINR(invSum);
  document.getElementById('loanTotalBadge').textContent = formatINR(loanSum);
  document.getElementById('loanEmiSubtitle').textContent = `Total monthly EMI: ${formatINR(emiSum)}`;
  document.getElementById('wealthTabNetWorth').textContent = (nw < 0 ? '-' : '') + formatINR(Math.abs(nw));

  const bankNames = Array.from(new Set([
    ...(Array.isArray(state.bankAccounts) ? state.bankAccounts.map(b => b.name) : []),
    ...state.transactions.map(t => (t.bank || '').trim()).filter(Boolean),
    ...state.wealthItems.map(w => (w.bank || '').trim()).filter(Boolean)
  ]));
  const buildBankOpts = (selected) => `<option value="">— Bank —</option>` +
    bankNames.map(n => `<option value="${escapeHtml(n)}" ${selected === n ? 'selected' : ''}>${escapeHtml(n)}</option>`).join('');

  const invBody = document.getElementById('invTableBody');
  const invMobile = document.getElementById('invMobileList');
  if (invs.length === 0) {
    invBody.innerHTML = '<tr><td colspan="5" class="px-3 py-6 text-center text-slate-400">No investments added yet.</td></tr>';
    if (invMobile) invMobile.innerHTML = '<div class="py-5 text-center text-xs text-slate-400">No investments added yet.</div>';
  } else {
    if (invMobile) {
      invMobile.innerHTML = invs.map(w => {
        const isEditing = editingWealthIds.has(w.id);
        return `
        <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5 flex-wrap">
                <p class="text-sm font-bold text-slate-900 truncate">${escapeHtml(w.name)}</p>
                ${w.bank ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700 font-semibold">${escapeHtml(w.bank)}</span>` : ''}
              </div>
              <p class="text-[11px] text-slate-500">${escapeHtml(w.category)}</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="text-sm font-bold text-emerald-700 tabular-nums">${formatINR(Number(w.amount) || 0)}</span>
              <button type="button" data-wealth-edit="${escapeHtml(w.id)}" class="px-2 py-1 rounded-md text-[11px] font-semibold border border-slate-200 text-slate-600 hover:text-slate-900">${isEditing ? 'Done' : 'Edit'}</button>
              <button type="button" data-id="${escapeHtml(w.id)}" class="wealth-del-btn p-1 text-slate-400 hover:text-rose-600" title="Remove">×</button>
            </div>
          </div>
          ${isEditing ? `
          <div class="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-200/60">
            <div>
              <label class="block text-[10px] font-medium text-slate-500 mb-0.5">Value (₹)</label>
              <input type="number" step="0.01" min="0" data-id="${escapeHtml(w.id)}" class="wealth-amt-input w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs font-semibold tabular-nums" value="${Number(w.amount) || 0}" />
            </div>
            <div>
              <label class="block text-[10px] font-medium text-slate-500 mb-0.5">Bank</label>
              <select data-id="${escapeHtml(w.id)}" class="wealth-bank-select w-full px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs text-slate-800">${buildBankOpts(w.bank)}</select>
            </div>
          </div>` : ''}
        </div>`;
      }).join('');
    }
    invBody.innerHTML = invs.map(w => {
      const isEditing = editingWealthIds.has(w.id);
      return `
      <tr>
        <td class="px-3 py-2.5 font-semibold text-slate-900">${escapeHtml(w.name)}</td>
        <td class="px-3 py-2.5 text-slate-500">${escapeHtml(w.category)}</td>
        <td class="px-3 py-2.5">
          ${isEditing
            ? `<select data-id="${escapeHtml(w.id)}" class="wealth-bank-select w-full min-w-[100px] px-1.5 py-1 rounded border border-slate-200 bg-white text-xs text-slate-800">${buildBankOpts(w.bank)}</select>`
            : (w.bank ? `<span class="text-[11px] px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 font-semibold">${escapeHtml(w.bank)}</span>` : `<span class="text-slate-400">—</span>`)}
        </td>
        <td class="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900">
          ${isEditing
            ? `<input type="number" step="0.01" min="0" data-id="${escapeHtml(w.id)}" class="wealth-amt-input w-28 text-right px-2 py-1 rounded border border-slate-200 text-xs tabular-nums" value="${Number(w.amount) || 0}" />`
            : formatINR(Number(w.amount) || 0)}
        </td>
        <td class="px-2 py-2.5 text-right whitespace-nowrap">
          <button type="button" data-wealth-edit="${escapeHtml(w.id)}" class="px-2 py-0.5 rounded text-[11px] font-semibold text-slate-500 hover:text-emerald-600">${isEditing ? 'Done' : 'Edit'}</button>
          <button type="button" data-id="${escapeHtml(w.id)}" class="wealth-del-btn p-1 text-slate-400 hover:text-rose-600" title="Remove">×</button>
        </td>
      </tr>`;
    }).join('');
  }

  const calcEmisLeft = (balance, emi, annualRate, dueDay) => {
    const P = Number(balance) || 0;
    const E = Number(emi) || 0;
    const R = Number(annualRate) || 0;
    const D = Number(dueDay) || 0;
    if (P <= 0) return { label: 'Paid off', tone: 'text-emerald-600 font-semibold' };
    if (E <= 0) return { label: '—', tone: 'text-slate-400' };
    let n = 0;
    if (R > 0) {
      const r = (R / 100) / 12;
      if (E <= P * r) return { label: 'EMI < interest', tone: 'text-rose-600 font-semibold' };
      n = Math.ceil(-Math.log(1 - (P * r) / E) / Math.log(1 + r));
    } else {
      n = Math.ceil(P / E);
    }
    const now = new Date();
    const monthsOffset = D > 0 ? (now.getDate() <= D ? n - 1 : n) : n - 1;
    const endDate = new Date(now.getFullYear(), now.getMonth() + Math.max(0, monthsOffset), 1);
    const endMonthLabel = endDate.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
    const yrs = Math.floor(n / 12);
    const mos = n % 12;
    const leftTxt = n >= 12 ? `${n} (${yrs}y ${mos}m)` : `${n} mo`;
    return { label: `${endMonthLabel} · ${leftTxt}`, tone: 'text-slate-700 font-semibold' };
  };

  const loanBody = document.getElementById('loanTableBody');
  if (loans.length === 0) {
    loanBody.innerHTML = '<div class="py-6 text-center text-xs text-slate-400">No loans or dues added yet.</div>';
  } else {
    loanBody.innerHTML = loans.map(w => {
      const linkedRec = Array.isArray(state.recurringItems) ? state.recurringItems.find(r => r.linkedWealthId === w.id) : null;
      const effectiveDueDay = Number(w.dueDay) || (linkedRec ? Number(linkedRec.day) || 0 : 0);
      const emiInfo = calcEmisLeft(w.amount, w.emi, w.rate, effectiveDueDay);
      const bankOpts = buildBankOpts(w.bank);
      const isEditing = editingWealthIds.has(w.id);
      const metaParts = [
        `<span class="font-bold text-slate-900">${formatINR(Number(w.amount) || 0)}</span>`
      ];
      if (Number(w.emi) > 0) metaParts.push(`${formatINR(w.emi)}/mo`);
      if (Number(w.rate) > 0) metaParts.push(`${Number(w.rate)}%`);
      if (effectiveDueDay > 0) metaParts.push(`Day ${effectiveDueDay}`);
      return `
        <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2" data-wealth-card="${escapeHtml(w.id)}">
          <div class="flex items-center justify-between gap-2">
            <div class="min-w-0 flex items-center gap-1.5 flex-wrap">
              <span class="text-xs font-bold text-slate-900">${escapeHtml(w.name)}</span>
              <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600">${escapeHtml(w.category)}</span>
              ${w.bank ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700 font-semibold">${escapeHtml(w.bank)}</span>` : ''}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <span class="text-[11px] tabular-nums ${emiInfo.tone}">${escapeHtml(emiInfo.label)}</span>
              <button type="button" data-wealth-edit="${escapeHtml(w.id)}" class="px-2 py-0.5 rounded-md text-[11px] font-semibold border border-slate-200 text-slate-600 hover:text-slate-900">${isEditing ? 'Done' : 'Edit'}</button>
              <button type="button" data-id="${escapeHtml(w.id)}" class="wealth-del-btn p-1 rounded text-slate-400 hover:text-rose-600" title="Remove">×</button>
            </div>
          </div>
          <p class="text-[11px] text-slate-500 tabular-nums">${metaParts.join(' · ')}</p>
          ${isEditing ? `
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-200/60">
            <div>
              <label class="block text-[10px] font-medium text-slate-500 mb-0.5">Balance (₹)</label>
              <input type="number" step="0.01" min="0" data-id="${escapeHtml(w.id)}" class="wealth-amt-input w-full px-2 py-1 rounded border border-slate-200 bg-white text-xs tabular-nums" value="${Number(w.amount) || 0}" />
            </div>
            <div>
              <label class="block text-[10px] font-medium text-slate-500 mb-0.5">EMI / mo (₹)</label>
              <input type="number" step="0.01" min="0" data-id="${escapeHtml(w.id)}" class="wealth-emi-input w-full px-2 py-1 rounded border border-slate-200 bg-white text-xs tabular-nums" value="${Number(w.emi) || 0}" />
            </div>
            <div>
              <label class="block text-[10px] font-medium text-slate-500 mb-0.5">Rate %</label>
              <input type="number" step="0.01" min="0" max="100" data-id="${escapeHtml(w.id)}" class="wealth-rate-input w-full px-2 py-1 rounded border border-slate-200 bg-white text-xs tabular-nums" value="${Number(w.rate) || ''}" placeholder="0%" />
            </div>
            <div>
              <label class="block text-[10px] font-medium text-slate-500 mb-0.5">Due Day</label>
              <input type="number" min="1" max="31" data-id="${escapeHtml(w.id)}" class="wealth-day-input w-full px-2 py-1 rounded border border-slate-200 bg-white text-xs tabular-nums" value="${effectiveDueDay || ''}" placeholder="—" />
            </div>
            <div class="col-span-2 sm:col-span-1">
              <label class="block text-[10px] font-medium text-slate-500 mb-0.5">Bank</label>
              <select data-id="${escapeHtml(w.id)}" class="wealth-bank-select w-full px-1.5 py-1 rounded border border-slate-200 bg-white text-xs text-slate-800">${bankOpts}</select>
            </div>
          </div>` : ''}
        </div>
      `;
    }).join('');
  }

  document.querySelectorAll('[data-wealth-edit]').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = e.currentTarget.dataset.wealthEdit;
      if (editingWealthIds.has(id)) {
        const item = state.wealthItems.find(x => x.id === id);
        const card = e.currentTarget.closest('[data-wealth-card]');
        if (item && card) {
          const amtEl = card.querySelector('.wealth-amt-input');
          const emiEl = card.querySelector('.wealth-emi-input');
          const rateEl = card.querySelector('.wealth-rate-input');
          const dayEl = card.querySelector('.wealth-day-input');
          const bankEl = card.querySelector('.wealth-bank-select');
          if (amtEl) item.amount = Math.max(0, parseFloat(amtEl.value) || 0);
          if (emiEl) item.emi = Math.max(0, parseFloat(emiEl.value) || 0);
          if (rateEl) item.rate = Math.max(0, Math.min(100, parseFloat(rateEl.value) || 0));
          if (dayEl) {
            const raw = parseInt(dayEl.value, 10);
            item.dueDay = raw > 0 ? Math.min(31, Math.max(1, raw)) : 0;
          }
          if (bankEl) item.bank = bankEl.value || '';
        }
        editingWealthIds.delete(id);
        if (item) {
          if (Array.isArray(state.recurringItems)) {
            state.recurringItems.forEach(r => {
              if (r.linkedWealthId === item.id) r.bank = item.bank || '';
            });
          }
          syncLoanToRecurring(item);
          saveState();
          upsertWealthSupabase(item);
          renderDashboard();
        }
      } else {
        editingWealthIds.add(id);
      }
      renderWealth();
    });
  });

  document.querySelectorAll('.wealth-amt-input').forEach(inp => {
    inp.addEventListener('change', e => {
      const item = state.wealthItems.find(x => x.id === e.target.dataset.id);
      if (item) {
        item.amount = Math.max(0, parseFloat(e.target.value) || 0);
        saveState();
        upsertWealthSupabase(item);
        renderDashboard();
        showToast('Updated value');
      }
    });
  });
  document.querySelectorAll('.wealth-emi-input').forEach(inp => {
    inp.addEventListener('change', e => {
      const item = state.wealthItems.find(x => x.id === e.target.dataset.id);
      if (item) {
        item.emi = Math.max(0, parseFloat(e.target.value) || 0);
        if ((Number(item.emi) || 0) > 0 && (Number(item.dueDay) || 0) > 0) {
          syncLoanToRecurring(item);
        }
        saveState();
        upsertWealthSupabase(item);
        renderDashboard();
        showToast('Updated EMI');
      }
    });
  });
  document.querySelectorAll('.wealth-rate-input').forEach(inp => {
    inp.addEventListener('change', e => {
      const item = state.wealthItems.find(x => x.id === e.target.dataset.id);
      if (item) {
        item.rate = Math.max(0, Math.min(100, parseFloat(e.target.value) || 0));
        saveState();
        showToast('Updated interest rate');
      }
    });
  });
  document.querySelectorAll('.wealth-day-input').forEach(inp => {
    inp.addEventListener('change', e => {
      const item = state.wealthItems.find(x => x.id === e.target.dataset.id);
      if (item) {
        const raw = parseInt(e.target.value, 10);
        item.dueDay = raw > 0 ? Math.min(31, Math.max(1, raw)) : 0;
        if ((Number(item.emi) || 0) > 0 && (Number(item.dueDay) || 0) > 0) {
          syncLoanToRecurring(item);
        }
        saveState();
        renderDashboard();
        showToast('Updated deduction day');
      }
    });
  });
  document.querySelectorAll('.wealth-bank-select').forEach(sel => {
    sel.addEventListener('change', e => {
      const item = state.wealthItems.find(x => x.id === e.target.dataset.id);
      if (item) {
        item.bank = e.target.value || '';
        if (Array.isArray(state.recurringItems)) {
          state.recurringItems.forEach(r => {
            if (r.linkedWealthId === item.id) r.bank = item.bank;
          });
        }
        if ((Number(item.emi) || 0) > 0 && (Number(item.dueDay) || 0) > 0) {
          syncLoanToRecurring(item);
        }
        saveState();
        renderDashboard();
        showToast(item.bank ? `Linked ${item.name} to ${item.bank}` : `Cleared bank on ${item.name}`);
      }
    });
  });
  document.querySelectorAll('.wealth-del-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      const item = state.wealthItems.find(x => x.id === id);
      requestConfirm(
        `Remove ${item && item.kind === 'loan' ? 'loan' : 'investment'}?`,
        `Remove "${item ? item.name : 'this item'}"? Any linked scheduled EMI will also be unlinked.`,
        () => {
          editingWealthIds.delete(id);
          state.wealthItems = state.wealthItems.filter(x => x.id !== id);
          if (Array.isArray(state.recurringItems)) {
            state.recurringItems = state.recurringItems.filter(r => !(r.linkedWealthId === id && r.autoFromLoan));
            state.recurringItems.forEach(r => { if (r.linkedWealthId === id) r.linkedWealthId = ''; });
          }
          saveState();
          deleteWealthSupabase(id);
          renderDashboard();
          renderWealth();
          showToast('Item removed');
        },
        'Yes, Remove'
      );
    });
  });
  renderRecurring();
  renderGoals();
  renderIous();
  lucide.createIcons();
}

