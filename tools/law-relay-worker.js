/**
 * 국가법령정보센터 Open API 개인 중계 (Cloudflare Workers 예시)
 *
 * 왜 필요한가: law.go.kr/DRF 응답에 CORS 헤더가 없어 브라우저 앱이 직접 부를 수 없다(2026-12-18 확인).
 *
 * 배포:
 *   1) Cloudflare 대시보드 → Workers → Create → 이 파일 내용 붙여넣기 → Deploy
 *   2) Settings → Variables → Secret 추가: OC = 국가법령정보센터 Open API 인증값(신청한 이메일 ID)
 *   3) (권장) ALLOW_ORIGIN 변수에 앱을 여는 주소(예: https://shaneim-oss.github.io 또는 null)를 넣어 다른 사이트의 사용을 막는다
 *   4) 앱 설정 → 법령 API → 중계 URL 에 https://<이름>.<계정>.workers.dev 입력, OC 칸은 비워 둔다
 *
 * 허용 경로: /DRF/lawSearch.do, /DRF/lawService.do 만 중계한다.
 */
export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin') || '';
    const allow = env.ALLOW_ORIGIN ? env.ALLOW_ORIGIN.split(',').map(s => s.trim()) : ['*'];
    const okOrigin = allow.includes('*') || allow.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': okOrigin ? (allow.includes('*') ? '*' : origin) : 'null',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin'
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (!okOrigin) return new Response('origin not allowed', { status: 403, headers: cors });
    const u = new URL(req.url);
    if (!/^\/DRF\/(lawSearch|lawService)\.do$/.test(u.pathname)) return new Response('not found', { status: 404, headers: cors });
    const t = new URL('https://www.law.go.kr' + u.pathname);
    u.searchParams.forEach((v, k) => t.searchParams.set(k, v));
    if (!t.searchParams.get('OC') && env.OC) t.searchParams.set('OC', env.OC);
    if (!t.searchParams.get('type')) t.searchParams.set('type', 'JSON');
    const r = await fetch(t.toString(), { cf: { cacheTtl: 86400, cacheEverything: true } });
    const h = new Headers(cors);
    h.set('Content-Type', r.headers.get('Content-Type') || 'application/json; charset=utf-8');
    return new Response(r.body, { status: r.status, headers: h });
  }
};
