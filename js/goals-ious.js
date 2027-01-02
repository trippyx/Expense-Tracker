function renderDashboardGoals() {
  const card = document.getElementById('dashGoalsCard');
  const listEl = document.getElementById('dashGoalsList');
  if (!card || !listEl) return;
  const goals = Array.isArray(state.savingsGoals) ? state.savingsGoals : [];
  if (goals.length === 0) {
    card.classList.add('hidden');
    listEl.innerHTML = '';
    return;
  }
  card.classList.remove('hidden');
  const totalSaved = goals.reduce((s, g) => s + (Number(g.saved) || 0), 0);
  const totalTarget = goals.reduce((s, g) => s + (Number(g.target) || 0), 0);
  document.getElementById('dashGoalsSub').textContent = `${formatINR(totalSaved)} saved of ${formatINR(totalTarget)} across ${goals.length} goal${goals.length === 1 ? '' : 's'}`;
  listEl.innerHTML = goals.slice(0, 6).map(g => {
    const saved = Number(g.saved) || 0;
    const target = Math.max(1, Number(g.target) || 1);
    const pct = Math.min(100, Math.round((saved / target) * 100));
    return `
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1.5">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-semibold text-slate-900 truncate">${escapeHtml(g.name)}</span>
          <span class="font-bold tabular-nums ${pct >= 100 ? 'text-emerald-600' : 'text-slate-700'}">${pct}%</span>
        </div>
        <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
          <div class="h-full bg-emerald-500 rounded-full transition-all duration-300" style="width: ${pct}%"></div>
        </div>
        <div class="text-[11px] text-slate-500 tabular-nums">${formatINR(saved)} / ${formatINR(target)}</div>
      </div>`;
  }).join('');
}

const editingGoalIds = new Set();

function renderGoals() {
  const container = document.getElementById('goalsListBody');
  if (!container) return;
  const goals = Array.isArray(state.savingsGoals) ? state.savingsGoals : [];
  const totalSaved = goals.reduce((s, g) => s + (Number(g.saved) || 0), 0);
  document.getElementById('goalsTotalBadge').textContent = `${formatINR(totalSaved)} saved`;

  if (goals.length === 0) {
    container.innerHTML = '<div class="md:col-span-2 py-6 text-center text-xs text-slate-400">No savings goals yet. Add one above to start tracking!</div>';
    return;
  }

  container.innerHTML = goals.map(g => {
    const saved = Number(g.saved) || 0;
    const target = Math.max(1, Number(g.target) || 1);
    const pct = Math.min(100, Math.round((saved / target) * 100));
    const remaining = Math.max(0, target - saved);
    const deadlineTxt = g.deadline ? ` · Target ${formatDateShort(g.deadline)}` : '';
    const statusTxt = remaining === 0 ? 'Goal reached!' : `${formatINR(remaining)} to go${deadlineTxt}`;
    const isEditing = editingGoalIds.has(g.id);
    return `
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <h4 class="text-xs font-bold text-slate-900 truncate">${escapeHtml(g.name)}</h4>
            <p class="text-[11px] ${remaining === 0 ? 'text-emerald-600 font-semibold' : 'text-slate-500'}">${escapeHtml(statusTxt)}</p>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${pct >= 100 ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200/70 text-slate-700'}">${pct}%</span>
            <button type="button" data-goal-edit="${escapeHtml(g.id)}" class="px-2 py-0.5 rounded-md text-[11px] font-semibold border border-slate-200 text-slate-600 hover:text-slate-900">${isEditing ? 'Done' : 'Edit'}</button>
            <button type="button" data-goal-del="${escapeHtml(g.id)}" class="p-1 text-slate-400 hover:text-rose-600" title="Remove goal">×</button>
          </div>
        </div>
        <div class="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
          <div class="h-full bg-emerald-500 rounded-full transition-all duration-300" style="width: ${pct}%"></div>
        </div>
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 text-xs tabular-nums">
            ${isEditing
              ? `<span class="text-[11px] text-slate-500">Saved:</span><input type="number" step="0.01" min="0" data-goal-saved="${escapeHtml(g.id)}" class="w-24 px-2 py-1 rounded border border-slate-200 bg-white text-xs font-semibold tabular-nums" value="${saved}" /><span class="text-[11px] text-slate-500">/ ${formatINR(target)}</span>`
              : `<span class="font-bold text-slate-900">${formatINR(saved)}</span> <span class="text-[11px] text-slate-500">of ${formatINR(target)}</span>`}
          </div>
          <button type="button" data-goal-topup="${escapeHtml(g.id)}" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold whitespace-nowrap">+ ₹1,000</button>
        </div>
      </div>`;
  }).join('');

  container.querySelectorAll('[data-goal-edit]').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = e.currentTarget.dataset.goalEdit;
      if (editingGoalIds.has(id)) {
        const inp = container.querySelector(`[data-goal-saved="${id}"]`);
        const g = (state.savingsGoals || []).find(x => x.id === id);
        if (g && inp) {
          g.saved = Math.max(0, parseFloat(inp.value) || 0);
          saveState();
          renderDashboardGoals();
        }
        editingGoalIds.delete(id);
      } else {
        editingGoalIds.add(id);
      }
      renderGoals();
    });
  });

  container.querySelectorAll('[data-goal-saved]').forEach(inp => {
    inp.addEventListener('change', e => {
      const g = (state.savingsGoals || []).find(x => x.id === e.currentTarget.dataset.goalSaved);
      if (g) {
        g.saved = Math.max(0, parseFloat(e.currentTarget.value) || 0);
        saveState();
        renderDashboardGoals();
        showToast(`Updated "${g.name}"`);
      }
    });
  });
  container.querySelectorAll('[data-goal-topup]').forEach(btn => {
    btn.addEventListener('click', e => {
      const g = (state.savingsGoals || []).find(x => x.id === e.currentTarget.dataset.goalTopup);
      if (g) {
        g.saved = Math.round(((Number(g.saved) || 0) + 1000) * 100) / 100;
        saveState();
        renderGoals();
        renderDashboardGoals();
        showToast(`Added ₹1,000 to "${g.name}"`);
      }
    });
  });
  container.querySelectorAll('[data-goal-del]').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = e.currentTarget.dataset.goalDel;
      const goal = (state.savingsGoals || []).find(x => x.id === id);
      requestConfirm(
        'Delete savings goal?',
        `Delete "${goal ? goal.name : 'this goal'}"?`,
        () => {
          state.savingsGoals = (state.savingsGoals || []).filter(x => x.id !== id);
          saveState();
          renderGoals();
          renderDashboardGoals();
          showToast('Goal removed');
        }
      );
    });
  });
}

function renderIous() {
  const container = document.getElementById('iouListBody');
  if (!container) return;
  const ious = Array.isArray(state.ious) ? state.ious : [];
  const owedToMe = ious.filter(x => !x.settled && x.direction === 'owed_to_me').reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const iOwe = ious.filter(x => !x.settled && x.direction === 'i_owe').reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const netIou = owedToMe - iOwe;
  const badge = document.getElementById('iouSummaryBadge');
  badge.textContent = netIou >= 0
    ? `${formatINR(owedToMe)} owed to you${iOwe > 0 ? ` · You owe ${formatINR(iOwe)}` : ''}`
    : `You owe ${formatINR(Math.abs(netIou))} net`;
  badge.className = `text-xs font-bold tabular-nums ${netIou < 0 ? 'text-rose-600' : 'text-emerald-700'}`;

  if (ious.length === 0) {
    container.innerHTML = '<div class="py-5 text-center text-xs text-slate-400">No split expenses or IOUs added yet.</div>';
    return;
  }

  container.innerHTML = ious.map(item => {
    const isOwed = item.direction === 'owed_to_me';
    return `
      <div class="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex items-center justify-between gap-2.5 ${item.settled ? 'opacity-60' : ''}">
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="text-xs font-bold text-slate-900 truncate">${escapeHtml(item.person)}</span>
            <span class="text-[10px] px-1.5 py-0.5 rounded font-semibold ${isOwed ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}">
              ${isOwed ? 'Owes you' : 'You owe'}
            </span>
            ${item.settled ? '<span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 font-semibold">Settled</span>' : ''}
          </div>
          <p class="text-[11px] text-slate-500 truncate mt-0.5">${escapeHtml(item.note)}</p>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <span class="text-xs font-bold tabular-nums ${isOwed ? 'text-emerald-600' : 'text-rose-600'}">${formatINR(item.amount)}</span>
          ${item.settled ? '' : `<button type="button" data-iou-settle="${escapeHtml(item.id)}" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold">Settle</button>`}
          <button type="button" data-iou-del="${escapeHtml(item.id)}" class="p-1 text-slate-400 hover:text-rose-600" title="Remove">×</button>
        </div>
      </div>`;
  }).join('');

  container.querySelectorAll('[data-iou-settle]').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = e.currentTarget.dataset.iouSettle;
      const item = (state.ious || []).find(x => x.id === id);
      if (!item || item.settled) return;
      item.settled = true;
      const isOwed = item.direction === 'owed_to_me';
      const tx = {
        id: 'tx_iou_' + Date.now(),
        date: new Date().toISOString().slice(0, 10),
        description: `${isOwed ? 'Settled by' : 'Paid'} ${item.person} (${item.note})`,
        amount: Number(item.amount) || 0,
        type: isOwed ? 'credit' : 'debit',
        category: isOwed ? 'Refund / Cashback' : 'Other',
        isTransfer: false,
        source: 'manual',
        note: '#iou-settled'
      };
      state.transactions.push(tx);
      maybeAutoPush([tx]);
      saveState();
      renderAll();
      showToast(`Settled ${formatINR(item.amount)} with ${item.person}`);
    });
  });

  container.querySelectorAll('[data-iou-del]').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = e.currentTarget.dataset.iouDel;
      const item = (state.ious || []).find(x => x.id === id);
      requestConfirm(
        'Delete split / IOU?',
        `Delete split / IOU with "${item ? item.person : 'this person'}"?`,
        () => {
          state.ious = (state.ious || []).filter(x => x.id !== id);
          saveState();
          renderIous();
          showToast('IOU removed');
        }
      );
    });
  });
}

