/* ===== 시작 ===== */
function render() {
  GAL = [];
  micGuard();
  const v = S.view;
  try {
    if (v === 'quiz') quiz(); else if (v === 'result') result(); else if (v === 'setup') setup(); else if (v === 'notes') notes(); else if (v === 'settings') settings(); else if (v === 'theory') theory(); else home();
  } catch (e) {
    console.error(e);
    $app.innerHTML = '<div class="panel"><h2>화면을 그리다 오류가 났습니다</h2><p class="mono">' + esc(e && e.stack || e) + '</p><div class="row"><button id="err-home">홈으로</button></div></div>';
    const b = $('err-home'); if (b) b.onclick = () => go('home');
  }
}
window.addEventListener('beforeunload', () => { if (S.view === 'quiz') sessSave(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && S.view === 'quiz') sessSave(); });
{
  const stored = await Promise.race([idbGet(ADDK), sleep(4000).then(() => null)]);
  ADDS = addNorm(stored);
  /* localStorage가 비었는데 IndexedDB 사본이 있으면 되살린다 */
  if (!Object.keys(P.s).length) { const p2 = await Promise.race([idbGet(KEY), sleep(2000).then(() => null)]); if (p2 && p2.s && Object.keys(p2.s).length) { P = mig(p2); save(); } }
  build();
  render();
  ghStart();
  window.__app = { P: () => P, Q: () => Q, S: () => S, SG, tx, build, render, ADDS: () => ADDS };
}
