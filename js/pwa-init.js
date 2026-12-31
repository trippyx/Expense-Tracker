
function isAppStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function updateInstallButtonsVisibility() {
  const hide = isAppStandalone();
  ['btnInstallMobile', 'btnInstallDesktop'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.classList.toggle('hidden', hide);
  });
}

function buildInstallGuideHtml() {
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Android/.test(ua);
  const isAndroid = /Android/.test(ua);
  const isFileProtocol = window.location.protocol === 'file:';

  let stepsHtml = '';
  if (isIOS && isSafari) {
    stepsHtml = `
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
        <p class="font-semibold text-slate-800">On iPhone / iPad (Safari):</p>
        <ol class="list-decimal list-inside space-y-1.5 text-slate-600">
          <li>Tap the <strong>Share</strong> button <span class="inline-block px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 font-semibold">⎋</span> in Safari's toolbar.</li>
          <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
          <li>Tap <strong>Add</strong> in the top-right corner.</li>
        </ol>
      </div>`;
  } else if (isIOS) {
    stepsHtml = `
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
        <p class="font-semibold text-slate-800">On iPhone / iPad:</p>
        <ol class="list-decimal list-inside space-y-1.5 text-slate-600">
          <li>Tap the <strong>Share</strong> button <span class="inline-block px-1.5 py-0.5 rounded bg-slate-200 text-slate-800 font-semibold">⎋</span> (or open this link in <strong>Safari</strong>).</li>
          <li>Tap <strong>Add to Home Screen</strong>.</li>
          <li>Tap <strong>Add</strong> to place RupeeFlow on your home screen.</li>
        </ol>
      </div>`;
  } else if (isAndroid) {
    stepsHtml = `
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
        <p class="font-semibold text-slate-800">On Android Browser:</p>
        <ol class="list-decimal list-inside space-y-1.5 text-slate-600">
          <li>Tap the browser menu <strong>⋮</strong> in the top-right corner.</li>
          <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
          <li>Confirm by tapping <strong>Install</strong> / <strong>Add</strong>.</li>
        </ol>
      </div>`;
  } else if (isSafari) {
    stepsHtml = `
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
        <p class="font-semibold text-slate-800">On Mac (Safari):</p>
        <ol class="list-decimal list-inside space-y-1.5 text-slate-600">
          <li>Click <strong>File</strong> in the top menu bar (or the Share button in the toolbar).</li>
          <li>Select <strong>Add to Dock...</strong></li>
          <li>Click <strong>Add</strong> to launch RupeeFlow as a standalone app.</li>
        </ol>
      </div>`;
  } else {
    stepsHtml = `
      <div class="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
        <p class="font-semibold text-slate-800">In Chrome / Edge:</p>
        <ol class="list-decimal list-inside space-y-1.5 text-slate-600">
          <li>Click the <strong>Install</strong> icon in the address bar, or open the <strong>⋮</strong> menu.</li>
          <li>Choose <strong>Install RupeeFlow...</strong> (or <strong>Cast, save, and share → Install page as app</strong>).</li>
        </ol>
      </div>`;
  }

  if (isFileProtocol) {
    stepsHtml += `
      <div class="rounded-xl bg-amber-50 border border-amber-200 p-3 text-amber-800 text-[11px]">
        <strong>Note:</strong> You're currently viewing a local <code>file://</code> file. One-tap app installation works once RupeeFlow is opened over HTTPS (for example, via GitHub Pages).
      </div>`;
  }
  return stepsHtml;
}

async function handleInstallClick() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    try {
      const choice = await deferredInstallPrompt.userChoice;
      if (choice && choice.outcome === 'accepted') {
        deferredInstallPrompt = null;
        ['btnInstallMobile', 'btnInstallDesktop'].forEach(id => {
          const btn = document.getElementById(id);
          if (btn) btn.classList.add('hidden');
        });
        showToast('RupeeFlow added as an app!');
        return;
      }
    } catch (e) {}
  }
  document.getElementById('installGuideContent').innerHTML = buildInstallGuideHtml();
  document.getElementById('installAppModal').classList.remove('hidden');
}

function initPWA() {
  updateInstallButtonsVisibility();

  if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updateInstallButtonsVisibility();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    ['btnInstallMobile', 'btnInstallDesktop'].forEach(id => {
      const btn = document.getElementById(id);
      if (btn) btn.classList.add('hidden');
    });
    showToast('RupeeFlow installed as an app!');
  });

  ['btnInstallMobile', 'btnInstallDesktop'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', handleInstallClick);
  });

  const closeInstallModal = () => document.getElementById('installAppModal').classList.add('hidden');
  document.getElementById('btnCloseInstallModal').addEventListener('click', closeInstallModal);
  document.getElementById('btnDoneInstallModal').addEventListener('click', closeInstallModal);
  document.getElementById('installAppModal').addEventListener('click', (e) => {
    if (e.target.id === 'installAppModal') closeInstallModal();
  });
}

function initMobileNav() {
  document.querySelectorAll('.mobile-nav-btn[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  const sheet = document.getElementById('mobileMoreSheet');
  const openSheet = () => {
    const installRow = document.getElementById('btnMobileMoreInstall');
    if (installRow) installRow.classList.toggle('hidden', isAppStandalone());
    sheet.classList.remove('hidden');
    lucide.createIcons();
  };
  const closeSheet = () => sheet.classList.add('hidden');

  document.getElementById('btnMobileMore').addEventListener('click', openSheet);
  document.getElementById('btnCloseMobileMore').addEventListener('click', closeSheet);
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) closeSheet();
  });

  document.querySelectorAll('[data-more-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      closeSheet();
      switchTab(btn.dataset.moreTab);
    });
  });

  document.getElementById('btnMobileMoreExport').addEventListener('click', () => {
    closeSheet();
    document.getElementById('btnExportCsv').click();
  });

  document.getElementById('btnMobileMoreInstall').addEventListener('click', () => {
    closeSheet();
    handleInstallClick();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  let savedTheme = null;
  try { savedTheme = localStorage.getItem(THEME_KEY); } catch (e) {}
  if (savedTheme === 'dark') applyTheme(true);
  document.getElementById('btnThemeDesktop').addEventListener('click', toggleTheme);
  document.getElementById('btnThemeMobile').addEventListener('click', toggleTheme);
  initPWA();
  initMobileNav();
  populateSelects();
  bindEvents();
  renderAll();
  tryRestoreSupabaseSession();
});
