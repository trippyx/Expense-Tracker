// ============== STATEMENT UPLOAD & MAPPER ==============
function handleParsedTable(headers, rows, label) {
  if (!headers.length || !rows.length) {
    showToast('Could not detect rows in that file.', 'error');
    return;
  }
  pendingHeaders = headers.map(h => String(h || '').replace(/\s+/g, ' ').trim());
  pendingRawRows = rows;
  document.getElementById('mapperFileName').textContent = `${label} (${rows.length} rows detected)`;
  document.getElementById('mapperPanel').classList.remove('hidden');

  const makeOpts = (includeNone) => (includeNone ? `<option value="-1">— None —</option>` : '') +
    pendingHeaders.map((h, i) => `<option value="${i}">${escapeHtml(h || `Col ${i + 1}`)}</option>`).join('');

  const norm = h => h.toLowerCase().replace(/[^a-z0-9]/g, '');
  const findCol = (patterns, excludeIdx = []) => {
    for (const p of patterns) {
      const idx = pendingHeaders.findIndex((h, i) => !excludeIdx.includes(i) && (p.test(h) || p.test(norm(h))));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const dIdx = findCol([/txn.?date/i, /transaction.?date/i, /posting.?date/i, /^date$/i, /value.?dt/i, /value.?date/i, /date/i]);
  const descIdx = findCol([/narration/i, /transaction.?remark/i, /description/i, /particular/i, /remark/i, /merchant/i, /details/i, /payee/i, /memo/i], [dIdx]);
  const debIdx = findCol([/withdraw/i, /debit/i, /\bdr\.?\b/i, /paid.?out/i, /money.?out/i, /outflow/i, /spent/i, /\bw\/?d\b/i, /dr.?amt/i, /dr.?amount/i], [dIdx, descIdx]);
  const credIdx = findCol([/deposit/i, /credit/i, /\bcr\.?\b/i, /paid.?in/i, /money.?in/i, /inflow/i, /received/i, /cr.?amt/i, /cr.?amount/i], [dIdx, descIdx, debIdx]);
  const amtIdx = findCol([/^amount/i, /txn.?amt/i, /transaction.?amount/i], [dIdx, descIdx, debIdx, credIdx]);

  document.getElementById('mapDate').innerHTML = makeOpts(false);
  document.getElementById('mapDesc').innerHTML = makeOpts(false);
  document.getElementById('mapDebit').innerHTML = makeOpts(true);
  document.getElementById('mapCredit').innerHTML = makeOpts(true);
  document.getElementById('mapAmount').innerHTML = makeOpts(true);

  document.getElementById('mapDate').value = dIdx >= 0 ? dIdx : 0;
  document.getElementById('mapDesc').value = descIdx >= 0 ? descIdx : Math.min(1, pendingHeaders.length - 1);
  document.getElementById('mapDebit').value = debIdx >= 0 ? debIdx : -1;
  document.getElementById('mapCredit').value = credIdx >= 0 ? credIdx : -1;
  document.getElementById('mapAmount').value = (debIdx === -1 && credIdx === -1 && amtIdx >= 0) ? amtIdx : -1;

  // Auto-collapse dropdowns when Date + Description + Amount/Debit/Credit are cleanly detected
  const autoOk = dIdx >= 0 && descIdx >= 0 && (debIdx >= 0 || credIdx >= 0 || amtIdx >= 0);
  const grid = document.getElementById('mapperDropdownGrid');
  const badge = document.getElementById('autoDetectBadge');
  const toggleBtn = document.getElementById('btnToggleMapperGrid');
  if (autoOk) {
    const picked = [
      `Date: "${pendingHeaders[dIdx]}"`,
      `Desc: "${pendingHeaders[descIdx]}"`,
      debIdx >= 0 ? `Debit: "${pendingHeaders[debIdx]}"` : '',
      credIdx >= 0 ? `Credit: "${pendingHeaders[credIdx]}"` : '',
      (debIdx === -1 && credIdx === -1 && amtIdx >= 0) ? `Amount: "${pendingHeaders[amtIdx]}"` : ''
    ].filter(Boolean).join(' · ');
    badge.textContent = `Auto-selected — ${picked}`;
    badge.className = 'text-xs text-emerald-700 font-medium mt-0.5';
    grid.classList.add('hidden');
    toggleBtn.textContent = 'Adjust columns';
  } else {
    badge.textContent = 'Some columns need manual selection below.';
    badge.className = 'text-xs text-amber-700 font-medium mt-0.5';
    grid.classList.remove('hidden');
    toggleBtn.textContent = 'Hide columns';
  }

  updateImportPreview();
}

function buildMappedTransactions() {
  const dIdx = Number(document.getElementById('mapDate').value);
  const descIdx = Number(document.getElementById('mapDesc').value);
  const debIdx = Number(document.getElementById('mapDebit').value);
  const credIdx = Number(document.getElementById('mapCredit').value);
  const amtIdx = Number(document.getElementById('mapAmount').value);
  const existing = getExistingFingerprints();

  const results = [];
  for (const row of pendingRawRows) {
    const rawDate = row[dIdx];
    const date = parseFlexibleDate(rawDate);
    const description = String(row[descIdx] || '').trim();
    if (!date || !description) continue;

    let amount = 0;
    let type = 'debit';
    if (debIdx >= 0 || credIdx >= 0) {
      const dVal = debIdx >= 0 ? parseAmount(row[debIdx]) : 0;
      const cVal = credIdx >= 0 ? parseAmount(row[credIdx]) : 0;
      if (dVal > 0) { amount = Math.abs(dVal); type = 'debit'; }
      else if (cVal > 0) { amount = Math.abs(cVal); type = 'credit'; }
    } else if (amtIdx >= 0) {
      const rawAmt = String(row[amtIdx] || '');
      const n = parseAmount(rawAmt);
      if (n === 0) continue;
      if (n < 0 || /\bdr\b/i.test(rawAmt)) { amount = Math.abs(n); type = 'debit'; }
      else { amount = Math.abs(n); type = 'credit'; }
    }
    if (amount <= 0) continue;

    const category = autoCategorize(description, type);
    const bank = document.getElementById('mapBankAccount') ? document.getElementById('mapBankAccount').value : '';
    const tx = {
      id: 'tx_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      date,
      description,
      amount,
      type,
      category,
      bank,
      isTransfer: false,
      source: document.getElementById('importSourceTag').value
    };
    const dup = existing.has(fingerprint(tx));
    results.push({ tx, dup });
  }
  return results;
}

function updateImportPreview() {
  const mapped = buildMappedTransactions();
  const newCount = mapped.filter(m => !m.dup).length;
  const dupCount = mapped.filter(m => m.dup).length;

  document.getElementById('previewTotalRows').textContent = mapped.length;
  document.getElementById('previewNewRows').textContent = newCount;
  document.getElementById('previewDupRows').textContent = dupCount;
  const datesSorted = mapped.map(m => m.tx.date).filter(Boolean).sort();
  const rangeText = datesSorted.length ? ` · ${formatDateShort(datesSorted[0])} → ${formatDateShort(datesSorted[datesSorted.length - 1])}` : '';
  document.getElementById('previewTotalRows').textContent = `${mapped.length}${rangeText}`;
  document.getElementById('btnConfirmImport').disabled = newCount === 0;

  const tbody = document.getElementById('previewTableBody');
  const previewLimit = mapped.length;
  tbody.innerHTML = mapped.slice(0, previewLimit).map(m => `
    <tr class="${m.dup ? 'bg-amber-50/40 text-slate-400' : ''}">
      <td class="px-3 py-2 whitespace-nowrap">
        ${m.dup ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800">Duplicate</span>' : '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">New</span>'}
      </td>
      <td class="px-3 py-2 whitespace-nowrap">${formatDateShort(m.tx.date)}</td>
      <td class="px-3 py-2 min-w-[220px] max-w-md whitespace-normal break-words leading-snug">${escapeHtml(m.tx.description)}</td>
      <td class="px-3 py-2 whitespace-nowrap">${escapeHtml(m.tx.category)}</td>
      <td class="px-3 py-2 text-right font-semibold whitespace-nowrap tabular-nums">${m.tx.type === 'credit' ? '+' : '-'}${formatINR(m.tx.amount)}</td>
    </tr>
  `).join('') + (mapped.length > previewLimit ? `<tr><td colspan="5" class="px-3 py-2.5 text-center text-[11px] font-medium text-slate-500 bg-slate-50">Showing first ${previewLimit} of ${mapped.length} rows — clicking <strong>Import New Entries</strong> imports all ${newCount} new rows.</td></tr>` : '');
}

let pdfWorkerBlobUrl = null;
async function ensurePdfWorker() {
  if (!window.pdfjsLib) return false;
  if (pdfWorkerBlobUrl) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerBlobUrl;
    return true;
  }
  const cdnWorker = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  try {
    const res = await fetch(cdnWorker);
    if (res.ok) {
      const code = await res.text();
      pdfWorkerBlobUrl = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerBlobUrl;
      return true;
    }
  } catch (e) {
    // Fall through to default URL
  }
  pdfjsLib.GlobalWorkerOptions.workerSrc = cdnWorker;
  return true;
}

