(function () {
  const LANG_KEY = 'jeoahs-lang';

  // Sécuriser globalement setLang pour les boutons onclick du footer
  window.setLang = function (newLang) {
    if (typeof window.setSiteLanguage === 'function') {
      window.setSiteLanguage(newLang);
    } else {
      localStorage.setItem(LANG_KEY, newLang);
      window.dispatchEvent(new CustomEvent('jeoahs-lang-changed', { detail: { lang: newLang } }));
    }
  };

  const translations = {
    fr: {
      siteName: "JEOAH'S Market Place",
      home: "Accueil",
      services: "Notre service",
      journey: "Parcours",
      community: "Communauté",
      features: "Fonctionnalités",
      plans: "Plans",
      plansTitle: "Plans et quotas",
      plansDesc: "Choisissez le niveau adapté à votre activité. Les créations IA et les publications sont toujours soumises à validation avant exécution.",
      faq: "FAQ",
      faqTitle: "FAQ et aide",
      contact: "Contact",
      contactTitle: "Contact",
      shipping: "Livraison & Retours",
      categories: "Catégories",
      allCategories: "Toutes les catégories",
      searchPlaceholder: "Rechercher un produit, une boutique, une catégorie...",
      myAccount: "Mon compte",
      loginRegister: "Se connecter / S'inscrire",
      viewShowcase: "Voir la vitrine",
      popularProducts: "Produits populaires",
      featuredStores: "Boutiques en vedette",
      viewOffer: "Voir l'offre",
      viewAll: "Voir tout",
      currencyConverter: "Convertisseur de devises",
      startFree: "Commencer gratuitement",
      chooseStarter: "Choisir Starter",
      choosePro: "Choisir Pro",
      choosePremium: "Choisir Premium",
      contactSupport: "Contacter le support",
      footerDesc: "La marketplace communautaire intelligente qui connecte acheteurs, vendeurs et affiliés avec l'aide de l'IA.",
      footerServices: "Services & Navigation",
      footerFollow: "Suivez-nous",
      about: "À propos",
      reviews: "Avis",
      terms: "Termes & Conditions",
      privacy: "Politique de confidentialité",
      footerLang: "Langue",
      footerPayments: "Paiements Acceptés",
      footerRights: "Tous droits réservés.",
      plansNav: "Plans & Abonnements",
      contactNav: "Contact & Support (Ney IA)",
      faqNav: "FAQ & Aide"
    },
    ht: {
      siteName: "JEOAH'S Market Place",
      home: "Akèy",
      services: "Sèvis Nou",
      journey: "Pakou",
      community: "Kominote",
      features: "Fonksyonalite",
      plans: "Plan yo",
      plansTitle: "Plan ak Kota yo",
      plansDesc: "Chwazi nivo ki adapte ak aktivite w la. Kreyasyon IA ak piblikasyon yo toujou soumèt pou validasyon anvan ekzekisyon.",
      faq: "FAQ",
      faqTitle: "FAQ ak Èd",
      contact: "Kontak",
      contactTitle: "Kontak",
      shipping: "Livrezon ak Retou",
      categories: "Kategori yo",
      allCategories: "Tout kategori yo",
      searchPlaceholder: "Chèche yon pwodwi, yon boutik, yon kategori...",
      myAccount: "Kont mwen",
      loginRegister: "Konekte / Enskri",
      viewShowcase: "Gade Vitrin",
      popularProducts: "Pwodwi popilè yo",
      featuredStores: "Boutik an vedèt",
      viewOffer: "Wè òf la",
      viewAll: "Wè tout",
      currencyConverter: "Konvètisè lajan",
      startFree: "Kòmanse gratis",
      chooseStarter: "Chwazi Starter",
      choosePro: "Chwazi Pro",
      choosePremium: "Chwazi Premium",
      contactSupport: "Kontakte sipò a",
      footerDesc: "Platfòm kominotè entèlijan ki konekte achtè, vandè ak afilye avèk asistans IA.",
      footerServices: "Sèvis ak Navigasyon",
      footerFollow: "Swiv nou",
      about: "Apropo",
      reviews: "Avi kliyan yo",
      terms: "Kondisyon Itilizasyon",
      privacy: "Politik Konfidansyalite",
      footerLang: "Lang",
      footerPayments: "Peman nou aksepte",
      footerRights: "Tout dwa rezève.",
      plansNav: "Plan & Abònman",
      contactNav: "Kontak & Sipò (Ney IA)",
      faqNav: "FAQ & Èd"
    },
    en: {
      siteName: "JEOAH'S Market Place",
      home: "Home",
      services: "Our Service",
      journey: "Journey",
      community: "Community",
      features: "Features",
      plans: "Plans",
      plansTitle: "Plans and Quotas",
      plansDesc: "Choose the level suited to your business. AI creations and publications are always subject to approval before execution.",
      faq: "FAQ",
      faqTitle: "FAQ and Help",
      contact: "Contact",
      contactTitle: "Contact Us",
      shipping: "Shipping & Returns",
      categories: "Categories",
      allCategories: "All categories",
      searchPlaceholder: "Search for a product, store, category...",
      myAccount: "My account",
      loginRegister: "Sign in / Register",
      viewShowcase: "Explore Showcase",
      popularProducts: "Popular Products",
      featuredStores: "Featured Stores",
      viewOffer: "View Offer",
      viewAll: "View all",
      currencyConverter: "Currency Converter",
      startFree: "Start for free",
      chooseStarter: "Choose Starter",
      choosePro: "Choose Pro",
      choosePremium: "Choose Premium",
      contactSupport: "Contact Support",
      footerDesc: "The smart community marketplace connecting buyers, sellers, and affiliates with AI assistance.",
      footerServices: "Services & Navigation",
      footerFollow: "Follow Us",
      about: "About",
      reviews: "Reviews",
      terms: "Terms & Conditions",
      privacy: "Privacy Policy",
      footerLang: "Language",
      footerPayments: "Accepted Payments",
      footerRights: "All rights reserved.",
      plansNav: "Plans & Subscriptions",
      contactNav: "Contact & Support (Ney AI)",
      faqNav: "FAQ & Help"
    },
    es: {
      siteName: "JEOAH'S Market Place",
      home: "Inicio",
      services: "Nuestro Servicio",
      journey: "Recorrido",
      community: "Comunidad",
      features: "Funciones",
      plans: "Planes",
      plansTitle: "Planes y Cuotas",
      plansDesc: "Elija el nivel adecuado para su actividad. Las creaciones de IA y las publicaciones están sujetas a validación previa.",
      faq: "Preguntas",
      faqTitle: "Preguntas Frecuentes y Ayuda",
      contact: "Contacto",
      contactTitle: "Contacto",
      shipping: "Envíos y Devoluciones",
      categories: "Categorías",
      allCategories: "Todas las categorías",
      searchPlaceholder: "Buscar un producto, tienda, categoría...",
      myAccount: "Mi cuenta",
      loginRegister: "Iniciar sesión / Registro",
      viewShowcase: "Ver Vitrina",
      popularProducts: "Productos Populares",
      featuredStores: "Tiendas Destacadas",
      viewOffer: "Ver Oferta",
      viewAll: "Ver todo",
      currencyConverter: "Conversor de Divisas",
      startFree: "Comenzar gratis",
      chooseStarter: "Elegir Starter",
      choosePro: "Elegir Pro",
      choosePremium: "Elegir Premium",
      contactSupport: "Contactar a Soporte",
      footerDesc: "El mercado comunitario inteligente que conecta compradores, vendedores y afiliados con ayuda de IA.",
      footerServices: "Servicios y Navegación",
      footerFollow: "Síganos",
      about: "Acerca de",
      reviews: "Reseñas",
      terms: "Términos y Condiciones",
      privacy: "Política de privacidad",
      footerLang: "Idioma",
      footerPayments: "Pagos Aceptados",
      footerRights: "Todos los derechos reservados.",
      plansNav: "Planes y Suscripciones",
      contactNav: "Contacto y Soporte (Ney IA)",
      faqNav: "Preguntas y Ayuda"
    },
    zh: {
      siteName: "JEOAH'S 智能社区电商",
      home: "首页",
      services: "服务介绍",
      journey: "使用指南",
      community: "社区生态",
      features: "功能",
      plans: "套餐方案",
      plansTitle: "套餐方案与配额",
      plansDesc: "选择适合您业务规模的套餐。所有 AI 生成与发布均在确认后执行。",
      faq: "常见问题",
      faqTitle: "常见问题与帮助中心",
      contact: "联系我们",
      contactTitle: "联系支持团队",
      shipping: "配送与退换货",
      categories: "商品分类",
      allCategories: "全部分类",
      searchPlaceholder: "搜索商品、店铺、分类...",
      myAccount: "我的账户",
      loginRegister: "登录 / 注册",
      viewShowcase: "浏览商品展厅",
      popularProducts: "热门商品",
      featuredStores: "精选推荐店铺",
      viewOffer: "查看优惠",
      viewAll: "查看全部",
      currencyConverter: "实时汇率换算器",
      startFree: "免费开启体验",
      chooseStarter: "选择 Starter",
      choosePro: "选择 Pro",
      choosePremium: "选择 Premium",
      contactSupport: "联系客服支持",
      footerDesc: "连接人、商品与社区的智能电商生态系统，让全球贸易更简单。",
      footerServices: "平台服务与导航",
      footerFollow: "关注我们",
      about: "关于我们",
      reviews: "评价",
      terms: "条款与条件",
      privacy: "隐私政策",
      footerLang: "语言",
      footerPayments: "支持的支付方式",
      footerRights: "版权所有。",
      plansNav: "套餐与订阅",
      contactNav: "联系与支持 (Ney AI)",
      faqNav: "常见问题与帮助"
    }
  };

  function getLang() {
    return localStorage.getItem(LANG_KEY) || 'fr';
  }

  function applyDataTranslations(lang) {
    const t = translations[lang] || translations.fr;
    const map = {
      footer_description: t.footerDesc,
      footer_nav: t.footerServices,
      footer_social: t.footerFollow,
      nav_features: t.features,
      nav_plans: t.plansNav || t.plans,
      nav_about: t.about,
      nav_contact: t.contactNav || t.contact,
      nav_faq: t.faqNav || t.faq,
      nav_avis: t.reviews,
      nav_terms: t.terms,
      nav_privacy: t.privacy,
      footer_lang: t.footerLang,
      footer_payments: t.footerPayments,
      footer_rights: t.footerRights
    };
    Object.keys(map).forEach(key => {
      if (!map[key]) return;
      document.querySelectorAll(`[data-translate="${key}"]`).forEach(el => {
        if (el.textContent !== map[key]) el.textContent = map[key];
      });
    });
    // Pages avec attributs inline data-fr / data-en / data-ht / data-es
    document.querySelectorAll('[data-fr]').forEach(el => {
      const val = el.getAttribute(`data-${lang}`) || (lang === 'en' ? el.getAttribute('data-en') : null) || (lang === 'fr' ? el.getAttribute('data-fr') : null);
      if (val && el.textContent.trim() !== val.trim()) {
        el.textContent = val;
      }
    });
    // Surligner le bouton de langue actif dans le footer
    document.querySelectorAll('.lang-switcher button[data-lang]').forEach(btn => {
      const active = btn.getAttribute('data-lang') === lang;
      btn.classList.toggle('bg-indigo-600', active);
      btn.classList.toggle('border-indigo-400', active);
      btn.classList.toggle('text-white', active);
    });
  }

  function applySiteTranslations(lang) {
    const t = translations[lang] || translations.fr;
    document.documentElement.lang = lang;

    // 1. Synchroniser tous les sélecteurs de langue présents
    document.querySelectorAll('#site-lang-select, #page-language-select, #jeoah-language').forEach(sel => {
      if (sel.value !== lang) sel.value = lang;
    });

    // 2. Synchroniser le widget JEOAH (IA)
    const jWel = document.getElementById('jeoah-welcome');
    const widgetGreetings = {
      fr: "Bonjour ! Je suis votre copilote JEOAH. Comment puis-je vous aider aujourd'hui ?",
      ht: "Bonjou! Mwen se kopilot JEOAH ou. Kijan mwen ka ede ou?",
      en: "Hello! I am your JEOAH copilot. How can I help you today?",
      es: "¡Hola! Soy tu copiloto JEOAH. ¿Cómo puedo ayudarte hoy?",
      zh: "您好！我是您的智能副驾 JEOAH。今天有什么我可以帮您的？"
    };
    if (jWel && widgetGreetings[lang]) {
      jWel.innerHTML = `<strong>JEOAH :</strong> ${widgetGreetings[lang]}`;
    }
    if (typeof window.applyJeoahLanguage === 'function') {
      window.applyJeoahLanguage(lang);
    }

    // 3. Traduire le footer et tous les attributs data-translate / data-<lang>
    applyDataTranslations(lang);

    // 4. Traductions spécifiques à showcase.html
    const searchInput = document.getElementById('market-search');
    if (searchInput) searchInput.placeholder = t.searchPlaceholder;
    const catTitle = document.querySelector('#categories h2');
    if (catTitle) catTitle.textContent = t.categories;
    const firstCat = document.querySelector('#category-list button:first-child');
    if (firstCat && (firstCat.dataset.category === 'Toutes les catégories' || firstCat.textContent.includes('catégories'))) {
      firstCat.textContent = t.allCategories;
    }
    const storeTitle = document.querySelector('section > div > h2');
    if (storeTitle && storeTitle.textContent.includes('Boutiques')) storeTitle.textContent = t.featuredStores;
    const prodTitle = document.querySelector('#products h2');
    if (prodTitle && prodTitle.textContent.includes('Produits')) prodTitle.textContent = t.popularProducts;
    const accountLink = document.querySelector('nav a.bg-fuchsia-600');
    if (accountLink) accountLink.textContent = t.myAccount;

    // 5. Traductions spécifiques à plans.html
    const plansH1 = document.querySelector('body > main > header > h1');
    if (plansH1 && plansH1.textContent.includes('Plans')) plansH1.textContent = t.plansTitle;
    const plansP = document.querySelector('body > main > header > p');
    if (plansP && plansP.textContent.includes('Choisissez')) plansP.textContent = t.plansDesc;
    const convTitle = document.getElementById('currency-title');
    if (convTitle) convTitle.textContent = t.currencyConverter;
    const freeBtn = document.getElementById('free');
    if (freeBtn) freeBtn.textContent = t.startFree;
    const starterBtn = document.getElementById('starter');
    if (starterBtn) starterBtn.textContent = t.chooseStarter;
    const proBtn = document.querySelector('article.border-2.border-indigo-600 button');
    if (proBtn) proBtn.textContent = t.choosePro;
    const premBtn = document.querySelector('article:last-of-type button');
    if (premBtn && premBtn.id === 'premium') premBtn.textContent = t.choosePremium;

    // 6. Traductions spécifiques à faq.html et contact.html
    const faqH1 = document.querySelector('main > h1');
    if (faqH1 && faqH1.textContent.includes('FAQ')) faqH1.textContent = t.faqTitle;
    if (faqH1 && faqH1.textContent === 'Contact') faqH1.textContent = t.contactTitle;
    const suppBtn = document.querySelector('a[href="/contact.html"].border');
    if (suppBtn) suppBtn.textContent = t.contactSupport;

    // 7. Traduction automatique DOM complète des pages internes (Vendeur, Affilié, Admin, Panier, etc.)
    translatePageDom(lang);
  }

  const originalTextMap = new WeakMap();
  const originalAttrMap = new WeakMap();

  const DOM_PHRASES = {
    en: {
      "Tableau de bord": "Dashboard",
      "Tableau de bord 👋": "Dashboard 👋",
      "Espace vendeur": "Seller Space",
      "Espace Vendeur": "Seller Space",
      "Espace Affilié": "Affiliate Space",
      "Ma Vitrine Personnalisée": "My Custom Storefront",
      "Voir mon Modèle de Vitrine Personnalisée": "View my Custom Storefront Model",
      "Modèle de Vitrine Personnalisée Utilisateur": "Custom User Storefront Model",
      "Vitrine Personnalisée Vérifiée": "Verified Custom Storefront",
      "Produits": "Products",
      "Mes Produits": "My Products",
      "Commandes": "Orders",
      "Ordres": "Orders",
      "Statistiques": "Analytics",
      "Analytique": "Analytics",
      "Paramètres": "Settings",
      "Décors": "Settings",
      "Paramètres Boutique": "Store Settings",
      "Vitrines": "Storefronts",
      "Affiliations": "Affiliates",
      "Utilisateurs": "Users",
      "Vendeurs": "Sellers",
      "Finances": "Finances",
      "Abonnements": "Subscriptions",
      "Rapports": "Reports",
      "Accueil": "Home",
      "Vitrine Centrale": "Central Storefront",
      "Vitrine Affilié": "Affiliate Storefront",
      "Plans & Tarifs": "Plans & Pricing",
      "Page Paiement": "Payment Page",
      "Panier": "Cart",
      "Contact & Support": "Contact & Support",
      "Aperçu des Ventes (Mois en cours)": "Sales Overview (Current Month)",
      "Aperçu des ventes (mois en cours)": "Sales Overview (Current Month)",
      "Revenus Bruts": "Gross Revenue",
      "Recettes brutes": "Gross Revenue",
      "Commandes Totales": "Total Orders",
      "Total des commandes": "Total Orders",
      "Stock Faible": "Low Stock",
      "Faible stock": "Low Stock",
      "0 produit": "0 products",
      "0 produits": "0 products",
      "À Expédier": "To Ship",
      "0 commande": "0 orders",
      "0 commandes": "0 orders",
      "Clics produits": "Product Clicks",
      "Clics de produit": "Product Clicks",
      "Solde vendeur": "Seller Balance",
      "Solde du vendeur": "Seller Balance",
      "Retards livraison": "Late Deliveries",
      "Livraison de retards": "Late Deliveries",
      "Retraits": "Withdrawals",
      "À configurer": "To configure",
      "À configurer →": "Configure →",
      "Pour configurer": "To configure",
      "Gérer ma Boutique": "Manage my Store",
      "Gérer mon Plan Vendeur": "Manage Seller Plan",
      "Basculer / Devenir affilié (sans réinscription)": "Switch / Become Affiliate (no re-registration)",
      "Basculer vers Espace Vendeur (sans réinscription)": "Switch to Seller Space (no re-registration)",
      "Suivi de fiabilité": "Reliability Tracking",
      "3 retards avant examen": "3 delays before review",
      "3 retard avant examen": "3 delays before review",
      "Suivi des commandes": "Order Tracking",
      "Toutes les commandes": "All Orders",
      "Outils de Gestion de la Boutique": "Store Management Tools",
      "Ajouter un Produit": "Add a Product",
      "Ajouter un Nouveau Produit": "Add a New Product",
      "Gestion des Commandes": "Order Management",
      "Voir les Commandes": "View Orders",
      "Analyse de Performance": "Performance Analytics",
      "Voir les Rapports": "View Reports",
      "Mode test · Aucun paiement réel": "Test Mode · No real payment",
      "Test de mode · Aucun paiement réel": "Test Mode · No real payment",
      "Rechercher dans ma boutique...": "Search in my store...",
      "Ventes totales": "Total Sales",
      "Vitrines actives": "Active Storefronts",
      "Commissions": "Commissions",
      "Validation des retraits": "Withdrawal Approval",
      "Activité récente": "Recent Activity",
      "Sources de trafic": "Traffic Sources",
      "Top vitrines": "Top Storefronts",
      "Évolution des ventes": "Sales Trend",
      "Ventes par catégorie": "Sales by Category",
      "Ajouter un produit": "Add a product",
      "Générer un rapport": "Generate a report",
      "Télécharger le rapport": "Download report",
      "Vitrine": "Storefront",
      "Plans": "Plans",
      "Acheter": "Buy",
      "Acheter maintenant": "Buy Now",
      "Voir l'offre": "View Offer",
      "Rechercher un produit, une commande, un utilisateur...": "Search a product, order, or user...",
      "Rechercher un produit, une catégorie...": "Search for a product, category...",
      "Gérez vos produits et commandes ici !": "Manage your products and orders here!",
      "Accueil Marketplace": "Marketplace Home",
      "Caractéristiques": "Features",
      "Vitrine des Produits": "Product Storefront",
      "Projets": "Plans",
      "À propos": "About",
      "Livraison & Détours": "Shipping & Returns",
      "Livraison & Retours": "Shipping & Returns",
      "Avis": "Reviews",
      "Termes & Conditions": "Terms & Conditions",
      "Politique de confidentialité": "Privacy Policy",
      "Paiements Acceptés": "Accepted Payments",
      "Langue": "Language",
      "Tous droits réservés.": "All rights reserved.",
      "• Vitrines personnalisées": "• Custom storefronts",
      "• Suivi intelligent des clics": "• Smart click tracking",
      "• Assistant IA JEOAH & NEY": "• JEOAH & NEY AI Assistant",
      "Vitrine Centrale des Produits": "Central Product Showcase",
      "Plans & Abonnements": "Plans & Subscriptions",
      "Page Paiement (Fygaro, PayPal, MonCash, NatCash)": "Payment Page (Fygaro, PayPal, MonCash, NatCash)",
      "Contact & Support (Ney IA)": "Contact & Support (Ney AI)",
      "FAQ & Aide": "FAQ & Help",
      "Rejoindre la Chaîne WhatsApp JEOAH'S": "Join JEOAH'S WhatsApp Channel",
      "Mon Compte": "My Account",
      "Messages": "Messages",
      "Affilié vérifié": "Verified Affiliate",
      "Vendeur vérifié": "Verified Seller",
      "Contacter l'affilié": "Contact Affiliate",
      "Contacter le vendeur": "Contact Seller",
      "Suivre la boutique": "Follow Store",
      "Boutique suivie": "Following",
      "Haïti / International": "Haiti / International",
      "Répond en général en quelques heures": "Usually replies within a few hours",
      "Statut boutique": "Store status",
      "Actif": "Active",
      "Actifs": "Active",
      "Ventes réelles": "Real sales",
      "Membre depuis": "Member since",
      "Accueil de la boutique": "Store Home",
      "Tous les produits": "All Products",
      "Produits en vedette": "Featured Products",
      "Voir tout →": "View all →",
      "Avis des clients (Noter ★)": "Customer Reviews (Rate ★)",
      "Tous": "All",
      "Soins du visage": "Face Care",
      "Soins du corps": "Body Care",
      "Huiles": "Oils",
      "Savons": "Soaps",
      "Autres": "Other",
      "Trier par": "Sort by",
      "Prix croissant": "Price: Low to High",
      "Prix décroissant": "Price: High to Low",
      "À propos de la boutique": "About the Store",
      "Catégorie": "Category",
      "Moyens de contact": "Contact methods",
      "Heures de réponse": "Response hours",
      "Lun - Sam : 8h00 - 20h00": "Mon - Sat: 8:00 AM - 8:00 PM",
      "Comment ça marche ?": "How does it work?",
      "Comment ça marche": "How it works",
      "Guide pour acheteurs": "Buyer's guide",
      "Parcourez les produits de la boutique": "Browse products in the store",
      "Contactez le vendeur via le chat": "Contact the seller via chat",
      "Confirmez votre commande et paiement": "Confirm your order and payment",
      "Recevez votre produit directement": "Receive your product directly",
      "Frais de service JEOAH'S : 3% à la charge de l'acheteur.": "JEOAH'S service fee: 3% paid by the buyer.",
      "Espace Vendeur — Gérer ma vitrine": "Seller Space — Manage my storefront",
      "Espace Affilié — Gérer ma vitrine": "Affiliate Space — Manage my storefront",
      "Modifier / Personnaliser ma vitrine": "Edit / Customize my storefront",
      "Personnaliser ma vitrine": "Customize my storefront",
      "Personnaliser ma vitrine Vendeur": "Customize my Seller Storefront",
      "Personnaliser ma vitrine Affilié": "Customize my Affiliate Storefront",
      "Tableau de bord Affilié": "Affiliate Dashboard",
      "Tableau de bord Vendeur": "Seller Dashboard",
      "Ajouter des produits affiliés": "Add affiliate products",
      "Ajouter / Gérer mes produits": "Add / Manage my products",
      "Ajouter un produit (1-5 photos, slogan, vidéo)": "Add a product (1-5 photos, slogan, video)",
      "Envoyer mes produits vers la Vitrine Centrale": "Send my products to Central Showcase",
      "Passer à ma Vitrine Vendeur": "Switch to Seller Storefront",
      "Passer à ma Vitrine Affilié": "Switch to Affiliate Storefront",
      "Comparer": "Compare",
      "Voir & Acheter": "View & Buy",
      "Voir le prix ›": "See price ›",
      "Voir le prix sur la plateforme": "See price on platform",
      "Bienvenue sur": "Welcome to",
      "La place de marché qui connecte les acheteurs aux": "The marketplace connecting buyers to the",
      "meilleurs vendeurs": "best sellers",
      "Frais de service": "Service fee",
      "Seulement 3%": "Only 3%",
      "à la charge de l'acheteur": "paid by the buyer",
      "Un service simple et transparent pour tous.": "Simple, transparent service for everyone.",
      "En savoir plus": "Learn more",
      "Achat en toute sécurité": "Shop safely",
      "Paiements sécurisés": "Secure payments",
      "Échangez facilement": "Chat easily",
      "Messagerie intégrée": "Built-in messaging",
      "Soutenez le local": "Support local",
      "Achetez local, impact global": "Buy local, global impact",
      "Devenir vendeur": "Become a seller",
      "Créez votre boutique": "Create your store",
      "MonCash, Natcash, etc.": "Fygaro, PayPal, MonCash, NatCash",
      "Centre d'aide": "Help Center",
      "Réponses à vos questions": "Answers to your questions",
      "Voir toutes les boutiques": "View all stores",
      "Voir toutes les catégories": "View all categories",
      "Mode & Accessoires": "Fashion & Accessories",
      "Beauté & Soins": "Beauty & Care",
      "Maison & Décoration": "Home & Decor",
      "Électronique": "Electronics",
      "Téléphones & Tablettes": "Phones & Tablets",
      "Santé & Bien-être": "Health & Wellness",
      "Mère & Enfant": "Mom & Kids",
      "Sports & Loisirs": "Sports & Leisure",
      "Alimentation & Boissons": "Food & Beverages",
      "Autres catégories": "Other categories",
      "Découvrez les produits en vedette et les offres des boutiques vérifiées.": "Discover featured products and offers from verified stores.",
      "Devenez vendeur": "Become a seller",
      "sur JEOAH'S": "on JEOAH'S",
      "Créez votre boutique en quelques minutes": "Create your store in minutes",
      "Gérez vos produits facilement": "Manage your products easily",
      "Échangez avec des milliers d'acheteurs": "Connect with thousands of buyers",
      "Développez votre activité à l'international": "Grow your business internationally",
      "Ouvrir ma boutique": "Open my store",
      "Restez informé !": "Stay informed!",
      "Recevez nos nouveautés, offres spéciales et conseils directement par email.": "Receive our latest updates, special offers, and tips by email.",
      "Votre adresse email": "Your email address",
      "Produits vérifiés": "Verified products",
      "Partenaires": "Partners",
      "Boutiques actives": "Active stores",
      "Sécurisés": "Secured",
      "Paiements & Membres": "Payments & Members",
      "Livraison & Retrait": "Delivery & Pickup",
      "Partout en Haïti & International": "Across Haiti & Worldwide",
      "Boutique Vendeur": "Seller Store",
      "Sélection Affilié": "Affiliate Selection",
      "Ma Vitrine Affilié": "My Affiliate Storefront",
      "Ma Boutique Vendeur": "My Seller Store",
      "Ma Vitrine JEOAH'S": "My JEOAH'S Storefront",
      "Bienvenue sur ma vitrine officielle JEOAH'S Market Place.": "Welcome to my official JEOAH'S Market Place storefront.",
      "Bienvenue sur ma vitrine affiliée officielle JEOAH'S Market Place.": "Welcome to my official JEOAH'S Market Place affiliate storefront.",
      "Bienvenue sur ma boutique vendeur officielle JEOAH'S Market Place.": "Welcome to my official JEOAH'S Market Place seller store.",
      "Découvrez ma sélection d'articles vérifiés et recommandés sur JEOAH'S Market Place.": "Discover my selection of verified, recommended items on JEOAH'S Market Place.",
      "Ajouter mon image bannière": "Add my banner image"
    },
    ht: {
      "Tableau de bord": "Tablo bò",
      "Tableau de bord 👋": "Tablo bò 👋",
      "Espace vendeur": "Espas Vandè",
      "Espace Vendeur": "Espas Vandè",
      "Espace Affilié": "Espas Afilye",
      "Ma Vitrine Personnalisée": "Vitrin Pèsonalize Mwen",
      "Produits": "Pwodui yo",
      "Mes Produits": "Pwodui Mwen yo",
      "Commandes": "Kòmand yo",
      "Statistiques": "Estatistik",
      "Paramètres": "Paramèt",
      "Vitrines": "Vitrin yo",
      "Affiliations": "Afilyasyon",
      "Utilisateurs": "Itilizatè yo",
      "Vendeurs": "Vandè yo",
      "Finances": "Finans",
      "Abonnements": "Abònman yo",
      "Rapports": "Rapò yo",
      "Accueil": "Akèy",
      "Vitrine Centrale": "Vitrin Santral",
      "Vitrine Affilié": "Vitrin Afilye",
      "Plans & Tarifs": "Plan & Pri",
      "Page Paiement": "Paj Peman",
      "Panier": "Panye",
      "Contact & Support": "Kontak & Sipò",
      "Aperçu des Ventes (Mois en cours)": "Rezime Lavant (Mwa sa a)",
      "Revenus Bruts": "Revni Brit",
      "Commandes Totales": "Total Kòmand",
      "Stock Faible": "Estòk Ba",
      "0 produit": "0 pwodui",
      "0 produits": "0 pwodui",
      "À Expédier": "Pou Voye",
      "0 commande": "0 kòmand",
      "0 commandes": "0 kòmand",
      "Clics produits": "Klik pwodui",
      "Solde vendeur": "Balans vandè",
      "Retards livraison": "Livrezon an reta",
      "Livraison de retards": "Livrezon an reta",
      "Retraits": "Retrè",
      "À configurer": "Pou konfigire",
      "À configurer →": "Konfigire →",
      "Gérer ma Boutique": "Jere Boutik mwen",
      "Gérer mon Plan Vendeur": "Jere Plan Vandè mwen",
      "Basculer / Devenir affilié (sans réinscription)": "Pase nan Wòl Afilye (san re-enskri)",
      "Basculer vers Espace Vendeur (sans réinscription)": "Pase nan Espas Vandè (san re-enskri)",
      "Suivi de fiabilité": "Swivi Fyabilite",
      "Suivi des commandes": "Swivi Kòmand yo",
      "Toutes les commandes": "Tout Kòmand yo",
      "Outils de Gestion de la Boutique": "Zouti Jesyon Boutik la",
      "Ajouter un Produit": "Ajoute yon Pwodui",
      "Gestion des Commandes": "Jesyon Kòmand yo",
      "Voir les Commandes": "Wè Kòmand yo",
      "Analyse de Performance": "Analiz Pèfòmans",
      "Mode test · Aucun paiement réel": "Mòd tès · Pa gen peman reyèl",
      "Test de mode · Aucun paiement réel": "Mòd tès · Pa gen peman reyèl",
      "Rechercher dans ma boutique...": "Chèche nan boutik mwen...",
      "Ventes totales": "Total Lavant",
      "Vitrines actives": "Vitrin aktif",
      "Commissions": "Komisyon",
      "Validation des retraits": "Validasyon Retrè yo",
      "Activité récente": "Aktivite resan",
      "Sources de trafic": "Sous trafik",
      "Top vitrines": "Meyè vitrin yo",
      "Évolution des ventes": "Evolisyon lavant",
      "Ventes par catégorie": "Lavant pa kategori",
      "Ajouter un produit": "Ajoute yon pwodui",
      "Générer un rapport": "Jenere yon rapò",
      "Télécharger le rapport": "Telechaje rapò a",
      "Vitrine": "Vitrin",
      "Plans": "Plan yo",
      "Acheter": "Achte",
      "Acheter maintenant": "Achte kounye a",
      "Voir l'offre": "Wè òf la",
      "Gérez vos produits et commandes ici !": "Jere pwodui ak kòmand ou yo isit la!",
      "Rechercher un produit, une catégorie...": "Chèche yon pwodui, yon kategori...",
      "Accueil Marketplace": "Akèy Marketplace",
      "Fonctionnalités": "Fonksyonalite yo",
      "À propos": "Apropo",
      "Livraison & Retours": "Livrezon & Retou",
      "Avis": "Avi kliyan yo",
      "Termes & Conditions": "Kondisyon Itilizasyon",
      "Politique de confidentialité": "Politik Konfidansyalite",
      "Paiements Acceptés": "Peman nou aksepte",
      "Langue": "Lang",
      "Tous droits réservés.": "Tout dwa rezève.",
      "• Vitrines personnalisées": "• Vitrin pèsonalize",
      "• Suivi intelligent des clics": "• Swivi entèlijan sou klik yo",
      "• Assistant IA JEOAH & NEY": "• Asistan IA JEOAH & NEY",
      "Vitrine Centrale des Produits": "Vitrin Santral Pwodui yo",
      "Plans & Abonnements": "Plan & Abònman",
      "Page Paiement (Fygaro, PayPal, MonCash, NatCash)": "Paj Peman (Fygaro, PayPal, MonCash, NatCash)",
      "Contact & Support (Ney IA)": "Kontak & Sipò (Ney IA)",
      "FAQ & Aide": "FAQ & Èd",
      "Rejoindre la Chaîne WhatsApp JEOAH'S": "Antre sou Chèn WhatsApp JEOAH'S",
      "Mon Compte": "Kont Mwen",
      "Messages": "Mesaj yo",
      "Affilié vérifié": "Afilye verifye",
      "Vendeur vérifié": "Vandè verifye",
      "Contacter l'affilié": "Kontakte afilye a",
      "Contacter le vendeur": "Kontakte vandè a",
      "Suivre la boutique": "Swiv boutik la",
      "Boutique suivie": "W ap swiv boutik la",
      "Haïti / International": "Ayiti / Entènasyonal",
      "Répond en général en quelques heures": "An jeneral reponn nan kèk èdtan",
      "Statut boutique": "Estati boutik la",
      "Actif": "Aktif",
      "Actifs": "Aktif",
      "Ventes réelles": "Lavant reyèl",
      "Membre depuis": "Manm depi",
      "Accueil de la boutique": "Akèy boutik la",
      "Tous les produits": "Tout pwodui yo",
      "Produits en vedette": "Pwodui an vedèt",
      "Voir tout →": "Wè tout →",
      "Avis des clients (Noter ★)": "Avi kliyan yo (Bay nòt ★)",
      "Tous": "Tout",
      "Soins du visage": "Swen vizaj",
      "Soins du corps": "Swen kò",
      "Huiles": "Lwil",
      "Savons": "Savon",
      "Autres": "Lòt",
      "Trier par": "Triye pa",
      "Prix croissant": "Pri pi ba pou pi wo",
      "Prix décroissant": "Pri pi wo pou pi ba",
      "À propos de la boutique": "Apropo boutik la",
      "Catégorie": "Kategori",
      "Moyens de contact": "Mwayen kontak",
      "Heures de réponse": "Lè repons",
      "Lun - Sam : 8h00 - 20h00": "Len - Sam : 8è00 - 20è00",
      "Comment ça marche ?": "Kijan sa mache ?",
      "Comment ça marche": "Kijan sa mache",
      "Guide pour acheteurs": "Gid pou achtè yo",
      "Parcourez les produits de la boutique": "Gade pwodui ki nan boutik la",
      "Contactez le vendeur via le chat": "Kontakte vandè a nan mesajri a",
      "Confirmez votre commande et paiement": "Konfime kòmand ou ak peman an",
      "Recevez votre produit directement": "Resevwa pwodui w la dirèkteman",
      "Frais de service JEOAH'S : 3% à la charge de l'acheteur.": "Frè sèvis JEOAH'S : 3% sou kont achtè a.",
      "Espace Vendeur — Gérer ma vitrine": "Espas Vandè — Jere vitrin mwen",
      "Espace Affilié — Gérer ma vitrine": "Espas Afilye — Jere vitrin mwen",
      "Modifier / Personnaliser ma vitrine": "Modifye / Pèsonalize vitrin mwen",
      "Personnaliser ma vitrine": "Pèsonalize vitrin mwen",
      "Personnaliser ma vitrine Vendeur": "Pèsonalize vitrin Vandè mwen",
      "Personnaliser ma vitrine Affilié": "Pèsonalize vitrin Afilye mwen",
      "Tableau de bord Affilié": "Tablo bò Afilye",
      "Tableau de bord Vendeur": "Tablo bò Vandè",
      "Ajouter des produits affiliés": "Ajoute pwodui afilye",
      "Ajouter / Gérer mes produits": "Ajoute / Jere pwodui mwen yo",
      "Ajouter un produit (1-5 photos, slogan, vidéo)": "Ajoute yon pwodui (1-5 foto, eslogan, videyo)",
      "Envoyer mes produits vers la Vitrine Centrale": "Voye pwodui mwen yo sou Vitrin Santral la",
      "Passer à ma Vitrine Vendeur": "Pase sou Vitrin Vandè mwen",
      "Passer à ma Vitrine Affilié": "Pase sou Vitrin Afilye mwen",
      "Comparer": "Konpare",
      "Voir & Acheter": "Gade & Achte",
      "Voir le prix ›": "Wè pri a ›",
      "Voir le prix sur la plateforme": "Wè pri a sou platfòm nan",
      "Bienvenue sur": "Byenveni sou",
      "La place de marché qui connecte les acheteurs aux": "Mache anliy ki konekte achtè yo ak",
      "meilleurs vendeurs": "meyè vandè yo",
      "Frais de service": "Frè sèvis",
      "Seulement 3%": "Sèlman 3%",
      "à la charge de l'acheteur": "sou kont achtè a",
      "Un service simple et transparent pour tous.": "Yon sèvis senp ak transparan pou tout moun.",
      "En savoir plus": "Aprann plis",
      "Achat en toute sécurité": "Achte an sekirite",
      "Paiements sécurisés": "Peman sekirize",
      "Échangez facilement": "Kominike fasil",
      "Messagerie intégrée": "Mesajri entegre",
      "Soutenez le local": "Sipòte pwodiksyon lokal",
      "Achetez local, impact global": "Achte lokal, enpak mondyal",
      "Devenir vendeur": "Vin vandè",
      "Créez votre boutique": "Kreye boutik ou",
      "MonCash, Natcash, etc.": "Fygaro, PayPal, MonCash, NatCash",
      "Centre d'aide": "Sant èd",
      "Réponses à vos questions": "Repons pou kesyon ou yo",
      "Voir toutes les boutiques": "Wè tout boutik yo",
      "Voir toutes les catégories": "Wè tout kategori yo",
      "Mode & Accessoires": "Mòd & Akseswa",
      "Beauté & Soins": "Bote & Swen",
      "Maison & Décoration": "Kay & Dekorasyon",
      "Électronique": "Elektwonik",
      "Téléphones & Tablettes": "Telefòn & Tablèt",
      "Santé & Bien-être": "Sante & Byennèt",
      "Mère & Enfant": "Manman & Timoun",
      "Sports & Loisirs": "Espò & Lwazi",
      "Alimentation & Boissons": "Manje & Bwason",
      "Autres catégories": "Lòt kategori yo",
      "Découvrez les produits en vedette et les offres des boutiques vérifiées.": "Dekouvri pwodui an vedèt ak òf boutik verifye yo.",
      "Devenez vendeur": "Vin vandè",
      "sur JEOAH'S": "sou JEOAH'S",
      "Créez votre boutique en quelques minutes": "Kreye boutik ou nan kèk minit",
      "Gérez vos produits facilement": "Jere pwodui ou yo fasil",
      "Échangez avec des milliers d'acheteurs": "Echanje ak plizyè milye achtè",
      "Développez votre activité à l'international": "Devlope biznis ou nan nivo entènasyonal",
      "Ouvrir ma boutique": "Louvri boutik mwen",
      "Restez informé !": "Rete enfòme !",
      "Recevez nos nouveautés, offres spéciales et conseils directement par email.": "Resevwa nouvote, òf espesyal ak konsèy nou yo dirèkteman pa imèl.",
      "Votre adresse email": "Adrès imèl ou",
      "Produits vérifiés": "Pwodui verifye",
      "Partenaires": "Patnè",
      "Boutiques actives": "Boutik aktif",
      "Sécurisés": "Sekirize",
      "Paiements & Membres": "Peman & Manm",
      "Livraison & Retrait": "Livrezon & Retrè",
      "Partout en Haïti & International": "Toupatou an Ayiti & Entènasyonal",
      "Boutique Vendeur": "Boutik Vandè",
      "Sélection Affilié": "Seleksyon Afilye",
      "Ma Vitrine Affilié": "Vitrin Afilye Mwen",
      "Ma Boutique Vendeur": "Boutik Vandè Mwen",
      "Ma Vitrine JEOAH'S": "Vitrin JEOAH'S Mwen",
      "Bienvenue sur ma vitrine officielle JEOAH'S Market Place.": "Byenveni sou vitrin ofisyèl mwen sou JEOAH'S Market Place.",
      "Bienvenue sur ma vitrine affiliée officielle JEOAH'S Market Place.": "Byenveni sou vitrin afilye ofisyèl mwen sou JEOAH'S Market Place.",
      "Bienvenue sur ma boutique vendeur officielle JEOAH'S Market Place.": "Byenveni sou boutik vandè ofisyèl mwen sou JEOAH'S Market Place.",
      "Découvrez ma sélection d'articles vérifiés et recommandés sur JEOAH'S Market Place.": "Dekouvri seleksyon atik verifye ak rekòmande mwen sou JEOAH'S Market Place.",
      "Ajouter mon image bannière": "Ajoute imaj banyè mwen"
    },
    es: {
      "Tableau de bord": "Panel de control",
      "Tableau de bord 👋": "Panel de control 👋",
      "Espace vendeur": "Espacio Vendedor",
      "Espace Vendeur": "Espacio Vendedor",
      "Espace Affilié": "Espacio Afiliado",
      "Ma Vitrine Personnalisée": "Mi Vitrina Personalizada",
      "Produits": "Productos",
      "Mes Produits": "Mis Productos",
      "Commandes": "Pedidos",
      "Statistiques": "Estadísticas",
      "Paramètres": "Configuración",
      "Vitrines": "Vitrinas",
      "Affiliations": "Afiliados",
      "Utilisateurs": "Usuarios",
      "Vendeurs": "Vendedores",
      "Finances": "Finanzas",
      "Abonnements": "Suscripciones",
      "Rapports": "Informes",
      "Accueil": "Inicio",
      "Vitrine Centrale": "Vitrina Central",
      "Vitrine Affilié": "Vitrina Afiliado",
      "Plans & Tarifs": "Planes y Tarifas",
      "Page Paiement": "Página de Pago",
      "Panier": "Carrito",
      "Contact & Support": "Contacto y Soporte",
      "Aperçu des Ventes (Mois en cours)": "Resumen de Ventas (Mes actual)",
      "Revenus Bruts": "Ingresos Brutos",
      "Commandes Totales": "Pedidos Totales",
      "Stock Faible": "Stock Bajo",
      "0 produit": "0 productos",
      "0 produits": "0 productos",
      "À Expédier": "Por Enviar",
      "0 commande": "0 pedidos",
      "0 commandes": "0 pedidos",
      "Clics produits": "Clics en productos",
      "Solde vendeur": "Saldo vendedor",
      "Retards livraison": "Entregas retrasadas",
      "Livraison de retards": "Entregas retrasadas",
      "Retraits": "Retiros",
      "À configurer": "Por configurar",
      "À configurer →": "Configurar →",
      "Gérer ma Boutique": "Gestionar mi Tienda",
      "Gérer mon Plan Vendeur": "Gestionar mi Plan Vendedor",
      "Basculer / Devenir affilié (sans réinscription)": "Cambiar a Afiliado (sin nuevo registro)",
      "Basculer vers Espace Vendeur (sans réinscription)": "Cambiar a Espacio Vendedor (sin nuevo registro)",
      "Suivi de fiabilité": "Seguimiento de fiabilidad",
      "Suivi des commandes": "Seguimiento de pedidos",
      "Toutes les commandes": "Todos los pedidos",
      "Outils de Gestion de la Boutique": "Herramientas de Gestión de Tienda",
      "Ajouter un Produit": "Añadir un Producto",
      "Gestion des Commandes": "Gestión de Pedidos",
      "Voir les Commandes": "Ver Pedidos",
      "Analyse de Performance": "Análisis de Rendimiento",
      "Mode test · Aucun paiement réel": "Modo prueba · Sin pago real",
      "Test de mode · Aucun paiement réel": "Modo prueba · Sin pago real",
      "Rechercher dans ma boutique...": "Buscar en mi tienda...",
      "Ventes totales": "Ventas totales",
      "Vitrines actives": "Vitrinas activas",
      "Commissions": "Comisiones",
      "Validation des retraits": "Validación de retiros",
      "Activité récente": "Actividad reciente",
      "Sources de trafic": "Fuentes de tráfico",
      "Top vitrines": "Mejores vitrinas",
      "Évolution des ventes": "Evolución de ventas",
      "Ventes par catégorie": "Ventas por categoría",
      "Ajouter un produit": "Añadir producto",
      "Générer un rapport": "Generar informe",
      "Télécharger le rapport": "Descargar informe",
      "Vitrine": "Vitrina",
      "Plans": "Planes",
      "Acheter": "Comprar",
      "Acheter maintenant": "Comprar ahora",
      "Voir l'offre": "Ver oferta",
      "Gérez vos produits et commandes ici !": "¡Gestiona tus productos y pedidos aquí!",
      "Rechercher un produit, une catégorie...": "Buscar un producto, categoría...",
      "Accueil Marketplace": "Inicio Marketplace",
      "Fonctionnalités": "Funciones",
      "À propos": "Acerca de",
      "Livraison & Retours": "Envíos y Devoluciones",
      "Avis": "Reseñas",
      "Termes & Conditions": "Términos y Condiciones",
      "Politique de confidentialité": "Política de privacidad",
      "Paiements Acceptés": "Pagos Aceptados",
      "Langue": "Idioma",
      "Tous droits réservés.": "Todos los derechos reservados.",
      "• Vitrines personnalisées": "• Vitrinas personalizadas",
      "• Suivi intelligent des clics": "• Seguimiento inteligente de clics",
      "• Assistant IA JEOAH & NEY": "• Asistente IA JEOAH y NEY",
      "Vitrine Centrale des Produits": "Vitrina Central de Productos",
      "Plans & Abonnements": "Planes y Suscripciones",
      "Page Paiement (Fygaro, PayPal, MonCash, NatCash)": "Página de Pago (Fygaro, PayPal, MonCash, NatCash)",
      "Contact & Support (Ney IA)": "Contacto y Soporte (Ney IA)",
      "FAQ & Aide": "Preguntas y Ayuda",
      "Rejoindre la Chaîne WhatsApp JEOAH'S": "Unirse al Canal WhatsApp JEOAH'S",
      "Mon Compte": "Mi Cuenta",
      "Messages": "Mensajes",
      "Affilié vérifié": "Afiliado verificado",
      "Vendeur vérifié": "Vendedor verificado",
      "Contacter l'affilié": "Contactar al afiliado",
      "Contacter le vendeur": "Contactar al vendedor",
      "Suivre la boutique": "Seguir tienda",
      "Boutique suivie": "Siguiendo",
      "Haïti / International": "Haití / Internacional",
      "Répond en général en quelques heures": "Suele responder en pocas horas",
      "Statut boutique": "Estado de la tienda",
      "Actif": "Activo",
      "Actifs": "Activos",
      "Ventes réelles": "Ventas reales",
      "Membre depuis": "Miembro desde",
      "Accueil de la boutique": "Inicio de la tienda",
      "Tous les produits": "Todos los productos",
      "Produits en vedette": "Productos destacados",
      "Voir tout →": "Ver todo →",
      "Avis des clients (Noter ★)": "Reseñas de clientes (Calificar ★)",
      "Tous": "Todos",
      "Soins du visage": "Cuidado facial",
      "Soins du corps": "Cuidado corporal",
      "Huiles": "Aceites",
      "Savons": "Jabones",
      "Autres": "Otros",
      "Trier par": "Ordenar por",
      "Prix croissant": "Precio: menor a mayor",
      "Prix décroissant": "Precio: mayor a menor",
      "À propos de la boutique": "Acerca de la tienda",
      "Catégorie": "Categoría",
      "Moyens de contact": "Medios de contacto",
      "Heures de réponse": "Horario de respuesta",
      "Lun - Sam : 8h00 - 20h00": "Lun - Sáb: 8:00 - 20:00",
      "Comment ça marche ?": "¿Cómo funciona?",
      "Comment ça marche": "Cómo funciona",
      "Guide pour acheteurs": "Guía para compradores",
      "Parcourez les produits de la boutique": "Explora los productos de la tienda",
      "Contactez le vendeur via le chat": "Contacta al vendedor por el chat",
      "Confirmez votre commande et paiement": "Confirma tu pedido y pago",
      "Recevez votre produit directement": "Recibe tu producto directamente",
      "Frais de service JEOAH'S : 3% à la charge de l'acheteur.": "Tarifa de servicio JEOAH'S: 3% a cargo del comprador.",
      "Espace Vendeur — Gérer ma vitrine": "Espacio Vendedor — Gestionar mi vitrina",
      "Espace Affilié — Gérer ma vitrine": "Espacio Afiliado — Gestionar mi vitrina",
      "Modifier / Personnaliser ma vitrine": "Editar / Personalizar mi vitrina",
      "Personnaliser ma vitrine": "Personalizar mi vitrina",
      "Personnaliser ma vitrine Vendeur": "Personalizar mi vitrina Vendedor",
      "Personnaliser ma vitrine Affilié": "Personalizar mi vitrina Afiliado",
      "Tableau de bord Affilié": "Panel de Afiliado",
      "Tableau de bord Vendeur": "Panel de Vendedor",
      "Ajouter des produits affiliés": "Añadir productos afiliados",
      "Ajouter / Gérer mes produits": "Añadir / Gestionar mis productos",
      "Ajouter un produit (1-5 photos, slogan, vidéo)": "Añadir un producto (1-5 fotos, eslogan, video)",
      "Envoyer mes produits vers la Vitrine Centrale": "Enviar mis productos a la Vitrina Central",
      "Passer à ma Vitrine Vendeur": "Ir a mi Vitrina Vendedor",
      "Passer à ma Vitrine Affilié": "Ir a mi Vitrina Afiliado",
      "Comparer": "Comparar",
      "Voir & Acheter": "Ver y Comprar",
      "Voir le prix ›": "Ver precio ›",
      "Voir le prix sur la plateforme": "Ver precio en la plataforma",
      "Bienvenue sur": "Bienvenido a",
      "La place de marché qui connecte les acheteurs aux": "El mercado que conecta a los compradores con los",
      "meilleurs vendeurs": "mejores vendedores",
      "Frais de service": "Tarifa de servicio",
      "Seulement 3%": "Solo 3%",
      "à la charge de l'acheteur": "a cargo del comprador",
      "Un service simple et transparent pour tous.": "Un servicio simple y transparente para todos.",
      "En savoir plus": "Saber más",
      "Achat en toute sécurité": "Compra segura",
      "Paiements sécurisés": "Pagos seguros",
      "Échangez facilement": "Chatea fácilmente",
      "Messagerie intégrée": "Mensajería integrada",
      "Soutenez le local": "Apoya lo local",
      "Achetez local, impact global": "Compra local, impacto global",
      "Devenir vendeur": "Ser vendedor",
      "Créez votre boutique": "Crea tu tienda",
      "MonCash, Natcash, etc.": "Fygaro, PayPal, MonCash, NatCash",
      "Centre d'aide": "Centro de ayuda",
      "Réponses à vos questions": "Respuestas a tus preguntas",
      "Voir toutes les boutiques": "Ver todas las tiendas",
      "Voir toutes les catégories": "Ver todas las categorías",
      "Mode & Accessoires": "Moda y Accesorios",
      "Beauté & Soins": "Belleza y Cuidado",
      "Maison & Décoration": "Hogar y Decoración",
      "Électronique": "Electrónica",
      "Téléphones & Tablettes": "Teléfonos y Tabletas",
      "Santé & Bien-être": "Salud y Bienestar",
      "Mère & Enfant": "Madre e Hijo",
      "Sports & Loisirs": "Deportes y Ocio",
      "Alimentation & Boissons": "Alimentos y Bebidas",
      "Autres catégories": "Otras categorías",
      "Découvrez les produits en vedette et les offres des boutiques vérifiées.": "Descubre productos destacados y ofertas de tiendas verificadas.",
      "Devenez vendeur": "Conviértete en vendedor",
      "sur JEOAH'S": "en JEOAH'S",
      "Créez votre boutique en quelques minutes": "Crea tu tienda en pocos minutos",
      "Gérez vos produits facilement": "Gestiona tus productos fácilmente",
      "Échangez avec des milliers d'acheteurs": "Conecta con miles de compradores",
      "Développez votre activité à l'international": "Haz crecer tu negocio internacionalmente",
      "Ouvrir ma boutique": "Abrir mi tienda",
      "Restez informé !": "¡Mantente informado!",
      "Recevez nos nouveautés, offres spéciales et conseils directement par email.": "Recibe novedades, ofertas especiales y consejos por correo.",
      "Votre adresse email": "Tu correo electrónico",
      "Produits vérifiés": "Productos verificados",
      "Partenaires": "Socios",
      "Boutiques actives": "Tiendas activas",
      "Sécurisés": "Seguros",
      "Paiements & Membres": "Pagos y Miembros",
      "Livraison & Retrait": "Envío y Retiro",
      "Partout en Haïti & International": "En todo Haití e Internacional",
      "Boutique Vendeur": "Tienda Vendedor",
      "Sélection Affilié": "Selección Afiliado",
      "Ma Vitrine Affilié": "Mi Vitrina Afiliado",
      "Ma Boutique Vendeur": "Mi Tienda Vendedor",
      "Ma Vitrine JEOAH'S": "Mi Vitrina JEOAH'S",
      "Bienvenue sur ma vitrine officielle JEOAH'S Market Place.": "Bienvenido a mi vitrina oficial en JEOAH'S Market Place.",
      "Bienvenue sur ma vitrine affiliée officielle JEOAH'S Market Place.": "Bienvenido a mi vitrina de afiliado oficial en JEOAH'S Market Place.",
      "Bienvenue sur ma boutique vendeur officielle JEOAH'S Market Place.": "Bienvenido a mi tienda oficial en JEOAH'S Market Place.",
      "Découvrez ma sélection d'articles vérifiés et recommandés sur JEOAH'S Market Place.": "Descubre mi selección de artículos verificados y recomendados en JEOAH'S Market Place.",
      "Ajouter mon image bannière": "Añadir mi imagen de portada"
    },
    zh: {
      "Tableau de bord": "控制面板",
      "Espace vendeur": "卖家中心",
      "Espace Vendeur": "卖家中心",
      "Espace Affilié": "联盟中心",
      "Ma Vitrine Personnalisée": "我的专属定制橱窗",
      "Produits": "商品",
      "Mes Produits": "我的商品",
      "Commandes": "订单",
      "Statistiques": "统计",
      "Paramètres": "设置",
      "Vitrines": "橱窗",
      "Affiliations": "联盟推广",
      "Utilisateurs": "用户",
      "Vendeurs": "卖家",
      "Finances": "财务",
      "Abonnements": "订阅方案",
      "Rapports": "报告",
      "Accueil": "首页",
      "Vitrine Centrale": "中心橱窗",
      "Plans & Tarifs": "方案与价格",
      "Page Paiement": "支付页面",
      "Panier": "购物车",
      "Contact & Support": "联系与支持",
      "Aperçu des Ventes (Mois en cours)": "本月销售概览",
      "Revenus Bruts": "总收入",
      "Commandes Totales": "总订单",
      "Stock Faible": "低库存",
      "À Expédier": "待发货",
      "Retraits": "提现",
      "À configurer": "待配置",
      "À configurer →": "去配置 →",
      "Gérer ma Boutique": "管理我的店铺",
      "Ventes totales": "总销售额",
      "Vitrines actives": "活跃橱窗",
      "Commissions": "佣金",
      "Acheter": "购买",
      "Voir l'offre": "查看优惠"
    }
  };

  function translatePageDom(lang) {
    if (!document.body) return;
    const dict = DOM_PHRASES[lang] || null;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const parentTag = node.parentElement ? node.parentElement.tagName : '';
      if (parentTag === 'SCRIPT' || parentTag === 'STYLE' || parentTag === 'NOSCRIPT') continue;
      if (!originalTextMap.has(node)) {
        originalTextMap.set(node, node.nodeValue);
      }
      const orig = originalTextMap.get(node);
      if (lang === 'fr' || !dict) {
        if (node.nodeValue !== orig) node.nodeValue = orig;
        continue;
      }
      const trimmed = orig.trim();
      if (!trimmed) continue;
      const normalized = trimmed.replace(/\s+/g, ' ');
      let translated = dict[trimmed] || dict[normalized];
      if (!translated && normalized.startsWith('Bienvenue,')) {
        translated = normalized.replace('Bienvenue,', lang === 'en' ? 'Welcome,' : lang === 'ht' ? 'Byenveni,' : lang === 'es' ? 'Bienvenido,' : '欢迎，');
      }
      if (!translated && normalized.startsWith('Plan Vendeur :')) {
        translated = normalized.replace('Plan Vendeur :', lang === 'en' ? 'Seller Plan:' : lang === 'ht' ? 'Plan Vandè :' : lang === 'es' ? 'Plan Vendedor:' : '卖家方案：');
      }
      if (!translated && /^\(\d+\s+avis\)$/i.test(normalized)) {
        const w = lang === 'en' ? 'reviews' : lang === 'ht' ? 'avi' : lang === 'es' ? 'reseñas' : '评价';
        translated = normalized.replace(/avis/i, w);
      }
      if (!translated && /^Comparer\s*\(\d+\)$/i.test(normalized)) {
        const w = lang === 'en' ? 'Compare' : lang === 'ht' ? 'Konpare' : lang === 'es' ? 'Comparar' : '比较';
        translated = normalized.replace(/^Comparer/i, w);
      }
      if (!translated && /^Voir sur\s+/i.test(normalized)) {
        const w = lang === 'en' ? 'View on ' : lang === 'ht' ? 'Wè sou ' : lang === 'es' ? 'Ver en ' : '查看 ';
        translated = normalized.replace(/^Voir sur\s+/i, w);
      }
      if (translated) {
        const lead = (orig.match(/^\s*/) || [''])[0];
        const trail = (orig.match(/\s*$/) || [''])[0];
        node.nodeValue = lead + translated + trail;
      }
    }
    document.querySelectorAll('input[placeholder], textarea[placeholder]').forEach(el => {
      if (!originalAttrMap.has(el)) originalAttrMap.set(el, el.getAttribute('placeholder'));
      const origPh = originalAttrMap.get(el);
      if (lang === 'fr' || !dict) {
        if (origPh !== null) el.setAttribute('placeholder', origPh);
      } else {
        const normPh = String(origPh || '').replace(/\s+/g, ' ').trim();
        const trPh = dict[origPh] || dict[normPh];
        if (trPh) el.setAttribute('placeholder', trPh);
      }
    });
  }

  window.applySiteTranslations = applySiteTranslations;
  window.setSiteLanguage = function (newLang) {
    localStorage.setItem(LANG_KEY, newLang);
    window.dispatchEvent(new CustomEvent('jeoahs-lang-changed', { detail: { lang: newLang } }));
    applySiteTranslations(newLang);
  };
  window.setLang = window.setSiteLanguage;
  window.changeLanguage = window.setSiteLanguage;

  function isHomePage() {
    const p = (window.location.pathname || '/').toLowerCase();
    return p === '/' || p === '/index.html' || p === '/public/index.html';
  }

  function ensureLanguageSelector() {
    // La liste de langue en haut ne doit apparaître que sur la page d'accueil (/index.html).
    // Sur les pages internes, le changement de langue se fait depuis le pied de page (footer).
    if (!isHomePage()) {
      document.querySelectorAll('#site-lang-select').forEach(el => {
        if (!el.closest('footer')) el.remove();
      });
      return;
    }
    if (document.getElementById('site-lang-select')) return;

    const currentLang = getLang();
    const select = document.createElement('select');
    select.id = 'site-lang-select';
    select.setAttribute('aria-label', 'Changer la langue');
    select.style.cssText = 'padding:5px 8px;border:1px solid #cbd5e1;border-radius:8px;font-size:12px;background:#fff;font-weight:700;color:#1e293b;cursor:pointer;outline:none;box-shadow:0 1px 3px rgba(0,0,0,0.06)';

    [['fr', '🇫🇷 FR'], ['ht', '🇭🇹 HT'], ['en', '🇺🇸 EN'], ['es', '🇪🇸 ES'], ['zh', '🇨🇳 中文']].forEach(([val, label]) => {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      if (val === currentLang) opt.selected = true;
      select.appendChild(opt);
    });

    select.addEventListener('change', () => {
      window.setSiteLanguage(select.value);
    });

    const nav = document.querySelector('header nav') || document.querySelector('header');
    if (nav) {
      const wrapper = document.createElement('div');
      wrapper.className = 'inline-flex items-center ml-2';
      wrapper.appendChild(select);
      nav.appendChild(wrapper);
    }
  }

  function loadSharedFooter() {
    if (document.querySelector('footer')) return;

    const footerTarget = document.getElementById('footer-container') || document.createElement('div');
    if (!footerTarget.id) {
      footerTarget.id = 'footer-container';
      document.body.appendChild(footerTarget);
    }

    fetch('/public/footer.html')
      .then(response => {
        if (!response.ok) throw new Error('Pied de page JEOAH indisponible');
        return response.text();
      })
      .then(html => {
        footerTarget.innerHTML = html;
        applySiteTranslations(getLang());
      })
      .catch(error => console.warn(error.message));
  }

  function loadJeoahWidget() {
    if (document.getElementById('jeoah-widget') || document.getElementById('jeoah-widget-loader')) return;

    const loader = document.createElement('div');
    loader.id = 'jeoah-widget-loader';
    document.body.appendChild(loader);

    fetch('/jeoah-widget.html?v=' + Date.now())
      .then(response => {
        if (!response.ok) throw new Error('Widget JEOAH indisponible');
        return response.text();
      })
      .then(html => {
        loader.innerHTML = html;
        loader.querySelectorAll('script').forEach(script => {
          const executable = document.createElement('script');
          executable.textContent = script.textContent;
          document.body.appendChild(executable);
          script.remove();
        });
        setTimeout(() => {
          if (typeof window.applyJeoahLanguage === 'function') {
            window.applyJeoahLanguage(getLang());
          }
        }, 120);
      })
      .catch(error => console.warn(error.message));
  }

  let domObserverTimer = null;
  let isApplyingTranslation = false;

  function init() {
    ensureLanguageSelector();
    loadSharedFooter();
    loadJeoahWidget();
    applySiteTranslations(getLang());

    if (document.body && 'MutationObserver' in window) {
      const obs = new MutationObserver(() => {
        if (isApplyingTranslation) return;
        if (domObserverTimer) clearTimeout(domObserverTimer);
        domObserverTimer = setTimeout(() => {
          isApplyingTranslation = true;
          try {
            const curLang = getLang();
            ensureLanguageSelector();
            applyDataTranslations(curLang);
            translatePageDom(curLang);
          } finally {
            isApplyingTranslation = false;
          }
        }, 120);
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }

    window.addEventListener('jeoahs-lang-changed', e => {
      if (e && e.detail && e.detail.lang) {
        applySiteTranslations(e.detail.lang);
      }
    });

    window.addEventListener('storage', e => {
      if (e.key === LANG_KEY && e.newValue) {
        applySiteTranslations(e.newValue);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();