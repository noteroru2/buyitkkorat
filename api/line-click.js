// Vercel Node function. Do not log request objects, headers or rejected payloads.
const fields = {
  product_group: 'general tablet notebook phone camera game gpu display printer audio computer watch drone',
  cta_location: 'header hero sticky floating sidebar content bottom footer',
  device_context: 'mobile desktop',
  page_type: 'home article area repair detail',
  contact_method: 'line',
  site: 'korat'
};

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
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
  console.info('RC51 ' + JSON.stringify({ ...data, environment: process.env.VERCEL_ENV || 'local', at: new Date().toISOString() }));
  return res.status(204).end();
}
