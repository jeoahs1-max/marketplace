// api/social-publish.js - Orchestrateur de publication JEOAH (1 publication = 1 seul réseau choisi par JEOAH selon quota + notification utilisateur)
const admin = require('firebase-admin');

if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 && !admin.apps.length) {
  try {
    const serviceAccount = JSON.parse(
      Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, 'base64').toString('utf8')
    );
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  } catch (_) {}
}

// Routage strict par format (JEOAH ne poste JAMAIS une vidéo sur un réseau texte-seul, ni un texte-seul sur un réseau vidéo-seul)
const TEXT_ROTATION = ['Facebook', 'LinkedIn', 'X', 'Threads', 'Pinterest', 'Reddit', 'Telegram'];
const VIDEO_ROTATION = ['TikTok', 'Instagram', 'YouTube', 'Facebook', 'Telegram'];
const OFFICIAL_WHATSAPP_CHANNEL = 'https://whatsapp.com/channel/0029VbCM4oW4NVim1H7Qb21n';

// Cerveau de répartition intelligente de JEOAH (catégorie produit + heure + utilisateur = zéro encombrement des réseaux)
function pickSmartPlatform({ isVideo, caption, storeName, userEmail, quotaIndex }) {
  const txt = `${caption || ''} ${storeName || ''}`.toLowerCase();
  const hour = new Date().getUTCHours();

  // Score de base par réseau selon la catégorie produit & le moment de la journée
  let pool = isVideo ? [...VIDEO_ROTATION] : [...TEXT_ROTATION];
  if (!isVideo) {
    if (/mode|beaut|bijou|sac|chauss|robe|parfum|maison|déco|deco|cuisine|style/i.test(txt)) {
      pool = ['Pinterest', 'Facebook', 'Threads', 'X', 'Telegram', 'LinkedIn', 'Reddit'];
    } else if (/tech|téléphone|iphone|laptop|pc|logiciel|business|bureau|pro|service|formation/i.test(txt)) {
      pool = ['LinkedIn', 'X', 'Reddit', 'Facebook', 'Threads', 'Telegram', 'Pinterest'];
    } else if (hour >= 12 && hour <= 19) {
      pool = ['Facebook', 'X', 'Threads', 'Pinterest', 'LinkedIn', 'Telegram', 'Reddit'];
    }
  } else {
    if (/mode|beaut|cuisine|astuce|promo|flash|tendance|lifestyle/i.test(txt)) {
      pool = ['TikTok', 'Instagram', 'YouTube', 'Facebook', 'Telegram'];
    } else if (/tutoriel|tech|comparatif|présentation|avis|guide/i.test(txt)) {
      pool = ['YouTube', 'TikTok', 'Instagram', 'Facebook', 'Telegram'];
    }
  }

  // Hash déterministe par utilisateur + heure + quotaIndex pour répartir plusieurs vendeurs sur différents réseaux sans spammer
  const seedStr = `${userEmail || 'guest'}|${quotaIndex}|${hour}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = ((hash << 5) - hash + seedStr.charCodeAt(i)) | 0;
  }
  const idx = Math.abs(hash + quotaIndex) % pool.length;
  return pool[idx];
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const webhookUrl = process.env.SOCIAL_WEBHOOK_URL || process.env.MAKE_SOCIAL_WEBHOOK_URL || '';
  const body = req.body || {};
  const isVideo = body.type === 'video';
  const quotaIndex = Math.max(0, Number(body.quotaIndex || 0));
  const notificationChannel = String(body.notificationChannel || 'dashboard');
  const userEmail = String(body.userEmail || '').trim().toLowerCase().slice(0, 100);
  // JEOAH choisit STRICTEMENT 1 seul réseau cible par publication (ne jamais brûler plusieurs quotas ni encombrer un seul réseau !)
  const targetPlatform = String(
    body.targetPlatform ||
    pickSmartPlatform({
      isVideo,
      caption: body.caption,
      storeName: body.storeName,
      userEmail,
      quotaIndex
    })
  );

  const payload = {
    source: "JEOAH'S Market Place",
    type: isVideo ? 'video' : 'text',
    targetPlatform,
    caption: String(body.caption || '').trim().slice(0, 2200),
    imageUrl: String(body.imageUrl || '').trim(),
    videoUrl: String(body.videoUrl || '').trim(),
    productUrl: String(body.productUrl || 'https://www.jeoahs.com/showcase.html').trim(),
    storeName: String(body.storeName || "JEOAH'S Market Place").slice(0, 100),
    userEmail,
    notificationChannel,
    whatsappChannel: OFFICIAL_WHATSAPP_CHANNEL,
    role: String(body.role || 'affilie'),
    approvedAt: new Date().toISOString()
  };

  // Enregistrer la notification dans le tableau de bord cloud de l'utilisateur
  const logDashboardNotif = async (statusMsg) => {
    if (!admin.apps.length || !userEmail) return;
    try {
      const emailKey = userEmail.replace(/[^a-z0-9@._-]/g, '');
      const ref = admin.firestore().collection('user_sync_by_email').doc(emailKey);
      await ref.set({
        notifications: admin.firestore.FieldValue.arrayUnion({
          id: `pub-${Date.now()}`,
          title: `Publication JEOAH (${targetPlatform})`,
          message: statusMsg,
          channel: notificationChannel,
          createdAt: new Date().toISOString()
        })
      }, { merge: true });
    } catch (_) {}
  };

  if (!webhookUrl) {
    const msg = `Accord enregistré ! JEOAH a planifié cette publication uniquement sur ${targetPlatform} (1 quota utilisé). Ajoutez SOCIAL_WEBHOOK_URL dans Vercel pour l'envoi automatique.`;
    await logDashboardNotif(msg);
    return res.status(200).json({ ok: true, dispatched: false, needsWebhook: true, targetPlatform, message: msg });
  }

  try {
    const resp = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!resp.ok) {
      return res.status(200).json({
        ok: false,
        dispatched: false,
        targetPlatform,
        error: `Le webhook Make.com a répondu avec le statut ${resp.status}. Vérifiez que le scénario Make est bien activé (ON).`
      });
    }
    const okMsg = `✅ JEOAH a publié votre annonce sur ${targetPlatform} uniquement (1 quota utilisé) et a envoyé votre notification via : ${notificationChannel.toUpperCase()}.`;
    await logDashboardNotif(okMsg);
    return res.status(200).json({ ok: true, dispatched: true, targetPlatform, message: okMsg });
  } catch (err) {
    console.error('api/social-publish error:', err.message);
    return res.status(200).json({ ok: false, dispatched: false, error: err.message });
  }
};
