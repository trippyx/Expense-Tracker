RupeeFlow — GitHub Pages + Google Sheets Cloud Sync
===================================================

1. Host free on GitHub Pages:
   - Upload `index.html` to the root of your public GitHub repo (e.g. `rupeeflow`).
   - Settings -> Pages -> Branch: `main`, Folder: `/ (root)` -> Save.
   - Never upload your bank CSV/PDF/Excel statements to the repo!

2. Permanent Google Drive Storage + Gmail Auto-Fetch:
   - Create a blank Google Sheet -> Extensions -> Apps Script.
   - Open RupeeFlow -> Gmail Auto-Fetch tab -> Copy Script -> paste into Apps Script.
   - Run `fetchBankAlertsToSheet` once, add a 1-hour trigger, and Deploy as Web app (Execute as: Me, Who has access: Anyone).
   - Paste the `/exec` URL into RupeeFlow -> Gmail Auto-Fetch -> Google Sheets Cloud Database.

3. Live Account Balance:
   - On the Dashboard, enter your Custom / Opening Balance (and optional As of Date) to see your live current balance automatically adjusted by every credit and debit.
