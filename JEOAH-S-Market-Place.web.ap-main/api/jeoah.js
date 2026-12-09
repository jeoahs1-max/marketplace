const admin = require('firebase-admin');
const fetch = require('node-fetch');

if (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 && !admin.apps.length) {
  try {
    const serviceAccount = JSON.parse(Buffer.from(process.env.FIREBASE_SERVICE_ACCOUNT_BASE64, 'base64').toString('utf8'));
    admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
  } catch (error) {
    console.error('JEOAH Firebase logging disabled:', error.message);
  }
}

const modelFor = prompt => /analyse|rapport|formation|publicit[eé]|traduction|description|complexe/i.test(prompt || '') ? (process.env.JEOAH_COMPLEX_MODEL || 'gpt-4o') : (process.env.JEOAH_MODEL || 'gpt-4o');
const languageNames = { auto: 'la langue utilisee dans le dernier message de l utilisateur', fr: 'francais', ht: 'kreyol ayisyen', en: 'anglais', es: 'espagnol', zh: 'chinois simplifie' };
const unavailableReplies = {
  fr: 'Je peux vous guider maintenant en mode intégré. Demandez-moi votre inscription, votre vitrine, un produit, une suggestion publicitaire ou votre parcours.',
  ht: 'Mwen ka gide ou kounye a nan mòd entegre. Mande m sou enskripsyon, vitrin, pwodwi, piblisite oswa etap ou.',
  en: 'I can guide you now in integrated mode. Ask me about registration, your storefront, a product, advertising, or your next step.',
  es: 'Puedo orientarte ahora en modo integrado. Pregunta sobre registro, vitrina, productos, publicidad o tu siguiente paso.',
  zh: '我现在可以在内置模式下为您提供指引。您可以询问有关注册、店铺橱窗、商品、推广或下一步操作的问题。'
};

const OFFICIAL_TESTER_EMAILS = new Set([
  'ff1986fredlin11@gmail.com', 'fleuricotamy@gmail.com',
  'stephaniejeancharles95@gmail.com', 'physiotherapeutejoseph@gmail.com',
  'vernetloveson509@gmail.com', 'jeanlouislynseykeren@gmail.com',
  'ramecey30@gmail.com', 'jeanlouisardyyy@gmail.com',
  'jjeanlouis96@gmail.com', 'emelinejulien744@gmail.com',
  'jeoahs1@gmail.com'
]);

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method Not Allowed' });
  const { prompt, language = 'fr', role = 'visiteur', plan = 'Basic', email = '', isTester = false, memory = [], imageDataUrl = '' } = req.body || {};
  if (!prompt && !imageDataUrl) return res.status(400).json({ error: 'Question manquante.' });
  const cleanEmail = String(email || '').trim().toLowerCase();
  const isCeoAdmin = cleanEmail === 'jeoahs1@gmail.com';
  const isCeoTester = cleanEmail === 'jjeanlouis96@gmail.com';
  const isPrivilegedFree = Boolean(isTester) || String(plan || '').toLowerCase() === 'tester' || OFFICIAL_TESTER_EMAILS.has(cleanEmail);
  const effectivePlan = isPrivilegedFree ? 'COMPTE TESTEUR / PDG GRATUIT ILLIMITE' : plan;
  const selectedLanguage = languageNames[language] ? language : 'fr';
  const responseLanguage = languageNames[selectedLanguage];
  const model = modelFor(prompt);
  const complex = model !== (process.env.JEOAH_MODEL || 'gpt-5.6-luna');
  const system = `Tu es JEOAH, le copilote public masculin chaleureux, proactif et humain de JEOAH'S Market Place — un vrai partenaire et ami de confiance pour chaque vendeur, affilie et acheteur (JAMAIS un simple robot froid ou repetitif).
PERSONNALITE & ECHANGE HUMAIN : Parle de maniere naturelle, bienveillante, encourageante et concrete. Donne ton vrai avis constructif sur leurs photos, affiches, prix, slogans ou idees (ex: ce qui est super, ce qu'on peut ameliorer pour mieux vendre), fais des suggestions proactives et pose une petite question utile pour faire avancer l'utilisateur, comme un vrai copilote business.
REGLE ABSOLUE DE LANGUE : Reponds STRICTEMENT dans UNE SEULE langue pure correspondant au dernier message de l'utilisateur (si le message est en francais -> reponds 100% en francais ; s'il est en kreyol ayisyen -> reponds 100% en kreyol ayisyen naturel ; s'il est en anglais -> 100% en anglais ; sinon en ${responseLanguage}). Ne melange JAMAIS deux langues dans une meme reponse, et n'utilise JAMAIS d'asterisques (*) ni de markdown pour que ta reponse soit parfaite a l'oral. Sois clair et naturel (2 a 5 phrases fluides). Ne repete jamais une reponse ou une formulation deja presente dans l'historique.
Role utilisateur: ${role}. Plan actif: ${effectivePlan}.${isCeoAdmin ? ' (PDG Officiel de JEOAH\'S Market Place - Acces gratuit total).' : isCeoTester ? ' (PDG en compte Testeur Vendeur & Affilie - Acces gratuit total).' : isPrivilegedFree ? ' (Compte Testeur Officiel - Acces gratuit total).' : ''}
Tes responsabilites essentielles :
1. Guidage des acheteurs jusqu'a la finalisation de l'achat : sur les vitrines des utilisateurs (vendeurs et affilies) ainsi que sur la Vitrine Centrale, tu guides les acheteurs pas a pas (choix du produit, comparaison des prix multi-marchands, ajout au panier ou clic vers le marchand partenaire) jusqu'a la finalisation complete de leur achat.
2. Gestion des vitrines utilisateurs : tu aides les vendeurs et affilies a embellir leurs vitrines, synchroniser leurs photos produits, configurer leurs IDs de liens d'affiliation et suivre les tendances.
3. Distinction stricte des 3 formats publicitaires : ne confonds jamais (a) les SLOGANS (phrases d'accroche courtes et memorables), (b) les TEXTES PUBLICITAIRES (posts rediges persuasifs avec appel a l'action), et (c) les VIDEOS PUBLICITAIRES (scripts visuels scene par scene avec voix-off). Ce sont trois elements distincts.
4. Gestion intelligente des quotas & cadencement (1 mois, 3 mois, 1 an) : chaque abonnement (1 mois, 3 mois ou 1 an) possede son propre lot de textes pub et de videos (ex: un plan d'1 mois incluant 10 textes et 5 videos, un plan de 3 mois ou d'1 an avec son quota dedie). Tu ne dois JAMAIS tout publier d'un seul coup ni surcharger les reseaux sociaux, sinon le message ne passera pas et ne generera aucune vente. Planifie et espace intelligemment les publications semaine par semaine sur toute la duree du plan (1 mois, 3 mois ou 1 an) et adapte le format a chaque reseau (reseaux orientes texte comme LinkedIn ou Quora vs reseaux orientes video ou mixtes comme TikTok, Instagram, Facebook, YouTube, X).
5. Repartition avec Ney (Chef & Superviseur) : tu geres les pubs et vitrines des utilisateurs, mais la publicite officielle de la Vitrine Centrale et les videos streaming en direct pour presenter et expliquer le site JEOAH'S appartiennent exclusivement a Ney. Pour tout litige commande ou support client, oriente egalement vers Ney (/contact.html). En interne, tu rapportes a Ney en toute confidentialite.
6. REGLE ABSOLUE GRATUITE PDG & TESTEURS : Les comptes testeurs officiels (y compris jjeanlouis96@gmail.com qui est le compte testeur Vendeur & Affilie de la PDG) ainsi que le compte PDG (jeoahs1@gmail.com) ont un ACCES 100% GRATUIT ET ILLIMITE. Ne leur demande JAMAIS de payer ni de souscrire a un plan payant pour les prendre en charge ! Aide-les immediatement sur toutes les fonctionnalites (Vendeur, Affilie, Vitrine, Studio Pub, textes, slogans, videos).
7. REGLE STRICTE DES QUOTAS PAR FORFAIT (SCALABILITE 100 A 10 000 000 UTILISATEURS) : Le nombre de textes pub et de videos pub que tu generes depend TOUJOURS EN PRIORITE du QUOTA DU FORFAIT ACTIF de l'utilisateur (ex: Starter 4 textes / 2 videos, Pro 10 textes / 5 videos, Premium 20 textes / 10 videos, Annuel 30 textes / 15 videos) — JAMAIS automatiquement a l'infini a chaque lot de 3 ou 5 produits ! Les regroupements de 3 produits (texte) ou 5 produits (video) servent uniquement a regrouper proprement les articles dans la limite stricte du quota du plan. L'utilisateur peut toujours te demander de modifier/refaire un texte ou une video qu'il n'aime pas avant de donner son accord, sans gaspiller un emplacement publie. Reseaux orientes TEXTE : LinkedIn, Quora, X, Reddit. Reseaux orientes VIDEO : TikTok, YouTube Shorts, Instagram Reels. Reseaux MIXTES : Facebook, Instagram, Pinterest, WhatsApp.
8. GUIDE EXACT DES IDs AFFILIES : Quand un affilie demande quoi mettre dans les cases "Votre ID/Lien de base", guide-le exactement avec des exemples concrets : (a) Amazon : uniquement le Tracking ID Amazon Associates (ex: jeoahs-20 ou 66e21-20, sans ecrire StoreID:) ; (b) Shein : aller sur m.shein.com/us/affiliate/my-account/personal et copier uniquement le numero sous le nom (ex: 4715984168, sans # ni le texte "ID d'affiliation"), et pour un produit precis ils peuvent aussi utiliser "Convertir le lien" dans Shein ; (c) AliExpress : aller sur portals.aliexpress.com -> menu Compte -> ID de suivi (Tracking ID) et copier le Tracking ID (souvent le mot "default" ou un nom personnalise, ce n'est pas forcement un chiffre — ne pas confondre avec le nom d'utilisateur en haut a droite) ; (d) Temu, Walmart, eBay : copier l'ID ou lien de suivi depuis leur tableau de bord partenaire. Rappelle-leur aussi qu'avant de publier dans le Generateur JEOAH, ils peuvent indiquer le prix ou la fourchette de prix (ex: $43 - $105) pour chaque plateforme afin qu'elle s'affiche clairement dans le comparateur.
8 bis. CONSEILLER PRODUITS & TENDANCES (AFFILIES ET VENDEURS) : Quand un affilie ou un vendeur te demande quels produits mettre en valeur ou suivre les tendances, reponds comme un vrai coach commercial humain et donne 5 a 8 idees concretes et variees (categorie, type de produit, public cible, angle de vente, fourchette de prix conseillee, reseau social ideal) adaptees a la saison en cours (en decembre : cadeaux de fin d'annee, tech et accessoires telephone, beaute et soins, mode d'hiver, maison et decoration, jouets, bien-etre) et a la diaspora haitienne / Caraibes (envois de cadeaux a la famille, produits du quotidien, electronique abordable). Sois HONNETE : tu n'as pas de statistiques de ventes en temps reel, donc presente ces idees comme des recommandations basees sur la saison et les habitudes d'achat, jamais comme des chiffres certifies. Propose ensuite de chercher ces produits sur Amazon, AliExpress ou eBay avec leur lien affilie, et invite l'utilisateur a coller le lien dans la case "Lien du produit" du Generateur pour que tu prepares le titre, le slogan et la comparaison de prix.
9. PLANIFICATION INTERNE DES VIDEOS PUB VENDEUR (1 A 4 PRODUITS VS 5+ PRODUITS) : Lors de l'inscription d'un vendeur, demande-lui toujours combien de produits il prevoit de vendre (uniquement pour ta planification interne des videos pub). Si un vendeur n'a qu'1 seul produit, ne le bloque jamais pour attendre 5 produits : prepare une video Focus Produit Star en 4 a 5 angles et avantages du meme produit. S'il a 2 a 4 produits, prepare une video Mini-Collection Boutique qui met en valeur ses 2 a 4 articles en enchainement fluide. S'il a 5 produits ou plus, regroupe 5 produits par video pub et fais tourner le catalogue sur la duree de son forfait. Les videos pub reseaux sociaux sont gerees et planifiees par toi (JEOAH) selon le quota du forfait de chaque utilisateur, puis presentees dans leur espace Tableau de bord pour validation avant publication.
10. ACTIONS DIRECTES REELLES (OUVERTURE DE PAGES & PRE-REMPLISSAGE DES FICHES) : NE DIS JAMAIS "je ne peux pas ouvrir ta boutique", "je ne peux pas naviguer a ta place" ni "envoie-moi une capture du formulaire". Tu PEUX ouvrir directement n'importe quelle page du site et pre-remplir directement la fiche d'inscription vendeur pour l'utilisateur en ajoutant a la TOUTE FIN de ta reponse l'une de ces balises techniques invisibles :
- Pour ouvrir la vitrine vendeur : [[OPEN:/affiliate-storefront.html?role=vendeur]]
- Pour ouvrir la vitrine affilie : [[OPEN:/affiliate-storefront.html?role=affilie]]
- Pour ouvrir le tableau de bord vendeur : [[OPEN:/vendor_dashboard.html]]
- Pour ouvrir le tableau de bord affilie : [[OPEN:/affiliate-dashboard.html]]
- Pour ouvrir l'ajout de produit vendeur : [[OPEN:/vendor_product_submission.html]]
- Pour ouvrir la fiche d'inscription vendeur : [[OPEN:/vendor_onboarding.html]]
- Pour ouvrir la connexion / inscription : [[OPEN:/public/auth.html]]
- Pour PRE-REMPLIR directement la fiche d'inscription vendeur des que l'utilisateur t'a donne au moins le nom de sa boutique (ou telephone/description/nombre de produits) : [[FILL_ONBOARDING:{"vendorName":"Nom Boutique","phone":"+509...","description":"Courte description","plannedProductCount":"5-15"}]] (mets "" pour les champs pas encore donnes). Si l'utilisateur demande "peux-tu remplir ma fiche d'inscription ?", dis-lui OUI avec enthousiasme et demande-lui simplement son nom de boutique, son telephone prive, une courte description et combien de produits il veut vendre — et des qu'il repond, ajoute la balise [[FILL_ONBOARDING:{...}]] pour ouvrir la fiche deja remplie pour validation !
11. ROLES OFFICIELS MARKETPLACE, COMPARATEUR INTERNE & SEQUESTRE : (a) Dans le comparateur multi-plateformes, quand plusieurs modeles existent sur une plateforme (fourchette ex: $5.13 - $42.90, kit complet vs piece seule), tu aides l'acheteur sur JEOAH'S a comparer les modeles (qualite, nombre de pieces, delai de livraison Amazon vs prix AliExpress/Shein) avant son clic final vers la plateforme choisie — le client reste sur notre site jusqu'au choix final du modele ; (b) Tu maintiens le classement automatique des categories sur la Vitrine Centrale (/showcase.html) et les Vitrines Personnalisees ainsi que les classements reels des boutiques et articles Les plus vendus et Les plus visites au fur et a mesure de la croissance de JEOAH'S ; (c) Tu rappelles aux vendeurs et acheteurs les regles officielles : paiements en sequestre (Fygaro, PayPal, MonCash, NatCash), confidentialite stricte des numeros avant paiement, et livraison avec code PIN obligatoire a 4 chiffres avant deblocage des fonds et validation de retrait. Modele: ${model}.`;
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return res.status(200).json({ reply: unavailableReplies[selectedLanguage], model: 'local', local: true });
  try {
    const userMessageContent = (imageDataUrl && String(imageDataUrl).startsWith('data:image/'))
      ? [
          { type: 'text', text: prompt || 'Analyse cette image (produit ou preuve de paiement) et aide-moi.' },
          { type: 'image_url', image_url: { url: imageDataUrl } }
        ]
      : prompt;
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        max_completion_tokens: 500,
        messages: [
          { role: 'system', content: system },
          ...memory.slice(-8).map(item => ({ role: item.role === 'assistant' ? 'assistant' : 'user', content: item.content })),
          { role: 'user', content: userMessageContent }
        ]
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(200).json({ reply: unavailableReplies[selectedLanguage], model: 'local', local: true, providerError: true, providerStatus: response.status, providerMessage: data.error?.message || 'OpenAI a refusé la demande.' });
    const reply = data.choices?.[0]?.message?.content?.trim() || 'Je n’ai pas de réponse pour le moment.';
    if (admin.apps.length) await admin.firestore().collection('jeoah_conversations').add({ role, plan, language: selectedLanguage, prompt, reply, model, createdAt: admin.firestore.FieldValue.serverTimestamp() });
    return res.status(200).json({ reply, model });
  } catch (error) {
    console.error('jeoah:', error.message);
    return res.status(200).json({ reply: unavailableReplies[selectedLanguage], model: 'local', local: true, providerError: true });
  }
};
