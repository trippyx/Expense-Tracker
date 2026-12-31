function bindUploadAndRuleEvents() {
  // Statement Dropzone
  const dz = document.getElementById('statementDropzone');
  const fi = document.getElementById('statementFileInput');
  dz.addEventListener('click', () => fi.click());
  fi.addEventListener('change', e => enqueueFiles(e.target.files));
  dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('dragover'); });
  dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
  dz.addEventListener('drop', e => {
    e.preventDefault();
    dz.classList.remove('dragover');
    if (e.dataTransfer.files.length) enqueueFiles(e.dataTransfer.files);
  });

  ['mapDate', 'mapDesc', 'mapDebit', 'mapCredit', 'mapAmount', 'importSourceTag'].forEach(id => {
    document.getElementById(id).addEventListener('change', updateImportPreview);
  });

  // PDF Password Modal Controls
  const closePdfModal = () => {
    document.getElementById('pdfPasswordModal').classList.add('hidden');
    document.getElementById('pdfPasswordError').classList.add('hidden');
    document.getElementById('pdfPasswordInput').value = '';
    pendingPdfBytes = null;
    fi.value = '';
    if (uploadQueue.length > 0 || uploadBatchRows.length > 0) {
      processNextInQueue();
    }
  };
  document.getElementById('btnClosePdfModal').addEventListener('click', closePdfModal);
  document.getElementById('btnCancelPdfModal').addEventListener('click', closePdfModal);
  document.getElementById('btnTogglePdfPwd').addEventListener('click', () => {
    const inp = document.getElementById('pdfPasswordInput');
    const btn = document.getElementById('btnTogglePdfPwd');
    if (inp.type === 'password') { inp.type = 'text'; btn.textContent = 'Hide'; }
    else { inp.type = 'password'; btn.textContent = 'Show'; }
  });
  document.getElementById('pdfPasswordForm').addEventListener('submit', e => {
    e.preventDefault();
    const pwd = document.getElementById('pdfPasswordInput').value;
    if (pendingPdfBytes && pwd) {
      if (pendingFileKind === 'xlsx') {
        unlockAndParseXlsx(pendingPdfBytes, pendingPdfName, pwd);
      } else {
        parsePdfStatement(pendingPdfBytes, pendingPdfName, pwd);
      }
    }
  });

  document.getElementById('btnToggleMapperGrid').addEventListener('click', () => {
    const grid = document.getElementById('mapperDropdownGrid');
    const btn = document.getElementById('btnToggleMapperGrid');
    const hidden = grid.classList.toggle('hidden');
    btn.textContent = hidden ? 'Adjust columns' : 'Hide columns';
  });

  document.getElementById('btnCancelImport').addEventListener('click', () => {
    document.getElementById('mapperPanel').classList.add('hidden');
    fi.value = '';
  });

  document.getElementById('btnConfirmImport').addEventListener('click', () => {
    const mapped = buildMappedTransactions();
    const newItems = mapped.filter(m => !m.dup).map(m => m.tx);
    const dupCount = mapped.filter(m => m.dup).length;
    state.transactions.push(...newItems);
    state.duplicatesSkipped += dupCount;
    maybeAutoPush(newItems);
    state.isDemo = false;
    saveState();
    document.getElementById('mapperPanel').classList.add('hidden');
    fi.value = '';
    renderAll();
    switchTab('transactions');
    showToast(`Imported ${newItems.length} new entries (${dupCount} duplicates skipped)`);
  });

  document.getElementById('btnLoadSampleCsv').addEventListener('click', () => {
    const sample = `Date,Narration,Withdrawal Amt,Deposit Amt
2026-12-28,UPI/SWIGGY/DINNER COMBO,620,
2026-12-29,UPI/BLINKIT/SNACKS AND MILK,485,
2026-12-27,UPI/UBER/AIRPORT DROP,1350,
2026-12-30,NEFT/FREELANCE/DESIGN PROJECT,,12500`;
    const parsed = parseCsvText(sample);
    if (parsed) handleParsedTable(parsed.headers, parsed.rows, 'HDFC_Sample_Dec2026.csv');
  });

  document.getElementById('btnParsePastedCsv').addEventListener('click', () => {
    const text = document.getElementById('pasteCsvInput').value.trim();
    if (!text) return showToast('Paste some CSV rows first', 'warn');
    const parsed = parseCsvText(text);
    if (parsed) handleParsedTable(parsed.headers, parsed.rows, 'Pasted_CSV');
    else showToast('Need a header row plus at least 1 data row', 'error');
  });

  // Auto-Rules Tab
  document.getElementById('addUpiForm').addEventListener('submit', e => {
    e.preventDefault();
    const raw = document.getElementById('upiHandleInput').value;
    const handles = raw.split(/[,;\n]+/).map(h => h.trim().toUpperCase()).filter(Boolean);
    if (handles.length === 0) return;
    let added = 0;
    const existingKw = new Set(state.rules.map(r => r.keyword.toUpperCase()));
    handles.forEach(h => {
      if (!existingKw.has(h)) {
        state.rules.unshift({ id: 'u_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6), keyword: h, category: 'Transfer / CC Bill' });
        existingKw.add(h);
        added++;
      }
    });
    saveState();
    e.target.reset();
    renderRules();
    showToast(added > 0 ? `Saved ${added} UPI handle${added === 1 ? '' : 's'} → Transfer / CC Bill` : 'Those handles are already saved');
  });

  document.getElementById('addRuleForm').addEventListener('submit', e => {
    e.preventDefault();
    const kw = document.getElementById('ruleKeyword').value.trim().toUpperCase();
    const cat = document.getElementById('ruleCategory').value;
    if (!kw) return;
    state.rules.unshift({ id: 'r_' + Date.now(), keyword: kw, category: cat });
    saveState();
    e.target.reset();
    renderRules();
    showToast(`Rule added: ${kw} → ${cat}`);
  });

  document.getElementById('btnIncludeAllTx').addEventListener('click', () => {
    let count = 0;
    state.transactions.forEach(t => { if (t.isTransfer) { t.isTransfer = false; count++; } });
    saveState();
    renderAll();
    showToast(count > 0 ? `Included ${count} previously excluded transaction${count === 1 ? '' : 's'}` : 'All transactions are already included');
  });

  document.getElementById('btnReapplyRules').addEventListener('click', () => {
    let updated = 0;
    state.transactions.forEach(t => {
      const newCat = autoCategorize(t.description, t.type);
      if (newCat !== t.category) {
        t.category = newCat;
        // Keep all transactions included unless manually ticked
        updated++;
      }
    });
    saveState();
    renderAll();
    showToast(`Updated ${updated} transaction${updated === 1 ? '' : 's'} using your rules`);
  });
}
