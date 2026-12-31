================================================================================
RupeeFlow — Personal Expense, Wealth & Cashflow Tracker (PWA + Supabase Sync)
================================================================================

RupeeFlow is a single-page, privacy-first personal finance web application and
installable Progressive Web App (PWA) designed for Indian bank statements,
daily expense tracking, budgeting, wealth management, loan payoff planning,
recurring bills/SIPs/EMIs, savings goals, and split-expense (IOU) tracking.

Everything runs 100% locally in your browser (using `localStorage`), with
optional multi-device cloud synchronization powered by your own Supabase
project. Bank statements (CSV, Excel, and password-protected PDFs) are parsed
completely client-side—your raw files are never uploaded to any third-party
server.


--------------------------------------------------------------------------------
1. PROJECT FILES
--------------------------------------------------------------------------------
- `index.html`            Complete application (UI, Tailwind CSS, Chart.js,
                          XLSX, PDF.js, Lucide icons, Supabase client, and logic)
- `manifest.webmanifest`  PWA manifest for standalone home-screen installation
- `sw.js`                 Network-first service worker with offline fallback
- `icon-192.png`          192x192 app icon (Android, desktop, and iOS touch)
- `icon-512.png`          512x512 high-resolution app & splash icon
- `README.txt`            Project documentation and setup guide


--------------------------------------------------------------------------------
2. FEATURES IN DETAIL
--------------------------------------------------------------------------------

A. Dashboard (Home Overview)
----------------------------
- Live Current Account Balance:
  * Calculates `Total Inflows - Total Outflows` across all non-transfer entries.
  * Supports setting an Opening / Current Balance and an optional "As of Date"
    to anchor your balance from a specific date.
  * Collapses into a compact "Edit" button once a non-zero balance is set.
- Due This Month Strip:
  * Automatically appears at the top when recurring bills, SIPs, or EMIs are
    pending for the current month.
  * Shows an amber dot when the due day has arrived (or emerald when upcoming)
    and lets you log any item in 1 tap (with a confirmation modal).
- 2x2 KPI Cards & Period Filter:
  * Filter the entire Dashboard by "All Months" or any specific month.
  * Displays Total Expenses, Total Income, Net Cashflow (with Savings Rate %),
    and Entry counts (statement vs. manual + duplicates skipped).
  * 1-tap "Copy Summary" exports a formatted text snapshot (Income, Expenses,
    Net Cashflow, Balance, Net Worth, and Top 3 Categories) to your clipboard.
- Net Worth & Monthly Budget Row:
  * Net Worth = `Cash Balance + Total Investments - Total Loans`, with a
    visual Assets vs. Debt ratio bar and quick-jump buttons to Wealth.
  * Monthly Spending Budget bar with editable target cap (₹) and color-coded
    status (emerald < 80%, amber 80-99%, rose >= 100%).
  * Per-Category Monthly Caps: Set optional limits per expense category via
    the "Caps" modal and track individual category progress bars.
- Smart Insights, Top Merchants & Charts:
  * Month-over-Month spending comparison (% change vs. prior month).
  * Daily average spend and projected month-end pace.
  * Top spending category & % share, plus Top 5 Merchants / Payees by spend.
  * Interactive "Income vs. Expenses by Month" bar chart and "Spending by
    Category" doughnut chart (collapsible on mobile for a clean home view).
- Savings Goals & Recent Transactions:
  * Shows live progress bars for active Savings Goals and the 6 most recent
    transactions (rendered as mobile-friendly cards on phones).

B. Transactions Ledger
----------------------
- Responsive Views:
  * Desktop: Full sortable ledger table with inline Category dropdowns and
    Transfer (exclude from totals) checkboxes.
  * Mobile: Zero-horizontal-scroll stacked cards with clear typography and
    large tap targets.
- Add, Duplicate, Edit & Delete (with Undo):
  * Add manual transactions with Date, Type (Expense/Debit or Income/Credit),
    Amount, Description, Category, Self-transfer flag, and optional Note / #Tag.
  * Unified "Link to Loan / Investment / Goal" selector:
    - Linking a Loan auto-selects Debit + Loan category and reduces balance.
    - Linking an Investment lets you choose "- Debit / Withdraw" (auto-selects
      Credit) or "+ Add / Invest" (auto-selects Debit) with a live preview.
    - Linking a Savings Goal updates the goal's saved amount automatically.
  * Deleting any linked transaction automatically reverses the Loan, Investment,
    Goal, or Recurring "Logged" status—and clicking "Undo" in the toast
    restores everything cleanly.
  * Duplicate (`Dup`) opens the modal pre-filled with today's date; `Edit`
    updates any field and syncs changes to Supabase.
- Search, Filters, #Tags & Bulk Actions:
  * Search by merchant, description, category, or `#tag`.
  * Clickable `#Tag` filter chips generated automatically from transaction notes.
  * Filter by Category, Source (Bank Statement / Manual), Type, and custom
    Date Range (`From` -> `To`).
  * Multi-select checkboxes open the Bulk Actions bar: Apply Category, Toggle
    Transfer, or Bulk Delete (all synced to Supabase).
- Export & Backup:
  * Export CSV (includes Date, Description, Category, Type, Amount, Transfer,
    Source, and Note).
  * Backup JSON / Restore JSON exports and imports your full state
    (transactions, rules, wealth items, recurring items, goals, IOUs, budgets,
    and opening balance).

C. Bank Statement Upload (100% Client-Side)
--------------------------------------------
- Drag-and-drop or browse one or multiple statements at once:
  * CSV (`.csv`, `.txt`)
  * Excel (`.xlsx`, `.xls`) — including password-protected Excel files
  * PDF (`.pdf`) — including password-protected statements (HDFC, ICICI, SBI,
    Slice, etc.) with an interactive password unlock modal and bank hints.
- Smart Column Mapper:
  * Auto-detects Date, Description, Debit, Credit, and Amount columns, with
    manual override dropdowns when needed.
- Duplicate Protection:
  * Fingerprints every transaction (`date + amount + type + description`) so
    re-uploading overlapping statements automatically skips duplicates.

D. Wealth, Recurring, Goals, IOUs & Calculators
-----------------------------------------------
- Investments:
  * Track Mutual Funds, Stocks, FD/RD, PPF/EPF, LIC, Gold, and Other assets
    with inline editable values.
  * Built-in "SIP Calc" (SIP & Compounding Calculator) pre-filled with your
    current investment total to project future value over 1-50 years.
- Loans & Debt:
  * Track Home, Car, Personal, Education, Credit Card EMI, and Slice/Card dues
    with inline editable Balance, EMI/mo, optional Interest Rate (% p.a.), and
    monthly Deduction Day (1-31).
  * Automatically calculates Completion Month & EMIs Left (using exact
    monthly compounding when Rate % is provided).
  * Built-in "Prepay Calc" (Loan Prepayment Simulator) to calculate months
    saved and interest saved from lump-sum or extra monthly payments.
- Recurring Bills, SIPs & EMIs:
  * Store monthly recurring expenses or income with due day, category, and
    optional Loan/Investment link; click any name to rename inline.
  * Loans with both `EMI > 0` and `Due Day > 0` automatically create and
    sync a linked recurring EMI entry.
- Savings Goals:
  * Track target amount, saved amount, optional target date, progress bar,
    inline edits, and 1-tap `+ ₹1,000` top-ups.
- Split Expenses & IOUs:
  * Track money owed to you ("Owes me") or owed by you ("I owe"), with 1-tap
    "Settle" that marks the IOU settled and logs the settlement transaction.

E. Auto-Rules & UPI Handles
---------------------------
- Define keyword -> category rules (e.g., `SWIGGY -> Food & Dining`) that run
  automatically on statement imports and can be re-applied to all entries.
- Save your personal UPI handles or last 4 account digits so self-transfers
  are automatically tagged as `Transfer / CC Bill`.

F. Mobile App (PWA), Liquid Glass Nav & Dark Mode
-------------------------------------------------
- Installable on iPhone/iPad, Android, and Desktop via the "Add App" button.
- Mobile UI features a Liquid Glass floating bottom tab bar (Overview, History,
  Wealth, Upload, More), a "More" action sheet, 16px inputs (no iOS auto-zoom),
  safe-area padding, and dynamic iOS status-bar theming for Light & Dark modes.
- Press `Escape` on desktop to close any open modal.


--------------------------------------------------------------------------------
3. HOSTING FREE ON GITHUB PAGES
--------------------------------------------------------------------------------
1. Create a GitHub repository (e.g., `Expense-Tracker`) and push these 5 files
   to the root of the `main` branch:
   - `index.html`
   - `manifest.webmanifest`
   - `sw.js`
   - `icon-192.png`
   - `icon-512.png`
2. Open your repo on GitHub -> Settings -> Pages:
   - Source: Deploy from a branch
   - Branch: `main`, Folder: `/ (root)` -> Save.
3. Wait ~1 minute and open your `https://<username>.github.io/<repo>/` URL.
4. Security tip: Never commit personal bank statements (`.csv`, `.pdf`, `.xlsx`)
   to your repository.


--------------------------------------------------------------------------------
4. INSTALLING AS A MOBILE OR DESKTOP APP (PWA)
--------------------------------------------------------------------------------
- iPhone / iPad (Safari):
  1. Open your GitHub Pages URL in Safari.
  2. Tap "Add App" in the header (or tap Safari's Share button).
  3. Tap "Add to Home Screen" -> "Add".
- Android (Chrome / Edge / Samsung Internet):
  1. Open the URL and tap "Add App" in the header (or browser menu ->
     "Install app").
- Desktop (Chrome / Edge / Mac Safari):
  1. Click "Add App" in the header, or use Safari's File -> Add to Dock.


--------------------------------------------------------------------------------
5. SUPABASE CLOUD SYNC SETUP (MULTI-DEVICE)
--------------------------------------------------------------------------------
1. Create a free project at https://supabase.com.
2. In RupeeFlow, go to the "Supabase Sync" tab and click "Copy SQL".
3. Open your Supabase Dashboard -> SQL Editor -> paste and click Run (creates
   `public.transactions` and `public.wealth_items` with Row-Level Security so
   only your signed-in account can read/write your rows).
4. Copy your Project URL and Anon Key from Supabase (Settings -> API) and paste
   them into RupeeFlow -> Supabase Sync.
5. Sign up / Sign in with your email & password.
6. What syncs automatically:
   - Every transaction (including notes/#tags and wealth/recurring links)
   - Investments & Loans (including Rate % and Due Day)
   - Recurring Bills/SIPs/EMIs ("Due This Month" & logged status)
   - Savings Goals & Split Expenses / IOUs
   - Monthly Budget, Per-Category Caps, Auto-Rules, and Opening Balance
7. On your primary device, click "Push All" once after initial setup; on any
   other device, sign in with the same credentials and tap "Pull".
================================================================================
