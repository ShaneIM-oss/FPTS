"""마스터 JSON 검증 (작업계획서 §5-6, §9 데이터 항목).

사용: python tools/validate.py data/master/2025-1.json [...]
검사: 번호 연속·누락, 배점 합, 필수 필드, 유형 값, 그림 파일, 객관식(보기 4·정답 1~4·오답 이유),
      수치 정답과 모범답안 표기 일치, 키워드 채점 구조, 수식(KaTeX, node 필요).
"""
import glob
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REQ = ['id', 'year', 'round', 'no', 'type', 'points', 'question', 'sub_questions', 'figures', 'answer', 'needs_review']


def check(path):
    errs, warns = [], []
    base = os.path.dirname(os.path.dirname(os.path.abspath(path)))
    d = json.load(open(path, encoding='utf-8'))
    qs = d.get('questions', [])
    src = d.get('source', {})
    nos = [q.get('no') for q in qs]
    if nos != list(range(1, len(qs) + 1)):
        errs.append(f'번호가 1..{len(qs)} 연속이 아님: {nos}')
    total = sum(q.get('points') or 0 for q in qs)
    if total != src.get('total_points', 100):
        errs.append(f'배점 합 {total} ≠ {src.get("total_points", 100)}')
    for q in qs:
        tag = f'문{q.get("no")}'
        for k in REQ:
            if k not in q:
                errs.append(f'{tag}: 필드 없음 {k}')
        if q.get('type') not in ('calc', 'descriptive', 'drawing'):
            errs.append(f'{tag}: type 값 오류 {q.get("type")}')
        for f in (q.get('figures') or {}).get('question', []) + (q.get('figures') or {}).get('answer', []):
            if not os.path.exists(os.path.join(base, f)):
                errs.append(f'{tag}: 그림 파일 없음 {f}')
        m = q.get('mcq')
        if m:
            if len(m.get('options', [])) != 4 or len(set(m['options'])) != 4:
                errs.append(f'{tag}: 보기 4개(서로 다름)가 아님')
            if m.get('answer') not in (1, 2, 3, 4):
                errs.append(f'{tag}: 객관식 정답 범위 오류')
            w = m.get('why_wrong')
            if w and (len(w) != 4 or w[m['answer'] - 1] is not None or any(not w[i] for i in range(4) if i != m['answer'] - 1)):
                warns.append(f'{tag}: why_wrong 구조(정답 칸 null, 오답 칸 사유) 확인')
        units = [(tag, q.get('answer') or {})] + [(f'{tag}{s.get("label", "")}', s.get('answer') or {}) for s in q.get('sub_questions') or []]
        for ut, a in units:
            n = a.get('numeric')
            if n:
                if not isinstance(n.get('value'), (int, float)):
                    errs.append(f'{ut}: numeric.value 숫자 아님')
                av = n.get('alt_values')
                if av is not None and (not isinstance(av, list) or any(not isinstance(x, (int, float)) or isinstance(x, bool) for x in av)):
                    errs.append(f'{ut}: numeric.alt_values는 숫자 배열이어야 함')
                mtxt = ' '.join(a.get('model_answer') or [])
                v = n.get('value')
                if mtxt and isinstance(v, (int, float)):
                    s = f'{v:.{n.get("decimals", 2)}f}'
                    if s not in re.sub(r'[,\s]', '', mtxt) and str(v) not in mtxt:
                        warns.append(f'{ut}: 모범답안 표기({mtxt[:30]})에 값 {s} 없음')
            k = a.get('keyword_grade')
            if k:
                items = k.get('required_items') or []
                if not items or k.get('pick', 0) < 1 or k['pick'] > len(items):
                    errs.append(f'{ut}: keyword_grade pick/required_items 오류')
                for it in items:
                    if not it.get('any_of'):
                        errs.append(f'{ut}: any_of 비어 있음 ({it.get("label")})')
        if q.get('needs_review'):
            warns.append(f'{tag}: 검토 필요 {len(q["needs_review"])}건')
    return d, errs, warns


def main():
    files = [p for pat in sys.argv[1:] for p in sorted(glob.glob(pat)) if not p.endswith('.theory.json')]
    if not files:
        sys.exit('사용: python tools/validate.py data/master/*.json')
    bad = 0
    for p in files:
        d, errs, warns = check(p)
        qs = d['questions']
        print(f'== {os.path.basename(p)}: {len(qs)}문항 · 배점 {sum(q["points"] for q in qs)} · '
              + ' · '.join(f'{t} {sum(1 for q in qs if q["type"] == t)}' for t in ('calc', 'descriptive', 'drawing')))
        for e in errs:
            print('  오류:', e)
        for w in warns:
            print('  확인:', w)
        bad += len(errs)
    tex = files + [p[:-5] + '.theory.json' for p in files if os.path.exists(p[:-5] + '.theory.json')]
    r = subprocess.run(['node', os.path.join(ROOT, 'tools', 'check_tex.mjs')] + tex)
    if r.returncode:
        bad += 1
    print('결과:', '통과' if not bad else f'오류 {bad}건')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
