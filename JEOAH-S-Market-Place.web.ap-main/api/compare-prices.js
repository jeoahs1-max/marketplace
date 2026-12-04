// api/compare-prices.js - Comparateur de prix en direct (API Officielle AliExpress Affiliates + Résumé d'achat JEOAH)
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

async function queryAliExpressLive(keywords, trackingId = 'default') {
  const appKey = String(process.env.ALIEXPRESS_APP_KEY || '').trim();
  const appSecret = String(process.env.ALIEXPRESS_APP_SECRET || '').trim();
  if (!appKey || !appSecret) return null;

  const cleanKeywords = String(keywords || '')
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 1)
    .slice(0, 6)
    .join(' ');
  if (!cleanKeywords) return null;

  const params = {
    app_key: appKey,
    format: 'json',
    keywords: cleanKeywords,
    method: 'aliexpress.affiliate.product.query',
    page_no: '1',
    page_size: '5',
    sign_method: 'sha256',
    sort: 'LAST_VOLUME_DESC',
    target_currency: 'USD',
    target_language: 'FR',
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
  const products =
    data?.aliexpress_affiliate_product_query_response?.resp_result?.result?.products?.product || [];
  if (!Array.isArray(products) || !products.length) return null;

  const best = products[0];
  const rawPrice = best.target_sale_price || best.sale_price || best.target_original_price || '';
  const priceNum = parseFloat(String(rawPrice).replace(/[^0-9.]/g, '')) || 0;
  return {
    platform: 'AliExpress',
    title: best.product_title || cleanKeywords,
    price: priceNum > 0 ? `$${priceNum.toFixed(2)}` : '',
    priceNum,
    imageUrl: best.product_main_image_url || '',
    url: best.promotion_link || best.product_detail_url || ''
  };
}

let ebayTokenCache = { token: '', expiresAt: 0 };

async function getEbayAppToken() {
  const clientId = process.env.EBAY_CLIENT_ID;
  const clientSecret = process.env.EBAY_CLIENT_SECRET;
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
  if (!resp.ok || !data?.access_token) return '';
  ebayTokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + Number(data.expires_in || 7200) * 1000
  };
  return data.access_token;
}

async function queryEbayLive(keywords, ebayCampaignId = '') {
  const token = await getEbayAppToken();
  if (!token) return null;
  const cleanKeywords = String(keywords || '')
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 1)
    .slice(0, 6)
    .join(' ');
  if (!cleanKeywords) return null;

  const qs = new URLSearchParams({ q: cleanKeywords, limit: '3' }).toString();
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
  const items = data?.itemSummaries || [];
  if (!Array.isArray(items) || !items.length) return null;
  const best = items[0];
  const priceNum = parseFloat(String(best?.price?.value || '').replace(/[^0-9.]/g, '')) || 0;
  return {
    platform: 'eBay',
    title: best.title || cleanKeywords,
    price: priceNum > 0 ? `$${priceNum.toFixed(2)}` : '',
    priceNum,
    imageUrl: best?.image?.imageUrl || best?.thumbnailImages?.[0]?.imageUrl || '',
    url: best.itemAffiliateWebUrl || best.itemWebUrl || ''
  };
}

let amazonTokenCache = { token: '', expiresAt: 0 };

async function getAmazonCreatorsToken() {
  const clientId = String(process.env.AMAZON_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.AMAZON_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) return '';
  if (amazonTokenCache.token && Date.now() < amazonTokenCache.expiresAt - 60000) {
    return amazonTokenCache.token;
  }
  const scopes = ['creators:api', 'creatorsapi::default'];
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
    } catch (_) {}
  }
  return '';
}

async function queryAmazonLive(keywords, partnerTag = '') {
  const token = await getAmazonCreatorsToken();
  const tag = String(partnerTag || process.env.AMAZON_PARTNER_TAG || '').trim();
  if (!token || !tag) return null;

  const cleanKeywords = String(keywords || '')
    .replace(/[^\w\s-]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 1)
    .slice(0, 6)
    .join(' ');
  if (!cleanKeywords) return null;

  const body = JSON.stringify({
    partnerTag: tag,
    keywords: cleanKeywords,
    itemCount: 3,
    resources: [
      'itemInfo.title',
      'images.primary.large',
      'offersV2.listings.price',
      'offers.listings.price'
    ]
  });

  const endpoints = [
    'https://creatorsapi.amazon/catalog/v1/searchItems',
    'https://creatorsapi.amazon/searchItems'
  ];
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
      const items = data?.searchResult?.items || data?.SearchResult?.Items || [];
      if (!resp.ok || !Array.isArray(items) || !items.length) continue;
      const best = items[0];
      const title = best?.itemInfo?.title?.displayValue || best?.ItemInfo?.Title?.DisplayValue || cleanKeywords;
      const imageUrl = best?.images?.primary?.large?.url || best?.Images?.Primary?.Large?.URL || '';
      const rawPrice =
        best?.offersV2?.listings?.[0]?.price?.money?.amount ??
        best?.offers?.listings?.[0]?.price?.amount ??
        best?.Offers?.Listings?.[0]?.Price?.Amount ??
        '';
      const priceNum = parseFloat(String(rawPrice).replace(/[^0-9.]/g, '')) || 0;
      const detailUrl = best?.detailPageURL || best?.DetailPageURL || '';
      return {
        platform: 'Amazon',
        title,
        price: priceNum > 0 ? `$${priceNum.toFixed(2)}` : '',
        priceNum,
        imageUrl,
        url: detailUrl
      };
    } catch (_) {}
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
    const { productName = '', offers = [], aliexpressTrackingId = 'default', ebayCampaignId = '', amazonPartnerTag = '' } = req.body || {};
    const enrichedOffers = Array.isArray(offers) ? offers.map(o => ({ ...o })) : [];

    // 1. Interroger l'API officielle AliExpress Affiliates en direct si une offre AliExpress n'a pas encore de prix chiffré
    const aliIdx = enrichedOffers.findIndex(o => String(o.platform || '').toLowerCase().includes('aliexpress'));
    const aliHasNumPrice = aliIdx >= 0 && (parseFloat(String(enrichedOffers[aliIdx].price || '').replace(/[^0-9.]/g, '')) || 0) > 0;

    let aliLive = null;
    if (aliIdx >= 0 && !aliHasNumPrice && productName) {
      try {
        aliLive = await queryAliExpressLive(productName, aliexpressTrackingId);
        if (aliLive && aliLive.price) {
          enrichedOffers[aliIdx].price = aliLive.price;
          if (aliLive.title) enrichedOffers[aliIdx].title = aliLive.title;
          if (aliLive.imageUrl) enrichedOffers[aliIdx].imageUrl = aliLive.imageUrl;
          if (aliLive.url) enrichedOffers[aliIdx].url = aliLive.url;
          enrichedOffers[aliIdx].liveApi = true;
          enrichedOffers[aliIdx].sameBrand = isLikelySameBrand(productName, aliLive.title);
        }
      } catch (e) {
        console.warn('AliExpress live query error:', e.message);
      }
    }

    // 2. Interroger l'API officielle eBay Browse en direct si une offre eBay n'a pas encore de prix chiffré
    const ebayIdx = enrichedOffers.findIndex(o => String(o.platform || '').toLowerCase().includes('ebay'));
    const ebayHasNumPrice = ebayIdx >= 0 && (parseFloat(String(enrichedOffers[ebayIdx].price || '').replace(/[^0-9.]/g, '')) || 0) > 0;

    let ebayLive = null;
    if (ebayIdx >= 0 && !ebayHasNumPrice && productName) {
      try {
        ebayLive = await queryEbayLive(productName, ebayCampaignId);
        if (ebayLive && ebayLive.price) {
          enrichedOffers[ebayIdx].price = ebayLive.price;
          if (ebayLive.title) enrichedOffers[ebayIdx].title = ebayLive.title;
          if (ebayLive.imageUrl) enrichedOffers[ebayIdx].imageUrl = ebayLive.imageUrl;
          if (ebayLive.url) enrichedOffers[ebayIdx].url = ebayLive.url;
          enrichedOffers[ebayIdx].liveApi = true;
          enrichedOffers[ebayIdx].sameBrand = isLikelySameBrand(productName, ebayLive.title);
        }
      } catch (e) {
        console.warn('eBay live query error:', e.message);
      }
    }

    // 3. Interroger l'API officielle Amazon Creators en direct si une offre Amazon n'a pas encore de prix chiffré
    const amzIdx = enrichedOffers.findIndex(o => String(o.platform || '').toLowerCase().includes('amazon'));
    const amzHasNumPrice = amzIdx >= 0 && (parseFloat(String(enrichedOffers[amzIdx].price || '').replace(/[^0-9.]/g, '')) || 0) > 0;

    let amazonLive = null;
    if (amzIdx >= 0 && !amzHasNumPrice && productName) {
      try {
        amazonLive = await queryAmazonLive(productName, amazonPartnerTag);
        if (amazonLive && (amazonLive.price || amazonLive.imageUrl)) {
          if (amazonLive.price) enrichedOffers[amzIdx].price = amazonLive.price;
          if (amazonLive.title) enrichedOffers[amzIdx].title = amazonLive.title;
          if (amazonLive.imageUrl) enrichedOffers[amzIdx].imageUrl = amazonLive.imageUrl;
          if (amazonLive.url) enrichedOffers[amzIdx].url = amazonLive.url;
          enrichedOffers[amzIdx].liveApi = true;
          enrichedOffers[amzIdx].sameBrand = isLikelySameBrand(productName, amazonLive.title);
        }
      } catch (e) {
        console.warn('Amazon live query error:', e.message);
      }
    }

    const summary = buildJeoahBuyerSummary(productName, enrichedOffers);
    return res.status(200).json({
      ok: true,
      offers: enrichedOffers,
      aliLiveMatched: Boolean(aliLive?.price),
      ebayLiveMatched: Boolean(ebayLive?.price),
      amazonLiveMatched: Boolean(amazonLive?.price || amazonLive?.imageUrl),
      summary
    });
  } catch (err) {
    console.error('compare-prices error:', err.message);
    return res.status(200).json({ ok: false, error: err.message });
  }
};
