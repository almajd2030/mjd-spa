/* =========================================================================
   MJD SPA v2 — منطق المتجر (بدون مكتبات خارجية)
   باكدجات، أحجام ومتغيرات بسعر لكل واحد، الأكثر مبيعاً، عرض ٢+١،
   شحن ثابت ومجاني فوق حد، دفع عند الاستلام، وطلب على واتساب.
   عربي/إنجليزي عبر MJD_I18N.
   ========================================================================= */
(function () {
  "use strict";

  var C = window.STORE_CONFIG || {};
  var CART_KEY = C.storageKey || "mjd_cart_v2";
  var I = window.MJD_I18N || { t: function (s) { return s; }, catName: function (i, f) { return f || i; }, set: function () { }, lang: function () { return "ar"; } };
  function t(s) { return I.t(s); }

  /* ------------------------------- أدوات عامة ------------------------------ */

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }

  function norm(s) {
    return String(s == null ? "" : s).toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
      .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
      .replace(/\u0649/g, "\u064A").replace(/\u0626/g, "\u064A")
      .replace(/\u0624/g, "\u0648").replace(/\u0629/g, "\u0647")
      .replace(/\u0640/g, "")
      .replace(/[^\w\u0600-\u06FF\s-]/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  function money(v) {
    var d = (C.currency && C.currency.decimals) || 3;
    var n = Number(v);
    if (!isFinite(n)) return "";
    return n.toFixed(d) + " " + (I.lang() === "en" ? "OMR" : ((C.currency && C.currency.label) || ""));
  }

  function num(key, fallback) {
    var v = Number(remote[key]);
    return isFinite(v) ? v : fallback;
  }

  function pName(p) { return I.lang() === "en" ? (p.nameEn || p.name) : p.name; }
  function nameDir(v) { return /^[A-Za-z0-9]/.test(String(v || "").trim()) ? "ltr" : "rtl"; }
  function pDesc(p) { return I.lang() === "en" ? (p.nameEn || p.name) : (p.description || ""); }
  function cName(id) { var c = catById[id]; return I.catName(id, c ? c.name : id); }

  var TYPE_LABEL = { consumable: "مستهلكات", backbar: "استخدام داخلي", tool: "أداة / جهاز", retail: "يُباع للعميل" };
  var AUD_LABEL = { salon: "للصالونات", individual: "للأفراد", both: "للصالونات والأفراد" };
  var STOCK_LABEL = { in: "متوفر", low: "كمية محدودة", out: "غير متوفر" };
  var TYPE_EN = { consumable: "Consumables", backbar: "Back-bar", tool: "Tool / device", retail: "Retail" };
  var AUD_EN = { salon: "Salons", individual: "Individuals", both: "Salons & individuals" };
  var STOCK_EN = { in: "In stock", low: "Low stock", out: "Out of stock" };

  function typeLabel(v) { return I.lang() === "en" ? (TYPE_EN[v] || "") : (TYPE_LABEL[v] || ""); }
  function audLabel(v) { return I.lang() === "en" ? (AUD_EN[v] || "") : (AUD_LABEL[v] || ""); }
  function stockLabel(v) { return I.lang() === "en" ? (STOCK_EN[v] || "In stock") : (STOCK_LABEL[v] || "متوفر"); }

  /* --------------------------------- أيقونات -------------------------------- */

  var ICONS = {
    hair: '<path d="M4 8h9a4 4 0 0 1 0 8H7"/><path d="M4 12h12"/><path d="M17 4l3 3-3 3"/>',
    shave: '<path d="M7 4h6v6H7z"/><path d="M10 10v10"/><path d="M15 4h4l-2 6"/>',
    nails: '<path d="M9 9h6v11H9z"/><path d="M10 9V6a2 2 0 0 1 4 0v3"/><path d="M9 14h6"/>',
    skin: '<path d="M12 4c3 4 5 6 5 9a5 5 0 0 1-10 0c0-3 2-5 5-9z"/>',
    wax: '<path d="M12 3c2 3 3 5 3 7a3 3 0 0 1-6 0c0-2 1-4 3-7z"/><path d="M6 17h12l-2 4H8z"/>',
    lashes: '<path d="M3 13s3.6-4 9-4 9 4 9 4-3.6 4-9 4-9-4-9-4z"/><circle cx="12" cy="13" r="2"/>',
    spa: '<path d="M12 20c0-5 3-9 8-10-1 6-4 9-8 10z"/><path d="M12 20C12 15 9 11 4 10c1 6 4 9 8 10z"/>',
    tools: '<path d="M5 8h7v8H5z"/><path d="M12 10h3a3 3 0 0 1 0 6h-3"/><path d="M5 8l-2-2h6z"/>',
    hygiene: '<path d="M6 7h12v13H6z"/><path d="M9 7V4h6v3"/><path d="M9 12h6"/>',
    retail: '<path d="M6 8h12l-1 12H7z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    cart: '<path d="M4 5h2l2.2 10.2A2 2 0 0 0 10.2 17h7.9a2 2 0 0 0 2-1.6L21.5 8H7"/><circle cx="10.5" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4"/><path d="M12 12v8"/>',
    truck: '<path d="M3 7h11v8H3z"/><path d="M14 10h4l3 3v2h-7z"/><circle cx="7" cy="17" r="1.6"/><circle cx="17" cy="17" r="1.6"/>',
    cash: '<rect x="3" y="7" width="18" height="10" rx="2"/><circle cx="12" cy="12" r="2.4"/>',
    gift: '<path d="M4 10h16v9H4z"/><path d="M4 10V7h16v3"/><path d="M12 10v9"/><path d="M12 7c-3 0-4-3-2-4s3 2 2 4c1-2 1-4 3-4s1 4-1 4"/>',
    star: '<path d="m12 4 2.4 5 5.6.8-4 4 1 5.6-5-2.7-5 2.7 1-5.6-4-4 5.6-.8z"/>'
  };

  function icon(key, cls) {
    return '<svg class="' + (cls || "i") + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[key] || ICONS.box) + "</svg>";
  }

  /* --------------------------------- الحالة --------------------------------- */

  var catalog = { meta: {}, categories: [], products: [] };
  var byId = {};
  var catById = {};
  var cart = loadCart();
  var toastTimer = null;
  var lastHash = null;
  var remote = {};
  var pickedVariant = {};   // اختيار الحجم الحالي لكل منتج

  function loadCart() {
    try {
      var raw = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.filter(function (l) { return l && l.id; }).map(function (l) {
        return { id: String(l.id), vid: l.vid ? String(l.vid) : "", qty: Math.max(1, parseInt(l.qty, 10) || 1) };
      });
    } catch (e) { return []; }
  }

  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) { }
    paintCartCount();
  }

  function cartCount() { return cart.reduce(function (n, l) { return n + l.qty; }, 0); }

  function variantOf(p, vid) {
    if (!p.variants || !vid) return null;
    for (var i = 0; i < p.variants.length; i++) if (String(p.variants[i].id) === String(vid)) return p.variants[i];
    return null;
  }

  function unitPrice(p, vid) {
    var v = variantOf(p, vid);
    return Number(v && v.price != null ? v.price : p.price) || 0;
  }

  function offerOn(p) {
    return String(remote.offer_b2g1_all) === "true" || p.offer_b2g1 === true;
  }

  function cartLines() {
    return cart.map(function (l) {
      var p = byId[l.id];
      if (!p) return null;
      var v = variantOf(p, l.vid);
      var unit = unitPrice(p, l.vid);
      var offer = offerOn(p);
      var free = offer ? Math.floor(l.qty / 3) : 0;
      return {
        product: p, variant: v, vid: l.vid, qty: l.qty,
        unit: unit, free: free, charge: l.qty - free,
        lineTotal: unit * (l.qty - free), offer: offer
      };
    }).filter(Boolean);
  }

  function subtotal() {
    return cartLines().reduce(function (s, l) { return s + l.lineTotal; }, 0);
  }

  var DEFAULT_ZONES = [
    { id: "buraimi", name: "البريمي والمناطق المجاورة", nameEn: "Al Buraimi & nearby", fee: 1.0, eta: "من 24 إلى 72 ساعة", etaEn: "24–72 hours" },
    { id: "north", name: "شمال الباطنة والظاهرة", nameEn: "North Batinah & Dhahirah", fee: 2.0, eta: "من 24 إلى 72 ساعة", etaEn: "24–72 hours" },
    { id: "muscat", name: "مسقط والداخلية والشرقية", nameEn: "Muscat, Dakhiliyah & Sharqiyah", fee: 2.5, eta: "من 24 إلى 72 ساعة", etaEn: "24–72 hours" },
    { id: "far", name: "ظفار والوسطى ومسندم", nameEn: "Dhofar, Wusta & Musandam", fee: 3.5, eta: "من 24 إلى 72 ساعة", etaEn: "24–72 hours" }
  ];

  function zones() {
    var raw = remote.delivery_zones;
    if (!raw) return DEFAULT_ZONES;
    try {
      var arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length) {
        return arr.map(function (z) {
          return {
            id: String(z.id), name: z.name || "", nameEn: z.nameEn || z.name || "",
            fee: Number(z.fee) || 0, eta: z.eta || "", etaEn: z.etaEn || z.eta || ""
          };
        });
      }
    } catch (e) { }
    return DEFAULT_ZONES;
  }

  function zoneLabel(z) { return I.lang() === "en" ? z.nameEn : z.name; }
  function deliveryPromise() {
    var note = remote.delivery_note;
    if (I.lang() === "en") return "24–72 hours inside Oman";
    return note && note.indexOf("24") >= 0 ? note : "من 24 إلى 72 ساعة داخل سلطنة عُمان";
  }

  function zoneEta() { return deliveryPromise(); }

  function currentZone() {
    var list = zones();
    var id = "";
    try { id = localStorage.getItem("mjd_zone_v1") || ""; } catch (e) { }
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[0];
  }

  function setZone(id) {
    try { localStorage.setItem("mjd_zone_v1", id); } catch (e) { }
  }

  function shippingFee() {
    var sub = subtotal();
    if (sub <= 0) return 0;
    var over = num("free_shipping_over", 15);
    if (over > 0 && sub >= over) return 0;
    return Number(currentZone().fee) || 0;
  }

  function cartTotal() { return subtotal() + shippingFee(); }

  function addToCart(id, qty, vid) {
    var p = byId[id];
    if (!p) return;
    var line = cart.find(function (l) { return l.id === id && (l.vid || "") === (vid || ""); });
    if (line) line.qty += qty || 1;
    else cart.push({ id: id, vid: vid || "", qty: qty || 1 });
    saveCart();
    showToast(t("أُضيف إلى السلة: ") + pName(p));
  }

  function setQty(idx, qty) {
    var line = cart[idx];
    if (!line) return;
    line.qty = Math.max(0, qty);
    if (line.qty === 0) cart = cart.filter(function (_, i) { return i !== idx; });
    saveCart();
    render();
  }

  function removeLine(idx) {
    cart = cart.filter(function (_, i) { return i !== idx; });
    saveCart();
    render();
  }

  function paintCartCount() {
    var badge = document.getElementById("cartCount");
    if (!badge) return;
    var n = cartCount();
    badge.textContent = n > 99 ? "99+" : String(n);
    badge.hidden = n === 0;
  }

  function showToast(msg) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2200);
  }

  /* --------------------------------- الأسعار -------------------------------- */

  function priceHtml(p, vid) {
    if (!C.showPrices) return '<span class="price price--muted">' + (I.lang() === "en" ? "Price on request" : "السعر عند الطلب") + "</span>";
    return '<span class="price">' + esc(money(unitPrice(p, vid))) + "</span>";
  }

  function badgeHtml(p) {
    if (p.badge === "best") return '<span class="p-card__flag p-card__flag--best">' + esc(t("الأكثر مبيعاً")) + "</span>";
    if (p.is_bundle) return '<span class="p-card__flag p-card__flag--bundle">' + esc(t("باكدج")) + "</span>";
    return "";
  }

  /* --------------------------------- البطاقات ------------------------------- */

  function productCard(p) {
    var cat = catById[p.category];
    var vids = (p.variants || []).map(function (v) { return v.price; }).filter(function (x) { return x != null; });
    var fromPrice = vids.length ? Math.min.apply(null, vids) : null;
    var priceBlock = fromPrice != null && fromPrice !== Number(p.price)
      ? '<span class="price"><span class="price__from">' + (I.lang() === "en" ? "from " : "من ") + "</span>" + esc(money(fromPrice)) + "</span>"
      : priceHtml(p, "");
    return (
      '<article class="p-card">' +
        '<a class="p-card__art" href="#/p/' + encodeURIComponent(p.id) + '" aria-label="' + esc(pName(p)) + '">' +
          (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(pName(p)) + '" loading="lazy" decoding="async">' : icon(p.category)) +
          badgeHtml(p) +
        "</a>" +
        '<div class="p-card__body">' +
          '<span class="p-card__cat">' + esc(cName(p.category)) + "</span>" +
          '<a class="p-card__name" dir="' + nameDir(pName(p)) + '" href="#/p/' + encodeURIComponent(p.id) + '">' + esc(pName(p)) + "</a>" +
          '<span class="p-card__meta">' + esc((p.variants && p.variants.length) ? ((p.variants.length + " ") + (I.lang() === "en" ? "sizes" : "أحجام")) : (p.size || "")) + "</span>" +
          '<div class="p-card__foot">' + priceBlock +
            '<button class="add-btn" type="button" data-action="add" data-id="' + esc(p.id) + '" aria-label="' + esc(t("أضف إلى السلة")) + ': ' + esc(pName(p)) + '">' +
              '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="width:18px;height:18px">' + ICONS.plus + "</svg>" +
            "</button>" +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function grid(products) {
    if (!products.length) {
      return '<div class="empty"><h2>' + esc(t("لا توجد منتجات هنا بعد")) + "</h2><p>" + esc(t("جرّب فئة أخرى أو ابحث باسم المنتج.")) + "</p>" +
        '<a class="btn btn--ghost" href="#/c">' + esc(t("تصفّح الفئات")) + "</a></div>";
    }
    return '<div class="product-grid">' + products.map(productCard).join("") + "</div>";
  }

  function liveCategories() {
    return catalog.categories.filter(function (c) {
      return catalog.products.some(function (p) { return p.category === c.id; });
    });
  }

  function categoryCard(cat) {
    var n = catalog.products.filter(function (p) { return p.category === cat.id; }).length;
    return (
      '<a class="cat-card" href="#/c/' + encodeURIComponent(cat.id) + '">' +
        '<span class="cat-card__icon">' + icon(cat.icon || cat.id) + "</span>" +
        '<span><span class="cat-card__name">' + esc(cName(cat.id)) + "</span>" +
        '<span class="cat-card__count">' + n + " " + esc(t("منتج")) + "</span></span>" +
      "</a>"
    );
  }

  /* --------------------------------- الرئيسية ------------------------------- */

  function trustStrip() {
    var fee = num("shipping_fee", 1.5), over = num("free_shipping_over", 15);
    var z = currentZone();
    var items = [
      { icon: "truck", text: (I.lang() === "en" ? "From Al Buraimi · 24–72 hours" : "من البريمي · من 24 إلى 72 ساعة") },
      { icon: "cash", text: t("الدفع عند الاستلام") },
      { icon: "box", text: over > 0 ? (t("شحن مجاني للطلبات فوق") + " " + money(over)) : (t("الشحن") + " " + money(fee)) }
    ];
    return '<div class="trust">' + items.map(function (i) {
      return '<div class="trust__item"><span class="trust__icon">' + icon(i.icon) + "</span><span>" + esc(i.text) + "</span></div>";
    }).join("") + "</div>";
  }

  function heroSection() {
    var over = num("free_shipping_over", 25);
    var offer = remote.offer_b2g1_all === "true" || catalog.products.some(function (p) { return p.offer_b2g1; });
    var L = I.lang() === "en";
    return '<section class="hero">' +
      '<div class="hero__copy">' +
        (offer ? '<span class="hero__pill">' + esc(L ? "Limited offer" : "عرض محدود") + " ✦</span>" : "") +
        "<h1>" + esc(L ? "Buy 2 and the third is a gift" : "اشتري ٢ والتالت هدية") + "</h1>" +
        "<p>" + esc(L
          ? "Cosmetics and salon supplies in Oman, shipped from Al Buraimi. Cash on delivery, free shipping over " + money(over) + "."
          : "مستحضرات تجميل ومستلزمات صالونات في سلطنة عُمان، من البريمي. الدفع عند الاستلام، وشحن مجاني فوق " + money(over) + ".") + "</p>" +
        '<form class="hero-form" role="search" id="heroSearch">' +
          '<label class="sr-only" for="heroSearchInput">' + esc(t("ابحث في المتجر")) + "</label>" +
          '<input id="heroSearchInput" type="search" name="q" placeholder="' + esc(t("ابحث عن منتج أو فئة")) + '" autocomplete="off" enterkeyhint="search">' +
          '<button class="btn" type="submit">' + esc(t("ابحث")) + "</button>" +
        "</form>" +
        '<div class="hero__cta">' +
          '<a class="btn" href="#/c">' + esc(L ? "Shop the offer" : "تسوّق العرض") + "</a>" +
          '<span class="hero__chip">' + icon("truck") + esc(L ? "24–72 hours" : "من 24 إلى 72 ساعة") + "</span>" +
        "</div>" +
      "</div>" +
      '<div class="hero__art">' + icon("gift") + '<span class="hero__stamp">2+1</span></div>' +
    "</section>";
  }

  function categoryCircles() {
    var list = liveCategories().slice(0, 8);
    return '<section class="section"><div class="section-head"><h2>' + esc(t("الفئات")) + '</h2><a href="#/c">' + esc(t("كل الفئات")) + "</a></div>" +
      '<div class="circles">' + list.map(function (c) {
        var n = catalog.products.filter(function (p) { return p.category === c.id; }).length;
        return '<a class="circle" href="#/c/' + encodeURIComponent(c.id) + '">' +
          '<span class="circle__icon">' + icon(c.icon || c.id) + "</span>" +
          '<span class="circle__name">' + esc(cName(c.id)) + "</span>" +
          '<span class="circle__count">' + n + "</span></a>";
      }).join("") + "</div></section>";
  }

  function offersSection() {
    var bundles = catalog.products.filter(function (p) { return p.is_bundle; }).slice(0, 4);
    if (!bundles.length) return "";
    return '<section class="section section--tint"><div class="section-head"><h2>' + esc(I.lang() === "en" ? "MJD offers" : "عروض MJD") +
      '</h2><a href="#/c">' + esc(t("عرض الكل")) + "</a></div>" +
      '<p class="section-sub">' + esc(I.lang() === "en" ? "Bundles at one price — the gift and the saving are ours." : "باكدجات بسعر واحد — الهدية والتوفير علينا.") + "</p>" +
      '<div class="offer-grid">' + bundles.map(function (p) {
        var items = (p.bundle_items || []).length;
        return '<a class="offer-card" href="#/p/' + encodeURIComponent(p.id) + '">' +
          '<span class="offer-card__tag">' + esc(t("باكدج")) + "</span>" +
          '<div class="offer-card__art">' + (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy">' : icon(p.category)) + "</div>" +
          '<h3>' + esc(pName(p)) + "</h3>" +
          '<p class="offer-card__meta">' + items + " " + esc(I.lang() === "en" ? "items" : "قطع") + " · " + esc(money(p.price)) + "</p>" +
        "</a>";
      }).join("") + "</div></section>";
  }

  function whySection() {
    var L = I.lang() === "en";
    var rows = L ? [
      ["Shipped from Al Buraimi", "Local stock, packed and sent from Al Buraimi governorate."],
      ["Cash on delivery", "No card needed. Pay the courier when the order arrives."],
      ["24–72 hours", "Honest timing for every governorate, shown before you send."],
      ["Salon and home", "Bulk sizes for salons, personal sizes for home."]
    ] : [
      ["من البريمي", "بضاعة محلية تُحزم وتُشحن من محافظة البريمي."],
      ["الدفع عند الاستلام", "مفيش بطاقة. تدفع للمندوب لما الطلب يوصل."],
      ["من 24 إلى 72 ساعة", "مدة حقيقية لكل محافظة، بتظهر قبل ما تبعت الطلب."],
      ["للصالونات والبيت", "أحجام كبيرة للصالونات وأحجام شخصية للبيت."]
    ];
    return '<section class="section section--tint"><div class="section-head"><h2>' + esc(L ? "Why MJD" : "لماذا MJD") + "</h2></div>" +
      '<div class="why">' + rows.map(function (r) {
        return '<div class="why__item"><h3>' + esc(r[0]) + "</h3><p>" + esc(r[1]) + "</p></div>";
      }).join("") + "</div></section>";
  }

  function faqSection() {
    var L = I.lang() === "en";
    var rows = L ? [
      ["When will my order arrive?", "Delivery takes 24 to 72 hours inside Oman, depending on the governorate."],
      ["How do I pay?", "Cash on delivery. No card and no online payment needed."],
      ["Where do you ship from?", "From Al Buraimi governorate, on the UAE border."],
      ["Can I return an item?", "Yes, within 3 days for unopened products."],
      ["How do I place an order?", "Add what you want to the cart, then send the order on WhatsApp."]
    ] : [
      ["متى يوصل طلبي؟", "التوصيل من 24 إلى 72 ساعة داخل سلطنة عُمان، حسب المحافظة."],
      ["كيف أدفع؟", "الدفع عند الاستلام. مفيش بطاقة ولا دفع أونلاين."],
      ["من وين تشحنون؟", "من محافظة البريمي، على الحدود مع الإمارات."],
      ["أقدر أرجّع منتج؟", "أيوه، خلال 3 أيام للمنتجات غير المفتوحة."],
      ["كيف أطلب؟", "أضف اللي عايزه للسلة، وبعدها أرسل الطلب على واتساب."]
    ];
    return '<section class="section"><div class="section-head"><h2>' + esc(L ? "Questions people ask" : "أسئلة يسألها الجميع") + "</h2></div>" +
      '<div class="faq">' + rows.map(function (r, i) {
        return '<details class="faq__item"' + (i === 0 ? " open" : "") + "><summary>" + esc(r[0]) + "</summary><p>" + esc(r[1]) + "</p></details>";
      }).join("") + "</div></section>";
  }

  function shipStrip() {
    var L = I.lang() === "en";
    var over = num("free_shipping_over", 25);
    return '<section class="ship-strip">' +
      '<div class="ship-strip__item">' + icon("truck") + "<span>" + esc(L ? "From Al Buraimi · 24–72 hours" : "من البريمي · من 24 إلى 72 ساعة") + "</span></div>" +
      '<div class="ship-strip__item">' + icon("cash") + "<span>" + esc(t("الدفع عند الاستلام")) + "</span></div>" +
      '<div class="ship-strip__item">' + icon("box") + "<span>" + esc(L ? "Free shipping over " : "شحن مجاني فوق ") + esc(money(over)) + "</span></div>" +
    "</section>";
  }

  function renderHome() {
    var best = catalog.products.filter(function (p) { return p.badge === "best" && !p.is_bundle; }).slice(0, 8);
    var featured = catalog.products.filter(function (p) { return !p.is_bundle; }).slice(0, 8);
    var list = best.length ? best : featured;
    return (
      '<div class="wrap">' +
        heroSection() +
        categoryCircles() +
        offersSection() +
        '<section class="section"><div class="section-head"><h2>' + esc(t("الأكثر مبيعاً")) + '</h2><a href="#/c">' + esc(t("عرض الكل")) + "</a></div>" + grid(list) + "</section>" +
        shipStrip() +
        whySection() +
        '<section class="section"><div class="section-head"><h2>' + esc(t("منتجات في الكتالوج")) + '</h2><a href="#/c">' + esc(t("عرض الكل")) + "</a></div>" + grid(featured) + "</section>" +
        faqSection() +
      "</div>"
    );
  }

  /* ---------------------------------- الفئات -------------------------------- */

  function renderCategories(params) {
    var aud = params.aud || "";
    var list = catalog.products.filter(function (p) { return !aud || p.audience === aud || p.audience === "both"; });
    return (
      '<div class="wrap">' +
        '<section class="page-banner"><nav class="crumbs crumbs--onbanner"><a href="#/">' + esc(t("الرئيسية")) + '</a><span aria-hidden="true">/</span><span>' + esc(t("الفئات")) + "</span></nav>" +
        "<h1>" + esc(t("كل الفئات")) + "</h1><p>" + list.length + " " + esc(t("منتج")) + " · " + esc(I.lang() === "en" ? "shipped from Al Buraimi" : "من البريمي، سلطنة عُمان") + "</p></section>" +
        '<div class="cat-grid">' + liveCategories().map(categoryCard).join("") + "</div>" +
      "</div>"
    );
  }

  function renderCategory(catId, params) {
    var cat = catById[catId];
    var list = catalog.products.filter(function (p) { return p.category === catId; });
    if (params.aud) list = list.filter(function (p) { return p.audience === params.aud || p.audience === "both"; });
    if (params.type) list = list.filter(function (p) { return p.type === params.type; });
    if (params.q) {
      var q = norm(params.q);
      list = list.filter(function (p) { return norm(p.name + " " + p.nameEn + " " + (p.tags || []).join(" ")).indexOf(q) >= 0; });
    }
    list = sortProducts(list, params.sort);

    var base = "#/c/" + encodeURIComponent(catId);
    function chip(label, key, value, active) {
      var q2 = Object.assign({}, params);
      if (active) delete q2[key]; else q2[key] = value;
      var qs = Object.keys(q2).filter(function (k) { return q2[k]; })
        .map(function (k) { return k + "=" + encodeURIComponent(q2[k]); }).join("&");
      return '<a class="chip' + (active ? " is-active" : "") + '" href="' + base + (qs ? "?" + qs : "") +
        '" aria-pressed="' + (active ? "true" : "false") + '">' + esc(label) + "</a>";
    }

    return (
      '<div class="wrap">' +
        '<section class="page-banner">' +
          '<nav class="crumbs crumbs--onbanner"><a href="#/">' + esc(t("الرئيسية")) + '</a><span aria-hidden="true">/</span>' +
            '<a href="#/c">' + esc(t("الفئات")) + '</a><span aria-hidden="true">/</span><span>' + esc(cName(catId)) + "</span></nav>" +
          "<h1>" + esc(cName(catId)) + "</h1>" +
          "<p>" + esc(cat && cat.note && I.lang() !== "en" ? cat.note : (I.lang() === "en" ? "" : "منتجات هذه الفئة من البريمي، والدفع عند الاستلام.")) + "</p>" +
        "</section>" +
        '<div class="chip-row">' +
          chip(t("الكل"), "type", "", !params.type) +
          chip(t("مستهلكات"), "type", "consumable", params.type === "consumable") +
          chip(t("أدوات وأجهزة"), "type", "tool", params.type === "tool") +
          chip(t("يُباع للعميل"), "type", "retail", params.type === "retail") +
          chip(t("للصالونات"), "aud", "salon", params.aud === "salon") +
          chip(t("للأفراد"), "aud", "individual", params.aud === "individual") +
        "</div>" +
        '<div class="toolbar">' +
          '<span class="toolbar__count">' + list.length + " " + esc(t("منتج")) + "</span>" +
          '<label class="sr-only" for="sortSel">' + esc(t("ترتيب")) + "</label>" +
          '<select class="select" id="sortSel" data-action="sort">' +
            '<option value=""' + (!params.sort ? " selected" : "") + ">" + esc(t("الترتيب الافتراضي")) + "</option>" +
            '<option value="price-asc"' + (params.sort === "price-asc" ? " selected" : "") + ">" + esc(t("الأقل سعرًا")) + "</option>" +
            '<option value="price-desc"' + (params.sort === "price-desc" ? " selected" : "") + ">" + esc(t("الأعلى سعرًا")) + "</option>" +
            '<option value="name"' + (params.sort === "name" ? " selected" : "") + ">" + esc(t("أبجديًا")) + "</option>" +
          "</select>" +
        "</div>" +
        grid(list) +
      "</div>"
    );
  }

  function sortProducts(list, sort) {
    var out = list.slice();
    if (sort === "price-asc") out.sort(function (a, b) { return (a.price || 0) - (b.price || 0); });
    else if (sort === "price-desc") out.sort(function (a, b) { return (b.price || 0) - (a.price || 0); });
    else if (sort === "name") out.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), "ar"); });
    return out;
  }

  /* ------------------------------- صفحة منتج -------------------------------- */

  function renderProduct(id) {
    var p = byId[id];
    if (!p) {
      return '<div class="wrap"><div class="empty"><h2>' + esc(t("المنتج غير موجود")) + "</h2><p>" + esc(t("ربما تغيّر رابط المنتج أو استُبدل ملف الكتالوج.")) + '</p><a class="btn" href="#/c">' + esc(t("تصفّح الفئات")) + "</a></div></div>";
    }
    var related = catalog.products.filter(function (x) { return x.category === p.category && x.id !== p.id; }).slice(0, 4);
    var stockCls = p.stock === "out" ? "badge--out" : p.stock === "low" ? "badge--warn" : "badge--ok";
    var variants = p.variants || [];
    var vid = pickedVariant[p.id] || (variants[0] ? variants[0].id : "");
    var unit = unitPrice(p, vid);
    var bundleItems = (p.bundle_items || []).map(function (it) {
      var bp = byId[it.id];
      return bp ? { p: bp, qty: it.qty || 1 } : null;
    }).filter(Boolean);
    var worth = bundleItems.reduce(function (s, it) { return s + (Number(it.p.price) || 0) * it.qty; }, 0);
    var save = p.is_bundle && worth > unit ? worth - unit : 0;

    var variantHtml = variants.length ? (
      '<div class="field"><span class="field__label">' + esc(t("اختر الحجم")) + '</span><div class="chip-row chip-row--wrap">' +
      variants.map(function (v) {
        var active = String(v.id) === String(vid);
        return '<button type="button" class="chip chip--variant' + (active ? " is-active" : "") + '" data-action="variant" data-id="' + esc(p.id) + '" data-vid="' + esc(v.id) + '" aria-pressed="' + active + '">' +
          esc(I.lang() === "en" ? (v.labelEn || v.label) : v.label) +
          (v.price != null ? " · " + esc(money(v.price)) : "") + "</button>";
      }).join("") + "</div></div>"
    ) : "";

    var bundleHtml = p.is_bundle ? (
      '<div class="bundle-box"><h3>' + esc(t("محتويات الباكدج")) + "</h3><ul>" +
        bundleItems.map(function (it) { return "<li>" + esc(pName(it.p)) + " × " + it.qty + "</li>"; }).join("") +
        "</ul>" + (save > 0 ? '<p class="bundle-save">' + esc(t("وفّر")) + " " + esc(money(save)) + "</p>" : "") +
      "</div>"
    ) : "";

    return (
      '<div class="wrap">' +
        '<nav class="crumbs"><a href="#/">' + esc(t("الرئيسية")) + '</a><span aria-hidden="true">/</span>' +
          '<a href="#/c/' + encodeURIComponent(p.category) + '">' + esc(cName(p.category)) + "</a>" +
          '<span aria-hidden="true">/</span><span>' + esc(pName(p)) + "</span></nav>" +
        '<div class="product">' +
          '<div class="product__art">' +
            (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(pName(p)) + '" decoding="async">' : icon(p.category)) +
            badgeHtml(p) +
          "</div>" +
          "<div>" +
            "<h1 dir=\"" + nameDir(pName(p)) + "\">" + esc(pName(p)) + "</h1>" +
            '<p class="product__sku">' + esc(t("رمز المنتج: ")) + esc(p.sku || p.id) + "</p>" +
            '<div class="badges">' +
              '<span class="badge badge--soft">' + esc(typeLabel(p.type)) + "</span>" +
              '<span class="badge badge--soft">' + esc(audLabel(p.audience)) + "</span>" +
              '<span class="badge ' + stockCls + '">' + esc(stockLabel(p.stock)) + "</span>" +
              (offerOn(p) ? '<span class="badge badge--warn">' + esc(t("اشترِ ٢ واحصل على الثالث هدية")) + "</span>" : "") +
            "</div>" +
            '<div class="product__price">' + priceHtml(p, vid) + "</div>" +
            variantHtml +
            '<p class="product__desc">' + esc(pDesc(p)) + "</p>" +
            bundleHtml +
            '<table class="spec"><tbody>' +
              "<tr><th>" + esc(t("الحجم")) + "</th><td>" + esc(p.size || "-") + "</td></tr>" +
              "<tr><th>" + esc(t("العبوة")) + "</th><td>" + esc(p.unit || "-") + "</td></tr>" +
              (p.brand ? "<tr><th>" + esc(t("العلامة")) + "</th><td>" + esc(p.brand) + "</td></tr>" : "") +
              "<tr><th>" + esc(t("الفئة")) + "</th><td>" + esc(cName(p.category)) + "</td></tr>" +
              "<tr><th>" + esc(t("الاستخدام")) + "</th><td>" + esc(typeLabel(p.type) || "-") + "</td></tr>" +
            "</tbody></table>" +
            '<div class="buy-row">' +
              '<div class="qty" data-qty-for="' + esc(p.id) + '">' +
                '<button type="button" data-action="qty" data-delta="-1" aria-label="-">−</button>' +
                "<output>1</output>" +
                '<button type="button" data-action="qty" data-delta="1" aria-label="+">+</button>' +
              "</div>" +
              '<button class="btn" type="button" data-action="add-qty" data-id="' + esc(p.id) + '" data-vid="' + esc(vid) + '">' + esc(t("أضف إلى السلة")) + "</button>" +
            "</div>" +
            '<p class="summary__note">' + esc(t("أضف المنتج للسلة، وبعدها أرسل الطلب كله على واتساب من صفحة السلة.")) + "</p>" +
          "</div>" +
        "</div>" +
        (related.length ? '<section class="section"><div class="section-head"><h2>' + esc(t("من نفس الفئة")) + '</h2><a href="#/c/' + encodeURIComponent(p.category) + '">' + esc(t("عرض الفئة")) + "</a></div>" + grid(related) + "</section>" : "") +
      "</div>"
    );
  }

  /* ---------------------------------- البحث --------------------------------- */

  function searchProducts(q) {
    var nq = norm(q);
    if (!nq) return [];
    return catalog.products.map(function (p) {
      var hay = norm([p.name, p.nameEn, p.subcategory, cName(p.category), (p.tags || []).join(" "), p.sku].join(" "));
      var score = 0;
      if (norm(p.name).indexOf(nq) === 0) score += 6;
      if (norm(p.name).indexOf(nq) >= 0) score += 4;
      if (hay.indexOf(nq) >= 0) score += 2;
      return { p: p, score: score };
    }).filter(function (x) { return x.score > 0; })
      .sort(function (a, b) { return b.score - a.score; })
      .map(function (x) { return x.p; });
  }

  function renderSearch(params) {
    var q = params.q || "";
    var results = searchProducts(q);
    var body;
    if (!q.trim()) {
      body = '<div class="empty"><h2>' + esc(t("ابحث في الكتالوج")) + "</h2><p>" + esc(t("اكتب اسم المنتج أو نوعه، مثل «شامبو» أو «شمع» أو «مجفف».")) + "</p></div>";
    } else if (!results.length) {
      body = '<div class="empty"><h2>' + esc(t("لا نتائج لـ «")) + esc(q) + '»</h2><p>' + esc(t("جرّب كلمة أقصر، أو تصفّح الفئات مباشرة.")) + '</p><a class="btn" href="#/c">' + esc(t("تصفّح الفئات")) + "</a></div>";
    } else {
      body = '<p class="result-line">' + results.length + " " + esc(t("نتيجة لـ «")) + esc(q) + "»</p>" + grid(results);
    }
    return (
      '<div class="wrap">' +
        '<nav class="crumbs"><a href="#/">' + esc(t("الرئيسية")) + '</a><span aria-hidden="true">/</span><span>' + esc(t("البحث")) + "</span></nav>" +
        '<form class="hero-form hero-form--flat" role="search" id="searchPageForm">' +
          '<label class="sr-only" for="searchPageInput">' + esc(t("ابحث")) + "</label>" +
          '<input id="searchPageInput" type="search" name="q" value="' + esc(q) + '" placeholder="' + esc(t("ابحث عن منتج أو فئة")) + '" autocomplete="off">' +
          '<button class="btn" type="submit">' + esc(t("ابحث")) + "</button>" +
        "</form>" +
        '<div class="section">' + body + "</div>" +
      "</div>"
    );
  }

  /* --------------------------------- الطلب ---------------------------------- */

  function orderNumber() {
    return String(remote.order_whatsapp || C.orderWhatsapp || "").replace(/[^0-9]/g, "");
  }

  function orderText(data) {
    var lines = cartLines();
    var L = I.lang() === "en";
    var out = (L ? "New order from MJD SPA" : "طلب جديد من MJD SPA") + "\n";
    out += (L ? "Name: " : "الاسم: ") + data.name + "\n";
    out += (L ? "Phone: " : "الهاتف: ") + data.phone + "\n";
    if (data.address) out += (L ? "Address: " : "العنوان: ") + data.address + "\n";
    out += "\n" + (L ? "Items:" : "المنتجات:") + "\n";
    lines.forEach(function (l, i) {
      var label = pName(l.product) + (l.variant ? " — " + (L ? (l.variant.labelEn || l.variant.label) : l.variant.label) : "");
      out += (i + 1) + ") " + label + " — " + l.qty + " × " + money(l.unit) + " = " + money(l.lineTotal);
      if (l.free > 0) out += "  (" + (L ? "free: " : "هدية: ") + l.free + ")";
      out += "\n";
    });
    out += "\n" + (L ? "Subtotal: " : "المجموع الفرعي: ") + money(subtotal()) + "\n";
    out += (L ? "Shipping: " : "الشحن: ") + (shippingFee() === 0 ? (L ? "Free" : "مجاني") : money(shippingFee())) + "\n";
    out += (L ? "Total: " : "الإجمالي: ") + money(cartTotal()) + "\n";
    out += (L ? "Payment: cash on delivery" : "الدفع: عند الاستلام") + "\n";
    out += (L ? "Delivery area: " : "منطقة التوصيل: ") + zoneLabel(currentZone()) + "\n";
    out += (L ? "Delivery time: 24–72 hours" : "مدة التوصيل: من 24 إلى 72 ساعة") + "\n";
    if (data.notes) out += (L ? "Notes: " : "ملاحظات: ") + data.notes + "\n";
    return out;
  }

  function openWhatsApp(url) {
    var a = document.createElement("a");
    a.href = url; a.target = "_blank"; a.rel = "noopener";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { if (!document.hidden) window.location.href = url; }, 1200);
  }

  /* ---------------------------------- السلة --------------------------------- */

  function renderCart() {
    var lines = cartLines();
    var L = I.lang() === "en";
    if (!lines.length) {
      return '<div class="wrap"><nav class="crumbs"><a href="#/">' + esc(t("الرئيسية")) + '</a><span aria-hidden="true">/</span><span>' + esc(t("السلة")) + "</span></nav>" +
        '<div class="empty"><h2>' + esc(t("السلة فارغة")) + "</h2><p>" + esc(t("أضف منتجات من الكتالوج، وبعدها أرسل الطلب كله على واتساب.")) + '</p><a class="btn" href="#/c">' + esc(t("تصفّح الفئات")) + "</a></div></div>";
    }

    var rows = lines.map(function (l, idx) {
      var p = l.product;
      return (
        '<div class="cart-item">' +
          '<a class="cart-item__art" href="#/p/' + encodeURIComponent(p.id) + '" aria-label="' + esc(pName(p)) + '">' +
            (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy" decoding="async">' : icon(p.category)) +
          "</a>" +
          "<div>" +
            '<a class="cart-item__name" dir="' + nameDir(pName(p)) + '" href="#/p/' + encodeURIComponent(p.id) + '">' + esc(pName(p)) + "</a>" +
            '<p class="cart-item__meta"><bdi>' + esc(l.variant ? (L ? (l.variant.labelEn || l.variant.label) : l.variant.label) : (p.size || "")) + "</bdi></p>" +
            '<p class="cart-item__unit">' + esc(money(l.unit)) + "</p>" +
            (l.free > 0 ? '<p class="cart-item__gift">' + esc(t("هدية")) + ": " + l.free + "</p>" : "") +
            '<div class="qty" style="margin-block-start:8px">' +
              '<button type="button" data-action="qty" data-idx="' + idx + '" data-delta="-1" aria-label="-">−</button>' +
              "<output>" + l.qty + "</output>" +
              '<button type="button" data-action="qty" data-idx="' + idx + '" data-delta="1" aria-label="+">+</button>' +
            "</div>" +
          "</div>" +
          '<div class="cart-item__ctrl">' +
            '<span class="price">' + esc(money(l.lineTotal)) + "</span>" +
            '<button class="link-btn" type="button" data-action="remove" data-idx="' + idx + '">' + esc(t("إزالة")) + "</button>" +
          "</div>" +
        "</div>"
      );
    }).join("");

    var sub = subtotal(), ship = shippingFee(), total = cartTotal();
    var over = num("free_shipping_over", 15);
    var remaining = over > 0 ? Math.max(0, over - sub) : 0;

    return (
      '<div class="wrap">' +
        '<nav class="crumbs"><a href="#/">' + esc(t("الرئيسية")) + '</a><span aria-hidden="true">/</span><span>' + esc(t("السلة")) + "</span></nav>" +
        '<div class="page-head"><h1>' + esc(t("السلة")) + "</h1><p>" + cartCount() + esc(t(" قطعة جاهزة للإرسال على واتساب.")) + "</p></div>" +
        '<div class="cart-list">' + rows + "</div>" +
        '<div class="summary">' +
          '<div class="summary__row"><span>' + esc(t("عدد القطع")) + "</span><span>" + cartCount() + "</span></div>" +
          '<div class="field field--zone"><label for="zoneSel">' + esc(t("منطقة التوصيل")) + "</label>" +
            '<select class="select" id="zoneSel" data-action="zone">' +
              zones().map(function (z) {
                return '<option value="' + esc(z.id) + '"' + (z.id === currentZone().id ? " selected" : "") + ">" + esc(zoneLabel(z)) + " · " + esc(money(z.fee)) + "</option>";
              }).join("") +
            "</select>" +
            '<p class="hint">' + esc(I.lang() === "en" ? "Delivery: 24–72 hours inside Oman" : "التوصيل: من 24 إلى 72 ساعة داخل سلطنة عُمان") + "</p>" +
          "</div>" +
          '<div class="summary__row"><span>' + esc(t("المجموع الفرعي")) + '</span><span class="price">' + esc(money(sub)) + "</span></div>" +
          '<div class="summary__row"><span>' + esc(t("الشحن")) + "</span><span>" + (ship === 0 ? esc(t("شحن مجاني")) : esc(money(ship))) + "</span></div>" +
          (remaining > 0 ? '<p class="summary__hint">' + esc(t("شحن مجاني للطلبات فوق")) + " " + esc(money(over)) + " — " + esc(L ? "add" : "أضف") + " " + esc(money(remaining)) + "</p>" : "") +
          '<div class="summary__row summary__row--total"><span>' + esc(t("الإجمالي")) + '</span><span class="price">' + esc(money(total)) + "</span></div>" +
          '<p class="summary__note">' + esc(t("الطلب يُرسل كرسالة واتساب فيها المنتجات والكميات والإجمالي. لا يوجد دفع إلكتروني.")) + "</p>" +
          '<p class="summary__note summary__note--cod">' + esc(t("الدفع عند الاستلام — لا حاجة لبطاقة.")) + "</p>" +
          '<form class="order-form" id="orderForm">' +
            '<div class="field"><label for="orderName">' + esc(t("الاسم")) + '</label><input id="orderName" name="name" required autocomplete="name" placeholder="' + esc(t("اسمك")) + '"></div>' +
            '<div class="field"><label for="orderPhone">' + esc(t("رقم الواتساب")) + '</label><input id="orderPhone" name="phone" required inputmode="tel" autocomplete="tel" placeholder="+968 ..."></div>' +
            '<div class="field"><label for="orderAddress">' + esc(t("المدينة / العنوان (اختياري)")) + '</label><input id="orderAddress" name="address" autocomplete="street-address" placeholder="' + esc(t("مثال: مسقط، الخوير")) + '"></div>' +
            '<div class="field"><label for="orderNotes">' + esc(t("ملاحظات (اختياري)")) + '</label><textarea id="orderNotes" name="notes" placeholder="' + esc(t("وقت مناسب للتوصيل أو أي تفاصيل")) + '"></textarea></div>' +
            '<button class="btn btn--wa btn--block" type="submit" id="orderSendBtn">' + esc(t("أرسل الطلب على واتساب")) + "</button>" +
            (remote.payment_link ? '<a class="btn btn--ghost btn--block" href="' + esc(remote.payment_link) + '" target="_blank" rel="noopener">' + esc(I.lang() === "en" ? "Pay online (Thawani)" : "ادفع أونلاين (ثواني)") + "</a>" : "") +
          "</form>" +
        "</div>" +
      "</div>"
    );
  }

  /* --------------------------------- التوجيه -------------------------------- */

  function parseHash() {
    var h = location.hash.replace(/^#\/?/, "");
    var qi = h.indexOf("?");
    var path = qi >= 0 ? h.slice(0, qi) : h;
    var qs = qi >= 0 ? h.slice(qi + 1) : "";
    var params = {};
    qs.split("&").forEach(function (pair) {
      if (!pair) return;
      var i = pair.indexOf("=");
      var k = decodeURIComponent(i >= 0 ? pair.slice(0, i) : pair);
      var v = i >= 0 ? decodeURIComponent(pair.slice(i + 1).replace(/\+/g, " ")) : "";
      params[k] = v;
    });
    var seg = path.split("/").filter(Boolean).map(decodeURIComponent);
    return { seg: seg, params: params };
  }

  function render() {
    var r = parseHash();
    var main = document.getElementById("main");
    var title = C.storeName || "MJD SPA";
    var html;

    if (r.seg.length === 0) {
      html = renderHome();
    } else if (r.seg[0] === "c" && r.seg[1]) {
      html = renderCategory(r.seg[1], r.params);
      title = cName(r.seg[1]) + " | " + title;
    } else if (r.seg[0] === "c") {
      html = renderCategories(r.params);
      title = t("الفئات") + " | " + title;
    } else if (r.seg[0] === "p" && r.seg[1]) {
      html = renderProduct(r.seg[1]);
      var p = byId[r.seg[1]];
      if (p) title = pName(p) + " | " + title;
    } else if (r.seg[0] === "search") {
      html = renderSearch(r.params);
      title = t("البحث") + " | " + title;
    } else if (r.seg[0] === "cart") {
      html = renderCart();
      title = t("السلة") + " | " + title;
    } else if (r.seg[0] === "admin") {
      html = window.MJD_ADMIN ? window.MJD_ADMIN.render(r.params) : '<div class="wrap"><div class="empty"><h2>Admin</h2></div></div>';
      title = t("الإدارة") + " | " + title;
    } else {
      html = '<div class="wrap"><div class="empty"><h2>' + esc(t("الصفحة غير موجودة")) + "</h2><p>" + esc(t("الرابط الذي فتحته غير معروف.")) + '</p><a class="btn" href="#/">' + esc(t("الرئيسية")) + "</a></div></div>";
    }

    main.innerHTML = html;
    document.title = title;
    paintTabs(r);
    paintCartCount();
    if (location.hash !== lastHash) {
      lastHash = location.hash;
      window.scrollTo(0, 0);
    }
  }

  function paintTabs(r) {
    var key = r.seg[0] || "home";
    if (key === "c" || key === "p") key = "cats";
    Array.prototype.forEach.call(document.querySelectorAll(".tabbar a"), function (a) {
      a.classList.toggle("is-active", a.dataset.tab === key);
    });
  }

  /* --------------------------------- الأحداث -------------------------------- */

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-action]");
    if (!btn) return;
    var action = btn.dataset.action;
    var id = btn.dataset.id;
    var idx = btn.dataset.idx;

    if (action === "add") {
      addToCart(id, 1, "");
    } else if (action === "add-qty") {
      var box = document.querySelector('[data-qty-for="' + id + '"] output');
      addToCart(id, box ? parseInt(box.textContent, 10) || 1 : 1, btn.dataset.vid || "");
      if (box) box.textContent = "1";
    } else if (action === "variant") {
      pickedVariant[id] = btn.dataset.vid;
      render();
    } else if (action === "qty") {
      var delta = parseInt(btn.dataset.delta, 10) || 0;
      var holder = btn.closest(".qty");
      var out = holder && holder.querySelector("output");
      if (idx != null) {
        var line = cart[parseInt(idx, 10)];
        if (line) setQty(parseInt(idx, 10), line.qty + delta);
      } else if (holder && holder.dataset.qtyFor) {
        out.textContent = String(Math.max(1, (parseInt(out.textContent, 10) || 1) + delta));
      }
    } else if (action === "remove") {
      removeLine(parseInt(idx, 10));
    } else if (action === "close-modal") {
      document.getElementById("modal").hidden = true;
    } else if (action === "lang") {
      I.set(I.lang() === "en" ? "ar" : "en");
      applyConfig();
      render();
    }
  });

  document.addEventListener("change", function (e) {
    if (e.target && e.target.dataset && e.target.dataset.action === "zone") {
      setZone(e.target.value);
      render();
      return;
    }
    if (e.target && e.target.dataset && e.target.dataset.action === "sort") {
      var r = parseHash();
      var q = Object.assign({}, r.params);
      if (e.target.value) q.sort = e.target.value; else delete q.sort;
      var qs = Object.keys(q).map(function (k) { return k + "=" + encodeURIComponent(q[k]); }).join("&");
      location.hash = "#/c/" + encodeURIComponent(r.seg[1] || "") + (qs ? "?" + qs : "");
    }
  });

  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (f.id === "orderForm") {
      e.preventDefault();
      if (!cartLines().length) { showToast(t("السلة فارغة")); return; }
      var num2 = orderNumber();
      if (!num2) { showToast(t("رقم واتساب الطلبات غير مضبوط")); return; }
      var data = {
        name: (f.querySelector('[name="name"]').value || "").trim(),
        phone: (f.querySelector('[name="phone"]').value || "").trim(),
        address: (f.querySelector('[name="address"]').value || "").trim(),
        notes: (f.querySelector('[name="notes"]').value || "").trim()
      };
      if (!data.name || !data.phone) { showToast(t("اكتب الاسم ورقم الواتساب")); return; }
      openWhatsApp("https://wa.me/" + num2 + "?text=" + encodeURIComponent(orderText(data)));
      showToast(t("افتح واتساب واضغط إرسال"));
      return;
    }
    if (f.id === "heroSearch" || f.id === "searchPageForm" || f.id === "headerSearch") {
      e.preventDefault();
      var input = f.querySelector('input[name="q"]');
      var v = input ? input.value.trim() : "";
      location.hash = v ? "#/search?q=" + encodeURIComponent(v) : "#/search";
      if (f.id === "headerSearch" && input) input.blur();
    }
  });

  window.addEventListener("hashchange", render);

  /* --------------------------------- التشغيل -------------------------------- */

  function applyConfig() {
    var name = C.storeName || "MJD SPA";
    var brandText = document.getElementById("brandText");
    var footerBrand = document.getElementById("footerBrand");
    if (brandText) brandText.textContent = name;
    if (footerBrand) footerBrand.textContent = name;
    var strip = document.getElementById("demoStrip");
    if (strip) {
      strip.hidden = !C.showDemoStrip;
      var txt = strip.querySelector("span");
      if (txt) txt.textContent = I.lang() === "en"
        ? (C.demoStripTextEn || "Omani Rial prices · WhatsApp orders · Cash on delivery")
        : (C.demoStripText || "");
    }
    var langBtn = document.getElementById("langBtn");
    if (langBtn) langBtn.textContent = I.lang() === "en" ? "ع" : "EN";
    var year = document.getElementById("year");
    if (year) year.textContent = new Date().getFullYear();

    // بيانات التواصل والسياسة كلها من إعدادات الإدارة
    var contact = document.getElementById("footerContact");
    if (contact) {
      var bits = [];
      if (remote.contact_address) bits.push(remote.contact_address);
      if (remote.contact_phone) bits.push((I.lang() === "en" ? "WhatsApp " : "واتساب ") + '<span dir="ltr">' + esc(remote.contact_phone) + "</span>");
      if (!bits.length) bits.push("من البريمي، سلطنة عُمان");
      contact.innerHTML = bits.join(" · ");
    }
    var social = document.getElementById("footerSocial");
    if (social) {
      var links = [];
      if (remote.instagram_url) links.push('<a href="' + esc(remote.instagram_url) + '" target="_blank" rel="noopener">Instagram</a>');
      if (remote.maroof_url) links.push('<a href="' + esc(remote.maroof_url) + '" target="_blank" rel="noopener">' + (I.lang() === "en" ? "Maroof Oman" : "معروف عُمان") + "</a>");
      social.innerHTML = links.join(" ");
    }
    var policy = document.getElementById("footerPolicy");
    if (policy) policy.textContent = remote.policy_text || (I.lang() === "en" ? "" : "");
  }

  function loadData() {
    var loader = (window.MJD && window.MJD.loadCatalogue)
      ? window.MJD.loadCatalogue(C.catalogueUrl)
      : fetch(C.catalogueUrl || "products.json", { cache: "no-cache" })
          .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
          .then(function (d) { return { source: "static", settings: {}, products: d.products || [], categories: d.categories || [] }; });

    return loader.then(function (data) {
      remote = data.settings || {};
      if (remote.store_name) C.storeName = remote.store_name;
      if (remote.order_whatsapp) C.orderWhatsapp = remote.order_whatsapp;
      var cats = (window.MJD_CATEGORIES && window.MJD_CATEGORIES.length) ? window.MJD_CATEGORIES : (data.categories || []);
      catalog = { meta: {}, categories: Array.isArray(cats) ? cats : [], products: Array.isArray(data.products) ? data.products : [] };
      catById = {}; byId = {};
      catalog.categories.forEach(function (c) { catById[c.id] = c; });
      catalog.products.forEach(function (p) { byId[p.id] = p; });
      applyConfig();
      render();
      return data;
    });
  }

  function boot() {
    applyConfig();
    paintCartCount();
    loadData().catch(function (err) {
      document.getElementById("main").innerHTML =
        '<div class="wrap"><div class="empty"><h2>' + esc(t("تعذّر تحميل الكتالوج")) + "</h2><p>" + esc(t("ملف البيانات لم يُقرأ (")) + esc(err.message) + esc(t("). تأكد من الاتصال بالإنترنت أو افتح الموقع من GitHub Pages.")) + "</p></div></div>";
    });
  }

  window.MJD_APP = {
    categories: function () { return catalog.categories; },
    reloadCatalogue: function () { return loadData(); },
    renderAdmin: function () { render(); },
    cartTotal: cartTotal,
    cartLines: cartLines,
    settings: function () { return remote; }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
