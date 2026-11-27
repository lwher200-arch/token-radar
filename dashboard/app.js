// Token Radar dashboard: no network, no fetch. Everything renders from window.RADAR,
// the dataset main.ts wrote from the same board. The model sandbox re-ranks the board
// from each row's own components, with the same formula the model scored it by:
//
//   implied = TVL x category_multiple x (1 + clamp(7d, -50, 100) / 100 x growth_weight)
//           x (maturity_floor + min(age, 1095) / 1095 x (1 - maturity_floor))
//           x (1 + min(chains - 1, 4) x 0.03) x base_scale
//
// A row's category multiple is the median market-cap-to-TVL ratio of the live-token
// protocols in its category, computed from the snapshot. Nothing here names a
// protocol specially: the same function scores every row.

const D = window.RADAR;
const $ = (id) => document.getElementById(id);
const fmt$ = (n) => '$' + Math.round(n).toLocaleString('en-US');
const fmtPct = (n) => (n === null ? '—' : (n > 0 ? '+' : '') + n.toFixed(1) + '%');
const fmtAge = (n) => (n === null ? '—' : n >= 365 ? (n / 365).toFixed(1) + 'y' : n + 'd');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** The board as the model scored it, kept whole so the sandbox can re-rank from it. */
let rows = D.rows.slice();
let view = rows.slice();
let selected = null;
let sandboxOn = false;

const sandbox = { growth: 0.6, mat: 0.7, base: 1 };

/** One row's implied value under the sandbox dials. */
function sandboxValue(r) {
  const growth = Math.min(100, Math.max(-50, r.change_7d ?? 0));
  const age = r.age_days ?? 365;
  const maturity = sandbox.mat + (Math.min(Math.max(age, 0), 1095) / 1095) * (1 - sandbox.mat);
  const breadth = 1 + Math.min(Math.max(r.chains.length - 1, 0), 4) * 0.03;
  return Math.max(1, Math.round(r.tvl_usd * r.category_multiple * (1 + (growth / 100) * sandbox.growth) * maturity * breadth * sandbox.base));
}

/** Re-rank the board under the sandbox dials and re-render. */
function applySandbox() {
  sandboxOn = true;
  const scored = rows.map((r) => ({ r, v: sandboxValue(r) }));
  scored.sort((a, b) => b.v - a.v || (a.r.slug < b.r.slug ? -1 : 1));
  view = scored.map((s, i) => ({ ...s.r, _rank: i + 1, _implied: s.v }));
  $('sandboxNote').textContent = 'Sandbox on: the board below is re-ranked under growth weight ' + sandbox.growth +
    ', maturity floor ' + sandbox.mat.toFixed(2) + ', base scale ' + sandbox.base + '. Reset returns to the scored board.';
  render();
}

/** Back to the scored board. */
function resetSandbox() {
  sandboxOn = false;
  $('wGrowth').value = 0.6; $('wMat').value = 0.7; $('wBase').value = 1;
  $('wGrowthV').textContent = '0.6'; $('wMatV').textContent = '0.70'; $('wBaseV').textContent = '1.0';
  $('sandboxNote').textContent = '';
  view = rows.slice();
  render();
}

/** The rows after the search, category and watchlist filters. */
function filtered() {
  const q = $('q').value.trim().toLowerCase();
  const cat = $('cat').value;
  const watch = $('watch').checked;
  const watchSet = new Set(D.watchlist || []);
  let out = view.filter((r) =>
    (!q || r.name.toLowerCase().includes(q) || r.slug.toLowerCase().includes(q)) &&
    (!cat || r.category === cat) &&
    (!watch || watchSet.has(r.slug)));
  const sort = $('sort').value;
  const key = {
    rank: (a, b) => (a._rank ?? a.rank) - (b._rank ?? b.rank),
    implied: (a, b) => (b._implied ?? b.implied_value_usd) - (a._implied ?? a.implied_value_usd),
    tvl: (a, b) => b.tvl_usd - a.tvl_usd,
    growth: (a, b) => (b.change_7d ?? -1e9) - (a.change_7d ?? -1e9),
    age: (a, b) => (b.age_days ?? -1) - (a.age_days ?? -1),
  }[sort] || ((a, b) => 0);
  return out.sort(key);
}

/** One board row's HTML. */
function rowHtml(r) {
  const rank = r._rank ?? r.rank;
  const implied = r._implied ?? r.implied_value_usd;
  const chg = r.change_7d;
  const cls = chg === null ? '' : chg >= 0 ? 'up' : 'down';
  const watch = (D.watchlist || []).includes(r.slug);
  return '<tr data-slug="' + esc(r.slug) + '"' + (selected === r.slug ? ' class="sel"' : '') + '>' +
    '<td class="rank">' + rank + '</td>' +
    '<td class="name"><b>' + esc(r.name) + '</b><span>' + esc(r.slug) + (watch ? ' · watchlist' : '') + '</span></td>' +
    '<td><span class="pill">' + esc(r.category ?? '—') + '</span></td>' +
    '<td>' + esc(r.chains.slice(0, 2).join(', ')) + (r.chains.length > 2 ? ' +' + (r.chains.length - 2) : '') + '</td>' +
    '<td class="num">' + fmt$(r.tvl_usd) + '</td>' +
    '<td class="num ' + cls + '">' + fmtPct(chg) + '</td>' +
    '<td class="num">' + fmtAge(r.age_days) + '</td>' +
    '<td class="num implied">' + fmt$(implied) + '</td></tr>';
}

function render() {
  const list = filtered();
  $('rows').innerHTML = list.map(rowHtml).join('');
  $('count').textContent = list.length + ' of ' + D.board_size + ' protocols';
}

/** The detail view for one protocol: the model's working, the farm plan, the facts. */
function showDetail(slug) {
  selected = slug;
  const r = rows.find((x) => x.slug === slug);
  if (!r) return;
  const implied = sandboxOn ? sandboxValue(r) : r.implied_value_usd;
  const bars = [
    ['Category ×' + r.category_multiple.toFixed(2), r.category_multiple / 1.5, '×' + r.category_multiple.toFixed(2)],
    ['Growth ×' + r.growth_multiplier.toFixed(2), Math.min(r.growth_multiplier, 1.6) / 1.6, '×' + r.growth_multiplier.toFixed(2)],
    ['Maturity ×' + r.maturity_multiplier.toFixed(2), r.maturity_multiplier, '×' + r.maturity_multiplier.toFixed(2)],
    ['Breadth ×' + r.breadth_multiplier.toFixed(2), (r.breadth_multiplier - 1) / 0.12, '×' + r.breadth_multiplier.toFixed(2)],
  ];
  const watch = (D.watchlist || []).includes(r.slug);
  $('detail').hidden = false;
  $('detail').innerHTML =
    '<h2><span>#' + r.rank + '</span> ' + esc(r.name) + '</h2>' +
    '<p class="sub2">' + esc(r.slug) + ' · ' + esc(r.category ?? 'no category') + ' · ' + esc(r.chains.join(', ') || 'no chain listed') +
    ' · TVL ' + fmt$(r.tvl_usd) + ' · 7d ' + fmtPct(r.change_7d) + ' · listed ' + esc(r.listed_at ?? 'unknown') +
    (watch ? ' · on the watchlist' : '') + '</p>' +
    '<div class="cols"><div><h3>Implied value — ' + fmt$(implied) + '</h3>' +
    bars.map(([label, frac, v]) =>
      '<div class="bar-row"><span>' + label + '</span><span class="bar"><i style="width:' +
      Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%"></i></span><span class="v">' + v + '</span></div>').join('') +
    '<p class="note">TVL ' + fmt$(r.tvl_usd) + ' × category ' + r.category_multiple.toFixed(2) +
    ' × growth ' + r.growth_multiplier.toFixed(2) + ' × maturity ' + r.maturity_multiplier.toFixed(2) +
    ' × breadth ' + r.breadth_multiplier.toFixed(2) + ' = ' + fmt$(implied) + '. The category multiple is the median ' +
    'market-cap-to-TVL ratio of the live-token protocols in ' + esc(r.category ?? 'this category') + '.</p></div>' +
    '<div><h3>How to farm it</h3><ol class="steps">' +
    r.farm_steps.map((s) => '<li>' + esc(s) + '</li>').join('') + '</ol></div></div>';
  document.querySelectorAll('#rows tr').forEach((tr) => tr.classList.toggle('sel', tr.dataset.slug === slug));
  $('detail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/** The category multiples, richest first, as pills. */
function renderMultiples() {
  const entries = Object.entries(D.category_multiples || {}).sort((a, b) => b[1] - a[1]);
  $('multiples').innerHTML = entries.map(([c, m]) =>
    '<span class="pill">' + esc(c) + ' <b>×' + m.toFixed(2) + '</b></span>').join('') +
    '<span class="pill">Global median <b>×' + D.global_multiple.toFixed(2) + '</b></span>';
}

/** The live-token table: the market's own values. */
function renderLive() {
  $('liveRows').innerHTML = D.live.map((p) =>
    '<tr><td class="name"><b>' + esc(p.name) + '</b><span>' + esc(p.slug) + '</span></td>' +
    '<td><span class="pill">' + esc(p.category ?? '—') + '</span></td>' +
    '<td class="num">' + fmt$(p.tvl_usd) + '</td>' +
    '<td class="num">' + (p.mcap_usd === null ? '—' : fmt$(p.mcap_usd)) + '</td>' +
    '<td class="num">' + (p.multiple === null ? '—' : '×' + p.multiple.toFixed(2)) + '</td></tr>').join('');
}

function init() {
  $('meta').innerHTML = '<b>' + D.board_size + '</b> ranked<br>' + D.watchlist_size + ' on the watchlist · ' +
    D.early_size + ' early finds<br>Snapshot ' + esc(D.as_of) + ' · model ' + esc(D.model_version);
  $('src').textContent = D.source;
  const cats = [...new Set(rows.map((r) => r.category).filter(Boolean))].sort();
  $('cat').innerHTML = '<option value="">All categories</option>' + cats.map((c) => '<option>' + esc(c) + '</option>').join('');
  $('q').addEventListener('input', render);
  $('cat').addEventListener('change', render);
  $('sort').addEventListener('change', render);
  $('watch').addEventListener('change', render);
  document.querySelectorAll('#board thead th').forEach((th) => th.addEventListener('click', () => {
    const map = { rank: 'rank', name: 'rank', category: 'rank', chains: 'rank', tvl: 'tvl', growth: 'growth', age: 'age', implied: 'implied' };
    $('sort').value = map[th.dataset.k] || 'rank';
    render();
  }));
  $('rows').addEventListener('click', (e) => {
    const tr = e.target.closest('tr');
    if (tr) showDetail(tr.dataset.slug);
  });
  const bind = (id, key, label, fmt) => $(id).addEventListener('input', (e) => {
    sandbox[key] = parseFloat(e.target.value);
    $(label).textContent = fmt(sandbox[key]);
    applySandbox();
  });
  bind('wGrowth', 'growth', 'wGrowthV', (v) => v.toFixed(1));
  bind('wMat', 'mat', 'wMatV', (v) => v.toFixed(2));
  bind('wBase', 'base', 'wBaseV', (v) => v.toFixed(1));
  $('wReset').addEventListener('click', resetSandbox);
  renderMultiples();
  renderLive();
  render();
}

init();
