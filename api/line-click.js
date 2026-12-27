// Vercel Node function. Do not log request objects, headers or rejected payloads.
const fields = {
  product_group: 'general tablet notebook phone camera game gpu display printer audio computer watch drone',
  cta_location: 'header hero sticky floating sidebar content bottom footer',
  device_context: 'mobile desktop',
  page_type: 'home article area repair detail',
  contact_method: 'line',
  site: 'korat'
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  // Explicit diagnostic only. Never construct or log a conversion.
  if (req.method === 'GET' && req.query?.health === '1') {
    res.setHeader('X-Robots-Tag','noindex, nofollow');
    const stage=process.env.VERCEL_ENV, key=process.env.RC53_WRITE_KEY;
    if (!['preview','production'].includes(stage) || process.env.RC53_STAGE !== stage ||
        !/^[a-f0-9]{64}$/.test(key || '')) return res.status(503).end('unavailable');
    try {
      const check=await fetch('https://amphon-rc53-'+stage+
        '.amphon-ai-ops-sandbox.workers.dev/v1/probe?site='+fields.site, {
        headers:{authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(3000)
      });
      if (check.status===204 && check.headers.get('x-rc57-stage')===stage)
        return res.status(200).end('ok');
    } catch { /* Return no upstream details. */ }
    return res.status(503).end('unavailable');
  }
  if (req.method !== 'POST') return res.status(405).end();
  if (req.headers['sec-fetch-site'] !== 'same-origin' || req.headers['sec-gpc'] === '1' || req.headers.dnt === '1')
    return res.status(403).end();
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return res.status(415).end();
  const b = req.body;
  if (!b || typeof b.page_path !== 'string' || !/^\/[a-zA-Z0-9ก-๙_./-]{0,158}$/.test(b.page_path)
      || /\d{8}|\.{2}|\/\//.test(b.page_path) || Object.keys(b).length !== 7)
    return res.status(400).end();
  const data = { event: 'line_click', page_path: b.page_path };
  for (const [key, allowed] of Object.entries(fields)) {
    if (!allowed.split(' ').includes(b[key])) return res.status(400).end();
    data[key] = b[key];
  }
  if (req.query?.rc62 !== undefined) {
    // Fail closed: never fall through to RC51 analytics or production conversion storage.
    const token=req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN;
    const sha=process.env.VERCEL_GIT_COMMIT_SHA;
    if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='codex/rc62-e2e')return res.status(403).end();
    if(req.query.rc62!=='1')return res.status(400).end();
    if(!(/^[0-9a-f]{40}$/.test(sha||'')))return res.status(503).end();
    if(data.page_type!=='home'||data.page_path!=='/')return res.status(422).end();
    if(typeof token!=='string'||!token)return res.status(424).end();
    const body=JSON.stringify({site:fields.site,device:data.device_context,placement:data.cta_location,sha,kind:'hosted'});
    try{
      const r=await fetch('https://amphon-rc53-preview.amphon-ai-ops-sandbox.workers.dev/v1/verify',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(9000),
        headers:{authorization:'Bearer '+token,'content-type':'application/json'},body
      });
      if(r.status===204){res.setHeader('X-RC62','stored');return res.status(204).end()}
      if(r.status===401)return res.status(502).end();
    }catch{}
    return res.status(503).end();
  }
  console.info('RC51 ' + JSON.stringify({ ...data, environment: process.env.VERCEL_ENV || 'local', at: new Date().toISOString() }));
  // No browser headers, cookies, referrer or source IP forwarded.
  const stage = process.env.VERCEL_ENV;
  const key = process.env.RC53_WRITE_KEY;
  if (['preview','production'].includes(stage) && process.env.RC53_STAGE === stage &&
      /^[a-f0-9]{64}$/.test(key || '')) {
    const body = JSON.stringify({ ...data, id: crypto.randomUUID() });
    const url = 'https://amphon-rc53-' + stage + '.amphon-ai-ops-sandbox.workers.dev/v1/click';
    let delivered = false;
    for (let attempt = 0; attempt < 3; attempt++) {
      // Bounded backoff. A lost acknowledgement must never create another click ID.
      if (attempt) await new Promise(resolve=>setTimeout(resolve,attempt*150+Math.floor(Math.random()*75)));
      try {
        const response = await fetch(url, {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(1200),
          headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' }, body
        });
        if (response.status === 204) { delivered = true; break; }
        if (response.status < 500 && response.status !== 408) break;
      } catch { /* Retry with the same event ID. */ }
    }
    if (!delivered) console.warn('RC53 delivery failed', fields.site);
  }
  return res.status(204).end();
}
