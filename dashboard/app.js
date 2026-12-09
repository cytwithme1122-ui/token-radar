// Token Radar's dashboard. It reads window.RADAR (written beside dashboard/
// by main.ts) and renders the ranked board, a filterable table, a per-protocol
// detail view with the model's own inputs and the protocol's farm plan, the
// live-token benchmark, the set-aside list and the method. No network: every
// byte it shows is in data.js. The farm plan and the implied value are the
// same derivation main.ts writes to board.json: category, chains, TVL and age
// decide the action, the capital, the hold and every cost and time. No name
// is special-cased, and the page recomputes each row's implied value from the
// snapshot figures and checks it against the number board.json carries.
(function () {
  'use strict';

  var DATA = window.RADAR;
  var app = document.getElementById('app');
  if (!DATA || !app) return;

  var state = { tab: 'board', q: '', category: 'all', chain: 'all', scope: 'all', sort: 'implied', dir: -1, slug: null };

  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function fmtFull(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return n.toFixed(2) + 'x';
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // --- the model, as the page recomputes it ---
  function impliedOf(row) {
    var m = DATA.model;
    var growth = Math.min(m.growth_cap, Math.max(m.growth_floor, row.change_7d === null || row.change_7d === undefined ? 0 : row.change_7d));
    var growthMult = 1 + (growth / 100) * m.growth_weight;
    var age = row.age_days === null || row.age_days === undefined ? m.unknown_age_days : row.age_days;
    var maturity = m.maturity_floor + (Math.min(Math.max(age, 0), m.maturity_days) / m.maturity_days) * m.maturity_range;
    return Math.max(1, Math.round(row.tvl_usd * row.category_multiple * growthMult * maturity));
  }

  // --- the farm plan, the same derivation as board.json ---
  function chainOf(p) { return p.chains && p.chains.length > 0 ? p.chains[0] : 'its main chain'; }
  function capitalFor(p) {
    if (p.tvl_usd >= 5e9) return 250;
    if (p.tvl_usd >= 1e9) return 150;
    if (p.tvl_usd >= 1e8) return 100;
    return 50;
  }
  function holdDaysFor(age) {
    if (age === null || age === undefined) return 30;
    if (age < 180) return 60;
    if (age < 365) return 45;
    return 30;
  }
  function actionFor(p, capital, chain) {
    var c = (p.category || '').toLowerCase();
    var name = p.name;
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'Supply $' + capital + ' of USDC to ' + name + ' on ' + chain + ' and keep the position open.';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Provide $' + capital + ' of liquidity to ' + name + "'s main pool on " + chain + ' and keep the position open.';
    if (c.indexOf('bridge') >= 0) return 'Bridge $' + capital + ' of USDC to ' + chain + ' through ' + name + ' and use the bridged funds in its app.';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return "Stake $" + capital + " of the chain's staking asset through " + name + ' and keep the receipt.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Deposit $' + capital + ' of USDC as margin on ' + name + ' and open one small hedge.';
    if (c.indexOf('prediction') >= 0) return 'Fund $' + capital + ' and place one market position on ' + name + '.';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'Deposit $' + capital + ' into a ' + name + ' vault on ' + chain + ' and keep the shares.';
    if (c.indexOf('stable') >= 0) return 'Mint or deposit $' + capital + ' of the stable asset through ' + name + ' on ' + chain + '.';
    if (c.indexOf('rwa') >= 0) return "Mint $" + capital + " of the protocol's yield asset on " + chain + ' and hold it.';
    if (c.indexOf('insurance') >= 0) return 'Buy $' + capital + ' of cover from ' + name + ' on ' + chain + ' and keep the policy.';
    return 'Deposit $' + capital + ' of USDC into ' + name + ' on ' + chain + ' and keep the position open.';
  }
  function weeklyActionFor(p) {
    var c = (p.category || '').toLowerCase();
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'supplying more or borrowing against the deposit';
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'adding liquidity or swapping in the pool';
    if (c.indexOf('bridge') >= 0) return 'bridging again or using the bridged funds in its app';
    if (c.indexOf('staking') >= 0 || c.indexOf('restak') >= 0) return 'adding to the stake';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'adjusting the hedge or topping up margin';
    if (c.indexOf('prediction') >= 0) return 'placing another market position';
    if (c.indexOf('curator') >= 0 || c.indexOf('allocator') >= 0) return 'adding to the vault position';
    if (c.indexOf('stable') >= 0) return 'minting or depositing more of the stable asset';
    if (c.indexOf('rwa') >= 0) return 'holding the yield asset';
    if (c.indexOf('insurance') >= 0) return 'renewing or topping up the cover';
    return 'a deposit, a borrow, a swap or a vote';
  }
  function riskFor(p) {
    var c = (p.category || '').toLowerCase();
    if (c.indexOf('dex') >= 0 || c.indexOf('yield') >= 0 || c.indexOf('leveraged farm') >= 0) return 'Liquidity can lose value to impermanent loss if prices move apart, and a leveraged position can be liquidated.';
    if (c.indexOf('lend') >= 0 || c.indexOf('cdp') >= 0 || c.indexOf('collateral') >= 0) return 'A borrow against the deposit can be liquidated if collateral falls, and supplied assets carry smart-contract risk.';
    if (c.indexOf('perpetual') >= 0 || c.indexOf('derivative') >= 0) return 'Leveraged margin can be liquidated in full on a sharp move, so size the position small.';
    if (c.indexOf('bridge') >= 0) return 'Bridged funds depend on the bridge contract and the destination chain, and a bridge can halt withdrawals.';
    if (c.indexOf('stable') >= 0) return 'A stable asset can depeg, and its backing is only as good as the issuer reports.';
    if (c.indexOf('rwa') >= 0) return 'A real-world asset depends on its off-chain issuer and custodian, which the chain cannot verify.';
    if (c.indexOf('insurance') >= 0) return 'Cover pays only on the policy terms, and a claim can be denied or delayed.';
    return 'Deposited funds carry smart-contract risk, and a token launch is never guaranteed.';
  }
  function farmSteps(p) {
    var chain = chainOf(p);
    var capital = capitalFor(p);
    var hold = holdDaysFor(p.age_days);
    var steps = [
      { text: 'Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', cost: 'under $3 of gas for the first transaction', time: '5 minutes' },
      { text: actionFor(p, capital, chain), cost: '$' + capital + ' of capital and about $' + (capital >= 150 ? 8 : 4) + ' of gas', time: '15 minutes to set up' },
      { text: 'Make one qualifying action each week, such as ' + weeklyActionFor(p) + '.', cost: 'about $2 of gas a week', time: '10 minutes a week' },
      { text: 'Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', cost: 'the $' + capital + ' stays in the position', time: hold + ' days' },
      { text: 'Know the risk before you size the position. ' + riskFor(p), cost: 'nothing to read, everything to lose if ignored', time: '5 minutes' },
      { text: "Check the protocol's own site for any points or rewards programme (the snapshot does not say whether one exists), and claim only from a link the protocol itself publishes.", cost: 'no fee to check, and never pay to claim', time: '10 minutes' },
      { text: 'Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.', cost: 'nothing but the log', time: '5 minutes' },
    ];
    return steps.map(function (s) {
      var t = s.text + ' Cost: ' + s.cost + '. Time: ' + s.time + '.';
      if (t.length > 600) t = t.slice(0, 596) + '...';
      return { text: s.text, cost: s.cost, time: s.time, full: t };
    });
  }

  // --- routing ---
  function readHash() {
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('?');
    var path = parts[0] || 'board';
    var q = {};
    if (parts[1]) parts[1].split('&').forEach(function (kv) {
      var p = kv.split('=');
      if (p[0]) q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
    });
    if (path.indexOf('detail/') === 0) { state.tab = 'detail'; state.slug = path.slice(7); }
    else if (path === 'live' || path === 'setaside' || path === 'method') { state.tab = path; state.slug = null; }
    else { state.tab = 'board'; state.slug = null; }
    if (q.q !== undefined) state.q = q.q;
    if (q.cat !== undefined) state.category = q.cat;
    if (q.chain !== undefined) state.chain = q.chain;
    if (q.scope !== undefined) state.scope = q.scope;
    if (q.sort !== undefined) state.sort = q.sort;
  }
  function writeHash() {
    var path = state.tab === 'detail' ? 'detail/' + (state.slug || '') : state.tab;
    var qs = [];
    if (state.tab === 'board') {
      if (state.q) qs.push('q=' + encodeURIComponent(state.q));
      if (state.category !== 'all') qs.push('cat=' + encodeURIComponent(state.category));
      if (state.chain !== 'all') qs.push('chain=' + encodeURIComponent(state.chain));
      if (state.scope !== 'all') qs.push('scope=' + state.scope);
      if (state.sort !== 'implied') qs.push('sort=' + state.sort);
    }
    var h = '#/' + path + (qs.length ? '?' + qs.join('&') : '');
    if (location.hash !== h) history.replaceState(null, '', h);
  }

  // --- filtering / sorting ---
  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.scope === 'watchlist' && !r.on_watchlist) return false;
      if (state.scope === 'early' && r.on_watchlist) return false;
      if (state.category !== 'all' && (r.category || 'Other') !== state.category) return false;
      if (state.chain !== 'all' && !(r.chains || []).some(function (c) { return c === state.chain; })) return false;
      if (q && (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var d = 0;
      if (key === 'implied') d = a.implied_value_usd - b.implied_value_usd;
      else if (key === 'tvl') d = a.tvl_usd - b.tvl_usd;
      else if (key === 'change') d = (a.change_7d === null ? -1e9 : a.change_7d) - (b.change_7d === null ? -1e9 : b.change_7d);
      else if (key === 'age') d = (a.age_days === null ? -1 : a.age_days) - (b.age_days === null ? -1 : b.age_days);
      else if (key === 'name') d = a.name.localeCompare(b.name);
      if (d === 0) d = a.rank - b.rank;
      return d * state.dir;
    });
  }

  // --- shared chrome ---
  function header() {
    var prov = document.getElementById('prov');
    if (prov) prov.innerHTML = 'Snapshot <b>' + esc(DATA.as_of) + '</b> &middot; ' + esc(DATA.source) + '<br>Watchlist floor <b>' + fmtUsd(DATA.floor_usd) + '</b> &middot; model <b>' + esc(DATA.model_version) + '</b>';
    var foot = document.getElementById('foot');
    if (foot) foot.textContent = 'Token Radar reads one sealed snapshot (' + DATA.source + ', ' + DATA.as_of + ') and nothing else. "Records no token" means the snapshot records none: a protocol on this board may still have a token its DefiLlama record does not carry. No token launch is promised or predicted here; an implied value is this radar\u2019s own claim from the snapshot\u2019s figures, never a guarantee. Farm plans tell you how to use a protocol, not that it will pay you. This page makes no network requests.';
  }
  function kpis() {
    var top = DATA.rows[0];
    var k = el('div', { class: 'kpis' },
      el('div', { class: 'kpi' }, el('div', { class: 'k' }, 'Ranked protocols'), el('div', { class: 'v' }, String(DATA.board_size)), el('div', { class: 's' }, DATA.watchlist_size + ' watchlist + ' + DATA.early_size + ' early')),
      el('div', { class: 'kpi' }, el('div', { class: 'k' }, 'Top implied value'), el('div', { class: 'v' }, fmtUsd(top ? top.implied_value_usd : 0)), el('div', { class: 's' }, top ? top.name + ' · rank 1' : '')),
      el('div', { class: 'kpi' }, el('div', { class: 'k' }, 'Median live multiple'), el('div', { class: 'v' }, fmtMult(DATA.global_multiple)), el('div', { class: 's' }, 'market cap / TVL across live tokens')),
      el('div', { class: 'kpi' }, el('div', { class: 'k' }, 'Set aside'), el('div', { class: 'v' }, String(DATA.set_aside_total)), el('div', { class: 's' }, 'pre-token but wrapped, staked or bridged')));
    return k;
  }
  function tabs() {
    function tab(id, label) {
      return el('button', { type: 'button', class: 'tab', 'aria-pressed': state.tab === id ? 'true' : 'false', text: label, onclick: function () { state.tab = id; state.slug = null; writeHash(); render(); } });
    }
    return el('div', { class: 'tabs', role: 'tablist' },
      tab('board', 'Board · ' + DATA.board_size),
      tab('live', 'Live benchmarks · ' + DATA.live_size),
      tab('setaside', 'Set aside · ' + DATA.set_aside_total),
      tab('method', 'Method'));
  }
  function changeBadge(r) {
    var v = r.change_7d;
    if (v === null || v === undefined) return el('span', { class: 'flat' }, 'n/a');
    return el('span', { class: v > 0 ? 'up' : v < 0 ? 'down' : 'flat' }, fmtPct(v));
  }

  // --- board tab ---
  function controls() {
    var cats = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.reduce(function (a, r) { return a.concat(r.chains || []); }, []))).sort();
    var wrap = el('div', { class: 'controls' });
    var search = el('input', { type: 'search', placeholder: 'Search name, slug or category\u2026', value: state.q, 'aria-label': 'Search protocols' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    wrap.appendChild(search);
    function select(label, value, options, on) {
      var lab = el('label', null, label + ' ');
      var sel = el('select', { 'aria-label': label });
      options.forEach(function (o) {
        sel.appendChild(el('option', { value: o[0], text: o[1], selected: o[0] === value ? 'selected' : null }));
      });
      sel.addEventListener('change', function () { on(sel.value); writeHash(); render(); });
      lab.appendChild(sel);
      return lab;
    }
    wrap.appendChild(select('Category', state.category, [['all', 'All categories']].concat(cats.map(function (c) { return [c, c]; })), function (v) { state.category = v; }));
    wrap.appendChild(select('Chain', state.chain, [['all', 'All chains']].concat(chains.map(function (c) { return [c, c]; })), function (v) { state.chain = v; }));
    wrap.appendChild(select('Scope', state.scope, [['all', 'All ' + DATA.board_size], ['watchlist', 'Watchlist only'], ['early', 'Early only']], function (v) { state.scope = v; }));
    wrap.appendChild(select('Sort', state.sort, [['implied', 'Implied value'], ['tvl', 'TVL'], ['change', '7-day change'], ['age', 'Age'], ['name', 'Name']], function (v) { state.sort = v; state.dir = v === 'name' ? 1 : -1; }));
    return wrap;
  }
  function sortHeader(key, label, cls) {
    var b = el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = key === 'name' ? 1 : -1; } writeHash(); render(); } },
      label + (state.sort === key ? (state.dir < 0 ? ' \u25bc' : ' \u25b2') : ''));
    return el('th', { class: cls || '' }, b);
  }
  function boardTable() {
    var list = sortedRows(filteredRows());
    var frag = document.createDocumentFragment();
    frag.appendChild(el('p', { class: 'count', html: 'Showing <b>' + list.length + '</b> of <b>' + DATA.board_size + '</b> ranked protocols &middot; <b>' + DATA.watchlist_size + '</b> watchlist &middot; <b>' + DATA.early_size + '</b> early &middot; click any row for its detail view and farm plan.' }));
    if (!list.length) {
      var empty = el('div', { class: 'empty' }, el('h2', { text: 'No protocol matches that filter' }), el('p', { text: 'Try a different category, chain or search.' }));
      empty.appendChild(el('button', { class: 'btn primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.scope = 'all'; writeHash(); render(); } }));
      frag.appendChild(empty);
      return frag;
    }
    var table = el('table');
    var head = el('thead', null, el('tr', null,
      sortHeader('implied', '#'),
      sortHeader('name', 'Protocol'),
      el('th', { text: 'Category', class: 'hide-m' }),
      el('th', { text: 'Chains', class: 'hide-m' }),
      sortHeader('tvl', 'TVL', 'num'),
      sortHeader('change', '7d', 'num'),
      sortHeader('implied', 'Implied value', 'num'),
      el('th', { text: 'x TVL', class: 'num hide-m' })));
    table.appendChild(head);
    var body = el('tbody');
    list.forEach(function (r) {
      var tr = el('tr', { onclick: function () { state.tab = 'detail'; state.slug = r.slug; writeHash(); render(); window.scrollTo(0, 0); } });
      tr.appendChild(el('td', { class: 'rank' }, String(r.rank)));
      var nameTd = el('td');
      nameTd.appendChild(el('div', { class: 'name' }, r.name));
      nameTd.appendChild(el('div', { class: 'sub' }, r.slug + (r.on_watchlist ? ' · watchlist' : ' · early')));
      tr.appendChild(nameTd);
      tr.appendChild(el('td', { class: 'hide-m', text: r.category || 'Other' }));
      tr.appendChild(el('td', { class: 'hide-m', text: (r.chains || []).slice(0, 3).join(', ') + ((r.chains || []).length > 3 ? ' +' + ((r.chains || []).length - 3) : '') }));
      tr.appendChild(el('td', { class: 'num' }, fmtUsd(r.tvl_usd)));
      var ch = el('td', { class: 'num' }); ch.appendChild(changeBadge(r)); tr.appendChild(ch);
      tr.appendChild(el('td', { class: 'num' }, fmtUsd(r.implied_value_usd)));
      tr.appendChild(el('td', { class: 'num hide-m' }, fmtMult(r.category_multiple)));
      body.appendChild(tr);
    });
    table.appendChild(body);
    frag.appendChild(table);
    return frag;
  }

  // --- detail view ---
  function detailView() {
    var r = null;
    for (var i = 0; i < DATA.rows.length; i++) if (DATA.rows[i].slug === state.slug) { r = DATA.rows[i]; break; }
    if (!r) return el('div', { class: 'empty' }, el('h2', { text: 'Protocol not found' }), el('p', { text: 'That slug is not on this board.' }));
    var wrap = document.createDocumentFragment();
    wrap.appendChild(el('button', { class: 'back', type: 'button', text: '\u2190 Back to the board', onclick: function () { state.tab = 'board'; state.slug = null; writeHash(); render(); } }));
    var d = el('div', { class: 'detail' });
    var h1 = el('h1', null, r.name + ' ');
    h1.appendChild(el('span', { class: 'badge ' + (r.on_watchlist ? 'wl' : 'early'), text: r.on_watchlist ? 'Watchlist' : 'Early radar' }));
    d.appendChild(h1);
    d.appendChild(el('div', { class: 'meta' }, 'Rank #' + r.rank + ' of ' + DATA.board_size + ' · ' + (r.category || 'Other') + ' · ' + (r.chains || []).join(', ') + ' · slug ' + r.slug + ' · tracked since ' + (r.listed_at || 'unknown date')));
    var ev = el('div', { class: 'ev' });
    ev.appendChild(el('div', null, el('div', { class: 'k' }, 'Implied value'), el('div', { class: 'v' }, fmtUsd(r.implied_value_usd)), el('div', { class: 's' }, 'if it launched at the market multiple')));
    ev.appendChild(el('div', null, el('div', { class: 'k' }, 'TVL'), el('div', { class: 'v' }, fmtUsd(r.tvl_usd)), el('div', { class: 's' }, '7-day change ' + fmtPct(r.change_7d))));
    ev.appendChild(el('div', null, el('div', { class: 'k' }, 'Age with no token'), el('div', { class: 'v' }, fmtAge(r.age_days)), el('div', { class: 's' }, 'tracked since ' + (r.listed_at || 'unknown'))));
    ev.appendChild(el('div', null, el('div', { class: 'k' }, 'Token status'), el('div', { class: 'v' }, 'Pre-token'), el('div', { class: 's' }, 'snapshot records no token')));
    d.appendChild(ev);
    // model breakdown
    d.appendChild(el('h2', { text: 'How the value is worked out' }));
    var m = DATA.model;
    var growth = Math.min(m.growth_cap, Math.max(m.growth_floor, r.change_7d === null ? 0 : r.change_7d));
    var growthMult = 1 + (growth / 100) * m.growth_weight;
    var ageFull = r.age_days === null || r.age_days === undefined ? m.unknown_age_days : r.age_days;
    var maturityMult = m.maturity_floor + (Math.min(Math.max(ageFull, 0), m.maturity_days) / m.maturity_days) * m.maturity_range;
    var base = r.tvl_usd * r.category_multiple;
    var afterGrowth = base * growthMult;
    var recomputed = impliedOf(r);
    // One value, everywhere: the board, this detail view and board.json all
    // carry r.implied_value_usd. The page recomputes it from the same
    // full-precision multiple board.json stores (not a rounded display
    // multiple) and the same raw inputs, so the recomputed number is the
    // board's number, not a second estimate. There is no assumption control
    // on this page: a re-estimate would only ever be shown if the reader
    // changed an assumption, and nothing here lets them. If the recompute
    // ever disagreed, the page says so instead of showing two values.
    var match = recomputed === r.implied_value_usd;
    var math = el('table', { class: 'math' });
    function mrow(label, value) { var tr = el('tr'); tr.appendChild(el('td', { text: label })); tr.appendChild(el('td', { text: value })); math.appendChild(tr); }
    mrow('TVL ' + fmtFull(r.tvl_usd) + ' \u00d7 ' + (r.category || 'Other') + ' market multiple ' + fmtMult(r.category_multiple), fmtFull(base));
    mrow('7-day change ' + fmtPct(r.change_7d) + ' (clamped to ' + fmtPct(growth) + ') \u00d7 growth ' + growthMult.toFixed(2), fmtFull(afterGrowth));
    mrow('Age ' + fmtAge(r.age_days) + ' \u00d7 maturity ' + maturityMult.toFixed(2), fmtFull(recomputed));
    mrow('Implied launch value (page recomputes the same inputs ' + (match ? '\u2014 identical to board.json' : '\u2014 differs from board.json by ' + fmtFull(Math.abs(recomputed - r.implied_value_usd))) + ')', fmtFull(r.implied_value_usd));
    d.appendChild(math);
    d.appendChild(el('p', { class: 'note', text: 'The ' + (r.category || 'Other') + ' multiple is the median market-cap / TVL of the live-token ' + (r.category || 'Other') + ' protocols in this same snapshot' + (DATA.multiples.some(function (x) { return x.category === (r.category || 'Other'); }) ? '' : ' (too few live in this category, so the global median ' + fmtMult(DATA.global_multiple) + ' is used)') + '. Growth is clamped to \u221260%..\u002b120% and counts half; maturity runs 0.60 for a new protocol to 1.00 after three years.' }));
    // farm plan
    d.appendChild(el('h2', { text: 'Farm plan \u2014 what to do, what it costs, how long it takes' }));
    var steps = farmSteps(r);
    var ol = el('ol', { class: 'steps' });
    steps.forEach(function (s) {
      var li = el('li');
      var body = el('div');
      body.appendChild(el('div', { text: s.text }));
      body.appendChild(el('div', { class: 'ct', html: 'Cost: <b>' + esc(s.cost) + '</b> &middot; Time: <b>' + esc(s.time) + '</b>' }));
      li.appendChild(body);
      ol.appendChild(li);
    });
    d.appendChild(ol);
    // comparables
    var same = DATA.live.filter(function (l) { return (l.category || 'Other') === (r.category || 'Other'); }).slice(0, 5);
    var comps = same.length ? same : DATA.live.slice(0, 5);
    d.appendChild(el('h2', { text: same.length ? 'Live ' + (r.category || 'Other') + ' protocols the multiple comes from' : 'Live protocols for comparison' }));
    var ct = el('table');
    ct.appendChild(el('thead', null, el('tr', null, el('th', { text: 'Protocol' }), el('th', { text: 'Market cap', class: 'num' }), el('th', { text: 'TVL', class: 'num' }), el('th', { text: 'Multiple', class: 'num' }))));
    var cb = el('tbody');
    comps.forEach(function (l) {
      var tr = el('tr');
      tr.appendChild(el('td', { text: l.name }));
      tr.appendChild(el('td', { class: 'num' }, fmtUsd(l.mcap_usd)));
      tr.appendChild(el('td', { class: 'num' }, fmtUsd(l.tvl_usd)));
      tr.appendChild(el('td', { class: 'num' }, fmtMult(l.multiple)));
      cb.appendChild(tr);
    });
    ct.appendChild(cb);
    d.appendChild(ct);
    d.appendChild(el('h2', { text: 'Read this before you farm it' }));
    d.appendChild(el('div', { class: 'warn', html: '<b>No token has been announced.</b> This protocol records no token in the snapshot, which is not proof it has none and not a promise it will issue one. A launch may never happen, and an implied value is a model\u2019s claim, not a price. Never pay anyone to claim an airdrop, and never send funds to an address a social post gives you.' }));
    wrap.appendChild(d);
    return wrap;
  }

  // --- live benchmarks ---
  function liveView() {
    var frag = document.createDocumentFragment();
    frag.appendChild(el('p', { class: 'count', html: 'The market\u2019s own values: the <b>' + DATA.live_size + '</b> largest live-token protocols by market cap. The board never mixes these into the ranking \u2014 a token that already trades is not a launch to come. Their market-cap / TVL ratios set each category\u2019s multiple.' }));
    var table = el('table');
    table.appendChild(el('thead', null, el('tr', null, el('th', { text: 'Protocol' }), el('th', { text: 'Category', class: 'hide-m' }), el('th', { text: 'Market cap', class: 'num' }), el('th', { text: 'TVL', class: 'num' }), el('th', { text: 'Multiple', class: 'num' }), el('th', { text: '7d', class: 'num' }))));
    var body = el('tbody');
    DATA.live.forEach(function (l) {
      var tr = el('tr');
      tr.appendChild(el('td', null, el('div', { class: 'name' }, l.name), el('div', { class: 'sub' }, l.slug)));
      tr.appendChild(el('td', { class: 'hide-m', text: l.category || 'Other' }));
      tr.appendChild(el('td', { class: 'num' }, fmtUsd(l.mcap_usd)));
      tr.appendChild(el('td', { class: 'num' }, fmtUsd(l.tvl_usd)));
      tr.appendChild(el('td', { class: 'num' }, fmtMult(l.multiple)));
      var ch = el('td', { class: 'num' }); ch.appendChild(changeBadge(l)); tr.appendChild(ch);
      body.appendChild(tr);
    });
    table.appendChild(body);
    frag.appendChild(table);
    return frag;
  }

  // --- set aside ---
  function setAsideView() {
    var frag = document.createDocumentFragment();
    frag.appendChild(el('p', { class: 'count', html: '<b>' + DATA.set_aside_total + '</b> protocols record no token but are <b>not ranked</b>: each is a wrapped, staked or bridged product of a token that already trades, a versioned pool, an exchange product, or a protocol above the floor that the house watchlist leaves out (DefiLlama records it as a product of another protocol). Showing the top <b>' + DATA.set_aside_size + '</b> by TVL. A wrapped token is not a launch waiting to happen.' }));
    var table = el('table');
    table.appendChild(el('thead', null, el('tr', null, el('th', { text: 'Protocol' }), el('th', { text: 'Category', class: 'hide-m' }), el('th', { text: 'TVL', class: 'num' }), el('th', { text: 'Why it is set aside' }))));
    var body = el('tbody');
    DATA.set_aside.forEach(function (s) {
      var tr = el('tr');
      tr.appendChild(el('td', null, el('div', { class: 'name' }, s.name), el('div', { class: 'sub' }, s.slug)));
      tr.appendChild(el('td', { class: 'hide-m', text: s.category || 'Other' }));
      tr.appendChild(el('td', { class: 'num' }, fmtUsd(s.tvl_usd)));
      tr.appendChild(el('td', { text: s.reason }));
      body.appendChild(tr);
    });
    table.appendChild(body);
    frag.appendChild(table);
    return frag;
  }

  // --- method ---
  function methodView() {
    var frag = document.createDocumentFragment();
    var box = el('div', { class: 'detail method' });
    box.appendChild(el('h1', { text: 'Method — radar-2' }));
    box.appendChild(el('p', { text: 'This radar reads one sealed snapshot of every protocol DefiLlama tracks (' + DATA.source + ', ' + DATA.as_of + '), ' + DATA.protocol_count + ' protocols at or above $5M of TVL. It ranks ' + DATA.board_size + ' of them: the ' + DATA.watchlist_size + ' on the watchlist (TVL at or above the $50M floor, no token recorded, not a wrapped or staked product) plus ' + DATA.early_size + ' rankable pre-token protocols below the floor. Nothing is ranked from a hardcoded list of names.' }));
    box.appendChild(el('h2', { text: 'The formula' }));
    box.appendChild(el('div', { class: 'formula', html: 'implied value = TVL &times; <code>category multiple</code> &times; <code>growth multiplier</code> &times; <code>maturity multiplier</code><br>growth multiplier = 1 + clamp(7-day change, \u221260%, +120%) &times; 0.5<br>maturity multiplier = 0.60 + min(age, 1095 days) / 1095 &times; 0.40 (age unknown: 365 days)' }));
    box.appendChild(el('p', { text: 'The category multiple is the median market-cap / TVL of the live-token protocols in that category in this same snapshot, when at least 3 of them report both figures; otherwise the global median of ' + fmtMult(DATA.global_multiple) + ' is used. Every multiple is clamped to 0.05\u20131.50 so one outlier cannot set the price. Live markets value a DEX and a lender differently \u2014 in this snapshot live Dexs trade at a median 0.34\u00d7 TVL and live Lending at 0.13\u00d7 \u2014 and the model lets that difference speak instead of pretending every TVL dollar is worth the same.' }));
    box.appendChild(el('h2', { text: 'Category multiples from this snapshot' }));
    var t = el('table');
    t.appendChild(el('thead', null, el('tr', null, el('th', { text: 'Category' }), el('th', { text: 'Multiple', class: 'num' }), el('th', { text: 'Live protocols', class: 'num' }), el('th', { text: 'Source' }))));
    var tb = el('tbody');
    DATA.multiples.forEach(function (x) {
      var tr = el('tr');
      tr.appendChild(el('td', { text: x.category }));
      tr.appendChild(el('td', { class: 'num' }, fmtMult(x.multiple)));
      tr.appendChild(el('td', { class: 'num' }, String(x.live_count)));
      tr.appendChild(el('td', { text: x.from_global ? 'global median' : 'category median' }));
      tb.appendChild(tr);
    });
    var gr = el('tr');
    gr.appendChild(el('td', { text: 'Global median (fallback)' }));
    gr.appendChild(el('td', { class: 'num' }, fmtMult(DATA.global_multiple)));
    gr.appendChild(el('td', { class: 'num' }, String(DATA.global_live_count)));
    gr.appendChild(el('td', { text: 'all live tokens' }));
    tb.appendChild(gr);
    t.appendChild(tb);
    box.appendChild(t);
    box.appendChild(el('h2', { text: 'What is ranked, and what is set aside' }));
    box.appendChild(el('p', { text: 'Rankable means the snapshot records no token (no market cap, no CoinGecko id, no symbol) and the protocol is not a wrapped, staked or bridged product of a token that already trades: its category is not Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking, Restaked BTC or CEX, its name carries no whole word \u201cwrapped\u201d, \u201cstaked\u201d or \u201cstaking\u201d, it does not begin with an exchange\u2019s name, and it does not end in a version marker such as V2 or 2.0. At or above the floor, the house watchlist is the authority: 20 protocols pass every test this snapshot can run yet are not on it, because DefiLlama records each as a product of another protocol (parentProtocol), a field this snapshot does not carry \u2014 checked against DefiLlama\u2019s own record while building, where every one of the 20 carries a parent and every watchlist slug carries none. ' + DATA.set_aside_total + ' pre-token protocols are set aside in all, each listed with its reason under Set aside. Protocols whose token already trades are shown under Live benchmarks at the market\u2019s own values, never ranked as launches.' }));
    box.appendChild(el('h2', { text: 'Limits, stated plainly' }));
    box.appendChild(el('p', { text: 'The snapshot is frozen at ' + DATA.as_of + '; it does not move, and neither does this board. TVL, seven-day growth and age are the only inputs \u2014 there is no fee, revenue, user or points data in the snapshot, so the model cannot see them. A high implied value does not mean a token is coming, and a low one does not mean a protocol is bad. Farm plans are generic steps derived from a protocol\u2019s category, chains, TVL and age; they are not checked against that protocol\u2019s live rules, and any points program it runs may change or end. Do your own checks before you deposit anything.' }));
    frag.appendChild(box);
    return frag;
  }

  // --- render ---
  function render() {
    header();
    app.setAttribute('aria-busy', 'false');
    app.innerHTML = '';
    app.appendChild(kpis());
    app.appendChild(tabs());
    if (state.tab === 'board') { app.appendChild(controls()); app.appendChild(boardTable()); }
    else if (state.tab === 'detail') { app.appendChild(detailView()); }
    else if (state.tab === 'live') { app.appendChild(liveView()); }
    else if (state.tab === 'setaside') { app.appendChild(setAsideView()); }
    else if (state.tab === 'method') { app.appendChild(methodView()); }
  }

  window.addEventListener('hashchange', function () { readHash(); render(); });
  readHash();
  render();
})();
