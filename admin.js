/* =========================================================================
   MJD SPA v2 — شاشة الإدارة: منتجات، أسعار، أحجام، باكدجات، عروض، صور، إعدادات
   ========================================================================= */
(function () {
  "use strict";

  var C = window.STORE_CONFIG || {};
  var I = window.MJD_I18N || { t: function (s) { return s; } };
  function t(s) { return I.t(s); }
  function L() { return I.lang ? I.lang() : "ar"; }

  var state = {
    view: "list", q: "", editing: null, products: [], settings: {},
    loading: false, checked: false, admin: false, msg: "", msgKind: "notice",
    confirmDelete: null, uploadBusy: false
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }

  function money(v) {
    var d = (C.currency && C.currency.decimals) || 3;
    var n = Number(v);
    return isFinite(n) ? n.toFixed(d) : "-";
  }

  function cats() { var a = window.MJD_APP; return a && a.categories ? a.categories() : []; }
  function catName(id) {
    var c = cats().filter(function (x) { return x.id === id; })[0];
    return I.catName ? I.catName(id, c ? c.name : id) : (c ? c.name : id);
  }

  function setMsg(text, kind) {
    state.msg = text || "";
    state.msgKind = kind === "err" ? "notice--err" : kind === "ok" ? "notice--ok" : "notice";
  }
  function rerender() { var a = window.MJD_APP; if (a && a.renderAdmin) a.renderAdmin(); }

  function noticeHtml() {
    return '<div class="notice ' + state.msgKind + '"' + (state.msg ? "" : " hidden") + ">" + esc(state.msg) + "</div>";
  }

  /* -------------------------------- الدخول --------------------------------- */

  function loginView() {
    return '<div class="wrap"><div class="login-card">' +
      "<h1>" + esc(t("دخول الإدارة")) + "</h1>" +
      "<p>" + esc(t("بحساب الإدارة فقط. الزائر العادي لا يمكنه تعديل أي منتج.")) + "</p>" +
      '<form class="admin-form" id="adminLoginForm">' +
        '<div class="field"><label for="adminEmail">' + esc(t("البريد الإلكتروني")) + '</label><input id="adminEmail" type="email" name="email" inputmode="email" autocomplete="username" required></div>' +
        '<div class="field"><label for="adminPass">' + esc(t("كلمة السر")) + '</label><input id="adminPass" type="password" name="password" autocomplete="current-password" required></div>' +
        '<button class="btn btn--block" type="submit" id="adminLoginBtn">' + esc(t("دخول")) + "</button>" +
      "</form>" + noticeHtml() + "</div></div>";
  }

  /* --------------------------------- القائمة -------------------------------- */

  function listView() {
    var q = state.q.trim().toLowerCase();
    var list = state.products.filter(function (p) {
      if (!q) return true;
      return (p.name + " " + (p.nameEn || "") + " " + (p.sku || "") + " " + (p.brand || "")).toLowerCase().indexOf(q) >= 0;
    });
    var rows = list.slice(0, 60).map(function (p) {
      var confirming = state.confirmDelete === p.id;
      var flags = [];
      if (p.badge === "best") flags.push("★");
      if (p.is_bundle) flags.push(t("باكدج"));
      if ((p.variants || []).length) flags.push((p.variants.length) + " " + (L() === "en" ? "sizes" : "أحجام"));
      if (!p.visible) flags.push(t("مخفي"));
      return '<div class="admin-row">' +
        '<div class="admin-row__art">' + (p.image ? '<img src="' + esc(p.image) + '" alt="">' : '<span class="badge badge--soft">' + esc(catName(p.category)).slice(0, 10) + "</span>") + "</div>" +
        '<div style="min-width:0"><div class="admin-row__name" dir="' + (/^[A-Za-z0-9]/.test(String(p.name||"").trim()) ? "ltr" : "rtl") + '">' + esc(p.name) + "</div>" +
        '<div class="admin-row__meta">' + esc(money(p.price)) + " · " + esc(catName(p.category)) +
        (flags.length ? " · " + esc(flags.join(" · ")) : "") + "</div></div>" +
        '<div class="admin-row__ctrl">' +
          (confirming
            ? '<button class="btn btn--danger btn--sm" type="button" data-action="admin-delete-confirm" data-id="' + esc(p.id) + '">' + esc(t("احذف")) + "</button>" +
              '<button class="btn btn--ghost btn--sm" type="button" data-action="admin-delete-cancel">' + esc(t("إلغاء")) + "</button>"
            : '<button class="icon-mini" type="button" data-action="admin-edit" data-id="' + esc(p.id) + '" aria-label="' + esc(t("تعديل")) + '">✎</button>' +
              '<button class="icon-mini icon-mini--danger" type="button" data-action="admin-delete" data-id="' + esc(p.id) + '" aria-label="' + esc(t("حذف")) + '">🗑</button>') +
        "</div></div>";
    }).join("");

    return '<div class="wrap"><div class="admin-shell">' +
      '<div class="admin-head"><div><h1>' + esc(t("إدارة المنتجات")) + "</h1><p>" + state.products.length + " " + esc(t("منتج")) + " · " + esc(window.MJD.currentEmail() || "") + "</p></div>" +
        '<div class="admin-actions">' +
          '<button class="btn btn--sm" type="button" data-action="admin-add">+ ' + esc(t("منتج جديد")) + "</button>" +
          '<button class="btn btn--ghost btn--sm" type="button" data-action="admin-settings">' + esc(t("إعدادات")) + "</button>" +
          '<button class="btn btn--ghost btn--sm" type="button" data-action="admin-logout">' + esc(t("خروج")) + "</button>" +
        "</div></div>" + noticeHtml() +
      '<div class="admin-toolbar"><input class="input" id="adminSearch" type="search" placeholder="' + esc(t("ابحث بالاسم أو الرمز")) + '" value="' + esc(state.q) + '"><span class="hint">' + list.length + "</span></div>" +
      '<div class="admin-list">' + (rows || '<div class="empty"><h2>' + esc(t("لا نتائج")) + "</h2></div>") + "</div>" +
      "</div></div>";
  }

  /* ------------------------------ حقول النموذج ------------------------------ */

  function field(label, name, value, opts) {
    opts = opts || {};
    return '<div class="field"><label for="f_' + name + '">' + esc(label) + "</label>" +
      '<input id="f_' + name + '" name="' + name + '" type="' + (opts.type || "text") + '"' +
      (opts.inputmode ? ' inputmode="' + opts.inputmode + '"' : "") +
      (opts.step ? ' step="' + opts.step + '"' : "") +
      ' value="' + esc(value == null ? "" : value) + '"' +
      (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : "") + "></div>";
  }

  function selectField(label, name, value, options) {
    return '<div class="field"><label for="f_' + name + '">' + esc(label) + "</label>" +
      '<select id="f_' + name + '" name="' + name + '">' +
      options.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(value) ? " selected" : "") + ">" + esc(o[1]) + "</option>";
      }).join("") + "</select></div>";
  }

  function checkField(label, name, checked) {
    return '<label class="check"><input type="checkbox" id="f_' + name + '" name="' + name + '"' + (checked ? " checked" : "") + "> " + esc(label) + "</label>";
  }

  /* ------------------------------ تعديل المنتج ------------------------------ */

  function editView() {
    var p = state.editing || {};
    var isNew = !p.id;
    var catOptions = cats().map(function (c) { return [c.id, catName(c.id)]; });
    var variants = p.variants || [];
    var items = p.bundle_items || [];

    var variantRows = variants.map(function (v, i) {
      return '<div class="row row--variant" data-variant-row="' + i + '">' +
        '<input class="input" data-vlabel="' + i + '" value="' + esc(v.label || "") + '" placeholder="' + esc(t("الحجم")) + '">' +
        '<input class="input" data-vprice="' + i + '" type="number" step="0.001" inputmode="decimal" value="' + esc(v.price == null ? "" : v.price) + '" placeholder="' + esc(t("السعر (ر.ع.)")) + '">' +
        '<button class="icon-mini icon-mini--danger" type="button" data-action="admin-variant-del" data-i="' + i + '" aria-label="' + esc(t("حذف")) + '">×</button>' +
        "</div>";
    }).join("");

    var itemRows = items.map(function (it, i) {
      var bp = state.products.filter(function (x) { return x.id === it.id; })[0];
      return '<div class="row row--variant"><span class="hint">' + esc(bp ? bp.name : it.id) + " × " + (it.qty || 1) + "</span>" +
        '<button class="icon-mini icon-mini--danger" type="button" data-action="admin-bundle-del" data-i="' + i + '" aria-label="' + esc(t("حذف")) + '">×</button></div>';
    }).join("");

    var options = state.products.slice(0, 400).map(function (x) {
      return '<option value="' + esc(x.id) + '">' + esc(x.name.slice(0, 60)) + "</option>";
    }).join("");

    return '<div class="wrap"><div class="admin-shell">' +
      '<div class="admin-head"><div><h1>' + esc(isNew ? t("منتج جديد") : t("تعديل المنتج")) + "</h1><p>" + esc(isNew ? t("املأ البيانات ثم احفظ.") : (p.id || "")) + "</p></div>" +
        '<div class="admin-actions"><button class="btn btn--ghost btn--sm" type="button" data-action="admin-back">' + esc(t("رجوع")) + "</button></div></div>" +
      noticeHtml() +
      '<form class="admin-form" id="adminProductForm">' +
        '<div class="field"><label for="f_name">' + esc(t("اسم المنتج")) + '</label><input id="f_name" name="name" value="' + esc(p.name || "") + '" required></div>' +
        '<div class="row">' +
          field(t("السعر (ر.ع.)"), "price", p.price == null ? "" : p.price, { type: "number", inputmode: "decimal", step: "0.001" }) +
          field(t("رمز المنتج SKU"), "sku", p.sku || "", { placeholder: "LA-081" }) +
        "</div>" +
        '<div class="row">' +
          selectField(t("الفئة"), "category", p.category || (cats()[0] ? cats()[0].id : ""), catOptions) +
          field(t("الفئة الفرعية"), "subcategory", p.subcategory || "") +
        "</div>" +
        '<div class="row">' +
          field(t("الحجم"), "size", p.size || "", { placeholder: "200 مل" }) +
          field(t("العبوة"), "unit", p.unit || "", { placeholder: "قطعة" }) +
        "</div>" +
        '<div class="row">' +
          field(t("العلامة التجارية"), "brand", p.brand || "") +
          selectField(t("التوفر"), "stock", p.stock || "in", [["in", t("متوفر")], ["low", t("كمية محدودة")], ["out", t("غير متوفر")]]) +
        "</div>" +
        '<div class="row">' +
          selectField(t("الاستخدام"), "type", p.type || "retail", [["retail", t("يُباع للعميل")], ["consumable", t("مستهلكات")], ["tool", t("أداة / جهاز")], ["backbar", t("استخدام داخلي")]]) +
          selectField(t("الجمهور"), "audience", p.audience || "both", [["both", t("الكل")], ["salon", t("للصالونات")], ["individual", t("للأفراد")]]) +
        "</div>" +
        '<div class="field"><label for="f_description">' + esc(t("الوصف")) + '</label><textarea id="f_description" name="description">' + esc(p.description || "") + "</textarea></div>" +
        '<div class="field"><label for="f_tags">' + esc(t("كلمات البحث (بفاصلة)")) + '</label><input id="f_tags" name="tags" value="' + esc((p.tags || []).join(", ")) + '"></div>' +

        '<div class="panel"><h3>' + esc(t("الأحجام والأسعار")) + '</h3>' +
          '<p class="hint">' + esc(t("أضف حجم لكل سعر: 100 مل بـ2.500 و200 مل بـ4.000. لو مفيش أحجام، السعر الأساسي هو المستخدم.")) + "</p>" +
          '<div id="variantRows">' + variantRows + "</div>" +
          '<button class="btn btn--ghost btn--sm" type="button" data-action="admin-variant-add">+ ' + esc(t("أضف حجم")) + "</button>" +
        "</div>" +

        '<div class="panel"><h3>' + esc(t("الباكدج")) + '</h3>' +
          checkField(t("هذا المنتج باكدج (يُباع كوحدة واحدة)"), "is_bundle", p.is_bundle === true) +
          '<div id="bundleRows">' + itemRows + "</div>" +
          '<div class="row">' +
            '<select class="input" id="bundlePick">' + options + "</select>" +
            '<input class="input" id="bundleQty" type="number" min="1" value="1" inputmode="numeric">' +
          "</div>" +
          '<button class="btn btn--ghost btn--sm" type="button" data-action="admin-bundle-add">+ ' + esc(t("أضف منتج للباكدج")) + "</button>" +
        "</div>" +

        '<div class="panel"><h3>' + esc(t("العروض والشارات")) + '</h3>' +
          checkField(t("شارة «الأكثر مبيعاً»"), "badge_best", p.badge === "best") +
          checkField(t("عرض اشترِ ٢ واحصل على الثالث هدية"), "offer_b2g1", p.offer_b2g1 === true) +
        "</div>" +

        '<div class="field"><label>' + esc(t("الصورة")) + "</label>" +
          '<div class="img-preview"><img id="imgPreview" src="' + esc(p.image || "") + '" alt=""' + (p.image ? "" : ' style="visibility:hidden"') + ">" +
            '<div class="grow"><label class="file-btn">' + esc(t("اختر صورة من الموبايل")) + '<input id="imgFile" type="file" accept="image/*"></label>' +
            '<p class="hint" id="imgStatus">' + esc(state.uploadBusy ? t("جاري الرفع…") : (p.image ? t("الصورة الحالية") : t("بدون صورة"))) + "</p></div></div>" +
          '<input id="f_image" name="image" value="' + esc(p.image || "") + '" placeholder="' + esc(t("أو ألصق رابط صورة")) + '">' +
        "</div>" +
        '<label class="check"><input type="checkbox" id="f_visible" name="visible"' + (p.visible === false ? "" : " checked") + "> " + esc(t("ظاهر في المتجر")) + "</label>" +
        '<div class="admin-actions"><button class="btn" type="submit" id="adminSaveBtn">' + esc(t("حفظ")) + "</button>" +
          '<button class="btn btn--ghost" type="button" data-action="admin-back">' + esc(t("إلغاء")) + "</button></div>" +
      "</form></div></div>";
  }

  /* -------------------------------- الإعدادات ------------------------------- */

  function readZones() {
    var rows = Array.prototype.slice.call(document.querySelectorAll("[data-zone-row]"));
    var out = [];
    rows.forEach(function (row) {
      var i = row.getAttribute("data-zone-row");
      var name = document.querySelector('[data-zname="' + i + '"]').value.trim();
      var fee = document.querySelector('[data-zfee="' + i + '"]').value.trim();
      if (!name) return;
      out.push({ id: "z" + (out.length + 1), name: name, fee: fee === "" ? "0" : fee, eta: "من 24 إلى 72 ساعة" });
    });
    return out;
  }

  function zoneRowsHtml() {
    var list = [];
    try { list = JSON.parse(state.settings.delivery_zones || "[]"); } catch (e) { list = []; }
    if (!Array.isArray(list) || !list.length) {
      list = [
        { name: "البريمي والمناطق المجاورة", fee: "1.000", eta: "نفس اليوم أو اليوم التالي" },
        { name: "شمال الباطنة والظاهرة", fee: "2.000", eta: "يوم إلى يومين" },
        { name: "مسقط والداخلية والشرقية", fee: "2.500", eta: "يومان" },
        { name: "ظفار والوسطى ومسندم", fee: "3.500", eta: "ثلاثة أيام" }
      ];
    }
    return list.map(function (z, i) {
      return '<div class="row row--variant" data-zone-row="' + i + '">' +
        '<input class="input" data-zname="' + i + '" value="' + esc(z.name || "") + '" placeholder="' + esc(t("اسم المنطقة")) + '">' +
        '<input class="input" data-zfee="' + i + '" type="number" step="0.001" inputmode="decimal" value="' + esc(z.fee || "") + '" placeholder="' + esc(t("الشحن")) + '">' +

        '<button class="icon-mini icon-mini--danger" type="button" data-action="admin-zone-del" data-i="' + i + '" aria-label="' + esc(t("حذف")) + '">×</button>' +
        "</div>";
    }).join("");
  }

  function settingsView() {
    var s = state.settings;
    return '<div class="wrap"><div class="admin-shell">' +
      '<div class="admin-head"><div><h1>' + esc(t("إعدادات المتجر")) + "</h1><p>" + esc(t("تُطبَّق فورًا على الموقع والتطبيق بدون إعادة بناء.")) + "</p></div>" +
        '<div class="admin-actions"><button class="btn btn--ghost btn--sm" type="button" data-action="admin-back">' + esc(t("رجوع")) + "</button></div></div>" +
      noticeHtml() +
      '<form class="admin-form" id="adminSettingsForm">' +
        field(t("رقم واتساب الطلبات (بصيغة دولية)"), "order_whatsapp", s.order_whatsapp || C.orderWhatsapp || "", { inputmode: "tel", placeholder: "+9689xxxxxxxx" }) +
        field(t("اسم المتجر"), "store_name", s.store_name || C.storeName || "") +
        '<div class="row">' +
          field(t("قيمة الشحن (ر.ع.)"), "shipping_fee", s.shipping_fee || "1.500", { type: "number", step: "0.001", inputmode: "decimal" }) +
          field(t("شحن مجاني فوق (ر.ع.)"), "free_shipping_over", s.free_shipping_over || "15.000", { type: "number", step: "0.001", inputmode: "decimal" }) +
        "</div>" +
        field(t("مدة التوصيل المكتوبة للعميل"), "delivery_note", s.delivery_note || "من 24 إلى 72 ساعة داخل سلطنة عُمان") +
        '<div class="panel"><h3>' + esc(t("التواصل والروابط")) + "</h3>" +
          field(t("رقم التواصل"), "contact_phone", s.contact_phone || "+968 9797 0250", { inputmode: "tel" }) +
          field(t("العنوان"), "contact_address", s.contact_address || "البريمي، سلطنة عُمان") +
          field(t("رابط انستجرام"), "instagram_url", s.instagram_url || "", { placeholder: "https://instagram.com/..." }) +
          field(t("رابط معروف عُمان"), "maroof_url", s.maroof_url || "", { placeholder: "https://maroof.om/..." }) +
          field(t("رابط الدفع الإلكتروني (ثواني)"), "payment_link", s.payment_link || "", { placeholder: "https://..." }) +
        "</div>" +
        '<div class="field"><label for="f_policy_text">' + esc(t("نص السياسة (استبدال وتوصيل)")) + '</label><textarea id="f_policy_text" name="policy_text">' + esc(s.policy_text || "") + "</textarea></div>" +
        '<div class="panel"><h3>' + esc(t("مناطق التوصيل وأسعارها")) + '</h3>' +
          '<p class="hint">' + esc(t("كل صف منطقة: الاسم، سعر الشحن بالريال، ومدة التوصيل المكتوبة للعميل.")) + "</p>" +
          '<div id="zoneRows">' + zoneRowsHtml() + "</div>" +
          '<button class="btn btn--ghost btn--sm" type="button" data-action="admin-zone-add">+ ' + esc(t("أضف منطقة")) + "</button>" +
        "</div>" +
        checkField(t("تشغيل عرض «اشترِ ٢ والتالت هدية» على كل المنتجات"), "offer_b2g1_all", String(s.offer_b2g1_all) === "true") +
        field(t("نص عرض الهدية"), "offer_b2g1_text", s.offer_b2g1_text || t("اشترِ ٢ واحصل على الثالث هدية")) +
        '<div class="admin-actions"><button class="btn" type="submit">' + esc(t("حفظ الإعدادات")) + "</button></div>" +
      "</form></div></div>";
  }

  async function loadProducts() {
    try { state.products = await window.MJD.fetchProducts(true); }
    catch (e) { setMsg((L() === "en" ? "Could not load products: " : "تعذّر تحميل المنتجات: ") + e.message, "err"); }
  }
  async function loadSettings() { try { state.settings = await window.MJD.fetchSettings(); } catch (e) { } }
  async function afterChange(msg) {
    await loadProducts();
    if (window.MJD_APP && window.MJD_APP.reloadCatalogue) await window.MJD_APP.reloadCatalogue();
    setMsg(msg, "ok"); state.view = "list"; rerender();
  }

  function render() {
    if (!window.MJD) return '<div class="wrap"><div class="empty"><h2>Admin</h2></div></div>';
    if (!window.MJD.hasSession()) return loginView();
    if (!state.checked) {
      state.checked = true;
      window.MJD.isAdmin().then(function (ok) {
        state.admin = ok;
        if (!ok) {
          window.MJD.signOut();
          setMsg(L() === "en" ? "This account is not an admin." : "هذا الحساب ليس حساب إدارة.", "err");
          state.checked = false;
        } else { loadSettings(); loadProducts().then(rerender); }
        rerender();
      });
      return '<div class="wrap"><div class="empty"><h2>…</h2></div></div>';
    }
    if (!state.admin) return loginView();
    if (state.view === "edit") return editView();
    if (state.view === "settings") return settingsView();
    return listView();
  }

  function readVariants() {
    var rows = Array.prototype.slice.call(document.querySelectorAll("[data-variant-row]"));
    var out = [];
    rows.forEach(function (row) {
      var i = row.getAttribute("data-variant-row");
      var label = document.querySelector('[data-vlabel="' + i + '"]').value.trim();
      var price = document.querySelector('[data-vprice="' + i + '"]').value.trim();
      if (!label) return;
      out.push({ id: "v" + (out.length + 1), label: label, price: price === "" ? null : Number(price) });
    });
    return out;
  }

  document.addEventListener("submit", async function (e) {
    var f = e.target;

    if (f.id === "adminLoginForm") {
      e.preventDefault();
      var btn = document.getElementById("adminLoginBtn");
      if (btn) { btn.disabled = true; btn.textContent = "…"; }
      try {
        await window.MJD.signIn(f.querySelector('[name="email"]').value.trim(), f.querySelector('[name="password"]').value);
        if (!(await window.MJD.isAdmin())) {
          window.MJD.signOut();
          throw new Error(L() === "en" ? "This account is not an admin." : "هذا الحساب ليس حساب إدارة.");
        }
        state.admin = true; state.checked = true; setMsg("", "");
        await loadSettings(); await loadProducts();
        state.view = "list";
      } catch (err) { setMsg(err.message || "…", "err"); }
      rerender();
      return;
    }

    if (f.id === "adminProductForm") {
      e.preventDefault();
      var saveBtn = document.getElementById("adminSaveBtn");
      if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = "…"; }
      var p = state.editing || {};
      var data = {
        id: p.id || undefined,
        name: f.querySelector('[name="name"]').value.trim(),
        sku: f.querySelector('[name="sku"]').value.trim(),
        price: f.querySelector('[name="price"]').value.trim(),
        category: f.querySelector('[name="category"]').value,
        subcategory: f.querySelector('[name="subcategory"]').value.trim(),
        size: f.querySelector('[name="size"]').value.trim(),
        unit: f.querySelector('[name="unit"]').value.trim(),
        brand: f.querySelector('[name="brand"]').value.trim(),
        stock: f.querySelector('[name="stock"]').value,
        type: f.querySelector('[name="type"]').value,
        audience: f.querySelector('[name="audience"]').value,
        description: f.querySelector('[name="description"]').value.trim(),
        tags: f.querySelector('[name="tags"]').value,
        image: f.querySelector('[name="image"]').value.trim(),
        visible: f.querySelector('[name="visible"]').checked,
        variants: readVariants(),
        badge: f.querySelector('[name="badge_best"]').checked ? "best" : "",
        offer_b2g1: f.querySelector('[name="offer_b2g1"]').checked,
        is_bundle: f.querySelector('[name="is_bundle"]').checked,
        bundle_items: (state.editing && state.editing.bundle_items) || []
      };
      if (!data.name || !data.category) { setMsg(L() === "en" ? "Name and category are required." : "الاسم والفئة مطلوبان.", "err"); rerender(); return; }
      try {
        await window.MJD.saveProduct(data);
        await afterChange(p.id ? t("تم حفظ التعديلات.") : t("تمت إضافة المنتج."));
      } catch (err) { setMsg((L() === "en" ? "Save failed: " : "تعذّر الحفظ: ") + err.message, "err"); rerender(); }
      return;
    }

    if (f.id === "adminSettingsForm") {
      e.preventDefault();
      try {
        var pairs = {
          order_whatsapp: f.querySelector('[name="order_whatsapp"]').value.trim(),
          store_name: f.querySelector('[name="store_name"]').value.trim(),
          shipping_fee: f.querySelector('[name="shipping_fee"]').value.trim(),
          free_shipping_over: f.querySelector('[name="free_shipping_over"]').value.trim(),
          offer_b2g1_all: f.querySelector('[name="offer_b2g1_all"]').checked ? "true" : "false",
          offer_b2g1_text: f.querySelector('[name="offer_b2g1_text"]').value.trim(),
          delivery_zones: JSON.stringify(readZones()),
          delivery_note: f.querySelector('[name="delivery_note"]').value.trim()
        };
        for (var k in pairs) { await window.MJD.setSetting(k, pairs[k]); state.settings[k] = pairs[k]; }
        if (window.MJD_APP && window.MJD_APP.reloadCatalogue) await window.MJD_APP.reloadCatalogue();
        setMsg(t("تم حفظ الإعدادات."), "ok");
      } catch (err) { setMsg((L() === "en" ? "Save failed: " : "تعذّر الحفظ: ") + err.message, "err"); }
      rerender();
    }
  });

  document.addEventListener("change", async function (e) {
    if (e.target && e.target.id === "imgFile") {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var prev = document.getElementById("imgPreview");
      var status = document.getElementById("imgStatus");
      state.uploadBusy = true;
      if (status) status.textContent = t("جاري الرفع…");
      try {
        var url = await window.MJD.uploadImage(file);
        var fld = document.getElementById("f_image");
        if (fld) fld.value = url;
        if (prev) { prev.src = url; prev.style.visibility = "visible"; }
        if (status) status.textContent = t("تم رفع الصورة.");
      } catch (err) { if (status) status.textContent = err.message; }
      state.uploadBusy = false;
    }
  });

  document.addEventListener("input", function (e) {
    if (e.target && e.target.id === "adminSearch") {
      state.q = e.target.value;
      var q = state.q.trim().toLowerCase();
      Array.prototype.forEach.call(document.querySelectorAll(".admin-row"), function (row) {
        row.style.display = (!q || row.textContent.toLowerCase().indexOf(q) >= 0) ? "" : "none";
      });
    }
  });

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-action]");
    if (!btn) return;
    var action = btn.dataset.action;
    if (action.indexOf("admin-") !== 0) return;
    var id = btn.dataset.id;
    var i = btn.dataset.i != null ? parseInt(btn.dataset.i, 10) : null;

    if (action === "admin-logout") {
      window.MJD.signOut();
      state.admin = false; state.checked = false; state.view = "list"; state.products = [];
      setMsg("", ""); rerender();
    } else if (action === "admin-add") {
      state.editing = { visible: true, stock: "in", type: "retail", audience: "both", variants: [], bundle_items: [], price: "" };
      state.view = "edit"; setMsg("", ""); rerender();
    } else if (action === "admin-edit") {
      var p = state.products.filter(function (x) { return x.id === id; })[0];
      state.editing = p ? JSON.parse(JSON.stringify(p)) : null;
      if (state.editing) {
        state.editing.variants = state.editing.variants || [];
        state.editing.bundle_items = state.editing.bundle_items || [];
      }
      state.view = "edit"; setMsg("", ""); rerender();
    } else if (action === "admin-back") {
      state.view = "list"; setMsg("", ""); rerender();
    } else if (action === "admin-settings") {
      state.view = "settings"; setMsg("", ""); rerender();
    } else if (action === "admin-delete") {
      state.confirmDelete = id; rerender();
    } else if (action === "admin-delete-cancel") {
      state.confirmDelete = null; rerender();
    } else if (action === "admin-delete-confirm") {
      state.confirmDelete = null;
      window.MJD.deleteProduct(id).then(function () { return afterChange(t("تم حذف المنتج.")); })
        .catch(function (err) { setMsg((L() === "en" ? "Delete failed: " : "تعذّر الحذف: ") + err.message, "err"); rerender(); });
    } else if (action === "admin-variant-add") {
      var current = readVariants();
      current.push({ id: "v" + (current.length + 1), label: "", price: null });
      state.editing.variants = current;
      rerender();
    } else if (action === "admin-variant-del") {
      var list = readVariants();
      list.splice(i, 1);
      state.editing.variants = list;
      rerender();
    } else if (action === "admin-zone-add") {
      var zl = readZones();
      zl.push({ name: "", fee: "", eta: "" });
      state.settings.delivery_zones = JSON.stringify(zl);
      rerender();
    } else if (action === "admin-zone-del") {
      var zl2 = readZones();
      zl2.splice(i, 1);
      state.settings.delivery_zones = JSON.stringify(zl2);
      rerender();
    } else if (action === "admin-bundle-add") {
      var pick = document.getElementById("bundlePick");
      var qty = parseInt(document.getElementById("bundleQty").value, 10) || 1;
      if (!pick) return;
      state.editing.bundle_items = (state.editing.bundle_items || []).concat([{ id: pick.value, qty: qty }]);
      rerender();
    } else if (action === "admin-bundle-del") {
      var items = (state.editing.bundle_items || []).slice();
      items.splice(i, 1);
      state.editing.bundle_items = items;
      rerender();
    }
  });

  window.MJD_ADMIN = {
    render: render,
    reset: function () { state.view = "list"; state.q = ""; state.editing = null; setMsg("", ""); }
  };
})();
