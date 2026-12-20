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

## Tokens (olive + warm sand — do not invent a new palette)

```
--bg:#E9E1CC  --surface:#F2EBDA  --surface-2:#E2D8BE  --line:#CBBE9E
--ink:#1E2415  --ink-soft:#5B6042
--brand:#4C5F24  --brand-dark:#35431A  --brand-soft:#DCE3C4
--accent:#B0801F  --accent-soft:#EFE0BC
--radius:16px  --radius-sm:10px  --font:"IBM Plex Sans Arabic", system-ui
```

Rules that came from him directly:
- No white backgrounds anywhere, and no maroon. Product photos sit on the warm cream tile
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
