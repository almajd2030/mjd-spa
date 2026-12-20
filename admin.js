/* =========================================================================
   MJD SPA — شاشة الإدارة داخل التطبيق: تعديل المنتجات والأسعار والصور
   تُستخدم فقط بعد تسجيل دخول حساب الإدارة (Supabase Auth + سياسات الصفوف).
   ========================================================================= */
(function () {
  "use strict";

  var C = window.STORE_CONFIG || {};
  var state = {
    view: "list",
    q: "",
    editing: null,
    products: [],
    settings: {},
    loading: false,
    checked: false,
    admin: false,
    msg: "",
    msgKind: "notice",
    confirmDelete: null,
    uploadBusy: false
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (m) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
    });
  }

  function money(v) {
    var d = (C.currency && C.currency.decimals) || 3;
    var n = Number(v);
    if (!isFinite(n)) return "-";
    return n.toFixed(d);
  }

  function cats() {
    var app = window.MJD_APP;
    return app && app.categories ? app.categories() : [];
  }

  function catName(id) {
    var c = cats().filter(function (x) { return x.id === id; })[0];
    return c ? c.name : id;
  }

  function setMsg(text, kind) {
    state.msg = text || "";
    state.msgKind = kind === "err" ? "notice--err" : kind === "ok" ? "notice--ok" : "notice";
  }

  function rerender() {
    var app = window.MJD_APP;
    if (app && app.renderAdmin) app.renderAdmin();
  }

  /* -------------------------------- الشاشات -------------------------------- */

  function loginView() {
    return (
      '<div class="wrap">' +
        '<div class="login-card">' +
          "<h1>دخول الإدارة</h1>" +
          "<p>بحساب الإدارة فقط. الزائر العادي لا يمكنه تعديل أي منتج.</p>" +
          '<form class="admin-form" id="adminLoginForm">' +
            '<div class="field"><label for="adminEmail">البريد الإلكتروني</label>' +
              '<input id="adminEmail" type="email" name="email" inputmode="email" autocomplete="username" value="' + esc(C.adminEmail || "") + '" required></div>' +
            '<div class="field"><label for="adminPass">كلمة السر</label>' +
              '<input id="adminPass" type="password" name="password" autocomplete="current-password" required></div>' +
            '<button class="btn btn--block" type="submit" id="adminLoginBtn">دخول</button>' +
            '<p class="hint">لو نسيت كلمة السر، اطلب من مسؤول النظام إعادة تعيينها.</p>' +
          "</form>" +
          '<div class="notice ' + (state.msgKind === "notice--err" ? "notice--err" : "") + '" id="adminMsg"' + (state.msg ? "" : " hidden") + ">" + esc(state.msg) + "</div>" +
        "</div>" +
      "</div>"
    );
  }

  function listView() {
    var q = state.q.trim();
    var list = state.products.filter(function (p) {
      if (!q) return true;
      var hay = (p.name + " " + (p.nameEn || "") + " " + (p.sku || "") + " " + (p.brand || "")).toLowerCase();
      return hay.indexOf(q.toLowerCase()) >= 0;
    });
    var rows = list.slice(0, 60).map(function (p) {
      var confirming = state.confirmDelete === p.id;
      return (
        '<div class="admin-row">' +
          '<div class="admin-row__art">' +
            (p.image ? '<img src="' + esc(p.image) + '" alt="">' : '<span class="badge badge--soft">' + esc(catName(p.category)).slice(0, 8) + "</span>") +
          "</div>" +
          '<div style="min-width:0">' +
            '<div class="admin-row__name">' + esc(p.name) + "</div>" +
            '<div class="admin-row__meta">' + esc(money(p.price)) + " ر.ع. · " + esc(catName(p.category)) +
              (p.visible ? "" : ' · <span class="status-pill status-pill--off">مخفي</span>') + "</div>" +
          "</div>" +
          '<div class="admin-row__ctrl">' +
            (confirming
              ? '<button class="btn btn--danger btn--sm" type="button" data-action="admin-delete-confirm" data-id="' + esc(p.id) + '">احذف</button>' +
                '<button class="btn btn--ghost btn--sm" type="button" data-action="admin-delete-cancel">إلغاء</button>'
              : '<button class="icon-mini" type="button" data-action="admin-edit" data-id="' + esc(p.id) + '" aria-label="تعديل">✎</button>' +
                '<button class="icon-mini icon-mini--danger" type="button" data-action="admin-delete" data-id="' + esc(p.id) + '" aria-label="حذف">🗑</button>') +
          "</div>" +
        "</div>"
      );
    }).join("");

    return (
      '<div class="wrap">' +
        '<div class="admin-shell">' +
          '<div class="admin-head">' +
            "<div><h1>إدارة المنتجات</h1><p>" + state.products.length + " منتج · مسجّل الدخول: " + esc(window.MJD.currentEmail() || "") + "</p></div>" +
            '<div class="admin-actions">' +
              '<button class="btn btn--sm" type="button" data-action="admin-add">+ منتج جديد</button>' +
              '<button class="btn btn--ghost btn--sm" type="button" data-action="admin-settings">إعدادات</button>' +
              '<button class="btn btn--ghost btn--sm" type="button" data-action="admin-logout">خروج</button>' +
            "</div>" +
          "</div>" +
          '<div class="notice ' + state.msgKind + '"' + (state.msg ? "" : " hidden") + ">" + esc(state.msg) + "</div>" +
          '<div class="admin-toolbar">' +
            '<input class="input" id="adminSearch" type="search" placeholder="ابحث بالاسم أو الرمز" value="' + esc(state.q) + '">' +
            '<span class="hint">' + list.length + " نتيجة</span>" +
          "</div>" +
          '<div class="admin-list">' + (rows || '<div class="empty"><h2>لا نتائج</h2><p>جرّب كلمة أخرى.</p></div>') + "</div>" +
          (list.length > 60 ? '<p class="hint">تظهر أول 60 نتيجة فقط. استخدم البحث لتضييق النتائج.</p>' : "") +
        "</div>" +
      "</div>"
    );
  }

  function field(label, name, value, opts) {
    opts = opts || {};
    return (
      '<div class="field">' +
        "<label for=\"f_" + name + "\">" + esc(label) + "</label>" +
        '<input id="f_' + name + '" name="' + name + '" type="' + (opts.type || "text") + '"' +
          (opts.inputmode ? ' inputmode="' + opts.inputmode + '"' : "") +
          (opts.step ? ' step="' + opts.step + '"' : "") +
          ' value="' + esc(value == null ? "" : value) + '"' +
          (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : "") + ">" +
      "</div>"
    );
  }

  function selectField(label, name, value, options) {
    return (
      '<div class="field"><label for="f_' + name + '">' + esc(label) + "</label>" +
        '<select id="f_' + name + '" name="' + name + '">' +
          options.map(function (o) {
            return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(value) ? " selected" : "") + ">" + esc(o[1]) + "</option>";
          }).join("") +
        "</select></div>"
    );
  }

  function editView() {
    var p = state.editing || {};
    var isNew = !p.id;
    var catOptions = cats().map(function (c) { return [c.id, c.name]; });
    var img = p.image || "";

    return (
      '<div class="wrap">' +
        '<div class="admin-shell">' +
          '<div class="admin-head">' +
            "<div><h1>" + (isNew ? "منتج جديد" : "تعديل المنتج") + "</h1><p>" + esc(isNew ? "املأ البيانات ثم احفظ." : (p.id || "")) + "</p></div>" +
            '<div class="admin-actions"><button class="btn btn--ghost btn--sm" type="button" data-action="admin-back">رجوع</button></div>' +
          "</div>" +
          '<div class="notice ' + state.msgKind + '"' + (state.msg ? "" : " hidden") + ">" + esc(state.msg) + "</div>" +
          '<form class="admin-form" id="adminProductForm">' +
            '<div class="field"><label for="f_name">اسم المنتج</label>' +
              '<input id="f_name" name="name" value="' + esc(p.name || "") + '" required></div>' +
            '<div class="row">' +
              field("السعر (ر.ع.)", "price", p.price == null ? "" : p.price, { type: "number", inputmode: "decimal", step: "0.001" }) +
              field("رمز المنتج SKU", "sku", p.sku || "", { placeholder: "مثال: LA-081" }) +
            "</div>" +
            '<div class="row">' +
              selectField("الفئة", "category", p.category || (cats()[0] ? cats()[0].id : ""), catOptions) +
              field("الفئة الفرعية", "subcategory", p.subcategory || "") +
            "</div>" +
            '<div class="row">' +
              field("الحجم", "size", p.size || "", { placeholder: "200 مل" }) +
              field("العبوة", "unit", p.unit || "", { placeholder: "قطعة" }) +
            "</div>" +
            '<div class="row">' +
              field("العلامة التجارية", "brand", p.brand || "") +
              selectField("التوفر", "stock", p.stock || "in", [["in", "متوفر"], ["low", "كمية محدودة"], ["out", "غير متوفر"]]) +
            "</div>" +
            '<div class="row">' +
              selectField("الاستخدام", "type", p.type || "retail", [["retail", "يُباع للعميل"], ["consumable", "مستهلكات"], ["tool", "أداة / جهاز"], ["backbar", "استخدام داخلي"]]) +
              selectField("الجمهور", "audience", p.audience || "both", [["both", "الكل"], ["salon", "للصالونات"], ["individual", "للأفراد"]]) +
            "</div>" +
            '<div class="field"><label for="f_description">الوصف</label>' +
              '<textarea id="f_description" name="description">' + esc(p.description || "") + "</textarea></div>" +
            '<div class="field"><label for="f_tags">كلمات البحث (بفاصلة)</label>' +
              '<input id="f_tags" name="tags" value="' + esc((p.tags || []).join(", ")) + '"></div>' +
            '<div class="field"><label>الصورة</label>' +
              '<div class="img-preview">' +
                '<img id="imgPreview" src="' + esc(img) + '" alt=""' + (img ? "" : ' style="visibility:hidden"') + ">" +
                '<div class="grow">' +
                  '<label class="file-btn">اختر صورة من الموبايل<input id="imgFile" type="file" accept="image/*"></label>' +
                  '<p class="hint" id="imgStatus">' + (state.uploadBusy ? "جاري الرفع…" : (img ? "الصورة الحالية" : "بدون صورة")) + "</p>" +
                "</div>" +
              "</div>" +
              '<input id="f_image" name="image" value="' + esc(img) + '" placeholder="أو ألصق رابط صورة">' +
            "</div>" +
            '<div class="field"><label><input type="checkbox" id="f_visible" name="visible"' + (p.visible === false ? "" : " checked") + '> ظاهر في المتجر</label></div>' +
            '<div class="admin-actions">' +
              '<button class="btn" type="submit" id="adminSaveBtn">حفظ</button>' +
              '<button class="btn btn--ghost" type="button" data-action="admin-back">إلغاء</button>' +
            "</div>" +
          "</form>" +
        "</div>" +
      "</div>"
    );
  }

  function settingsView() {
    var wa = state.settings.order_whatsapp || C.orderWhatsapp || "";
    var nm = state.settings.store_name || C.storeName || "";
    return (
      '<div class="wrap">' +
        '<div class="admin-shell">' +
          '<div class="admin-head">' +
            "<div><h1>إعدادات المتجر</h1><p>تُطبَّق فورًا على الموقع والتطبيق بدون إعادة بناء.</p></div>" +
            '<div class="admin-actions"><button class="btn btn--ghost btn--sm" type="button" data-action="admin-back">رجوع</button></div>' +
          "</div>" +
          '<div class="notice ' + state.msgKind + '"' + (state.msg ? "" : " hidden") + ">" + esc(state.msg) + "</div>" +
          '<form class="admin-form" id="adminSettingsForm">' +
            field("رقم واتساب الطلبات (بصيغة دولية)", "order_whatsapp", wa, { placeholder: "+9689xxxxxxxx", inputmode: "tel" }) +
            field("اسم المتجر", "store_name", nm) +
            '<div class="admin-actions"><button class="btn" type="submit">حفظ الإعدادات</button></div>' +
            '<p class="hint">الرقم يُستخدم في زر «أرسل الطلب على واتساب» داخل السلة.</p>' +
          "</form>" +
        "</div>" +
      "</div>"
    );
  }

  /* ------------------------------- التحميل -------------------------------- */

  async function loadProducts() {
    state.loading = true;
    try {
      state.products = await window.MJD.fetchProducts(true);
      state.loading = false;
    } catch (e) {
      state.loading = false;
      setMsg("تعذّر تحميل المنتجات: " + e.message, "err");
    }
  }

  async function loadSettings() {
    try { state.settings = await window.MJD.fetchSettings(); } catch (e) { }
  }

  async function afterChange(msg) {
    await loadProducts();
    if (window.MJD_APP && window.MJD_APP.reloadCatalogue) await window.MJD_APP.reloadCatalogue();
    setMsg(msg, "ok");
    state.view = "list";
    rerender();
  }

  /* ------------------------------- الواجهة -------------------------------- */

  function render() {
    if (!window.MJD) return '<div class="wrap"><div class="empty"><h2>الإدارة غير متاحة</h2><p>طبقة البيانات لم تُحمَّل.</p></div></div>';
    if (!window.MJD.hasSession()) return loginView();

    if (!state.checked) {
      state.checked = true;
      window.MJD.isAdmin().then(function (ok) {
        state.admin = ok;
        if (!ok) {
          window.MJD.signOut();
          setMsg("هذا الحساب ليس حساب إدارة.", "err");
          state.checked = false;
        } else {
          loadSettings();
          loadProducts().then(rerender);
        }
        rerender();
      });
      return '<div class="wrap"><div class="empty"><h2>جارٍ التحقق…</h2></div></div>';
    }

    if (!state.admin) return loginView();
    if (state.view === "edit") return editView();
    if (state.view === "settings") return settingsView();
    return listView();
  }

  /* -------------------------------- الأحداث -------------------------------- */

  document.addEventListener("submit", async function (e) {
    var f = e.target;

    if (f.id === "adminLoginForm") {
      e.preventDefault();
      var btn = document.getElementById("adminLoginBtn");
      var email = f.querySelector('[name="email"]').value.trim();
      var pass = f.querySelector('[name="password"]').value;
      if (btn) { btn.disabled = true; btn.textContent = "…"; }
      try {
        await window.MJD.signIn(email, pass);
        var ok = await window.MJD.isAdmin();
        if (!ok) {
          window.MJD.signOut();
          throw new Error("هذا الحساب ليس حساب إدارة.");
        }
        state.admin = true;
        state.checked = true;
        setMsg("", "");
        await loadSettings();
        await loadProducts();
        state.view = "list";
      } catch (err) {
        setMsg(err.message || "تعذّر تسجيل الدخول", "err");
      }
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
        visible: f.querySelector('[name="visible"]').checked
      };
      if (!data.name || !data.category) {
        setMsg("الاسم والفئة مطلوبان.", "err");
        rerender();
        return;
      }
      try {
        await window.MJD.saveProduct(data);
        await afterChange(p.id ? "تم حفظ التعديلات." : "تمت إضافة المنتج.");
      } catch (err) {
        setMsg("تعذّر الحفظ: " + err.message, "err");
        rerender();
      }
      return;
    }

    if (f.id === "adminSettingsForm") {
      e.preventDefault();
      try {
        var wa = f.querySelector('[name="order_whatsapp"]').value.trim();
        var nm = f.querySelector('[name="store_name"]').value.trim();
        await window.MJD.setSetting("order_whatsapp", wa);
        await window.MJD.setSetting("store_name", nm);
        state.settings.order_whatsapp = wa;
        state.settings.store_name = nm;
        if (window.MJD_APP && window.MJD_APP.reloadCatalogue) await window.MJD_APP.reloadCatalogue();
        setMsg("تم حفظ الإعدادات.", "ok");
      } catch (err) {
        setMsg("تعذّر الحفظ: " + err.message, "err");
      }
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
      if (status) status.textContent = "جاري رفع الصورة…";
      try {
        var url = await window.MJD.uploadImage(file);
        var field = document.getElementById("f_image");
        if (field) field.value = url;
        if (prev) { prev.src = url; prev.style.visibility = "visible"; }
        if (status) status.textContent = "تم رفع الصورة.";
      } catch (err) {
        if (status) status.textContent = err.message;
      }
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

    if (action === "admin-logout") {
      window.MJD.signOut();
      state.admin = false; state.checked = false; state.view = "list"; state.products = [];
      setMsg("", "");
      rerender();
    } else if (action === "admin-add") {
      state.editing = { visible: true, stock: "in", type: "retail", audience: "both", price: "" };
      state.view = "edit";
      setMsg("", "");
      rerender();
    } else if (action === "admin-edit") {
      state.editing = state.products.filter(function (p) { return p.id === id; })[0] || null;
      state.view = "edit";
      setMsg("", "");
      rerender();
    } else if (action === "admin-back") {
      state.view = "list";
      setMsg("", "");
      rerender();
    } else if (action === "admin-settings") {
      state.view = "settings";
      setMsg("", "");
      rerender();
    } else if (action === "admin-delete") {
      state.confirmDelete = id;
      rerender();
    } else if (action === "admin-delete-cancel") {
      state.confirmDelete = null;
      rerender();
    } else if (action === "admin-delete-confirm") {
      var pid = id;
      state.confirmDelete = null;
      window.MJD.deleteProduct(pid).then(function () {
        return afterChange("تم حذف المنتج.");
      }).catch(function (err) {
        setMsg("تعذّر الحذف: " + err.message, "err");
        rerender();
      });
    }
  });

  window.MJD_ADMIN = {
    render: render,
    isEditing: function () { return state.view === "edit" || state.view === "settings"; },
    reset: function () { state.view = "list"; state.q = ""; state.editing = null; setMsg("", ""); }
  };
})();
