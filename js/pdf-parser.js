async function parsePdfStatement(arrayBuffer, fileName, password = '') {
  if (!window.pdfjsLib) {
    showToast('PDF library failed to load. Please refresh or use CSV/Excel.', 'error');
    return;
  }
  await ensurePdfWorker();
  try {
    const docOpts = { data: new Uint8Array(arrayBuffer).slice(0), isEvalSupported: false };
    if (password) docOpts.password = password;
    const loadingTask = pdfjsLib.getDocument(docOpts);
    const pdf = await loadingTask.promise;
    document.getElementById('pdfPasswordModal').classList.add('hidden');
    document.getElementById('pdfPasswordError').classList.add('hidden');
    document.getElementById('pdfPasswordInput').value = '';
    pendingPdfBytes = null;

    // Collect positioned text lines across all pages using forgiving 6px Y-clustering
    const allPositionedLines = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      const rawItems = content.items
        .filter(item => item.str && item.str.trim())
        .map(item => ({ x: item.transform[4], y: item.transform[5], w: item.width || 0, text: item.str.trim() }))
        .sort((a, b) => b.y - a.y || a.x - b.x);

      const clusters = [];
      for (const it of rawItems) {
        const last = clusters[clusters.length - 1];
        if (last && Math.abs(last.y - it.y) <= 5.5) {
          last.items.push(it);
        } else {
          clusters.push({ y: it.y, items: [it] });
        }
      }
      for (const c of clusters) {
        c.items.sort((a, b) => a.x - b.x);
        allPositionedLines.push(c.items);
      }
    }

    // 1. Detect column header X-coordinates (Debit/Withdrawal, Credit/Deposit, Balance, Amount)
    let colBounds = { debitX: null, creditX: null, balanceX: null, amountX: null };
    for (const items of allPositionedLines) {
      const full = items.map(i => i.text).join(' ').toLowerCase();
      const looksLikeHeader = /(withdrawal|debit|deposit|credit|balance)/.test(full) && /(date|particular|narration|description|amount)/.test(full);
      if (!looksLikeHeader) continue;
      for (const it of items) {
        const t = it.text.toLowerCase();
        const cx = it.x + (it.w / 2);
        if (/withdrawal|debit|\bdr\b/.test(t) && colBounds.debitX === null) colBounds.debitX = cx;
        else if (/deposit|credit|\bcr\b/.test(t) && colBounds.creditX === null) colBounds.creditX = cx;
        else if (/balance/.test(t) && colBounds.balanceX === null) colBounds.balanceX = cx;
        else if (/amount/.test(t) && colBounds.amountX === null) colBounds.amountX = cx;
      }
      if (colBounds.debitX !== null || colBounds.creditX !== null || colBounds.balanceX !== null) break;
    }

    const dateLineRe = /^(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}[\s\-][A-Za-z]{3,9}[\s\-]\d{2,4}|\d{4}-\d{2}-\d{2})\b/;
    const singleAmtRe = /^(?:₹|rs\.?|inr)?\s*([0-9][0-9,]*\.\d{2})(?:\s*(cr|dr)\.?)?$/i;
    const skipBoilerplateRe = /^(page\s+\d+|account\s+statement|statement\s+of\s+account|statement\s+summary|opening\s+balance|closing\s+balance|brought\s+forward|carried\s+forward|total\s+(?:debits?|credits?|withdrawals?|deposits?)|generated\s+on|this\s+is\s+a\s+computer)/i;
    const hasHeaderCols = (colBounds.debitX !== null || colBounds.creditX !== null) && colBounds.balanceX !== null;

    // 2. Group multi-line wrapped rows into transaction blocks
    const blocks = [];
    let activeBlock = null;

    for (const items of allPositionedLines) {
      const lineText = items.map(i => i.text).join(' ').replace(/\s+/g, ' ').trim();
      if (!lineText) continue;

      // Skip repeated table headers & page footers
      const lower = lineText.toLowerCase();
      const isRepeatedHeader = /(withdrawal|debit|deposit|credit)/.test(lower) && /(date|particular|narration|description)/.test(lower) && !dateLineRe.test(lineText);
      if (isRepeatedHeader || skipBoilerplateRe.test(lineText)) {
        if (activeBlock && activeBlock.amtTokens.length > 0) { blocks.push(activeBlock); activeBlock = null; }
        continue;
      }

      const dm = lineText.match(dateLineRe);
      if (dm) {
        const parsedDate = parseFlexibleDate(dm[1]);
        if (parsedDate) {
          if (activeBlock) blocks.push(activeBlock);
          activeBlock = { date: parsedDate, dateRaw: dm[1], descParts: [], amtTokens: [], rawLines: [lineText] };
          for (const it of items) {
            const ct = it.text.replace(/\s+/g, ' ').trim();
            if (ct === dm[1] || (dateLineRe.test(ct) && activeBlock.descParts.length === 0)) continue;
            const am = ct.match(singleAmtRe);
            if (am) activeBlock.amtTokens.push({ x: it.x + (it.w / 2), val: parseAmount(am[1]), flag: (am[2] || '').toLowerCase(), raw: ct });
            else activeBlock.descParts.push(ct);
          }
          continue;
        }
      }

      // Continuation line (wrapped description or amounts on next Y-line)
      if (activeBlock && activeBlock.rawLines.length < 6) {
        activeBlock.rawLines.push(lineText);
        for (const it of items) {
          const ct = it.text.replace(/\s+/g, ' ').trim();
          const am = ct.match(singleAmtRe);
          if (am && activeBlock.amtTokens.length < 4) {
            activeBlock.amtTokens.push({ x: it.x + (it.w / 2), val: parseAmount(am[1]), flag: (am[2] || '').toLowerCase(), raw: ct });
          } else if (activeBlock.amtTokens.length === 0 || activeBlock.descParts.length < 18) {
            activeBlock.descParts.push(ct);
          }
        }
      }
    }
    if (activeBlock) blocks.push(activeBlock);

    // 3. Extract Debit/Credit amounts from each grouped transaction block
    const extractedRows = [];
    for (const blk of blocks) {
      if (blk.amtTokens.length === 0) continue;
      const fullBlockText = blk.rawLines.join(' ');
      let debit = '';
      let credit = '';

      if (hasHeaderCols) {
        const candidates = [];
        if (colBounds.debitX !== null) candidates.push({ key: 'debit', x: colBounds.debitX });
        if (colBounds.creditX !== null) candidates.push({ key: 'credit', x: colBounds.creditX });
        if (colBounds.balanceX !== null) candidates.push({ key: 'balance', x: colBounds.balanceX });

        for (const tok of blk.amtTokens) {
          let best = candidates[0];
          let bestDist = Math.abs(tok.x - best.x);
          for (let k = 1; k < candidates.length; k++) {
            const d = Math.abs(tok.x - candidates[k].x);
            if (d < bestDist) { bestDist = d; best = candidates[k]; }
          }
          if (best.key === 'debit' && tok.val > 0 && !debit) debit = tok.val;
          else if (best.key === 'credit' && tok.val > 0 && !credit) credit = tok.val;
        }
      } else {
        const nonZero = blk.amtTokens.filter(t => t.val > 0);
        if (nonZero.length === 0) continue;
        const lastTok = blk.amtTokens[blk.amtTokens.length - 1];
        const isCreditLine = /\b(cr|credit|credited|deposit|refund|salary|neft cr|imps cr)\b/i.test(fullBlockText);

        if ((blk.amtTokens.length >= 2 && !lastTok.flag && colBounds.balanceX !== null) || (blk.amtTokens.length >= 3 && !lastTok.flag)) {
          const txPool = blk.amtTokens.slice(0, -1).filter(t => t.val > 0);
          const chosen = txPool.length ? txPool[txPool.length - 1] : nonZero[0];
          if (chosen.flag === 'cr' || (!chosen.flag && isCreditLine)) credit = chosen.val;
          else debit = chosen.val;
        } else {
          const chosen = nonZero[nonZero.length - 1];
          if (chosen.flag === 'cr' || (!chosen.flag && isCreditLine)) credit = chosen.val;
          else debit = chosen.val;
        }
      }

      if (!debit && !credit) continue;
      let desc = blk.descParts.join(' ').replace(/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}\s+/, '').replace(/\s+/g, ' ').trim();
      if (!desc || desc.length < 2) desc = 'Bank Transaction';
      extractedRows.push([blk.date, desc, debit, credit]);
    }

    if (extractedRows.length === 0) {
      showToast(`No text transaction rows found in ${fileName}.`, 'warn');
      if (uploadBatchTotal > 1) processNextInQueue();
      return;
    }
    if (password) lastBatchPassword = password;
    if (uploadBatchTotal > 1) {
      uploadBatchRows.push(...extractedRows);
      uploadBatchNames.push(fileName);
      showToast(`Parsed ${extractedRows.length} rows from ${fileName} (${uploadBatchNames.length}/${uploadBatchTotal})`);
      processNextInQueue();
    } else {
      handleParsedTable(['Date', 'Description', 'Debit', 'Credit'], extractedRows, `${fileName} (${pdf.numPages} pg)`);
      showToast(`Unlocked & parsed ${extractedRows.length} rows from PDF`);
    }
  } catch (err) {
    if (err && (err.name === 'PasswordException' || /password/i.test(err.message || ''))) {
      if (!password && lastBatchPassword && uploadBatchTotal > 1) {
        return parsePdfStatement(arrayBuffer, fileName, lastBatchPassword);
      }
      pendingPdfBytes = arrayBuffer;
      pendingPdfName = fileName;
      pendingFileKind = 'pdf';
      document.getElementById('unlockModalTitle').textContent = 'Unlock PDF Statement';
      document.getElementById('pdfModalSubtitle').textContent = `"${fileName}" is password-protected. Enter the password to unlock and parse it locally in your browser.`;
      const errEl = document.getElementById('pdfPasswordError');
      if (err.code === 2 || password) errEl.classList.remove('hidden');
      else errEl.classList.add('hidden');
      document.getElementById('pdfPasswordModal').classList.remove('hidden');
      lucide.createIcons();
      setTimeout(() => document.getElementById('pdfPasswordInput').focus(), 50);
    } else {
      const detail = err && err.message ? err.message : 'Unsupported PDF encoding';
      console.error('PDF parse error:', err);
      showToast(`PDF error (${fileName}): ${detail}.`, 'error');
      if (uploadBatchTotal > 1) processNextInQueue();
    }
  }
}

// ============== OOXML AGILE EXCEL DECRYPTION (Web Crypto) ==============
