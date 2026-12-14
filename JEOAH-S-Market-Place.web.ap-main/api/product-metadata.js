const fetch = require('node-fetch');
const crypto = require('crypto');

const blockedHosts = new Set(['localhost', '127.0.0.1', '::1']);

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

const ALI_MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1';

let amazonCreatorsTokenCache = { token: '', expiresAt: 0 };

function extractAmazonAsin(rawUrl) {
  const s = String(rawUrl || '');
  const m =
    s.match(/\/(?:dp|gp\/product|gp\/aw\/d|product|o\/ASIN)\/([A-Z0-9]{10})(?:[/?#&]|$)/i) ||
    s.match(/[?&](?:asin|ASIN)=([A-Z0-9]{10})(?:[&#]|$)/i);
  return m ? m[1].toUpperCase() : '';
}

function getAmazonMarketplaceHost(rawUrl) {
  try {
    const h = new URL(rawUrl).hostname.toLowerCase();
    if (h.includes('amazon.ca')) return 'www.amazon.ca';
    if (h.includes('amazon.fr')) return 'www.amazon.fr';
    if (h.includes('amazon.co.uk')) return 'www.amazon.co.uk';
    if (h.includes('amazon.de')) return 'www.amazon.de';
    if (h.includes('amazon.es')) return 'www.amazon.es';
    if (h.includes('amazon.it')) return 'www.amazon.it';
    if (h.includes('amazon.com.mx')) return 'www.amazon.com.mx';
    if (h.includes('amazon.com.br')) return 'www.amazon.com.br';
  } catch (_) {}
  return 'www.amazon.com';
}

async function getAmazonCreatorsToken(debug = {}) {
  const clientId = String(process.env.AMAZON_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.AMAZON_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) return '';
  if (amazonCreatorsTokenCache.token && Date.now() < amazonCreatorsTokenCache.expiresAt - 60000) {
    return amazonCreatorsTokenCache.token;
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
        }).toString(),
        timeout: 6000
      });
      const data = await resp.json().catch(() => null);
      if (resp.ok && data?.access_token) {
        amazonCreatorsTokenCache = {
          token: data.access_token,
          expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000
        };
        return data.access_token;
      }
      debug.amzTokenErr = data?.error_description || data?.error || `HTTP ${resp.status}`;
    } catch (e) {
      debug.amzTokenErr = e.message;
    }
  }
  return '';
}

function parseAmazonCreatorItem(item) {
  if (!item) return null;
  const name = item?.itemInfo?.title?.displayValue || item?.ItemInfo?.Title?.DisplayValue || '';
  const image =
    item?.images?.primary?.large?.url ||
    item?.images?.primary?.medium?.url ||
    item?.Images?.Primary?.Large?.URL ||
    item?.Images?.Primary?.Medium?.URL ||
    '';
  const rawPrice =
    item?.offersV2?.listings?.[0]?.price?.money?.amount ??
    item?.offers?.listings?.[0]?.price?.amount ??
    item?.Offers?.Listings?.[0]?.Price?.Amount ??
    '';
  const displayPrice =
    item?.offersV2?.listings?.[0]?.price?.money?.displayAmount ||
    item?.offers?.listings?.[0]?.price?.displayAmount ||
    '';
  const priceNum = parseFloat(String(rawPrice).replace(/[^0-9.]/g, '')) || 0;
  const price = priceNum > 0 ? `$${priceNum.toFixed(2)}` : (displayPrice || '');
  if (!name && !image && !price) return null;
  return { name, image: isValidProductImage(image) ? image : '', price };
}

async function fetchAmazonCreatorsByAsin(asin, marketplaceHost = 'www.amazon.com', debug = {}) {
  const tag = String(process.env.AMAZON_PARTNER_TAG || '').trim();
  if (!asin || !tag) return null;
  const token = await getAmazonCreatorsToken(debug);
  if (!token) return null;

  const resources = [
    'itemInfo.title',
    'images.primary.large',
    'images.primary.medium',
    'offersV2.listings.price',
    'offers.listings.price'
  ];
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json; charset=UTF-8',
    'x-marketplace': marketplaceHost
  };

  // 1. getItems par ASIN exact
  for (const ep of ['https://creatorsapi.amazon/catalog/v1/getItems', 'https://creatorsapi.amazon/getItems']) {
    try {
      const resp = await fetch(ep, {
        method: 'POST',
        headers,
        body: JSON.stringify({ partnerTag: tag, itemIds: [asin], itemIdType: 'ASIN', resources }),
        timeout: 6500
      });
      const data = await resp.json().catch(() => null);
      const items = data?.itemsResult?.items || data?.ItemsResult?.Items || [];
      if (resp.ok && Array.isArray(items) && items.length) {
        const parsed = parseAmazonCreatorItem(items[0]);
        if (parsed && (parsed.image || parsed.name)) return parsed;
      }
      if (!resp.ok) debug.apiError = data?.message || data?.errors?.[0]?.message || `Amazon API HTTP ${resp.status}`;
    } catch (e) {
      debug.apiError = e.message;
    }
  }

  // 2. Fallback searchItems par ASIN
  try {
    const resp = await fetch('https://creatorsapi.amazon/catalog/v1/searchItems', {
      method: 'POST',
      headers,
      body: JSON.stringify({ partnerTag: tag, keywords: asin, itemCount: 1, resources }),
      timeout: 6500
    });
    const data = await resp.json().catch(() => null);
    const items = data?.searchResult?.items || data?.SearchResult?.Items || [];
    if (resp.ok && Array.isArray(items) && items.length) {
      const parsed = parseAmazonCreatorItem(items[0]);
      if (parsed && (parsed.image || parsed.name)) return parsed;
    }
  } catch (_) {}

  return null;
}

async function resolveAmazonShortUrl(inputUrl) {
  let current = inputUrl;
  let asin = extractAmazonAsin(current);
  if (asin) return { asin, finalUrl: current };
  for (let hop = 0; hop < 5; hop++) {
    try {
      const resp = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        timeout: 5000,
        headers: { 'User-Agent': ALI_MOBILE_UA, 'Accept-Language': 'en-US,en;q=0.9,fr;q=0.8' }
      });
      const loc = resp.headers.get('location');
      if (!loc) break;
      current = new URL(loc, current).href;
      asin = extractAmazonAsin(current);
      if (asin) return { asin, finalUrl: current };
    } catch (_) {
      break;
    }
  }
  return { asin: extractAmazonAsin(current), finalUrl: current };
}

async function probeAmazonAsinImage(asin) {
  if (!asin) return '';
  const candidates = [
    `https://images-na.ssl-images-amazon.com/images/P/${asin}.01._SL1500_.jpg`,
    `https://m.media-amazon.com/images/P/${asin}.01._SL1500_.jpg`,
    `https://ws-na.amazon-adsystem.com/widgets/q?_encoding=UTF8&ASIN=${asin}&Format=_SL1500_&ID=AsinImage&MarketPlace=US&ServiceVersion=20070822`,
    `https://images-na.ssl-images-amazon.com/images/P/${asin}.01.LZZZZZZZ.jpg`,
    `https://m.media-amazon.com/images/P/${asin}.01._SCLZZZZZZZ_.jpg`,
    `https://ws-na.amazon-adsystem.com/widgets/q?_encoding=UTF8&ASIN=${asin}&Format=_SL500_&ID=AsinImage&MarketPlace=US&ServiceVersion=20070822`
  ];
  let bestFallback = '';
  let bestLen = 0;
  for (const cand of candidates) {
    try {
      const imgRes = await fetch(cand, {
        method: 'GET',
        timeout: 4500,
        redirect: 'follow',
        headers: { 'User-Agent': ALI_MOBILE_UA, Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8' }
      });
      if (!imgRes.ok) continue;
      const ctype = String(imgRes.headers.get('content-type') || '').toLowerCase();
      if (!ctype.startsWith('image/')) continue;
      const buf = await imgRes.buffer();
      if (buf && buf.length > 14000) {
        return cand;
      }
      if (buf && buf.length > 2200 && buf.length > bestLen) {
        bestLen = buf.length;
        bestFallback = cand;
      }
    } catch (_) {}
  }
  return bestFallback;
}

function upgradeAmazonImageToHD(src) {
  let s = String(src || '').trim();
  if (!s) return '';
  if (/(?:media-amazon|ssl-images-amazon)\.com\/images\/[IP]\//i.test(s)) {
    // Transformer les vignettes floues (._SX160_, ._AC_US200_, ._SS100_, ._CR0,0,200,200_) en image HD 1500px
    s = s.replace(/\._[^/.]+_\.(jpg|jpeg|png|webp)$/i, '._AC_SL1500_.$1');
  }
  if (s.includes('amazon-adsystem.com/widgets/q')) {
    s = s.replace(/Format=_SL\d+_/i, 'Format=_SL1500_');
  }
  return s;
}

function normalizeAliImage(src) {
  let s = String(src || '').trim().replace(/\\u002F/gi, '/').replace(/\\\//g, '/');
  if (s.startsWith('//')) s = 'https:' + s;
  s = s.replace(/_\d+x\d+[^/.]*\.(jpg|jpeg|png|webp)$/i, '.$1');
  return s;
}

function extractAliExpressId(raw) {
  let d = String(raw || '');
  for (let i = 0; i < 3; i++) {
    try {
      const n = decodeURIComponent(d);
      if (n === d) break;
      d = n;
    } catch (_) { break; }
  }
  const m =
    d.match(/\/(?:item|i)\/(?:[^/?#]*\/)?(\d{8,20})(?:\.html)?/i) ||
    d.match(/(\d{12,20})\.html/i) ||
    d.match(/[?&](?:productId|productIds|itemId|product_id|objectId)=(\d{8,20})/i);
  return m ? m[1] : '';
}

// Résout l'identifiant produit AliExpress (liens longs, liens courts s.click / a.aliexpress / star.aliexpress, liens de partage)
async function resolveAliExpressId(inputUrl) {
  let id = extractAliExpressId(inputUrl);
  if (id) return { id, finalUrl: inputUrl };
  let current = inputUrl;
  for (let hop = 0; hop < 6; hop++) {
    const resp = await fetch(current, {
      method: 'GET',
      redirect: 'manual',
      timeout: 6000,
      headers: { 'User-Agent': ALI_MOBILE_UA, 'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8' }
    });
    const loc = resp.headers.get('location');
    if (!loc) {
      const body = await resp.text().catch(() => '');
      const bm =
        body.match(/\/item\/(\d{8,20})\.html/i) ||
        body.match(/"productId"\s*:\s*"?(\d{8,20})/i) ||
        body.match(/(?:itemId|item_id)["':= ]+(\d{8,20})/i);
      return { id: bm ? bm[1] : '', finalUrl: current };
    }
    current = new URL(loc, current).href;
    id = extractAliExpressId(current);
    if (id) return { id, finalUrl: current };
  }
  return { id: '', finalUrl: current };
}

// Plan B : lire la page produit AliExpress (version mobile) pour récupérer la photo si l'API officielle ne répond pas
async function scrapeAliExpressItemPage(id, debug = {}) {
  try {
    const resp = await fetch(`https://www.aliexpress.com/item/${id}.html`, {
      headers: {
        'User-Agent': ALI_MOBILE_UA,
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.8',
        Accept: 'text/html,application/xhtml+xml,*/*'
      },
      timeout: 7000,
      redirect: 'follow'
    });
    const html = await resp.text();
    debug.pageStatus = resp.status;
    let image = getMeta(html, ['og:image', 'twitter:image']);
    if (!image) {
      const m =
        html.match(/"imagePathList"\s*:\s*\[\s*"([^"]+)"/i) ||
        html.match(/"imageUrl"\s*:\s*"(https?:[^"]+?\.(?:jpg|jpeg|png|webp)[^"]*)"/i);
      if (m?.[1]) image = m[1];
    }
    image = normalizeAliImage(image);
    if (image && !isValidProductImage(image)) image = '';
    const name = decodeEntities(getMeta(html, ['og:title', 'twitter:title']) || '');
    if (!image && !name) return null;
    return { image, name, price: '' };
  } catch (e) {
    debug.pageError = e.message;
    return null;
  }
}

async function fetchAliExpressProductDetail(productId, debug = {}) {
  const appKey = String(process.env.ALIEXPRESS_APP_KEY || '').trim();
  const appSecret = String(process.env.ALIEXPRESS_APP_SECRET || '').trim();
  if (!appKey || !appSecret || !productId) return null;
  try {
    const params = {
      app_key: appKey,
      format: 'json',
      method: 'aliexpress.affiliate.productdetail.get',
      product_ids: String(productId),
      sign_method: 'sha256',
      target_currency: 'USD',
      target_language: 'FR',
      timestamp: String(Date.now()),
      tracking_id: 'default',
      v: '2.0'
    };
    params.sign = signAliExpress(params, appSecret);
    const resp = await fetch('https://api-sg.aliexpress.com/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
        Accept: 'application/json'
      },
      body: new URLSearchParams(params).toString(),
      timeout: 8000
    });
    const data = await resp.json().catch(() => null);
    const products =
      data?.aliexpress_affiliate_productdetail_get_response?.resp_result?.result?.products?.product || [];
    if (!Array.isArray(products) || !products.length) {
      debug.apiError =
        data?.error_response?.msg ||
        data?.error_response?.code ||
        data?.aliexpress_affiliate_productdetail_get_response?.resp_result?.resp_msg ||
        'aucun produit renvoyé par l’API affiliée pour cet identifiant';
      return null;
    }
    const item = products[0];
    const rawPrice = item.target_sale_price || item.sale_price || item.target_original_price || '';
    const priceNum = parseFloat(String(rawPrice).replace(/[^0-9.]/g, '')) || 0;
    return {
      name: item.product_title || '',
      image: item.product_main_image_url || '',
      price: priceNum > 0 ? `$${priceNum.toFixed(2)}` : ''
    };
  } catch (_) {
    return null;
  }
}

function isValidProductImage(val) {
  if (!val || typeof val !== 'string' || !val.startsWith('http')) return false;
  const lower = val.toLowerCase();
  // Rejeter absolument les logos et bannières statiques
  if (lower.includes('amazon_logo') || lower.includes('logo._cb') || lower.includes('social_share') ||
      lower.includes('nav2') || lower.includes('transparent-pixel') || lower.includes('/g/01/') ||
      lower.includes('/g/02/') || lower.includes('placeholder') || lower.endsWith('.svg') ||
      lower.includes('favicon') || lower.includes('prime-logo') || lower.includes('sprite')) {
    return false;
  }
  return true;
}

function getMeta(html, names) {
  for (const name of names) {
    const pattern = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']*)["'][^>]*>`, 'i');
    const reversePattern = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${name}["'][^>]*>`, 'i');
    const match = html.match(pattern) || html.match(reversePattern);
    if (match?.[1]) {
      const val = decodeEntities(match[1].trim());
      if (name.includes('image')) {
        if (isValidProductImage(val)) return val;
      } else if (val) {
        return val;
      }
    }
  }
  return '';
}

function getAmazonProductImage(html) {
  // 1. Image haute résolution dans les scripts Amazon (hiRes, large, main)
  const hiResMatch = html.match(/"hiRes"\s*:\s*"(https:\/\/[^"]*?images\/I\/[^"]+?\.(?:jpg|jpeg|png|webp))"/i);
  if (hiResMatch?.[1]) return hiResMatch[1].replace(/\\/g, '');

  const largeMatch = html.match(/"large"\s*:\s*"(https:\/\/[^"]*?images\/I\/[^"]+?\.(?:jpg|jpeg|png|webp))"/i);
  if (largeMatch?.[1]) return largeMatch[1].replace(/\\/g, '');

  const dynamicMatch = html.match(/data-a-dynamic-image=["']\{&quot;(https:\/\/[^"&]+?images\/I\/[^"&]+?\.(?:jpg|jpeg|png|webp))&quot;/i) ||
                       html.match(/data-a-dynamic-image=["']\{"([^"]+?images\/I\/[^"]+?\.(?:jpg|jpeg|png|webp))"/i);
  if (dynamicMatch?.[1]) return dynamicMatch[1].replace(/\\/g, '');

  const landingMatch = html.match(/id=["']landingImage["'][^>]+src=["'](https:\/\/[^"']+?images\/I\/[^"']+?\.(?:jpg|jpeg|png|webp))["']/i) ||
                       html.match(/id=["']imgBlkFront["'][^>]+src=["'](https:\/\/[^"']+?images\/I\/[^"']+?\.(?:jpg|jpeg|png|webp))["']/i) ||
                       html.match(/data-old-hires=["'](https:\/\/[^"']+?images\/I\/[^"']+?\.(?:jpg|jpeg|png|webp))["']/i);
  if (landingMatch?.[1]) return landingMatch[1].replace(/\\/g, '');

  // 2. N'importe quelle image sous le CDN images/I/
  const anyProductImg = html.match(/"(https:\/\/[a-zA-Z0-9.\-_]*?(?:media-amazon|ssl-images-amazon)\.com\/images\/I\/[a-zA-Z0-9%\-_+.]+\.(?:jpg|jpeg|png|webp))"/i) ||
                        html.match(/src=["'](https:\/\/[a-zA-Z0-9.\-_]*?(?:media-amazon|ssl-images-amazon)\.com\/images\/I\/[a-zA-Z0-9%\-_+.]+\.(?:jpg|jpeg|png|webp))["']/i);
  if (anyProductImg?.[1]) return anyProductImg[1].replace(/\\/g, '');

  return '';
}

function getAmazonPrice(html) {
  // 1. Blocs JSON / hidden input officiels Amazon (fiables même avec balises imbriquées)
  const jsonPrice =
    html.match(/id=["']twister-plus-price-data-price["'][^>]+value=["'](\d+(?:\.\d{1,2})?)["']/i) ||
    html.match(/"priceAmount"\s*:\s*(\d+(?:\.\d{1,2})?)/i) ||
    html.match(/"buyingPrice"\s*:\s*(\d+(?:\.\d{1,2})?)/i) ||
    html.match(/"displayPrice"\s*:\s*"([€$£]\s*\d[\d,.]*)"/i);
  if (jsonPrice?.[1]) {
    const raw = jsonPrice[1].trim();
    const num = parseFloat(raw.replace(/[^0-9.]/g, '')) || 0;
    if (num > 0) return raw.startsWith('$') || raw.startsWith('€') || raw.startsWith('£') ? raw : `$${num.toFixed(2)}`;
  }

  // 2. a-offscreen dans corePriceDisplay / priceToPay / apexPriceToPay
  const coreBlock = html.match(/(?:corePriceDisplay|priceToPay|apexPriceToPay)[\s\S]{0,600}?<span[^>]+class=["'][^"']*a-offscreen[^"']*["'][^>]*>([^<]+)<\/span>/i);
  if (coreBlock?.[1] && /\d/.test(coreBlock[1])) {
    return coreBlock[1].trim();
  }

  // 3. Prix Amazon avec centimes (gère <span class="a-price-decimal">.</span> imbriqué)
  const priceWhole = html.match(/<span[^>]+class=["'][^"']*a-price-whole[^"']*["'][^>]*>([\d\s,]+)(?:<span[^>]*>[.,]<\/span>)?<\/span>/i);
  const priceFraction = html.match(/<span[^>]+class=["'][^"']*a-price-fraction[^"']*["'][^>]*>([\d]+)<\/span>/i);
  if (priceWhole?.[1]) {
    const whole = priceWhole[1].replace(/[^0-9]/g, '');
    const frac = priceFraction?.[1] ? `.${priceFraction[1].replace(/[^0-9]/g, '').slice(0, 2)}` : '.00';
    if (whole) return `$${whole}${frac}`;
  }

  const offscreenPrice = html.match(/<span[^>]+class=["'][^"']*a-offscreen[^"']*["'][^>]*>\s*([€$£]\s*[\d,.]+)\s*<\/span>/i) ||
                         html.match(/id=["']priceblock_[^"']+["'][^>]*>([^<]+)<\/span>/i) ||
                         html.match(/class=["']a-color-price["'][^>]*>\s*([€$£]\s*[\d,.]+)\s*<\/span>/i);
  if (offscreenPrice?.[1]) {
    return offscreenPrice[1].trim();
  }
  return '';
}

function decodeEntities(str) {
  return String(str || '')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x27;/gi, "'");
}

function getTitle(html) {
  const match = html.match(/<span[^>]+id=["']productTitle["'][^>]*>([\s\S]*?)<\/span>/i) ||
                html.match(/<h1[^>]+id=["']title["'][^>]*>([\s\S]*?)<\/h1>/i) ||
                html.match(/<meta[^>]+name=["']title["'][^>]+content=["']([^"']*)["'][^>]*>/i) ||
                html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  let title = decodeEntities(match?.[1]?.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() || '');
  title = title
    .replace(/^Amazon\.[a-z.]+\s*:\s*/i, '')
    .replace(/\s*[:\-]\s*Amazon\.[a-z.]+.*$/i, '')
    .trim();
  return title;
}

function getJsonLdProduct(html) {
  const blocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const block of blocks) {
    try {
      const parsed = JSON.parse(block[1].trim());
      const items = Array.isArray(parsed) ? parsed : [parsed, ...(parsed?.['@graph'] || [])];
      const product = items.find(item => item?.['@type'] === 'Product' || item?.['@type']?.includes?.('Product'));
      if (product) {
        const offer = Array.isArray(product.offers) ? product.offers[0] : product.offers;
        const img = Array.isArray(product.image) ? product.image[0] : product.image;
        return {
          name: product.name || '',
          description: product.description || '',
          image: isValidProductImage(img) ? img : '',
          price: offer?.price ? `${offer.price} ${offer.priceCurrency || '$'}`.trim() : ''
        };
      }
    } catch (_) {}
  }
  return {};
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });

  try {
    const { url } = req.body || {};
    if (!url) return res.status(400).json({ error: 'URL manquante' });

    const target = new URL(url);
    if (!['http:', 'https:'].includes(target.protocol) || blockedHosts.has(target.hostname)) {
      return res.status(400).json({ error: 'URL non autorisee' });
    }

    // AliExpress : chemin dédié (API officielle Affiliates + plan B page mobile) avant tout téléchargement générique de page
    if (target.hostname.toLowerCase().includes('aliexpress')) {
      const debug = {};
      let resolved = { id: '', finalUrl: target.href };
      try {
        resolved = await resolveAliExpressId(target.href);
      } catch (e) {
        debug.resolveError = e.message;
      }
      debug.productId = resolved.id || null;
      if (resolved.id) {
        const aliData = await fetchAliExpressProductDetail(resolved.id, debug);
        let image = normalizeAliImage(aliData?.image || '');
        let name = aliData?.name || '';
        let price = aliData?.price || '';
        let source = 'aliexpress-official-api';
        if (!image) {
          const scraped = await scrapeAliExpressItemPage(resolved.id, debug);
          if (scraped) {
            image = image || scraped.image || '';
            name = name || scraped.name || '';
            price = price || scraped.price || '';
            source = 'aliexpress-page';
          }
        }
        if (image || name) {
          return res.status(200).json({ name, description: name, image, price, source, debug });
        }
      }
      return res.status(200).json({
        name: '',
        description: '',
        image: '',
        price: '',
        source: 'aliexpress-unresolved',
        debug
      });
    }

    // Amazon : chemin dédié (résolution lien court amzn.to/a.co + API officielle Creators + scraping desktop/mobile + fallback image ASIN vérifié par GET)
    const hostLow = target.hostname.toLowerCase();
    if (hostLow.includes('amazon.') || hostLow === 'a.co' || hostLow.endsWith('.a.co') || hostLow.includes('amzn.')) {
      const debug = {};
      const resolved = await resolveAmazonShortUrl(target.href);
      const finalAmzUrl = resolved.finalUrl || target.href;
      const asin = resolved.asin || extractAmazonAsin(finalAmzUrl);
      const marketplaceHost = getAmazonMarketplaceHost(finalAmzUrl);
      debug.productId = asin || null;

      const slugMatch = finalAmzUrl.match(/amazon\.[^/]+\/([^/]+)\/(?:dp|gp\/product|gp\/aw\/d)\//i);
      const urlSlugTitle = slugMatch?.[1] && !/^(dp|gp|product|s|b|exec|o)$/i.test(slugMatch[1])
        ? decodeURIComponent(slugMatch[1]).replace(/[-_+]+/g, ' ').trim()
        : '';

      let name = '';
      let image = '';
      let price = '';
      let description = '';
      let source = 'amazon';

      // 1. API officielle Amazon Creators (si configurée sur Vercel)
      if (asin) {
        const apiItem = await fetchAmazonCreatorsByAsin(asin, marketplaceHost, debug);
        if (apiItem) {
          name = apiItem.name || '';
          image = apiItem.image || '';
          price = apiItem.price || '';
          description = name;
          source = 'amazon-creators-api';
        }
      }

      // 2. Compléter depuis la page HTML (desktop puis mobile) si image, titre ou prix manque
      if (!image || !name || !price) {
        const pageUrls = asin
          ? [`https://${marketplaceHost}/dp/${asin}`, finalAmzUrl]
          : [finalAmzUrl];
        const uaList = [
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          ALI_MOBILE_UA
        ];
        for (let i = 0; i < uaList.length && (!image || !name); i++) {
          try {
            const pRes = await fetch(pageUrls[0], {
              headers: {
                'User-Agent': uaList[i],
                Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
                'Accept-Language': 'en-US,en;q=0.9,fr-FR;q=0.8,fr;q=0.7',
                'Cache-Control': 'no-cache'
              },
              timeout: 7500,
              redirect: 'follow'
            });
            debug.pageStatus = pRes.status;
            if (!pRes.ok) continue;
            const pHtml = await pRes.text();
            if (!pHtml || pHtml.length < 3000 || /validateCaptcha|opfcaptcha/i.test(pHtml)) {
              debug.pageError = 'Page protégée anti-bot';
              continue;
            }
            const jld = getJsonLdProduct(pHtml);
            const aImg = getAmazonProductImage(pHtml);
            const mImg = getMeta(pHtml, ['og:image', 'twitter:image']);
            if (!image) {
              if (aImg && isValidProductImage(aImg)) image = aImg;
              else if (jld.image && isValidProductImage(jld.image)) image = jld.image;
              else if (mImg && isValidProductImage(mImg)) image = mImg;
            }
            if (!price) {
              price = getAmazonPrice(pHtml) || jld.price || getMeta(pHtml, ['product:price:amount', 'og:price:amount']) || '';
            }
            if (!name) {
              const rawT = decodeEntities(getTitle(pHtml) || jld.name || getMeta(pHtml, ['og:title', 'twitter:title']) || '');
              if (rawT && !/^(amazon\.[a-z.]+|robot check|sorry!|page not found|503|access denied|tut-tut)/i.test(rawT.trim())) {
                name = rawT;
              }
            }
            if (!description) {
              description = decodeEntities(jld.description || getMeta(pHtml, ['og:description', 'description', 'twitter:description']) || '');
            }
            if (image && source === 'amazon') source = 'amazon-page';
          } catch (e) {
            debug.pageError = e.message;
          }
        }
      }

      // 3. Fallback CDN image par ASIN (vérifié par GET réel > 14 Ko pour HD, sinon > 2.2 Ko)
      if (!image && asin) {
        image = await probeAmazonAsinImage(asin);
        if (image && source === 'amazon') source = 'amazon-asin-cdn';
      }
      if (image) {
        image = upgradeAmazonImageToHD(image);
      }

      if (!name && description) {
        const mBuy = description.match(/^Buy\s+(.+?)(?:\s+on\s+Amazon\.[a-z.]+\b|\s*\||\s*✓|$)/i);
        const candTitle = (mBuy?.[1] || description.split('|')[0]).trim();
        if (candTitle && candTitle.length >= 4 && !/^(amazon\.|free shipping)/i.test(candTitle)) {
          name = candTitle.slice(0, 140);
        }
      }
      if (!name && urlSlugTitle) name = urlSlugTitle;
      if (!description && name) description = name;

      return res.status(200).json({
        name,
        description,
        image,
        price,
        asin: asin || undefined,
        source,
        debug: image ? undefined : debug
      });
    }

    const response = await fetch(target.href, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
        'Cache-Control': 'no-cache'
      },
      timeout: 10000,
      redirect: 'follow'
    });

    const finalUrlRaw = response.url || target.href;
    const finalUrl = finalUrlRaw.toLowerCase();
    const isAmazon = finalUrl.includes('amazon.') || target.hostname.includes('amazon') || target.hostname.includes('a.co') || target.hostname.includes('amzn');
    const isAliExpress = finalUrl.includes('aliexpress.') || target.hostname.includes('aliexpress');

    const html = response.ok ? await response.text() : '';

    // API Officielle AliExpress Affiliates : contourne 100 % le blocage anti-bot pour récupérer la vraie photo HD + titre + prix
    if (isAliExpress) {
      const aliIdMatch =
        finalUrlRaw.match(/\/item\/(\d{8,20})\.html/i) ||
        finalUrlRaw.match(/[?&](?:productId|itemId|product_id)=(\d{8,20})/i) ||
        target.href.match(/\/item\/(\d{8,20})\.html/i) ||
        (html ? html.match(/"productId"\s*:\s*"?(\d{8,20})"?/i) : null);
      if (aliIdMatch?.[1]) {
        const aliData = await fetchAliExpressProductDetail(aliIdMatch[1]);
        if (aliData && (aliData.image || aliData.name)) {
          return res.status(200).json({
            name: aliData.name,
            description: aliData.name,
            image: aliData.image,
            price: aliData.price,
            source: 'aliexpress-official-api'
          });
        }
      }
    }

    const asinMatch = finalUrlRaw.match(/\/(?:dp|gp\/product|product)\/([A-Z0-9]{10})/i);
    const asin = asinMatch ? asinMatch[1].toUpperCase() : '';
    const slugMatch = finalUrlRaw.match(/amazon\.[^/]+\/([^/]+)\/(?:dp|gp\/product)\//i);
    const urlSlugTitle = slugMatch?.[1] && !/^(dp|gp|product|s|b)$/i.test(slugMatch[1])
      ? decodeURIComponent(slugMatch[1]).replace(/[-_+]+/g, ' ').trim()
      : '';

    const jsonLd = html ? getJsonLdProduct(html) : {};
    const amazonImg = (html && isAmazon) ? getAmazonProductImage(html) : '';
    const amazonPrice = (html && isAmazon) ? getAmazonPrice(html) : '';
    const metaImg = html ? getMeta(html, ['og:image', 'twitter:image']) : '';

    let finalImg = '';
    if (amazonImg && isValidProductImage(amazonImg)) {
      finalImg = amazonImg;
    } else if (jsonLd.image && isValidProductImage(jsonLd.image)) {
      finalImg = jsonLd.image;
    } else if (metaImg && isValidProductImage(metaImg)) {
      finalImg = metaImg;
    }

    // Fallback image officiel Amazon par ASIN si la page HTML était protégée anti-bot
    if (!finalImg && isAmazon && asin) {
      finalImg = await probeAmazonAsinImage(asin);
    }
    if (finalImg) {
      finalImg = upgradeAmazonImageToHD(finalImg);
    }

    let title = decodeEntities((html ? getTitle(html) : '') || jsonLd.name || (html ? getMeta(html, ['og:title', 'twitter:title']) : ''));
    if (!title || /^(amazon\.[a-z.]+|robot check|sorry!|page not found|503|access denied)$/i.test(title.trim())) {
      title = urlSlugTitle || '';
    }
    const desc = decodeEntities(jsonLd.description || (html ? getMeta(html, ['og:description', 'description', 'twitter:description']) : ''));
    if (!title && desc) {
      const mBuy = desc.match(/^Buy\s+(.+?)(?:\s+on\s+Amazon\.[a-z.]+\b|\s*\||\s*✓|$)/i);
      const candTitle = (mBuy?.[1] || desc.split('|')[0]).trim();
      if (candTitle && candTitle.length >= 4 && !/^(amazon\.|free shipping)/i.test(candTitle)) {
        title = candTitle.slice(0, 140);
      }
    }
    const price = amazonPrice || jsonLd.price || (html ? getMeta(html, ['product:price:amount', 'og:price:amount']) : '');

    return res.status(200).json({
      name: title,
      description: desc,
      image: finalImg,
      price: price,
      asin: asin || undefined,
      source: target.hostname
    });
  } catch (error) {
    console.error('product-metadata error:', error.message);
    return res.status(200).json({ name: '', description: '', image: '', price: '', error: error.message });
  }
};
