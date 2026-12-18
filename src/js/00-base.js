/* ===== 기본 상수·도구 ===== */
const M = Object.assign({
  title: '소방설비기사(전기) 실기 기출 학습',
  subs: ['소방전기 실기'],
  key: 'sobangEsilgi.v1',
  banner: '출판사 해설집 스캔본에서 옮긴 개인 학습용 자료입니다. 공식 정답과 다를 수 있으니 법령·기준 수치는 현행 자료로 확인하세요. ⚠ 표시는 원문 대조가 필요한 문항입니다.'
}, (DATA && DATA.m) || {});
const KEY = M.key, NS = KEY.split('.')[0];
const DAY = 86400000, GRAD = 3, IV = [3, 7];
const MARK = ['①', '②', '③', '④', '⑤'];
const TYPES = { calc: '계산', descriptive: '서술', drawing: '도면' };
const TYCLS = { calc: 'calc', descriptive: 'desc', drawing: 'draw' };
const $app = document.getElementById('app');
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IMGRE = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function fdate(t) { const d = new Date(t); return (d.getMonth() + 1) + '/' + d.getDate(); }
function ftime(t) { const d = new Date(t); return fdate(t) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function stamp() { const d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); }
function fmt(sec) { sec = Math.max(0, sec | 0); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); }
function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function dl(name, text, type) { const b = new Blob([text], { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function readFile(f, asURL) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); asURL ? r.readAsDataURL(f) : r.readAsText(f); }); }
function lsGet(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
/* 이미지 축소(webp) — 첨부 답안 저장용 */
function shrinkImg(dataUrl, max, q) {
  return new Promise(res => {
    const im = new Image();
    im.onload = () => {
      const s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      let u = c.toDataURL('image/webp', q || 0.8); if (!/^data:image\/webp/.test(u)) u = c.toDataURL('image/jpeg', q || 0.8); res(u);
    };
    im.onerror = () => res(null); im.src = dataUrl;
  });
}
/* 설정(기기별, 백업·동기화 제외) */
const CFGK = NS + '.cfg';
const CFG = Object.assign({ theme: '', omitUnit: false, aiGrade: false, voice: true, lawOC: '', lawRelay: '' }, lsGet(CFGK, {}));
function cfgSave() { lsSet(CFGK, CFG); }
function applyTheme() { if (CFG.theme) document.documentElement.setAttribute('data-theme', CFG.theme); else document.documentElement.removeAttribute('data-theme'); }
applyTheme();
