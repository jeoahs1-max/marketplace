const admin = require('firebase-admin');
const crypto = require('crypto');

if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 && !admin.apps.length) {
  try {
    const serviceAccount = JSON.parse(
      Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, 'base64').toString('utf8')
    );
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  } catch (error) {
    console.error('user-sync Firebase init error:', error.message);
  }
}

async function externalizeDataUri(db, val) {
  if (typeof val !== 'string' || !val.startsWith('data:image/')) return val;
  const match = val.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
  if (!match) return val;
  try {
    const mimeType = match[1];
    const b64 = match[2];
    const hash = crypto.createHash('sha1').update(b64).digest('hex').slice(0, 24);
    const ref = db.collection('user_media').doc(hash);
    const snap = await ref.get();
    if (!snap.exists) {
      await ref.set({ mimeType, b64, updatedAt: new Date().toISOString() });
    }
    return `/api/user-sync?media=${hash}`;
  } catch (_) {
    return val;
  }
}

async function externalizeProductMedia(db, prod) {
  if (!prod || typeof prod !== 'object') return prod;
  const copy = { ...prod };
  if (typeof copy.imageUrl === 'string' && copy.imageUrl.startsWith('data:image/')) {
    copy.imageUrl = await externalizeDataUri(db, copy.imageUrl);
  }
  if (typeof copy.image === 'string' && copy.image.startsWith('data:image/')) {
    copy.image = await externalizeDataUri(db, copy.image);
  }
  if (typeof copy.storeAvatar === 'string' && copy.storeAvatar.startsWith('data:image/')) {
    copy.storeAvatar = await externalizeDataUri(db, copy.storeAvatar);
  }
  if (Array.isArray(copy.images)) {
    copy.images = await Promise.all(copy.images.map(u => externalizeDataUri(db, u)));
  }
  if (Array.isArray(copy.offers)) {
    copy.offers = await Promise.all(copy.offers.map(async o => {
      if (!o || typeof o !== 'object') return o;
      if (typeof o.imageUrl === 'string' && o.imageUrl.startsWith('data:image/')) {
        return { ...o, imageUrl: await externalizeDataUri(db, o.imageUrl) };
      }
      return o;
    }));
  }
  return copy;
}

async function externalizeStorefrontMedia(db, sf) {
  if (!sf || typeof sf !== 'object') return sf;
  const copy = { ...sf };
  if (typeof copy.profilePictureUrl === 'string' && copy.profilePictureUrl.startsWith('data:image/')) {
    copy.profilePictureUrl = await externalizeDataUri(db, copy.profilePictureUrl);
  }
  if (typeof copy.heroImageUrl === 'string' && copy.heroImageUrl.startsWith('data:image/')) {
    copy.heroImageUrl = await externalizeDataUri(db, copy.heroImageUrl);
  }
  return copy;
}

function normalizeEmailKey(email) {
  return String(email || '').trim().toLowerCase().replace(/[^a-z0-9@._-]/g, '');
}

function normalizeProdName(p) {
  return String((typeof p === 'object' ? (p?.name || p?.title) : p) || '').trim().toLowerCase();
}

function isPlaceholderName(name) {
  const n = String(name || '').trim().toLowerCase();
  return !n || /^(produit(\.\.\.| recommand[eé]( sur .*)?)?)$/i.test(n);
}

function sanitizePublicStore(sf = {}, stats = {}, role = 'affilie', docId = '') {
  return {
    id: docId,
    role,
    name: sf.storeName || (role === 'vendeur' ? 'Boutique Vendeur' : 'Vitrine Affilié'),
    bio: sf.bio || '',
    aboutDetails: sf.aboutDetails || sf.bio || '',
    avatar: sf.profilePictureUrl || '/public/assets/logo.png',
    heroImage: sf.heroImageUrl || '',
    category: sf.category || (role === 'vendeur' ? 'Boutique Vendeur' : 'Sélection Affilié'),
    location: sf.location || 'Haïti / International',
    responseTime: sf.responseTime || 'Répond en général en quelques heures',
    hours: sf.hours || 'Lun - Sam : 8h00 - 20h00',
    visitsCount: Number(stats?.visits || 0),
    clicksCount: Number(stats?.clicks || 0),
    salesCount: Number(stats?.sales || 0)
  };
}

function mergeProductsByIdOrName(existing = [], incoming = [], deletedIds = [], deletedNames = []) {
  const deletedSet = new Set((Array.isArray(deletedIds) ? deletedIds : []).map(String));
  const deletedNameSet = new Set((Array.isArray(deletedNames) ? deletedNames : []).map(s => String(s || '').trim().toLowerCase()).filter(Boolean));
  const map = new Map();

  const addList = (list) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (!item || !item.id) continue;
      if (deletedSet.has(String(item.id))) continue;
      const key = normalizeProdName(item) || String(item.id);
      if (deletedNameSet.has(key) || isPlaceholderName(key)) continue;
      const prev = map.get(key);
      if (!prev || String(item.createdAt || '') >= String(prev.createdAt || '')) {
        map.set(key, prev ? {
          ...item,
          views: Math.max(Number(item.views || 0), Number(prev.views || 0)),
          clicks: Math.max(Number(item.clicks || 0), Number(prev.clicks || 0)),
          salesCount: Math.max(Number(item.salesCount || 0), Number(prev.salesCount || 0))
        } : item);
      }
    }
  };

  addList(existing);
  addList(incoming);
  return Array.from(map.values())
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 60);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!admin.apps.length) {
    return res.status(200).json({ ok: false, reason: 'FIREBASE_ADMIN_UNAVAILABLE' });
  }

  const db = admin.firestore();

  try {
    if (req.method === 'GET') {
      if (req.query?.media) {
        const mediaId = String(req.query.media || '').replace(/[^a-zA-Z0-9_-]/g, '');
        if (!mediaId) return res.status(404).end();
        const mSnap = await db.collection('user_media').doc(mediaId).get();
        if (!mSnap.exists) return res.status(404).end();
        const mData = mSnap.data() || {};
        const buf = Buffer.from(String(mData.b64 || ''), 'base64');
        res.setHeader('Content-Type', mData.mimeType || 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        return res.status(200).send(buf);
      }

      if (req.query?.storeKey) {
        const key = String(req.query.storeKey).trim();
        const reqRole = String(req.query.role || '').toLowerCase() === 'vendeur' ? 'vendeur' : 'affilie';
        const snap = await db.collection('user_sync_by_email').doc(key).get();
        if (!snap.exists) return res.status(200).json({ ok: false, reason: 'STORE_NOT_FOUND' });
        const d = snap.data() || {};
        if (String(d.email || snap.id).toLowerCase() === 'jeoahs1@gmail.com') {
          return res.status(200).json({ ok: false, reason: 'INTERNAL_STORE' });
        }
        const sfLegacy = d.storefront || {};
        const sf = reqRole === 'vendeur' ? (d.storefront_vendeur || sfLegacy) : (d.storefront_affilie || sfLegacy);
        const delIds = new Set((Array.isArray(d.deletedProductIds) ? d.deletedProductIds : []).map(String));
        const delNames = new Set((Array.isArray(d.deletedProductNames) ? d.deletedProductNames : []).map(normalizeProdName).filter(Boolean));
        const rawList = reqRole === 'vendeur'
          ? (Array.isArray(d.vendorProducts) ? d.vendorProducts : [])
          : (Array.isArray(d.affiliateProducts) ? d.affiliateProducts : []);
        const cleanProducts = rawList.filter(p => p && p.id && !delIds.has(String(p.id)) && !delNames.has(normalizeProdName(p)) && !isPlaceholderName(p.name || p.title));
        return res.status(200).json({
          ok: true,
          store: sanitizePublicStore(sf, d.storeStats || {}, reqRole, snap.id),
          products: cleanProducts
        });
      }

      if (req.query?.scope === 'central') {
        const allMap = new Map();
        const storesMap = new Map();
        const globalDeletedIds = new Set();
        const globalDeletedNames = new Set();
        try {
          const syncSnaps = await db.collection('user_sync_by_email').get();
          syncSnaps.forEach(docSnap => {
            const d = docSnap.data() || {};
            if (String(d.email || docSnap.id).toLowerCase() === 'jeoahs1@gmail.com') return;
            (Array.isArray(d.deletedProductIds) ? d.deletedProductIds : []).forEach(id => globalDeletedIds.add(String(id)));
            (Array.isArray(d.deletedProductNames) ? d.deletedProductNames : []).forEach(nm => {
              const clean = normalizeProdName(nm);
              if (clean) globalDeletedNames.add(clean);
            });
          });

          syncSnaps.forEach(docSnap => {
            const d = docSnap.data() || {};
            if (String(d.email || docSnap.id).toLowerCase() === 'jeoahs1@gmail.com') return;
            const sfLegacy = d.storefront || {};
            const sfVen = d.storefront_vendeur || sfLegacy;
            const sfAff = d.storefront_affilie || sfLegacy;
            const venStoreName = sfVen.storeName || sfLegacy.storeName || d.email?.split('@')[0] || 'Boutique Vendeur';
            const affStoreName = sfAff.storeName || sfLegacy.storeName || d.email?.split('@')[0] || 'Vitrine Affilié';
            const delIds = new Set((Array.isArray(d.deletedProductIds) ? d.deletedProductIds : []).map(String));
            const delNames = new Set((Array.isArray(d.deletedProductNames) ? d.deletedProductNames : []).map(normalizeProdName).filter(Boolean));
            const affList = (Array.isArray(d.affiliateProducts) ? d.affiliateProducts : []).filter(p => p && p.id && !delIds.has(String(p.id)) && !delNames.has(normalizeProdName(p)) && !isPlaceholderName(p.name || p.title));
            const venList = (Array.isArray(d.vendorProducts) ? d.vendorProducts : []).filter(p => p && p.id && !delIds.has(String(p.id)) && !delNames.has(normalizeProdName(p)) && !isPlaceholderName(p.name || p.title));
            const stats = d.storeStats || {};

            affList.forEach(p => {
              const key = normalizeProdName(p) || String(p.id);
              const enriched = {
                ...p,
                storeId: docSnap.id,
                storeRole: 'affilie',
                storeName: p.storeName || affStoreName,
                storeAvatar: sfAff.profilePictureUrl || '',
                views: Number(p.views || 0),
                clicks: Number(p.clicks || 0),
                salesCount: Number(p.salesCount || 0)
              };
              const prev = allMap.get(key);
              if (!prev || String(p.createdAt || '') >= String(prev.createdAt || '')) {
                allMap.set(key, enriched);
              }
            });
            venList.forEach(p => {
              const key = normalizeProdName(p) || String(p.id);
              const enriched = {
                ...p,
                storeId: docSnap.id,
                storeRole: 'vendeur',
                storeName: p.storeName || venStoreName,
                storeAvatar: sfVen.profilePictureUrl || '',
                views: Number(p.views || 0),
                clicks: Number(p.clicks || 0),
                salesCount: Number(p.salesCount || 0)
              };
              const prev = allMap.get(key);
              if (!prev || String(p.createdAt || '') >= String(prev.createdAt || '')) {
                allMap.set(key, enriched);
              }
            });

            if (sfVen.storeName || venList.length) {
              const venSales = venList.reduce((s, p) => s + Number(p.salesCount || 0), 0) || Number(stats.sales || 0);
              const venClicks = venList.reduce((s, p) => s + Number(p.clicks || 0), 0);
              storesMap.set(`${docSnap.id}::vendeur`, {
                id: docSnap.id,
                role: 'vendeur',
                name: venStoreName,
                category: sfVen.category || 'Boutique Vendeur',
                avatar: sfVen.profilePictureUrl || '',
                productsCount: venList.length,
                visitsCount: Number(stats.visits_vendeur || stats.visits || 0),
                clicksCount: venClicks + Number(stats.clicks || 0),
                salesCount: venSales
              });
            }
            if (sfAff.storeName || affList.length) {
              const affSales = affList.reduce((s, p) => s + Number(p.salesCount || 0), 0) || Number(stats.sales || 0);
              const affClicks = affList.reduce((s, p) => s + Number(p.clicks || 0), 0);
              storesMap.set(`${docSnap.id}::affilie`, {
                id: docSnap.id,
                role: 'affilie',
                name: affStoreName,
                category: sfAff.category || 'Sélection Affilié',
                avatar: sfAff.profilePictureUrl || '',
                productsCount: affList.length,
                visitsCount: Number(stats.visits_affilie || stats.visits || 0),
                clicksCount: affClicks + Number(stats.clicks || 0),
                salesCount: affSales
              });
            }
          });
        } catch (_) {}
        try {
          const pubSnaps = await db.collection('artifacts/jeoahs1-max-03326376-49b27/public/data/products').get();
          pubSnaps.forEach(docSnap => {
            const p = { id: docSnap.id, ...docSnap.data() };
            const ownerMail = String(p.ownerEmail || p.email || p.vendorEmail || '').trim().toLowerCase();
            if (p.isInternalTest === true || ownerMail === 'jeoahs1@gmail.com') return;
            const key = normalizeProdName(p) || String(p.id);
            if (globalDeletedIds.has(String(p.id)) || globalDeletedNames.has(key) || isPlaceholderName(p.name || p.title)) return;
            if (!allMap.has(key)) {
              allMap.set(key, { ...p, views: Number(p.views || 0), clicks: Number(p.clicks || 0), salesCount: Number(p.salesCount || 0) });
            }
          });
        } catch (_) {}
        const rankedProductsRaw = Array.from(allMap.values()).sort((a, b) => {
          const scoreB = (Number(b.salesCount || 0) * 10) + Number(b.clicks || 0) + Number(b.views || 0);
          const scoreA = (Number(a.salesCount || 0) * 10) + Number(a.clicks || 0) + Number(a.views || 0);
          if (scoreB !== scoreA) return scoreB - scoreA;
          return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
        });
        const rankedProducts = await Promise.all(rankedProductsRaw.map(p => externalizeProductMedia(db, p)));
        const rankedStoresRaw = Array.from(storesMap.values()).sort((a, b) => {
          const scoreB = (Number(b.salesCount || 0) * 10) + Number(b.visitsCount || 0) + Number(b.productsCount || 0);
          const scoreA = (Number(a.salesCount || 0) * 10) + Number(a.visitsCount || 0) + Number(a.productsCount || 0);
          return scoreB - scoreA;
        });
        const rankedStores = await Promise.all(rankedStoresRaw.map(async s => ({
          ...s,
          avatar: await externalizeDataUri(db, s.avatar)
        })));
        return res.status(200).json({
          ok: true,
          products: rankedProducts,
          stores: rankedStores,
          deletedIds: Array.from(globalDeletedIds),
          deletedNames: Array.from(globalDeletedNames)
        });
      }

      const emailKey = normalizeEmailKey(req.query?.email);
      if (!emailKey) return res.status(400).json({ ok: false, error: 'Email requis' });
      const snap = await db.collection('user_sync_by_email').doc(emailKey).get();
      if (!snap.exists) {
        return res.status(200).json({ ok: true, data: null });
      }
      const d = snap.data() || {};
      if (Array.isArray(d.affiliateProducts)) d.affiliateProducts = await Promise.all(d.affiliateProducts.map(p => externalizeProductMedia(db, p)));
      if (Array.isArray(d.vendorProducts)) d.vendorProducts = await Promise.all(d.vendorProducts.map(p => externalizeProductMedia(db, p)));
      if (d.storefront) d.storefront = await externalizeStorefrontMedia(db, d.storefront);
      if (d.storefront_vendeur) d.storefront_vendeur = await externalizeStorefrontMedia(db, d.storefront_vendeur);
      if (d.storefront_affilie) d.storefront_affilie = await externalizeStorefrontMedia(db, d.storefront_affilie);
      return res.status(200).json({ ok: true, data: d });
    }

    if (req.method === 'POST') {
      const body = req.body || {};
      if (body.action === 'track_event') {
        const { eventType = 'product_view', storeKey = '', email = '', role = '', productId = '', productName = '', quantity = 1 } = body;
        const docId = String(storeKey || '').trim() || normalizeEmailKey(email);
        const qty = Math.max(1, Math.min(99, Number(quantity || 1)));
        if (docId) {
          const ref = db.collection('user_sync_by_email').doc(docId);
          const snap = await ref.get();
          if (snap.exists) {
            const cur = snap.data() || {};
            const st = { ...(cur.storeStats || {}) };
            const rSuffix = String(role || '').toLowerCase() === 'vendeur' ? 'vendeur' : (String(role || '').toLowerCase() === 'affilie' ? 'affilie' : '');
            if (eventType === 'store_visit') {
              st.visits = Number(st.visits || 0) + 1;
              if (rSuffix) st[`visits_${rSuffix}`] = Number(st[`visits_${rSuffix}`] || 0) + 1;
            } else if (eventType === 'product_click') {
              st.clicks = Number(st.clicks || 0) + 1;
            } else if (eventType === 'product_sale') {
              st.sales = Number(st.sales || 0) + qty;
            }
            const targetName = normalizeProdName(productName);
            const bumpArr = (arr) => Array.isArray(arr) ? arr.map(p => {
              if (!p) return p;
              const match = (productId && String(p.id) === String(productId)) || (targetName && normalizeProdName(p) === targetName);
              if (!match) return p;
              return {
                ...p,
                views: Number(p.views || 0) + (eventType === 'product_view' ? 1 : 0),
                clicks: Number(p.clicks || 0) + (eventType === 'product_click' ? 1 : 0),
                salesCount: Number(p.salesCount || 0) + (eventType === 'product_sale' ? qty : 0)
              };
            }) : arr;
            await ref.set({
              storeStats: st,
              affiliateProducts: bumpArr(cur.affiliateProducts),
              vendorProducts: bumpArr(cur.vendorProducts),
              updatedAt: new Date().toISOString()
            }, { merge: true });
          }
        }
        if (productId && (eventType === 'product_view' || eventType === 'product_click' || eventType === 'product_sale')) {
          try {
            const pRef = db.collection('artifacts/jeoahs1-max-03326376-49b27/public/data/products').doc(String(productId));
            const pSnap = await pRef.get();
            if (pSnap.exists) {
              const incField = eventType === 'product_sale' ? 'salesCount' : (eventType === 'product_click' ? 'clicks' : 'views');
              await pRef.set({ [incField]: admin.firestore.FieldValue.increment(eventType === 'product_sale' ? qty : 1) }, { merge: true });
            }
          } catch (_) {}
        }
        return res.status(200).json({ ok: true });
      }

      const { email, storefront, storefrontRole, storefront_vendeur, storefront_affilie, affiliateLinks, affiliateProducts, vendorProducts, deletedProductId, deletedProductName, vendorOnboardingDone, plannedProductCount, notificationChannel } = body;
      const emailKey = normalizeEmailKey(email);
      if (!emailKey) return res.status(400).json({ ok: false, error: 'Email requis' });

      const docRef = db.collection('user_sync_by_email').doc(emailKey);
      const existingSnap = await docRef.get();
      const existing = existingSnap.exists ? (existingSnap.data() || {}) : {};

      const deletedIds = Array.isArray(existing.deletedProductIds) ? [...existing.deletedProductIds] : [];
      if (deletedProductId && !deletedIds.includes(String(deletedProductId))) {
        deletedIds.push(String(deletedProductId));
      }
      const deletedNames = Array.isArray(existing.deletedProductNames) ? [...existing.deletedProductNames] : [];
      const normDelName = normalizeProdName(deletedProductName);
      if (normDelName && !deletedNames.includes(normDelName)) {
        deletedNames.push(normDelName);
      }

      if (deletedProductId || normDelName) {
        try {
          const pubCol = db.collection('artifacts/jeoahs1-max-03326376-49b27/public/data/products');
          const affCol = db.collection('artifacts/jeoahs1-max-03326376-49b27/public/data/affiliate_products');
          if (deletedProductId) {
            await pubCol.doc(String(deletedProductId)).delete().catch(() => {});
            await affCol.doc(String(deletedProductId)).delete().catch(() => {});
          }
          if (normDelName) {
            const pubAll = await pubCol.get();
            const batch = db.batch();
            let hasOps = false;
            pubAll.forEach(s => {
              const nm = normalizeProdName(s.data() || {});
              if (nm === normDelName) {
                batch.delete(s.ref);
                hasOps = true;
              }
            });
            if (hasOps) await batch.commit().catch(() => {});
          }
        } catch (_) {}
      }

      const payload = {
        email: emailKey,
        deletedProductIds: deletedIds.slice(-150),
        deletedProductNames: deletedNames.slice(-150),
        updatedAt: new Date().toISOString()
      };
      if (typeof vendorOnboardingDone === 'boolean') payload.vendorOnboardingDone = vendorOnboardingDone;
      if (plannedProductCount) payload.plannedProductCount = String(plannedProductCount).slice(0, 40);
      if (notificationChannel) payload.notificationChannel = String(notificationChannel).slice(0, 30);

      const isDefaultLogo = (v) => {
        const s = String(v || '').trim().toLowerCase();
        return !s || s === '/public/assets/logo.png' || s.endsWith('/assets/logo.png');
      };
      const mergeStorefront = (prevObj, nextObj) => {
        const merged = { ...(prevObj || {}), ...(nextObj || {}), updatedAt: new Date().toISOString() };
        if (prevObj?.profilePictureUrl && !isDefaultLogo(prevObj.profilePictureUrl) && isDefaultLogo(nextObj?.profilePictureUrl)) {
          merged.profilePictureUrl = prevObj.profilePictureUrl;
        }
        if (prevObj?.heroImageUrl && !isDefaultLogo(prevObj.heroImageUrl) && isDefaultLogo(nextObj?.heroImageUrl)) {
          merged.heroImageUrl = prevObj.heroImageUrl;
        }
        return merged;
      };

      const roleNorm = String(storefrontRole || '').toLowerCase();
      if (storefront_vendeur && typeof storefront_vendeur === 'object') {
        payload.storefront_vendeur = await externalizeStorefrontMedia(db, mergeStorefront(existing.storefront_vendeur, storefront_vendeur));
      }
      if (storefront_affilie && typeof storefront_affilie === 'object') {
        payload.storefront_affilie = await externalizeStorefrontMedia(db, mergeStorefront(existing.storefront_affilie, storefront_affilie));
      }
      if (storefront && typeof storefront === 'object') {
        if (roleNorm === 'vendeur') {
          payload.storefront_vendeur = await externalizeStorefrontMedia(db, mergeStorefront(existing.storefront_vendeur, storefront));
        } else if (roleNorm === 'affilie') {
          payload.storefront_affilie = await externalizeStorefrontMedia(db, mergeStorefront(existing.storefront_affilie, storefront));
        } else {
          payload.storefront = await externalizeStorefrontMedia(db, mergeStorefront(existing.storefront, storefront));
        }
      }

      if (Array.isArray(affiliateLinks) && affiliateLinks.length) {
        payload.affiliateLinks = affiliateLinks;
      }

      if (Array.isArray(affiliateProducts) || deletedProductId || normDelName) {
        const mergedAffRaw = mergeProductsByIdOrName(
          existing.affiliateProducts || [],
          affiliateProducts || [],
          deletedIds,
          deletedNames
        );
        payload.affiliateProducts = await Promise.all(mergedAffRaw.map(p => externalizeProductMedia(db, p)));
      }

      if (Array.isArray(vendorProducts) || deletedProductId || normDelName) {
        const mergedVenRaw = mergeProductsByIdOrName(
          existing.vendorProducts || [],
          vendorProducts || [],
          deletedIds,
          deletedNames
        );
        payload.vendorProducts = await Promise.all(mergedVenRaw.map(p => externalizeProductMedia(db, p)));
      }

      await docRef.set(payload, { merge: true });
      const updatedSnap = await docRef.get();
      return res.status(200).json({ ok: true, data: updatedSnap.data() });
    }

    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  } catch (error) {
    console.error('user-sync error:', error.message);
    return res.status(200).json({ ok: false, error: error.message });
  }
};
