// api/social-publish.js - Passerelle officielle de publication automatique JEOAH vers Make.com / Ayrshare (Facebook, Instagram, TikTok, LinkedIn, YouTube)
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const webhookUrl = process.env.SOCIAL_WEBHOOK_URL || process.env.MAKE_SOCIAL_WEBHOOK_URL || '';
  const body = req.body || {};
  const payload = {
    source: "JEOAH'S Market Place",
    type: body.type === 'video' ? 'video' : 'text',
    caption: String(body.caption || '').trim().slice(0, 2200),
    imageUrl: String(body.imageUrl || '').trim(),
    videoUrl: String(body.videoUrl || '').trim(),
    productUrl: String(body.productUrl || 'https://www.jeoahs.com/showcase.html').trim(),
    platforms: Array.isArray(body.platforms) && body.platforms.length ? body.platforms : ['Facebook', 'Instagram', 'WhatsApp'],
    storeName: String(body.storeName || "JEOAH'S Market Place").slice(0, 100),
    userEmail: String(body.userEmail || '').toLowerCase().slice(0, 100),
    role: String(body.role || 'affilie'),
    approvedAt: new Date().toISOString()
  };

  if (!webhookUrl) {
    return res.status(200).json({
      ok: true,
      dispatched: false,
      needsWebhook: true,
      message: 'Accord enregistré sur JEOAH\'S ! Pour activer la publication 100 % automatique vers Facebook/Instagram/TikTok, ajoutez votre lien Make.com dans Vercel sous le nom SOCIAL_WEBHOOK_URL.'
    });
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
        error: `Le webhook Make.com a répondu avec le statut ${resp.status}. Vérifiez que le scénario Make est bien activé (ON).`
      });
    }
    return res.status(200).json({
      ok: true,
      dispatched: true,
      message: `✅ Pub envoyée automatiquement à Make.com pour diffusion sur : ${payload.platforms.join(', ')} !`
    });
  } catch (err) {
    console.error('api/social-publish error:', err.message);
    return res.status(200).json({ ok: false, dispatched: false, error: err.message });
  }
};
