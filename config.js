/* =========================================================================
   إعدادات المتجر: كل ما يمكن تعديله بدون لمس الكود موجود هنا.
   Store settings. Everything an owner may need to change lives in this file.
   ========================================================================= */

window.STORE_CONFIG = {

  /* --- الهوية / identity ------------------------------------------------ */
  storeName: "MJD SPA",                    // ← اسم المتجر كما يظهر في الترويسة والتذييل
  tagline: "مستحضرات تجميل ومستلزمات صالونات في سلطنة عُمان",
  currency: { code: "OMR", label: "ر.ع.", decimals: 3 },   // الريال العماني بثلاث خانات عشرية

  /* --- الأسعار التجريبية / placeholder prices --------------------------- */
  // المفتاح الوحيد للأسعار: اجعله false فتُخفى كل الأسعار ويظهر بدلها
  // «السعر عند الطلب». لا حاجة لتعديل أي ملف آخر.
  // Single switch: set to false to hide every price and show "price on request".
  showPlaceholderPrices: true,
  showDemoStrip: true,                 // الشريط العلوي: «نسخة أولية للعرض»

  /* --- ملف الكتالوج / catalogue source --------------------------------- */
  // استبدل هذا الملف وحده عند وصول الكتالوج الحقيقي (نفس الشكل).
  catalogueUrl: "products.json",

  /* --- الدفع / payment ------------------------------------------------- */
  // checkout.enabled = false الآن: زر إتمام الطلب يشرح أن الدفع غير موصول.
  // نقطة ربط الدفع الحقيقية في app.js داخل الدالة submitOrder().
  checkout: {
    enabled: false,
    // paymentProvider: "thawani",       // thawani | tap | paytabs | stripe
    // merchantPortalUrl: "",            // رابط بوابة الدفع بعد التعاقد
    requireLicenceNote: true             // يظهر تنبيه أن البيع الفعلي يحتاج سجل تجاري
  },

  /* --- التواصل / contact ----------------------------------------------- */
  // اتركها فارغة الآن: الأرقام والحسابات الحقيقية لم تُحدَّد بعد،
  // ولن يظهر أي زر تواصل حتى تُعبَّأ.
  contact: {
    whatsapp: "",                        // مثال: "9689xxxxxxx"
    email: "",
    instagram: ""
  },

  /* --- تخزين السلة محليًا ---------------------------------------------- */
  storageKey: "almajd_cart_v1"
};
