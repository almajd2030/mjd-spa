/* =========================================================================
   MJD SPA — طبقة البيانات: Supabase (منتجات + إعدادات + حساب الإدارة)
   بدون مكتبات خارجية. كل الطلبات عبر fetch إلى واجهات Supabase العامة.
   ========================================================================= */
(function () {
  "use strict";

  var C = window.STORE_CONFIG || {};
  var SB = C.supabase || {};
  var SESSION_KEY = C.sessionKey || "mjd_spa_admin_session_v1";

  var session = readSession();

  function readSession() {
    try {
      var raw = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      if (!raw || !raw.access_token) return null;
      return raw;
    } catch (e) { return null; }
  }

  function writeSession(s) {
    session = s;
    try {
      if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { }
  }

  function sessionValid() {
    return !!(session && session.access_token && session.expires_at && session.expires_at > Date.now() + 20000);
  }

  async function refreshSession() {
    if (!session || !session.refresh_token) return false;
    var r = await fetch(SB.url + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SB.key },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    });
    if (!r.ok) { writeSession(null); return false; }
    var d = await r.json();
    writeSession({
      access_token: d.access_token,
      refresh_token: d.refresh_token,
      expires_at: Date.now() + (d.expires_in || 3600) * 1000,
      email: (d.user && d.user.email) || session.email
    });
    return true;
  }

  async function token() {
    if (sessionValid()) return session.access_token;
    if (session && (await refreshSession())) return session.access_token;
    return null;
  }

  async function rest(path, opts) {
    opts = opts || {};
    var t = await token();
    var headers = Object.assign({
      apikey: SB.key,
      Authorization: "Bearer " + (t || SB.key),
      "Content-Type": "application/json"
    }, opts.headers || {});
    var res = await fetch(SB.url + "/rest/v1" + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    });
    var text = await res.text();
    var data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    if (!res.ok) {
      var msg = (data && (data.message || data.hint || data.error_description)) || ("HTTP " + res.status);
      var err = new Error(msg);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  async function signIn(email, password) {
    var r = await fetch(SB.url + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SB.key },
      body: JSON.stringify({ email: email, password: password })
    });
    var d = await r.json().catch(function () { return {}; });
    if (!r.ok) {
      var m = d.error_description || d.msg || d.message || d.error || "تعذّر تسجيل الدخول";
      if (/invalid login credentials/i.test(m)) m = "البريد أو كلمة السر غير صحيحة.";
      if (/email not confirmed/i.test(m)) m = "الحساب غير مؤكَّد.";
      throw new Error(m);
    }
    writeSession({
      access_token: d.access_token,
      refresh_token: d.refresh_token,
      expires_at: Date.now() + (d.expires_in || 3600) * 1000,
      email: d.user && d.user.email
    });
    return d.user;
  }

  function signOut() { writeSession(null); }
  function currentEmail() { return session ? session.email : null; }

  async function isAdmin() {
    if (!session) return false;
    try {
      var rows = await rest("/admins?select=uid,email&limit=1");
      return Array.isArray(rows) && rows.length > 0;
    } catch (e) { return false; }
  }

  function fromRow(r) {
    return {
      id: r.id,
      sku: r.sku || "",
      name: r.name || "",
      nameEn: r.name_en || "",
      category: r.category || "",
      subcategory: r.subcategory || "",
      type: r.type || "",
      audience: r.audience || "",
      brand: r.brand || "",
      size: r.size || "",
      unit: r.unit || "",
      price: r.price === null || r.price === undefined ? null : Number(r.price),
      currency: r.currency || "OMR",
      stock: r.stock || "in",
      tags: Array.isArray(r.tags) ? r.tags : [],
      description: r.description || "",
      image: r.image || "",
      visible: r.visible !== false,
      sort_order: r.sort_order || 0,
      variants: Array.isArray(r.variants) ? r.variants : [],
      badge: r.badge || "",
      is_bundle: r.is_bundle === true,
      bundle_items: Array.isArray(r.bundle_items) ? r.bundle_items : [],
      offer_b2g1: r.offer_b2g1 === true
    };
  }

  function toRow(p) {
    var row = { name: p.name, category: p.category, visible: p.visible !== false };
    if (p.id) row.id = p.id;
    if (p.sku !== undefined) row.sku = p.sku || null;
    if (p.nameEn !== undefined) row.name_en = p.nameEn || null;
    if (p.subcategory !== undefined) row.subcategory = p.subcategory || null;
    if (p.type !== undefined) row.type = p.type || null;
    if (p.audience !== undefined) row.audience = p.audience || null;
    if (p.brand !== undefined) row.brand = p.brand || null;
    if (p.size !== undefined) row.size = p.size || null;
    if (p.unit !== undefined) row.unit = p.unit || null;
    if (p.price !== undefined) row.price = (p.price === "" || p.price === null || isNaN(Number(p.price))) ? null : Number(p.price);
    if (p.stock !== undefined) row.stock = p.stock || "in";
    if (p.description !== undefined) row.description = p.description || null;
    if (p.image !== undefined) row.image = p.image || null;
    if (p.tags !== undefined) row.tags = Array.isArray(p.tags) ? p.tags : String(p.tags || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    if (p.sort_order !== undefined) row.sort_order = Number(p.sort_order) || 0;
    if (p.variants !== undefined) row.variants = Array.isArray(p.variants) ? p.variants : [];
    if (p.badge !== undefined) row.badge = p.badge || null;
    if (p.is_bundle !== undefined) row.is_bundle = !!p.is_bundle;
    if (p.bundle_items !== undefined) row.bundle_items = Array.isArray(p.bundle_items) ? p.bundle_items : [];
    if (p.offer_b2g1 !== undefined) row.offer_b2g1 = !!p.offer_b2g1;
    return row;
  }

  async function fetchSettings() {
    var out = {};
    try {
      var rows = await rest("/settings?select=key,value");
      (rows || []).forEach(function (r) { out[r.key] = r.value; });
    } catch (e) { }
    return out;
  }

  async function fetchProducts(includeHidden) {
    var rows = await rest("/products?select=*&order=sort_order.asc,id.asc");
    var list = (rows || []).map(fromRow);
    if (!includeHidden) list = list.filter(function (p) { return p.visible; });
    return list;
  }

  async function saveProduct(p) {
    var row = toRow(p);
    if (p.id) {
      await rest("/products?id=eq." + encodeURIComponent(p.id), {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: row
      });
      return p.id;
    }
    var id = (p.sku || "").trim().toLowerCase().replace(/[^a-z0-9-]+/g, "") || ("p" + Date.now().toString(36));
    row.id = id;
    await rest("/products", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: row
    });
    return id;
  }

  async function deleteProduct(id) {
    await rest("/products?id=eq." + encodeURIComponent(id), { method: "DELETE" });
  }

  async function setSetting(key, value) {
    await rest("/settings?on_conflict=key", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=representation" },
      body: { key: key, value: value }
    });
  }

  async function uploadImage(file) {
    var t = await token();
    if (!t) throw new Error("لازم تسجيل الدخول أولًا.");
    var ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    var name = "p" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7) + "." + ext;
    var res = await fetch(SB.url + "/storage/v1/object/" + SB.bucket + "/" + name, {
      method: "POST",
      headers: {
        apikey: SB.key,
        Authorization: "Bearer " + t,
        "Content-Type": file.type || "image/jpeg",
        "x-upsert": "true"
      },
      body: file
    });
    if (!res.ok) {
      var msg = "تعذّر رفع الصورة";
      try { var j = await res.json(); msg += ": " + (j.message || j.error || res.status); } catch (e) { msg += " (" + res.status + ")"; }
      throw new Error(msg);
    }
    return SB.url + "/storage/v1/object/public/" + SB.bucket + "/" + name;
  }

  async function loadCatalogue(staticUrl) {
    var settings = {};
    var products = null;
    try {
      settings = await fetchSettings();
      products = await fetchProducts(false);
      if (!products.length) products = null;
    } catch (e) {
      products = null;
    }
    if (products) return { source: "supabase", settings: settings, products: products };

    var r = await fetch(staticUrl || C.catalogueUrl || "products.json", { cache: "no-cache" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    var d = await r.json();
    return {
      source: "static",
      settings: settings,
      products: (d.products || []).map(function (p) { return fromRow(p); })
    };
  }

  window.MJD = {
    ready: true,
    signIn: signIn,
    signOut: signOut,
    isAdmin: isAdmin,
    currentEmail: currentEmail,
    hasSession: function () { return !!session; },
    loadCatalogue: loadCatalogue,
    fetchSettings: fetchSettings,
    fetchProducts: fetchProducts,
    saveProduct: saveProduct,
    deleteProduct: deleteProduct,
    setSetting: setSetting,
    uploadImage: uploadImage
  };
})();
