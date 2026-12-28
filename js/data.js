// Loads the syllabus, the manifest and per-module content files on demand.
const ROOT = 'data/';

const cache = {
  syllabus: null,
  manifest: null,
  interview: new Map(), // moduleId -> Promise<file>
  learning: new Map(),
  explain: new Map(),  // moduleId or 'basics' -> Promise<file>
};

export const idx = {
  modules: [],
  module: new Map(),   // '8' -> module
  topic: new Map(),    // '8.3' -> topic (with .module)
  sub: new Map(),      // '8.3.1' -> subtopic (with .topic)
  topicOrder: [],      // every topic in syllabus order
  item: new Map(),     // itemId -> item
  parents: new Map(),  // itemId -> [parent ids]
  learning: new Map(), // topicId -> { intro, subtopics: {id: md} }
  explain: new Map(),  // subtopicId -> { first: [refs], body, figures }
  basics: new Map(),   // basics page id -> { title, first, body, figures }
};

// Default HTTP caching: GitHub Pages keeps files fresh for 10 minutes, and the <link rel=preload>
// requests in index.html are only reused by a fetch with matching (default) options.
async function getJSON(path) {
  const res = await fetch(ROOT + path);
  if (!res.ok) throw new Error(`Could not load ${path} (${res.status})`);
  return res.json();
}

export async function init() {
  const [syllabus, manifest] = await Promise.all([getJSON('syllabus.json'), getJSON('manifest.json')]);
  cache.syllabus = syllabus;
  cache.manifest = manifest;
  idx.modules = syllabus.modules;
  for (const m of syllabus.modules) {
    idx.module.set(m.id, m);
    for (const t of m.topics) {
      t.module = m;
      idx.topic.set(t.id, t);
      idx.topicOrder.push(t);
      for (const s of t.subtopics) { s.topic = t; idx.sub.set(s.id, s); }
    }
  }
}

export const moduleOfItem = (id) => {
  const m = /^[a-z]+-0*(\d+)-/i.exec(id || '');
  return m ? m[1] : null;
};
export const moduleOfRef = (ref) => String(ref || '').split('.')[0];

function filesFor(moduleId) {
  return (cache.manifest.modules || {})[moduleId] || {};
}

export function loadInterview(moduleId) {
  if (!moduleId) return Promise.resolve([]);
  if (!cache.interview.has(moduleId)) {
    const f = filesFor(moduleId).interview;
    const p = (f ? getJSON(f) : Promise.resolve({ items: [] })).then((file) => {
      const items = file.items || [];
      for (const it of items) idx.item.set(it.id, it);
      for (const it of items) for (const fu of it.followups || []) {
        const list = idx.parents.get(fu) || [];
        if (!list.includes(it.id)) list.push(it.id);
        idx.parents.set(fu, list);
      }
      return items;
    });
    p.catch(() => cache.interview.delete(moduleId)); // a failed download is retried next time
    cache.interview.set(moduleId, p);
  }
  return cache.interview.get(moduleId);
}

export function loadLearning(moduleId) {
  if (!moduleId) return Promise.resolve(null);
  if (!cache.learning.has(moduleId)) {
    const f = filesFor(moduleId).learning;
    const p = (f ? getJSON(f) : Promise.resolve({ topics: {} })).then((file) => {
      for (const [tid, t] of Object.entries(file.topics || {})) idx.learning.set(tid, t);
      return file;
    });
    p.catch(() => cache.learning.delete(moduleId));
    cache.learning.set(moduleId, p);
  }
  return cache.learning.get(moduleId);
}

// Sub-topics of a module that have an Explain page. Known from the manifest, without a download.
export const explainedIn = (moduleId) => filesFor(moduleId).explained || [];
export const isExplained = (subId) => explainedIn(moduleOfRef(subId)).includes(subId);

// Explain pages of a module, or the shared Basics pages with 'basics'.
export function loadExplain(key) {
  if (!cache.explain.has(key)) {
    const f = key === 'basics' ? cache.manifest.basics : filesFor(key).explain;
    const p = (f ? getJSON(f) : Promise.resolve({ pages: {} })).then((file) => {
      const into = key === 'basics' ? idx.basics : idx.explain;
      for (const [id, page] of Object.entries(file.pages || {})) into.set(id, page);
      return file;
    });
    p.catch(() => cache.explain.delete(key));
    cache.explain.set(key, p);
  }
  return cache.explain.get(key);
}

// Load whatever an item points at, so follow-ups and parents in other modules resolve.
export async function loadItemWithLinks(id) {
  await loadInterview(moduleOfItem(id));
  const it = idx.item.get(id);
  if (!it) return null;
  const mods = new Set((it.followups || []).map(moduleOfItem));
  await Promise.all([...mods].map(loadInterview));
  return it;
}

let allLoaded = null;
export function loadAll() {
  if (!allLoaded) {
    const ids = Object.keys(cache.manifest.modules || {});
    allLoaded = Promise.all([loadExplain('basics'), ...ids.flatMap((m) => [loadInterview(m), loadLearning(m), loadExplain(m)])]).then(() => { allLoaded.done = true; });
    allLoaded.catch(() => { allLoaded = null; });
  }
  return allLoaded;
}
export const allReady = () => !!(allLoaded && allLoaded.done);

export const itemsOfModule = (moduleId) => [...idx.item.values()].filter((i) => moduleOfItem(i.id) === moduleId);
export const itemsOfTopic = (topicId) => [...idx.item.values()].filter((i) => i.topic === topicId);
