// ============== CONSTANTS & DEFAULT DATA ==============
const STORAGE_KEY = 'rupeeflow_state_v1';
const CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport & Fuel',
  'Bills & Utilities',
  'Shopping',
  'Rent & Housing',
  'Health & Medical',
  'Entertainment',
  'Loan',
  'Investment',
  'Opening Balance',
  'Income / Salary',
  'Refund / Cashback',
  'Transfer / CC Bill',
  'Other'
];

const CAT_COLORS = {
  'Food & Dining': '#f97316',
  'Groceries': '#10b981',
  'Transport & Fuel': '#3b82f6',
  'Bills & Utilities': '#6366f1',
  'Shopping': '#ec4899',
  'Rent & Housing': '#8b5cf6',
  'Health & Medical': '#14b8a6',
  'Entertainment': '#f59e0b',
  'Loan': '#ef4444',
  'Investment': '#059669',
  'Opening Balance': '#0ea5e9',
  'Income / Salary': '#22c55e',
  'Refund / Cashback': '#84cc16',
  'Transfer / CC Bill': '#94a3b8',
  'Other': '#64748b'
};

const DEFAULT_RULES = [
  { id: 'r1', keyword: 'SWIGGY', category: 'Food & Dining' },
  { id: 'r2', keyword: 'ZOMATO', category: 'Food & Dining' },
  { id: 'r3', keyword: 'STARBUCKS', category: 'Food & Dining' },
  { id: 'r4', keyword: 'BLINKIT', category: 'Groceries' },
  { id: 'r5', keyword: 'ZEPTO', category: 'Groceries' },
  { id: 'r6', keyword: 'BIGBASKET', category: 'Groceries' },
  { id: 'r7', keyword: 'DMART', category: 'Groceries' },
  { id: 'r8', keyword: 'UBER', category: 'Transport & Fuel' },
  { id: 'r9', keyword: 'OLA', category: 'Transport & Fuel' },
  { id: 'r10', keyword: 'HPCL', category: 'Transport & Fuel' },
  { id: 'r11', keyword: 'BPCL', category: 'Transport & Fuel' },
  { id: 'r12', keyword: 'AIRTEL', category: 'Bills & Utilities' },
  { id: 'r13', keyword: 'JIO', category: 'Bills & Utilities' },
  { id: 'r14', keyword: 'ELECTRICITY', category: 'Bills & Utilities' },
  { id: 'r15', keyword: 'AMAZON', category: 'Shopping' },
  { id: 'r16', keyword: 'FLIPKART', category: 'Shopping' },
  { id: 'r17', keyword: 'MYNTRA', category: 'Shopping' },
  { id: 'r18', keyword: 'NETFLIX', category: 'Entertainment' },
  { id: 'r19', keyword: 'SPOTIFY', category: 'Entertainment' },
  { id: 'r20', keyword: 'APOLLO', category: 'Health & Medical' },
  { id: 'r21', keyword: 'SALARY', category: 'Income / Salary' },
  { id: 'r22', keyword: 'REFUND', category: 'Refund / Cashback' },
  { id: 'r23', keyword: 'CRED', category: 'Transfer / CC Bill' },
  { id: 'r24', keyword: 'SELF TRANSFER', category: 'Transfer / CC Bill' },
  { id: 'r25', keyword: 'SLICE REPAYMENT', category: 'Transfer / CC Bill' },
  { id: 'r26', keyword: 'SLICE BILL', category: 'Transfer / CC Bill' }
];

const SAMPLE_TRANSACTIONS = [];

const SAMPLE_EMAILS = {
  hdfc: 'Dear Customer, Rs. 1,249.00 has been spent on your HDFC Bank Credit Card ending 4821 at AMAZON INDIA on 2026-12-30. Available limit: Rs. 1,42,300.00.',
  upi: 'Your ICICI Bank Acct XX901 is debited with INR 385.00 on 30-12-2026; Info: UPI/SWIGGY/order44123. Call 18001080 if not done by you.',
  sbi: 'Dear Customer, Your SBI A/C XXXXX1234 has been credited with Rs 15,000.00 on 29-Dec-2026 by IMPS/FREELANCE PAYMENT.',
  slice: 'Rs. 1,450.00 spent on your slice account/card at ZOMATO on 28-12-2026 via UPI.'
};

// ============== STATE MANAGEMENT ==============
let state = loadState();
let cashflowChartInst = null;
let categoryChartInst = null;
let pendingRawRows = [];
let pendingHeaders = [];
let lastParsedEmail = null;
let pendingPdfBytes = null;
let pendingPdfName = '';
let pendingFileKind = 'pdf';
let uploadQueue = [];
let uploadBatchRows = [];
let uploadBatchNames = [];
let uploadBatchTotal = 0;
let lastBatchPassword = '';

