"""실기 앱 빌드: src/ + vendor/katex → 단일 HTML.

사용:
  python tools/build.py                       # dist/소방설비기사_전기_실기_v9.html (자료 없음, 공개 저장소용)
  python tools/build.py --embed data/packs/*.json --out data/build/실기_자료포함.html
                                              # 팩을 내장한 개인용 HTML (git 제외 폴더에 두세요)
"""
import argparse
import base64
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')
KX = os.path.join(ROOT, 'vendor', 'katex')
DEFAULT_OUT = os.path.join(ROOT, 'dist', '소방설비기사_전기_실기_v9.html')


def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def katex_css():
    css = read(os.path.join(KX, 'katex.min.css'))

    def face(m):
        block = m.group(0)
        w2 = re.search(r'url\((fonts/[^)]+\.woff2)\)', block)
        if not w2:
            return block
        data = open(os.path.join(KX, w2.group(1)), 'rb').read()
        uri = 'data:font/woff2;base64,' + base64.b64encode(data).decode()
        return re.sub(r'src:[^;}]+', 'src:url(' + uri + ') format("woff2")', block)

    return re.sub(r'@font-face\{[^}]*\}', face, css)


def app_js():
    files = sorted(glob.glob(os.path.join(SRC, 'js', '*.js')))
    grade = [f for f in files if os.path.basename(f) == 'grade.js']
    rest = [f for f in files if os.path.basename(f) != 'grade.js']
    parts = [read(f) for f in grade]
    body = '\n'.join('/* ---- ' + os.path.basename(f) + ' ---- */\n' + read(f) for f in rest)
    parts.append("(async function(){'use strict';\n" + body + "\n})().catch(function(e){console.error(e);"
                 "document.getElementById('app').innerHTML='<div class=\"panel\"><h2>앱을 시작하지 못했습니다</h2><pre>'"
                 "+String(e&&e.stack||e).replace(/[<&]/g,function(c){return c==='<'?'&lt;':'&amp;'})+'</pre></div>'});")
    return '\n'.join(parts)


def safe_script(s):
    return s.replace('</script', '<\\/script').replace('<!--', '<\\!--')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--embed', nargs='*', default=[], help='내장할 v9-addpack JSON 파일')
    ap.add_argument('--out', default=DEFAULT_OUT)
    a = ap.parse_args()

    packs = []
    for pat in a.embed:
        for p in sorted(glob.glob(pat)):
            o = json.loads(read(p))
            pk = o.get('pack') if isinstance(o, dict) and 'pack' in o else o
            packs.append(pk)
            print('  내장:', os.path.basename(p), pk.get('name'), len(pk.get('q', [])), '문항')
    data = json.dumps({'m': {}, 'packs': packs}, ensure_ascii=False, separators=(',', ':'))

    html = read(os.path.join(SRC, 'index.html'))
    rep = {
        '/*@@KATEX_CSS@@*/': katex_css(),
        '/*@@APP_CSS@@*/': read(os.path.join(SRC, 'css', 'app.css')),
        '/*@@KATEX_JS@@*/': safe_script(read(os.path.join(KX, 'katex.min.js'))),
        '/*@@DATA@@*/': safe_script(data),
        '/*@@APP_JS@@*/': safe_script(app_js()),
    }
    for k, v in rep.items():
        if k not in html:
            sys.exit('index.html에 ' + k + ' 자리가 없습니다')
        html = html.replace(k, v)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)
    print('빌드:', os.path.relpath(a.out, ROOT), f'{os.path.getsize(a.out) / 1024:.0f} KB', '· 내장 팩', len(packs))


if __name__ == '__main__':
    main()
