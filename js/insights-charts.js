function renderCategoryBudgets(budgetList, periodLabel) {
  const caps = state.categoryBudgets && typeof state.categoryBudgets === 'object' ? state.categoryBudgets : {};
  const activeEntries = Object.entries(caps).filter(([, cap]) => Number(cap) > 0);
  const wrap = document.getElementById('categoryBudgetsWrap');
  const container = document.getElementById('categoryBudgetsList');
  if (activeEntries.length === 0) {
    wrap.classList.add('hidden');
    container.innerHTML = '';
    return;
  }
  wrap.classList.remove('hidden');
  document.getElementById('catBudgetPeriodNote').textContent = periodLabel || '';
  const spendMap = {};
  budgetList.filter(t => t.type === 'debit' && !t.isTransfer).forEach(t => {
    const c = t.category || 'Other';
    spendMap[c] = (spendMap[c] || 0) + t.amount;
  });
  container.innerHTML = activeEntries.map(([cat, cap]) => {
    const capNum = Number(cap);
    const spent = spendMap[cat] || 0;
    const pct = capNum > 0 ? Math.round((spent / capNum) * 100) : 0;
    const barColor = pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500';
    const txtColor = pct >= 100 ? 'text-rose-600' : pct >= 80 ? 'text-amber-600' : 'text-slate-600';
    return `
      <div class="rounded-xl bg-slate-50 border border-slate-100 p-2.5 space-y-1.5">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-semibold text-slate-800 truncate">${escapeHtml(cat)}</span>
          <span class="font-semibold tabular-nums ${txtColor}">${pct}%</span>
        </div>
        <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
          <div class="h-full ${barColor} rounded-full transition-all duration-300" style="width: ${Math.min(pct, 100)}%"></div>
        </div>
        <div class="text-[11px] text-slate-500 tabular-nums">${formatINR(spent)} / ${formatINR(capNum)}</div>
      </div>`;
  }).join('');
}

function renderInsights(period, list) {
  const debits = list.filter(t => t.type === 'debit' && !t.isTransfer);
  const totalSpend = debits.reduce((s, t) => s + t.amount, 0);

  // Month-over-Month comparison
  const allMonths = Array.from(new Set(state.transactions.map(t => monthKey(t.date)).filter(Boolean))).sort();
  const targetMonth = period === 'all' ? allMonths[allMonths.length - 1] : period;
  document.getElementById('insightPeriodLabel').textContent = period === 'all' ? 'All Months' : monthLabel(period);

  const momValEl = document.getElementById('insightMomValue');
  const momSubEl = document.getElementById('insightMomSub');
  const targetIdx = targetMonth ? allMonths.indexOf(targetMonth) : -1;
  if (targetIdx > 0) {
    const prevMonth = allMonths[targetIdx - 1];
    const curSum = state.transactions.filter(t => monthKey(t.date) === targetMonth && t.type === 'debit' && !t.isTransfer).reduce((s, t) => s + t.amount, 0);
    const prevSum = state.transactions.filter(t => monthKey(t.date) === prevMonth && t.type === 'debit' && !t.isTransfer).reduce((s, t) => s + t.amount, 0);
    if (prevSum > 0) {
      const diffPct = Math.round(((curSum - prevSum) / prevSum) * 100);
      const sign = diffPct > 0 ? '+' : '';
      momValEl.textContent = `${sign}${diffPct}%`;
      momValEl.className = `mt-0.5 text-sm font-bold ${diffPct > 0 ? 'text-rose-600' : 'text-emerald-600'}`;
      momSubEl.textContent = `${formatINR(curSum)} vs ${formatINR(prevSum)} in ${monthLabel(prevMonth)}`;
    } else {
      momValEl.textContent = '—';
      momValEl.className = 'mt-0.5 text-sm font-bold text-slate-900';
      momSubEl.textContent = `No expenses in ${monthLabel(prevMonth)}`;
    }
  } else {
    momValEl.textContent = '—';
    momValEl.className = 'mt-0.5 text-sm font-bold text-slate-900';
    momSubEl.textContent = 'Add 2+ months to compare';
  }

  // Daily Average & Projection
  const uniqueDays = new Set(debits.map(t => t.date).filter(Boolean)).size;
  const dailyAvg = uniqueDays > 0 ? totalSpend / uniqueDays : 0;
  document.getElementById('insightDailyAvg').textContent = `${formatINR(dailyAvg)}/day`;
  if (period !== 'all' && /^\d{4}-\d{2}$/.test(period) && dailyAvg > 0) {
    const [yr, mo] = period.split('-').map(Number);
    const daysInMonth = new Date(yr, mo, 0).getDate();
    document.getElementById('insightProjected').textContent = `Est. ${daysInMonth}-day pace: ${formatINR(dailyAvg * daysInMonth)}`;
  } else {
    document.getElementById('insightProjected').textContent = uniqueDays > 0 ? `Across ${uniqueDays} active spend day${uniqueDays === 1 ? '' : 's'}` : 'No expenses yet';
  }

  // Top Spend Category
  const catTotals = {};
  debits.forEach(t => {
    const c = t.category || 'Other';
    catTotals[c] = (catTotals[c] || 0) + t.amount;
  });
  const topCat = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0];
  if (topCat) {
    const share = totalSpend > 0 ? Math.round((topCat[1] / totalSpend) * 100) : 0;
    document.getElementById('insightTopCat').textContent = topCat[0];
    document.getElementById('insightTopCatAmt').textContent = `${formatINR(topCat[1])} (${share}% of spend)`;
  } else {
    document.getElementById('insightTopCat').textContent = '—';
    document.getElementById('insightTopCatAmt').textContent = 'No expenses yet';
  }

  // Top 5 Merchants / Descriptions
  const merchantMap = {};
  debits.forEach(t => {
    const raw = (t.description || 'Unknown').trim();
    const key = raw.length > 34 ? raw.slice(0, 34) + '…' : raw;
    if (!merchantMap[key]) merchantMap[key] = { total: 0, count: 0 };
    merchantMap[key].total += t.amount;
    merchantMap[key].count += 1;
  });
  const topMerchants = Object.entries(merchantMap).sort((a, b) => b[1].total - a[1].total).slice(0, 5);
  const merchEl = document.getElementById('topMerchantsList');
  if (topMerchants.length === 0) {
    merchEl.innerHTML = '<p class="text-xs text-slate-400 py-6 text-center">No expense transactions in this period.</p>';
  } else {
    const maxAmt = topMerchants[0][1].total || 1;
    merchEl.innerHTML = topMerchants.map(([name, info]) => {
      const w = Math.max(6, Math.round((info.total / maxAmt) * 100));
      return `
        <div class="space-y-1">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span class="font-medium text-slate-800 truncate">${escapeHtml(name)} <span class="text-[11px] text-slate-400">(${info.count}×)</span></span>
            <span class="font-semibold text-slate-900 tabular-nums shrink-0">${formatINR(info.total)}</span>
          </div>
          <div class="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div class="h-full bg-emerald-500 rounded-full" style="width: ${w}%"></div>
          </div>
        </div>`;
    }).join('');
  }
}

function renderCharts(list) {
  // Monthly Bar Chart (always show all months for trend context)
  const allMonths = Array.from(new Set(state.transactions.map(t => monthKey(t.date)).filter(Boolean))).sort();
  const labels = allMonths.length ? allMonths.map(monthLabel) : ['No Data'];
  const incData = allMonths.length ? allMonths.map(m => state.transactions.filter(t => monthKey(t.date) === m && t.type === 'credit' && !t.isTransfer).reduce((s, t) => s + t.amount, 0)) : [0];
  const expData = allMonths.length ? allMonths.map(m => state.transactions.filter(t => monthKey(t.date) === m && t.type === 'debit' && !t.isTransfer).reduce((s, t) => s + t.amount, 0)) : [0];

  const isDark = document.documentElement.classList.contains('dark');
  const glassTooltip = {
    backgroundColor: isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.94)',
    titleColor: isDark ? '#f8fafc' : '#0f172a',
    bodyColor: isDark ? '#cbd5e1' : '#334155',
    borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(15, 23, 42, 0.1)',
    borderWidth: 1,
    padding: 10,
    cornerRadius: 10,
    displayColors: true,
    boxPadding: 4
  };

  const ctxBar = document.getElementById('cashflowChart').getContext('2d');
  if (cashflowChartInst) cashflowChartInst.destroy();
  const incGrad = ctxBar.createLinearGradient ? ctxBar.createLinearGradient(0, 0, 0, 260) : null;
  if (incGrad) { incGrad.addColorStop(0, '#10b981'); incGrad.addColorStop(1, 'rgba(16, 185, 129, 0.68)'); }
  const expGrad = ctxBar.createLinearGradient ? ctxBar.createLinearGradient(0, 0, 0, 260) : null;
  if (expGrad) { expGrad.addColorStop(0, '#f43f5e'); expGrad.addColorStop(1, 'rgba(244, 63, 94, 0.68)'); }

  cashflowChartInst = new Chart(ctxBar, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'Income', data: incData, backgroundColor: incGrad || '#10b981', borderRadius: 8, maxBarThickness: 36 },
        { label: 'Expenses', data: expData, backgroundColor: expGrad || '#f43f5e', borderRadius: 8, maxBarThickness: 36 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', align: 'end', labels: { color: isDark ? '#cbd5e1' : '#334155', boxWidth: 10, usePointStyle: true, pointStyle: 'circle', font: { size: 11 } } },
        tooltip: { ...glassTooltip, callbacks: { label: ctx => `${ctx.dataset.label}: ${formatINR(ctx.raw)}` } }
      },
      scales: {
        y: { beginAtZero: true, border: { display: false }, ticks: { color: isDark ? '#94a3b8' : '#64748b', callback: v => '₹' + (v >= 1000 ? (v / 1000) + 'k' : v), font: { size: 11 } }, grid: { color: isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.05)' } },
        x: { border: { display: false }, grid: { display: false }, ticks: { color: isDark ? '#94a3b8' : '#64748b', font: { size: 11 } } }
      }
    }
  });

  // Category Doughnut Chart
  const catTotals = {};
  list.filter(t => t.type === 'debit' && !t.isTransfer).forEach(t => {
    catTotals[t.category] = (catTotals[t.category] || 0) + t.amount;
  });
  const catEntries = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
  const dLabels = catEntries.length ? catEntries.map(e => e[0]) : ['No Expenses'];
  const dVals = catEntries.length ? catEntries.map(e => e[1]) : [1];
  const dCols = catEntries.length ? catEntries.map(e => CAT_COLORS[e[0]] || '#64748b') : ['#e2e8f0'];

  const ctxPie = document.getElementById('categoryChart').getContext('2d');
  if (categoryChartInst) categoryChartInst.destroy();
  categoryChartInst = new Chart(ctxPie, {
    type: 'doughnut',
    data: {
      labels: dLabels,
      datasets: [{ data: dVals, backgroundColor: dCols, borderWidth: 2, borderColor: isDark ? 'rgba(15, 23, 42, 0.85)' : 'rgba(255, 255, 255, 0.9)' }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: { position: 'bottom', labels: { color: isDark ? '#cbd5e1' : '#334155', boxWidth: 9, usePointStyle: true, pointStyle: 'circle', padding: 10, font: { size: 11 } } },
        tooltip: {
          ...glassTooltip,
          callbacks: {
            label: ctx => catEntries.length ? `${ctx.label}: ${formatINR(ctx.raw)}` : 'No expense data'
          }
        }
      }
    }
  });
}

