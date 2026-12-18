/* ===== 학습자료(팩) 추가·삭제 ===== */
async function addFiles(files) {
  const list = [...(files || [])]; if (!list.length) return;
  let added = 0, skipped = 0; const msgs = [];
  for (const f of list) {
    try {
      const o = JSON.parse(await readFile(f));
      const ps = packsFrom(o);
      if (!ps.length) { msgs.push(f.name + ': 학습자료 팩 형식이 아닙니다' + (o && o.s ? ' (풀이 기록 백업 파일은 [기록 복원]으로 여세요)' : '')); continue; }
      for (const p of ps) {
        const bad = packCheck(p);
        if (!p.n) { msgs.push(f.name + ': 쓸 수 있는 문항이 없습니다'); continue; }
        if (bad.length) { skipped += bad.length; msgs.push(p.name + ': 형식이 맞지 않는 ' + bad.length + '문항 제외'); }
        ADDS.packs = ADDS.packs.filter(x => x.id !== p.id); ADDS.packs.push(p); delete ADDS.del[p.id]; added += p.n;
        msgs.push(p.name + ': ' + p.n + '문항' + (p.theory && p.theory.length ? ', 이론 ' + p.theory.length + '개' : ''));
      }
    } catch (e) { msgs.push(f.name + ': ' + (e.message || e)); }
  }
  if (added) { if (!(await addSave())) { alert('저장 공간이 부족하거나 IndexedDB를 쓸 수 없어 반영하지 못했습니다.'); return; } build(); }
  alert((added ? '학습자료를 반영했습니다.\n' : '반영한 자료가 없습니다.\n') + msgs.join('\n'));
  render();
}
async function delPack(id) {
  const p = ADDS.packs.find(x => x.id === id); if (!p) return;
  if (!confirm('"' + p.name + '" (' + p.n + '문항)을 뺄까요? 풀이 기록은 남지만 목록에서 사라집니다.')) return;
  ADDS.packs = ADDS.packs.filter(x => x.id !== id); ADDS.del[id] = Date.now(); await addSave(); build(); render();
}

/* ===== 설정 ===== */
function settings() {
  const nS = Object.keys(P.s).length;
  let h = '<div class="top"><div><h1>설정 · 학습자료 · 백업</h1><p class="sub">저장 키 ' + esc(KEY) + ' · 필기 앱과 기록이 섞이지 않습니다</p></div><button id="back">← 홈</button></div>';
  // 학습자료
  h += '<div class="panel"><h2>학습자료</h2><p class="note" style="margin:0">실기 기출 팩(<code>v9-addpack</code>)을 추가합니다. 구형 필기 v8 팩도 A 문항으로 받습니다. 파일을 이 칸에 끌어다 놓아도 됩니다.</p><div class="row"><button class="primary" id="s-add">팩 파일 선택</button><input type="file" id="s-file" accept=".json,application/json" multiple hidden></div>';
  const bi = (DATA && DATA.packs) || [];
  if (bi.length || ADDS.packs.length) {
    h += '<div class="tbl"><table><tr><th>자료</th><th>회차</th><th>문항</th><th>반영일</th><th></th></tr>';
    bi.forEach(p => { h += '<tr><td>' + esc(p.name) + ' <span class="note">(내장)</span></td><td>' + esc((p.rounds || []).join(', ')) + '</td><td>' + (p.n || (p.q || []).length) + '</td><td></td><td></td></tr>'; });
    ADDS.packs.slice().sort((a, b) => b.t - a.t).forEach(p => { h += '<tr><td>' + esc(p.name) + '</td><td>' + esc((p.rounds || []).join(', ')) + '</td><td>' + p.n + (p.theory && p.theory.length ? ' · 이론 ' + p.theory.length : '') + '</td><td>' + new Date(p.t).toLocaleDateString('ko-KR') + '</td><td><span class="row" style="flex-wrap:nowrap;gap:4px"><button data-pexp="' + esc(p.id) + '">파일로</button><button data-pdel="' + esc(p.id) + '" class="danger">빼기</button></span></td></tr>'; });
    h += '</table></div>';
  }
  h += '</div>';
  // 백업
  h += '<div class="panel"><h2>풀이 기록 백업</h2><p class="note" style="margin:0">기록 ' + nS + '문항 · 마지막 백업 ' + (P.b ? ftime(P.b) : '없음') + '. 백업 파일에는 문제별로 저장한 AI 답변(텍스트·이미지)도 들어가고, API 키·법령 인증키·GitHub 토큰은 들어가지 않습니다. 복원은 지금 기록과 합칩니다.</p><div class="row"><button class="primary" id="s-bk">백업 받기(JSON)</button><button id="s-rs">기록 복원</button><input type="file" id="s-rsf" accept=".json,application/json" hidden><button id="s-reset" class="danger">기록 초기화</button></div></div>';
  // 학습 설정
  h += '<div class="panel"><h2>학습 설정</h2>';
  h += '<label class="chk"><input type="checkbox" id="c-omit"' + (CFG.omitUnit ? ' checked' : '') + '> B 수치 채점: 문제에 단위가 [ ] 또는 ( )로 주어지면 답의 단위 생략 허용</label>';
  h += '<p class="note" style="margin:0">끄면(기본) 단위를 쓰지 않은 답은 오답입니다. 문항 자료에 <code>unit_omit_ok</code>가 있으면 그 값이 우선합니다.</p>';
  h += '<label class="chk"><input type="checkbox" id="c-aig"' + (CFG.aiGrade ? ' checked' : '') + '> AI 채점 보조 (B 채점 화면에 [AI 채점 의견] 버튼 — 답안과 모범답안을 아래 AI로 보냅니다. 기본 꺼짐)</label>';
  h += micSupported() ? '<label class="chk"><input type="checkbox" id="c-voice"' + (CFG.voice ? ' checked' : '') + '> B 답안 칸에 🎤 음성 입력 버튼 표시 (말한 내용은 브라우저 제조사 서버에서 글자로 바뀝니다 · 인터넷 필요)</label>' : '<p class="note" style="margin:0">이 브라우저는 음성 입력을 지원하지 않습니다(Chrome·Edge·Safari 권장).</p>';
  h += '<label>화면<select id="c-theme"><option value="">기기 설정 따름</option><option value="light">밝게</option><option value="dark">어둡게</option></select></label></div>';
  h += aiSettings() + lawSettings() + ghSettings();
  h += '<div class="panel"><h2>정보</h2><p class="note" style="margin:0">' + esc(document.title) + ' · 수식 KaTeX(MIT) 내장 · 문항 ' + Q.length + '개(A ' + Q.filter(canA).length + ' · B ' + Q.filter(canB).length + ') · 이론 ' + THEORY.length + '개</p></div>';
  $app.innerHTML = h;
  $('back').onclick = () => go('home');
  $('s-add').onclick = () => $('s-file').click(); $('s-file').onchange = e => addFiles(e.target.files);
  const pnl = $('s-add').closest('.panel');
  pnl.addEventListener('dragover', e => { e.preventDefault(); pnl.style.outline = '2px dashed var(--accent)'; });
  pnl.addEventListener('dragleave', () => { pnl.style.outline = ''; });
  pnl.addEventListener('drop', e => { e.preventDefault(); pnl.style.outline = ''; addFiles(e.dataTransfer.files); });
  $app.querySelectorAll('[data-pdel]').forEach(b => b.onclick = () => delPack(b.dataset.pdel));
  $app.querySelectorAll('[data-pexp]').forEach(b => b.onclick = () => { const p = ADDS.packs.find(x => x.id === b.dataset.pexp); if (p) dl(NS + '-pack-' + p.id + '.json', JSON.stringify({ kind: 'v9-addpack', v: 1, ns: NS, pack: p }), 'application/json'); });
  $('s-bk').onclick = () => { exportJSON(); render(); };
  $('s-rs').onclick = () => $('s-rsf').click();
  $('s-rsf').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const o = JSON.parse(await readFile(f)); if (!o || !o.s) throw new Error('풀이 기록 백업 파일이 아닙니다.'); mergeP(o); save(); const na = o.ai ? await aiImport(o.ai) : 0; alert('기록을 합쳤습니다. (' + Object.keys(P.s).length + '문항' + (na ? ' · AI 답변 ' + na + '문항' : '') + ')'); render(); }
    catch (err) { alert('복원 실패: ' + (err.message || err)); }
  };
  $('s-reset').onclick = () => {
    if (!confirm('풀이 기록·오답노트·B 답안·통계를 모두 지울까요? (학습자료와 설정은 남습니다)')) return;
    if (!confirm('정말 지울까요? 되돌릴 수 없습니다. 먼저 백업을 받아 두세요.')) return;
    const keep = { mode: P.mode, syn: P.syn, rst: Date.now() }; P = mig(keep); save(); sessPut([]); alert('초기화했습니다.'); go('home');
  };
  $('c-omit').onchange = e => { CFG.omitUnit = e.target.checked; cfgSave(); };
  $('c-aig').onchange = e => { CFG.aiGrade = e.target.checked; cfgSave(); };
  if ($('c-voice')) $('c-voice').onchange = e => { CFG.voice = e.target.checked; cfgSave(); };
  $('c-theme').value = CFG.theme || ''; $('c-theme').onchange = e => { CFG.theme = e.target.value; cfgSave(); applyTheme(); };
  bindAISettings(); bindLawSettings(); bindGhSettings();
}
