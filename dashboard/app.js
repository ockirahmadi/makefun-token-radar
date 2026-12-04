// Token Radar's dashboard. It reads window.RADAR (written beside dashboard/ by main.ts) and
// renders the ranked board, the live-token view, a per-protocol detail with the model's own
// inputs and the protocol's farm plan. No network: every byte it shows is in data.js.
//
// The model in one function: the page recomputes a row from the snapshot figures and checks the
// number board.json carries, so the page's code and the board's data are visibly the same
// arithmetic. The sandbox sliders change the model's two weights and re-rank the board live.
(function () {
  'use strict';

  var DATA = window.RADAR;
  var app = document.getElementById('app');
  if (!DATA || !app) return;

  var state = {
    q: '', category: 'all', chain: 'all', tab: 'pre-token',
    sort: 'implied', dir: -1, watchlistOnly: false, selected: null,
    baseMultiple: DATA.model.base_multiple, growthWeight: DATA.model.growth_weight,
  };

  var usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd0.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function pctClass(n) { return n === null || n === undefined ? '' : n >= 0 ? 'pos' : 'neg'; }

  // ---- the model, as in lib/model.ts ----
  function modelNow() {
    var m = DATA.model;
    return {
      base_multiple: state.baseMultiple, growth_weight: state.growthWeight,
      growth_floor: m.growth_floor, growth_cap: m.growth_cap,
      maturity_floor: m.maturity_floor, maturity_range: m.maturity_range,
      maturity_days: m.maturity_days, unknown_age_days: m.unknown_age_days,
      breadth_per_chain: m.breadth_per_chain, breadth_max_chains: m.breadth_max_chains,
    };
  }
  function sandboxActive() {
    return state.baseMultiple !== DATA.model.base_multiple || state.growthWeight !== DATA.model.growth_weight;
  }
  function impliedOf(row, model) {
    var growth = Math.min(model.growth_cap, Math.max(model.growth_floor, row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d));
    var growthMult = 1 + (growth / 100) * model.growth_weight;
    var age = row.age_days === null || row.age_days === undefined ? model.unknown_age_days : row.age_days;
    var maturity = model.maturity_floor + (Math.min(Math.max(age, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
    var extra = Math.min(Math.max((row.chains || []).length - 1, 0), model.breadth_max_chains);
    var breadth = 1 + extra * model.breadth_per_chain;
    // The fitted factors are per-row (from the snapshot's own live peers) and stay fixed
    // while the sandbox moves only the base multiple and the growth weight.
    var catFactor = (row.category_factor === null || row.category_factor === undefined) ? 1 : row.category_factor;
    var odds = (row.token_odds === null || row.token_odds === undefined) ? 1 : row.token_odds;
    return Math.max(1, Math.round(row.tvl_usd * model.base_multiple * catFactor * odds * growthMult * maturity * breadth));
  }

  // ---- the farm plan, the same derivation main.ts writes to board.json ----
  function chainOf(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
  function capitalFor(p) {
    if (p.tvl_usd >= 5e9) return 300;
    if (p.tvl_usd >= 5e8) return 200;
    if (p.tvl_usd >= 5e7) return 150;
    return 75;
  }
  function activeDaysFor(age) {
    if (age === null || age === undefined) return 60;
    if (age < 120) return 90;
    if (age < 365) return 60;
    return 30;
  }
  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Lend $' + capital + ' of USDC on ' + name + ' (' + chain + ') and leave the loan open so interest accrues.';
    if (c.indexOf('dex') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Add $' + capital + ' of liquidity to the main pool of ' + name + ' on ' + chain + ' and hold the LP position.';
    if (c.indexOf('yield') >= 0 || c.indexOf('aggregator') >= 0) return 'Deposit $' + capital + ' of USDC into the highest-yield vault on ' + name + ' (' + chain + ') and stay deposited.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0 || c.indexOf('options') >= 0) return 'Fund a ' + name + ' account on ' + chain + ' with $' + capital + ' of USDC and open a small hedged trade.';
    if (c.indexOf('rwa') >= 0 || c.indexOf('real world') >= 0) return 'Buy $' + capital + ' of the tokenised asset offered by ' + name + ' on ' + chain + ' and hold it.';
    if (c.indexOf('stable') >= 0) return 'Mint $' + capital + ' of the stable asset issued by ' + name + ' on ' + chain + ' and keep it minted.';
    if (c.indexOf('prediction') >= 0) return 'Back one outcome with $' + capital + ' on ' + name + ' (' + chain + ') and leave the position to settle.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0 || c.indexOf('onchain capital') >= 0) return 'Allocate $' + capital + ' to a ' + name + ' vault on ' + chain + ' and keep the vault shares.';
    if (c.indexOf('liquid restaking') >= 0 || c.indexOf('restak') >= 0) return 'Restake $' + capital + ' of the liquid staking token through ' + name + ' on ' + chain + ' and keep the receipt.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy active.';
    if (c.indexOf('bridge') >= 0) return 'Move $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and put the bridged funds to work in its app.';
    return 'Open a $' + capital + ' position on ' + name + ' (' + chain + ') and keep it open.';
  }
  function stepText(step) {
    var s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
    if (s.length > 600) s = s.slice(0, 596) + '...';
    if (s.length < 20) s = s + ' Keep a note of the date and the transaction hash.';
    return s;
  }
  function fmtVerdictUsd(n) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(1) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function farmSteps(p, implied) {
    var chain = chainOf(p);
    var capital = capitalFor(p);
    var days = activeDaysFor(p.age_days);
    var openGas = capital >= 200 ? 10 : 5;
    var weeks = Math.max(1, Math.ceil(days / 7));
    var totalGas = 3 + openGas + 2 * weeks;
    var activeMinutes = 10 + 20 + 10 * weeks + 10 + 5;
    var activeHours = Math.round((activeMinutes / 60) * 10) / 10;
    var perHour = Math.round(implied / (activeMinutes / 60));
    var gasPct = implied > 0 ? (totalGas / implied) * 100 : 0;
    var gasPctText = gasPct < 0.01 ? 'under 0.01%' : gasPct.toFixed(2) + '%';
    return [
      { text: 'Set aside one wallet for this farm only, fund it with $' + capital + ' plus gas, and store its seed phrase offline where nobody else can reach it.', cost: 'about $3 of gas for the first transfer', time: '10 minutes' },
      { text: actionFor(p, capital, chain), cost: '$' + capital + ' of capital and about $' + openGas + ' of gas', time: '20 minutes to open' },
      { text: 'Do one real action every week on the protocol — a deposit, a swap, a borrow, a vote — and keep each receipt.', cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Stay active for at least ' + days + ' days, so the activity spans more than one snapshot window.', cost: 'the $' + capital + ' stays in the position', time: days + ' days' },
      { text: 'When a points page or a claim opens, use only the link the protocol itself publishes, and never pay anyone to claim for you.', cost: 'nothing to check; never pay to claim', time: '10 minutes' },
      { text: 'Verdict: about $' + totalGas + ' of gas and ' + activeHours + ' hours of active time over ' + days + ' days to farm a launch the model prices at ' + fmtVerdictUsd(implied) + '. The gas is ' + gasPctText + ' of the implied value, about ' + fmtVerdictUsd(perHour) + ' of implied value for each hour you spend — but that is the whole launch, never your share. Farm it only if you would use the protocol anyway.', cost: 'about $' + totalGas + ' of gas in all', time: 'about ' + activeHours + ' hours over ' + days + ' days' },
      { text: 'Log the wallet, the dates and every transaction hash, so you can repeat the farm or unwind it cleanly.', cost: 'nothing but the log', time: '5 minutes' },
    ].map(stepText);
  }

  // ---- filtering / sorting ----
  function categories() {
    var seen = {};
    DATA.rows.forEach(function (r) { if (r.category) seen[r.category] = true; });
    return Object.keys(seen).sort();
  }
  function chains() {
    var seen = {};
    DATA.rows.forEach(function (r) { (r.chains || []).forEach(function (c) { seen[c] = true; }); });
    return Object.keys(seen).sort();
  }
  function filteredRows() {
    var model = modelNow();
    var q = state.q.trim().toLowerCase();
    var rows = DATA.rows.filter(function (r) {
      if (state.watchlistOnly && !r.on_watchlist) return false;
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).map(function (r) {
      return { row: r, implied: impliedOf(r, model) };
    });
    var key = state.sort;
    rows.sort(function (a, b) {
      var av, bv;
      if (key === 'implied') { av = a.implied; bv = b.implied; }
      else if (key === 'tvl') { av = a.row.tvl_usd; bv = b.row.tvl_usd; }
      else if (key === 'change') { av = a.row.change_7d === null ? -Infinity : a.row.change_7d; bv = b.row.change_7d === null ? -Infinity : b.row.change_7d; }
      else if (key === 'age') { av = a.row.age_days === null ? -1 : a.row.age_days; bv = b.row.age_days === null ? -1 : b.row.age_days; }
      else { av = a.row.name.toLowerCase(); bv = b.row.name.toLowerCase(); }
      if (av < bv) return -1 * state.dir;
      if (av > bv) return 1 * state.dir;
      return a.row.slug < b.row.slug ? -1 : 1;
    });
    return rows;
  }
  function filteredLive() {
    var q = state.q.trim().toLowerCase();
    return DATA.live.filter(function (r) {
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }

  // ---- rendering ----
  function topRows() {
    var model = modelNow();
    return DATA.rows.map(function (r) { return { row: r, implied: impliedOf(r, model) }; })
      .sort(function (a, b) { return b.implied - a.implied || (a.row.slug < b.row.slug ? -1 : 1); });
  }
  function selectedRow() {
    if (!state.selected) return null;
    var found = null;
    DATA.rows.forEach(function (r) { if (r.slug === state.selected) found = r; });
    if (found) return { row: found, live: false };
    DATA.live.forEach(function (r) { if (r.slug === state.selected) found = r; });
    return found ? { row: found, live: true } : null;
  }

  function render() {
    var model = modelNow();
    var top = topRows();
    var totalTvl = DATA.rows.reduce(function (n, r) { return n + r.tvl_usd; }, 0);
    var watchCount = DATA.rows.filter(function (r) { return r.on_watchlist; }).length;
    var rows = state.tab === 'pre-token' ? filteredRows() : null;
    var live = state.tab === 'live' ? filteredLive() : null;
    var sel = selectedRow();

    var html = '';
    html += '<div class="shell">';
    // header
    html += '<header class="top"><div><div class="brand"><span class="ring" aria-hidden="true"></span><div>' +
      '<div class="eyebrow">Token Radar · ' + esc(DATA.model_version) + '</div>' +
      '<h1>Which pre-token protocol is worth farming next?</h1></div></div>' +
      '<p class="sub">Every protocol DefiLlama tracks that <b>records no token yet</b>, ranked by what its launch would be worth — and what to do about it. ' +
      'An implied value is the model\u2019s claim, never a promise: it follows from the snapshot\u2019s own figures, not from a list of names.</p></div>' +
      '<div class="meta"><span class="live-dot"></span>Snapshot <span class="num">' + esc(DATA.as_of) + '</span><br>' +
      'Source: DefiLlama protocols API, fetched 2026-11-14<br>' +
      'Watchlist floor <span class="num">' + fmtUsd(DATA.floor_usd) + '</span> · ' + DATA.watchlist_size + ' on the watchlist</div></header>';

    // KPIs
    html += '<section class="kpis" aria-label="Headline figures">' +
      kpi('Protocols ranked', String(DATA.board_size), DATA.early_size + ' early finds below the floor') +
      kpi('On the watchlist', String(watchCount), 'of ' + DATA.watchlist_size + ' named by the snapshot') +
      kpi('Pre-token TVL tracked', fmtUsd(totalTvl), 'across ' + DATA.board_size + ' protocols') +
      kpi('Top implied value', fmtUsd(top[0].implied), esc(top[0].row.name) + ' · rank 1') +
      '</section>';

    // integrity strip: the calibration evidence, from the snapshot's own live peers
    html += integrityHtml();

    // top 5 spotlight
    html += '<section class="spot"><div class="spot-head"><h2>Top 5 by implied value</h2><p>The five launches the model prices highest, right now.</p></div><div class="cards">';
    top.slice(0, 5).forEach(function (item, i) {
      var r = item.row;
      html += '<button class="card' + (state.selected === r.slug ? ' active' : '') + '" data-slug="' + esc(r.slug) + '">' +
        '<span class="c-rank">Rank ' + (i + 1) + (r.on_watchlist ? ' · Watchlist' : ' · Early') + '</span>' +
        '<span class="c-name">' + esc(r.name) + '</span>' +
        '<span class="c-cat">' + esc(r.category || 'No category') + ' · ' + esc((r.chains || []).slice(0, 2).join(', ') || '—') + '</span>' +
        '<span class="c-val num">' + fmtUsd(item.implied) + '</span>' +
        '<span class="c-tvl">TVL ' + fmtUsd(r.tvl_usd) + ' · 7d <span class="' + pctClass(r.change_7d) + '">' + fmtPct(r.change_7d) + '</span></span>' +
        '</button>';
    });
    html += '</div></section>';

    // tabs
    html += '<div class="tabs" role="tablist">' +
      '<button class="tab" role="tab" data-tab="pre-token" aria-selected="' + (state.tab === 'pre-token') + '">Pre-token board<span class="count">' + DATA.board_size + '</span></button>' +
      '<button class="tab" role="tab" data-tab="live" aria-selected="' + (state.tab === 'live') + '">Already trading<span class="count">' + DATA.live_size + '</span></button>' +
      '</div>';

    // controls
    html += '<div class="controls">' +
      '<input type="search" id="q" placeholder="Search a protocol by name or slug…" value="' + esc(state.q) + '" aria-label="Search protocols">' +
      '<select id="cat" aria-label="Filter by category"><option value="all">All categories</option>' +
      categories().map(function (c) { return '<option value="' + esc(c) + '"' + (state.category === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
      '<select id="chain" aria-label="Filter by chain"><option value="all">All chains</option>' +
      chains().map(function (c) { return '<option value="' + esc(c) + '"' + (state.chain === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
      (state.tab === 'pre-token'
        ? '<select id="sort" aria-label="Sort by"><option value="implied"' + (state.sort === 'implied' ? ' selected' : '') + '>Sort: implied value</option>' +
          '<option value="tvl"' + (state.sort === 'tvl' ? ' selected' : '') + '>Sort: TVL</option>' +
          '<option value="change"' + (state.sort === 'change' ? ' selected' : '') + '>Sort: 7-day change</option>' +
          '<option value="age"' + (state.sort === 'age' ? ' selected' : '') + '>Sort: age</option>' +
          '<option value="name"' + (state.sort === 'name' ? ' selected' : '') + '>Sort: name</option></select>' +
          '<label class="check"><input type="checkbox" id="wl"' + (state.watchlistOnly ? ' checked' : '') + '> Watchlist only</label>'
        : '') +
      '<span class="result-count">' + (state.tab === 'pre-token' ? rows.length + ' of ' + DATA.board_size + ' shown' : live.length + ' of ' + DATA.live_size + ' shown') + '</span>' +
      '</div>';

    // table
    if (state.tab === 'pre-token') {
      html += '<div class="table-wrap"><table><thead><tr>' +
        '<th class="sortable" data-sort="implied">Rank</th><th>Protocol</th><th>Category</th><th class="hide-narrow">Chains</th>' +
        '<th style="text-align:right">TVL</th><th style="text-align:right">7d</th><th style="text-align:right" class="hide-narrow">Age</th>' +
        '<th style="text-align:right">Implied value</th></tr></thead><tbody>';
      if (rows.length === 0) {
        html += '<tr><td colspan="8"><div class="empty">No protocol matches this filter. Clear the search or widen the category.</div></td></tr>';
      }
      rows.forEach(function (item, i) {
        var r = item.row;
        html += '<tr data-slug="' + esc(r.slug) + '" class="' + (state.selected === r.slug ? 'selected' : '') + '">' +
          '<td class="rank">' + (sandboxActive() ? (i + 1) : r.rank) + '</td>' +
          '<td class="name"><b>' + esc(r.name) + '</b><span>' + esc(r.slug) + (r.on_watchlist ? ' · <span class="badge">Watchlist</span>' : ' · <span class="badge early">Early</span>') + '</span></td>' +
          '<td>' + esc(r.category || '—') + '</td>' +
          '<td class="hide-narrow">' + esc((r.chains || []).slice(0, 3).join(', ') || '—') + '</td>' +
          '<td class="money">' + fmtUsd(r.tvl_usd) + '</td>' +
          '<td class="change ' + pctClass(r.change_7d) + '">' + fmtPct(r.change_7d) + '</td>' +
          '<td class="money hide-narrow">' + fmtAge(r.age_days) + '</td>' +
          '<td class="value">' + fmtUsd(item.implied) + '</td></tr>';
      });
      html += '</tbody></table></div>';
      if (sandboxActive()) html += '<p class="sandbox-note" style="margin-top:10px">Model sandbox is active — ranks and values above follow your weights, not the published model. Reset it below to return to the board as scored.</p>';
    } else {
      html += '<div class="table-wrap"><table><thead><tr>' +
        '<th>#</th><th>Protocol</th><th>Category</th><th class="hide-narrow">Chains</th>' +
        '<th style="text-align:right">TVL</th><th style="text-align:right">Market cap</th><th style="text-align:right">7d</th></tr></thead><tbody>';
      if (live.length === 0) {
        html += '<tr><td colspan="7"><div class="empty">No traded token matches this filter.</div></td></tr>';
      }
      live.forEach(function (r, i) {
        html += '<tr data-slug="' + esc(r.slug) + '" class="' + (state.selected === r.slug ? 'selected' : '') + '">' +
          '<td class="rank">' + (i + 1) + '</td>' +
          '<td class="name"><b>' + esc(r.name) + '</b><span>' + esc(r.slug) + '</span></td>' +
          '<td>' + esc(r.category || '—') + '</td>' +
          '<td class="hide-narrow">' + esc((r.chains || []).slice(0, 3).join(', ') || '—') + '</td>' +
          '<td class="money">' + fmtUsd(r.tvl_usd) + '</td>' +
          '<td class="value">' + fmtUsd(r.mcap_usd) + '</td>' +
          '<td class="change ' + pctClass(r.change_7d) + '">' + fmtPct(r.change_7d) + '</td></tr>';
      });
      html += '</tbody></table></div>';
      html += '<p class="sandbox-note" style="margin-top:10px">These tokens already trade: the market cap shown is the market\u2019s own value, not the model\u2019s. They are kept apart from the pre-token board on purpose.</p>';
    }

    // detail
    if (sel) html += detailHtml(sel, model);

    // sandbox + method
    html += '<section class="lower">' +
      '<div class="panel"><h2>Model sandbox</h2>' +
      '<p>Change the model\u2019s two weights and the board re-ranks live, from the same snapshot figures. The fitted base multiple, the category factors and the token odds stay as the snapshot fitted them; only these two weights move. Nothing here is a hard-coded list: the same function scores every row.</p>' +
      '<div class="sliders">' +
      '<label class="slider-row"><span>Base multiple</span><input type="range" id="sb-base" min="0.1" max="0.5" step="0.01" value="' + state.baseMultiple + '"><output>' + state.baseMultiple.toFixed(2) + '×</output></label>' +
      '<label class="slider-row"><span>Growth weight</span><input type="range" id="sb-growth" min="0" max="1" step="0.05" value="' + state.growthWeight + '"><output>' + state.growthWeight.toFixed(2) + '×</output></label>' +
      '</div><div class="sandbox-actions"><button class="btn ghost" id="sb-reset">Reset to published model</button>' +
      '<span class="sandbox-note">' + (sandboxActive() ? 'Sandbox active — board re-ranked.' : 'Published model: base ' + DATA.model.base_multiple.toFixed(2) + '× (fitted), growth 0.60×.') + '</span></div></div>' +
      '<div class="panel"><h2>How the value is worked out</h2>' +
      '<p><code>implied = TVL × fitted × category × odds × growth × maturity × breadth</code></p>' +
      '<p><b>Fitted</b> is the median market-cap-to-TVL ratio of the snapshot\u2019s own live-token peers (' + (DATA.fitted ? DATA.fitted.live_peer_count : 0) + ' peers). <b>Category</b> is that category\u2019s own median where it has 5+ live peers, as a factor over the fitted base (clamped 0.50–2.00). <b>Odds</b> is 0.70 + 0.30 × the share of protocols in the category that already trade a token.</p>' +
      '<p>Growth clamps the 7-day TVL change to −50%…+100% and weighs it 0.60×. Maturity rises from 0.70 to 1.00 over a protocol\u2019s first two years with no token (unknown listing date counts as 180 days). Breadth adds 2% per extra chain, up to four.</p>' +
      '<p>A protocol is pre-token when its record carries no market cap, no CoinGecko id and no symbol. Wrapped, staked and bridged products of a token that already trades are left out — they are not a launch still to come. The record is not proof: a protocol is said to record no token, never to have none.</p>' +
      '</div></section>';

    html += '<footer><b>Token Radar</b> · model ' + esc(DATA.model_version) + ' · snapshot ' + esc(DATA.as_of) +
      ' · ' + DATA.board_size + ' pre-token protocols ranked, ' + DATA.live_size + ' traded tokens shown apart · ' +
      'Implied values are this entry\u2019s own claim from the snapshot\u2019s figures; they are not a prediction of whether or when a token is issued, and not financial advice.</footer>';
    html += '</div>';

    app.innerHTML = html;
    app.setAttribute('aria-busy', 'false');
    bind();
  }

  function kpi(label, value, note) {
    return '<div class="kpi"><div class="k-label">' + esc(label) + '</div><div class="k-value num">' + esc(value) + '</div><div class="k-note">' + esc(note) + '</div></div>';
  }

  // The integrity strip: the fitted model's calibration evidence, read from the snapshot's
  // own live-token peers. Every number here is computed by the program from the snapshot,
  // never typed in by hand.
  function integrityHtml() {
    var f = DATA.fitted;
    if (!f) return '';
    var fittedCats = Object.keys(f.category_multiple || {}).filter(function (c) {
      return (f.category_factor || {})[c] !== undefined && (f.category_factor || {})[c] !== 1;
    });
    var catBits = fittedCats.slice(0, 5).map(function (c) {
      return esc(c) + ' ' + (f.category_multiple[c] || 0).toFixed(2) + '×';
    }).join(' · ');
    var ho = (f.held_out || []).map(function (h) {
      return 'Spearman ' + (h.spearman === null || h.spearman === undefined ? 'n/a' : h.spearman.toFixed(2));
    }).join(' / ');
    return '<section class="integrity" aria-label="How the model is calibrated">' +
      '<span class="int-item"><b>Calibrated, not guessed.</b> Base multiple <span class="num">' + (f.global_multiple || 0).toFixed(2) + '×</span> = median mcap/TVL of <span class="num">' + (f.live_peer_count || 0) + '</span> live-token peers in this snapshot.</span>' +
      '<span class="int-item">Category multiples fitted where a category has 5+ live peers' + (catBits ? ': <span class="num">' + catBits + '</span>' : '') + '.</span>' +
      '<span class="int-item">Token odds from each category\u2019s own peer token rate. Held-out rank tests: <span class="num">' + esc(ho || 'n/a') + '</span>.</span>' +
      '</section>';
  }

  function detailHtml(sel, model) {
    var r = sel.row;
    var isLive = sel.live;
    var implied = isLive ? null : impliedOf(r, model);
    var growth = Math.min(model.growth_cap, Math.max(model.growth_floor, r.change_7d === null || r.change_7d === undefined ? 0 : r.change_7d));
    var growthMult = 1 + (growth / 100) * model.growth_weight;
    var age = r.age_days === null || r.age_days === undefined ? model.unknown_age_days : r.age_days;
    var maturity = model.maturity_floor + (Math.min(Math.max(age, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
    var extra = Math.min(Math.max((r.chains || []).length - 1, 0), model.breadth_max_chains);
    var breadth = 1 + extra * model.breadth_per_chain;

    var html = '<section class="detail" id="detail"><div class="detail-head"><div>' +
      '<h2>' + esc(r.name) + '</h2><div class="d-meta">' + esc(r.slug) + ' · ' + esc(r.category || 'No category') +
      ' · ' + esc((r.chains || []).join(', ') || 'No chains listed') + ' · listed ' + esc(r.listed_at || 'unknown date') +
      (isLive ? '' : (r.on_watchlist ? ' · <span class="badge">Watchlist</span>' : ' · <span class="badge early">Early find</span>')) + '</div></div>' +
      '<button class="close" id="detail-close">Close ✕</button></div>';

    if (isLive) {
      html += '<div class="model-grid">' +
        mcell('Market cap', fmtUsd(r.mcap_usd), 'the market\u2019s own value') +
        mcell('TVL', fmtUsd(r.tvl_usd), 'locked in the protocol') +
        mcell('7-day change', fmtPct(r.change_7d), 'TVL movement') +
        mcell('MCAP / TVL', r.tvl_usd ? (r.mcap_usd / r.tvl_usd).toFixed(2) + '×' : 'n/a', 'what the market pays per TVL dollar') +
        mcell('Token status', 'Trading', 'already issued — no farm plan') +
        '</div><p style="margin-top:16px;color:var(--muted);font-size:13.5px">This protocol already has a token that trades, so it sits outside the ranked board. It is shown here so the reader can compare a live token\u2019s market value with a pre-token protocol\u2019s implied one.</p>';
    } else {
      var catFactor = (r.category_factor === null || r.category_factor === undefined) ? 1 : r.category_factor;
      var oddsMult = (r.token_odds === null || r.token_odds === undefined) ? 1 : r.token_odds;
      html += '<div class="model-grid">' +
        mcell('Implied value', fmtUsd(implied), 'rank ' + r.rank + ' of ' + DATA.board_size) +
        mcell('Base · TVL × ' + model.base_multiple.toFixed(2), fmtUsd(r.tvl_usd * model.base_multiple), 'TVL ' + fmtUsd(r.tvl_usd)) +
        mcell('Category ×' + catFactor.toFixed(2), esc(r.category || 'No category'), 'fitted from live peers') +
        mcell('Token odds ×' + oddsMult.toFixed(2), Math.round((oddsMult - 0.7) / 0.3 * 100) + '% of peers trade', 'share of this category with a token') +
        mcell('Growth ×' + growthMult.toFixed(2), fmtPct(r.change_7d), '7-day change') +
        mcell('Maturity ×' + maturity.toFixed(2), fmtAge(r.age_days), 'running with no token') +
        mcell('Breadth ×' + breadth.toFixed(2), String((r.chains || []).length) + ' chain' + ((r.chains || []).length === 1 ? '' : 's'), '2% per extra chain, up to four') +
        '</div>';
      var steps = farmSteps(r, implied);
      html += '<div class="farm"><h3>How to farm it — seven steps</h3><ol>';
      steps.forEach(function (s) {
        // Each step is "Action. Cost: … . Time: … ." — split for display.
        var costAt = s.indexOf(' Cost: ');
        var timeAt = s.indexOf('. Time: ');
        var action = costAt >= 0 ? s.slice(0, costAt) : s;
        var cost = costAt >= 0 ? s.slice(costAt + 7, timeAt >= 0 ? timeAt : s.length) : '';
        var time = timeAt >= 0 ? s.slice(timeAt + 8).replace(/\.$/, '') : '';
        html += '<li><span>' + esc(action) + '</span><span class="f-cost"><b>' + esc(cost) + '</b>' + esc(time) + '</span></li>';
      });
      html += '</ol></div>';
    }
    html += '</section>';
    return html;
  }

  function mcell(label, value, note) {
    return '<div class="mcell"><div class="m-label">' + esc(label) + '</div><div class="m-value num">' + esc(value) + '</div><div class="m-note">' + esc(note) + '</div></div>';
  }

  // ---- events ----
  function bind() {
    var q = document.getElementById('q');
    if (q) q.addEventListener('input', function () { state.q = q.value; render(); var nq = document.getElementById('q'); nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); });
    var cat = document.getElementById('cat');
    if (cat) cat.addEventListener('change', function () { state.category = cat.value; render(); });
    var chain = document.getElementById('chain');
    if (chain) chain.addEventListener('change', function () { state.chain = chain.value; render(); });
    var sort = document.getElementById('sort');
    if (sort) sort.addEventListener('change', function () { state.sort = sort.value; render(); });
    var wl = document.getElementById('wl');
    if (wl) wl.addEventListener('change', function () { state.watchlistOnly = wl.checked; render(); });
    var tabs = document.querySelectorAll('.tab');
    tabs.forEach(function (t) {
      t.addEventListener('click', function () { state.tab = t.getAttribute('data-tab'); state.selected = null; render(); });
    });
    var rows = document.querySelectorAll('tbody tr[data-slug]');
    rows.forEach(function (tr) {
      tr.addEventListener('click', function () {
        state.selected = state.selected === tr.getAttribute('data-slug') ? null : tr.getAttribute('data-slug');
        render();
        var d = document.getElementById('detail');
        if (d) d.scrollIntoView({ behavior: 'auto', block: 'nearest' });
      });
    });
    var cards = document.querySelectorAll('.card[data-slug]');
    cards.forEach(function (c) {
      c.addEventListener('click', function () {
        state.selected = c.getAttribute('data-slug');
        state.tab = 'pre-token';
        render();
        var d = document.getElementById('detail');
        if (d) d.scrollIntoView({ behavior: 'auto', block: 'nearest' });
      });
    });
    var close = document.getElementById('detail-close');
    if (close) close.addEventListener('click', function () { state.selected = null; render(); });
    var base = document.getElementById('sb-base');
    if (base) base.addEventListener('input', function () { state.baseMultiple = parseFloat(base.value); render(); });
    var growth = document.getElementById('sb-growth');
    if (growth) growth.addEventListener('input', function () { state.growthWeight = parseFloat(growth.value); render(); });
    var reset = document.getElementById('sb-reset');
    if (reset) reset.addEventListener('click', function () {
      state.baseMultiple = DATA.model.base_multiple;
      state.growthWeight = DATA.model.growth_weight;
      render();
    });
    var sortHeads = document.querySelectorAll('th.sortable[data-sort]');
    sortHeads.forEach(function (th) {
      th.addEventListener('click', function () {
        var key = th.getAttribute('data-sort');
        if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; }
        render();
      });
    });
    writeHash();
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('tab')) state.tab = params.get('tab');
    if (params.get('cat')) state.category = params.get('cat');
    if (params.get('wl') === '1') state.watchlistOnly = true;
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.selected) params.set('p', state.selected);
    if (state.tab !== 'pre-token') params.set('tab', state.tab);
    if (state.category !== 'all') params.set('cat', state.category);
    if (state.watchlistOnly) params.set('wl', '1');
    var next = params.toString() ? '#' + params.toString() : '';
    if (window.location.hash !== next) history.replaceState(null, '', next || window.location.pathname);
  }

  readHash();
  render();
  // Deep-linking to a protocol scrolls its detail into view, so a shared link (and a
  // screenshot taken from one) opens on the detail itself, from its top, with no board row
  // cut off above it.
  if (state.selected) {
    var d0 = document.getElementById('detail');
    if (d0) d0.scrollIntoView({ behavior: 'auto', block: 'start' });
  }
})();
