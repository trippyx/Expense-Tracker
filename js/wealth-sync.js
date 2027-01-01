function upsertWealthSupabase(item) {
  if (!sbUser || !sbClient || state.sbAutoSync === false) return;
  sbClient.from('wealth_items').upsert({
    id: String(item.id),
    user_id: sbUser.id,
    kind: item.kind,
    name: item.name,
    category: item.category || 'Other',
    amount: Number(item.amount) || 0,
    emi: Number(item.emi) || 0
  }, { onConflict: 'id' }).then(({ error }) => {
    if (error) showToast(`Wealth sync skipped: run latest SQL in Supabase`, 'warn');
  });
}

function deleteWealthSupabase(id) {
  if (!sbUser || !sbClient || state.sbAutoSync === false) return;
  sbClient.from('wealth_items').delete().eq('id', String(id)).eq('user_id', sbUser.id).then(() => {});
}


function syncLoanToRecurring(loan) {
  if (!loan || loan.kind !== 'loan') return;
  if (!Array.isArray(state.recurringItems)) state.recurringItems = [];
  const emi = Number(loan.emi) || 0;
  const dueDay = Number(loan.dueDay) || 0;
  const existing = state.recurringItems.find(r => r.linkedWealthId === loan.id);

  if (emi > 0 && dueDay > 0) {
    if (existing) {
      existing.amount = emi;
      existing.day = dueDay;
      if (loan.bank !== undefined) existing.bank = loan.bank || '';
    } else {
      state.recurringItems.push({
        id: 'rec_loan_' + Date.now(),
        name: `${loan.name} EMI`,
        amount: emi,
        day: dueDay,
        type: 'debit',
        category: 'Loan',
        bank: loan.bank || '',
        linkedWealthId: loan.id,
        autoFromLoan: true,
        lastLoggedMonth: ''
      });
    }
  } else if (existing && existing.autoFromLoan) {
    state.recurringItems = state.recurringItems.filter(r => r.id !== existing.id);
  }
}

