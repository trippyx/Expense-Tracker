function bindSyncEvents() {
  // Transactions filters
  ['txSearch', 'txCatFilter', 'txSourceFilter', 'txTypeFilter', 'txDateFrom', 'txDateTo'].forEach(id => {
    document.getElementById(id).addEventListener('input', renderTransactions);
    document.getElementById(id).addEventListener('change', renderTransactions);
  });
  document.getElementById('btnClearTxDates').addEventListener('click', () => {
    document.getElementById('txDateFrom').value = '';
    document.getElementById('txDateTo').value = '';
    renderTransactions();
  });

  // Export buttons
  document.getElementById('btnHeaderSync').addEventListener('click', () => switchTab('gmail'));
  document.getElementById('btnCopySbSql').addEventListener('click', () => copyText(document.getElementById('sbSqlCode').textContent));
  document.getElementById('sbAutoSyncCb').addEventListener('change', e => {
    state.sbAutoSync = e.target.checked;
    saveState();
  });
  document.getElementById('btnSbSignUp').addEventListener('click', async () => {
    const client = initSupabaseClient();
    if (!client) return showToast('Enter valid Supabase Project URL & Anon Key first.', 'error');
    const email = document.getElementById('sbEmailInput').value.trim();
    const password = document.getElementById('sbPassInput').value;
    if (!email || password.length < 6) return showToast('Enter email and a 6+ character password.', 'warn');
    try {
      const { data, error } = await client.auth.signUp({ email, password });
      if (error) throw error;
      if (data.session && data.session.user) {
        sbUser = data.session.user;
        updateSupabaseUI();
        showToast('Account created & signed in!');
      } else {
        showToast('Account created! Check your email to confirm, then click Sign In.');
      }
    } catch (err) {
      showToast(`Sign up failed: ${err.message}`, 'error');
    }
  });
  document.getElementById('btnSbSignIn').addEventListener('click', async () => {
    const client = initSupabaseClient();
    if (!client) return showToast('Enter valid Supabase Project URL & Anon Key first.', 'error');
    const email = document.getElementById('sbEmailInput').value.trim();
    const password = document.getElementById('sbPassInput').value;
    if (!email || !password) return showToast('Enter email and password.', 'warn');
    try {
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      sbUser = data.user;
      updateSupabaseUI();
      showToast('Signed in to Supabase!');
      sbPull(false);
    } catch (err) {
      showToast(`Sign in failed: ${err.message}`, 'error');
    }
  });
  document.getElementById('btnSbSignOut').addEventListener('click', async () => {
    if (sbClient) await sbClient.auth.signOut();
    sbUser = null;
    updateSupabaseUI();
    showToast('Signed out of Supabase');
  });
  document.getElementById('btnSbPull').addEventListener('click', () => sbPull(false));
  document.getElementById('btnSbPush').addEventListener('click', () => sbPush(null, false));

  document.getElementById('btnExportCsv').addEventListener('click', exportCsv);
  document.getElementById('btnExportCsv2').addEventListener('click', exportCsv);

}
