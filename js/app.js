import { md, inline, esc, plain } from './md.js';
import { store, applyTheme, effectiveTheme, LEVELS, isCleared, highestCleared, atTarget } from './store.js';
import { idx, init, loadInterview, loadLearning, loadExplain, explainedIn, isExplained, loadItemWithLinks, loadAll, allReady, itemsOfTopic, moduleOfItem } from './data.js';

const APP = document.getElementById('app');
const LEVEL_NAMES = { L1: 'Screening', L2: 'Core', L3: 'Deep' };
const TYPE_NAMES = { question: 'Question', scenario: 'Scenario', mcq: 'MCQ', practical: 'Practical' };
const TYPES = Object.keys(TYPE_NAMES);
const FU_VISIBLE = 3;
const ROWS_VISIBLE = 10;

// UI state for this visit only (not saved)
const ui = { drawer: false, revealed: {}, fuAll: {}, more: {}, homeFilter: 'all', learnOpen: {}, learnAll: false, timer: null, lastPath: null, shell: null };

// ---------- Icons ----------
const svg = (d, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  menu: svg('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', 16),
  searchLg: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
  moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  prev: svg('<path d="M15 6l-6 6 6 6"/>', 16),
  next: svg('<path d="M9 6l6 6-6 6"/>', 16),
  close: svg('<path d="M6 6l12 12M18 6L6 18"/>', 16),
  back: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 6 6v5"/>', 16),
};

// ---------- Small helpers ----------
const lvCls = (lv) => (lv || '').toLowerCase();
const badgeLv = (lv, sm) => `<span class="badge ${sm ? 'sm ' : ''}${lvCls(lv)}">${esc(lv)}${sm ? '' : ' · ' + LEVEL_NAMES[lv]}</span>`;
const badgeType = (type, sm) => `<span class="badge ${sm ? 'sm' : ''}">${esc(TYPE_NAMES[type] || type)}</span>`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const fmtDate = (t) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const fmtWhen = (t) => new Date(t).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const qs = (obj) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(obj)) if (v !== undefined && v !== null && v !== '' && v !== 'all') p.set(k, v);
  const s = p.toString();
  return s ? '?' + s : '';
};
const firstLine = (s, n = 140) => {
  const t = plain(s);
  return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t;
};
const titleOf = (it) => firstLine(it.prompt, 400);

function learnLink(ref) {
  const sub = idx.sub.get(ref);
  if (sub) return { href: `#/learn/${sub.topic.id}/${sub.id}`, id: sub.topic.id, title: sub.title };
  const t = idx.topic.get(ref);
  if (t) return { href: `#/learn/${t.id}`, id: t.id, title: t.title };
  return null;
}

// ---------- Router ----------
function parseRoute() {
  const raw = location.hash.replace(/^#/, '') || '/interview';
  const [path, query] = raw.split('?');
  return { path, parts: path.split('/').filter(Boolean).map(decodeURIComponent), params: new URLSearchParams(query || '') };
}

// Each route() call gets a number. A view that waited for a download checks it before painting,
// so a slow earlier page can't replace the page the visitor has since moved to.
let routeSeq = 0;
const stale = (seq) => seq !== routeSeq;

async function route() {
  const seq = ++routeSeq;
  const r = parseRoute();
  const [a, b, c] = r.parts;
  if (!a) { location.replace('#/interview'); return; }
  // Show a busy cursor if the page has to wait for a download.
  const busy = setTimeout(() => { if (!stale(seq)) document.documentElement.classList.add('busy'); }, 120);
  try {
    if (a === 'interview' && !b) return viewInterviewHome();
    if (a === 'interview' && b) return await viewTopicList(b, r.params, seq);
    if (a === 'q' && b) return await viewItem(b, r.params, seq);
    if (a === 'learn' && !b) return viewLearnHome();
    if (a === 'learn' && b) return await viewLearnTopic(b, c, seq);
    if (a === 'explain' && !b) return await viewExplainHome(seq);
    if (a === 'explain' && b) return await viewExplain(b, c, seq);
    if (a === 'search') return await viewSearch(r.params.get('q') || '', seq);
    return notFound();
  } catch (err) {
    console.error(err);
    if (stale(seq)) return;
    return paint({ tab: a === 'learn' || a === 'explain' ? a : 'interview', title: 'Error', main: `<div class="narrow"><div class="empty">${esc(err.message)}</div></div>` });
  } finally {
    clearTimeout(busy);
    if (!stale(seq)) document.documentElement.classList.remove('busy');
  }
}

// Re-render the current route, keeping the scroll position.
async function rerender() {
  const y = window.scrollY;
  await route();
  window.scrollTo(0, y);
}

window.addEventListener('hashchange', async () => {
  ui.drawer = false;
  stopTimer();
  const { path } = parseRoute();
  const samePage = path === ui.lastPath;
  ui.lastPath = path;
  await route();
  // Coming back from a Basics page returns to the line the visitor left.
  if (ui.returnTo && ui.returnTo.path === path) { window.scrollTo(0, ui.returnTo.y); ui.returnTo = null; return; }
  if (!samePage && !/^\/learn\/[^/]+\/[^/]+/.test(path)) window.scrollTo(0, 0);
});

// ---------- Shell ----------
function header(tab) {
  const s = store.get();
  const last = tab === 'interview' ? s.last : s.lastLearn;
  const dark = effectiveTheme() === 'dark';
  return `<header class="topbar">
    <button type="button" class="iconbtn menu-btn" aria-label="Open menu" data-act="drawer-open">${I.menu}</button>
    <a href="#/interview" class="brand">AI Engineer Prep</a>
    <nav class="tabs" aria-label="Sections">
      <a href="#/interview" class="tab ${tab === 'interview' ? 'on' : ''}">Interview</a>
      <a href="#/learn" class="tab ${tab === 'learn' ? 'on' : ''}">Learning</a>
      <a href="#/explain" class="tab ${tab === 'explain' ? 'on' : ''}">Explain</a>
    </nav>
    <div class="spacer"></div>
    <div class="search-wrap">
      <label class="search">${I.search}<span class="sr">Search</span><input type="search" id="top-search" placeholder="Search modules, questions and topics" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="top-suggest"></label>
      <div class="suggest" id="top-suggest" role="listbox" hidden></div>
    </div>
    <a href="#/search" class="iconbtn search-btn" aria-label="Search">${I.searchLg}</a>
    ${last ? `<a href="${esc(last.hash)}" class="continue">${tab === 'interview' ? 'Last visit' : 'Last read'}: <b>${esc(last.label)}</b></a>` : ''}
    <button type="button" class="iconbtn" aria-label="${dark ? 'Switch to light mode' : 'Switch to dark mode'}" data-act="theme">${dark ? I.sun : I.moon}</button>
  </header>`;
}

function sidebarHtml(tab, current) {
  if (tab === 'explain') return explainSidebar(current);
  const curMod = current ? current.split('.')[0] : null;
  const rows = idx.modules.map((m) => {
    const open = m.id === curMod;
    const done = m.topics.filter(atTarget).length;
    const first = m.topics[0];
    const href = tab === 'learn' ? `#/learn/${first.id}` : `#/interview/${first.id}`;
    const lv = tab === 'learn' ? '' : `<span class="lv">${done}/${m.topics.length}</span>`;
    const sub = open ? `<div class="side-sub">${m.topics.map((t) =>
      `<a href="${tab === 'learn' ? '#/learn/' : '#/interview/'}${t.id}" class="side-subitem ${t.id === current ? 'on' : ''}">${esc(t.id)} ${esc(t.title)}</a>`).join('')}</div>` : '';
    return `<a href="${href}" class="side-item ${open ? 'on' : ''}"><span>${esc(m.id)}. ${esc(m.short)}</span>${lv}</a>${sub}`;
  }).join('');
  return `<div class="side-label">Modules</div>${rows}`;
}

function drawerHtml(tab, current) {
  return `<div class="scrim" data-act="drawer-close"></div>
    <nav class="drawer" aria-label="Modules">
      <div class="drawer-head"><span class="side-label" style="padding:0">${{ learn: 'Learning', explain: 'Explain' }[tab] || 'Interview'}</span>
      <button type="button" class="iconbtn" aria-label="Close menu" data-act="drawer-close">${I.close}</button></div>
      ${sidebarHtml(tab, current)}
    </nav>`;
}

// Open or close the phone menu without redrawing the page under it.
function setDrawer(open) {
  ui.drawer = open;
  const shell = APP.querySelector('.app');
  shell.querySelectorAll(':scope > .scrim, :scope > .drawer').forEach((n) => n.remove());
  if (open && ui.shell) shell.insertAdjacentHTML('beforeend', drawerHtml(ui.shell.tab, ui.shell.current));
}

function paint({ tab, title, main, current = null, sidebar = true, after }) {
  document.title = `${title} · AI Engineer Prep`;
  ui.shell = { tab, current };
  const side = sidebar ? `<aside class="sidebar" aria-label="Modules">${sidebarHtml(tab, current)}</aside>` : '';
  const drawer = ui.drawer ? drawerHtml(tab, current) : '';
  const sideY = APP.querySelector('.sidebar')?.scrollTop || 0;
  APP.innerHTML = `<div class="app">${header(tab)}<div class="layout">${side}<main class="content" id="main">${main}</main></div>${drawer}</div>`;
  // The module list keeps its scroll position across pages; the current topic stays in view.
  const sideEl = APP.querySelector('.sidebar');
  if (sideEl) {
    sideEl.scrollTop = sideY;
    const on = sideEl.querySelector('.side-subitem.on') || sideEl.querySelector('.side-item.on');
    if (on && (on.offsetTop < sideEl.scrollTop || on.offsetTop + on.offsetHeight > sideEl.scrollTop + sideEl.clientHeight)) {
      sideEl.scrollTop = on.offsetTop - sideEl.clientHeight / 3;
    }
  }
  if (after) after();
}

function notFound() {
  paint({ tab: 'interview', title: 'Not found', sidebar: false, main: `<div class="narrow wide"><div class="empty">That page doesn't exist. <a href="#/interview">Go to Interview</a></div></div>` });
}

// ---------- Interview: home ----------
function viewInterviewHome() {
  const s = store.get();
  const stats = idx.modules.map((m) => {
    const done = m.topics.filter(atTarget).length;
    const started = m.topics.some((t) => highestCleared(t.id));
    const status = done === m.topics.length ? 'target' : started ? 'progress' : 'new';
    return { m, done, status };
  });
  const count = (st) => stats.filter((x) => x.status === st).length;
  const f = ui.homeFilter;
  const shown = stats.filter((x) => f === 'all' || x.status === f);
  const chip = (key, label, n) => `<button type="button" class="chip ${f === key ? 'on' : ''}" data-act="home-filter" data-v="${key}">${label}${n !== undefined ? ` <span class="n">${n}</span>` : ''}</button>`;
  const maxTarget = (m) => m.topics.reduce((a, t) => (t.target > a ? t.target : a), 'L1');

  const cards = shown.map(({ m, done }) => `<a href="#/interview/${m.topics[0].id}" class="mcard">
      <div class="row between"><span class="mn">MODULE ${esc(m.id)}</span><span class="badge sm ${lvCls(maxTarget(m))}">up to ${maxTarget(m)}</span></div>
      <span class="mt">${esc(m.title)}</span>
      <div class="pips" aria-hidden="true">${m.topics.map((t) => `<span class="pip ${atTarget(t) ? 'done' : ''}"></span>`).join('')}</div>
      <span class="ms">${done === m.topics.length ? `All ${m.topics.length} topics at target` : done ? `${done} of ${m.topics.length} topics at target` : `Not started · ${plural(m.topics.length, 'topic')}`}</span>
    </a>`).join('');

  const resume = s.last ? `<div class="resume"><div class="rt">
      <span class="label">Continue where you left off</span>
      <span class="rl">${esc(s.last.label)}</span>
      <span class="sub">${esc(s.last.sub || '')}${s.last.at ? ` · ${fmtWhen(s.last.at)}` : ''}</span>
    </div><a href="${esc(s.last.hash)}" class="btn primary">Continue</a></div>` : '';

  paint({
    tab: 'interview', title: 'Interview', sidebar: false,
    main: `<div class="wide" style="display:flex;flex-direction:column;gap:16px">
      <div style="display:flex;flex-direction:column;gap:6px"><h1 class="h1">Interview practice</h1>
      <p class="sub">Every topic has a target level for this role. Clear it, then move on.</p></div>
      ${resume}
      <div class="row between" style="margin-top:8px"><span class="label">${idx.modules.length} modules</span>
        <div class="filters">${chip('all', 'All')}${chip('progress', 'In progress', count('progress'))}${chip('new', 'Not started', count('new'))}${chip('target', 'At target', count('target'))}</div></div>
      ${shown.length ? `<div class="grid-cards">${cards}</div>` : `<div class="empty">No modules here yet.</div>`}
    </div>`,
  });
}

// ---------- Interview: topic list ----------
async function viewTopicList(topicId, params, seq) {
  const t = idx.topic.get(topicId);
  if (!t) return notFound();
  await loadInterview(t.module.id);
  if (stale(seq)) return;
  const s = store.get();
  const all = itemsOfTopic(t.id);
  const type = params.get('type') || 'all';
  const unseen = params.get('unseen') === '1';
  const nofu = params.get('nofu') === '1';
  const isFu = (it) => (idx.parents.get(it.id) || []).length > 0;
  const items = all.filter((it) => (type === 'all' || it.type === type) && (!unseen || !s.seen[it.id]) && (!nofu || !isFu(it)));
  const seenCount = all.filter((it) => s.seen[it.id]).length;
  const link = (o) => `#/interview/${t.id}${qs({ type, unseen: unseen ? '1' : '', nofu: nofu ? '1' : '', ...o })}`;

  const typeChips = [['all', 'All types', all.length], ...TYPES.map((k) => [k, TYPE_NAMES[k], all.filter((i) => i.type === k).length])]
    .map(([k, label, n]) => `<a href="${link({ type: k })}" class="chip ${type === k ? 'on' : ''}">${label} <span class="n">${n}</span></a>`).join('');

  const groups = LEVELS.filter((lv) => lv <= t.target || all.some((i) => i.level === lv)).map((lv) => {
    const lvItems = items.filter((i) => i.level === lv);
    const lvAll = all.filter((i) => i.level === lv);
    const lvSeen = lvAll.filter((i) => s.seen[i.id]).length;
    const cleared = isCleared(t.id, lv);
    const key = `${t.id}:${lv}`;
    const visible = ui.more[key] ? lvItems : lvItems.slice(0, ROWS_VISIBLE);
    const rows = visible.map((it) => {
      const fuN = (it.followups || []).length;
      return `<a href="#/q/${esc(it.id)}${qs({ level: lv, type })}" class="qrow">
        <span class="dot ${s.seen[it.id] ? 'seen' : ''}" aria-hidden="true"></span>
        <span class="typecol">${badgeType(it.type, true)}</span>
        <span class="q">${esc(titleOf(it))}</span>
        <span class="rmeta">${fuN ? `<span>${plural(fuN, 'follow-up')}</span>` : ''}<span>${s.seen[it.id] ? 'Seen ' + fmtDate(s.seen[it.id]) : 'Not seen'}</span></span>
      </a>`;
    }).join('');
    return `<section class="section">
      <div class="lvhead">
        ${badgeLv(lv)}${lv === t.target ? '<span class="badge sm">Target</span>' : ''}
        <span class="count">${plural(lvAll.length, 'item')}${lvAll.length ? ` · ${lvSeen} seen` : ''}</span>
        <span class="spacer"></span>
        ${cleared ? `<span class="badge ok">Cleared</span><button type="button" class="btn ghost" data-act="uncleared" data-topic="${t.id}" data-lv="${lv}">Undo</button>`
          : `<button type="button" class="btn" data-act="cleared" data-topic="${t.id}" data-lv="${lv}">Mark ${lv} cleared</button>`}
      </div>
      ${lvItems.length ? `<div class="qlist">${rows}</div>` : `<div class="empty">${lvAll.length ? 'No items match these filters.' : 'No items written for this level yet.'}</div>`}
      ${lvItems.length > ROWS_VISIBLE ? `<button type="button" class="btn" style="align-self:flex-start" data-act="more" data-key="${key}">${ui.more[key] ? 'Show fewer' : `Show ${lvItems.length - ROWS_VISIBLE} more`}</button>` : ''}
    </section>`;
  }).join('');

  const hc = highestCleared(t.id);
  paint({
    tab: 'interview', title: `${t.id} ${t.title}`, current: t.id,
    main: `<div class="narrow">
      <div style="display:flex;flex-direction:column;gap:4px">
        <div class="crumbs"><a href="#/interview">Interview</a><span aria-hidden="true">/</span><span>${esc(t.module.id)}. ${esc(t.module.short)}</span></div>
        <h1 class="h1">${esc(t.id)} ${esc(t.title)}</h1>
        <p class="sub">${plural(all.length, 'item')} · target level ${t.target}${hc ? ` · cleared ${hc}` : ''} · you've seen ${seenCount}</p>
      </div>
      <div class="filters"><span class="flabel">Type</span>${typeChips}<span class="divider-v"></span>
        <a href="${link({ unseen: unseen ? '' : '1' })}" class="chip ${unseen ? 'on' : ''}">Unseen only</a>
        <a href="${link({ nofu: nofu ? '' : '1' })}" class="chip ${nofu ? 'on' : ''}">Hide follow-ups</a></div>
      ${all.length ? groups : `<div class="empty">No questions written for this topic yet. Read it in <a href="#/learn/${t.id}">Learning</a>.</div>`}
    </div>`,
  });
}

// ---------- Interview: one item ----------
async function viewItem(id, params, routeId) {
  const it = await loadItemWithLinks(id);
  if (stale(routeId)) return;
  if (!it) return notFound();
  const t = idx.topic.get(it.topic);
  if (!t) return notFound();
  await loadInterview(t.module.id);
  const s = store.get();

  // Sequence for prev / next
  const pid = params.get('parent');
  const parent = pid ? await loadItemWithLinks(pid) : null;
  if (stale(routeId)) return;
  let seq, posLabel, navQuery;
  const level = params.get('level') || 'all';
  const type = params.get('type') || 'all';
  if (parent && (parent.followups || []).includes(id)) {
    seq = parent.followups.filter((f) => idx.item.has(f));
    posLabel = (i, n) => `Follow-up ${i} of ${n}`;
    navQuery = qs({ parent: pid });
  } else {
    seq = itemsOfTopic(t.id).filter((i) => (level === 'all' || i.level === level) && (type === 'all' || i.type === type)).map((i) => i.id);
    if (!seq.includes(id)) seq = [id];
    posLabel = (i, n) => `${i} of ${n}`;
    navQuery = qs({ level, type });
  }
  const pos = seq.indexOf(id);
  const prevId = seq[pos - 1];
  const nextId = seq[pos + 1];
  if (stale(routeId)) return;

  // Remember the visit
  store.update((st) => {
    st.seen[id] = Date.now();
    st.last = { hash: location.hash, label: `${t.id} ${t.title}, ${TYPE_NAMES[it.type]} ${pos + 1}`, sub: `Module ${t.module.id} · ${t.module.short} · ${it.level}`, at: Date.now() };
  });

  // Parent bar
  const parentId = parent ? pid : (idx.parents.get(id) || [])[0];
  if (parentId && !idx.item.has(parentId)) await loadItemWithLinks(parentId);
  if (stale(routeId)) return;
  const p = parentId && idx.item.get(parentId);
  const parentBar = p ? `<a href="#/q/${esc(p.id)}" class="parent">${I.back}<span>Follow-up of</span>${badgeLv(p.level, true)}<span class="pt">${esc(titleOf(p))}</span></a>` : '';

  // Level and type filters (topic sequence only)
  let filters = '';
  if (!parent) {
    const topicItems = itemsOfTopic(t.id);
    const firstOf = (lv, ty) => topicItems.find((i) => (lv === 'all' || i.level === lv) && (ty === 'all' || i.type === ty));
    const lvChip = (lv, label) => {
      const n = topicItems.filter((i) => (lv === 'all' || i.level === lv) && (type === 'all' || i.type === type)).length;
      const f = firstOf(lv, type);
      return f ? `<a href="#/q/${esc(f.id)}${qs({ level: lv, type })}" class="chip ${level === lv ? 'on' : ''}">${label}${lv !== 'all' ? ` <span class="n">${n}</span>` : ''}</a>`
        : `<button type="button" class="chip" disabled>${label} <span class="n">0</span></button>`;
    };
    const tyChip = (ty, label) => {
      const f = firstOf(level, ty);
      return f ? `<a href="#/q/${esc(f.id)}${qs({ level, type: ty })}" class="chip ${type === ty ? 'on' : ''}">${label}</a>`
        : `<button type="button" class="chip" disabled>${label}</button>`;
    };
    filters = `<div class="filters"><span class="flabel">Level</span>${lvChip('all', 'All')}${LEVELS.map((l) => lvChip(l, l)).join('')}
      <span class="divider-v"></span><span class="flabel">Type</span>${tyChip('all', 'All types')}${TYPES.map((k) => tyChip(k, TYPE_NAMES[k])).join('')}</div>`;
  }

  const cleared = isCleared(t.id, it.level);
  const nav = `<div class="row" style="font-size:13px;color:var(--muted)">
      <span>${posLabel(pos + 1, seq.length)}</span>
      ${prevId ? `<a href="#/q/${esc(prevId)}${navQuery}" class="iconbtn" aria-label="Previous">${I.prev}</a>` : `<button type="button" class="iconbtn" aria-label="Previous" disabled>${I.prev}</button>`}
      ${nextId ? `<a href="#/q/${esc(nextId)}${navQuery}" class="iconbtn" aria-label="Next">${I.next}</a>` : `<button type="button" class="iconbtn" aria-label="Next" disabled>${I.next}</button>`}
    </div>`;

  const timerHtml = it.type === 'practical' && it.time_limit_min ? timerBlock(it) : '';
  // The first paragraph is the heading; anything after it (code blocks etc.) renders as Markdown below.
  const [promptHead, ...promptRest] = String(it.prompt || '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/);
  const promptBody = promptRest.join('\n\n');
  const body = it.type === 'mcq' ? mcqBody(it, s) : it.type === 'practical' ? practicalBody(it, s) : answerBody(it, s);

  paint({
    tab: 'interview', title: titleOf(it).slice(0, 60), current: t.id,
    main: `<div class="narrow">
      <div class="row between" style="align-items:flex-end;gap:12px">
        <div style="display:flex;flex-direction:column;gap:4px">
          <div class="crumbs"><a href="#/interview">Interview</a><span aria-hidden="true">/</span><span>${esc(t.module.id)}. ${esc(t.module.short)}</span><span aria-hidden="true">/</span><a href="#/interview/${t.id}">${esc(t.id)} ${esc(t.title)}</a></div>
          <h1 class="h1">${esc(t.id)} ${esc(t.title)}</h1>
        </div>
        <div class="row" style="font-size:13px;color:var(--muted)">
          <span>${highestCleared(t.id) ? `Cleared <strong style="color:var(--text)">${highestCleared(t.id)}</strong> · ` : ''}target <strong style="color:var(--text)">${t.target}</strong></span>
          ${cleared ? `<span class="badge ok">${it.level} cleared</span>` : `<button type="button" class="btn" data-act="cleared" data-topic="${t.id}" data-lv="${it.level}">Mark ${it.level} cleared</button>`}
        </div>
      </div>
      ${filters}
      ${parentBar}
      <article class="card">
        <div class="row between">
          <div class="row">${badgeLv(it.level)}${badgeType(it.type)}<span class="badge id hide-sm">${esc(it.id)}</span></div>
          ${timerHtml || nav}
        </div>
        <div class="section" style="gap:8px">
          <h2 class="qtitle">${inline(promptHead)}</h2>
          ${promptBody ? md(promptBody) : ''}
          ${it.context ? `<div class="context">${md(it.context)}</div>` : ''}
        </div>
        ${body}
        <div class="split">${followupsBlock(it)}${learnBlock(it)}</div>
      </article>
      ${timerHtml ? `<div class="row between">${nav}</div>` : `<div class="row" style="justify-content:flex-end">${nav}</div>`}
    </div>`,
  });
}

function checklistBlock(it, s) {
  const list = it.checklist || [];
  if (!list.length) return '';
  const ticked = s.checks[it.id] || [];
  // Items with a spoken answer mark which points it must cover; the rest are bonus. Ticks keep their original index.
  const must = it.must || [];
  const box = (c, i) => `<label class="check ${ticked.includes(i) ? 'done' : ''}"><input type="checkbox" data-check="${esc(it.id)}" data-i="${i}" ${ticked.includes(i) ? 'checked' : ''}><span>${inline(c)}</span></label>`;
  const group = (keep) => `<div class="checks">${list.map((c, i) => (keep(i) ? box(c, i) : '')).join('')}</div>`;
  const bonus = list.length > must.length;
  return `<section class="section">
    <div class="row between"><span class="label" id="chk-count">Checklist · ${ticked.length} of ${list.length} covered</span>
    <button type="button" class="btn ghost" data-act="clear-checks" data-id="${esc(it.id)}">Clear ticks</button></div>
    ${must.length ? `<span class="sub">Must say</span>${group((i) => must.includes(i))}${bonus ? `<span class="sub">Bonus, if they dig deeper</span>${group((i) => !must.includes(i))}` : ''}` : group(() => true)}
  </section>`;
}

function gate(it, text, label) {
  return `<div class="gate"><span>${text}</span><button type="button" class="btn primary" data-act="reveal" data-id="${esc(it.id)}">${label}</button></div>`;
}

function answerBody(it, s) {
  if (!ui.revealed[it.id]) return gate(it, 'Answer and checklist are hidden. Ask the question first.', 'Show answer');
  if (it.say) {
    return `<section class="section">
      <div class="row between"><span class="label">Say this</span><button type="button" class="btn ghost" data-act="hide" data-id="${esc(it.id)}">Hide answer</button></div>
      <div class="prose">${md(it.say, 3)}</div>
    </section>
    <details class="deeper"><summary>If they dig deeper</summary><div class="prose">${md(it.answer, 3)}</div></details>${checklistBlock(it, s)}`;
  }
  return `<section class="section">
      <div class="row between"><span class="label">Model answer</span><button type="button" class="btn ghost" data-act="hide" data-id="${esc(it.id)}">Hide answer</button></div>
      <div class="prose">${md(it.answer, 3)}</div>
    </section>${checklistBlock(it, s)}`;
}

function mcqBody(it, s) {
  const picked = s.mcq[it.id];
  const revealed = !!ui.revealed[it.id];
  const keys = 'ABCDEFGH';
  const opts = (it.options || []).map((o, i) => {
    let cls = '', tag = '';
    if (revealed && i === it.correct) { cls = 'correct'; tag = picked === i ? 'Correct · your pick' : 'Correct'; }
    else if (revealed && i === picked) { cls = 'wrong'; tag = 'Your pick'; }
    else if (!revealed && i === picked) cls = 'chosen';
    return `<button type="button" class="opt ${cls}" data-act="pick" data-id="${esc(it.id)}" data-i="${i}" ${revealed ? 'disabled' : ''} aria-pressed="${picked === i}">
      <span class="key">${keys[i]}</span>
      <span class="body"><span>${inline(o.text)}</span>${revealed && o.why ? `<span class="why">${inline(o.why)}</span>` : ''}</span>
      ${tag ? `<span class="tag">${tag}</span>` : ''}
    </button>`;
  }).join('');
  const status = revealed
    ? (picked === undefined ? `Correct answer: ${keys[it.correct]}.` : picked === it.correct ? 'Correct.' : `Your pick: ${keys[picked]}. Correct answer: ${keys[it.correct]}.`)
    : (picked === undefined ? 'Pick an option.' : `Picked ${keys[picked]}. Show the answer when ready.`);
  return `<div class="opts" role="group" aria-label="Options">${opts}</div>
    <div class="row between"><span class="sub">${status}</span>
      <div class="row"><button type="button" class="btn" data-act="mcq-reset" data-id="${esc(it.id)}">Try again</button>
      ${revealed ? '' : `<button type="button" class="btn primary" data-act="reveal" data-id="${esc(it.id)}">Show answer</button>`}</div></div>
    ${revealed && it.answer ? `<section class="section"><span class="label">Explanation</span><div class="prose">${md(it.answer, 3)}</div></section>` : ''}
    ${revealed ? checklistBlock(it, s) : ''}`;
}

function practicalBody(it, s) {
  const meta = Object.entries(it.meta || {});
  const metaHtml = meta.length ? `<div class="meta-grid">${meta.map(([k, v]) => `<div class="meta"><span class="mk">${esc(k)}</span><span class="mv">${inline(v)}</span></div>`).join('')}</div>` : '';
  const brief = it.brief ? `<section class="section"><span class="label">Brief</span><div class="prose">${md(it.brief, 3)}</div></section>` : '';
  const sol = ui.revealed[it.id]
    ? `<section class="section"><div class="row between"><span class="label">Reference solution</span><button type="button" class="btn ghost" data-act="hide" data-id="${esc(it.id)}">Hide solution</button></div>
        <div class="prose">${md(it.answer, 3)}</div></section>${checklistBlock(it, s)}`
    : gate(it, 'Solution and checklist are hidden until the time is up.', 'Show solution');
  return metaHtml + brief + sol;
}

function timerBlock(it) {
  const tm = ui.timer && ui.timer.id === it.id ? ui.timer : null;
  const left = tm ? tm.left : it.time_limit_min * 60;
  const running = tm && tm.running;
  return `<div class="timer ${left < 0 ? 'over' : ''}" id="timer">
    <span class="time" id="timer-time">${fmtClock(left)}</span>
    <button type="button" class="btn ${running ? '' : 'primary'}" data-act="timer" data-id="${esc(it.id)}" data-min="${it.time_limit_min}">${running ? 'Pause' : tm ? 'Resume' : 'Start timer'}</button>
    ${tm ? `<button type="button" class="btn ghost" data-act="timer-reset">Reset</button>` : ''}
  </div>`;
}

function fmtClock(sec) {
  const neg = sec < 0;
  const a = Math.abs(sec);
  return `${neg ? '−' : ''}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
}

function followupsBlock(it) {
  const list = (it.followups || []).map((f) => idx.item.get(f)).filter(Boolean);
  const visible = ui.fuAll[it.id] ? list : list.slice(0, FU_VISIBLE);
  const cards = visible.map((f) => {
    const n = (f.followups || []).length;
    return `<a href="#/q/${esc(f.id)}?parent=${esc(it.id)}" class="fu">
      <span class="m">${badgeLv(f.level, true)}${badgeType(f.type, true)}<span class="k">${n ? plural(n, 'follow-up') : ''}</span></span>
      <span class="t">${esc(titleOf(f))}</span></a>`;
  }).join('');
  const more = list.length > FU_VISIBLE
    ? `<button type="button" class="btn" data-act="fu-more" data-id="${esc(it.id)}">${ui.fuAll[it.id] ? 'Show fewer' : `Show ${list.length - FU_VISIBLE} more follow-ups`}</button>` : '';
  return `<section class="section"><span class="label">Follow-ups · ${list.length}</span>
    ${list.length ? `<div class="stack">${cards}${more}</div>` : '<span class="none">No follow-ups.</span>'}</section>`;
}

function learnBlock(it) {
  const links = (it.learn || []).map(learnLink).filter(Boolean);
  return `<section class="section"><span class="label">Learn the topics · ${links.length}</span>
    ${links.length ? `<div class="taglinks">${links.map((l) => `<a href="${l.href}" class="tl"><span class="id">${esc(l.id)}</span>${esc(l.title)}</a>`).join('')}</div>` : '<span class="none">No linked topics.</span>'}</section>`;
}

// ---------- Timer ----------
function stopTimer() {
  if (ui.timer && ui.timer.h) clearInterval(ui.timer.h);
  ui.timer = null;
}
function tickTimer() {
  const tm = ui.timer;
  tm.left -= 1;
  const el = document.getElementById('timer-time');
  if (el) el.textContent = fmtClock(tm.left);
  const box = document.getElementById('timer');
  if (box) box.classList.toggle('over', tm.left < 0);
}

// ---------- Learning: home ----------
function viewLearnHome() {
  const s = store.get();
  const total = idx.modules.reduce((a, m) => a + m.topics.length, 0);
  const cards = idx.modules.map((m) => {
    const open = ui.learnAll || ui.learnOpen[m.id];
    const shown = open ? m.topics : m.topics.slice(0, 4);
    return `<div class="mcard">
      <span class="mn">MODULE ${esc(m.id)} · ${m.topics.length} TOPICS</span>
      <a href="#/learn/${m.topics[0].id}" class="mt">${esc(m.title)}</a>
      <ul>${shown.map((t) => `<li><a href="#/learn/${t.id}">${esc(t.id)} ${esc(t.title)}</a></li>`).join('')}</ul>
      ${m.topics.length > 4 ? `<button type="button" class="btn ghost" style="align-self:flex-start;padding:0" data-act="learn-open" data-m="${m.id}">${open ? 'Show fewer' : `+ ${m.topics.length - 4} more topics`}</button>` : ''}
    </div>`;
  }).join('');
  const resume = s.lastLearn ? `<div class="resume"><div class="rt">
      <span class="label">Continue reading</span><span class="rl">${esc(s.lastLearn.label)}</span>
      <span class="sub">${esc(s.lastLearn.sub || '')}${s.lastLearn.at ? ` · ${fmtWhen(s.lastLearn.at)}` : ''}</span>
    </div><a href="${esc(s.lastLearn.hash)}" class="btn primary">Continue</a></div>` : '';
  paint({
    tab: 'learn', title: 'Learning', sidebar: false,
    main: `<div class="wide" style="display:flex;flex-direction:column;gap:16px">
      <div style="display:flex;flex-direction:column;gap:6px"><h1 class="h1">Learning</h1>
      <p class="sub">The full syllabus, topic by topic. Read what your answers need.</p></div>
      ${resume}
      <div class="row between" style="margin-top:8px"><span class="label">${idx.modules.length} modules · ${total} topics</span>
        <button type="button" class="btn ghost" data-act="learn-all">${ui.learnAll ? 'Collapse topics' : 'Expand all topics'}</button></div>
      <div class="grid-cards">${cards}</div>
    </div>`,
  });
}

// ---------- Learning: topic ----------
async function viewLearnTopic(topicId, subId, seq) {
  const t = idx.topic.get(topicId);
  if (!t) return notFound();
  await loadLearning(t.module.id);
  if (stale(seq)) return;
  const L = idx.learning.get(t.id) || {};
  const subs = L.subtopics || {};
  const written = t.subtopics.filter((s) => subs[s.id]).length;
  const words = plain([L.intro, ...Object.values(subs)].join(' ')).split(' ').filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 200));
  const order = idx.topicOrder;
  const i = order.indexOf(t);
  const prev = order[i - 1];
  const next = order[i + 1];
  const active = subId && idx.sub.has(subId) ? subId : null;

  const sections = t.subtopics.map((s) => `<h2 id="s-${esc(s.id)}">${esc(s.title)}</h2>
    ${isExplained(s.id) ? `<a href="#/explain/${esc(s.id)}" class="xlink">New to this? Read the explanation</a>` : ''}
    ${subs[s.id] ? md(subs[s.id], 2) : `<div class="missing">Not written yet.</div>`}`).join('');

  const markRead = (sid) => {
    const sub = sid && idx.sub.get(sid);
    store.update((st) => {
      st.lastLearn = { hash: `#/learn/${t.id}${sub ? '/' + sub.id : ''}`, label: `${t.id} ${t.title}${sub ? ' · ' + sub.title : ''}`, sub: `Module ${t.module.id} · ${t.module.title}`, at: Date.now() };
    });
  };
  markRead(active);

  paint({
    tab: 'learn', title: `${t.id} ${t.title}`, current: t.id,
    main: `<div class="lwrap">
      <article class="article">
        <div class="crumbs" style="margin-bottom:10px"><a href="#/learn">Learning</a><span aria-hidden="true">/</span><span>${esc(t.module.id)}. ${esc(t.module.title)}</span></div>
        <h1>${esc(t.id)} ${esc(t.title)}</h1>
        <p class="sub" style="margin:0 0 8px">${plural(t.subtopics.length, 'sub-topic')}${written ? ` · about ${minutes} min` : ''}${written < t.subtopics.length ? ` · ${written} written` : ''}</p>
        ${L.intro ? md(L.intro, 2) : ''}
        ${sections}
        <div class="pager">
          ${prev ? `<a href="#/learn/${prev.id}" class="pg"><span class="pk">Previous</span>${esc(prev.id)} ${esc(prev.title)}</a>` : '<span></span>'}
          ${next ? `<a href="#/learn/${next.id}" class="pg next"><span class="pk">Next</span>${esc(next.id)} ${esc(next.title)}</a>` : ''}
        </div>
      </article>
      <nav class="toc" aria-label="On this page"><span class="label" style="padding:0 10px 8px">On this page</span>
        ${t.subtopics.map((s) => `<a href="#/learn/${t.id}/${s.id}" data-toc="${esc(s.id)}" class="${s.id === active ? 'on' : ''}">${esc(s.title)}</a>`).join('')}
      </nav>
    </div>`,
    after: () => {
      if (active) {
        const el = document.getElementById('s-' + active);
        if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
      }
      // After a jump to a sub-topic, keep its entry highlighted while the jump settles: near the
      // end of a page the browser can't bring its heading to the top, and the line would pick a later one.
      spy = { topic: t, markRead, current: active, holdUntil: active ? performance.now() + 1000 : 0 };
    },
  });
}

// ---------- Explain ----------
// Longer, from-scratch explanations of Learning sections, for readers new to the field.
// Basics pages (#/explain/basics/<id>) hold ideas that many explanations need.
const explainedModules = () => idx.modules.filter((m) => explainedIn(m.id).length);

function explainLink(ref) {
  const s = idx.sub.get(ref);
  if (s) return { href: `#/explain/${s.id}`, title: `${s.id} ${s.title}` };
  const b = idx.basics.get(ref);
  return b ? { href: `#/explain/basics/${ref}`, title: b.title } : null;
}

function explainSidebar(current) {
  const curMod = current && idx.sub.has(current) ? current.split('.')[0] : null;
  const link = (ref) => { const l = explainLink(ref); return l ? `<a href="${l.href}" class="side-subitem ${ref === current ? 'on' : ''}">${esc(l.title)}</a>` : ''; };
  const rows = explainedModules().map((m) => {
    const open = m.id === curMod;
    const ids = explainedIn(m.id);
    return `<a href="#/explain/${ids[0]}" class="side-item ${open ? 'on' : ''}"><span>${esc(m.id)}. ${esc(m.short)}</span></a>${open ? `<div class="side-sub">${ids.map(link).join('')}</div>` : ''}`;
  }).join('');
  return `<div class="side-label">Modules</div>${rows}
    <div class="side-label" style="padding-top:16px">Basics</div><div class="side-sub" style="margin-left:12px">${[...idx.basics.keys()].map(link).join('')}</div>`;
}

async function viewExplainHome(seq) {
  await loadExplain('basics');
  if (stale(seq)) return;
  const card = (kicker, title, refs) => `<div class="mcard"><span class="mn">${esc(kicker)}</span><span class="mt">${esc(title)}</span>
    <ul>${refs.map(explainLink).filter(Boolean).map((l) => `<li><a href="${l.href}">${esc(l.title)}</a></li>`).join('')}</ul></div>`;
  paint({
    tab: 'explain', title: 'Explain', sidebar: false,
    main: `<div class="wide" style="display:flex;flex-direction:column;gap:16px">
      <div style="display:flex;flex-direction:column;gap:6px"><h1 class="h1">Explain</h1>
      <p class="sub">The same topics as Learning, explained from scratch. Come here when a Learning section doesn't make sense yet, then go back to it.</p></div>
      <div class="grid-cards">${card('SHARED IDEAS', 'Basics', [...idx.basics.keys()])}${explainedModules().map((m) => card(`MODULE ${m.id}`, m.title, explainedIn(m.id))).join('')}</div>
    </div>`,
  });
}

async function viewExplain(id, basicsId, seq) {
  const s = idx.sub.get(id);
  await Promise.all([loadExplain('basics'), s && loadExplain(s.topic.module.id)]);
  if (stale(seq)) return;
  const ref = id === 'basics' ? basicsId : id;
  const page = id === 'basics' ? idx.basics.get(ref) : idx.explain.get(ref);
  if (!page) return notFound();
  const title = s ? `${s.id} ${s.title}` : page.title;
  const first = (page.first || []).map(explainLink).filter(Boolean);
  const body = md(page.body, 2).replace(/<p>\[\[figure:([\w-]+)\]\]<\/p>/g, (_, n) => (page.figures || {})[n] || '');
  let foot;
  if (s) {
    const ids = explainedIn(s.topic.module.id);
    const next = explainLink(ids[ids.indexOf(s.id) + 1]);
    foot = `<a href="#/learn/${s.topic.id}/${s.id}" class="pg"><span class="pk">Got it? Back to Learning</span>${esc(title)}</a>
      ${next ? `<a href="${next.href}" class="pg next"><span class="pk">Next explanation</span>${esc(next.title)}</a>` : ''}`;
  } else {
    const back = ui.returnTo && explainLink(ui.returnTo.ref);
    foot = back ? `<a href="${back.href}" class="pg"><span class="pk">Back to where you were</span>${esc(back.title)}</a>`
      : '<a href="#/explain" class="pg"><span class="pk">Back to</span>All explanations</a>';
  }
  paint({
    tab: 'explain', title, current: ref,
    main: `<article class="article">
      <div class="crumbs" style="margin-bottom:10px"><a href="#/explain">Explain</a><span aria-hidden="true">/</span><span>${s ? `${esc(s.topic.module.id)}. ${esc(s.topic.module.title)}` : 'Basics'}</span></div>
      <h1>${esc(title)}</h1>
      ${first.length ? `<p class="before">Helps to know first: ${first.map((l) => `<a href="${l.href}">${esc(l.title)}</a>`).join(', ')}</p>` : ''}
      ${body}
      <div class="pager">${foot}</div>
    </article>`,
  });
}

// Leaving an explanation for a Basics page: remember the spot, to come back to it.
document.addEventListener('click', (e) => {
  if (!e.target.closest('.article a[href^="#/explain/basics/"]')) return;
  const { path, parts } = parseRoute();
  if (parts[0] === 'explain' && parts[1] !== 'basics') ui.returnTo = { path, ref: parts[1], y: window.scrollY };
});

// Highlight the section being read and remember it. Runs once per frame while scrolling
// (not only after scrolling stops), so the list follows the page as it moves.
let spy = null;
let spyFrame = 0;
function updateSpy() {
  spyFrame = 0;
  if (!spy || !document.querySelector('.article')) { spy = null; return; }
  if (performance.now() < spy.holdUntil) return;
  // The reading line sits just below the top bar. Over the last screen of the page it moves
  // down to the bottom, so short sections at the end are reached too.
  const vh = window.innerHeight;
  const left = document.documentElement.scrollHeight - window.scrollY - vh;
  const line = left >= vh ? 140 : 140 + (vh - 140) * (1 - Math.max(0, left) / vh);
  let cur = null;
  for (const s of spy.topic.subtopics) {
    const el = document.getElementById('s-' + s.id);
    if (el && el.getBoundingClientRect().top < line) cur = s.id;
  }
  if (cur === spy.current) return;
  spy.current = cur;
  let on = null;
  document.querySelectorAll('[data-toc]').forEach((a) => {
    const hit = a.dataset.toc === cur;
    a.classList.toggle('on', hit);
    if (hit) on = a;
  });
  // Keep the highlighted entry visible inside the list without moving the page.
  const toc = on && on.closest('.toc');
  if (toc && (on.offsetTop < toc.scrollTop || on.offsetTop + on.offsetHeight > toc.scrollTop + toc.clientHeight)) {
    toc.scrollTop = on.offsetTop - toc.clientHeight / 2;
  }
  spy.markRead(cur);
}
window.addEventListener('scroll', () => {
  if (spy && !spyFrame) spyFrame = requestAnimationFrame(updateSpy);
}, { passive: true });
window.addEventListener('resize', () => {
  if (spy && !spyFrame) spyFrame = requestAnimationFrame(updateSpy);
});

// ---------- Search ----------
// Lower-cased search text per learning section and item, built once: the top-bar suggestions
// search on every keystroke, and lower-casing every answer each time was the slow part.
const hay = new WeakMap();
function hayOf(obj, make) {
  let h = hay.get(obj);
  if (h === undefined) { h = make().toLowerCase(); hay.set(obj, h); }
  return h;
}

// One search used by both the search page and the top-bar suggestions.
function searchAll(q) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const has = (h) => terms.length > 0 && terms.every((w) => h.includes(w));
  const hit = (text) => has(text.toLowerCase());
  const topics = [], learn = [], explain = [], items = [];
  const perModule = new Map(); // moduleId -> { topics: Set, items: n }
  const bump = (mid) => { if (!perModule.has(mid)) perModule.set(mid, { topics: new Set(), items: 0 }); return perModule.get(mid); };
  if (terms.length) {
    for (const t of idx.topicOrder) {
      const L = idx.learning.get(t.id) || {};
      const subTitles = t.subtopics.map((s) => s.title).join(' ');
      if (hit(`${t.id} ${t.title} ${t.module.title}`)) topics.push(t);
      if (hit(`${t.title} ${subTitles}`)) bump(t.module.id).topics.add(t.id);
      for (const s of t.subtopics) {
        const body = (L.subtopics || {})[s.id] || '';
        // Cache only once the section's text has loaded, so a later search sees it.
        const h = body ? hayOf(s, () => `${s.title} ${body}`) : s.title.toLowerCase();
        if (has(h)) { learn.push({ s, body }); bump(t.module.id).topics.add(t.id); }
      }
    }
    for (const [ref, page] of [...idx.explain, ...idx.basics]) {
      const l = explainLink(ref);
      if (l && has(hayOf(page, () => `${l.title} ${page.body}`))) explain.push({ l, body: page.body });
    }
    for (const it of idx.item.values()) {
      if (has(hayOf(it, () => [it.prompt, it.context, it.say, it.answer, it.brief, ...(it.checklist || []), ...(it.options || []).map((o) => o.text)].join(' ')))) {
        items.push(it);
        const mid = moduleOfItem(it.id) || (it.topic || '').split('.')[0];
        if (mid) bump(mid).items++;
      }
    }
  }
  const modules = idx.modules.map((m, order) => {
    const named = hit(`module ${m.id} ${m.title} ${m.short}`);
    const p = perModule.get(m.id) || { topics: new Set(), items: 0 };
    return { m, order, named, topicCount: p.topics.size, itemCount: p.items };
  }).filter((x) => x.named || x.topicCount || x.itemCount)
    .sort((a, b) => (b.named - a.named) || ((b.itemCount + b.topicCount) - (a.itemCount + a.topicCount)) || (a.order - b.order));
  return { terms, modules, topics, learn, explain, items };
}

const moduleOf = (it) => idx.module.get(moduleOfItem(it.id) || (it.topic || '').split('.')[0]);
const moduleHref = (m) => `#/interview/${m.topics[0].id}`;
const moduleMeta = ({ m, topicCount, itemCount }) => {
  const bits = [];
  if (itemCount) bits.push(plural(itemCount, 'matching question'));
  if (topicCount) bits.push(plural(topicCount, 'matching topic'));
  return bits.length ? bits.join(' · ') : `${plural(m.topics.length, 'topic')}`;
};

async function viewSearch(q, seq) {
  if (!allReady()) {
    paint({ tab: 'interview', title: 'Search', sidebar: false, main: `<div class="narrow wide"><div class="loading">Searching…</div></div>` });
    await loadAll();
    if (stale(seq)) return;
  }
  const { terms, modules, topics, learn, explain, items } = searchAll(q);
  const snippet = (text) => {
    const t = plain(text);
    const at = t.toLowerCase().indexOf(terms[0] || '');
    const start = Math.max(0, at - 60);
    return (start ? '…' : '') + t.slice(start, start + 180) + (t.length > start + 180 ? '…' : '');
  };
  const cap = 30;
  const sec = (label, list, fn) => list.length ? `<section class="section"><span class="label">${label} · ${list.length}</span><div class="results">${list.slice(0, cap).map(fn).join('')}</div>${list.length > cap ? `<span class="none">Showing the first ${cap}. Add a word to narrow it down.</span>` : ''}</section>` : '';
  const results = sec('Modules', modules, (x) => `<a href="${moduleHref(x.m)}" class="result"><span><span style="color:var(--muted)">Module ${esc(x.m.id)}</span> ${esc(x.m.title)}</span><span class="rs">${esc(moduleMeta(x))}</span></a>`)
    + sec('Questions', items, (it) => { const m = moduleOf(it); return `<a href="#/q/${esc(it.id)}" class="result"><span class="row">${badgeLv(it.level, true)}${badgeType(it.type, true)}<span class="badge sm id">${esc(it.topic)}</span>${m ? `<span class="rs">Module ${esc(m.id)} · ${esc(m.short)}</span>` : ''}</span><span>${esc(titleOf(it))}</span></a>`; })
    + sec('Learning sections', learn, ({ s, body }) => `<a href="#/learn/${s.topic.id}/${s.id}" class="result"><span><span style="color:var(--muted)">${esc(s.topic.id)}</span> ${esc(s.title)}</span>${body ? `<span class="rs">${esc(snippet(body))}</span>` : ''}</a>`)
    + sec('Explanations', explain, ({ l, body }) => `<a href="${l.href}" class="result"><span>${esc(l.title)}</span><span class="rs">${esc(snippet(body))}</span></a>`)
    + sec('Topics', topics, (t) => `<a href="#/interview/${t.id}" class="result"><span><span style="color:var(--muted)">${esc(t.id)}</span> ${esc(t.title)}</span><span class="rs">Module ${esc(t.module.id)} · ${esc(t.module.title)} · target ${t.target}</span></a>`);
  paint({
    tab: 'interview', title: q ? `Search: ${q}` : 'Search', sidebar: false,
    main: `<div class="narrow wide" style="max-width:860px">
      <h1 class="h1">Search</h1>
      <form class="bigsearch" id="search-form" role="search"><label class="sr" for="big-search">Search</label>
        <input type="search" id="big-search" value="${esc(q)}" placeholder="Search modules, questions, answers and topics" autocomplete="off">
        <button type="submit" class="btn primary" style="height:44px">Search</button></form>
      ${!terms.length ? '<p class="sub">Type a word or two, such as "RAG", "hybrid search" or "window function".</p>'
        : results || `<div class="empty">Nothing matches "${esc(q)}".</div>`}
    </div>`,
    after: () => { if (!q) document.getElementById('big-search')?.focus(); },
  });
}

// ---------- Top-bar suggestions ----------
let suggestTimer = null;
let suggestSeq = 0;

function closeSuggest() {
  const box = document.getElementById('top-suggest');
  if (box) { box.hidden = true; box.innerHTML = ''; }
  document.getElementById('top-search')?.setAttribute('aria-expanded', 'false');
}

async function updateSuggest(q) {
  const seq = ++suggestSeq;
  if (!q.trim()) { closeSuggest(); return; }
  await loadAll();
  const box = document.getElementById('top-suggest');
  const input = document.getElementById('top-search');
  if (seq !== suggestSeq || !box || !input || input.value !== q) return;
  const { modules, items, topics } = searchAll(q);
  const opt = (href, main, meta) => `<a href="${href}" class="sg-opt" role="option"><span class="sg-main">${main}</span>${meta ? `<span class="sg-meta">${meta}</span>` : ''}</a>`;
  const group = (label, html) => html ? `<div class="sg-label">${label}</div>${html}` : '';
  const modHtml = modules.slice(0, 4).map((x) => opt(moduleHref(x.m), `<span class="sg-id">Module ${esc(x.m.id)}</span> ${esc(x.m.title)}`, esc(moduleMeta(x)))).join('');
  const qHtml = items.slice(0, 6).map((it) => { const m = moduleOf(it); return opt(`#/q/${esc(it.id)}`, esc(firstLine(it.prompt, 110)), `${badgeLv(it.level, true)} ${esc(it.topic)}${m ? ` · Module ${esc(m.id)} · ${esc(m.short)}` : ''}`); }).join('');
  const tHtml = modules.length || items.length ? '' : topics.slice(0, 4).map((t) => opt(`#/interview/${t.id}`, `<span class="sg-id">${esc(t.id)}</span> ${esc(t.title)}`, `Module ${esc(t.module.id)} · ${esc(t.module.short)}`)).join('');
  const total = modules.length + items.length + topics.length;
  box.innerHTML = (group(`Modules · ${modules.length}`, modHtml) + group(`Questions · ${items.length}`, qHtml) + group(`Topics · ${topics.length}`, tHtml)
    || `<div class="sg-none">Nothing matches "${esc(q)}".</div>`)
    + (total ? `<a href="#/search?q=${encodeURIComponent(q.trim())}" class="sg-opt sg-all" role="option">See all results for "${esc(q.trim())}"</a>` : '');
  box.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

function moveSuggest(dir) {
  const opts = [...document.querySelectorAll('#top-suggest .sg-opt')];
  if (!opts.length) return;
  const cur = opts.findIndex((o) => o.classList.contains('on'));
  const next = cur === -1 ? (dir > 0 ? 0 : opts.length - 1) : (cur + dir + opts.length) % opts.length;
  opts.forEach((o, i) => o.classList.toggle('on', i === next));
  opts[next].scrollIntoView({ block: 'nearest' });
}

document.addEventListener('input', (e) => {
  if (e.target.id !== 'top-search') return;
  clearTimeout(suggestTimer);
  const q = e.target.value;
  suggestTimer = setTimeout(() => updateSuggest(q), 120);
});
document.addEventListener('focusin', (e) => { if (e.target.id === 'top-search' && e.target.value.trim()) updateSuggest(e.target.value); });
document.addEventListener('mousedown', (e) => { if (!e.target.closest('.search-wrap')) closeSuggest(); });
// Keep focus in the box while clicking a suggestion, so the click lands.
document.addEventListener('mousedown', (e) => { if (e.target.closest('#top-suggest')) e.preventDefault(); });

// ---------- Events ----------
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const id = el.dataset.id;
  switch (act) {
    case 'theme': {
      // Only the colours change: swap the button icon instead of redrawing the page.
      store.update((s) => { s.theme = effectiveTheme() === 'dark' ? 'light' : 'dark'; });
      applyTheme();
      const dark = effectiveTheme() === 'dark';
      el.innerHTML = dark ? I.sun : I.moon;
      el.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
      return;
    }
    case 'drawer-open': setDrawer(true); return;
    case 'drawer-close': setDrawer(false); return;
    case 'reveal': ui.revealed[id] = true; break;
    case 'hide': ui.revealed[id] = false; break;
    case 'fu-more': ui.fuAll[id] = !ui.fuAll[id]; break;
    case 'more': ui.more[el.dataset.key] = !ui.more[el.dataset.key]; break;
    case 'home-filter': ui.homeFilter = el.dataset.v; break;
    case 'learn-open': ui.learnOpen[el.dataset.m] = !ui.learnOpen[el.dataset.m]; break;
    case 'learn-all': ui.learnAll = !ui.learnAll; ui.learnOpen = {}; break;
    case 'cleared':
      store.update((s) => {
        const list = new Set(s.cleared[el.dataset.topic] || []);
        // Clearing a level also clears the levels below it.
        for (const lv of LEVELS) if (lv <= el.dataset.lv) list.add(lv);
        s.cleared[el.dataset.topic] = [...list].sort();
      });
      break;
    case 'uncleared':
      store.update((s) => {
        s.cleared[el.dataset.topic] = (s.cleared[el.dataset.topic] || []).filter((lv) => lv < el.dataset.lv);
      });
      break;
    case 'clear-checks': store.update((s) => { delete s.checks[id]; }); break;
    case 'pick': store.update((s) => { s.mcq[id] = Number(el.dataset.i); }); break;
    case 'mcq-reset': store.update((s) => { delete s.mcq[id]; }); ui.revealed[id] = false; break;
    case 'timer': {
      if (!ui.timer || ui.timer.id !== id) { stopTimer(); ui.timer = { id, left: Number(el.dataset.min) * 60, running: false, h: 0 }; }
      const tm = ui.timer;
      if (tm.running) { clearInterval(tm.h); tm.running = false; }
      else { tm.h = setInterval(tickTimer, 1000); tm.running = true; }
      break;
    }
    case 'timer-reset': stopTimer(); break;
    default: return;
  }
  await rerender();
});

document.addEventListener('change', (e) => {
  const box = e.target.closest('input[data-check]');
  if (!box) return;
  const id = box.dataset.check;
  const i = Number(box.dataset.i);
  store.update((s) => {
    const set = new Set(s.checks[id] || []);
    box.checked ? set.add(i) : set.delete(i);
    s.checks[id] = [...set].sort((a, b) => a - b);
  });
  box.closest('.check').classList.toggle('done', box.checked);
  const total = document.querySelectorAll('input[data-check]').length;
  const label = document.getElementById('chk-count');
  if (label) label.textContent = `Checklist · ${(store.get().checks[id] || []).length} of ${total} covered`;
});

document.addEventListener('keydown', (e) => {
  if (e.target.id === 'top-search') {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); moveSuggest(e.key === 'ArrowDown' ? 1 : -1); return; }
    if (e.key === 'Escape') { closeSuggest(); return; }
    if (e.key === 'Enter') {
      const on = document.querySelector('#top-suggest .sg-opt.on');
      closeSuggest();
      location.hash = on ? on.getAttribute('href') : `#/search?q=${encodeURIComponent(e.target.value.trim())}`;
      return;
    }
  }
  if (e.key === 'Escape' && ui.drawer) { setDrawer(false); return; }
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if (typing || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const btns = document.querySelectorAll('a.iconbtn[aria-label="Previous"], a.iconbtn[aria-label="Next"]');
    const want = e.key === 'ArrowLeft' ? 'Previous' : 'Next';
    const a = [...btns].find((b) => b.getAttribute('aria-label') === want);
    if (a) location.hash = a.getAttribute('href');
  }
  if (e.key === '/' ) { const s = document.getElementById('top-search'); if (s && s.offsetParent) { e.preventDefault(); s.focus(); } }
});

document.addEventListener('submit', (e) => {
  if (e.target.id !== 'search-form') return;
  e.preventDefault();
  const q = document.getElementById('big-search').value.trim();
  location.hash = `#/search?q=${encodeURIComponent(q)}`;
});

// ---------- Prefetch ----------
// When the pointer rests on a link (or a finger touches it, or it gets keyboard focus), start
// downloading the content file that page needs, so it is usually ready by the time of the click.
function prefetch(href) {
  if (!idx.modules.length) return;
  if (href.startsWith('#/search')) { loadAll().catch(() => {}); return; }
  const m = /^#\/(q|interview|learn|explain)\/([^/?]+)/.exec(href);
  if (!m) return;
  const key = decodeURIComponent(m[2]);
  if (m[1] === 'q') { loadInterview(moduleOfItem(key)).catch(() => {}); return; }
  if (m[1] === 'explain') { loadExplain(key.split('.')[0]).catch(() => {}); return; }
  const t = idx.topic.get(key);
  if (t) (m[1] === 'learn' ? loadLearning : loadInterview)(t.module.id).catch(() => {});
}
for (const type of ['pointerover', 'touchstart', 'focusin']) {
  document.addEventListener(type, (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    // Searching needs every file: start on focusing a search box, while the words are typed.
    if (type === 'focusin' && (t.id === 'top-search' || t.id === 'big-search')) { prefetch('#/search'); return; }
    const a = t.closest('a[href^="#/"]');
    if (a) prefetch(a.getAttribute('href'));
  }, { passive: true });
}

// Follow the device theme until the visitor picks one.
if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
  if (store.get().theme) return;
  applyTheme();
  const btn = document.querySelector('[data-act="theme"]');
  const dark = effectiveTheme() === 'dark';
  if (btn) { btn.innerHTML = dark ? I.sun : I.moon; btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode'); }
});

// ---------- Start ----------
(async function start() {
  applyTheme();
  try {
    await init();
  } catch (err) {
    APP.innerHTML = `<div class="loading">Couldn't load the content files.<br>${location.protocol === 'file:' ? 'Open the site through a web server (GitHub Pages, or run <code>python -m http.server</code> in the site folder).' : esc(err.message)}</div>`;
    return;
  }
  ui.lastPath = parseRoute().path;
  await route();
  const { parts } = parseRoute();
  if (!(parts[0] === 'learn' && parts[2])) window.scrollTo(0, 0);
})();
