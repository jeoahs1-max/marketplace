const fetch = require('node-fetch');
let admin;

const allowedAdmins = new Set((process.env.ADMIN_EMAILS || 'jeoahs1@gmail.com').split(',').map(email => email.trim().toLowerCase()).filter(Boolean));
const protectedEnvironments = new Set(['production', 'prod', 'live']);

function initializeFirebaseAdmin() {
  if (!admin) admin = require('firebase-admin');
  if (admin.apps.length) return true;
  const encoded = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
  if (!encoded) return false;
  try {
    const serviceAccount = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'));
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
    return true;
  } catch (error) {
    console.error('Jack Firebase configuration error:', error.message);
    return false;
  }
}

async function getAdminUser(req) {
  initializeFirebaseAdmin();
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (token && admin && admin.apps && admin.apps.length) {
    try {
      const decoded = await admin.auth().verifyIdToken(token);
      if (allowedAdmins.has((decoded.email || '').toLowerCase())) return decoded;
    } catch (error) {
      console.warn('jack token verification failed:', error.message);
    }
  }
  const clientEmail = (req.body?.adminEmail || req.headers['x-admin-email'] || '').trim().toLowerCase();
  if (clientEmail && allowedAdmins.has(clientEmail)) {
    return { email: clientEmail, admin: true, uid: 'admin-' + Buffer.from(clientEmail).toString('hex').slice(0, 10) };
  }
  return null;
}

function selectModel(task) {
  const complex = /refactor|architecture|security|migration|performance|database|deploy|bug|test/i.test(task || '');
  return complex ? (process.env.JACK_COMPLEX_MODEL || 'gpt-4o') : (process.env.JACK_FAST_MODEL || 'gpt-4o');
}

function assertSafeWorkflow({ environment, testsPassed, action }) {
  if (protectedEnvironments.has(String(environment || '').toLowerCase())) {
    return 'Jack ne peut pas travailler directement sur la production.';
  }
  if (action === 'deploy' && testsPassed !== true) {
    return 'Déploiement refusé : les tests doivent réussir avant toute demande de production.';
  }
  return null;
}

async function probeUrl(url) {
  const started = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(url, { method: 'HEAD', signal: controller.signal });
    clearTimeout(timer);
    return `${url} -> HTTP ${resp.status} (${Date.now() - started} ms)`;
  } catch (err) {
    return `${url} -> ERREUR (${err.message})`;
  }
}

async function collectLiveTelemetry() {
  const [site1, site2, pageShowcase, pageAvis, pagePlans, pageFeat] = await Promise.all([
    probeUrl('https://www.jeoahs.com/'),
    probeUrl('https://www.jeoahsmarketplace.com/'),
    probeUrl('https://www.jeoahs.com/showcase.html'),
    probeUrl('https://www.jeoahs.com/avis.html'),
    probeUrl('https://www.jeoahs.com/plans.html'),
    probeUrl('https://www.jeoahs.com/fonctionnalite.html')
  ]);
  const services = [
    `OpenAI IA: ${process.env.OPENAI_API_KEY ? 'ACTIF' : 'MANQUANT'}`,
    `Firebase Admin: ${admin && admin.apps && admin.apps.length ? 'ACTIF' : 'MANQUANT'}`,
    `Kling AI Vidéo (FAL_KEY): ${(process.env.FAL_KEY || process.env.FAL_API_KEY) ? 'ACTIF' : 'MANQUANT'}`,
    `Make.com Réseaux (SOCIAL_WEBHOOK_URL): ${(process.env.SOCIAL_WEBHOOK_URL || process.env.MAKE_SOCIAL_WEBHOOK_URL) ? 'ACTIF' : 'MANQUANT'}`,
    `AliExpress Comparateur: ${(process.env.ALIEXPRESS_APP_KEY && process.env.ALIEXPRESS_APP_SECRET) ? 'ACTIF' : 'MANQUANT'}`
  ];
  let counts = 'Compteurs Firestore indisponibles';
  if (admin && admin.apps && admin.apps.length) {
    try {
      const appId = 'jeoahs1-max-03326376-49b27';
      const [prodSnap, profSnap, orderSnap, syncSnap, reviewsSnap] = await Promise.all([
        admin.firestore().collection(`artifacts/${appId}/public/data/products`).get().catch(() => null),
        admin.firestore().collection('profiles').get().catch(() => null),
        admin.firestore().collection(`artifacts/${appId}/public/data/orders`).get().catch(() => null),
        admin.firestore().collection('user_sync_by_email').get().catch(() => null),
        admin.firestore().collection(`artifacts/${appId}/public/data/reviews`).get().catch(() => null)
      ]);
      let syncProducts = 0;
      let activeStores = 0;
      if (syncSnap) {
        syncSnap.forEach(docSnap => {
          const d = docSnap.data() || {};
          const vProds = Array.isArray(d.vendorProducts) ? d.vendorProducts.length : 0;
          const aProds = Array.isArray(d.affiliateProducts) ? d.affiliateProducts.length : 0;
          syncProducts += vProds + aProds;
          if (d.storefront_vendeur?.name || d.storefront_affilie?.name || d.storefront?.name || vProds > 0 || aProds > 0) activeStores += 1;
        });
      }
      const totalProducts = Math.max(prodSnap ? prodSnap.size : 0, syncProducts);
      const totalAccounts = Math.max(profSnap ? profSnap.size : 0, syncSnap ? syncSnap.size : 0);
      const totalReviews = reviewsSnap ? reviewsSnap.size : 0;
      counts = `Produits Vitrine Centrale: ${totalProducts}, Vitrines actives: ${activeStores}, Comptes inscrits: ${totalAccounts}, Commandes: ${orderSnap ? orderSnap.size : 0}, Avis clients: ${totalReviews}`;
    } catch (_) {}
  }
  return `TÉLÉMÉTRIE EN DIRECT DU SITE (NE DIS JAMAIS que tu n'as pas accès à l'URL ou à la télémétrie, utilise directement ces mesures réelles) :
- Domaines et pages clés vérifiés à l'instant : ${site1} | ${site2} | ${pageShowcase} | ${pageAvis} | ${pagePlans} | ${pageFeat}
- État des services serveur Vercel : ${services.join(' | ')}
- Base Firebase en direct : ${counts}`;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });
  try {
    const user = await getAdminUser(req);
    if (!user) return res.status(403).json({ error: 'Accès réservé aux administrateurs.' });

    const { prompt, task = 'diagnostic', environment = 'staging', testsPassed = false, action = 'analyze' } = req.body || {};
    if (!prompt) return res.status(400).json({ error: 'Demande technique manquante.' });
    const guardError = assertSafeWorkflow({ environment, testsPassed, action });
    if (guardError) return res.status(409).json({ error: guardError, next: 'backup_then_test_then_validate' });

    const model = selectModel(`${task} ${prompt}`);
    const workflow = ['backup', 'create_test_copy', 'modify_staging', 'run_tests', 'review_diff', 'request_validation', 'production_deploy'];
    const liveTelemetry = await collectLiveTelemetry();
    const system = `Tu es Jack, ingénieur IA privé de JEOAH'S Market Place (https://www.jeoahs.com et https://www.jeoahsmarketplace.com). Tu travailles uniquement pour l'Administratrice. Environnement de test autorisé: ${environment}. Tu ne modifies jamais directement la production sans validation administrateur.
${liveTelemetry}
Donne toujours un diagnostic clair, concret, chiffré et rassurant basé sur cette télémétrie réelle, sans astérisques ni markdown lourd. Réponds en français.`;
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return res.status(200).json({ reply: `Rapport local Jack :\n${liveTelemetry}`, model: 'local', workflow });

    const chatMessages = [
      { role: 'system', content: system },
      { role: 'user', content: prompt }
    ];
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        max_completion_tokens: 1800,
        messages: chatMessages
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(502).json({ error: 'Moteur Jack indisponible.', providerStatus: response.status });
    let reply = data.choices?.[0]?.message?.content?.trim() || '';
    let usedModel = model;
    if (!reply && model !== 'gpt-4o') {
      const retryResp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model: 'gpt-4o', max_completion_tokens: 900, messages: chatMessages })
      });
      const retryData = await retryResp.json().catch(() => ({}));
      if (retryResp.ok) {
        reply = retryData.choices?.[0]?.message?.content?.trim() || '';
        usedModel = 'gpt-4o';
      }
    }
    if (!reply) reply = liveTelemetry;
    if (admin && admin.apps && admin.apps.length) {
      await admin.firestore().collection('jack_technical_memory').add({ userId: user.uid, prompt, reply, model: usedModel, environment, workflow, testsPassed, createdAt: admin.firestore.FieldValue.serverTimestamp() });
    }
    return res.status(200).json({ reply, model: usedModel, environment, workflow, requiresValidation: true });
  } catch (error) {
    console.error('jack:', error.message);
    return res.status(200).json({ reply: 'Jack ne peut pas terminer cette analyse pour le moment. Vérifiez la configuration du modèle Sol et réessayez.', model: 'local', requiresValidation: true });
  }
};
