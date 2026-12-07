// api/compare-prices.js - Comparateur intelligent multi-plateformes (Vision IA JEOAH + AliExpress + eBay + Amazon)
const crypto = require('crypto');

function signAliExpress(params, appSecret) {
  const sortedKeys = Object.keys(params).sort();
  let base = '';
  for (const k of sortedKeys) {
    if (params[k] !== undefined && params[k] !== null && params[k] !== '') {
      base += k + String(params[k]);
    }
  }
  return crypto.createHmac('sha256', appSecret).update(base, 'utf8').digest('hex').toUpperCase();
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'your', 'pack', 'pcs', 'piece', 'pieces', 'pc',
  'set', 'combo', 'kit', 'new', 'hot', 'best', 'sale', 'free', 'shipping', 'amazon', 'com', 'official',
  'pour', 'avec', 'sans', 'dans', 'des', 'les', 'une', 'sur', 'par', 'tout', 'tous', 'ensemble', 'lot',
  'de', 'du', 'la', 'le', 'en', 'et', 'ou', 'un', 'au', 'aux', '2-in-1', '3-in-1', 'in', 'of', 'to', 'on'
]);

const ACCESSORY_WORDS = ['storage bag', 'carrying case', 'travel case', 'protective case', 'silicone cover', 'pouch', 'sac de rangement', 'étui', 'housse', 'coque', 'work light', 'lampe de travail', 'flashlight', 'sticker', 'replacement'];

function buildLocalFallbackQueries(productName) {
  const raw = String(productName || '')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\b\d+\s*(?:pcs|pc|pack|piece|pieces|pièces|count|ct|oz|ml|fl)\b/gi, ' ')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = raw
    .split(/\s+/)
    .filter(w => w.length >= 2 && !STOP_WORDS.has(w.toLowerCase()));

  const unique = [];
  const seen = new Set();
  for (const w of words) {
    const low = w.toLowerCase();
    if (!seen.has(low)) {
      seen.add(low);
      unique.push(w);
    }
  }

  const queries = [];
  if (unique.length >= 3) queries.push(unique.slice(0, 4).join(' '));
  // Sans le 1er mot (souvent une marque exclusive Amazon/Shein comme Anker, Gourmia, Breville, Adurello)
  if (unique.length >= 3) queries.push(unique.slice(1, 5).join(' '));
  if (unique.length >= 2) queries.push(unique.slice(0, 2).join(' '));
  if (unique.length >= 3) queries.push(unique.slice(1, 3).join(' '));
  if (!queries.length && raw) queries.push(raw.split(/\s+/).slice(0, 3).join(' '));

  return [...new Set(queries.map(q => q.trim()).filter(q => q.length >= 3))].slice(0, 4);
}

// Analyse visuelle + sémantique JEOAH (image du produit + titre) pour trouver des produits similaires même d'une autre marque
async function extractVisualSearchPlan(productName, productImage) {
  const isGenericTitle = /^(produit recommand|offre |sélection )/i.test(String(productName || '').trim());
  const effectiveTitle = isGenericTitle ? '' : String(productName || '').trim();
  const fallback = {
    queries: effectiveTitle ? buildLocalFallbackQueries(effectiveTitle) : [],
    coreKeywords: [],
    excludeWords: [],
    usedVision: false
  };
  const apiKey = String(process.env.OPENAI_API_KEY || '').trim();
  if (!apiKey) return fallback;

  const hasImage =
    typeof productImage === 'string' &&
    (productImage.startsWith('http://') || productImage.startsWith('https://') || productImage.startsWith('data:image/')) &&
    !productImage.includes('/assets/logo.png');

  const userContent = [
    {
      type: 'text',
      text: `Produit à retrouver sur d'autres sites e-commerce (AliExpress, Amazon, eBay, Shein), MÊME SI LA MARQUE EST DIFFÉRENTE.\n${effectiveTitle ? `Titre : "${effectiveTitle.slice(0, 220)}"` : "Aucun titre précis fourni : identifie EXACTEMENT le produit principal visible sur l'image (type d'objet, usage, matière, ensemble)."}\nRéponds STRICTEMENT en JSON valide (sans markdown) avec :\n{\n  "queries": ["requête anglaise courte 2-4 mots très précise SANS marque", "requête visuelle 2-4 mots décrivant l'objet exact visible sur l'image", "requête anglaise simple 2-3 mots catégorie produit"],\n  "coreKeywords": ["2 à 4 mots clés indispensables du vrai produit en anglais"],\n  "excludeWords": ["mots d'accessoires ou objets hors-sujet à éviter, ex: case, bag, cover, lamp, sharpener, cable"]\n}`
    }
  ];
  if (hasImage) {
    userContent.push({
      type: 'image_url',
      image_url: { url: productImage, detail: isGenericTitle ? 'high' : 'low' }
    });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        max_completion_tokens: 220,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'Tu es un expert en recherche e-commerce et recherche par image similaire. Génère des requêtes anglaises courtes (2 à 4 mots max), sans nom de marque, qui trouvent le même type de produit sur AliExpress, eBay, Amazon et Shein.'
          },
          { role: 'user', content: userContent }
        ]
      })
    });
    clearTimeout(timer);
    const data = await resp.json().catch(() => null);
    const rawText = data?.choices?.[0]?.message?.content || '';
    const parsed = JSON.parse(rawText);
    const aiQueries = Array.isArray(parsed?.queries)
      ? parsed.queries.map(q => String(q || '').replace(/[^\w\s-]/g, ' ').replace(/\s+/g, ' ').trim()).filter(q => q.length >= 3)
      : [];
    const mergedQueries = [...new Set([...aiQueries, ...fallback.queries])].slice(0, 5);
    return {
      queries: mergedQueries.length ? mergedQueries : fallback.queries,
      coreKeywords: Array.isArray(parsed?.coreKeywords) ? parsed.coreKeywords.map(w => String(w || '').toLowerCase().trim()).filter(Boolean) : [],
      excludeWords: Array.isArray(parsed?.excludeWords) ? parsed.excludeWords.map(w => String(w || '').toLowerCase().trim()).filter(Boolean) : [],
      usedVision: hasImage
    };
  } catch (_) {
    return fallback;
  }
}

function scoreCandidateRelevance(candidateTitle, sourceTitle, plan) {
  const titleLow = String(candidateTitle || '').toLowerCase();
  const srcLow = String(sourceTitle || '').toLowerCase();
  let score = 0;

  // Pénaliser fortement les accessoires hors-sujet (ex: sac de rangement, étui, lampe de travail) si le produit source n'en est pas un
  const allExcludes = [...new Set([...ACCESSORY_WORDS, ...(plan?.excludeWords || [])])];
  for (const ex of allExcludes) {
    if (ex && ex.length >= 3 && titleLow.includes(ex) && !srcLow.includes(ex)) {
      score -= 8;
    }
  }

  // Bonus pour chaque mot-clé central présent
  const core = (plan?.coreKeywords || []).length
    ? plan.coreKeywords
    : buildLocalFallbackQueries(sourceTitle).join(' ').toLowerCase().split(/\s+/).filter(w => w.length >= 3);
  const seen = new Set();
  for (const kw of core) {
    if (!kw || seen.has(kw)) continue;
    seen.add(kw);
    if (titleLow.includes(kw)) score += 4;
  }
  return score;
}

async function fetchAliExpressOnce(keywords, trackingId, language = 'EN', debug = {}) {
  const appKey = String(process.env.ALIEXPRESS_APP_KEY || '').trim();
  const appSecret = String(process.env.ALIEXPRESS_APP_SECRET || '').trim();
  if (!appKey || !appSecret || !keywords) return [];

  const params = {
    app_key: appKey,
    format: 'json',
    keywords,
    method: 'aliexpress.affiliate.product.query',
    page_no: '1',
    page_size: '12',
    sign_method: 'sha256',
    target_currency: 'USD',
    target_language: language,
    timestamp: String(Date.now()),
    tracking_id: trackingId || 'default',
    v: '2.0'
  };
  params.sign = signAliExpress(params, appSecret);

  const resp = await fetch('https://api-sg.aliexpress.com/sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
      Accept: 'application/json'
    },
    body: new URLSearchParams(params).toString()
  });
  const data = await resp.json().catch(() => null);
  if (data?.error_response) {
    debug.aliError = data.error_response.msg || data.error_response.code;
  }
  const products =
    data?.aliexpress_affiliate_product_query_response?.resp_result?.result?.products?.product || [];
  return Array.isArray(products) ? products : [];
}

async function queryAliExpressLive(plan, sourceTitle, trackingId = 'default', debug = {}) {
  const appKey = String(process.env.ALIEXPRESS_APP_KEY || '').trim();
  const appSecret = String(process.env.ALIEXPRESS_APP_SECRET || '').trim();
  if (!appKey || !appSecret) return null;

  const queries = Array.isArray(plan?.queries) && plan.queries.length ? plan.queries : buildLocalFallbackQueries(sourceTitle);
  const effectiveTracking = String(trackingId || 'default').trim() || 'default';
  let collected = [];

  for (const q of queries.slice(0, 4)) {
    let items = await fetchAliExpressOnce(q, effectiveTracking, 'EN', debug);
    if (!items.length && effectiveTracking !== 'default') {
      items = await fetchAliExpressOnce(q, 'default', 'EN', debug);
    }
    if (!items.length) {
      items = await fetchAliExpressOnce(q, 'default', 'FR', debug);
    }
    if (items.length) {
      const scored = items
        .map(item => {
          const rawPrice = item.target_sale_price || item.sale_price || item.target_original_price || '';
          const priceNum = parseFloat(String(rawPrice).replace(/[^0-9.]/g, '')) || 0;
          const title = item.product_title || q;
          const imageUrl = item.product_main_image_url || '';
          const url = item.promotion_link || item.product_detail_url || '';
          return {
            platform: 'AliExpress',
            title,
            price: priceNum > 0 ? `$${priceNum.toFixed(2)}` : '',
            priceNum,
            imageUrl,
            url,
            matchedQuery: q,
            score: scoreCandidateRelevance(title, sourceTitle, plan) + (imageUrl ? 1 : 0) + (priceNum > 0 ? 1 : 0)
          };
        })
        .filter(c => c.priceNum > 0 && c.imageUrl)
        .sort((a, b) => b.score - a.score);

      collected = collected.concat(scored);
      // Si on a déjà un bon match pertinent (pas un accessoire hors sujet), on s'arrête vite !
      if (scored.length && scored[0].score >= 3) break;
    }
  }

  if (!collected.length) return null;
  // Dédoublonner par URL / titre et trier par score
  const seen = new Set();
  const ranked = collected
    .sort((a, b) => b.score - a.score)
    .filter(item => {
      const k = item.url || item.title;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

  const best = ranked[0];
  return {
    ...best,
    alternatives: ranked.slice(0, 3).map(({ score, ...rest }) => rest)
  };
}

let ebayTokenCache = { token: '', expiresAt: 0 };

async function getEbayAppToken(debug = {}) {
  const clientId = String(process.env.EBAY_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.EBAY_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) return '';
  if (ebayTokenCache.token && Date.now() < ebayTokenCache.expiresAt - 60000) {
    return ebayTokenCache.token;
  }
  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const resp = await fetch('https://api.ebay.com/identity/v1/oauth2/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials&scope=https%3A%2F%2Fapi.ebay.com%2Foauth%2Fapi_scope'
  });
  const data = await resp.json().catch(() => null);
  if (!resp.ok || !data?.access_token) {
    debug.ebayError = data?.error_description || data?.error || `HTTP ${resp.status}`;
    return '';
  }
  ebayTokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + Number(data.expires_in || 7200) * 1000
  };
  return data.access_token;
}

async function queryEbayLive(plan, sourceTitle, ebayCampaignId = '', debug = {}) {
  const token = await getEbayAppToken(debug);
  if (!token) return null;
  const queries = Array.isArray(plan?.queries) && plan.queries.length ? plan.queries : buildLocalFallbackQueries(sourceTitle);

  for (const q of queries.slice(0, 3)) {
    const qs = new URLSearchParams({ q, limit: '8' }).toString();
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      'X-EBAY-C-MARKETPLACE-ID': 'EBAY_US'
    };
    if (ebayCampaignId) {
      headers['X-EBAY-C-ENDUSERCTX'] = `affiliateCampaignId=${encodeURIComponent(ebayCampaignId)}`;
    }
    const resp = await fetch(`https://api.ebay.com/buy/browse/v1/item_summary/search?${qs}`, {
      method: 'GET',
      headers
    });
    const data = await resp.json().catch(() => null);
    if (!resp.ok) {
      debug.ebayError = data?.errors?.[0]?.message || `HTTP ${resp.status}`;
      continue;
    }
    const items = data?.itemSummaries || [];
    if (!Array.isArray(items) || !items.length) continue;

    const ranked = items
      .map(it => {
        const priceNum = parseFloat(String(it?.price?.value || '').replace(/[^0-9.]/g, '')) || 0;
        const title = it.title || q;
        const imageUrl = it?.image?.imageUrl || it?.thumbnailImages?.[0]?.imageUrl || '';
        const url = it.itemAffiliateWebUrl || it.itemWebUrl || '';
        return {
          platform: 'eBay',
          title,
          price: priceNum > 0 ? `$${priceNum.toFixed(2)}` : '',
          priceNum,
          imageUrl,
          url,
          matchedQuery: q,
          score: scoreCandidateRelevance(title, sourceTitle, plan) + (imageUrl ? 1 : 0) + (priceNum > 0 ? 1 : 0)
        };
      })
      .filter(c => c.priceNum > 0)
      .sort((a, b) => b.score - a.score);

    if (ranked.length) {
      const best = ranked[0];
      return {
        ...best,
        alternatives: ranked.slice(0, 3).map(({ score, ...rest }) => rest)
      };
    }
  }
  return null;
}

let amazonTokenCache = { token: '', expiresAt: 0 };

async function getAmazonCreatorsToken(debug = {}) {
  const clientId = String(process.env.AMAZON_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.AMAZON_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) return '';
  if (amazonTokenCache.token && Date.now() < amazonTokenCache.expiresAt - 60000) {
    return amazonTokenCache.token;
  }
  const scopes = ['creatorsapi::default', 'creators:api'];
  for (const scope of scopes) {
    try {
      const resp = await fetch('https://api.amazon.com/auth/o2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: clientId,
          client_secret: clientSecret,
          scope
        }).toString()
      });
      const data = await resp.json().catch(() => null);
      if (resp.ok && data?.access_token) {
        amazonTokenCache = {
          token: data.access_token,
          expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000
        };
        return data.access_token;
      }
      debug.amzError = data?.error_description || data?.error || `Token HTTP ${resp.status}`;
    } catch (e) {
      debug.amzError = e.message;
    }
  }
  return '';
}

async function queryAmazonLive(plan, sourceTitle, partnerTag = '', debug = {}) {
  const token = await getAmazonCreatorsToken(debug);
  const tag = String(partnerTag || process.env.AMAZON_PARTNER_TAG || '').trim();
  if (!token || !tag) return null;

  const queries = Array.isArray(plan?.queries) && plan.queries.length ? plan.queries : buildLocalFallbackQueries(sourceTitle);
  const endpoints = [
    'https://creatorsapi.amazon/catalog/v1/searchItems',
    'https://creatorsapi.amazon/searchItems'
  ];

  for (const q of queries.slice(0, 3)) {
    const body = JSON.stringify({
      partnerTag: tag,
      keywords: q,
      itemCount: 5,
      resources: [
        'itemInfo.title',
        'images.primary.large',
        'offersV2.listings.price',
        'offers.listings.price'
      ]
    });

    for (const ep of endpoints) {
      try {
        const resp = await fetch(ep, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json; charset=UTF-8',
            'x-marketplace': 'www.amazon.com'
          },
          body
        });
        const data = await resp.json().catch(() => null);
        if (!resp.ok) {
          debug.amzError = data?.message || data?.errors?.[0]?.message || `HTTP ${resp.status}`;
          continue;
        }
        const items = data?.searchResult?.items || data?.SearchResult?.Items || [];
        if (!Array.isArray(items) || !items.length) continue;

        const ranked = items
          .map(it => {
            const title = it?.itemInfo?.title?.displayValue || it?.ItemInfo?.Title?.DisplayValue || q;
            const imageUrl = it?.images?.primary?.large?.url || it?.Images?.Primary?.Large?.URL || '';
            const rawPrice =
              it?.offersV2?.listings?.[0]?.price?.money?.amount ??
              it?.offers?.listings?.[0]?.price?.amount ??
              it?.Offers?.Listings?.[0]?.Price?.Amount ??
              '';
            const priceNum = parseFloat(String(rawPrice).replace(/[^0-9.]/g, '')) || 0;
            const url = it?.detailPageURL || it?.DetailPageURL || '';
            return {
              platform: 'Amazon',
              title,
              price: priceNum > 0 ? `$${priceNum.toFixed(2)}` : '',
              priceNum,
              imageUrl,
              url,
              matchedQuery: q,
              score: scoreCandidateRelevance(title, sourceTitle, plan) + (imageUrl ? 1 : 0) + (priceNum > 0 ? 1 : 0)
            };
          })
          .filter(c => c.priceNum > 0 || c.imageUrl)
          .sort((a, b) => b.score - a.score);

        if (ranked.length) {
          const best = ranked[0];
          return {
            ...best,
            alternatives: ranked.slice(0, 3).map(({ score, ...rest }) => rest)
          };
        }
      } catch (e) {
        debug.amzError = e.message;
      }
    }
  }
  return null;
}

function buildJeoahBuyerSummary(productName, offers) {
  const priced = offers
    .map(o => ({
      platform: o.platform,
      priceStr: o.price,
      num: parseFloat(String(o.price || '').replace(/[^0-9.]/g, '')) || 0
    }))
    .filter(o => o.num > 0)
    .sort((a, b) => a.num - b.num);

  if (priced.length >= 2) {
    const cheapest = priced[0];
    const highest = priced[priced.length - 1];
    const diff = (highest.num - cheapest.num).toFixed(2);
    return `💡 Conseil JEOAH pour « ${String(productName || 'ce produit').slice(0, 48)} » : l’offre la plus économique est sur ${cheapest.platform} (${cheapest.priceStr}, soit $${diff} de moins que ${highest.platform} à ${highest.priceStr}). Choisissez Amazon pour une livraison ultra-rapide et garantie officielle, ou ${cheapest.platform} pour payer le prix le plus bas.`;
  }
  if (priced.length === 1) {
    const only = priced[0];
    return `💡 Conseil JEOAH : le prix vérifié sur ${only.platform} est de ${only.priceStr}. Cliquez aussi sur les offres comparatives ci-dessous pour vérifier les promos flash du jour avant de commander.`;
  }
  return `💡 Conseil JEOAH : comparez les tarifs en direct sur chaque plateforme partenaire ci-dessous (Amazon pour la rapidité, AliExpress et Shein pour les petits prix) puis commandez sur celle qui correspond le mieux à votre budget.`;
}

function isLikelySameBrand(sourceTitle, matchTitle) {
  const stop = new Set(['pour', 'avec', 'sans', 'homme', 'hommes', 'femme', 'femmes', 'mini', 'pro', 'new', 'set', 'kit', 'pack', 'the', 'and', 'for', 'with', 'usb', 'led', 'pcs', 'piece', 'pieces', 'tondeuse', 'cheveux', 'electrique', 'vintage']);
  const tokens = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 3 && !stop.has(w));
  const a = tokens(sourceTitle).slice(0, 6);
  const b = new Set(tokens(matchTitle));
  if (!a.length || !b.size) return false;
  const overlap = a.filter(w => b.has(w)).length;
  return overlap >= 2;
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });

  try {
    const { productName = '', productImage = '', offers = [], aliexpressTrackingId = 'default', ebayCampaignId = '', amazonPartnerTag = '' } = req.body || {};
    const enrichedOffers = Array.isArray(offers) ? offers.map(o => ({ ...o })) : [];
    const debug = {};

    // 0. Plan de recherche visuelle + sémantique JEOAH (image + titre, sans bloquer sur la marque)
    const searchPlan = productName || productImage
      ? await extractVisualSearchPlan(productName, productImage)
      : { queries: [], coreKeywords: [], excludeWords: [], usedVision: false };
    const optimizedQuery = searchPlan.queries[0] || String(productName || '').split(/\s+/).slice(0, 4).join(' ');
    debug.queriesTried = searchPlan.queries;
    debug.usedVision = searchPlan.usedVision;

    // 1. Interroger en parallèle AliExpress, eBay et Amazon avec les requêtes visuelles optimisées
    const aliIdx = enrichedOffers.findIndex(o => String(o.platform || '').toLowerCase().includes('aliexpress'));
    const aliHasNumPrice = aliIdx >= 0 && (parseFloat(String(enrichedOffers[aliIdx].price || '').replace(/[^0-9.]/g, '')) || 0) > 0;

    const ebayIdx = enrichedOffers.findIndex(o => String(o.platform || '').toLowerCase().includes('ebay'));
    const ebayHasNumPrice = ebayIdx >= 0 && (parseFloat(String(enrichedOffers[ebayIdx].price || '').replace(/[^0-9.]/g, '')) || 0) > 0;

    const amzIdx = enrichedOffers.findIndex(o => String(o.platform || '').toLowerCase().includes('amazon'));
    const amzHasNumPrice = amzIdx >= 0 && (parseFloat(String(enrichedOffers[amzIdx].price || '').replace(/[^0-9.]/g, '')) || 0) > 0;

    const [aliLive, ebayLive, amazonLive] = await Promise.all([
      (aliIdx >= 0 && !aliHasNumPrice && searchPlan.queries.length)
        ? queryAliExpressLive(searchPlan, productName, aliexpressTrackingId, debug).catch(e => { debug.aliError = e.message; return null; })
        : Promise.resolve(null),
      (ebayIdx >= 0 && !ebayHasNumPrice && searchPlan.queries.length)
        ? queryEbayLive(searchPlan, productName, ebayCampaignId, debug).catch(e => { debug.ebayError = e.message; return null; })
        : Promise.resolve(null),
      (amzIdx >= 0 && !amzHasNumPrice && searchPlan.queries.length)
        ? queryAmazonLive(searchPlan, productName, amazonPartnerTag, debug).catch(e => { debug.amzError = e.message; return null; })
        : Promise.resolve(null)
    ]);

    if (aliLive && aliLive.price) {
      enrichedOffers[aliIdx].price = aliLive.price;
      if (aliLive.title) enrichedOffers[aliIdx].title = aliLive.title;
      if (aliLive.imageUrl) enrichedOffers[aliIdx].imageUrl = aliLive.imageUrl;
      if (aliLive.url) enrichedOffers[aliIdx].url = aliLive.url;
      enrichedOffers[aliIdx].liveApi = true;
      enrichedOffers[aliIdx].sameBrand = isLikelySameBrand(productName, aliLive.title);
      enrichedOffers[aliIdx].usedVision = searchPlan.usedVision;
      enrichedOffers[aliIdx].alternatives = aliLive.alternatives || [];
    }

    if (ebayLive && ebayLive.price) {
      enrichedOffers[ebayIdx].price = ebayLive.price;
      if (ebayLive.title) enrichedOffers[ebayIdx].title = ebayLive.title;
      if (ebayLive.imageUrl) enrichedOffers[ebayIdx].imageUrl = ebayLive.imageUrl;
      if (ebayLive.url) enrichedOffers[ebayIdx].url = ebayLive.url;
      enrichedOffers[ebayIdx].liveApi = true;
      enrichedOffers[ebayIdx].sameBrand = isLikelySameBrand(productName, ebayLive.title);
      enrichedOffers[ebayIdx].usedVision = searchPlan.usedVision;
      enrichedOffers[ebayIdx].alternatives = ebayLive.alternatives || [];
    }

    if (amazonLive && (amazonLive.price || amazonLive.imageUrl)) {
      if (amazonLive.price) enrichedOffers[amzIdx].price = amazonLive.price;
      if (amazonLive.title) enrichedOffers[amzIdx].title = amazonLive.title;
      if (amazonLive.imageUrl) enrichedOffers[amzIdx].imageUrl = amazonLive.imageUrl;
      if (amazonLive.url) enrichedOffers[amzIdx].url = amazonLive.url;
      enrichedOffers[amzIdx].liveApi = true;
      enrichedOffers[amzIdx].sameBrand = isLikelySameBrand(productName, amazonLive.title);
      enrichedOffers[amzIdx].usedVision = searchPlan.usedVision;
      enrichedOffers[amzIdx].alternatives = amazonLive.alternatives || [];
    }

    // Optimiser l'URL de recherche directe (notamment Shein / Temu / Walmart qui n'ont pas d'API ouverte) avec les mots-clés visuels courts
    if (optimizedQuery) {
      const encQ = encodeURIComponent(optimizedQuery);
      enrichedOffers.forEach((off, idx) => {
        if (idx === 0 || off.liveApi) return;
        const p = String(off.platform || '').toLowerCase();
        const tag = String(off.affiliateTag || '').trim();
        if (p.includes('shein')) {
          off.optimizedSearchUrl = `https://us.shein.com/pdsearch/${encQ}/${tag ? `?ici=affiliate&aff_id=${encodeURIComponent(tag)}&url_from=${encodeURIComponent(tag)}` : ''}`;
          off.noPublicApi = true;
        } else if (p.includes('temu')) {
          off.optimizedSearchUrl = `https://www.temu.com/search_result.html?search_key=${encQ}${tag ? `&_x_sessn_id=${encodeURIComponent(tag)}` : ''}`;
          off.noPublicApi = true;
        } else if (p.includes('walmart')) {
          off.optimizedSearchUrl = `https://www.walmart.com/search?q=${encQ}${tag ? `&athbdg=${encodeURIComponent(tag)}` : ''}`;
          off.noPublicApi = true;
        } else if (p.includes('amazon')) {
          off.optimizedSearchUrl = `https://www.amazon.com/s?k=${encQ}${tag ? `&tag=${encodeURIComponent(tag)}` : ''}`;
        }
      });
    }

    const summary = buildJeoahBuyerSummary(productName, enrichedOffers);
    return res.status(200).json({
      ok: true,
      offers: enrichedOffers,
      optimizedQuery,
      usedVision: searchPlan.usedVision,
      aliLiveMatched: Boolean(aliLive?.price),
      ebayLiveMatched: Boolean(ebayLive?.price),
      amazonLiveMatched: Boolean(amazonLive?.price || amazonLive?.imageUrl),
      debug,
      summary
    });
  } catch (err) {
    console.error('compare-prices error:', err.message);
    return res.status(200).json({ ok: false, error: err.message });
  }
};
