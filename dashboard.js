/* ── Gold Miners Portfolio Dashboard ─────────────────────────
   Live-simulation dashboard. Prices start at realistic
   March 2026 levels and tick every 3 seconds to mimic a
   real-time feed. Swap in a real API (Yahoo Finance, Twelve
   Data, Alpha Vantage, etc.) by replacing the `tick()` logic.
──────────────────────────────────────────────────────────── */

'use strict';

/* ── 1. PORTFOLIO DATA ─────────────────────────────────── */
const GOLD_PREV_CLOSE = 2975.40;   // XAU/USD previous close

const HOLDINGS = [
  {
    symbol  : 'GDX',
    name    : 'VanEck Gold Miners ETF',
    type    : 'ETF',
    shares  : 200,
    prevClose: 46.82,
    costBasis: 38.50,
    low52   : 28.14,
    high52  : 54.90,
  },
  {
    symbol  : 'GDXJ',
    name    : 'VanEck Jr Gold Miners ETF',
    type    : 'ETF',
    shares  : 150,
    prevClose: 43.15,
    costBasis: 35.20,
    low52   : 26.80,
    high52  : 51.40,
  },
  {
    symbol  : 'GOLD',
    name    : 'Barrick Gold Corporation',
    type    : 'Miner',
    shares  : 500,
    prevClose: 18.74,
    costBasis: 15.30,
    low52   : 12.65,
    high52  : 22.10,
  },
  {
    symbol  : 'NEM',
    name    : 'Newmont Corporation',
    type    : 'Miner',
    shares  : 120,
    prevClose: 53.40,
    costBasis: 44.00,
    low52   : 34.20,
    high52  : 62.80,
  },
  {
    symbol  : 'AEM',
    name    : 'Agnico Eagle Mines',
    type    : 'Miner',
    shares  : 80,
    prevClose: 96.20,
    costBasis: 74.50,
    low52   : 56.30,
    high52  : 108.90,
  },
  {
    symbol  : 'KGC',
    name    : 'Kinross Gold Corporation',
    type    : 'Miner',
    shares  : 1000,
    prevClose: 10.85,
    costBasis: 8.40,
    low52   : 6.20,
    high52  : 13.40,
  },
  {
    symbol  : 'AU',
    name    : 'AngloGold Ashanti',
    type    : 'Miner',
    shares  : 200,
    prevClose: 27.60,
    costBasis: 22.10,
    low52   : 16.80,
    high52  : 33.20,
  },
  {
    symbol  : 'FNV',
    name    : 'Franco-Nevada Corporation',
    type    : 'Royalty',
    shares  : 50,
    prevClose: 155.30,
    costBasis: 130.00,
    low52   : 108.40,
    high52  : 172.60,
  },
  {
    symbol  : 'WPM',
    name    : 'Wheaton Precious Metals',
    type    : 'Royalty',
    shares  : 100,
    prevClose: 64.80,
    costBasis: 52.00,
    low52   : 40.20,
    high52  : 74.90,
  },
  {
    symbol  : 'RGLD',
    name    : 'Royal Gold Inc.',
    type    : 'Royalty',
    shares  : 60,
    prevClose: 144.50,
    costBasis: 120.00,
    low52   : 96.40,
    high52  : 162.30,
  },
];

/* ── 2. STATE ──────────────────────────────────────────── */
const state = {
  goldPrice : GOLD_PREV_CLOSE * (1 + randDelta(0.004)),
  prices    : {},          // symbol → current price
  histories : {},          // symbol → [price, …] (intra-day)
  portfolioHistory : [],   // [{ t, value }, …]
  baselineValue    : 0,    // portfolio value at session open
};

/* Seed initial prices with a small random offset from prev close */
HOLDINGS.forEach(h => {
  const p = h.prevClose * (1 + randDelta(0.006));
  state.prices[h.symbol] = p;
  state.histories[h.symbol] = seedHistory(h.prevClose, 60);
  state.histories[h.symbol].push(p);
});

state.baselineValue = totalValue(state.prices);
/* seed portfolio history for "today" */
state.portfolioHistory = seedPortfolioHistory(state.baselineValue, 60);
state.portfolioHistory.push({ t: Date.now(), value: state.baselineValue });

/* ── 3. CHART INSTANCES ────────────────────────────────── */
let portfolioChart, perfChart, allocChart;
const sparkCharts = {};

/* palette for allocation donut / sparklines */
const PALETTE = [
  '#f59e0b','#10b981','#3b82f6','#8b5cf6','#ec4899',
  '#14b8a6','#f97316','#6366f1','#a855f7','#06b6d4',
];

/* ── 4. INIT ───────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  renderCards();
  renderTable();
  initPortfolioChart();
  initPerfChart();
  initAllocChart();
  updateSummary();
  updateTimestamp();
  setInterval(tick, 3000);
});

/* ── 5. TICK (price simulation) ────────────────────────── */
function tick() {
  /* gold spot */
  state.goldPrice = clamp(
    state.goldPrice * (1 + randDelta(0.003)),
    GOLD_PREV_CLOSE * 0.94,
    GOLD_PREV_CLOSE * 1.06
  );

  /* stocks – move loosely with gold */
  const goldBias = (state.goldPrice - GOLD_PREV_CLOSE) / GOLD_PREV_CLOSE;
  HOLDINGS.forEach(h => {
    const idio = randDelta(0.004);           // idiosyncratic noise
    const beta = h.type === 'ETF' ? 1.2 : (h.type === 'Royalty' ? 0.8 : 1.5);
    let newP = state.prices[h.symbol] * (1 + goldBias * beta * 0.1 + idio);
    newP = clamp(newP, h.low52 * 0.98, h.high52 * 1.02);
    const oldP = state.prices[h.symbol];
    state.prices[h.symbol] = newP;
    state.histories[h.symbol].push(newP);
    if (state.histories[h.symbol].length > 120) {
      state.histories[h.symbol].shift();
    }
    updateCard(h, oldP, newP);
    updateTableRow(h);
  });

  /* portfolio history */
  const tv = totalValue(state.prices);
  state.portfolioHistory.push({ t: Date.now(), value: tv });
  if (state.portfolioHistory.length > 120) state.portfolioHistory.shift();

  updateCharts();
  updateSummary();
  updateTimestamp();
}

/* ── 6. RENDER: STOCK CARDS ────────────────────────────── */
function renderCards() {
  const grid = document.getElementById('stock-cards');
  grid.innerHTML = '';
  HOLDINGS.forEach((h, i) => {
    const p     = state.prices[h.symbol];
    const chg   = p - h.prevClose;
    const chgPct = (chg / h.prevClose) * 100;
    const up    = chg >= 0;

    const card = document.createElement('div');
    card.className = 'stock-card';
    card.id = `card-${h.symbol}`;
    card.innerHTML = `
      <div class="stock-card-top">
        <div>
          <div class="stock-symbol">${h.symbol}</div>
          <div class="stock-name">${h.name}</div>
        </div>
        <span class="stock-badge ${badgeClass(h.type)}">${h.type}</span>
      </div>
      <div class="stock-price" id="cp-${h.symbol}">${fmt(p)}</div>
      <div class="stock-change ${up ? 'up' : 'down'}" id="cc-${h.symbol}">
        ${up ? '▲' : '▼'} ${fmt(Math.abs(chg))} (${chgPct.toFixed(2)}%)
      </div>
      <div class="stock-meta">
        <span>Pos: ${h.shares}</span>
        <span>${fmtM(h.shares * p)}</span>
      </div>
      <div class="sparkline-wrap">
        <canvas id="spark-${h.symbol}" height="36"></canvas>
      </div>
    `;
    grid.appendChild(card);

    /* draw sparkline */
    const ctx = document.getElementById(`spark-${h.symbol}`).getContext('2d');
    const color = up ? '#10b981' : '#ef4444';
    sparkCharts[h.symbol] = new Chart(ctx, {
      type: 'line',
      data: {
        labels  : state.histories[h.symbol].map(() => ''),
        datasets : [{
          data           : [...state.histories[h.symbol]],
          borderColor    : color,
          backgroundColor: hexToRgba(color, .12),
          borderWidth    : 1.5,
          tension        : 0.35,
          fill           : true,
          pointRadius    : 0,
        }],
      },
      options: {
        animation  : false,
        responsive : true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales : { x: { display: false }, y: { display: false } },
      },
    });
  });
}

function updateCard(h, oldP, newP) {
  const chg    = newP - h.prevClose;
  const chgPct = (chg / h.prevClose) * 100;
  const up     = chg >= 0;

  const cpEl = document.getElementById(`cp-${h.symbol}`);
  const ccEl = document.getElementById(`cc-${h.symbol}`);
  if (!cpEl) return;

  cpEl.textContent = fmt(newP);
  ccEl.textContent = `${up ? '▲' : '▼'} ${fmt(Math.abs(chg))} (${chgPct.toFixed(2)}%)`;
  ccEl.className   = `stock-change ${up ? 'up' : 'down'}`;

  /* price flash */
  const card = document.getElementById(`card-${h.symbol}`);
  if (card) {
    card.classList.remove('flash-up', 'flash-down');
    void card.offsetWidth;  // reflow to retrigger animation
    card.classList.add(newP >= oldP ? 'flash-up' : 'flash-down');
  }

  /* update sparkline */
  const sc = sparkCharts[h.symbol];
  if (sc) {
    sc.data.labels   = state.histories[h.symbol].map(() => '');
    sc.data.datasets[0].data = [...state.histories[h.symbol]];
    const color = up ? '#10b981' : '#ef4444';
    sc.data.datasets[0].borderColor    = color;
    sc.data.datasets[0].backgroundColor = hexToRgba(color, .12);
    sc.update('none');
  }
}

/* ── 7. RENDER: TABLE ─────────────────────────────────── */
function renderTable() {
  const tbody = document.getElementById('holdings-tbody');
  tbody.innerHTML = '';
  HOLDINGS.forEach((h, i) => {
    const tr = document.createElement('tr');
    tr.id = `row-${h.symbol}`;
    tbody.appendChild(tr);
    fillTableRow(tr, h);
  });
}

function fillTableRow(tr, h) {
  const p      = state.prices[h.symbol];
  const chg    = p - h.prevClose;
  const chgPct = (chg / h.prevClose) * 100;
  const up     = chg >= 0;
  const mv     = p * h.shares;
  const dayPnL = chg * h.shares;
  const totRet = ((p - h.costBasis) / h.costBasis) * 100;
  const rangePct = ((p - h.low52) / (h.high52 - h.low52)) * 100;

  tr.innerHTML = `
    <td>${h.symbol}</td>
    <td>${h.name}</td>
    <td>${fmt(p)}</td>
    <td class="${up ? 'td-up' : 'td-down'}">${up ? '+' : ''}${fmt(chg)}</td>
    <td class="${up ? 'td-up' : 'td-down'}">${up ? '+' : ''}${chgPct.toFixed(2)}%</td>
    <td>${h.shares.toLocaleString()}</td>
    <td>${fmtM(mv)}</td>
    <td class="${dayPnL >= 0 ? 'td-up' : 'td-down'}">${dayPnL >= 0 ? '+' : ''}${fmtM(dayPnL)}</td>
    <td class="${totRet >= 0 ? 'td-up' : 'td-down'}">${totRet >= 0 ? '+' : ''}${totRet.toFixed(1)}%</td>
    <td>
      <div class="range-bar-wrap">
        <span style="font-size:.68rem;color:var(--muted)">${fmt(h.low52)}</span>
        <div class="range-bar">
          <div class="range-bar-fill" style="width:${clamp(rangePct,0,100)}%"></div>
          <div class="range-bar-marker" style="left:${clamp(rangePct,0,100)}%"></div>
        </div>
        <span style="font-size:.68rem;color:var(--muted)">${fmt(h.high52)}</span>
      </div>
    </td>
  `;
}

function updateTableRow(h) {
  const tr = document.getElementById(`row-${h.symbol}`);
  if (tr) fillTableRow(tr, h);
}

/* ── 8. CHARTS ─────────────────────────────────────────── */
function initPortfolioChart() {
  const ctx = document.getElementById('portfolioChart').getContext('2d');
  const labels = state.portfolioHistory.map((_, i) => i);
  const baseline = state.baselineValue;

  portfolioChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label          : 'Portfolio',
          data           : state.portfolioHistory.map(d => d.value),
          borderColor    : '#f59e0b',
          backgroundColor: 'rgba(245,158,11,.12)',
          borderWidth    : 2,
          tension        : 0.4,
          fill           : true,
          pointRadius    : 0,
        },
        {
          label          : 'Baseline',
          data           : state.portfolioHistory.map(() => baseline),
          borderColor    : '#d1d5db',
          borderWidth    : 1,
          borderDash     : [4, 4],
          pointRadius    : 0,
          fill           : false,
        },
      ],
    },
    options: {
      animation  : false,
      responsive : true,
      maintainAspectRatio: false,
      plugins: {
        legend : { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ' $' + ctx.parsed.y.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }),
          },
        },
      },
      scales: {
        x: { display: false },
        y: {
          grid       : { color: '#f1f5f9' },
          ticks      : { font: { size: 10 }, color: '#9ca3af',
                         callback: v => '$' + (v / 1000).toFixed(0) + 'k' },
        },
      },
    },
  });
}

function initPerfChart() {
  const ctx = document.getElementById('perfChart').getContext('2d');
  const labels  = HOLDINGS.map(h => h.symbol);
  const data    = HOLDINGS.map(h => {
    const chg = state.prices[h.symbol] - h.prevClose;
    return +((chg / h.prevClose) * 100).toFixed(2);
  });
  const colors  = data.map(v => v >= 0 ? 'rgba(16,185,129,.8)' : 'rgba(239,68,68,.8)');

  perfChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: colors,
        borderRadius   : 4,
      }],
    },
    options: {
      animation  : false,
      responsive : true,
      maintainAspectRatio: false,
      plugins: {
        legend : { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ' ' + (ctx.parsed.y >= 0 ? '+' : '') + ctx.parsed.y.toFixed(2) + '%',
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 10 }, color: '#6b7280' } },
        y: {
          grid : { color: '#f1f5f9' },
          ticks: { font: { size: 10 }, color: '#9ca3af',
                   callback: v => (v >= 0 ? '+' : '') + v.toFixed(1) + '%' },
        },
      },
    },
  });
}

function initAllocChart() {
  const ctx    = document.getElementById('allocChart').getContext('2d');
  const values = HOLDINGS.map(h => state.prices[h.symbol] * h.shares);
  const total  = values.reduce((a, b) => a + b, 0);
  const pcts   = values.map(v => +((v / total) * 100).toFixed(1));

  allocChart = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels  : HOLDINGS.map(h => h.symbol),
      datasets : [{
        data           : pcts,
        backgroundColor: PALETTE,
        borderWidth    : 2,
        borderColor    : '#ffffff',
      }],
    },
    options: {
      animation  : false,
      responsive : true,
      maintainAspectRatio: false,
      cutout     : '65%',
      plugins: {
        legend : { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.label}: ${ctx.parsed.toFixed(1)}%`,
          },
        },
      },
    },
  });

  /* Custom legend */
  const legend = document.getElementById('alloc-legend');
  HOLDINGS.forEach((h, i) => {
    const item = document.createElement('div');
    item.className = 'alloc-legend-item';
    item.id = `alloc-item-${h.symbol}`;
    item.innerHTML = `
      <span class="alloc-swatch" style="background:${PALETTE[i]}"></span>
      <span>${h.symbol}</span>
      <span class="alloc-pct" id="alloc-pct-${h.symbol}">${pcts[i]}%</span>
    `;
    legend.appendChild(item);
  });
}

function updateCharts() {
  /* portfolio line */
  portfolioChart.data.labels   = state.portfolioHistory.map((_, i) => i);
  portfolioChart.data.datasets[0].data = state.portfolioHistory.map(d => d.value);
  portfolioChart.update('none');

  /* perf bars */
  HOLDINGS.forEach((h, i) => {
    const chg = state.prices[h.symbol] - h.prevClose;
    const pct = +((chg / h.prevClose) * 100).toFixed(2);
    perfChart.data.datasets[0].data[i]            = pct;
    perfChart.data.datasets[0].backgroundColor[i] = pct >= 0
      ? 'rgba(16,185,129,.8)' : 'rgba(239,68,68,.8)';
  });
  perfChart.update('none');

  /* alloc donut */
  const values = HOLDINGS.map(h => state.prices[h.symbol] * h.shares);
  const total  = values.reduce((a, b) => a + b, 0);
  HOLDINGS.forEach((h, i) => {
    const pct = +((values[i] / total) * 100).toFixed(1);
    allocChart.data.datasets[0].data[i] = pct;
    const el = document.getElementById(`alloc-pct-${h.symbol}`);
    if (el) el.textContent = pct + '%';
  });
  allocChart.update('none');
}

/* ── 9. SUMMARY BAR ────────────────────────────────────── */
function updateSummary() {
  const tv   = totalValue(state.prices);
  const bv   = state.baselineValue;
  const dayPnL = tv - bv;
  const dayPct = (dayPnL / bv) * 100;

  const costBasisTotal = HOLDINGS.reduce((a, h) => a + h.costBasis * h.shares, 0);
  const totRet         = tv - costBasisTotal;
  const totRetPct      = (totRet / costBasisTotal) * 100;

  setText('total-value', '$' + tv.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }));
  setSub ('total-pnl',   totRet, `${totRet >= 0 ? '+' : ''}${fmtM(totRet)} total (${totRetPct.toFixed(1)}%)`);
  setSub ('day-pnl',     dayPnL, `${dayPnL >= 0 ? '+' : ''}${fmtM(dayPnL)}`);
  setSub ('day-pnl-pct', dayPnL, `${dayPnL >= 0 ? '+' : ''}${dayPct.toFixed(2)}% today`);
  setText('day-pnl', (dayPnL >= 0 ? '+' : '') + fmtM(dayPnL));

  /* Gold spot */
  const goldChg    = state.goldPrice - GOLD_PREV_CLOSE;
  const goldChgPct = (goldChg / GOLD_PREV_CLOSE) * 100;
  setText('gold-price', '$' + state.goldPrice.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}));
  setSub ('gold-change', goldChg,
    `${goldChg >= 0 ? '+' : ''}${fmt(goldChg)} (${goldChgPct.toFixed(2)}%)`);

  /* GDX */
  const gdx    = state.prices['GDX'];
  const gdxChg = gdx - HOLDINGS[0].prevClose;
  const gdxPct = (gdxChg / HOLDINGS[0].prevClose) * 100;
  setText('gdx-price', fmt(gdx));
  setSub ('gdx-change', gdxChg,
    `${gdxChg >= 0 ? '+' : ''}${fmt(Math.abs(gdxChg))} (${gdxPct.toFixed(2)}%)`);
}

/* ── 10. HELPERS ───────────────────────────────────────── */
function totalValue(prices) {
  return HOLDINGS.reduce((sum, h) => sum + prices[h.symbol] * h.shares, 0);
}

function fmt(n) {
  return '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtM(n) {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000) return sign + '$' + (abs / 1_000_000).toFixed(2) + 'M';
  if (abs >= 1_000)     return sign + '$' + (abs / 1_000).toFixed(1) + 'k';
  return sign + '$' + abs.toFixed(0);
}

function randDelta(magnitude) {
  return (Math.random() * 2 - 1) * magnitude;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function seedHistory(base, n) {
  const arr = [base];
  for (let i = 1; i < n; i++) {
    arr.push(arr[i - 1] * (1 + randDelta(0.003)));
  }
  return arr;
}

function seedPortfolioHistory(base, n) {
  const arr = [{ t: Date.now() - n * 3000, value: base }];
  for (let i = 1; i < n; i++) {
    arr.push({ t: Date.now() - (n - i) * 3000,
               value: arr[i - 1].value * (1 + randDelta(0.002)) });
  }
  return arr;
}

function setText(id, txt) {
  const el = document.getElementById(id);
  if (el) el.textContent = txt;
}

function setSub(id, signedValue, txt) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = txt;
  el.className = 'summary-sub ' + (signedValue >= 0 ? 'up' : 'down');
}

function badgeClass(type) {
  return { ETF: 'badge-etf', Miner: 'badge-miner', Royalty: 'badge-royalty' }[type] || '';
}

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1,3), 16);
  const g = parseInt(hex.slice(3,5), 16);
  const b = parseInt(hex.slice(5,7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function updateTimestamp() {
  const el = document.getElementById('last-updated');
  if (el) el.textContent = new Date().toLocaleTimeString();
}
