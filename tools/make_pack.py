"""마스터 JSON(+이론·도면) → 앱 업로드 팩(v9-addpack).

사용:
  python tools/make_pack.py data/master/2025-1.json            # → data/packs/silgi-2025-1.json
  python tools/make_pack.py data/master/*.json --out-dir data/packs

같은 폴더의 <이름>.theory.json 이 있으면 함께 넣는다. 그림은 webp(긴 변 ≤1200px) data URL로 넣는다.
"""
import argparse
import base64
import glob
import io
import json
import os
import re
import time

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NS = 'sobangEsilgi'
MAXSIDE = 1200


def img_uri(path):
    im = Image.open(path)
    if im.mode not in ('RGB', 'L'):
        bg = Image.new('RGB', im.size, 'white')
        bg.paste(im, mask=im.convert('RGBA').split()[-1])
        im = bg
    s = min(1.0, MAXSIDE / max(im.size))
    if s < 1:
        im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=82, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()


def kw_fix(kw):
    """숫자만으로 된 빈칸 답(예: '5')은 부분 일치가 너무 관대하므로 전체 일치로 표시"""
    if not kw:
        return kw
    for it in kw.get('required_items', []):
        keys = [str(k) for k in it.get('any_of', [])]
        if keys and all(re.fullmatch(r'\d+(\.\d+)?', k.replace(' ', '')) for k in keys):
            it['exact'] = True
    return kw


def sub_of(s):
    a = s.get('answer') or {}
    o = {'label': s.get('label') or '', 'text': s.get('text') or '', 'model': a.get('model_answer') or [],
         'numeric': a.get('numeric'), 'kw': kw_fix(a.get('keyword_grade')), 'calc': s.get('calc_process')}
    if s.get('points'):
        o['points'] = s['points']
    if s.get('type'):
        o['type'] = s['type']
    return o


def plain(s):
    return re.sub(r'\$+', '', s or '')


def convert(master_path, out_dir):
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(master_path)))  # data/
    d = json.load(open(master_path, encoding='utf-8'))
    src = d['source']
    y, r = src['year'], src['round']
    th_path = master_path[:-5] + '.theory.json'
    theory = json.load(open(th_path, encoding='utf-8')) if os.path.exists(th_path) else []
    tuples, X, calc_ids, warn = [], {}, [], []

    def figs(lst):
        out = []
        for f in lst or []:
            p = os.path.join(base_dir, f)
            if os.path.exists(p):
                out.append(img_uri(p))
            else:
                warn.append('그림 없음: ' + f)
        return out

    for q in d['questions']:
        aid = f"{y}_{r}_{q['no']}"
        a = q.get('answer') or {}
        subs = [sub_of(s) for s in q.get('sub_questions') or []]
        fa = [f for f in (q.get('figures') or {}).get('answer', []) if '_explain' not in f]
        fx = [f for f in (q.get('figures') or {}).get('answer', []) if '_explain' in f]
        models = list(a.get('model_answer') or [])
        for s in subs:
            if s['model']:
                models.append((s['label'] + ' ' if s['label'] else '') + ' / '.join(s['model']))
        e = '**모범답안** ' + ' · '.join(models) if models else ''
        mcq = q.get('mcq') or None
        opts = mcq['options'] if mcq else []
        ans = mcq['answer'] if mcq else 0
        why = mcq.get('why_wrong') if mcq else None
        qi = figs((q.get('figures') or {}).get('question'))
        tuples.append([y, r, q['no'], q.get('subject_idx', 0), q['question'], opts, ans, e, why, qi or None, None])
        X[aid] = {
            'type': q['type'], 'points': q['points'], 'stars': q.get('difficulty_stars'), 'date': src.get('exam_date'),
            'subq': subs, 'numeric': a.get('numeric'), 'kw': kw_fix(a.get('keyword_grade')),
            'model': a.get('model_answer') or [], 'calc': q.get('calc_process'), 'exp': q.get('explanation'),
            'mn': q.get('mnemonic'), 'rep': q.get('repeat_refs') or [], 'law': q.get('law_refs') or [],
            'lawChanged': q.get('law_changed'), 'rv': q.get('needs_review') or [], 'fa': figs(fa), 'fx': figs(fx)}
        if q['type'] == 'calc':
            calc_ids.append(aid)
    md = src.get('exam_date', '')
    mmdd = (str(int(md[5:7])) + '/' + str(int(md[8:10]))) if len(md) >= 10 else ''
    pack = {'id': f'silgi-{y}-{r}', 'name': f'{y}년 {r}회 실기' + (f'({mmdd})' if mmdd else ''), 't': int(time.time() * 1000),
            'rounds': [f'{y}-{r}'], 'n': len(tuples), 'mode': 'replace', 'source': 'session',
            'q': tuples, 'c': calc_ids, 'x': X, 'theory': theory}
    os.makedirs(out_dir, exist_ok=True)
    out = os.path.join(out_dir, pack['id'] + '.json')
    with open(out, 'w', encoding='utf-8') as f:
        json.dump({'kind': 'v9-addpack', 'v': 1, 'ns': NS, 'pack': pack}, f, ensure_ascii=False, separators=(',', ':'))
    nA = sum(1 for t in tuples if len(t[5]) == 4)
    print(f'{os.path.relpath(out, ROOT)}: {len(tuples)}문항(A {nA} · B {len(X)}) · 이론 {len(theory)} · {os.path.getsize(out) / 1024:.0f} KB')
    for w in warn:
        print('  경고:', w)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('masters', nargs='+')
    ap.add_argument('--out-dir', default=os.path.join(ROOT, 'data', 'packs'))
    a = ap.parse_args()
    for pat in a.masters:
        for p in sorted(glob.glob(pat)):
            if p.endswith('.theory.json'):
                continue
            convert(p, a.out_dir)


if __name__ == '__main__':
    main()
