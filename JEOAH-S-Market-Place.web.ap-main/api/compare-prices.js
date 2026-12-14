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

// Analyse visuelle + nom + marque par JEOAH (image du produit + titre + marque) pour trouver le MÊME produit (ou même type exact d'objet si autre marque)
async function extractVisualSearchPlan(productName, productImage) {
  const isGenericTitle = /^(produit recommand|offre |sélection )/i.test(String(productName || '').trim());
  const effectiveTitle = isGenericTitle ? '' : String(productName || '').trim();
  const fallback = {
    detectedProductTitle: effectiveTitle || '',
    brand: '',
    queries: effectiveTitle ? buildLocalFallbackQueries(effectiveTitle) : [],
    coreKeywords: [],
    mustMatchAny: [],
    excludeWords: [],
    usedVision: false
  };
  const apiKey = String(process.env.OPENAI_API_KEY || '').trim();
  if (!apiKey) return fallback;

  const absSourceImage = (typeof productImage === 'string' && productImage.startsWith('/api/user-sync?media='))
    ? `https://www.jeoahs.com${productImage}`
    : productImage;
  const hasImage =
    typeof absSourceImage === 'string' &&
    (absSourceImage.startsWith('http://') || absSourceImage.startsWith('https://') || absSourceImage.startsWith('data:image/')) &&
    !absSourceImage.includes('/assets/logo.png');

  const userContent = [
    {
      type: 'text',
      text: `Analyse conjointement l'IMAGE, le NOM et la MARQUE de ce produit pour retrouver le MÊME produit (même marque si disponible, sinon le MÊME type exact de produit d'une autre marque — JAMAIS un objet d'un autre usage !) sur AliExpress, Amazon, eBay et Shein.\n${effectiveTitle ? `Titre connu : "${effectiveTitle.slice(0, 220)}"` : "Le titre actuel est manquant/générique : regarde attentivement l'IMAGE pour identifier l'objet exact (usage précis, nombre de pièces, forme, marque éventuelle visible sur la photo)."}\nRéponds STRICTEMENT en JSON valide (sans markdown) :\n{\n  "detectedProductTitle": "Titre clair et précis du produit en français (ex: Kit d'outils de massage en bois Maderothérapie)",\n  "brand": "Nom de la marque si connue ou visible sur l'image, sinon vide",\n  "queries": [\n    "requête 1 en anglais : MARQUE + type exact du produit (ou type très précis 3-4 mots si pas de marque)",\n    "requête 2 en anglais SANS marque : type exact et usage de l'objet vu sur l'image (3-4 mots, ex: wood therapy massage tools)",\n    "requête 3 en anglais SANS marque : synonyme e-commerce exact du produit (2-3 mots, ex: wooden body massager kit)"\n  ],\n  "mustMatchAny": ["3 à 6 mots-clés anglais/français OBLIGATOIRES désignant la fonction/nature exacte du produit (ex: massage, massager, therapy, maderotherapy, roller, lymphatic) — NE METS JAMAIS un matériau seul comme 'wood' ou une couleur seule !"],\n  "coreKeywords": ["3 à 5 mots clés descriptifs importants en anglais"],\n  "excludeWords": ["5 à 8 objets/accessoires hors-sujet qui partagent un mot trompeur, ex: sharpener, eyebrow, pencil, case, bag, cover, lamp, sticker"]\n}`
    }
  ];
  if (hasImage) {
    userContent.push({
      type: 'image_url',
      image_url: { url: absSourceImage, detail: 'low' }
    });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3800);
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        max_completion_tokens: 300,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'Tu es JEOAH, moteur expert de reconnaissance produit par image, nom et marque. Tu ne confonds JAMAIS deux produits différents qui ont seulement la même matière (ex: ne confonds jamais un kit de massage en bois avec un taille-crayon en bois !). Tes mustMatchAny garantissent que seul le vrai type de produit est retenu.'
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
      detectedProductTitle: String(parsed?.detectedProductTitle || effectiveTitle || '').trim(),
      brand: String(parsed?.brand || '').trim(),
      queries: mergedQueries.length ? mergedQueries : fallback.queries,
      coreKeywords: Array.isArray(parsed?.coreKeywords) ? parsed.coreKeywords.map(w => String(w || '').toLowerCase().trim()).filter(Boolean) : [],
      mustMatchAny: Array.isArray(parsed?.mustMatchAny) ? parsed.mustMatchAny.map(w => String(w || '').toLowerCase().trim()).filter(w => w.length >= 3) : [],
      excludeWords: Array.isArray(parsed?.excludeWords) ? parsed.excludeWords.map(w => String(w || '').toLowerCase().trim()).filter(Boolean) : [],
      usedVision: hasImage
    };
  } catch (_) {
    return fallback;
  }
}

function matchesRequiredProductType(candidateTitle, plan) {
  const titleLow = String(candidateTitle || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!titleLow) return false;

  // Vérifier d'abord les mots exclus hors-sujet
  const allExcludes = [...new Set([...ACCESSORY_WORDS, ...(plan?.excludeWords || [])])];
  for (const ex of allExcludes) {
    const cleanEx = String(ex || '').toLowerCase().trim();
    if (cleanEx && cleanEx.length >= 4 && titleLow.includes(cleanEx)) {
      return false;
    }
  }

  const must = Array.isArray(plan?.mustMatchAny) ? plan.mustMatchAny : [];
  if (!must.length) return true;

  return must.some(term => {
    const clean = String(term || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    if (!clean || clean.length < 3) return false;
    if (titleLow.includes(clean)) return true;
    // Autoriser racine de 5+ lettres (ex: massag -> massage / massager)
    if (clean.length >= 6 && titleLow.includes(clean.slice(0, 5))) return true;
    return false;
  });
}

function scoreCandidateRelevance(candidateTitle, sourceTitle, plan) {
  if (!matchesRequiredProductType(candidateTitle, plan)) {
    return -100;
  }
  const titleLow = String(candidateTitle || '').toLowerCase();
  const srcLow = String(sourceTitle || '').toLowerCase();
  let score = 5;

  // Bonus fort si même marque détectée
  const brandLow = String(plan?.brand || '').toLowerCase().trim();
  if (brandLow && brandLow.length >= 3 && titleLow.includes(brandLow)) {
    score += 10;
  }

  // Pénaliser fortement les accessoires hors-sujet
  const allExcludes = [...new Set([...ACCESSORY_WORDS, ...(plan?.excludeWords || [])])];
  for (const ex of allExcludes) {
    if (ex && ex.length >= 3 && titleLow.includes(ex) && !srcLow.includes(ex)) {
      score -= 15;
    }
  }

  // Bonus si la source est un kit/ensemble multi-pièces et le candidat aussi
  const isKitSource = /\b(kit|set|combo|ensemble|pack|\d+\s*-?\s*(?:pc|pcs|piece|pieces|pi[eè]ces))\b/i.test(srcLow);
  if (isKitSource) {
    if (/\b(kit|set|combo|ensemble|tools|pack|\d+\s*-?\s*(?:pc|pcs|piece|pieces))\b/i.test(titleLow)) score += 7;
    if (/\b(1\s*pc|single\s+piece|single\s+roller)\b/i.test(titleLow)) score -= 3;
  }

  // Bonus pour chaque mot-clé central ou obligatoire présent
  const core = [...new Set([...(plan?.mustMatchAny || []), ...(plan?.coreKeywords || [])])];
  const fallbackCore = core.length
    ? core
    : buildLocalFallbackQueries(sourceTitle).join(' ').toLowerCase().split(/\s+/).filter(w => w.length >= 3);
  for (const kw of fallbackCore) {
    if (kw && titleLow.includes(kw)) score += 4;
  }
  return score;
}

function buildRangeAndModels(ranked = []) {
  const models = ranked.slice(0, 6).map(({ score, ...rest }) => rest);
  const nums = models.map(m => Number(m.priceNum || 0)).filter(n => n > 0);
  const minP = nums.length ? Math.min(...nums) : 0;
  const maxP = nums.length ? Math.max(...nums) : 0;
  const priceRange = (nums.length >= 2 && (maxP - minP) >= 0.05) ? `$${minP.toFixed(2)} - $${maxP.toFixed(2)}` : '';
  return { best: ranked[0], priceRange, alternatives: models };
}

async function verifyImagesBatchWithVision(sourceTitle, sourceImage, brand, candidates = []) {
  const apiKey = String(process.env.OPENAI_API_KEY || '').trim();
  const absSource = (typeof sourceImage === 'string' && sourceImage.startsWith('/api/user-sync?media='))
    ? `https://www.jeoahs.com${sourceImage}`
    : sourceImage;
  const hasSourceImg = typeof absSource === 'string' && (absSource.startsWith('http://') || absSource.startsWith('https://') || absSource.startsWith('data:image/')) && !absSource.includes('/assets/logo.png');
  const validItems = candidates
    .slice(0, 6)
    .map((c, idx) => ({ ...c, _batchIdx: idx }))
    .filter(c => typeof c.imageUrl === 'string' && (c.imageUrl.startsWith('http://') || c.imageUrl.startsWith('https://')));

  if (!apiKey || !hasSourceImg || !validItems.length) {
    return candidates.map((_, idx) => idx);
  }

  const content = [
    {
      type: 'text',
      text: `Compare VISUELLEMENT l'IMAGE SOURCE (première image) avec chaque IMAGE CANDIDATE (#0 à #${validItems.length - 1}).
Produit source : "${String(sourceTitle || '').slice(0, 140)}"${brand ? ` (Marque : ${brand})` : ''}.
Classe chaque candidat en 3 catégories :
1. "exactIndices" : le MÊME produit ou modèle visuellement quasi-identique (même forme d'objet, même type, même format).
2. "similarIndices" : produit du MÊME TYPE D'USAGE EXACT d'une autre marque ou autre couleur/emballage (ex: un autre gel douche 3-en-1 homme face à Suave 3-en-1, un autre kit/outil de massage en bois face à un kit de massage en bois, un autre écouteur sans fil intra-auriculaire dans un boîtier face à JBL earbuds).
3. "rejectIndices" : objet INCOMPATIBLE / HORS-SUJET (ex: casque tour-de-cou avec caméra IA 1080P face à de simples écouteurs intra-auriculaires, taille-crayon face à un kit de massage, housse vide seule, lampe de travail).
Candidats :\n${validItems.map((it, i) => `#${i} [${it.platform} | ${it.price || ''}] ${String(it.title || '').slice(0, 95)}`).join('\n')}
Réponds STRICTEMENT en JSON : {"exactIndices":[...],"similarIndices":[...],"rejectIndices":[...]}`
    },
    { type: 'image_url', image_url: { url: absSource, detail: 'low' } },
    ...validItems.map(it => ({ type: 'image_url', image_url: { url: it.imageUrl, detail: 'low' } }))
  ];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3800);
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        max_completion_tokens: 180,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'Tu es JEOAH Vision. Tu privilégies les exactIndices, tu conserves les similarIndices (même catégorie d\'objet d\'une autre marque), et tu rejettes uniquement les objets incompatibles ou hors-sujet.'
          },
          { role: 'user', content }
        ]
      })
    });
    clearTimeout(timer);
    if (!resp.ok) return candidates.map((_, idx) => idx);
    const data = await resp.json().catch(() => null);
    const parsed = JSON.parse(data?.choices?.[0]?.message?.content || '{}');
    const exact = Array.isArray(parsed?.exactIndices) ? parsed.exactIndices.map(Number) : [];
    const similar = Array.isArray(parsed?.similarIndices) ? parsed.similarIndices.map(Number) : [];
    const rejected = new Set(Array.isArray(parsed?.rejectIndices) ? parsed.rejectIndices.map(Number) : []);
    const ordered = [...new Set([...exact, ...similar])]
      .filter(n => Number.isInteger(n) && n >= 0 && n < validItems.length && !rejected.has(n));

    if (ordered.length) {
      return ordered.map(n => validItems[n]._batchIdx);
    }
    // Si exact + similar + rejected sont tous vides (JSON incomplet), ne pas jeter les résultats valides
    if (!exact.length && !similar.length && !rejected.size) {
      return candidates.map((_, idx) => idx);
    }
    // Seulement si tous ont été explicitement rejetés : retourner []
    return [];
  } catch (_) {}
  return candidates.map((_, idx) => idx);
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

  for (const q of queries.slice(0, 3)) {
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
        .filter(c => c.priceNum > 0 && c.imageUrl && c.score > 0)
        .sort((a, b) => b.score - a.score);

      collected = collected.concat(scored);
      if (collected.length >= 6 && scored[0]?.score >= 9) break;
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

  const { best, priceRange, alternatives } = buildRangeAndModels(ranked.slice(0, 8));
  return {
    ...best,
    priceRange,
    alternatives,
    allCandidates: ranked.slice(0, 8).map(({ score, ...rest }) => rest)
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
      .filter(c => c.priceNum > 0 && c.score > 0)
      .sort((a, b) => b.score - a.score);

    if (ranked.length) {
      const { best, priceRange, alternatives } = buildRangeAndModels(ranked);
      return {
        ...best,
        priceRange,
        alternatives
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
          .filter(c => (c.priceNum > 0 || c.imageUrl) && c.score > 0)
          .sort((a, b) => b.score - a.score);

        if (ranked.length) {
          const { best, priceRange, alternatives } = buildRangeAndModels(ranked);
          return {
            ...best,
            priceRange,
            alternatives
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
      priceRange: o.priceRange || '',
      altsCount: Array.isArray(o.alternatives) ? o.alternatives.length : 0,
      num: parseFloat(String(o.price || '').replace(/[^0-9.]/g, '')) || 0
    }))
    .filter(o => o.num > 0)
    .sort((a, b) => a.num - b.num);

  const multiNoteObj = priced.find(o => o.altsCount > 1 && o.priceRange);
  const multiNote = multiNoteObj
    ? ` (${multiNoteObj.altsCount} modèles sur ${multiNoteObj.platform} de ${multiNoteObj.priceRange} — cliquez sur la plateforme pour voir chaque modèle ici même)`
    : '';

  if (priced.length >= 2) {
    const cheapest = priced[0];
    const highest = priced[priced.length - 1];
    const diff = (highest.num - cheapest.num).toFixed(2);
    const secondAdvice = String(cheapest.platform || '').toLowerCase().includes('amazon')
      ? `Amazon propose à la fois le meilleur tarif et une livraison rapide`
      : `Amazon reste idéal pour la livraison ultra-rapide et ${cheapest.platform} pour payer le meilleur tarif`;
    return `💡 Conseil JEOAH pour « ${String(productName || 'ce produit').slice(0, 48)} » : l’offre la plus économique démarre sur ${cheapest.platform} (${cheapest.priceRange || cheapest.priceStr}, soit jusqu'à $${diff} d'écart vs ${highest.platform} à ${highest.priceStr})${multiNote}. ${secondAdvice}.`;
  }
  if (priced.length === 1) {
    const only = priced[0];
    return `💡 Conseil JEOAH : le prix vérifié sur ${only.platform} est de ${only.priceRange || only.priceStr}${multiNote}. Cliquez sur les cartes ci-dessous pour comparer les modèles et poser vos questions à JEOAH avant d'acheter.`;
  }
  return `💡 Conseil JEOAH : comparez les tarifs en direct sur chaque plateforme partenaire ci-dessous (Amazon pour la rapidité, AliExpress et Shein pour les petits prix) puis choisissez le modèle idéal.`;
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

    // 0. Plan de recherche visuelle + nom + marque JEOAH
    const searchPlan = productName || productImage
      ? await extractVisualSearchPlan(productName, productImage)
      : { detectedProductTitle: '', brand: '', queries: [], coreKeywords: [], mustMatchAny: [], excludeWords: [], usedVision: false };
    const effectiveDisplayTitle = searchPlan.detectedProductTitle || productName;
    const optimizedQuery = searchPlan.queries[0] || String(effectiveDisplayTitle || '').split(/\s+/).slice(0, 4).join(' ');
    debug.queriesTried = searchPlan.queries;
    debug.mustMatchAny = searchPlan.mustMatchAny;
    debug.usedVision = searchPlan.usedVision;

    // Vérifier si une offre secondaire existante est fiable et déjà vérifiée visuellement
    const isExistingOfferValid = (off, idx) => {
      if (idx === 0) return true;
      const hasPrice = (parseFloat(String(off?.price || '').replace(/[^0-9.]/g, '')) || 0) > 0;
      if (!hasPrice) return false;
      // Toujours re-vérifier via API si l'offre enregistrée n'a pas encore été validée visuellement ou n'a pas ses variantes
      if (!off.visuallyVerified || !Array.isArray(off.alternatives) || !off.alternatives.length) return false;
      if (searchPlan.mustMatchAny?.length && off?.title) {
        return matchesRequiredProductType(off.title, searchPlan);
      }
      if (/^(produit recommand|offre )/i.test(String(off?.title || '').trim()) && searchPlan.usedVision) {
        return false;
      }
      return true;
    };

    // Si l'offre principale avait un titre générique ("Produit recommandé sur Amazon") et que Vision IA a reconnu le vrai produit, corriger son titre d'affichage
    if (enrichedOffers[0] && /^(produit recommand|offre )/i.test(String(enrichedOffers[0].title || productName || '').trim()) && searchPlan.detectedProductTitle) {
      enrichedOffers[0].title = searchPlan.detectedProductTitle;
    }

    // 1. Interroger en parallèle AliExpress, eBay et Amazon avec les requêtes visuelles + nom + marque
    const aliIdx = enrichedOffers.findIndex((o, i) => i > 0 && String(o.platform || '').toLowerCase().includes('aliexpress'));
    const aliValid = aliIdx >= 0 && isExistingOfferValid(enrichedOffers[aliIdx], aliIdx);

    const ebayIdx = enrichedOffers.findIndex((o, i) => i > 0 && String(o.platform || '').toLowerCase().includes('ebay'));
    const ebayValid = ebayIdx >= 0 && isExistingOfferValid(enrichedOffers[ebayIdx], ebayIdx);

    const amzIdx = enrichedOffers.findIndex((o, i) => i > 0 && String(o.platform || '').toLowerCase().includes('amazon'));
    const amzValid = amzIdx >= 0 && isExistingOfferValid(enrichedOffers[amzIdx], amzIdx);

    const [aliLive, ebayLive, amazonLive] = await Promise.all([
      (aliIdx >= 0 && !aliValid && searchPlan.queries.length)
        ? queryAliExpressLive(searchPlan, effectiveDisplayTitle, aliexpressTrackingId, debug).catch(e => { debug.aliError = e.message; return null; })
        : Promise.resolve(null),
      (ebayIdx >= 0 && !ebayValid && searchPlan.queries.length)
        ? queryEbayLive(searchPlan, effectiveDisplayTitle, ebayCampaignId, debug).catch(e => { debug.ebayError = e.message; return null; })
        : Promise.resolve(null),
      (amzIdx >= 0 && !amzValid && searchPlan.queries.length)
        ? queryAmazonLive(searchPlan, effectiveDisplayTitle, amazonPartnerTag, debug).catch(e => { debug.amzError = e.message; return null; })
        : Promise.resolve(null)
    ]);

    // 2. Contrôle visuel comparatif côté serveur (source image vs photos candidates) pour rejeter tout faux match visuel
    const visualPool = [];
    const registerVisualCandidate = (offIdx, item, source) => {
      if (!item || !item.imageUrl) return;
      visualPool.push({ ...item, _offIdx: offIdx, _source: source });
    };

    if (aliIdx >= 0 && !aliValid) {
      const liveCands = aliLive?.allCandidates || aliLive?.alternatives || [];
      if (liveCands.length) {
        liveCands.forEach(c => registerVisualCandidate(aliIdx, c, 'live'));
      } else if (enrichedOffers[aliIdx].imageUrl && parseFloat(String(enrichedOffers[aliIdx].price || '').replace(/[^0-9.]/g, '')) > 0) {
        registerVisualCandidate(aliIdx, { ...enrichedOffers[aliIdx], platform: 'AliExpress', priceNum: parseFloat(String(enrichedOffers[aliIdx].price || '').replace(/[^0-9.]/g, '')) || 0 }, 'stored');
      }
    }
    if (ebayIdx >= 0 && !ebayValid) {
      if (enrichedOffers[ebayIdx].imageUrl && parseFloat(String(enrichedOffers[ebayIdx].price || '').replace(/[^0-9.]/g, '')) > 0) {
        registerVisualCandidate(ebayIdx, { ...enrichedOffers[ebayIdx], platform: 'eBay', priceNum: parseFloat(String(enrichedOffers[ebayIdx].price || '').replace(/[^0-9.]/g, '')) || 0 }, 'stored');
      }
      (ebayLive?.alternatives || []).forEach(c => registerVisualCandidate(ebayIdx, c, 'live'));
    }
    if (amzIdx >= 0 && !amzValid) {
      if (enrichedOffers[amzIdx].imageUrl && parseFloat(String(enrichedOffers[amzIdx].price || '').replace(/[^0-9.]/g, '')) > 0) {
        registerVisualCandidate(amzIdx, { ...enrichedOffers[amzIdx], platform: 'Amazon', priceNum: parseFloat(String(enrichedOffers[amzIdx].price || '').replace(/[^0-9.]/g, '')) || 0 }, 'stored');
      }
      (amazonLive?.alternatives || []).forEach(c => registerVisualCandidate(amzIdx, c, 'live'));
    }

    if (visualPool.length) {
      const keptPoolIndices = await verifyImagesBatchWithVision(effectiveDisplayTitle, productImage, searchPlan.brand, visualPool);
      const keptByOfferIdx = new Map();
      keptPoolIndices.forEach(pIdx => {
        const it = visualPool[pIdx];
        if (!it) return;
        const arr = keptByOfferIdx.get(it._offIdx) || [];
        const { _offIdx, _source, ...cleanItem } = it;
        if (!cleanItem.priceNum) {
          cleanItem.priceNum = parseFloat(String(cleanItem.price || '').replace(/[^0-9.]/g, '')) || 0;
        }
        arr.push(cleanItem);
        keptByOfferIdx.set(_offIdx, arr);
      });

      const applyVisualResult = (idx) => {
        if (idx < 0) return;
        const list = keptByOfferIdx.get(idx) || [];
        if (list.length) {
          const { best, priceRange, alternatives } = buildRangeAndModels(list.map(x => ({ ...x, score: 1 })));
          enrichedOffers[idx].price = best.price || enrichedOffers[idx].price;
          if (priceRange) enrichedOffers[idx].priceRange = priceRange;
          else delete enrichedOffers[idx].priceRange;
          if (best.title) enrichedOffers[idx].title = best.title;
          if (best.imageUrl) enrichedOffers[idx].imageUrl = best.imageUrl;
          if (best.url) enrichedOffers[idx].url = best.url;
          enrichedOffers[idx].liveApi = true;
          enrichedOffers[idx].visuallyVerified = true;
          enrichedOffers[idx].sameBrand = isLikelySameBrand(productName, best.title);
          enrichedOffers[idx].usedVision = searchPlan.usedVision;
          enrichedOffers[idx].alternatives = alternatives;
          delete enrichedOffers[idx].noVisualMatch;
        } else {
          // Aucun produit visuellement équivalent trouvé -> ne JAMAIS afficher une fausse photo hors-sujet
          enrichedOffers[idx].price = '';
          enrichedOffers[idx].imageUrl = '';
          enrichedOffers[idx].title = '';
          enrichedOffers[idx].alternatives = [];
          delete enrichedOffers[idx].priceRange;
          enrichedOffers[idx].liveApi = false;
          enrichedOffers[idx].visuallyVerified = false;
          enrichedOffers[idx].noVisualMatch = true;
        }
      };

      if (aliIdx >= 0 && !aliValid) applyVisualResult(aliIdx);
      if (ebayIdx >= 0 && !ebayValid) applyVisualResult(ebayIdx);
      if (amzIdx >= 0 && !amzValid) applyVisualResult(amzIdx);
      debug.visualPoolTotal = visualPool.length;
      debug.visualPoolKept = keptPoolIndices.length;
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

    const summary = buildJeoahBuyerSummary(effectiveDisplayTitle, enrichedOffers);
    return res.status(200).json({
      ok: true,
      offers: enrichedOffers,
      detectedProductTitle: searchPlan.detectedProductTitle || '',
      detectedBrand: searchPlan.brand || '',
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
