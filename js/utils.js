// ============== UTILITIES ==============
function formatINR(num) {
  const n = Number(num) || 0;
  const hasPaise = Math.abs(n - Math.round(n)) >= 0.005;
  return '₹' + n.toLocaleString('en-IN', {
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2
  });
}

function formatDateShort(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function monthKey(iso) {
  return (iso || '').slice(0, 7); // YYYY-MM
}

function monthLabel(ym) {
  const [y, m] = (ym || '').split('-');
  if (!y || !m) return ym;
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fingerprint(tx) {
  const normDesc = String(tx.description || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 28);
  const amt = Math.round((Number(tx.amount) || 0) * 100);
  return `${tx.date}|${amt}|${tx.type}|${normDesc}`;
}

function getExistingFingerprints() {
  return new Set(state.transactions.map(fingerprint));
}

function autoCategorize(desc, type) {
  const upper = String(desc || '').toUpperCase();
  for (const rule of state.rules) {
    if (rule.keyword && upper.includes(rule.keyword.toUpperCase())) {
      return rule.category;
    }
  }
  if (type === 'credit') return 'Income / Salary';
  return 'Other';
}

function parseFlexibleDate(val) {
  if (!val) return '';
  if (typeof val === 'number') {
    // Excel serial date
    const epoch = new Date(Date.UTC(1899, 11, 30));
    const d = new Date(epoch.getTime() + val * 86400000);
    if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  // DD/MM/YYYY or DD-MM-YYYY
  const m1 = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (m1) {
    let yr = m1[3];
    if (yr.length === 2) yr = '20' + yr;
    return `${yr}-${m1[2].padStart(2, '0')}-${m1[1].padStart(2, '0')}`;
  }
  // DD-Mon-YYYY
  const m2 = s.match(/^(\d{1,2})[\s\-]([A-Za-z]{3,9})[\s\-](\d{2,4})/);
  if (m2) {
    const months = { jan:'01', feb:'02', mar:'03', apr:'04', may:'05', jun:'06', jul:'07', aug:'08', sep:'09', oct:'10', nov:'11', dec:'12' };
    const mo = months[m2[2].toLowerCase().slice(0, 3)];
    if (mo) {
      let yr = m2[3];
      if (yr.length === 2) yr = '20' + yr;
      return `${yr}-${mo}-${m2[1].padStart(2, '0')}`;
    }
  }
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return '';
}

function parseAmount(val) {
  if (val === null || val === undefined || val === '') return 0;
  const cleaned = String(val).replace(/[₹$,\s]/g, '').replace(/(dr|cr)\.?$/i, '');
  const n = parseFloat(cleaned);
  return isNaN(n) ? 0 : n;
}

const selectedTxIds = new Set();

let pendingAppConfirmAction = null;
let appConfirmBound = false;

function bindAppConfirmModal() {
  const modal = document.getElementById('appConfirmModal');
  if (!modal || appConfirmBound) return;
  appConfirmBound = true;
  const close = () => {
    pendingAppConfirmAction = null;
    modal.classList.add('hidden');
  };
  document.getElementById('btnCancelAppConfirm').addEventListener('click', close);
  document.getElementById('btnConfirmAppConfirm').addEventListener('click', () => {
    const fn = pendingAppConfirmAction;
    const inp = document.getElementById('appConfirmInput');
    const val = inp && !inp.classList.contains('hidden') ? inp.value : '';
    close();
    if (typeof fn === 'function') fn(val);
  });
  const inp = document.getElementById('appConfirmInput');
  if (inp) {
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('btnConfirmAppConfirm').click();
      }
    });
  }
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
}

function requestConfirm(title, message, onConfirm, confirmLabel = 'Yes, Delete') {
  const modal = document.getElementById('appConfirmModal');
  if (!modal) {
    if (confirm(message)) onConfirm();
    return;
  }
  bindAppConfirmModal();
  pendingAppConfirmAction = () => onConfirm();
  document.getElementById('appConfirmTitle').textContent = title;
  document.getElementById('appConfirmText').textContent = message;
  const inp = document.getElementById('appConfirmInput');
  if (inp) inp.classList.add('hidden');
  const confirmBtn = document.getElementById('btnConfirmAppConfirm');
  confirmBtn.textContent = confirmLabel;
  confirmBtn.className = 'px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700';
  modal.classList.remove('hidden');
}

function requestPrompt(title, message, initialValue, onSave, confirmLabel = 'Save') {
  const modal = document.getElementById('appConfirmModal');
  if (!modal) return;
  bindAppConfirmModal();
  pendingAppConfirmAction = val => onSave(val);
  document.getElementById('appConfirmTitle').textContent = title;
  document.getElementById('appConfirmText').textContent = message;
  const inp = document.getElementById('appConfirmInput');
  if (inp) {
    inp.value = initialValue || '';
    inp.classList.remove('hidden');
    setTimeout(() => { inp.focus(); inp.select && inp.select(); }, 30);
  }
  const confirmBtn = document.getElementById('btnConfirmAppConfirm');
  confirmBtn.textContent = confirmLabel;
  confirmBtn.className = 'px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700';
  modal.classList.remove('hidden');
}

function showToast(msg, tone = 'success', opts = null) {
  const container = document.getElementById('toastContainer');
  const div = document.createElement('div');
  const bg = tone === 'error' ? 'bg-rose-600' : tone === 'warn' ? 'bg-amber-600' : 'bg-slate-900';
  div.className = `toast-enter pointer-events-auto px-4 py-2.5 rounded-xl text-white text-xs font-medium shadow-lg flex items-center gap-3 ${bg}`;
  const span = document.createElement('span');
  span.textContent = msg;
  div.appendChild(span);
  if (opts && opts.actionLabel && typeof opts.onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = opts.actionLabel;
    btn.className = 'px-2 py-0.5 rounded-md bg-white/20 hover:bg-white/30 text-white font-bold underline underline-offset-2';
    btn.addEventListener('click', () => {
      div.remove();
      opts.onAction();
    });
    div.appendChild(btn);
  }
  container.appendChild(div);
  setTimeout(() => div.remove(), opts && opts.onAction ? 5500 : 3200);
}

