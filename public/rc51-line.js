// The route is written by Astro at build time. Never read a visitor's query or LINE text.
(() => {
  if (window.rc51IsLine) return;
  const { site, page } = document.currentScript.dataset;
  let route;
  try { route = decodeURIComponent(page).normalize('NFC'); } catch { return; }
  const page_path = /^\/[a-zA-Z0-9ก-๙_./-]{0,158}$/.test(route) && !/\d{8}/.test(route)
    ? route : '/other';
  const products = [
    ['tablet', /ipad|แท็บเล็ต|tablet/], ['notebook', /โน้ต|โน๊ต|โน้ท|macbook|laptop|notebook|thinkpad|vivobook/],
    ['phone', /มือถือ|โทรศัพท์|iphone|smartphone|android|galaxy/],
    ['camera', /กล้อง|camera|เลนส์|lens|mirrorless|dslr/],
    ['game', /เครื่องเกม|playstation|ps[45]|xbox|nintendo/],
    ['gpu', /การ์ดจอ|rtx|gtx|gpu/], ['display', /จอคอม|monitor|ทีวี|television/],
    ['printer', /ปริ้น|พิมพ์|printer/], ['audio', /ลำโพง|หูฟัง|speaker|jbl|marshall/],
    ['computer', /คอม|desktop|pc-|cpu|ssd|แรม|เมนบอร์ด/],
    ['watch', /watch|วอทช์/], ['drone', /โดรน|drone/],
  ];
  const product_group = products.find(([, re]) => re.test(page_path.toLowerCase()))?.[0]
    || (site === 'camera' ? 'camera' : 'general');
  const page_type = page_path === '/' ? 'home' : /\/(บทความ|blog|article)\//.test(page_path) ? 'article'
    : page_path.startsWith('/พื้นที่/') ? 'area' : page_path.startsWith('/ซ่อม/') ? 'repair' : 'detail';

  function isLine(link) {
    if (!link) return false;
    try {
      const url = new URL(link.href);
      if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
      const path = decodeURIComponent(url.pathname).replace(/\/$/, '');
      return site === 'camera'
        ? url.hostname === 'lin.ee' && ['/Nh7ZANi', '/jItlaqF'].includes(path)
        : url.hostname === 'line.me' && /^\/(?:R\/)?(?:ti\/p|oaMessage)\/@buyhub$/i.test(path);
    } catch { return false; }
  }

  function placement(a) {
    const hint = [a.dataset.ctaLocation, a.dataset.cta, a.dataset.event, a.dataset.trackEvent].join(' ');
    if (/floating/.test(hint) || a.closest('.floating-line,.sticky-cta__desktop')) return 'floating';
    if (/sticky|dock/.test(hint) || a.closest('.line-sticky-bar,.bh-mobile-dock,.sticky-cta,.sticky-bar')) return 'sticky';
    if (/footer/.test(hint) || a.closest('footer')) return 'footer';
    if (/header|mobile_menu/.test(hint) || a.closest('header,nav,.mobile-nav')) return 'header';
    if (/hero/.test(hint) || a.closest('section')?.querySelector('h1') || a.closest('[class*="hero"],.bh-page-head')) return 'hero';
    if (a.closest('aside')) return 'sidebar';
    if (/final|bottom/.test(hint) || a.closest('.final-cta,.bh-cta')) return 'bottom';
    return 'content';
  }

  window.rc51IsLine = isLine;
  const recent = new WeakMap();
  document.addEventListener('click', event => {
    const link = event.target?.closest?.('a[href]');
    if (!isLine(link) || !event.isTrusted || event.button !== 0) return;
    if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
    if (site === 'korat' && window.__WINNER_CONSENT__?.analytics !== true) return;
    const now = performance.now();
    if (now - (recent.get(link) ?? -Infinity) < 400) return;
    recent.set(link, now);
    const params = {
      site, page_path, page_type, product_group, cta_location: placement(link),
      device_context: matchMedia('(max-width: 900px)').matches ? 'mobile' : 'desktop',
      contact_method: 'line'
    };
    // One first-party record and one analytics dispatch. Never add the two totals.
    try {
      fetch(site === 'camera' ? '/api/line-click/' : '/api/line-click', {
        method: 'POST', mode: 'same-origin',
        // Only this protected RC53 branch needs the Vercel session on the same origin.
        credentials: window.location?.origin === 'https://buyitkorat-git-codex-rc53-cent-d71605-amphons-projects-bb1ec3bf.vercel.app' ? 'same-origin' : 'omit',
        redirect: 'error', referrerPolicy: 'no-referrer',
        keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params)
      }).catch(() => {});
    } catch { /* Navigation must work even without fetch. */ }
    try {
      if (site === 'korat') {
        window.dispatchEvent(new CustomEvent('winner_cta', { detail: { event: 'line_click', rawEvent: 'line_click', params } }));
      }
      if (site !== 'khonkaen' && typeof window.gtag === 'function') {
        window.gtag('event', 'line_click', params);
      } else {
        (window.dataLayer ||= []).push({ event: 'line_click', ...params });
      }
    } catch { /* Third-party tags must not break navigation. */ }
  }, true);
})();
