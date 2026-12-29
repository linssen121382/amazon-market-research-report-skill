/* Independent Amazon BSR reader. No SellerSprite code, credentials or services. */
(() => {
  'use strict';
  const VERSION = '0.1.0';
  const normalize = s => (s || '').replace(/\s+/g, ' ').trim();
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  function category(url) {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.host !== 'www.amazon.com' || u.username || u.password) throw new Error('US_AMAZON_ONLY');
    const id = u.pathname.match(/\/zgbs\/[^/]+\/(\d+)(?:\/|$)/)?.[1];
    if (!id) throw new Error('NOT_BSR_URL');
    return id;
  }
  function price(raw) {
    const foreign = raw.match(/\b(CNY|EUR|GBP|JPY|CAD|AUD)\b|(?:CN|CA|AU)\$/)?.[0];
    if (foreign) return { price: null, currency: foreign, priceStatus: 'unsupported_currency' };
    const matches = [...raw.matchAll(/\$\s*([\d,]+(?:\.\d{2})?)/g)].map(m => Number(m[1].replace(/,/g, '')));
    return { price: matches.length === 1 ? matches[0] : null,
      currency: matches.length ? 'USD' : null,
      priceStatus: matches.length > 1 ? 'multiple_or_range' : matches.length ? 'observed' : 'missing' };
  }
  function blocked(doc) {
    const t = normalize(doc.body?.innerText || doc.body?.textContent).slice(0, 15000);
    if (doc.querySelector('input#captchacharacters, form[action*="validateCaptcha"], form#checkpointForm, input#continueCheck') ||
      /enter the characters you see|sorry, we just need to make sure|automated access to amazon|to continue, please click the .Continue shopping. button|check the box to continue|I am human/i.test(t)) return 'ACCESS_CHALLENGE';
    return null;
  }
  function parseDocument(doc, url, at = new Date().toISOString()) {
    const page = Number(new URL(url).searchParams.get('pg') || 1);
    const records = [], errors = [], seen = new Set();
    const challenge = blocked(doc);
    if (challenge) return { records, errors: [challenge], page, categoryId: null };
    const categoryId = category(url);
    for (const badge of doc.querySelectorAll('.zg-bdg-text, .zg-badge-text')) {
      const card = badge.closest('#gridItemRoot, li.zg-item-immersion, #zg-ordered-list > li, .zg-grid-general-faceout, .zg_item');
      if (!card) { errors.push('CARD_CONTAINER_MISSING'); continue; }
      const rankText = normalize(badge.textContent), rank = Number(rankText.match(/#\s*(\d+)(?:\/|$)/)?.[1]);
      const links = [...card.querySelectorAll('a[href*="/dp/"]')];
      const link = links.find(a => /\/dp\/[A-Z0-9]{10}(?:[/?]|$)/i.test(a.getAttribute('href')));
      const asin = link?.getAttribute('href').match(/\/dp\/([A-Z0-9]{10})(?:[/?]|$)/i)?.[1]?.toUpperCase();
      if (!asin || !rank) { errors.push('ASIN_OR_REAL_RANK_MISSING'); continue; }
      const key = `${rank}:${asin}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const img = card.querySelector('img');
      const titleLink = links.find(a => normalize(a.textContent) && !/^\$/.test(normalize(a.textContent)));
      const title = normalize(img?.getAttribute('alt') || titleLink?.textContent);
      const p = card.querySelector('.p13n-sc-price') || card.querySelector('a[href*="/dp/"] .a-price .a-offscreen') ||
        card.querySelector('a[href*="/dp/"] span.a-offscreen') || card.querySelector('.a-color-price');
      const priceRawOriginal = normalize(p?.textContent);
      let priceRaw = priceRawOriginal;
      // Some Amazon offer cards concatenate dollars/cents in a-offscreen ($1771).
      // Reconstruct only when the same price node supplies unambiguous USD parts.
      const priceNode = p?.closest('.a-price'), whole = normalize(priceNode?.querySelector('.a-price-whole')?.textContent).replace(/[.,]$/, ''),
        fraction = normalize(priceNode?.querySelector('.a-price-fraction')?.textContent), symbol = normalize(priceNode?.querySelector('.a-price-symbol')?.textContent);
      const priceReconstructed = symbol === '$' && /^\d[\d,]*$/.test(whole) && /^\d{2}$/.test(fraction) &&
        priceRawOriginal === '$' + whole + fraction;
      if (priceReconstructed) priceRaw = '$' + whole + '.' + fraction;
      records.push({ country: 'US', categoryId, page, rank, rankRaw: rankText, asin,
        url: `https://www.amazon.com/dp/${asin}`, title: title || null,
        image: img?.getAttribute('src') || null, priceRaw, ...(priceReconstructed ? {priceRawOriginal, priceReconstruction: 'same_price_node_whole_fraction'} : {}), ...price(priceRaw),
        priceBasis: 'bsr_card_display', source: 'amazon_bsr_page', sourceUrl: url, observedAt: at,
        parentAsin: null, promotionStatus: 'not_verified',
        warnings: title ? [] : ['TITLE_MISSING'] });
    }
    return { records, errors, page, categoryId };
  }
  function validate(records, pages = [], expectedCategory) {
    const unique = [...new Map(records.map(r => [`${r.rank}:${r.asin}`, r])).values()];
    const ranks = new Map(), asins = new Map();
    for (const r of unique) {
      ranks.set(r.rank, (ranks.get(r.rank) || 0) + 1);
      asins.set(r.asin, (asins.get(r.asin) || 0) + 1);
    }
    const missingRanks = Array.from({ length: 100 }, (_, i) => i + 1).filter(r => !ranks.has(r));
    const conflictingRanks = [...ranks].filter(([, n]) => n > 1).map(([r]) => r);
    const repeatedAsins = [...asins].filter(([, n]) => n > 1).map(([a]) => a);
    const invalid = unique.filter(r => !Number.isInteger(r.rank) || r.rank < 1 || r.rank > 100 || r.categoryId !== expectedCategory);
    const pageErrors = pages.flatMap(p => p.errors || []);
    return { complete: unique.length === 100 && !missingRanks.length && !conflictingRanks.length && !repeatedAsins.length && !invalid.length && !pageErrors.length,
      count: unique.length, missingRanks, conflictingRanks, repeatedAsins, invalidCount: invalid.length,
      pricedCount: unique.filter(r => r.price !== null).length,
      priceComplete: unique.length === 100 && unique.every(r => r.price !== null && r.currency === 'USD'),
      pageErrors,
      allowExitDetection: false /* Set to complete only after two comparable successful snapshots. */ };
  }
  function pagination(doc, currentUrl) {
    const id = category(currentUrl), urls = new Set();
    for (const a of doc.querySelectorAll('ul.a-pagination a[href], .s-pagination-strip a[href]')) {
      try { const u = new URL(a.getAttribute('href'), currentUrl); if (category(u.href) === id && [1, 2].includes(Number(u.searchParams.get('pg')))) urls.add(u.href); } catch {}
    }
    return [...urls];
  }
  async function collectCurrentPage(options = {}) {
    const url = location.href, expectedCategory = options.categoryId;
    if (category(url) !== expectedCategory) throw new Error('WRONG_CATEGORY');
    const requestLog = [], warnings = [];
    if (blocked(document)) throw new Error('ACCESS_CHALLENGE');
    let parsed = parseDocument(document, url);
    for (let i = 0; i < (options.maxScrolls ?? 24) && parsed.records.length < 50; i++) {
      window.scrollBy(0, Math.max(600, innerHeight * 0.8)); await wait(450);
      if (blocked(document)) throw new Error('ACCESS_CHALLENGE');
      parsed = parseDocument(document, url);
    }
    parsed.records = [...new Map(parsed.records.map(r => [`${r.rank}:${r.asin}`, r])).values()];
    return { ...parsed, warnings, requestLog, sourceUrl: url, pagination: pagination(document, url),
      title: document.title, deliveryLocation: normalize(document.querySelector('#glow-ingress-line2')?.textContent),
      observedAt: new Date().toISOString() };
  }
  globalThis.BsrReader = { version: VERSION, parseDocument, validate, category, price, pagination, collectCurrentPage };
})();
