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

async function fetchAliExpressProductDetail(productId) {
  const appKey = process.env.ALIEXPRESS_APP_KEY;
  const appSecret = process.env.ALIEXPRESS_APP_SECRET;
  if (!appKey || !appSecret || !productId) return null;
  try {
    const params = {
      app_key: appKey,
      method: 'aliexpress.affiliate.productdetail.get',
      sign_method: 'sha256',
      timestamp: String(Date.now()),
      product_ids: String(productId),
      target_currency: 'USD',
      target_language: 'FR',
      fields: 'product_main_image_url,product_title,target_sale_price,sale_price,target_original_price,first_level_category_name'
    };
    params.sign = signAliExpress(params, appSecret);
    const qs = new URLSearchParams(params).toString();
    const resp = await fetch(`https://api-sg.aliexpress.com/sync?${qs}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      timeout: 8000
    });
    const data = await resp.json().catch(() => null);
    const products =
      data?.aliexpress_affiliate_productdetail_get_response?.resp_result?.result?.products?.product || [];
    if (!Array.isArray(products) || !products.length) return null;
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
  // Prix Amazon avec centimes
  const priceWhole = html.match(/<span[^>]+class=["'][^"']*a-price-whole[^"']*["'][^>]*>([\d\s,.]+)<\/span>/i);
  const priceFraction = html.match(/<span[^>]+class=["'][^"']*a-price-fraction[^"']*["'][^>]*>([\d]+)<\/span>/i);
  if (priceWhole?.[1]) {
    const frac = priceFraction?.[1] ? `.${priceFraction[1]}` : '';
    return `$${priceWhole[1].trim()}${frac}`;
  }

  const offscreenPrice = html.match(/<span[^>]+class=["'][^"']*a-offscreen[^"']*["'][^>]*>([^<]+)<\/span>/i) ||
                         html.match(/id=["']priceblock_[^"']+["'][^>]*>([^<]+)<\/span>/i) ||
                         html.match(/class=["']a-color-price["'][^>]*>([^<]+)<\/span>/i);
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
                html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  let title = decodeEntities(match?.[1]?.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() || '');
  title = title.replace(/: Amazon\.[a-z.]+.*$/i, '').replace(/ - Amazon\.[a-z.]+.*$/i, '').trim();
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
      const asinImgCandidates = [
        `https://images-na.ssl-images-amazon.com/images/P/${asin}.01.LZZZZZZZ.jpg`,
        `https://ws-na.amazon-adsystem.com/widgets/q?_encoding=UTF8&ASIN=${asin}&Format=_SL500_&ID=AsinImage&MarketPlace=US&ServiceVersion=20070822`
      ];
      for (const cand of asinImgCandidates) {
        try {
          const headRes = await fetch(cand, { method: 'HEAD', timeout: 4000 });
          const len = Number(headRes.headers.get('content-length') || 0);
          if (headRes.ok && len > 2500) {
            finalImg = cand;
            break;
          }
        } catch (_) {}
      }
    }

    let title = decodeEntities((html ? getTitle(html) : '') || jsonLd.name || (html ? getMeta(html, ['og:title', 'twitter:title']) : ''));
    if (!title || /^(amazon\.com|robot check|sorry!|page not found|503|access denied)$/i.test(title.trim())) {
      title = urlSlugTitle || '';
    }
    const desc = decodeEntities(jsonLd.description || (html ? getMeta(html, ['og:description', 'description', 'twitter:description']) : ''));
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
