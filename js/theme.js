// ============== INIT ==============
const THEME_KEY = 'rupeeflow_theme';
function applyTheme(dark) {
  const isDark = Boolean(dark);
  document.documentElement.classList.toggle('dark', isDark);
  document.querySelectorAll('.theme-icon-moon').forEach(el => el.classList.toggle('hidden', isDark));
  document.querySelectorAll('.theme-icon-sun').forEach(el => el.classList.toggle('hidden', !isDark));
  const metaTheme = document.getElementById('metaThemeColor');
  if (metaTheme) metaTheme.setAttribute('content', isDark ? '#0f172a' : '#ffffff');
  const metaStatus = document.getElementById('metaAppleStatusBar');
  if (metaStatus) metaStatus.setAttribute('content', isDark ? 'black-translucent' : 'default');
  try { localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light'); } catch (e) {}
}

function toggleTheme() {
  const next = !document.documentElement.classList.contains('dark');
  applyTheme(next);
  renderDashboard();
}

// ============== PWA INSTALL & SERVICE WORKER ==============
let deferredInstallPrompt = null;
