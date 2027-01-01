function renderTransactions() {
  const q = document.getElementById('txSearch').value.trim().toLowerCase();
  renderTxTagChips(q);
  const cat = document.getElementById('txCatFilter').value;
  const src = document.getElementById('txSourceFilter').value;
  const typ = document.getElementById('txTypeFilter').value;
  const dFrom = document.getElementById('txDateFrom') ? document.getElementById('txDateFrom').value : '';
  const dTo = document.getElementById('txDateTo') ? document.getElementById('txDateTo').value : '';
  const clearDatesBtn = document.getElementById('btnClearTxDates');
  if (clearDatesBtn) clearDatesBtn.classList.toggle('hidden', !dFrom && !dTo);

  const filtered = state.transactions
    .filter(t => {
      if (q && !t.description.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q) && !(t.note || '').toLowerCase().includes(q) && !(t.bank || '').toLowerCase().includes(q)) return false;
      if (cat !== 'all' && t.category !== cat) return false;
      if (src !== 'all' && t.source !== src) return false;
      if (typ === 'debit' && (t.type !== 'debit' || t.isTransfer)) return false;
      if (typ === 'credit' && (t.type !== 'credit' || t.isTransfer)) return false;
      if (typ === 'transfer' && !t.isTransfer) return false;
      if (dFrom && t.date < dFrom) return false;
      if (dTo && t.date > dTo) return false;
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const net = filtered.reduce((s, t) => {
    if (t.isTransfer) return s;
    return s + (t.type === 'credit' ? t.amount : -t.amount);
  }, 0);
  document.getElementById('txResultCount').textContent = `Showing ${filtered.length} transaction${filtered.length === 1 ? '' : 's'}`;
  document.getElementById('txResultSum').textContent = `Net: ${net < 0 ? '-' : ''}${formatINR(Math.abs(net))}`;

  const tbody = document.getElementById('allTxBody');
  const mobileList = document.getElementById('allTxMobileList');
  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="px-5 py-10 text-center text-xs text-slate-400">No matching transactions found.</td></tr>`;
    if (mobileList) mobileList.innerHTML = `<div class="px-5 py-10 text-center text-xs text-slate-400">No matching transactions found.</div>`;
    updateBulkBar([]);
    return;
  }

  if (mobileList) {
    mobileList.innerHTML = filtered.map(t => {
      const isChecked = selectedTxIds.has(String(t.id));
      return `
        <div class="p-4 space-y-2.5">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-start gap-2.5 min-w-0">
              <input type="checkbox" data-id="${escapeHtml(t.id)}" class="tx-select-cb mt-1 accent-emerald-600 w-4 h-4 shrink-0 cursor-pointer" ${isChecked ? 'checked' : ''} />
              <div class="min-w-0">
                <p class="text-sm font-semibold text-slate-900 break-words leading-snug">${escapeHtml(t.description)}</p>
                ${t.note ? `<p class="text-xs text-emerald-700 mt-0.5 break-words">${escapeHtml(t.note)}</p>` : ''}
                <p class="text-xs text-slate-500 mt-1">${formatDateShort(t.date)} · ${escapeHtml(t.category)}${t.bank ? ` · <span class="font-semibold text-slate-700">${escapeHtml(t.bank)}</span>` : ''}${t.isTransfer ? ' · <span class="text-slate-400">Transfer</span>' : ''}</p>
              </div>
            </div>
            <span class="text-sm font-bold tabular-nums shrink-0 ${t.isTransfer ? 'text-slate-400 line-through' : t.type === 'credit' ? 'text-emerald-600' : 'text-rose-600'}">
              ${t.type === 'credit' ? '+' : '-'}${formatINR(t.amount)}
            </span>
          </div>
          <div class="flex items-center justify-end gap-2 pl-6">
            <button type="button" data-id="${escapeHtml(t.id)}" class="tx-dup-btn px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600">Dup</button>
            <button type="button" data-id="${escapeHtml(t.id)}" class="tx-edit-btn px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-emerald-700">Edit</button>
            <button type="button" data-id="${escapeHtml(t.id)}" class="tx-del-btn px-3 py-1.5 rounded-lg border border-rose-200 text-xs font-medium text-rose-600">Del</button>
          </div>
        </div>`;
    }).join('');
  }

  tbody.innerHTML = filtered.map(t => {
    const opts = CATEGORIES.map(c => `<option value="${escapeHtml(c)}" ${c === t.category ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('');
    const isChecked = selectedTxIds.has(String(t.id));
    return `
      <tr class="hover:bg-slate-50/80">
        <td class="pl-4 pr-2 py-3 text-center">
          <input type="checkbox" data-id="${escapeHtml(t.id)}" class="tx-select-cb accent-emerald-600 w-4 h-4 cursor-pointer" ${isChecked ? 'checked' : ''} />
        </td>
        <td class="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">${formatDateShort(t.date)}</td>
        <td class="px-4 py-3 text-xs font-medium text-slate-900 min-w-[240px] max-w-md whitespace-normal break-words leading-snug" title="${escapeHtml(t.description)}">
          <div>${escapeHtml(t.description)}</div>
          ${(t.note || t.bank) ? `<div class="mt-0.5 text-[11px] font-normal flex flex-wrap gap-1.5">${t.bank ? `<span class="px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-semibold">${escapeHtml(t.bank)}</span>` : ''}${t.note ? `<span class="text-emerald-700">${escapeHtml(t.note)}</span>` : ''}</div>` : ''}
        </td>
        <td class="px-4 py-3">
          <select data-id="${escapeHtml(t.id)}" class="tx-cat-select px-2 py-1 rounded-md border border-slate-200 bg-white text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500">
            ${opts}
          </select>
        </td>
        <td class="px-4 py-3 whitespace-nowrap">${sourceBadge(t.source)}</td>
        <td class="px-4 py-3 text-xs font-semibold text-right whitespace-nowrap tabular-nums ${t.isTransfer ? 'text-slate-400 line-through' : t.type === 'credit' ? 'text-emerald-600' : 'text-rose-600'}">
          ${t.type === 'credit' ? '+' : '-'}${formatINR(t.amount)}
        </td>
        <td class="px-4 py-3 text-center">
          <input type="checkbox" data-id="${escapeHtml(t.id)}" class="tx-transfer-cb accent-emerald-600 w-4 h-4 cursor-pointer" ${t.isTransfer ? 'checked' : ''} title="Exclude from totals" />
        </td>
        <td class="px-4 py-3 text-center whitespace-nowrap">
          <div class="inline-flex items-center gap-1">
            <button data-id="${escapeHtml(t.id)}" class="tx-dup-btn p-1 rounded-md text-slate-400 hover:text-indigo-600 hover:bg-indigo-50" title="Duplicate with today's date">
              <i data-lucide="copy" class="w-4 h-4"></i>
            </button>
            <button data-id="${escapeHtml(t.id)}" class="tx-edit-btn p-1 rounded-md text-slate-400 hover:text-emerald-600 hover:bg-emerald-50" title="Edit">
              <i data-lucide="pencil" class="w-4 h-4"></i>
            </button>
            <button data-id="${escapeHtml(t.id)}" class="tx-del-btn p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Delete">
              <i data-lucide="trash-2" class="w-4 h-4"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.tx-cat-select').forEach(sel => {
    sel.addEventListener('change', e => {
      const item = state.transactions.find(x => x.id === e.target.dataset.id);
      if (item) {
        item.category = e.target.value;
        // Keep manual Transfer checkbox under user control
        saveState();
        if (sbUser && sbClient && state.sbAutoSync !== false) {
          sbClient.from('transactions').update({ category: item.category }).eq('id', String(item.id)).eq('user_id', sbUser.id).then(({ error }) => {
            if (error) showToast(`Supabase update failed: ${error.message}`, 'warn');
          });
        }
        renderDashboard();
        showToast('Category updated');
      }
    });
  });

  tbody.querySelectorAll('.tx-transfer-cb').forEach(cb => {
    cb.addEventListener('change', e => {
      const item = state.transactions.find(x => x.id === e.target.dataset.id);
      if (item) {
        item.isTransfer = e.target.checked;
        saveState();
        if (sbUser && sbClient && state.sbAutoSync !== false) {
          sbClient.from('transactions').update({ is_transfer: item.isTransfer }).eq('id', String(item.id)).eq('user_id', sbUser.id).then(({ error }) => {
            if (error) showToast(`Supabase update failed: ${error.message}`, 'warn');
          });
        }
        renderAll();
      }
    });
  });

  document.querySelectorAll('#allTxBody .tx-dup-btn, #allTxMobileList .tx-dup-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      if (typeof window.openDuplicateTxModal === 'function') window.openDuplicateTxModal(id);
    });
  });

  document.querySelectorAll('#allTxBody .tx-edit-btn, #allTxMobileList .tx-edit-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      if (typeof window.openEditTxModal === 'function') window.openEditTxModal(id);
    });
  });

  const visibleIds = filtered.map(t => String(t.id));
  updateBulkBar(visibleIds);

  document.querySelectorAll('#allTxBody .tx-select-cb, #allTxMobileList .tx-select-cb').forEach(cb => {
    cb.addEventListener('change', e => {
      const id = String(e.target.dataset.id);
      if (e.target.checked) selectedTxIds.add(id);
      else selectedTxIds.delete(id);
      document.querySelectorAll(`.tx-select-cb[data-id="${CSS.escape(id)}"]`).forEach(el => { el.checked = e.target.checked; });
      updateBulkBar(visibleIds);
    });
  });

  document.querySelectorAll('#allTxBody .tx-del-btn, #allTxMobileList .tx-del-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = String(e.currentTarget.dataset.id);
      const item = state.transactions.find(x => String(x.id) === id);
      if (item) requestDeleteTransactions([item]);
    });
  });
  lucide.createIcons();
}

