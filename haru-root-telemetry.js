'use strict';
(function initRootAdSenseAndTelemetry() {
  const STATS_EP = 'https://haru-tools-telemetry.minstar-haru.workers.dev';
  const COUNTER_NS = 'haru-tools-minstar-v1';
  const AI_AGENTS = [
    ['chatgpt', /chatgpt\.com|openai\.com/i],
    ['perplexity', /perplexity\.ai/i],
    ['claude', /claude\.ai|anthropic\.com/i],
    ['gemini', /gemini\.google\.com|bard\.google\.com/i],
    ['copilot', /copilot\.microsoft\.com|bing\.com\/chat/i],
    ['grok', /grok\.com|x\.ai/i],
    ['deepseek', /deepseek\.com/i],
    ['genspark', /genspark\.ai/i],
    ['felo', /felo\.ai/i],
    ['wrtn', /wrtn\.ai/i],
    ['liner', /getliner\.com|liner\.com/i],
    ['phind', /phind\.com/i],
    ['you', /you\.com/i],
    ['kagi', /kagi\.com/i]
  ];
  const SEARCH_ENGINES = [
    ['google', /google\./i],
    ['bing', /bing\.com/i],
    ['naver', /naver\.com/i],
    ['brave', /search\.brave\.com/i],
    ['duckduckgo', /duckduckgo\.com/i]
  ];
  const COMMUNITIES = [
    ['github', /github\.com/i],
    ['reddit', /reddit\.com/i],
    ['hackernews', /news\.ycombinator\.com/i],
    ['twitter_x', /(^|\.)(t\.co|x\.com|twitter\.com)/i],
    ['linkedin', /linkedin\.com/i],
    ['arxiv', /arxiv\.org/i],
    ['scholar', /scholar\.google\./i],
    ['huggingface', /huggingface\.co/i]
  ];
  const BOT_UA = [
    ['openai', 'OAI-SearchBot', /OAI-SearchBot/i],
    ['openai', 'ChatGPT-User', /ChatGPT-User/i],
    ['openai', 'GPTBot', /GPTBot/i],
    ['perplexity', 'PerplexityBot', /PerplexityBot|Perplexity-User/i],
    ['anthropic', 'ClaudeBot', /Claude-SearchBot|Claude-User|ClaudeBot|anthropic-ai/i],
    ['google', 'Google-Extended', /Google-Extended|GoogleOther|Google-InspectionTool|Google-Read-Aloud|Storebot-Google|FeedFetcher-Google|APIs-Google|Google-Safety/i],
    ['google', 'Mediapartners-AdSense', /Mediapartners-Google|AdsBot-Google/i],
    ['google', 'Googlebot', /Googlebot/i],
    ['microsoft', 'Bingbot', /bingbot|adidxbot|BingPreview/i],
    ['naver', 'Naver-Yeti', /Yeti|NaverBot/i],
    ['apple', 'Applebot', /Applebot/i],
    ['ai_search', 'AI-Crawler', /ExaBot|Tavily|Firecrawl|Jina|CCBot|YouBot|Phind|DuckAssistBot|Bytespider|Amazonbot|meta-externalagent|FacebookBot|AhrefsBot|SemrushBot|MJ12bot|DotBot|PetalBot|DataForSeoBot|Barkrowler/i],
    ['feed', 'Feed-Fetcher', /Feedly|Inoreader|NewsBlur|urlscan|Prerender|Rendertron/i]
  ];

  const ua = navigator.userAgent || '';
  let botMatch = null;
  for (const [bf, bn, rx] of BOT_UA) {
    if (rx.test(ua)) { botMatch = { family: bf, name: bn }; break; }
  }
  const detectHeadless = () => {
    try {
      if (Boolean(navigator.webdriver) || /HeadlessChrome|Playwright|Puppeteer|Selenium|PhantomJS|Operator|Cypress|Electron/i.test(ua)) return true;
      if (window.outerWidth === 0 && window.outerHeight === 0) return true;
      if (!navigator.languages || navigator.languages.length === 0) return true;
    } catch {}
    return false;
  };
  const isWebdriver = Boolean(botMatch) || detectHeadless();
  const isAdSenseCrawler = /Mediapartners-Google|AdsBot-Google/i.test(ua);

  const sp = new URLSearchParams(location.search);
  const utmSource = (sp.get('utm_source') || '').trim();
  const utmMedium = (sp.get('utm_medium') || '').trim();
  const rawRef = (utmSource || sp.get('ref') || sp.get('source') || document.referrer || '').trim();

  let agent = '', channel = 'direct', sourceName = 'direct';
  for (const [n, rx] of AI_AGENTS) {
    if (rx.test(rawRef)) { agent = n; channel = 'web_ai_agent'; sourceName = n; break; }
  }
  if (botMatch) { channel = 'wrs_crawler'; sourceName = botMatch.name; }
  else if (isWebdriver) { channel = 'browser_agent'; sourceName = agent || 'headless_browser'; }
  else if (/^haru_feed$/i.test(utmSource) || /^feed$/i.test(utmMedium)) { channel = 'syndication_feed'; sourceName = 'atom_json_feed'; }
  else if (!agent) {
    let sameHost = false;
    if (document.referrer) {
      try { sameHost = new URL(document.referrer).hostname === location.hostname; } catch {}
    }
    if (sameHost) { channel = 'internal_nav'; sourceName = 'haru_internal'; }
    else {
      for (const [n, rx] of SEARCH_ENGINES) { if (rx.test(rawRef)) { channel = 'search_engine'; sourceName = n; break; } }
      if (channel === 'direct') {
        for (const [n, rx] of COMMUNITIES) { if (rx.test(rawRef)) { channel = 'community'; sourceName = n; break; } }
      }
      if (channel === 'direct' && rawRef) {
        channel = 'referral';
        sourceName = rawRef.replace(/^https?:\/\//, '').split('/')[0].slice(0, 40);
      }
    }
  }

  const cleanPath = (location.pathname || '/').replace(/\/index\.html$/i, '/').replace(/\.html$/i, '').replace(/^\/+|\/+$/g, '') || 'index';
  const slug = 'root/' + cleanPath;
  const isLocal = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/i.test(location.hostname);

  const emitBeacon = (evType, pKeys = '') => {
    const payload = {
      ts: new Date().toISOString(),
      event_type: botMatch ? 'bot_crawl' : evType,
      slug,
      surface: 'root_site',
      lang: 'en',
      channel,
      source_name: sourceName,
      bot_family: botMatch ? botMatch.family : '',
      tool_id: 0,
      has_compare: 0,
      param_count: 0,
      param_keys: pKeys,
      is_webdriver: isWebdriver ? 1 : 0
    };
    const url = STATS_EP + '/api/stats/collect';
    const body = JSON.stringify(payload);
    setTimeout(() => {
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(url, new Blob([body], { type: 'text/plain;charset=UTF-8' }));
        } else {
          fetch(url, { method: 'POST', body, headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, keepalive: true, mode: 'cors' }).catch(() => {});
        }
      } catch {}
    }, 0);

    if (!isLocal && COUNTER_NS) {
      const dayKey = payload.ts.slice(0, 10);
      const keys = [];
      if (evType === 'pageview') {
        if (botMatch) { keys.push('bot_total', 'bot_' + sourceName, 'd_bot_' + dayKey); }
        else if (isWebdriver) { keys.push('headless_total', 'bot_total', 'd_bot_' + dayKey); }
        else {
          keys.push('pv_total', 'en_total', 'd_pv_' + dayKey);
          if (channel !== 'internal_nav') keys.push('ext_total', 'src_' + sourceName);
          if (channel === 'web_ai_agent') keys.push('ai_total', 'd_ai_' + dayKey);
        }
      } else if (evType === 'ad_filled') {
        keys.push('ad_filled_total');
        if (channel === 'web_ai_agent') keys.push('ai_ad_filled_total');
      } else if (evType === 'ad_viewable') {
        keys.push('ad_viewable_total');
        if (channel === 'web_ai_agent') keys.push('ai_ad_viewable_total');
      }
      for (const k of keys) {
        const sk = String(k).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60);
        try { fetch('https://abacus.jasoncameron.dev/hit/' + COUNTER_NS + '/' + sk, { method: 'GET', keepalive: true, mode: 'cors' }).catch(() => {}); } catch {}
      }
    }
  };

  emitBeacon('pageview');

  const allowAdSense = (!botMatch && !isWebdriver) || isAdSenseCrawler;
  const wraps = Array.from(document.querySelectorAll('.root-ad-wrap'));
  if (!allowAdSense) {
    for (const w of wraps) w.classList.add('is-unfilled');
    return;
  }

  const watchViewable = (wrap) => {
    if (isAdSenseCrawler || wrap.__rootViewObs || typeof IntersectionObserver !== 'function') return;
    wrap.__rootViewObs = true;
    let timer = null;
    const io = new IntersectionObserver((entries) => {
      const e = entries[0];
      if (e && e.isIntersecting && e.intersectionRatio >= 0.5) {
        if (!timer) {
          timer = setTimeout(() => {
            if (!window.__haruAdViewableSent) {
              window.__haruAdViewableSent = true;
              emitBeacon('ad_viewable', 'rootBottom');
            }
            io.disconnect();
          }, 1000);
        }
      } else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }, { threshold: 0.5 });
    io.observe(wrap);
  };

  for (const wrap of wraps) {
    const ins = wrap.querySelector('ins.adsbygoogle');
    if (!ins) continue;
    if (typeof MutationObserver === 'function') {
      const syncSt = () => {
        const st = ins.getAttribute('data-ad-status');
        wrap.classList.toggle('is-filled', st === 'filled');
        wrap.classList.toggle('is-unfilled', st === 'unfilled');
        if (st === 'filled') {
          if (!isAdSenseCrawler && !window.__haruAdFilledSent) {
            window.__haruAdFilledSent = true;
            emitBeacon('ad_filled', 'rootBottom');
          }
          watchViewable(wrap);
        }
      };
      new MutationObserver(syncSt).observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    }
    const pushWhenReady = () => {
      if (ins.dataset.haruPushed === '1') return;
      const doPush = () => {
        if (ins.dataset.haruPushed === '1') return true;
        if (wrap.getBoundingClientRect().width < 120) return false;
        ins.dataset.haruPushed = '1';
        try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {}
        return true;
      };
      requestAnimationFrame(() => {
        if (doPush()) return;
        if (typeof ResizeObserver === 'function') {
          const ro = new ResizeObserver(() => { if (doPush()) ro.disconnect(); });
          ro.observe(wrap);
        }
        window.addEventListener('load', () => { doPush(); }, { once: true });
      });
    };
    if (!isAdSenseCrawler && typeof IntersectionObserver === 'function') {
      const lio = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { lio.disconnect(); pushWhenReady(); }
      }, { rootMargin: '350px 0px' });
      lio.observe(wrap);
    } else {
      pushWhenReady();
    }
  }
})();
