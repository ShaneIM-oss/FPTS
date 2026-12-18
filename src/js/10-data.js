/* ===== 저장소(IndexedDB)와 학습자료(팩) ===== */
let DBP = null;
function idb() {
  if (DBP) return DBP;
  DBP = new Promise((res, rej) => {
    try {
      const q = indexedDB.open('pastdb8', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('kv');
      q.onsuccess = () => { const db = q.result; db.onversionchange = () => { db.close(); DBP = null; }; res(db); };
      q.onerror = () => rej(q.error);
    } catch (e) { rej(e); }
  });
  DBP.catch(() => { DBP = null; });
  return DBP;
}
function idbPut(v, k) { return idb().then(db => new Promise(r => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => r(true); t.onerror = () => r(false); t.onabort = () => r(false); })).catch(() => false); }
function idbGet(k) { return idb().then(db => new Promise(r => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => r(q.result); q.onerror = () => r(null); })).catch(() => null); }
function idbDel(k) { return idb().then(db => new Promise(r => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = () => r(true); t.onerror = () => r(false); })).catch(() => false); }
function idbKeys(pfx) { return idb().then(db => new Promise(r => { const q = db.transaction('kv').objectStore('kv').getAllKeys(IDBKeyRange.bound(pfx, pfx + '\uffff')); q.onsuccess = () => r((q.result || []).map(String)); q.onerror = () => r([]); })).catch(() => []); }

const ADDK = 'add:' + NS;
function addNorm(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.packs)) o = { v: 1, packs: [], del: {} };
  if (!o.del || typeof o.del !== 'object') o.del = {};
  return o;
}
let ADDS = { v: 1, packs: [], del: {} };
function addSave() { ADDS.u = Date.now(); return idbPut(ADDS, ADDK); }

/* 올린 JSON → 팩 목록. v9/v8/v7 내보내기, 팩 그대로, 배열 모두 받는다. */
function packsFrom(o) {
  if (Array.isArray(o)) return o.flatMap(packsFrom);
  if (!o || typeof o !== 'object') return [];
  if (o.pack && /addpack$/.test(String(o.kind || ''))) {
    if (o.ns && o.ns !== NS) throw new Error('다른 앱(' + o.ns + ')용 학습자료입니다.');
    return [o.pack];
  }
  if (Array.isArray(o.packs)) return o.packs;
  if (Array.isArray(o.q) && (o.id || o.name)) return [o];
  return [];
}
/* 팩 검사: 형식이 맞지 않는 튜플은 버리고 건수를 센다 */
function packCheck(p) {
  const bad = [];
  if (!p || typeof p !== 'object' || !Array.isArray(p.q)) throw new Error('문항 목록(q)이 없습니다.');
  if (!p.id) p.id = 'pack-' + Date.now();
  if (!p.name) p.name = p.id;
  if (!p.t) p.t = Date.now();
  const x = p.x && typeof p.x === 'object' ? p.x : {};
  p.q = p.q.filter((t, i) => {
    const ok = tupleOk(t, x);
    if (!ok) bad.push(i + 1);
    return ok;
  });
  p.n = p.q.length;
  if (!p.rounds) p.rounds = [...new Set(p.q.map(t => t[0] + '-' + t[1]))];
  return bad;
}
function tupleOk(t, x) {
  if (!Array.isArray(t) || t.length < 9 || !Array.isArray(t[5])) return false;
  if (!(+t[0] > 1900) || t[2] == null || typeof t[4] !== 'string') return false;
  const id = t[0] + '_' + t[1] + '_' + t[2];
  const isA = t[5].length === 4 && t[6] >= 1 && t[6] <= 4;
  const isB = t[5].length === 0 && (+t[6] === 0) && !!x[id];
  return isA || isB;
}
/* 팩 병합(나중 팩이 우선, replace 모드). x·theory도 함께 */
function packMerge(packs) {
  const map = new Map(), from = {}, X = {}, TH = new Map(), cs = new Set();
  packs.slice().sort((a, b) => (a.t || 0) - (b.t || 0)).forEach(p => {
    const x = p.x && typeof p.x === 'object' ? p.x : {}, pc = new Set(p.c || []);
    (p.q || []).forEach(t => {
      if (!tupleOk(t, x)) return;
      const id = t[0] + '_' + t[1] + '_' + t[2];
      if (map.has(id) && p.mode === 'keep') return;
      map.set(id, t); from[id] = p.id;
      if (x[id] && typeof x[id] === 'object') X[id] = x[id]; else delete X[id];
      if (pc.has(id)) cs.add(id); else cs.delete(id);
    });
    (Array.isArray(p.theory) ? p.theory : []).forEach(th => { if (th && th.id && th.title) TH.set(th.id, th); });
  });
  const rk = r => String(r) === '12' ? 1.5 : +r;
  const q = [...map.values()].sort((a, b) => a[0] - b[0] || rk(a[1]) - rk(b[1]) || a[2] - b[2]);
  return { q, from, X, theory: [...TH.values()], c: [...cs] };
}
const imgs = a => Array.isArray(a) ? a.filter(u => typeof u === 'string' && IMGRE.test(u)) : [];

/* 아래 값들은 build()에서 채운다 */
let Q = [], QM = {}, MODS = [], THEORY = [], CSET = new Set(), YS = [], NROUND = 0, FROM = {};
function build() {
  const packs = [];
  if (DATA && Array.isArray(DATA.packs)) DATA.packs.forEach(p => packs.push(p));
  ADDS.packs.forEach(p => packs.push(p));
  const MQ = packMerge(packs);
  FROM = MQ.from; CSET = new Set(MQ.c);
  Q = MQ.q.map(t => {
    const id = t[0] + '_' + t[1] + '_' + t[2], x = MQ.X[id] || null;
    if (x) { x.fa = imgs(x.fa); x.fx = imgs(x.fx); }
    return { id, y: +t[0], r: t[1], n: +t[2], s: +t[3] || 0, q: t[4], o: t[5], a: +t[6] || 0, e: t[7] || '', w: Array.isArray(t[8]) ? t[8] : null, qi: imgs(t[9]), oi: Array.isArray(t[10]) ? t[10] : null, x };
  });
  QM = {}; Q.forEach(q => { QM[q.id] = q; });
  THEORY = MQ.theory;
  YS = [...new Set(Q.map(q => q.y))].sort((a, b) => a - b);
  NROUND = new Set(Q.map(q => q.y + '_' + q.r)).size;
  MODS = [];
  MODS.push({ id: 'all', name: '전체 통합', sub: YS.length ? YS[0] + (YS.length > 1 ? '–' + YS[YS.length - 1] : '') + ' · ' + NROUND + '회' : '', group: '통합', f: () => true });
  MODS.push({ id: 't-calc', name: '계산 문제', sub: '유형별', group: '유형', f: q => qType(q) === 'calc' });
  MODS.push({ id: 't-descriptive', name: '서술 문제', sub: '유형별', group: '유형', f: q => qType(q) === 'descriptive' });
  MODS.push({ id: 't-drawing', name: '도면 문제', sub: '유형별', group: '유형', f: q => qType(q) === 'drawing' });
  MODS.push({ id: 't-review', name: '⚠ 검토 필요', sub: '원문 대조 필요 문항', group: '유형', f: q => !!(q.x && q.x.rv && q.x.rv.length) });
  const rk = r => String(r) === '12' ? 1.5 : +r;
  YS.forEach(y => [...new Set(Q.filter(q => q.y === y).map(q => q.r))].sort((a, b) => rk(a) - rk(b)).forEach(r => {
    const dt = (Q.find(q => q.y === y && q.r === r && q.x && q.x.date) || {}).x;
    MODS.push({ id: 'e' + y + '_' + r, name: y + '년 ' + r + '회', sub: dt ? dt.date : '', group: y + '년', exam: true, y, r, f: q => q.y === y && q.r === r });
  }));
  MODS.forEach(m => { m.q = Q.filter(m.f); });
}
/* 문항 유형: B 확장이 있으면 그 유형, 없으면 계산 표시 여부 */
function qType(q) { return q.x && TYPES[q.x.type] ? q.x.type : (isC(q) ? 'calc' : 'descriptive'); }
function canA(q) { return Array.isArray(q.o) && q.o.length === 4 && q.a >= 1 && q.a <= 4; }
function canB(q) { return !!q.x; }
const canM = (q, mode) => mode === 'A' ? canA(q) : canB(q);
function isC(q) { const v = P.cx && P.cx[q.id]; return Array.isArray(v) ? v[0] === 1 : (CSET.has(q.id) || (q.x && q.x.type === 'calc')); }
const tagOf = q => q.y + '년 ' + q.r + '회 ' + q.n + '번';
const modById = id => MODS.find(m => m.id === id);
