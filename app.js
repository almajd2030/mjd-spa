/* =========================================================================
   MJD SPA، منطق المتجر (بدون أي مكتبات خارجية)
   التوجيه بالهاش (#/) حتى تعمل كل الصفحات على GitHub Pages بدون خادم.
   ========================================================================= */
(function () {
  "use strict";

  var C = window.STORE_CONFIG || {};
  var CART_KEY = C.storageKey || "mjd_cart_v1";

  /* ------------------------------- أدوات عامة ------------------------------ */

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }

  // تطبيع عربي للبحث: تشكيل، همزات، تاء مربوطة، ياء، تطويل
  function norm(s) {
    return String(s == null ? "" : s)
      .toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
      .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
      .replace(/\u0649/g, "\u064A")
      .replace(/\u0626/g, "\u064A")
      .replace(/\u0624/g, "\u0648")
      .replace(/\u0629/g, "\u0647")
      .replace(/\u0640/g, "")
      .replace(/[^\w\u0600-\u06FF\s-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function money(v) {
    var d = (C.currency && C.currency.decimals) || 3;
    var n = Number(v);
    if (!isFinite(n)) return "";
    return n.toFixed(d) + " " + ((C.currency && C.currency.label) || "");
  }

  var TYPE_LABEL = { consumable: "مستهلكات", backbar: "استخدام داخلي", tool: "أداة / جهاز", retail: "يُباع للعميل" };
  var AUD_LABEL = { salon: "للصالونات", individual: "للأفراد", both: "للصالونات والأفراد" };
  var STOCK_LABEL = { in: "متوفر", low: "كمية محدودة", out: "غير متوفر" };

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
    box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4"/><path d="M12 12v8"/>'
  };

  function icon(key) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[key] || ICONS.box) + "</svg>";
  }

  /* --------------------------------- الحالة --------------------------------- */

  var catalog = { meta: {}, categories: [], products: [] };
  var byId = {};
  var catById = {};
  var cart = loadCart();
  var toastTimer = null;
  var lastHash = null;
  var remote = {};        // إعدادات المتجر القادمة من قاعدة البيانات

  function loadCart() {
    try {
      var raw = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw
        .filter(function (l) { return l && l.id; })
        .map(function (l) { return { id: String(l.id), qty: Math.max(1, parseInt(l.qty, 10) || 1) }; });
    } catch (e) {
      return [];
    }
  }

  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) { /* التخزين قد يكون معطلًا */ }
    paintCartCount();
  }

  function cartCount() {
    return cart.reduce(function (n, l) { return n + l.qty; }, 0);
  }

  function cartLines() {
    return cart.map(function (l) {
      var p = byId[l.id];
      return p ? { product: p, qty: l.qty } : null;
    }).filter(Boolean);
  }

  function cartTotal() {
    return cartLines().reduce(function (t, l) { return t + (Number(l.product.price) || 0) * l.qty; }, 0);
  }

  function addToCart(id, qty) {
    var p = byId[id];
    if (!p) return;
    var line = cart.find(function (l) { return l.id === id; });
    if (line) line.qty += qty || 1;
    else cart.push({ id: id, qty: qty || 1 });
    saveCart();
    showToast("أُضيف إلى السلة: " + p.name);
  }

  function setQty(id, qty) {
    var line = cart.find(function (l) { return l.id === id; });
    if (!line) return;
    line.qty = Math.max(0, qty);
    if (line.qty === 0) cart = cart.filter(function (l) { return l.id !== id; });
    saveCart();
    render();
  }

  function removeFromCart(id) {
    cart = cart.filter(function (l) { return l.id !== id; });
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

  /* -------------------------------- إشعار قصير ------------------------------ */

  function showToast(msg) {
    var t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
  }

  /* --------------------------------- النافذة -------------------------------- */

  function openModal(title, bodyHtml, actionsHtml) {
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalBody").innerHTML = bodyHtml;
    document.getElementById("modalActions").innerHTML = actionsHtml || "";
    document.getElementById("modal").hidden = false;
    document.getElementById("modalCard").focus && document.getElementById("modalCard").focus();
  }

  function closeModal() {
    document.getElementById("modal").hidden = true;
  }

  /* --------------------------------- الأسعار -------------------------------- */

  function priceHtml(p) {
    if (!C.showPrices) {
      return '<span class="price price--muted">السعر عند الطلب</span>';
    }
    return '<span class="price">' + esc(money(p.price)) + "</span>";
  }

  function productArt(p, cls) {
    return '<div class="' + cls + '">' + icon(p.category) + "</div>";
  }

  /* --------------------------------- البطاقات ------------------------------- */

  function productCard(p) {
    var cat = catById[p.category];
    return (
      '<article class="p-card">' +
        '<a class="p-card__art" href="#/p/' + encodeURIComponent(p.id) + '" aria-label="' + esc(p.name) + '">' +
          (p.image
            ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async">'
            : icon(p.category)) +
        "</a>" +
        '<div class="p-card__body">' +
          '<span class="p-card__cat">' + esc(cat ? cat.name : "") +
            (p.subcategory && p.subcategory !== (cat ? cat.name : "") ? " · " + esc(p.subcategory) : "") + "</span>" +
          '<a class="p-card__name" href="#/p/' + encodeURIComponent(p.id) + '">' + esc(p.name) + "</a>" +
          '<span class="p-card__meta">' + esc(p.size || "") + (p.unit ? " · " + esc(p.unit) : "") + "</span>" +
          '<div class="p-card__foot">' +
            priceHtml(p) +
            '<button class="add-btn" type="button" data-action="add" data-id="' + esc(p.id) + '" aria-label="أضف إلى السلة: ' + esc(p.name) + '">' +
              '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="width:18px;height:18px">' + ICONS.plus + "</svg>" +
            "</button>" +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function grid(products) {
    if (!products.length) {
      return '<div class="empty"><h2>لا توجد منتجات هنا بعد</h2><p>جرّب فئة أخرى أو ابحث باسم المنتج.</p>' +
        '<a class="btn btn--ghost" href="#/c">تصفّح كل الفئات</a></div>';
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
        '<span><span class="cat-card__name">' + esc(cat.name) + "</span>" +
        '<span class="cat-card__count">' + n + " منتج</span></span>" +
      "</a>"
    );
  }

  /* --------------------------------- الرئيسية ------------------------------- */

  function renderHome() {
    var featured = catalog.products.slice(0, 8);
    return (
      '<div class="wrap">' +
        '<section class="hero">' +
          "<h1>كل ما يحتاجه الصالون، وكل ما تبحث عنه للعناية اليومية</h1>" +
          "<p>" + esc(C.tagline || "") + "</p>" +
          '<form class="hero-form" role="search" id="heroSearch">' +
            '<label class="sr-only" for="heroSearchInput">ابحث في المتجر</label>' +
            '<input id="heroSearchInput" type="search" name="q" placeholder="اكتب اسم المنتج أو الفئة" autocomplete="off" enterkeyhint="search">' +
            '<button class="btn" type="submit">ابحث</button>' +
          "</form>" +
        "</section>" +

        '<section class="section">' +
          '<div class="section-head"><h2>الفئات</h2><a href="#/c">كل الفئات</a></div>' +
          '<div class="cat-grid">' + liveCategories().slice(0, 6).map(categoryCard).join("") + "</div>" +
        "</section>" +

        '<section class="section">' +
          '<div class="section-head"><h2>تسوّق حسب نوع العميل</h2></div>' +
          '<div class="audience-grid">' +
            '<a class="audience-card" href="#/c?aud=salon">' +
              "<div><h3>لأصحاب الصالونات</h3><p>مستهلكات بالعبوات الكبيرة، أدوات وأجهزة، ومستلزمات النظافة اليومية.</p></div>" +
              '<span class="go">تصفّح ←</span>' +
            "</a>" +
            '<a class="audience-card" href="#/c?aud=individual">' +
              "<div><h3>للأفراد</h3><p>منتجات عناية منزلية وهدايا، بالحجم الشخصي.</p></div>" +
              '<span class="go">تصفّح ←</span>' +
            "</a>" +
          "</div>" +
        "</section>" +

        '<section class="section">' +
          '<div class="section-head"><h2>منتجات في الكتالوج</h2><a href="#/c">عرض الكل</a></div>' +
          grid(featured) +
        "</section>" +
      "</div>"
    );
  }

  /* ---------------------------------- الفئات -------------------------------- */

  function renderCategories(params) {
    var aud = params.aud || "";
    var list = catalog.products.filter(function (p) {
      return !aud || p.audience === aud || p.audience === "both";
    });
    return (
      '<div class="wrap">' +
        '<nav class="crumbs"><a href="#/">الرئيسية</a><span aria-hidden="true">/</span><span>الفئات</span></nav>' +
        '<div class="page-head"><h1>كل الفئات</h1><p>' + list.length + " منتج في الكتالوج الحالي.</p></div>" +
        '<div class="cat-grid">' + liveCategories().map(categoryCard).join("") + "</div>" +
      "</div>"
    );
  }

  /* -------------------------------- صفحة فئة -------------------------------- */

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
        '<nav class="crumbs"><a href="#/">الرئيسية</a><span aria-hidden="true">/</span>' +
          '<a href="#/c">الفئات</a><span aria-hidden="true">/</span><span>' + esc(cat ? cat.name : "فئة") + "</span></nav>" +
        '<div class="page-head">' +
          "<h1>" + esc(cat ? cat.name : "فئة") + "</h1>" +
          "<p>" + esc(cat && cat.note ? cat.note : "منتجات هذه الفئة كما هي في ملف الكتالوج.") + "</p>" +
        "</div>" +
        '<div class="chip-row">' +
          chip("الكل", "type", "", !params.type) +
          chip("مستهلكات", "type", "consumable", params.type === "consumable") +
          chip("أدوات وأجهزة", "type", "tool", params.type === "tool") +
          chip("يُباع للعميل", "type", "retail", params.type === "retail") +
          chip("للصالونات", "aud", "salon", params.aud === "salon") +
          chip("للأفراد", "aud", "individual", params.aud === "individual") +
        "</div>" +
        '<div class="toolbar">' +
          '<span class="toolbar__count">' + list.length + " منتج</span>" +
          '<label class="sr-only" for="sortSel">ترتيب</label>' +
          '<select class="select" id="sortSel" data-action="sort">' +
            '<option value=""' + (!params.sort ? " selected" : "") + ">الترتيب الافتراضي</option>" +
            '<option value="price-asc"' + (params.sort === "price-asc" ? " selected" : "") + ">الأقل سعرًا</option>" +
            '<option value="price-desc"' + (params.sort === "price-desc" ? " selected" : "") + ">الأعلى سعرًا</option>" +
            '<option value="name"' + (params.sort === "name" ? " selected" : "") + ">أبجديًا</option>" +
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
      return '<div class="wrap"><div class="empty"><h2>المنتج غير موجود</h2>' +
        "<p>ربما تغيّر رابط المنتج أو استُبدل ملف الكتالوج.</p>" +
        '<a class="btn" href="#/c">تصفّح الفئات</a></div></div>';
    }
    var cat = catById[p.category];
    var related = catalog.products.filter(function (x) { return x.category === p.category && x.id !== p.id; }).slice(0, 4);
    var stockCls = p.stock === "out" ? "badge--out" : p.stock === "low" ? "badge--warn" : "badge--ok";

    return (
      '<div class="wrap">' +
        '<nav class="crumbs"><a href="#/">الرئيسية</a><span aria-hidden="true">/</span>' +
          '<a href="#/c/' + encodeURIComponent(p.category) + '">' + esc(cat ? cat.name : "") + "</a>" +
          '<span aria-hidden="true">/</span><span>' + esc(p.name) + "</span></nav>" +

        '<div class="product">' +
          '<div class="product__art">' +
            (p.image
              ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" decoding="async">'
              : icon(p.category)) +
          "</div>" +
          "<div>" +
            "<h1>" + esc(p.name) + "</h1>" +
            '<p class="product__sku">رمز المنتج: ' + esc(p.sku || p.id) + "</p>" +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-block-start:10px">' +
              '<span class="badge badge--soft">' + esc(TYPE_LABEL[p.type] || "") + "</span>" +
              '<span class="badge badge--soft">' + esc(AUD_LABEL[p.audience] || "") + "</span>" +
              '<span class="badge ' + stockCls + '">' + esc(STOCK_LABEL[p.stock] || "متوفر") + "</span>" +
              (p.sample ? '<span class="badge badge--warn">منتج نموذجي</span>' : "") +
            "</div>" +
            '<div class="product__price">' + priceHtml(p) + "</div>" +
            '<p class="product__desc">' + esc(p.description || "") + "</p>" +

            '<table class="spec">' +
              "<tbody>" +
                "<tr><th>الحجم</th><td>" + esc(p.size || "-") + "</td></tr>" +
                "<tr><th>العبوة</th><td>" + esc(p.unit || "-") + "</td></tr>" +
                (p.brand ? "<tr><th>العلامة</th><td>" + esc(p.brand) + "</td></tr>" : "") +
                "<tr><th>الفئة</th><td>" + esc(cat ? cat.name : "") + (p.subcategory ? " · " + esc(p.subcategory) : "") + "</td></tr>" +
                "<tr><th>الاستخدام</th><td>" + esc(TYPE_LABEL[p.type] || "-") + "</td></tr>" +
              "</tbody>" +
            "</table>" +

            '<div class="buy-row">' +
              '<div class="qty" data-qty-for="' + esc(p.id) + '">' +
                '<button type="button" data-action="qty" data-id="' + esc(p.id) + '" data-delta="-1" aria-label="تقليل الكمية">−</button>' +
                "<output>1</output>" +
                '<button type="button" data-action="qty" data-id="' + esc(p.id) + '" data-delta="1" aria-label="زيادة الكمية">+</button>' +
              "</div>" +
              '<button class="btn" type="button" data-action="add-qty" data-id="' + esc(p.id) + '">أضف إلى السلة</button>' +
            "</div>" +
            '<p class="summary__note">أضف المنتج للسلة، وبعدها أرسل الطلب كله على واتساب من صفحة السلة.</p>' +
          "</div>" +
        "</div>" +

        (related.length
          ? '<section class="section"><div class="section-head"><h2>من نفس الفئة</h2>' +
            '<a href="#/c/' + encodeURIComponent(p.category) + '">عرض الفئة</a></div>' + grid(related) + "</section>"
          : "") +
      "</div>"
    );
  }

  /* ---------------------------------- البحث --------------------------------- */

  function searchProducts(q) {
    var nq = norm(q);
    if (!nq) return [];
    return catalog.products
      .map(function (p) {
        var cat = catById[p.category];
        var hay = norm([p.name, p.nameEn, p.subcategory, cat ? cat.name : "", (p.tags || []).join(" "), p.sku].join(" "));
        var score = 0;
        if (norm(p.name).indexOf(nq) === 0) score += 6;
        if (norm(p.name).indexOf(nq) >= 0) score += 4;
        if (hay.indexOf(nq) >= 0) score += 2;
        return { p: p, score: score };
      })
      .filter(function (x) { return x.score > 0; })
      .sort(function (a, b) { return b.score - a.score; })
      .map(function (x) { return x.p; });
  }

  function renderSearch(params) {
    var q = params.q || "";
    var results = searchProducts(q);
    var body;
    if (!q.trim()) {
      body =
        '<div class="empty"><h2>ابحث في الكتالوج</h2>' +
        "<p>اكتب اسم المنتج أو نوعه، مثل «شامبو» أو «شمع» أو «مجفف».</p>" +
        '<div class="chip-row" style="justify-content:center">' +
          ['شامبو', 'شمع', 'مجفف', 'ماسك', 'طلاء'].map(function (t) {
            return '<a class="chip" href="#/search?q=' + encodeURIComponent(t) + '">' + esc(t) + "</a>";
          }).join("") +
        "</div></div>";
    } else if (!results.length) {
      body =
        '<div class="empty"><h2>لا نتائج لـ «' + esc(q) + '»</h2>' +
        "<p>جرّب كلمة أقصر، أو تصفّح الفئات مباشرة.</p>" +
        '<a class="btn" href="#/c">تصفّح الفئات</a></div>';
    } else {
      body = '<p class="result-line">' + results.length + " نتيجة لـ «" + esc(q) + "»</p>" + grid(results);
    }

    return (
      '<div class="wrap">' +
        '<nav class="crumbs"><a href="#/">الرئيسية</a><span aria-hidden="true">/</span><span>البحث</span></nav>' +
        '<form class="hero-form" role="search" id="searchPageForm" style="background:var(--surface);border:1px solid var(--line);max-width:none">' +
          '<label class="sr-only" for="searchPageInput">ابحث</label>' +
          '<input id="searchPageInput" type="search" name="q" value="' + esc(q) + '" placeholder="ابحث عن منتج أو فئة" autocomplete="off">' +
          '<button class="btn" type="submit">ابحث</button>' +
        "</form>" +
        '<div class="section">' + body + "</div>" +
      "</div>"
    );
  }

  /* --------------------------------- الطلب ---------------------------------- */

  function orderNumber() {
    var n = (remote.order_whatsapp || C.orderWhatsapp || "").replace(/[^0-9]/g, "");
    return n;
  }

  function orderText(data) {
    var lines = cartLines();
    var out = "طلب جديد من " + (C.storeName || "MJD SPA") + "\n";
    out += "الاسم: " + data.name + "\n";
    out += "الهاتف: " + data.phone + "\n";
    if (data.address) out += "العنوان: " + data.address + "\n";
    out += "\nالمنتجات:\n";
    lines.forEach(function (l, i) {
      out += (i + 1) + ") " + l.product.name + " — " + l.qty + " × " + money(l.product.price) +
             " = " + money((Number(l.product.price) || 0) * l.qty) + "\n";
    });
    out += "\nالإجمالي: " + money(cartTotal()) + "\n";
    if (data.notes) out += "ملاحظات: " + data.notes + "\n";
    return out;
  }

  function openWhatsApp(url) {
    var a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      if (!document.hidden) window.location.href = url;
    }, 1200);
  }

  /* ---------------------------------- السلة --------------------------------- */

  function renderCart() {
    var lines = cartLines();
    if (!lines.length) {
      return (
        '<div class="wrap">' +
          '<nav class="crumbs"><a href="#/">الرئيسية</a><span aria-hidden="true">/</span><span>السلة</span></nav>' +
          '<div class="empty"><h2>السلة فارغة</h2>' +
          "<p>أضف منتجات من الكتالوج، وبعدها أرسل الطلب كله على واتساب.</p>" +
          '<a class="btn" href="#/c">تصفّح الفئات</a></div>' +
        "</div>"
      );
    }

    var rows = lines.map(function (l) {
      var p = l.product;
      return (
        '<div class="cart-item">' +
          '<a class="cart-item__art" href="#/p/' + encodeURIComponent(p.id) + '" aria-label="' + esc(p.name) + '">' +
            (p.image ? '<img src="' + esc(p.image) + '" alt="" loading="lazy" decoding="async">' : icon(p.category)) +
          "</a>" +
          "<div>" +
            '<a class="cart-item__name" href="#/p/' + encodeURIComponent(p.id) + '">' + esc(p.name) + "</a>" +
            '<p class="cart-item__meta">' + esc(p.size || "") + " · " + esc(TYPE_LABEL[p.type] || "") + "</p>" +
            '<div class="qty" style="margin-block-start:8px">' +
              '<button type="button" data-action="qty" data-id="' + esc(p.id) + '" data-delta="-1" aria-label="تقليل">−</button>' +
              "<output>" + l.qty + "</output>" +
              '<button type="button" data-action="qty" data-id="' + esc(p.id) + '" data-delta="1" aria-label="زيادة">+</button>' +
            "</div>" +
          "</div>" +
          '<div class="cart-item__ctrl">' +
            (C.showPrices
              ? '<span class="price">' + esc(money((Number(p.price) || 0) * l.qty)) + "</span>"
              : '<span class="price price--muted">عند الطلب</span>') +
            '<button class="link-btn" type="button" data-action="remove" data-id="' + esc(p.id) + '">إزالة</button>' +
          "</div>" +
        "</div>"
      );
    }).join("");

    var totalRow = C.showPrices
      ? '<div class="summary__row summary__row--total"><span>الإجمالي</span><span class="price">' + esc(money(cartTotal())) + "</span></div>"
      : '<div class="summary__row summary__row--total"><span>الإجمالي</span><span class="price price--muted">يُحدَّد عند الطلب</span></div>';

    return (
      '<div class="wrap">' +
        '<nav class="crumbs"><a href="#/">الرئيسية</a><span aria-hidden="true">/</span><span>السلة</span></nav>' +
        '<div class="page-head"><h1>السلة</h1><p>' + cartCount() + " قطعة جاهزة للإرسال على واتساب.</p></div>" +
        '<div class="cart-list">' + rows + "</div>" +
        '<div class="summary">' +
          '<div class="summary__row"><span>عدد القطع</span><span>' + cartCount() + "</span></div>" +
          totalRow +
          (C.showPrices
            ? '<p class="summary__note">الأسعار بالريال العماني، وقد تتغيّر عند المتجر.</p>'
            : "") +
          '<p class="summary__note">الطلب يُرسل كرسالة واتساب فيها المنتجات والكميات والإجمالي. لا يوجد دفع إلكتروني.</p>' +
          '<form class="order-form" id="orderForm">' +
            '<div class="field"><label for="orderName">الاسم</label>' +
              '<input id="orderName" name="name" required autocomplete="name" placeholder="اسمك"></div>' +
            '<div class="field"><label for="orderPhone">رقم الواتساب</label>' +
              '<input id="orderPhone" name="phone" required inputmode="tel" autocomplete="tel" placeholder="+968 ..."></div>' +
            '<div class="field"><label for="orderAddress">المدينة / العنوان (اختياري)</label>' +
              '<input id="orderAddress" name="address" autocomplete="street-address" placeholder="مثال: مسقط، الخوير"></div>' +
            '<div class="field"><label for="orderNotes">ملاحظات (اختياري)</label>' +
              '<textarea id="orderNotes" name="notes" placeholder="وقت مناسب للتوصيل أو أي تفاصيل"></textarea></div>' +
            '<button class="btn btn--wa btn--block" type="submit" id="orderSendBtn">أرسل الطلب على واتساب</button>' +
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
    var title = C.storeName || "المتجر";
    var html;

    if (r.seg.length === 0) {
      html = renderHome();
    } else if (r.seg[0] === "c" && r.seg[1]) {
      html = renderCategory(r.seg[1], r.params);
      var cat = catById[r.seg[1]];
      if (cat) title = cat.name + " | " + title;
    } else if (r.seg[0] === "c") {
      html = renderCategories(r.params);
      title = "الفئات | " + title;
    } else if (r.seg[0] === "p" && r.seg[1]) {
      html = renderProduct(r.seg[1]);
      var p = byId[r.seg[1]];
      if (p) title = p.name + " | " + title;
    } else if (r.seg[0] === "search") {
      html = renderSearch(r.params);
      title = "البحث | " + title;
    } else if (r.seg[0] === "cart") {
      html = renderCart();
      title = "السلة | " + title;
    } else if (r.seg[0] === "admin") {
      html = window.MJD_ADMIN ? window.MJD_ADMIN.render(r.params) : '<div class="wrap"><div class="empty"><h2>الإدارة غير متاحة</h2></div></div>';
      title = "الإدارة | " + title;
    } else {
      html = '<div class="wrap"><div class="empty"><h2>الصفحة غير موجودة</h2>' +
        '<p>الرابط الذي فتحته غير معروف.</p><a class="btn" href="#/">الرئيسية</a></div></div>';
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

    if (action === "add") {
      addToCart(id, 1);
    } else if (action === "add-qty") {
      var box = document.querySelector('[data-qty-for="' + id + '"] output');
      addToCart(id, box ? parseInt(box.textContent, 10) || 1 : 1);
      if (box) box.textContent = "1";
    } else if (action === "qty") {
      var delta = parseInt(btn.dataset.delta, 10) || 0;
      var holder = btn.closest(".qty");
      var out = holder && holder.querySelector("output");
      if (holder && holder.dataset.qtyFor) {
        // داخل صفحة المنتج: عدّل الكمية المعروضة قبل الإضافة
        var v = Math.max(1, (parseInt(out.textContent, 10) || 1) + delta);
        out.textContent = String(v);
      } else {
        var line = cart.find(function (l) { return l.id === id; });
        if (line) setQty(id, line.qty + delta);
      }
    } else if (action === "remove") {
      removeFromCart(id);
    } else if (action === "close-modal") {
      closeModal();
    }
  });

  document.addEventListener("change", function (e) {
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
      var lines = cartLines();
      if (!lines.length) { showToast("السلة فارغة"); return; }
      var num = orderNumber();
      if (!num) { showToast("رقم واتساب الطلبات غير مضبوط"); return; }
      var data = {
        name: (f.querySelector('[name="name"]').value || "").trim(),
        phone: (f.querySelector('[name="phone"]').value || "").trim(),
        address: (f.querySelector('[name="address"]').value || "").trim(),
        notes: (f.querySelector('[name="notes"]').value || "").trim()
      };
      if (!data.name || !data.phone) { showToast("اكتب الاسم ورقم الواتساب"); return; }
      openWhatsApp("https://wa.me/" + num + "?text=" + encodeURIComponent(orderText(data)));
      showToast("افتح واتساب واضغط إرسال");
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

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !document.getElementById("modal").hidden) closeModal();
  });

  window.addEventListener("hashchange", render);

  /* --------------------------------- التشغيل -------------------------------- */

  function applyConfig() {
    var name = C.storeName || "المتجر";
    var brandText = document.getElementById("brandText");
    var footerBrand = document.getElementById("footerBrand");
    if (brandText) brandText.textContent = name;
    if (footerBrand) footerBrand.textContent = name;
    document.title = name;
    var strip = document.getElementById("demoStrip");
    if (strip) {
      strip.hidden = !C.showDemoStrip;
      var txt = strip.querySelector("span");
      if (txt && C.demoStripText) txt.textContent = C.demoStripText;
    }
    var year = document.getElementById("year");
    if (year) year.textContent = new Date().getFullYear();
  }

  function loadData() {
    var loader = (window.MJD && window.MJD.loadCatalogue)
      ? window.MJD.loadCatalogue(C.catalogueUrl)
      : fetch(C.catalogueUrl || "products.json", { cache: "no-cache" })
          .then(function (r) {
            if (!r.ok) throw new Error("HTTP " + r.status);
            return r.json();
          })
          .then(function (d) {
            return { source: "static", settings: {}, products: d.products || [], categories: d.categories || [] };
          });

    return loader.then(function (data) {
      remote = data.settings || {};
      if (remote.store_name) C.storeName = remote.store_name;
      if (remote.order_whatsapp) C.orderWhatsapp = remote.order_whatsapp;

      var cats = (window.MJD_CATEGORIES && window.MJD_CATEGORIES.length)
        ? window.MJD_CATEGORIES
        : (data.categories || []);

      catalog = {
        meta: {},
        categories: Array.isArray(cats) ? cats : [],
        products: Array.isArray(data.products) ? data.products : []
      };
      catById = {};
      byId = {};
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
        '<div class="wrap"><div class="empty"><h2>تعذّر تحميل الكتالوج</h2>' +
        "<p>ملف البيانات لم يُقرأ (" + esc(err.message) + "). تأكد من الاتصال بالإنترنت أو افتح الموقع من GitHub Pages.</p></div></div>";
    });
  }

  /* ------------------------------ واجهة للوحدات ----------------------------- */
  window.MJD_APP = {
    categories: function () { return catalog.categories; },
    reloadCatalogue: function () { return loadData(); },
    renderAdmin: function () { render(); },
    cartTotal: cartTotal,
    cartLines: cartLines
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
