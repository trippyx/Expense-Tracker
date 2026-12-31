function b64ToBytes(b64) {
  const bin = atob(b64.trim());
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concatBytes(...arrs) {
  const total = arrs.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrs) { out.set(a, off); off += a.length; }
  return out;
}

function u32le(n) {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n >>> 0, true);
  return b;
}

function strToUtf16le(str) {
  const out = new Uint8Array(str.length * 2);
  const dv = new DataView(out.buffer);
  for (let i = 0; i < str.length; i++) dv.setUint16(i * 2, str.charCodeAt(i), true);
  return out;
}

function normalizeHashName(h) {
  const u = String(h || 'SHA1').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (u === 'SHA256') return 'SHA-256';
  if (u === 'SHA384') return 'SHA-384';
  if (u === 'SHA512') return 'SHA-512';
  return 'SHA-1';
}

async function webHash(alg, bytes) {
  return new Uint8Array(await crypto.subtle.digest(alg, bytes));
}

async function deriveAgileKey(hashVal, blockKey, hashAlg, keyBits) {
  const keyBytes = keyBits / 8;
  const d = await webHash(hashAlg, concatBytes(hashVal, new Uint8Array(blockKey)));
  if (d.length >= keyBytes) return d.slice(0, keyBytes);
  const padded = new Uint8Array(keyBytes).fill(0x36);
  padded.set(d, 0);
  return padded;
}

async function aesCbcDecryptNoPad(rawKey, iv, cipherBytes) {
  const key = await crypto.subtle.importKey('raw', rawKey, { name: 'AES-CBC' }, false, ['encrypt', 'decrypt']);
  const lastBlock = cipherBytes.slice(cipherBytes.length - 16);
  const padBlock = new Uint8Array(16).fill(16);
  const encPadFull = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv: lastBlock }, key, padBlock));
  const encPad = encPadFull.slice(0, 16);
  const withPad = concatBytes(cipherBytes, encPad);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, key, withPad));
  return plain.slice(0, cipherBytes.length);
}

async function decryptAgileXlsx(oleBytes, password) {
  if (!window.crypto || !crypto.subtle) {
    throw new Error('Browser Web Crypto API is unavailable.');
  }
  const cfb = XLSX.CFB.read(oleBytes, { type: 'array' });
  const encInfoEntry = XLSX.CFB.find(cfb, 'EncryptionInfo');
  const encPkgEntry = XLSX.CFB.find(cfb, 'EncryptedPackage');
  if (!encInfoEntry || !encPkgEntry) throw new Error('Missing encryption streams in Excel file.');

  const encInfo = new Uint8Array(encInfoEntry.content);
  const dvInfo = new DataView(encInfo.buffer, encInfo.byteOffset, encInfo.byteLength);
  const vMaj = dvInfo.getUint16(0, true);
  const vMin = dvInfo.getUint16(2, true);
  if (!(vMaj === 4 && vMin === 4)) {
    throw new Error(`Unsupported Excel encryption version ${vMaj}.${vMin}. Save as CSV in Excel and upload.`);
  }

  const xmlStr = new TextDecoder('utf-8').decode(encInfo.slice(8));
  const xml = new DOMParser().parseFromString(xmlStr, 'application/xml');
  const keyData = xml.getElementsByTagName('keyData')[0];
  const encKey = xml.getElementsByTagNameNS('*', 'encryptedKey')[0] || xml.getElementsByTagName('p:encryptedKey')[0];
  if (!keyData || !encKey) throw new Error('Unsupported Excel password metadata.');

  const kdSalt = b64ToBytes(keyData.getAttribute('saltValue'));
  const kdHashAlg = normalizeHashName(keyData.getAttribute('hashAlgorithm'));
  const kdKeyBits = parseInt(keyData.getAttribute('keyBits'), 10);
  const kdBlockSize = parseInt(keyData.getAttribute('blockSize'), 10);

  const keSalt = b64ToBytes(encKey.getAttribute('saltValue'));
  const keHashAlg = normalizeHashName(encKey.getAttribute('hashAlgorithm'));
  const keKeyBits = parseInt(encKey.getAttribute('keyBits'), 10);
  const keHashSize = parseInt(encKey.getAttribute('hashSize'), 10);
  const spinCount = parseInt(encKey.getAttribute('spinCount'), 10);
  const encVerIn = b64ToBytes(encKey.getAttribute('encryptedVerifierHashInput'));
  const encVerVal = b64ToBytes(encKey.getAttribute('encryptedVerifierHashValue'));
  const encKeyVal = b64ToBytes(encKey.getAttribute('encryptedKeyValue'));

  // 1. Spin password hash (MS-OFFCRYPTO 2.3.4.11)
  let h = await webHash(keHashAlg, concatBytes(keSalt, strToUtf16le(password)));
  for (let i = 0; i < spinCount; i++) {
    h = await webHash(keHashAlg, concatBytes(u32le(i), h));
  }

  // 2. Verify password
  const kVerIn = await deriveAgileKey(h, [0xfe, 0xa7, 0xd2, 0x76, 0x3b, 0x4b, 0x9e, 0x79], keHashAlg, keKeyBits);
  const kVerVal = await deriveAgileKey(h, [0xd7, 0xaa, 0x0f, 0x6d, 0x30, 0x61, 0x34, 0x4e], keHashAlg, keKeyBits);
  const kVal = await deriveAgileKey(h, [0x14, 0x6e, 0x0b, 0xe7, 0xab, 0xac, 0xd0, 0xd6], keHashAlg, keKeyBits);

  const verInPlain = await aesCbcDecryptNoPad(kVerIn, keSalt, encVerIn);
  const verValPlain = await aesCbcDecryptNoPad(kVerVal, keSalt, encVerVal);
  const verCheck = await webHash(keHashAlg, verInPlain);
  let ok = true;
  for (let i = 0; i < keHashSize; i++) {
    if (verCheck[i] !== verValPlain[i]) { ok = false; break; }
  }
  if (!ok) {
    const err = new Error('Incorrect password');
    err.name = 'PasswordException';
    throw err;
  }

  // 3. Unwrap package secret key
  const secretKey = (await aesCbcDecryptNoPad(kVal, keSalt, encKeyVal)).slice(0, kdKeyBits / 8);

  // 4. Decrypt EncryptedPackage in 4096-byte segments
  const pkg = new Uint8Array(encPkgEntry.content);
  const dvPkg = new DataView(pkg.buffer, pkg.byteOffset, pkg.byteLength);
  const totalSize = dvPkg.getUint32(0, true) + dvPkg.getUint32(4, true) * 0x100000000;
  const encData = pkg.slice(8);
  const segSize = 4096;
  const out = new Uint8Array(encData.length);
  let segIdx = 0;
  for (let off = 0; off < encData.length; off += segSize) {
    const chunk = encData.slice(off, Math.min(off + segSize, encData.length));
    const segIv = (await webHash(kdHashAlg, concatBytes(kdSalt, u32le(segIdx)))).slice(0, kdBlockSize);
    const decChunk = await aesCbcDecryptNoPad(secretKey, segIv, chunk);
    out.set(decChunk, off);
    segIdx++;
  }
  return out.slice(0, totalSize);
}

function loadWorkbookIntoMapper(wb, fileName) {
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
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
  handleParsedTable(headers, rows, fileName);
}

async function unlockAndParseXlsx(oleBytes, fileName, password) {
  const btn = document.getElementById('btnUnlockPdf');
  const errEl = document.getElementById('pdfPasswordError');
  btn.disabled = true;
  btn.textContent = 'Unlocking...';
  try {
    const decBytes = await decryptAgileXlsx(oleBytes, password);
    const wb = XLSX.read(decBytes, { type: 'array' });
    document.getElementById('pdfPasswordModal').classList.add('hidden');
    errEl.classList.add('hidden');
    document.getElementById('pdfPasswordInput').value = '';
    pendingPdfBytes = null;
    loadWorkbookIntoMapper(wb, fileName);
    showToast('Excel statement unlocked & loaded!');
  } catch (err) {
    if (err && err.name === 'PasswordException') {
      errEl.textContent = 'Incorrect password. Please try again.';
      errEl.classList.remove('hidden');
    } else {
      errEl.textContent = err && err.message ? err.message : 'Could not decrypt Excel file.';
      errEl.classList.remove('hidden');
    }
  } finally {
    btn.disabled = false;
    btn.textContent = 'Unlock & Parse';
  }
}

