function renderTxTagChips(activeQuery = '') {
  const container = document.getElementById('txTagChips');
  if (!container) return;
  const tagCounts = {};
  state.transactions.forEach(t => {
    const matches = String(t.note || '').match(/#[a-zA-Z0-9_-]+/g);
    if (matches) {
      matches.forEach(tag => {
        const lower = tag.toLowerCase();
        tagCounts[lower] = (tagCounts[lower] || 0) + 1;
      });
    }
  });
  const tags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]);
  if (tags.length === 0) {
    container.classList.add('hidden');
    container.innerHTML = '';
    return;
  }
  container.classList.remove('hidden');
  container.innerHTML = `<span class="text-[11px] font-semibold text-slate-400 mr-1">Tags:</span>` +
    tags.map(([tag, count]) => {
      const isActive = activeQuery === tag;
      return `<button type="button" data-tx-tag="${escapeHtml(tag)}" class="px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${isActive ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}">${escapeHtml(tag)} <span class="opacity-75">(${count})</span></button>`;
    }).join('');
  container.querySelectorAll('[data-tx-tag]').forEach(btn => {
    btn.addEventListener('click', e => {
      const tag = e.currentTarget.dataset.txTag;
      const searchInp = document.getElementById('txSearch');
      searchInp.value = searchInp.value.trim().toLowerCase() === tag ? '' : tag;
      renderTransactions();
    });
  });
}


function renderUpiChips() {
  const container = document.getElementById('upiChips');
  if (!container) return;
  const upiRules = state.rules.filter(r => r.category === 'Transfer / CC Bill' && r.keyword.includes('@'));
  if (upiRules.length === 0) {
    container.innerHTML = '<span class="text-[11px] text-slate-400">No personal UPI handles saved yet.</span>';
    return;
  }
  container.innerHTML = upiRules.map(r => `
    <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-emerald-200 text-xs font-mono font-medium text-emerald-800">
      ${escapeHtml(r.keyword)}
      <button type="button" data-id="${escapeHtml(r.id)}" class="upi-chip-del text-slate-400 hover:text-rose-600 font-bold leading-none" title="Remove handle">×</button>
    </span>
  `).join('');
  container.querySelectorAll('.upi-chip-del').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      const rule = state.rules.find(r => r.id === id);
      requestConfirm(
        'Remove UPI handle?',
        `Remove personal UPI handle "${rule ? rule.keyword : 'this handle'}"?`,
        () => {
          state.rules = state.rules.filter(r => r.id !== id);
          saveState();
          renderRules();
          showToast('UPI handle removed');
        },
        'Yes, Remove'
      );
    });
  });
}

function renderRules() {
  renderUpiChips();
  const tbody = document.getElementById('rulesTableBody');
  if (state.rules.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3" class="px-5 py-8 text-center text-xs text-slate-400">No rules yet. Add one above to automate categorization.</td></tr>`;
    return;
  }
  tbody.innerHTML = state.rules.map(r => `
    <tr class="hover:bg-slate-50/70">
      <td class="px-5 py-3 text-xs font-mono font-semibold text-slate-800">${escapeHtml(r.keyword)}</td>
      <td class="px-5 py-3 text-xs text-slate-600">${escapeHtml(r.category)}</td>
      <td class="px-5 py-3 text-right">
        <button data-id="${escapeHtml(r.id)}" class="rule-del-btn p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Remove rule">
          <i data-lucide="trash-2" class="w-4 h-4"></i>
        </button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.rule-del-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      const id = e.currentTarget.dataset.id;
      const rule = state.rules.find(r => r.id === id);
      requestConfirm(
        'Delete auto-rule?',
        `Delete auto-categorization rule for "${rule ? rule.keyword : 'this rule'}"?`,
        () => {
          state.rules = state.rules.filter(r => r.id !== id);
          saveState();
          renderRules();
          showToast('Rule removed');
        }
      );
    });
  });
  lucide.createIcons();
}

// ============== NAVIGATION ==============
function updateDesktopLiquidPill() {
  const pill = document.getElementById('desktopLiquidPill');
  const nav = document.getElementById('mainNav');
  if (!pill || !nav) return;
  const activeBtn = nav.querySelector('.tab-btn.active');
  if (!activeBtn || !activeBtn.offsetWidth) return;
  pill.style.width = `${activeBtn.offsetWidth}px`;
  pill.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
  pill.style.opacity = '1';
}

function switchTab(name) {
  document.querySelectorAll('main > section').forEach(sec => sec.classList.add('hidden'));
  document.getElementById(`tab-${name}`).classList.remove('hidden');
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === name);
  });
  updateDesktopLiquidPill();
  const isMoreTab = name === 'gmail' || name === 'rules';
  document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
    const active = btn.dataset.more ? isMoreTab : btn.dataset.tab === name;
    btn.classList.toggle('active', active);
  });
  const liquidPill = document.getElementById('mobileLiquidPill');
  if (liquidPill) {
    const tabOrder = ['dashboard', 'transactions', 'wealth', 'upload'];
    const idx = isMoreTab ? 4 : Math.max(0, tabOrder.indexOf(name));
    liquidPill.style.transform = `translateX(${idx * 100}%)`;
  }
  if (window.innerWidth < 768) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  if (name === 'dashboard') renderDashboard();
  lucide.createIcons();
}

window.addEventListener('resize', updateDesktopLiquidPill);
document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(updateDesktopLiquidPill));
document.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
  const keyTabMap = { '1': 'dashboard', '2': 'transactions', '3': 'wealth', '4': 'upload', '5': 'gmail', '6': 'rules' };
  if (keyTabMap[e.key]) {
    e.preventDefault();
    switchTab(keyTabMap[e.key]);
  } else if (e.key === 'n' || e.key === 'N') {
    const addBtn = document.getElementById('btnAddDesktop');
    if (addBtn) {
      e.preventDefault();
      addBtn.click();
    }
  } else if (e.key === '/') {
    e.preventDefault();
    switchTab('transactions');
    const search = document.getElementById('txSearch');
    if (search) setTimeout(() => search.focus(), 50);
  }
});

