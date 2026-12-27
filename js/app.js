import { SETS, ITEMS, ITEM_BY_KEY, itemsInSet, casesInSet, f2lKey, scrambleFor, checkAlg, aufMoves } from './cases.js';
import { ANGLES } from './angles.js';
import { diagram } from './render.js';
import * as store from './store.js';

const $app = document.getElementById('app');
const $tabs = document.getElementById('tabs');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (ms) => (ms == null ? '–' : (ms / 1000).toFixed(2));
const algOf = (item) => store.data.custom[item.key] ?? item.alg;
const angleLabel = (id) => ANGLES.find((a) => a.id === id)?.label ?? '';
const STATUS_LABEL = { new: 'Not started', learning: 'Learning', learned: 'Learned' };

const countRot = (alg) => {
  const toks = alg.replace(/[()]/g, ' ').trim().split(/\s+/);
  return {
    rotations: toks.filter((t) => /^[xyz]/.test(t)).length,
    wide: toks.filter((t) => /^[du]/.test(t)).length,
  };
};
const rotBadge = ({ rotations, wide }) => {
  if (rotations) return `<span class="badge warn">${rotations} rotation${rotations > 1 ? 's' : ''}</span>`;
  if (wide) return '<span class="badge">d/u move</span>';
  return '<span class="badge good">No rotation</span>';
};

// ---- router ----------------------------------------------------------------

let cleanup = null;

function route() {
  if (cleanup) { cleanup(); cleanup = null; }
  const [path, query = ''] = location.hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(query);
  const parts = path.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  const [view, arg] = parts;
  const tab = !view || view === 'set' || view === 'case' ? 'algs' : view === 'settings' ? 'settings' : 'train';
  $tabs.querySelectorAll('a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  document.body.classList.toggle('in-session', view === 'session');

  if (!view) return renderLibrary();
  if (view === 'set' && SETS[arg]) return renderSet(arg, params);
  if (view === 'case' && ITEM_BY_KEY[arg]) return renderCase(ITEM_BY_KEY[arg]);
  if (view === 'train') return renderTrain(SETS[arg] ? arg : store.data.settings.lastSet ?? 'f2l');
  if (view === 'select' && SETS[arg]) return renderSelect(arg);
  if (view === 'session' && SETS[arg]) return renderSession(arg, params);
  if (view === 'settings') return renderSettings();
  location.hash = '#/';
}

window.addEventListener('hashchange', route);

function page(title, body, { back } = {}) {
  $app.innerHTML = `
    <header class="nav">
      ${back ? `<a class="back" href="${back.href}">‹ ${esc(back.label)}</a>` : '<span></span>'}
    </header>
    <h1 class="large-title">${esc(title)}</h1>
    ${body}`;
  window.scrollTo(0, 0);
}

// ---- library ---------------------------------------------------------------

function progress(set) {
  const items = itemsInSet(set);
  const learned = items.filter((i) => store.statusOf(i.key) === 'learned').length;
  return { learned, total: items.length };
}

function renderLibrary() {
  const cards = Object.values(SETS).map((s) => {
    const p = progress(s.id);
    const sample = casesInSet(s.id)[s.id === 'pll' ? 7 : 0];
    return `
      <a class="set-card" href="#/set/${s.id}">
        <div class="set-thumb">${diagram(sample)}</div>
        <div class="set-info">
          <div class="set-title">${s.title}</div>
          <div class="muted">${s.subtitle}</div>
          <div class="bar"><span style="width:${(100 * p.learned) / p.total}%"></span></div>
          <div class="muted small">${p.learned}/${p.total} learned</div>
        </div>
        <span class="chev">›</span>
      </a>`;
  }).join('');
  page('Algorithms', `<section class="list">${cards}</section>`);
}

// ---- set (case grid) -------------------------------------------------------

function renderSet(set, params) {
  const angle = set === 'f2l' ? (params.get('angle') ?? 'FR') : null;
  const filter = params.get('filter') ?? 'all';
  const items = itemsInSet(set).filter((i) => !angle || i.angle === angle)
    .filter((i) => filter === 'all' || store.statusOf(i.key) === filter);
  const q = (over) => {
    const p = new URLSearchParams({ ...(angle ? { angle } : {}), filter, ...over });
    return `#/set/${set}?${p}`;
  };
  const angleBar = angle ? `
    <div class="segmented">${ANGLES.map((a) => `<a href="${q({ angle: a.id })}" class="${a.id === angle ? 'on' : ''}">${a.id}</a>`).join('')}</div>
    <p class="muted center small">${angleLabel(angle)} slot</p>` : '';
  const filterBar = `
    <div class="chips">${['all', 'new', 'learning', 'learned'].map((f) => `<a href="${q({ filter: f })}" class="chip ${f === filter ? 'on' : ''}">${f === 'all' ? 'All' : STATUS_LABEL[f]}</a>`).join('')}</div>`;
  const groups = SETS[set].groups.map((g) => {
    const inGroup = items.filter((i) => i.group === g);
    if (!inGroup.length) return '';
    return `
      <h2 class="section">${esc(g)}</h2>
      <div class="grid">${inGroup.map(caseCard).join('')}</div>`;
  }).join('');
  page(SETS[set].title, `
    ${angleBar}${filterBar}${groups || '<p class="empty">No cases match this filter.</p>'}
    <a class="button primary floating" href="#/train/${set}">Train ${SETS[set].title}</a>`,
  { back: { href: '#/', label: 'Algorithms' } });
}

function caseCard(item) {
  const st = store.statusOf(item.key);
  return `
    <a class="case-card" href="#/case/${item.key}">
      <span class="dot ${st}"></span>
      ${diagram(item)}
      <div class="case-name">${esc(item.name)}</div>
      ${item.nickname ? `<div class="muted small">${esc(item.nickname)}</div>` : ''}
      <div class="alg small">${esc(algOf(item))}</div>
    </a>`;
}

// ---- case detail -----------------------------------------------------------

function renderCase(item) {
  const custom = store.data.custom[item.key];
  const st = store.statusOf(item.key);
  const stats = store.statsFor(item.key);
  const angleBar = item.angle ? `
    <div class="segmented">${ANGLES.map((a) => `<a href="#/case/${f2lKey(item.caseId, a.id)}" class="${a.id === item.angle ? 'on' : ''}">${a.id}</a>`).join('')}</div>` : '';
  const main = algOf(item);
  const algRows = [
    ...(custom && !item.algs.some((a) => a.alg === custom) ? [{ alg: custom, sources: ['My algorithm'], ...countRot(custom) }] : []),
    ...item.algs,
  ];
  const title = item.angle ? `${item.name} · ${angleLabel(item.angle)}` : item.name;
  const backHref = `#/set/${item.set}${item.angle ? `?angle=${item.angle}` : ''}`;

  page(title, `
    ${angleBar}
    <div class="hero">${diagram(item)}</div>
    <p class="muted center">${esc(item.nickname ? `${item.nickname} · ` : '')}${esc(item.group)}</p>
    ${item.angle && item.angle !== 'FR' ? `<p class="muted center small">Picture is turned so the ${angleLabel(item.angle).toLowerCase()} slot faces you. Hold the cube green-front for the moves.</p>` : ''}

    <div class="segmented status-pick">${['new', 'learning', 'learned'].map((s) => `<button data-status="${s}" class="${s === st ? 'on' : ''}">${STATUS_LABEL[s]}</button>`).join('')}</div>

    <h2 class="section">Algorithms${item.angle ? ` for ${angleLabel(item.angle)}` : ''}</h2>
    <div class="card">
      ${algRows.map((r) => `
        <div class="alg-row ${r.alg === main ? 'main' : ''}">
          <div class="alg big">${esc(r.alg)}</div>
          <div class="alg-meta">
            ${rotBadge(r)}
            <span class="muted small">${esc(r.sources.join(' · '))}${r.votes ? ` · ${r.votes} votes` : ''}</span>
            ${r.alg === main ? '<span class="badge on">Training</span>' : `<button class="plain-link small" data-use="${esc(r.alg)}">Use this</button>`}
          </div>
        </div>`).join('')}
    </div>

    <h2 class="section">My algorithm</h2>
    <div class="card">
      <textarea id="custom" rows="2" placeholder="Type your own algorithm, e.g. R U R' U'" autocapitalize="characters" autocomplete="off" spellcheck="false">${esc(custom ?? '')}</textarea>
      <div class="row">
        <button class="button" id="save-custom">Check &amp; save</button>
        ${custom ? '<button class="button plain" id="clear-custom">Remove</button>' : ''}
      </div>
      <p id="custom-msg" class="small"></p>
    </div>

    <h2 class="section">Setup</h2>
    <div class="card"><div class="muted small">From solved, white bottom, green front</div><div class="alg">${esc(scrambleFor(item))}</div></div>

    <h2 class="section">Times</h2>
    <div class="card stats-row">
      <div><div class="muted small">Solves</div><div class="stat">${stats?.count ?? 0}</div></div>
      <div><div class="muted small">Best</div><div class="stat">${fmt(stats?.best)}</div></div>
      <div><div class="muted small">Avg of last 5</div><div class="stat">${fmt(stats?.avg)}</div></div>
    </div>

    <a class="button primary block" href="#/session/${item.set}?only=${encodeURIComponent(item.key)}">Drill this case</a>`,
  { back: { href: backHref, label: SETS[item.set].title } });

  $app.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', () => {
    store.setStatus(item.key, b.dataset.status);
    renderCase(item);
  }));
  $app.querySelector('#save-custom').addEventListener('click', () => {
    const text = $app.querySelector('#custom').value.trim();
    const msg = $app.querySelector('#custom-msg');
    const r = checkAlg(item, text);
    msg.textContent = r.message;
    msg.className = `small ${r.ok ? 'good' : 'bad'}`;
    if (r.ok) { store.setCustom(item.key, r.alg); setTimeout(() => renderCase(item), 900); }
  });
  $app.querySelectorAll('[data-use]').forEach((b) => b.addEventListener('click', () => {
    // the first listed algorithm is the default, so choosing it clears the override
    store.setCustom(item.key, b.dataset.use === item.alg ? null : b.dataset.use);
    renderCase(item);
  }));
  $app.querySelector('#clear-custom')?.addEventListener('click', () => {
    store.setCustom(item.key, null);
    renderCase(item);
  });
}

// ---- trainer setup ---------------------------------------------------------

function selectionOf(set) {
  return store.data.selection[set].filter((k) => ITEM_BY_KEY[k]);
}

function renderTrain(set) {
  store.data.settings.lastSet = set;
  store.save();
  const sel = selectionOf(set);
  const mode = store.data.settings.mode;
  const summary = set === 'f2l' ? f2lSummary(sel) : `${sel.length} of ${itemsInSet(set).length} cases`;
  page('Train', `
    <div class="segmented">${Object.values(SETS).map((s) => `<a href="#/train/${s.id}" class="${s.id === set ? 'on' : ''}">${s.title}</a>`).join('')}</div>

    <h2 class="section">Cases</h2>
    <a class="card link-row" href="#/select/${set}">
      <div><div>Choose cases${set === 'f2l' ? ' &amp; slots' : ''}</div><div class="muted small">${summary}</div></div>
      <span class="chev">›</span>
    </a>

    <h2 class="section">Order</h2>
    <div class="segmented mode-pick">
      <button data-mode="random" class="${mode === 'random' ? 'on' : ''}">Random</button>
      <button data-mode="recap" class="${mode === 'recap' ? 'on' : ''}">Recap (each once)</button>
    </div>

    <button class="button primary block" id="start" ${sel.length ? '' : 'disabled'}>Start</button>
    ${sel.length ? '' : '<p class="muted center small">Pick at least one case first.</p>'}`);

  $app.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    store.data.settings.mode = b.dataset.mode;
    store.save();
    renderTrain(set);
  }));
  $app.querySelector('#start').addEventListener('click', () => { location.hash = `#/session/${set}`; });
}

function f2lSummary(keys) {
  if (!keys.length) return 'Nothing selected';
  const byAngle = ANGLES.map((a) => `${a.id} ${keys.filter((k) => k.endsWith(`:${a.id}`)).length}`);
  const cases = new Set(keys.map((k) => k.split(':')[1])).size;
  return `${keys.length} pairs from ${cases} cases · ${byAngle.join(' · ')}`;
}

// ---- case / slot selection -------------------------------------------------

function renderSelect(set) {
  const sel = new Set(selectionOf(set));
  const commit = () => { store.data.selection[set] = [...sel]; store.save(); draw(); };
  const toggleAll = (keys) => {
    const allOn = keys.every((k) => sel.has(k));
    keys.forEach((k) => (allOn ? sel.delete(k) : sel.add(k)));
    commit();
  };
  const presets = store.data.presets[set];

  function draw() {
    const scrollY = window.scrollY;
    const all = itemsInSet(set).map((i) => i.key);
    const learning = all.filter((k) => store.statusOf(k) === 'learning');
    const quick = `
      <div class="chips">
        <button class="chip" data-act="all">All</button>
        <button class="chip" data-act="none">None</button>
        <button class="chip" data-act="learning">Learning (${learning.length})</button>
        ${set === 'f2l' ? ANGLES.map((a) => `<button class="chip ${itemsInSet('f2l').filter((i) => i.angle === a.id).every((i) => sel.has(i.key)) ? 'on' : ''}" data-angle="${a.id}">All ${a.id}</button>`).join('') : ''}
      </div>`;
    const presetBlock = `
      <h2 class="section">Saved selections</h2>
      <div class="card">
        ${Object.keys(presets).length ? Object.entries(presets).map(([name, keys]) => `
          <div class="preset"><button class="plain-link" data-load="${esc(name)}">${esc(name)} <span class="muted small">(${keys.length})</span></button>
          <button class="plain-link bad" data-del="${esc(name)}">Delete</button></div>`).join('') : '<p class="muted small">None yet.</p>'}
        <button class="button" data-act="save-preset" ${sel.size ? '' : 'disabled'}>Save current selection</button>
      </div>`;

    const groups = SETS[set].groups.map((g) => {
      const cases = casesInSet(set).filter((c) => c.group === g);
      const groupKeys = itemsInSet(set).filter((i) => i.group === g).map((i) => i.key);
      const rows = set === 'f2l'
        ? cases.map((c) => {
          const keys = ANGLES.map((a) => f2lKey(c.caseId, a.id));
          return `
            <div class="sel-row">
              <button class="sel-case" data-row="${c.caseId}">${diagram(c)}<span>${c.caseId}</span></button>
              <div class="angle-chips">${ANGLES.map((a, i) => `<button class="achip ${sel.has(keys[i]) ? 'on' : ''} ${store.statusOf(keys[i])}" data-key="${keys[i]}">${a.id}</button>`).join('')}</div>
            </div>`;
        }).join('')
        : `<div class="grid">${cases.map((c) => `
            <button class="case-card sel ${sel.has(c.key) ? 'on' : ''}" data-key="${c.key}">
              <span class="dot ${store.statusOf(c.key)}"></span>${diagram(c)}<div class="case-name">${esc(c.name)}</div>
            </button>`).join('')}</div>`;
      return `
        <div class="section-head"><h2 class="section">${esc(g)}</h2>
        <button class="plain-link" data-group="${esc(g)}">${groupKeys.every((k) => sel.has(k)) ? 'Clear' : 'Select all'}</button></div>
        ${set === 'f2l' ? `<div class="card sel-list">${rows}</div>` : rows}`;
    }).join('');

    page(`Select ${SETS[set].title}`, `
      <p class="muted">${set === 'f2l' ? `Tap a slot to toggle that case/slot pair. Tap the diagram to toggle the whole case. ${f2lSummary([...sel])}.` : `${sel.size} selected.`}</p>
      ${quick}${groups}${presetBlock}
      <button class="button primary floating" data-act="done">Done</button>`,
    { back: { href: `#/train/${set}`, label: 'Train' } });
    window.scrollTo(0, scrollY);

    $app.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => {
      sel.has(b.dataset.key) ? sel.delete(b.dataset.key) : sel.add(b.dataset.key);
      commit();
    }));
    $app.querySelectorAll('[data-row]').forEach((b) => b.addEventListener('click', () => {
      toggleAll(ANGLES.map((a) => f2lKey(Number(b.dataset.row), a.id)));
    }));
    $app.querySelectorAll('[data-angle]').forEach((b) => b.addEventListener('click', () => {
      toggleAll(itemsInSet('f2l').filter((i) => i.angle === b.dataset.angle).map((i) => i.key));
    }));
    $app.querySelectorAll('[data-group]').forEach((b) => b.addEventListener('click', () => {
      toggleAll(itemsInSet(set).filter((i) => i.group === b.dataset.group).map((i) => i.key));
    }));
    $app.querySelectorAll('[data-load]').forEach((b) => b.addEventListener('click', () => {
      sel.clear();
      presets[b.dataset.load].forEach((k) => sel.add(k));
      commit();
    }));
    $app.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
      if (!confirm(`Delete "${b.dataset.del}"?`)) return;
      delete presets[b.dataset.del];
      commit();
    }));
    $app.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'all') { all.forEach((k) => sel.add(k)); commit(); }
      if (act === 'none') { sel.clear(); commit(); }
      if (act === 'learning') { sel.clear(); learning.forEach((k) => sel.add(k)); commit(); }
      if (act === 'save-preset') {
        const name = prompt('Name this selection');
        if (name?.trim()) { presets[name.trim()] = [...sel]; commit(); }
      }
      if (act === 'done') location.hash = `#/train/${set}`;
    }));
  }
  draw();
}

// ---- training session ------------------------------------------------------

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function renderSession(set, params) {
  const only = params.get('only');
  const pool = only ? [only] : selectionOf(set);
  if (!pool.length) { location.hash = `#/train/${set}`; return; }
  const { mode, randomAuf, holdMs } = store.data.settings;
  const recap = mode === 'recap' && !only;
  let queue = recap ? shuffle([...pool]) : [];
  const total = pool.length;
  const sessionTimes = [];
  let current = null;
  let auf = 0;
  let timerState = 'idle'; // idle | holding | ready | running | done
  let start = 0;
  let holdTimer = null;
  let raf = null;
  let lastKey = null;

  $app.innerHTML = `
    <div class="session">
      <header class="session-top">
        <a class="back" href="${only ? `#/case/${only}` : `#/train/${set}`}">‹ End</a>
        <span class="muted small" id="progress"></span>
      </header>
      <div class="scramble" id="scramble"></div>
      <div class="timer-pad" id="pad">
        <div class="timer" id="timer">0.00</div>
        <div class="muted small" id="hint">Hold, then release to start</div>
      </div>
      <div class="result" id="result" hidden></div>
      <div class="session-foot">
        <button class="button plain" id="peek">Show case</button>
        <div class="muted small" id="session-stats"></div>
      </div>
    </div>`;

  const $pad = $app.querySelector('#pad');
  const $timer = $app.querySelector('#timer');
  const $hint = $app.querySelector('#hint');
  const $result = $app.querySelector('#result');

  function next() {
    if (recap) {
      if (!queue.length) return finish();
      current = ITEM_BY_KEY[queue.pop()];
    } else {
      const choices = pool.length > 1 ? pool.filter((k) => k !== lastKey) : pool;
      current = ITEM_BY_KEY[choices[Math.floor(Math.random() * choices.length)]];
    }
    lastKey = current.key;
    auf = randomAuf && set !== 'f2l' ? Math.floor(Math.random() * 4) : 0;
    $app.querySelector('#scramble').textContent = scrambleFor(current, auf);
    $app.querySelector('#progress').textContent = recap ? `${total - queue.length}/${total}` : `${total} in pool`;
    $result.hidden = true;
    $timer.textContent = '0.00';
    timerState = 'idle';
    $pad.className = 'timer-pad';
    $hint.textContent = 'Hold, then release to start';
  }

  function showResult(ms) {
    const stats = store.statsFor(current.key);
    $result.hidden = false;
    $result.innerHTML = `
      <div class="result-diagram">${diagram(current)}</div>
      <div class="result-info">
        <div class="case-name">${esc(current.name)}${current.angle ? ` · ${current.angle}` : ''}${current.nickname ? ` <span class="muted">${esc(current.nickname)}</span>` : ''}</div>
        ${auf ? `<div class="muted small">Do ${aufMoves(4 - auf)} first, then:</div>` : ''}
        <div class="alg">${esc(algOf(current))}</div>
        <div class="muted small">${ms != null ? `This: ${fmt(ms)} · ` : ''}Avg5: ${fmt(stats?.avg)} · Best: ${fmt(stats?.best)}</div>
        <div class="row">
          ${ms != null ? '<button class="button plain" id="drop">Delete time</button>' : ''}
          <button class="button" id="next">Next</button>
        </div>
      </div>`;
    $result.querySelector('#next').addEventListener('click', next);
    $result.querySelector('#drop')?.addEventListener('click', () => {
      const list = store.data.times[current.key];
      list?.pop();
      sessionTimes.pop();
      store.save();
      updateSessionStats();
      showResult(null);
    });
  }

  function updateSessionStats() {
    const n = sessionTimes.length;
    const mean = n ? sessionTimes.reduce((a, b) => a + b, 0) / n : null;
    $app.querySelector('#session-stats').textContent = n ? `${n} solves · mean ${fmt(mean)}` : '';
  }

  function finish() {
    const n = sessionTimes.length;
    const mean = n ? sessionTimes.reduce((a, b) => a + b, 0) / n : null;
    $app.querySelector('.session').innerHTML = `
      <h1 class="large-title">Recap done</h1>
      <div class="card stats-row">
        <div><div class="muted small">Cases</div><div class="stat">${total}</div></div>
        <div><div class="muted small">Mean</div><div class="stat">${fmt(mean)}</div></div>
      </div>
      <button class="button primary block" id="again">Go again</button>
      <a class="button block" href="#/train/${set}">Back to Train</a>`;
    $app.querySelector('#again').addEventListener('click', route);
  }

  const tick = () => {
    $timer.textContent = fmt(performance.now() - start);
    raf = requestAnimationFrame(tick);
  };

  function press() {
    if (timerState === 'running') {
      const ms = performance.now() - start;
      cancelAnimationFrame(raf);
      $timer.textContent = fmt(ms);
      timerState = 'done';
      $pad.className = 'timer-pad';
      $hint.textContent = 'Hold for the next case';
      store.addTime(current.key, ms);
      sessionTimes.push(ms);
      updateSessionStats();
      showResult(ms);
      return;
    }
    if (timerState === 'done') next();
    timerState = 'holding';
    $pad.className = 'timer-pad holding';
    holdTimer = setTimeout(() => {
      timerState = 'ready';
      $pad.className = 'timer-pad ready';
    }, holdMs);
  }

  function release() {
    clearTimeout(holdTimer);
    if (timerState === 'ready') {
      timerState = 'running';
      $pad.className = 'timer-pad running';
      $hint.textContent = 'Tap to stop';
      $result.hidden = true;
      start = performance.now();
      raf = requestAnimationFrame(tick);
    } else if (timerState === 'holding') {
      timerState = 'idle';
      $pad.className = 'timer-pad';
    }
  }

  const onDown = (e) => { e.preventDefault(); press(); };
  const onUp = (e) => { e.preventDefault(); release(); };
  const onKeyDown = (e) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); press(); } };
  const onKeyUp = (e) => { if (e.code === 'Space') { e.preventDefault(); release(); } };
  $pad.addEventListener('pointerdown', onDown);
  $pad.addEventListener('pointerup', onUp);
  $pad.addEventListener('pointercancel', onUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  $app.querySelector('#peek').addEventListener('click', () => {
    if (timerState !== 'running') showResult(null);
  });

  cleanup = () => {
    cancelAnimationFrame(raf);
    clearTimeout(holdTimer);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };
  next();
}

// ---- settings --------------------------------------------------------------

function renderSettings() {
  const s = store.data.settings;
  page('Settings', `
    <h2 class="section">Trainer</h2>
    <div class="card">
      <label class="toggle-row">Random top-layer turn (OLL/PLL)
        <input type="checkbox" id="auf" ${s.randomAuf ? 'checked' : ''}></label>
      <label class="toggle-row">Hold time before start
        <select id="hold">${[0, 150, 300, 500].map((v) => `<option value="${v}" ${v === s.holdMs ? 'selected' : ''}>${v} ms</option>`).join('')}</select></label>
    </div>

    <h2 class="section">Data</h2>
    <div class="card">
      <p class="muted small">Progress, times and custom algorithms are stored on this device only.</p>
      <div class="row">
        <button class="button" id="export">Export backup</button>
        <button class="button" id="import">Import backup</button>
      </div>
      <button class="button plain bad" id="reset">Reset everything</button>
    </div>

    <h2 class="section">About</h2>
    <div class="card"><p class="small muted">
      ${ITEMS.length} trainable items. F2L algorithms from
      <a href="https://cubejourney.com/algorithms/f2l" target="_blank" rel="noopener">Cube Journey</a>,
      OLL/PLL algorithms from <a href="https://www.speedcubedb.com/" target="_blank" rel="noopener">SpeedCubeDB</a>,
      OLL names from the <a href="https://www.speedsolving.com/wiki/index.php/OLL" target="_blank" rel="noopener">Speedsolving wiki</a>.
      Hold white on the bottom and green in front.</p></div>`);

  $app.querySelector('#auf').addEventListener('change', (e) => { s.randomAuf = e.target.checked; store.save(); });
  $app.querySelector('#hold').addEventListener('change', (e) => { s.holdMs = Number(e.target.value); store.save(); });
  $app.querySelector('#export').addEventListener('click', async () => {
    const text = store.exportData();
    const file = new File([text], 'cube-trainer-backup.json', { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => {});
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(a.href);
    }
  });
  $app.querySelector('#import').addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = async () => {
      try {
        store.importData(await input.files[0].text());
        alert('Backup restored.');
      } catch (e) {
        alert(`Could not import: ${e.message}`);
      }
    };
    input.click();
  });
  $app.querySelector('#reset').addEventListener('click', () => {
    if (confirm('Delete all progress, times, selections and custom algorithms?')) {
      store.resetAll();
      renderSettings();
    }
  });
}

// ---- boot ------------------------------------------------------------------

route();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js');
}
