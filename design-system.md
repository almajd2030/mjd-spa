# MJD design system (shared by every MJD product)

Mahmoud's rule: every MJD product looks like one family — same palette, same tokens, same
admin, same bilingual switch. What is *not* fixed is the storefront layout: for MJD SPA he
asked for the look and organisation of the reference stores he sent (misk-kw.com and the
other platforms), copied structurally and rebuilt in olive — never their assets, text or code.
So: reuse the tokens, components and admin from this repo; build each product's shop pages
on the reference layout the client picks for it.

## Where the pieces live

| Piece | File | Reuse rule |
| --- | --- | --- |
| Colour palette + tokens | `styles.css` → `:root` | copy as-is; the palette never changes |
| Header, bottom tab bar, footer | `index.html` | copy the markup, keep class names |
| Cards, lists, chips, badges, summary | `styles.css` (`.p-card`, `.cat-card`, `.chip`, `.summary`) | copy the class names |
| Cart + WhatsApp order flow | `app.js` (`renderCart`, `orderText`, `openWhatsApp`) | copy, change the message wording only |
| Admin (login, list, edit, settings) | `admin.js` + `data.js` | copy; the settings list stays the same shape |
| Bilingual AR/EN switch | `i18n.js` | copy, extend the dictionary |
| Loading, empty, error states | `app.js` (`grid`, `boot` catch) + `.empty`, `.notice` | copy |

## Tokens (burgundy + gold on a light page — taken from misk-kw.com)

```
--bg:#FBF7F2  --surface:#FFFFFF  --surface-2:#FDF3E7  --line:#E7D6BF
--ink:#2A211A  --ink-soft:#6B5F54
--brand:#7A1230  --brand-dark:#4A0A1C  --brand-soft:#F8E4EA
--accent:#C9952A  --accent-dark:#A87A1E  --accent-soft:#F5E4BE
--on-dark:#FFF7EC  --dark:#1F170E
hero gradient: #5A0B1F -> #3B0A16 -> #19050A (glow #A51F3E)
--radius:16px  --radius-sm:10px  --font:"IBM Plex Sans Arabic", system-ui
```

Rules that came from him directly:
- Colours follow misk-kw.com (his instruction, 20 Dec 2026, overriding the earlier no-white/no-maroon
  rule): deep burgundy hero and shipping strip, gold buttons and badges with dark ink on them,
  light page, light header and bottom bar. Product photos sit on the near-white tile
  with `mix-blend-mode: multiply` so white photo backgrounds disappear.
- Arabic RTL by default, with a working English version (`dir=ltr`, every string through `MJD_I18N`).
- Phone first: 390 px is the reference width; the bottom tab bar shows under 960 px.
- Nothing hard-coded: numbers, links, fees, policies and contact details come from the
  `settings` table and are editable in «الإدارة ← إعدادات».
- Everything is MJD: titles, footer, admin, empty states, order message, APK label and icon.

## Database shape to reuse

`products` (id, name, name_en, category, subcategory, price, image, visible, sort_order,
variants jsonb, badge, is_bundle, bundle_items jsonb, offer_b2g1) + `settings` (key, value)
+ `admins` (uid) with RLS: public read of visible rows, writes only for admin uids.
