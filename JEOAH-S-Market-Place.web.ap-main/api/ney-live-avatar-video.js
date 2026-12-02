// api/ney-live-avatar-video.js - Animation vidéo réaliste de l'Avatar Officiel de Ney (Studio Live 16:9) via fal.ai (Kling AI)
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const falKey = process.env.FAL_KEY || process.env.FAL_API_KEY;

  if (!falKey) {
    return res.status(200).json({
      ok: false,
      needsKey: true,
      error: "Clé FAL_KEY manquante dans Vercel pour animer l'avatar vidéo de Ney."
    });
  }

  try {
    if (req.method === 'GET') {
      const requestId = String(req.query?.requestId || '').trim();
      if (!requestId) return res.status(400).json({ ok: false, error: 'requestId manquant' });

      const statusResp = await fetch(`https://queue.fal.run/fal-ai/kling-video/v1.6/standard/image-to-video/requests/${encodeURIComponent(requestId)}/status`, {
        headers: { Authorization: `Key ${falKey}` }
      });
      const statusData = await statusResp.json().catch(() => ({}));

      if (statusData.status === 'COMPLETED') {
        const resultResp = await fetch(`https://queue.fal.run/fal-ai/kling-video/v1.6/standard/image-to-video/requests/${encodeURIComponent(requestId)}`, {
          headers: { Authorization: `Key ${falKey}` }
        });
        const resultData = await resultResp.json().catch(() => ({}));
        const videoUrl = resultData?.video?.url || resultData?.data?.video?.url || '';
        return res.status(200).json({ ok: true, status: 'COMPLETED', videoUrl });
      }

      return res.status(200).json({
        ok: true,
        status: statusData.status || 'IN_PROGRESS',
        queuePosition: statusData.queue_position ?? null
      });
    }

    if (req.method === 'POST') {
      const { imageUrl } = req.body || {};
      const avatarImageUrl = String(imageUrl || 'https://www.jeoahs.com/public/assets/ney-avatar-live.jpg').trim();

      const prompt = 'Photorealistic live television broadcast host speaking warmly, expressively and naturally directly to the camera. She talks with natural lip movement, warm confident smiles, natural eye blinking, gentle poised head nods and subtle welcoming hand gestures while presenting in a luxury purple and gold TV studio. Calm, altruistic, trustworthy executive demeanor. Static tripod broadcast camera, 4K ultra realistic, faithfully preserving her exact face, skin tone, navy blazer and micro-braids.';

      const submitResp = await fetch('https://queue.fal.run/fal-ai/kling-video/v1.6/standard/image-to-video', {
        method: 'POST',
        headers: {
          Authorization: `Key ${falKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          prompt,
          image_url: avatarImageUrl,
          duration: '10',
          aspect_ratio: '16:9'
        })
      });

      const submitData = await submitResp.json().catch(() => ({}));
      if (!submitResp.ok || !submitData.request_id) {
        return res.status(200).json({
          ok: false,
          error: submitData?.detail || submitData?.error || "Impossible de lancer l'animation vidéo de Ney."
        });
      }

      return res.status(200).json({
        ok: true,
        status: 'IN_QUEUE',
        requestId: submitData.request_id
      });
    }

    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  } catch (err) {
    console.error('api/ney-live-avatar-video error:', err.message);
    return res.status(200).json({ ok: false, error: err.message });
  }
};
