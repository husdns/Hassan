# Platform notes

## Webflow
- Direction belongs on `<html>`. With Webflow Localization, check what the Arabic locale already sets. Otherwise add to Page settings > Custom code > Inside `<head>` (so it applies before first paint):
  `<script>document.documentElement.setAttribute('dir','rtl');document.documentElement.setAttribute('lang','ar');</script>`
  A `dir="rtl"` custom attribute on a top wrapper works as a fallback, but anything outside that wrapper (modals, the nav) stays LTR.
- Webflow's Designer writes physical margins and padding (left/right). For a bilingual site, put spacing that must mirror in a small custom CSS embed with logical properties, or build symmetric spacing (equal left and right) wherever possible.
- Fonts: add the Arabic Google Font in Site settings > Fonts and put it first in the body font stack.
- Remove letter spacing from Arabic text classes (Webflow templates often set it on headings and buttons).
- Flip directional icons with a combo class (for example `is-rtl-flip`) that has `transform: scaleX(-1)` only on the Arabic locale.

## Framer
- Set the text direction on Arabic text layers, and on stacks set the direction so children flow from the right.
- Use the Arabic font from Framer's Google Fonts list; remove letter spacing on Arabic styles.
- For localized sites, check each Arabic locale page at phone width. If a stack does not follow the text direction, set its direction instead of reversing the children by hand (reversing breaks the English version).

## Next.js (App Router)
```tsx
// app/[locale]/layout.tsx
export default function Layout({ children, params: { locale } }) {
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  return <html lang={locale} dir={dir}><body>{children}</body></html>;
}
```
- Load the Arabic font with `next/font/google` (for example `IBM_Plex_Sans_Arabic({ subsets: ['arabic'], weight: ['400','600','700'] })`).
- Use logical CSS or Tailwind logical utilities so one component works in both directions.

## Tailwind CSS
See [css.md](css.md#tailwind-css): `ms-*` `me-*` `ps-*` `pe-*` `start-*` `end-*` `text-start` `rtl:` variants.

## Email (HTML email)
- Put `dir="rtl"` and `lang="ar"` on the `<html>`, the main `<table>` and each text `<td>`; many email clients ignore CSS direction.
- Use `align="right"` and `text-align: right` (email clients do not support logical properties reliably).
- Use web-safe fallbacks after the Arabic web font: `Tahoma, Arial, sans-serif`.
