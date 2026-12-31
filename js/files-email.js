function enqueueFiles(fileList) {
  const files = Array.from(fileList || []);
  if (files.length === 0) return;
  uploadQueue = files;
  uploadBatchRows = [];
  uploadBatchNames = [];
  uploadBatchTotal = files.length;
  lastBatchPassword = '';
  if (files.length === 1) {
    processFile(files[0]);
  } else {
    showToast(`Processing ${files.length} statements...`);
    processNextInQueue();
  }
}

function processNextInQueue() {
  if (uploadQueue.length === 0) {
    if (uploadBatchTotal > 1 && uploadBatchRows.length > 0) {
      const label = `${uploadBatchNames.length} PDF statements`;
      handleParsedTable(['Date', 'Description', 'Debit', 'Credit'], uploadBatchRows, label);
      showToast(`Combined ${uploadBatchRows.length} rows from ${uploadBatchNames.length} files`);
    }
    uploadBatchTotal = 0;
    uploadBatchRows = [];
    uploadBatchNames = [];
    lastBatchPassword = '';
    return;
  }
  const nextFile = uploadQueue.shift();
  processFile(nextFile);
}

function processFile(file) {
  if (!file) return;
  if (file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf') {
    const reader = new FileReader();
    reader.onload = (e) => {
      parsePdfStatement(new Uint8Array(e.target.result), file.name, '');
    };
    reader.readAsArrayBuffer(file);
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      // Detect password-protected (encrypted) Office/Excel OLE2 container
      const isOle2 = data.length > 8 && data[0] === 0xD0 && data[1] === 0xCF && data[2] === 0x11 && data[3] === 0xE0;
      if (isOle2) {
        let ascii = '';
        let utf16 = '';
        for (let i = 0; i < Math.min(data.length, 65536); i++) {
          const b = data[i];
          if (b >= 32 && b <= 126) ascii += String.fromCharCode(b);
          else if (b === 0) continue;
          if (i % 2 === 0 && b >= 32 && b <= 126) utf16 += String.fromCharCode(b);
        }
        if (/EncryptedPackage/i.test(ascii) || /EncryptedPackage/i.test(utf16) || /EncryptionInfo/i.test(ascii) || /EncryptionInfo/i.test(utf16)) {
          pendingPdfBytes = data;
          pendingPdfName = file.name;
          pendingFileKind = 'xlsx';
          document.getElementById('unlockModalTitle').textContent = 'Unlock Excel Statement';
          document.getElementById('pdfModalSubtitle').textContent = `"${file.name}" is password-protected. Enter the password to decrypt and import it locally in your browser.`;
          document.getElementById('pdfPasswordError').classList.add('hidden');
          document.getElementById('pdfPasswordInput').value = '';
          document.getElementById('pdfPasswordModal').classList.remove('hidden');
          lucide.createIcons();
          setTimeout(() => document.getElementById('pdfPasswordInput').focus(), 50);
          return;
        }
      }
      const wb = XLSX.read(data, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
      // Smart header row detection (scores rows containing Date + Description + Debit/Credit keywords)
      let hIdx = 0;
      let bestScore = -1;
      for (let i = 0; i < Math.min(matrix.length, 30); i++) {
        const rowStr = matrix[i].map(c => String(c || '').replace(/\s+/g, ' ').trim()).join(' ').toLowerCase();
        let score = 0;
        if (/date/.test(rowStr)) score += 2;
        if (/narration|description|particular|remark|merchant|details/.test(rowStr)) score += 2;
        if (/withdraw|debit|\bdr\b|paid.?out|amount/.test(rowStr)) score += 2;
        if (/deposit|credit|\bcr\b|paid.?in|balance/.test(rowStr)) score += 2;
        const nonEmpty = matrix[i].filter(c => String(c || '').trim() !== '').length;
        if (nonEmpty >= 3 && score > bestScore) { bestScore = score; hIdx = i; }
      }
      const headers = matrix[hIdx] || [];
      const rows = matrix.slice(hIdx + 1).filter(r => r.some(c => String(c || '').trim() !== ''));
      handleParsedTable(headers, rows, file.name);
    } catch (err) {
      showToast('Error reading file. Try a standard CSV or XLSX bank statement.', 'error');
    }
  };
  reader.readAsArrayBuffer(file);
}

function parseCsvText(text) {
  const wb = XLSX.read(text, { type: 'string' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  if (matrix.length < 2) return null;
  return { headers: matrix[0], rows: matrix.slice(1).filter(r => r.some(c => String(c || '').trim() !== '')) };
}

// ============== GMAIL ALERT PARSER ==============
function parseIndianBankEmail(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;

  // Amount extraction (Rs., INR, ₹)
  const amtMatch = raw.match(/(?:rs\.?|inr|₹)\s*([0-9][0-9,]*\.?\d{0,2})/i);
  const amount = amtMatch ? parseFloat(amtMatch[1].replace(/,/g, '')) : 0;

  // Type extraction
  const isCredit = /\b(credited|received|deposited|refunded)\b/i.test(raw);
  const type = isCredit ? 'credit' : 'debit';

  // Date extraction
  let date = '';
  const dMatch = raw.match(/(\d{4}-\d{2}-\d{2})|(\d{1,2}[\/\-](?:\d{1,2}|[A-Za-z]{3})[\/\-]\d{2,4})/);
  if (dMatch) date = parseFlexibleDate(dMatch[0]);
  if (!date) date = new Date().toISOString().slice(0, 10);

  // Merchant extraction
  let merchant = '';
  const mAt = raw.match(/(?:\bat\b|\bto\b|\binfo:\s*|\bby\s+)([A-Za-z0-9\/\.\-_\s]{3,40}?)(?=\s+\bon\b|\s+\bvia\b|\s+\bavailable\b|\s*\.|\s*;|$)/i);
  if (mAt) merchant = mAt[1].trim();
  if (!merchant) merchant = raw.slice(0, 42).trim();

  const category = autoCategorize(merchant, type);
  return { amount, type, date, description: merchant, category, isTransfer: false, source: 'gmail' };
}

