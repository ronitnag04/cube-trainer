import { SETS, ITEMS, ITEM_BY_KEY, itemsInSet, casesInSet, f2lKey, scrambleFor, checkAlg, aufMoves, describe, sameAlg, normAlg, isGroupingOf, leadingSetup, hasSetupMoves } from './cases.js';
import { parseAlg } from './cube.js';
import { ANGLES } from './angles.js';
import { diagram } from './render.js';
import { animateMove } from './anim.js';
import { f2lScramble, warmUp } from './scrambler.js';
import * as store from './store.js';

const $app = document.getElementById('app');
const $tabs = document.getElementById('tabs');

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (ms) => (ms == null ? '–' : (ms / 1000).toFixed(2));
/**
 * The algorithm in use for an item. A saved choice is matched against the
 * listed algorithms ignoring ( ) groupings, so the listed text is shown.
 */
const algOf = (item) => {
  const chosen = store.data.custom[item.key];
  if (!chosen) return item.alg;
  const mine = store.data.mine[item.key];
  return [mine, ...item.algs.map((a) => a.alg)].find((a) => sameAlg(a, chosen)) ?? chosen;
};

/**
 * Algorithm text as HTML. For OLL/PLL, a leading U turn or y rotation is greyed out:
 * it only lines the cube up and isn't counted as a move.
 */
function algHtml(set, text) {
  if (!hasSetupMoves(set)) return esc(text);
  const { lead, rest } = leadingSetup(text);
  return lead ? `<span class="lead">${esc(lead)}</span>${esc(rest)}` : esc(rest);
}

/** How an algorithm is shown: the user's chosen ( ) grouping, else the listed text. */
const displayAlg = (item, alg) => store.data.groupings[item.key]?.[normAlg(alg)]?.selected ?? alg;
const shownAlg = (item) => displayAlg(item, algOf(item));
const angleLabel = (id) => ANGLES.find((a) => a.id === id)?.label ?? '';
const STATUS_LABEL = { new: 'Not started', learning: 'Learning', learned: 'Learned' };

// SF Symbols-style chevron: thin stroke, rounded caps and join. `dir` is the way it points.
const ROT = { right: 0, down: 90, left: 180, up: 270 };
const chevron = (dir = 'right', cls = '') => `<svg class="chev-icon ${cls}" viewBox="0 0 10 16" aria-hidden="true" style="transform: rotate(${ROT[dir]}deg)"><path d="M2.5 2 L8 8 L2.5 14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** One line of algorithm metadata: move count, rotations, source, votes. */
function algMeta(a) {
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const tags = [
    `<span class="meta">${plural(a.moves, 'move')}</span>`,
    a.rotations
      ? `<span class="meta warn">${plural(a.rotations, 'rotation')}</span>`
      : '<span class="meta good">No rotation</span>',
    a.sources?.length ? `<span class="meta src">${esc(a.sources.join(' · '))}</span>` : '',
    a.votes ? `<span class="meta src">${plural(a.votes, 'vote')}</span>` : '',
  ];
  return tags.join('');
}



// ---- router ----------------------------------------------------------------

let cleanup = null;

function route() {
  if (cleanup) { cleanup(); cleanup = null; }
  if (renderedHash) scrollMemory.set(renderedHash, window.scrollY);
  renderedHash = location.hash || '#/';
  render();
  // lists (library, set pages) come back where they were left
  const view = renderedHash.replace(/^#\/?/, '').split(/[/?]/)[0];
  if (!view || view === 'set') window.scrollTo(0, scrollMemory.get(renderedHash) ?? 0);
}

function render() {
  const [path, query = ''] = location.hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(query);
  const parts = path.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch { return p; } });
  const [view, arg] = parts;
  const tab = !view || ['set', 'case', 'notation', 'status'].includes(view) ? 'algs' : view === 'settings' ? 'settings' : 'train';
  $tabs.querySelectorAll('a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  document.body.classList.toggle('in-session', view === 'session');

  if (!view) return renderLibrary();
  if (view === 'set' && SETS[arg]) return renderSet(arg, params);
  if (view === 'case' && ITEM_BY_KEY[arg]) return renderCase(ITEM_BY_KEY[arg]);
  if (view === 'train') return renderTrain(SETS[arg] ? arg : store.data.settings.lastSet ?? 'f2l');
  if (view === 'select' && SETS[arg]) return renderSelect(arg);
  if (view === 'status' && SETS[arg]) return renderStatusEditor(arg, params);
  if (view === 'session' && SETS[arg]) return renderSession(arg, params);
  if (view === 'settings') return renderSettings();
  if (view === 'notation') return renderNotation();
  location.hash = '#/';
}

window.addEventListener('hashchange', route);

function page(title, body, { back, titleExtra = '' } = {}) {
  $app.innerHTML = `
    <header class="nav">
      ${back ? `<a class="back" href="${back.href}">${chevron('left')}${esc(back.label)}</a>` : '<span></span>'}
    </header>
    <div class="title-row"><h1 class="large-title">${esc(title)}</h1>${titleExtra}</div>
    ${body}`;
  window.scrollTo(0, 0);
}

// Scroll position of each screen, so going back to a list returns to the same spot.
const scrollMemory = new Map();
let renderedHash = null;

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
        ${chevron('right', 'row-chev')}
      </a>`;
  }).join('');
  page('Algorithms', `<section class="list">${cards}</section>
    <h2 class="section">Learn</h2>
    <a class="card link-row" href="#/notation">
      <div><div>Notation</div><div class="muted small">Animations of every move: face, wide, slice and rotations</div></div>
      ${chevron('right', 'row-chev')}
    </a>`);
}

// ---- notation ---------------------------------------------------------------

const NOTATION = [
  {
    title: 'Face turns',
    text: 'Turn one outer face clockwise.',
    moves: [['R', 'Right'], ['L', 'Left'], ['U', 'Up'], ['D', 'Down'], ['F', 'Front'], ['B', 'Back']],
  },
  {
    title: 'Wide turns',
    text: 'Lowercase letters turn the outer face and the middle layer next to it together. Also written Rw, Lw, etc.',
    moves: [['r', 'Right wide (Rw)'], ['l', 'Left wide (Lw)'], ['u', 'Up wide (Uw)'], ['d', 'Down wide (Dw)'], ['f', 'Front wide (Fw)'], ['b', 'Back wide (Bw)']],
  },
  {
    title: 'Slice turns',
    text: 'Turn only a middle layer. M follows the direction of L, E follows D, and S follows F.',
    moves: [['M', 'Middle (like L)'], ['E', 'Equator (like D)'], ['S', 'Standing (like F)']],
  },
  {
    title: 'Cube rotations',
    text: 'Turn the whole cube in your hands. x follows R, y follows U, and z follows F.',
    moves: [['x', 'Like R'], ['y', 'Like U'], ['z', 'Like F']],
  },
];

function renderNotation() {
  page('Notation', `
    ${NOTATION.map((s) => `
      <h2 class="section">${s.title}</h2>
      <p class="muted small notation-text">${s.text}</p>
      <div class="notation-grid">${s.moves.map(([m, label]) => `
        <div class="notation-card" data-move="${m}">
          <div class="anim-box"></div>
          <div class="notation-label"><span class="alg big">${m}</span> <span class="muted small">${esc(label)}</span></div>
          <div class="segmented variant-pick">${['', "'", '2'].map((v) => `<button data-variant="${v}">${m}${v}</button>`).join('')}</div>
        </div>`).join('')}
      </div>`).join('')}`, { back: { href: '#/', label: 'Algorithms' } });

  // All cubes start still. Tapping a move plays it on repeat on that card only;
  // tapping any other move switches to it, and leaving the page stops it.
  let playing = null;
  const stopPlaying = () => {
    if (!playing) return;
    playing.anim.stop();
    playing.card.querySelectorAll('[data-variant]').forEach((x) => x.classList.remove('on'));
    playing = null;
  };

  $app.querySelectorAll('.notation-card').forEach((card) => {
    const anim = animateMove(card.querySelector('.anim-box'), card.dataset.move);
    card.querySelectorAll('[data-variant]').forEach((b) => b.addEventListener('click', () => {
      if (playing?.card !== card) stopPlaying();
      card.querySelectorAll('[data-variant]').forEach((x) => x.classList.toggle('on', x === b));
      anim.setVariant(b.dataset.variant);
      anim.start();
      playing = { card, anim };
    }));
  });

  cleanup = stopPlaying;
}

// ---- set (case grid) -------------------------------------------------------

function renderSet(set, params) {
  const filter = params.get('filter') ?? 'all';
  // F2L: one card per case (all four slots); OLL/PLL: one card per case
  const items = caseOrder(set, filter);
  lastList[set] = `#/set/${set}?filter=${filter}`; // where a case page's back arrow returns to
  const q = (over) => `#/set/${set}?${new URLSearchParams({ filter, ...over })}`;
  const filterBar = `
    <div class="filter-row">
      <div class="chips">${['all', 'new', 'learning', 'learned'].map((f) => `<a href="${q({ filter: f })}" class="chip ${f === filter ? 'on' : ''}">${f === 'all' ? 'All' : STATUS_LABEL[f]}</a>`).join('')}</div>
      <a class="plain-link edit-status" href="#/status/${set}?filter=${filter}">Edit status</a>
    </div>`;
  const groups = SETS[set].groups.map((g) => {
    const inGroup = items.filter((i) => i.group === g);
    if (!inGroup.length) return '';
    return `
      <h2 class="section">${esc(g)}</h2>
      <div class="grid">${inGroup.map(caseCard).join('')}</div>`;
  }).join('');
  page(SETS[set].title, `
    ${filterBar}${groups || '<p class="empty">No cases match this filter.</p>'}
    <a class="action-bar" href="#/train/${set}">Train ${SETS[set].title}${chevron('right')}</a>`,
  { back: { href: '#/', label: 'Algorithms' } });
}

// Where each slot's status dot sits on an F2L card, as the slots look from above.
const SLOT_CORNER = { FL: 'bl', FR: 'br', BL: 'tl', BR: 'tr' };

/** Case keys in list order (by group), optionally only those matching a status filter. */
function caseOrder(set, filter = 'all') {
  const matches = (c) => filter === 'all' || (set === 'f2l'
    ? ANGLES.some((a) => store.statusOf(f2lKey(c.caseId, a.id)) === filter)
    : store.statusOf(c.key) === filter);
  return SETS[set].groups.flatMap((g) => casesInSet(set).filter((c) => c.group === g)).filter(matches);
}

function caseCard(item) {
  if (item.set === 'f2l') {
    // one card per F2L case; a dot in each corner shows that slot's status
    const dots = ANGLES.map((a) => {
      const st = store.statusOf(f2lKey(item.caseId, a.id));
      return st === 'new' ? '' : `<span class="slot-dot ${SLOT_CORNER[a.id]} ${st}" title="${a.id}: ${STATUS_LABEL[st]}"></span>`;
    }).join('');
    return `
      <a class="case-card" href="#/case/${f2lKey(item.caseId, lastAngle)}">
        <div class="thumb">${diagram(item)}${dots}</div>
        <div class="case-name">${esc(item.name)}</div>
      </a>`;
  }
  const st = store.statusOf(item.key);
  return `
    <a class="case-card" href="#/case/${item.key}">
      <span class="dot ${st}"></span>
      ${diagram(item)}
      <div class="case-name">${esc(item.name)}</div>
      ${item.nickname ? `<div class="muted small">${esc(item.nickname)}</div>` : ''}
      <div class="alg small">${algHtml(item.set, shownAlg(item))}</div>
    </a>`;
}

// Last list each set was viewed with (so back returns to it) and last F2L slot viewed.
const lastList = {};
let lastAngle = 'FR';

// ---- case detail -----------------------------------------------------------

function renderCase(item) {
  const custom = store.data.custom[item.key];
  const st = store.statusOf(item.key);
  const stats = store.statsFor(item.key);
  if (item.angle) lastAngle = item.angle;
  const angleBar = item.angle ? `
    <div class="segmented slot-tabs">${ANGLES.map((a) => {
      const sst = store.statusOf(f2lKey(item.caseId, a.id));
      return `<a href="#/case/${f2lKey(item.caseId, a.id)}" class="${a.id === item.angle ? 'on' : ''}">${a.id}${sst === 'new' ? '' : `<span class="tab-dot ${sst}"></span>`}</a>`;
    }).join('')}</div>` : '';
  // previous / next case in the list the user came from (same slot for F2L)
  const listFilter = new URLSearchParams((lastList[item.set] ?? '').split('?')[1] ?? '').get('filter') ?? 'all';
  let order = caseOrder(item.set, listFilter);
  if (!order.some((c) => c.caseId === item.caseId)) order = caseOrder(item.set);
  const pos = order.findIndex((c) => c.caseId === item.caseId);
  const keyOf = (c) => (item.angle ? f2lKey(c.caseId, item.angle) : c.key);
  const prev = order[pos - 1];
  const next = order[pos + 1];
  const caseNav = `
    <span class="case-nav">
      ${prev ? `<a class="nav-btn" href="#/case/${keyOf(prev)}" aria-label="Previous case">${chevron('left')}</a>` : `<span class="nav-btn off">${chevron('left')}</span>`}
      ${next ? `<a class="nav-btn" href="#/case/${keyOf(next)}" aria-label="Next case">${chevron('right')}</a>` : `<span class="nav-btn off">${chevron('right')}</span>`}
    </span>`;
  const main = algOf(item);
  // older saves kept a typed algorithm only as the main choice
  const mine = store.data.mine[item.key] ?? (custom && !item.algs.some((a) => sameAlg(a.alg, custom)) ? custom : null);
  let mineInfo = null;
  if (mine) { try { mineInfo = describe(mine, { sources: ['My algorithm'], mine: true }, item.set); } catch { /* unparsable old save */ } }
  const options = [
    ...(mineInfo && !item.algs.some((a) => sameAlg(a.alg, mine)) ? [mineInfo] : []),
    ...item.algs,
  ];
  const mainInfo = options.find((o) => sameAlg(o.alg, main));
  const alts = options.filter((o) => !sameAlg(o.alg, main));
  const open = openAlts.has(item.key);
  const mainShown = displayAlg(item, main);
  // Algorithms that can carry ( ) groupings, by id: 'm' = main, 0.. = alternates.
  const byId = { m: main, ...Object.fromEntries(alts.map((o, i) => [i, o.alg])) };
  // Grouping options of one algorithm: the listed text, then the user's own versions.
  const groupOpts = (alg) => {
    const saved = store.data.groupings[item.key]?.[normAlg(alg)]?.options ?? [];
    return [{ text: alg, original: true }, ...saved.filter((t) => t !== alg).map((text) => ({ text }))];
  };
  // Indented sub-rows under an algorithm row: its groupings (once any are saved) and the inline editor.
  const groupBlock = (id) => {
    const alg = byId[id];
    const opts = groupOpts(alg);
    const shown = displayAlg(item, alg);
    return `
      <div class="grp-sub" data-grp-of="${id}">
        ${opts.length > 1 ? opts.map((g, k) => `
          <div class="grp-row">
            <button class="grp-opt ${g.text === shown ? 'on' : ''}" data-grp="${id}:${k}" aria-pressed="${g.text === shown}">
              <span class="alg">${algHtml(item.set, g.text)}</span>${g.text === shown ? '<span class="grp-check" aria-label="in use">✓</span>' : ''}
            </button>
            ${g.original ? '<span class="grp-del-space"></span>' : `<button class="grp-del" data-grp-del="${id}:${k}" aria-label="Delete grouping">×</button>`}
          </div>`).join('') : ''}
        <div class="grp-form" hidden>
          <textarea rows="2" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-label="Grouping">${esc(shown)}</textarea>
          <div class="row"><button class="button plain" data-grp-cancel>Cancel</button><button class="button" data-grp-save="${id}">Save grouping</button></div>
          <p class="small grp-msg"></p>
        </div>
      </div>`;
  };
  const pencil = (id) => `<button class="grp-edit" data-grp-edit="${id}" aria-label="Edit grouping"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.8 2.2l3 3L5.5 13.5 2 14l.5-3.5z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg></button>`;
  const title = item.name; // the slot is shown by the FR/FL/BL/BR tabs
  const backHref = lastList[item.set] ?? `#/set/${item.set}`;

  page(title, `
    ${angleBar}
    <div class="hero ${item.set}">${diagram(item)}</div>
    <p class="muted center">${esc(item.nickname ? `${item.nickname} · ` : '')}${esc(item.group)}</p>

    <div class="segmented status-pick">${['new', 'learning', 'learned'].map((s) => `<button data-status="${s}" class="${s === st ? 'on' : ''}">${STATUS_LABEL[s]}</button>`).join('')}</div>

    <h2 class="section">Algorithm</h2>
    <div class="card alg-card">
      <button class="main-alg" id="toggle-alts" aria-expanded="${open}">
        <span class="alg big">${algHtml(item.set, mainShown)}</span>
        <span class="more">${alts.length ? `${alts.length} more` : 'Add'} ${chevron(open ? 'up' : 'down')}</span>
      </button>
      <div class="alts" ${open ? '' : 'hidden'}>
        ${mainInfo ? `<div class="main-block">
          <div class="main-meta"><div class="alt-meta">${algMeta(mainInfo)}</div>${pencil('m')}</div>
          ${groupBlock('m')}
        </div>` : ''}
        ${alts.map((o, i) => `
          <div class="alt-row" data-i="${i}">
            <div class="alt-head">
              <button class="alt-pick" data-pick="${i}">
                <span class="alg">${algHtml(item.set, displayAlg(item, o.alg))}</span>
                <span class="alt-meta">${algMeta(o)}</span>
              </button>
              ${pencil(i)}
            </div>
            ${groupBlock(i)}
            <div class="confirm" hidden>
              <span class="small">Make this the main algorithm?</span>
              <button class="button plain" data-cancel>Cancel</button>
              <button class="button primary" data-confirm="${i}">Make main</button>
            </div>
            ${o.mine ? '<button class="plain-link small bad" data-delete-mine>Delete my algorithm</button>' : ''}
          </div>`).join('')}
        <div class="mine-form">
          <div class="muted small">${mine ? 'Replace my algorithm' : 'Add my algorithm'}</div>
          <textarea id="custom" rows="2" placeholder="e.g. (R U R' U') (R' F R F')" autocapitalize="characters" autocomplete="off" spellcheck="false"></textarea>
          <div class="row"><button class="button" id="save-custom">Check &amp; save</button></div>
          <p id="custom-msg" class="small"></p>
        </div>
      </div>
    </div>

    <h2 class="section">Setup</h2>
    <div class="card"><div class="muted small">From solved, white bottom, blue front</div><div class="alg">${esc(scrambleFor(item))}</div></div>

    <h2 class="section">Times</h2>
    <div class="card stats-row">
      <div><div class="muted small">Solves</div><div class="stat">${stats?.count ?? 0}</div></div>
      <div><div class="muted small">Best</div><div class="stat">${fmt(stats?.best)}</div></div>
      <div><div class="muted small">Avg of last 5</div><div class="stat">${fmt(stats?.avg)}</div></div>
    </div>

    <a class="button primary block" href="#/session/${item.set}?only=${encodeURIComponent(item.key)}">Drill this case</a>`,
  { back: { href: backHref, label: SETS[item.set].title }, titleExtra: caseNav });

  $app.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', () => {
    store.setStatus(item.key, b.dataset.status);
    renderCase(item);
  }));
  const rerender = () => { const y = window.scrollY; renderCase(item); window.scrollTo(0, y); };
  const setMain = (alg) => {
    // the first listed algorithm is the default, so choosing it clears the override
    store.setCustom(item.key, sameAlg(alg, item.alg) ? null : alg);
  };
  $app.querySelector('#toggle-alts').addEventListener('click', () => {
    if (openAlts.has(item.key)) openAlts.delete(item.key); else openAlts.add(item.key);
    rerender();
  });
  $app.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    $app.querySelectorAll('.alt-row .confirm').forEach((c) => { c.hidden = true; });
    b.closest('.alt-row').querySelector('.confirm').hidden = false;
  }));
  $app.querySelectorAll('[data-cancel]').forEach((b) => b.addEventListener('click', () => {
    b.closest('.confirm').hidden = true;
  }));
  $app.querySelectorAll('[data-confirm]').forEach((b) => b.addEventListener('click', () => {
    setMain(alts[Number(b.dataset.confirm)].alg);
    rerender();
  }));
  $app.querySelector('[data-delete-mine]')?.addEventListener('click', () => {
    if (!confirm('Delete your algorithm for this case?')) return;
    if (sameAlg(main, mine)) store.setCustom(item.key, null);
    store.setMine(item.key, null);
    rerender();
  });
  // ---- ( ) groupings, per algorithm (main and alternates)
  const parseRef = (ref) => { const [id, k] = ref.split(':'); return { alg: byId[id], k: Number(k) }; };
  $app.querySelectorAll('[data-grp-edit]').forEach((b) => b.addEventListener('click', () => {
    const form = $app.querySelector(`[data-grp-of="${b.dataset.grpEdit}"] .grp-form`);
    const opening = form.hidden;
    $app.querySelectorAll('.grp-form').forEach((f) => { f.hidden = true; });
    form.hidden = !opening;
    if (opening) form.querySelector('textarea').focus({ preventScroll: true });
  }));
  $app.querySelectorAll('[data-grp-cancel]').forEach((b) => b.addEventListener('click', () => {
    b.closest('.grp-form').hidden = true;
  }));
  $app.querySelectorAll('[data-grp-save]').forEach((b) => b.addEventListener('click', () => {
    const form = b.closest('.grp-form');
    const alg = byId[b.dataset.grpSave];
    const text = form.querySelector('textarea').value.trim().replace(/\s+/g, ' ');
    const msg = form.querySelector('.grp-msg');
    const err = groupingError(text, alg);
    msg.textContent = err ?? 'Grouping saved.';
    msg.className = `small grp-msg ${err ? 'bad' : 'good'}`;
    if (err) return;
    if (text === alg) store.selectGrouping(item.key, normAlg(alg), null);
    else store.addGrouping(item.key, normAlg(alg), text);
    setTimeout(rerender, 400);
  }));
  $app.querySelectorAll('[data-grp]').forEach((b) => b.addEventListener('click', () => {
    const { alg, k } = parseRef(b.dataset.grp);
    const g = groupOpts(alg)[k];
    store.selectGrouping(item.key, normAlg(alg), g.original ? null : g.text);
    rerender();
  }));
  $app.querySelectorAll('[data-grp-del]').forEach((b) => b.addEventListener('click', () => {
    const { alg, k } = parseRef(b.dataset.grpDel);
    if (!confirm('Delete this grouping?')) return;
    store.deleteGrouping(item.key, normAlg(alg), groupOpts(alg)[k].text);
    rerender();
  }));

  $app.querySelector('#save-custom').addEventListener('click', () => {
    const text = $app.querySelector('#custom').value.trim();
    const msg = $app.querySelector('#custom-msg');
    const r = checkAlg(item, text);
    if (!r.ok) { msg.textContent = r.message; msg.className = 'small bad'; return; }
    // Same moves as an algorithm already listed: keep it as a grouping of that one.
    const existing = options.find((o) => isGroupingOf(r.alg, o.alg));
    if (existing) {
      if (r.alg !== existing.alg) store.addGrouping(item.key, normAlg(existing.alg), r.alg);
      msg.textContent = 'Same moves as an algorithm already in the list, so it was saved as a grouping of that algorithm.';
    } else {
      if (sameAlg(main, mine)) setMain(r.alg); // replacing the algorithm currently in use
      store.setMine(item.key, r.alg);
      msg.textContent = `${r.message} Saved to the list above.`;
    }
    msg.className = 'small good';
    setTimeout(rerender, 1100);
  });
}

/** Problem with a proposed grouping of `base`, or null when it is fine. */
function groupingError(text, base) {
  if (!text) return 'Enter the algorithm with brackets.';
  let depth = 0;
  for (const ch of text) {
    if (ch === '(') depth++;
    if (ch === ')' && --depth < 0) return 'A ) has no matching (.';
  }
  if (depth) return 'A ( is missing its ).';
  try { parseAlg(text); } catch (e) { return e.message; }
  if (!isGroupingOf(text, base)) return 'Only brackets, and how turns of the same layer are written (L2 as L L, U\' U\' as U2), can change here. To use different moves, add your own algorithm below.';
  return null;
}

// Which case pages have their alternate-algorithm section open (per session).
const openAlts = new Set();

// ---- trainer setup ---------------------------------------------------------

function selectionOf(set) {
  return store.data.selection[set].filter((k) => ITEM_BY_KEY[k]);
}

function renderTrain(set) {
  if (set === 'f2l') warmUp(); // build the scramble solver's tables before the session starts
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
      ${chevron('right', 'row-chev')}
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

    const groups = caseGrid(set, sel);

    page(`Select ${SETS[set].title}`, `
      <p class="muted">${set === 'f2l' ? `Tap a slot to toggle that case/slot pair. Tap the diagram to toggle the whole case. ${f2lSummary([...sel])}.` : `${sel.size} selected.`}</p>
      ${quick}${groups}${presetBlock}
      <button class="action-bar" data-act="done">Done${chevron('right')}</button>`,
    { back: { href: `#/train/${set}`, label: 'Train' } });
    window.scrollTo(0, scrollY);

    bindCaseGrid(set, sel, commit, toggleAll);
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

// ---- shared case grid (trainer selection and status editor) ----------------

/**
 * Selectable grid of every case in a set: F2L as case rows with one chip per
 * slot, OLL/PLL as case cards. `sel` holds the selected item keys. Status is
 * shown with the usual dots (orange = learning, green = learned).
 */
function caseGrid(set, sel, { only = null } = {}) {
  return SETS[set].groups.map((g) => {
    const visible = (k) => !only || only(k);
    const cases = casesInSet(set).filter((c) => c.group === g)
      .filter((c) => (set === 'f2l' ? ANGLES.some((a) => visible(f2lKey(c.caseId, a.id))) : visible(c.key)));
    if (!cases.length) return '';
    const groupKeys = itemsInSet(set).filter((i) => i.group === g).map((i) => i.key).filter(visible);
    const rows = set === 'f2l'
      ? cases.map((c) => {
        const keys = ANGLES.map((a) => f2lKey(c.caseId, a.id));
        return `
          <div class="sel-row">
            <button class="sel-case" data-row="${c.caseId}">${diagram(c)}<span>${c.caseId}</span></button>
            <div class="angle-chips">${ANGLES.map((a, i) => (visible(keys[i])
              ? `<button class="achip ${sel.has(keys[i]) ? 'on' : ''} ${store.statusOf(keys[i])}" data-key="${keys[i]}">${a.id}</button>`
              : '<span class="achip-gap"></span>')).join('')}</div>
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
}

/** Tap handling for caseGrid: single chips/cards, whole F2L rows, slot columns, groups. */
function bindCaseGrid(set, sel, commit, toggleAll, { only = null } = {}) {
  const visible = (k) => !only || only(k);
  $app.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => {
    sel.has(b.dataset.key) ? sel.delete(b.dataset.key) : sel.add(b.dataset.key);
    commit();
  }));
  $app.querySelectorAll('[data-row]').forEach((b) => b.addEventListener('click', () => {
    toggleAll(ANGLES.map((a) => f2lKey(Number(b.dataset.row), a.id)).filter(visible));
  }));
  $app.querySelectorAll('[data-angle]').forEach((b) => b.addEventListener('click', () => {
    toggleAll(itemsInSet('f2l').filter((i) => i.angle === b.dataset.angle).map((i) => i.key).filter(visible));
  }));
  $app.querySelectorAll('[data-group]').forEach((b) => b.addEventListener('click', () => {
    toggleAll(itemsInSet(set).filter((i) => i.group === b.dataset.group).map((i) => i.key).filter(visible));
  }));
}

// ---- status editor ---------------------------------------------------------

function renderStatusEditor(set, params) {
  const sel = new Set();
  let filter = params.get('filter') ?? 'all';
  const only = () => (filter === 'all' ? null : (k) => store.statusOf(k) === filter);
  const toggleAll = (keys) => {
    const allOn = keys.length && keys.every((k) => sel.has(k));
    keys.forEach((k) => (allOn ? sel.delete(k) : sel.add(k)));
    draw();
  };

  function draw() {
    const scrollY = window.scrollY;
    const keys = itemsInSet(set).map((i) => i.key);
    const shown = keys.filter((k) => !only() || only()(k));
    // keep the selection to what is on screen
    [...sel].forEach((k) => { if (!shown.includes(k)) sel.delete(k); });
    const count = (s) => keys.filter((k) => store.statusOf(k) === s).length;
    const filterBar = `
      <div class="chips">${['all', 'new', 'learning', 'learned'].map((f) => `<button class="chip ${f === filter ? 'on' : ''}" data-filter="${f}">${f === 'all' ? 'All' : `${STATUS_LABEL[f]} (${count(f)})`}</button>`).join('')}</div>`;
    const quick = `
      <div class="chips">
        <button class="chip" data-act="all">Select all</button>
        <button class="chip" data-act="none">None</button>
        ${set === 'f2l' ? ANGLES.map((a) => {
          const col = shown.filter((k) => k.endsWith(`:${a.id}`));
          return `<button class="chip ${col.length && col.every((k) => sel.has(k)) ? 'on' : ''}" data-angle="${a.id}">All ${a.id}</button>`;
        }).join('') : ''}
      </div>`;
    const grid = caseGrid(set, sel, { only: only() });

    page(`${SETS[set].title} status`, `
      <p class="muted">Select ${set === 'f2l' ? 'case/slot pairs (tap a diagram for the whole case)' : 'cases'}, then set their status. ${sel.size} selected.</p>
      ${filterBar}${quick}
      ${grid || '<p class="empty">No cases have this status.</p>'}
      <div class="status-sheet" hidden>
        <div class="sheet-card">
          <div class="muted small center">Set ${sel.size} ${sel.size === 1 ? 'item' : 'items'} to</div>
          ${['new', 'learning', 'learned'].map((s) => `<button class="button block sheet-btn" data-set-status="${s}"><span class="dot-inline ${s}"></span>${STATUS_LABEL[s]}</button>`).join('')}
          <button class="button plain block" data-act="sheet-cancel">Cancel</button>
        </div>
      </div>
      <button class="action-bar" data-act="open-sheet" ${sel.size ? '' : 'disabled'}>Set status${sel.size ? ` (${sel.size})` : ''}${chevron('right')}</button>`,
    { back: { href: `#/set/${set}`, label: SETS[set].title } });
    window.scrollTo(0, scrollY);

    bindCaseGrid(set, sel, draw, toggleAll, { only: only() });
    const sheet = $app.querySelector('.status-sheet');
    $app.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => {
      filter = b.dataset.filter;
      draw();
    }));
    $app.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const act = b.dataset.act;
      if (act === 'all') toggleAll(shown.filter((k) => !sel.has(k)).length ? shown.filter((k) => !sel.has(k)) : shown);
      if (act === 'none') { sel.clear(); draw(); }
      if (act === 'open-sheet' && sel.size) sheet.hidden = false;
      if (act === 'sheet-cancel') sheet.hidden = true;
    }));
    sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.hidden = true; });
    $app.querySelectorAll('[data-set-status]').forEach((b) => b.addEventListener('click', () => {
      store.setStatusMany([...sel], b.dataset.setStatus);
      sel.clear();
      draw();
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
  const queue = recap ? shuffle([...pool]) : [];
  const total = pool.length;
  const PAUSE_MS = 1000; // time stays on screen this long before the next case
  // Every case shown this session, in order: { item, auf, scramble, ms }. ms is null when not solved.
  const history = [];
  let pos = -1;
  let timerState = 'idle'; // idle | holding | ready | running | done (paused after a solve) | review (has a time)
  let start = 0;
  let holdTimer = null;
  let advanceTimer = null;
  let raf = null;
  let redoing = false; // Recap: going back through the skipped cases before finishing
  if (set === 'f2l') warmUp();

  $app.innerHTML = `
    <div class="session">
      <header class="session-top">
        <a class="back" href="${only ? `#/case/${only}` : `#/train/${set}`}">${chevron('left')}End</a>
        <span class="muted small" id="progress"></span>
      </header>
      <div class="scramble" id="scramble"></div>
      <div class="timer-pad" id="pad">
        <div class="timer" id="timer">0.00</div>
        <div class="muted small" id="hint"></div>
      </div>
      <div class="result" id="result" hidden></div>
      <div class="card skipped-prompt" id="skipped" hidden></div>
      <div class="session-foot">
        <button class="nav-arrow" id="prev" aria-label="Previous case">${chevron('left')}</button>
        <div class="session-mid">
          <button class="button plain" id="peek">Show case</button>
          <div class="muted small" id="session-stats"></div>
        </div>
        <button class="nav-arrow" id="fwd" aria-label="Next case">${chevron('right')}</button>
      </div>
    </div>`;

  const $pad = $app.querySelector('#pad');
  const $timer = $app.querySelector('#timer');
  const $hint = $app.querySelector('#hint');
  const $result = $app.querySelector('#result');
  const $scramble = $app.querySelector('#scramble');
  const $skipped = $app.querySelector('#skipped');
  const entry = () => history[pos];
  const unsolved = () => history.filter((e) => e.ms == null).length;

  /** Adds a new case to the history; false when a recap has no cases left. */
  function addCase() {
    let item;
    if (recap) {
      if (!queue.length) return false;
      item = ITEM_BY_KEY[queue.pop()];
    } else {
      const lastKey = history.at(-1)?.item.key;
      const choices = pool.length > 1 ? pool.filter((k) => k !== lastKey) : pool;
      item = ITEM_BY_KEY[choices[Math.floor(Math.random() * choices.length)]];
    }
    const e = { item, auf: randomAuf ? Math.floor(Math.random() * 4) : 0, scramble: null, ms: null };
    if (set === 'f2l') {
      // random-state scramble that doesn't reveal the case; setup moves if the solver isn't available
      f2lScramble(item, { auf: e.auf }).then((s) => {
        e.scramble = s ?? scrambleFor(item, e.auf);
        if (entry() === e) showScramble();
      });
    } else {
      e.scramble = scrambleFor(item, e.auf);
    }
    history.push(e);
    return true;
  }

  function showScramble() {
    const { scramble } = entry();
    $scramble.classList.toggle('loading', !scramble);
    $scramble.textContent = scramble ?? 'Generating scramble…';
  }

  /** Shows history[i]: a past solve opens with its time and case card. */
  function show(i) {
    clearTimeout(advanceTimer);
    pos = i;
    const e = entry();
    $skipped.hidden = true;
    $pad.hidden = false;
    $app.querySelector('#peek').hidden = false;
    showScramble();
    $app.querySelector('#progress').textContent = recap ? `${pos + 1}/${total}` : `${total} in pool`;
    $app.querySelector('#prev').disabled = pos === 0;
    $pad.className = 'timer-pad';
    if (e.ms != null) {
      timerState = 'review';
      $timer.textContent = fmt(e.ms);
      $hint.textContent = '';
      showResult();
    } else {
      timerState = 'idle';
      $timer.textContent = '0.00';
      $hint.textContent = 'Hold, then release to start';
      $result.hidden = true;
      syncPeek();
    }
  }

  function forward() {
    if (redoing) {
      const i = history.findIndex((e, k) => k > pos && e.ms == null);
      if (i >= 0) return show(i);
    } else if (pos < history.length - 1) return show(pos + 1);
    else if (addCase()) return show(history.length - 1);
    // Recap has shown every case: offer the skipped ones before finishing
    if (unsolved()) askSkipped();
    else finish();
  }

  function askSkipped() {
    clearTimeout(advanceTimer);
    timerState = 'review'; // the pad is hidden; keeps the space bar from starting a timer
    pos = history.length; // past the last case, so ‹ goes back to it
    const n = unsolved();
    $app.querySelector('#prev').disabled = false;
    $pad.hidden = true;
    $result.hidden = true;
    $app.querySelector('#peek').hidden = true;
    $scramble.classList.remove('loading');
    $scramble.textContent = `${n} skipped`;
    $skipped.hidden = false;
    $skipped.innerHTML = `
      <button class="button primary block" id="do-skipped">Do skipped cases</button>
      <button class="button block" id="finish">Finish</button>`;
    $skipped.querySelector('#do-skipped').addEventListener('click', () => {
      redoing = true;
      show(history.findIndex((e) => e.ms == null));
    });
    $skipped.querySelector('#finish').addEventListener('click', finish);
  }

  function back() {
    if (pos > 0 && timerState !== 'running') show(pos - 1);
  }

  // "Show case" opens the case card; while it is open the button reads "Hide case".
  function syncPeek() {
    $app.querySelector('#peek').textContent = $result.hidden ? 'Show case' : 'Hide case';
  }

  function showResult() {
    const { item, auf, ms } = entry();
    const stats = store.statsFor(item.key);
    $result.hidden = false;
    syncPeek();
    $result.innerHTML = `
      <div class="result-diagram">${diagram(item)}</div>
      <div class="result-info">
        <div class="case-name">${esc(item.name)}${item.angle ? ` · ${item.angle}` : ''}${item.nickname ? ` <span class="muted">${esc(item.nickname)}</span>` : ''}</div>
        ${auf ? `<div class="muted small">Do ${aufMoves(4 - auf)} first, then:</div>` : ''}
        <div class="alg">${algHtml(item.set, shownAlg(item))}</div>
        <div class="muted small">${ms != null ? `This: ${fmt(ms)} · ` : ''}Avg5: ${fmt(stats?.avg)} · Best: ${fmt(stats?.best)}</div>
        ${ms != null ? '<div class="row"><button class="button plain" id="drop">Delete time</button></div>' : ''}
      </div>`;
    $result.querySelector('#drop')?.addEventListener('click', () => {
      // Deleting makes the case unsolved, as if it was skipped: it can be redone or left.
      store.removeTime(item.key, entry().ms);
      entry().ms = null;
      updateSessionStats();
      show(pos);
    });
  }

  function updateSessionStats() {
    const times = history.filter((e) => e.ms != null).map((e) => e.ms);
    const mean = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null;
    $app.querySelector('#session-stats').textContent = times.length ? `${times.length} solves · mean ${fmt(mean)}` : '';
  }

  function finish() {
    const times = history.filter((e) => e.ms != null).map((e) => e.ms);
    const mean = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null;
    $app.querySelector('.session').innerHTML = `
      <h1 class="large-title">Recap done</h1>
      <div class="card stats-row">
        <div><div class="muted small">Solved</div><div class="stat">${times.length}/${total}</div></div>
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
      const ms = Math.round(performance.now() - start);
      cancelAnimationFrame(raf);
      $timer.textContent = fmt(ms);
      timerState = 'done';
      $pad.className = 'timer-pad';
      $hint.textContent = '';
      entry().ms = ms;
      store.addTime(entry().item.key, ms);
      updateSessionStats();
      advanceTimer = setTimeout(forward, PAUSE_MS);
      return;
    }
    if (timerState !== 'idle') return; // paused after a solve, or reviewing a solved case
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
      syncPeek();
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
  $app.querySelector('#prev').addEventListener('click', back);
  $app.querySelector('#fwd').addEventListener('click', () => { if (timerState !== 'running') forward(); });
  $app.querySelector('#peek').addEventListener('click', () => {
    if (timerState === 'running' || !entry()) return;
    if ($result.hidden) showResult();
    else { $result.hidden = true; syncPeek(); }
  });

  cleanup = () => {
    cancelAnimationFrame(raf);
    clearTimeout(holdTimer);
    clearTimeout(advanceTimer);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };
  updateSessionStats();
  forward();
}

// ---- settings --------------------------------------------------------------

function renderSettings() {
  const s = store.data.settings;
  page('Settings', `
    <h2 class="section">Trainer</h2>
    <div class="card">
      <label class="toggle-row">Random top-layer turn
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
      Hold white on the bottom and blue in front.</p></div>`);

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
