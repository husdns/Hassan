# Bilingual pages (Arabic + English on one page or one site)

## Separate URLs are best
`/ar/...` and `/en/...` (or a subdomain), each with `<html lang dir>` set on the server, `hreflang` links (`ar`, `en`, `x-default`), and a switcher that keeps the user on the same page. Search engines index both, and nothing flashes in the wrong direction.

## A toggle on one page
If the brief really wants one page with a toggle:

```html
<html lang="ar" dir="rtl">
...
<button id="lang" type="button" aria-label="English">EN</button>

<template id="t-ar"> ...Arabic copy with <bdi>/dir="ltr" wrappers... </template>
<template id="t-en"> ...English copy... </template>
```

```js
const STR = {
  ar: { title: 'استوديو نقش', email_ph: 'name@company.com', send: 'ابعت', toggle: 'English' },
  en: { title: 'Naqsh Studio', email_ph: 'name@company.com', send: 'Send', toggle: 'العربية' },
};
function setLang(l) {
  const html = document.documentElement;
  html.lang = l; html.dir = l === 'ar' ? 'rtl' : 'ltr';
  document.title = STR[l].title;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.innerHTML = STR[l][el.dataset.i18n]; });      // innerHTML keeps <bdi> wrappers
  document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = STR[l][el.dataset.i18nPh]; });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', STR[l][el.dataset.i18nAria]));
  document.querySelectorAll('option[data-i18n]').forEach(o => { o.textContent = STR[l][o.dataset.i18n]; });
  localStorage.setItem('lang', l);
}
```

- Switch everything: `lang`/`dir` on `<html>`, `<title>`, visible copy, `placeholder`, `aria-label`, `alt`, `title`, `<option>` text, error messages, and formatted numbers/dates (`Intl` with the new locale).
- Use `innerHTML` (from trusted strings you wrote) or swap whole blocks: `textContent` throws away `<bdi>` and `dir="ltr"` wrappers.
- Attributes and `<option>` cannot hold `<bdi>`. Keep English words there at the very start or end of the string, or rephrase with Arabic words, so the order cannot break.
- Remember the choice (`localStorage`) and set it before first paint (a tiny inline script in `<head>`) so the page does not flash in the wrong direction.

## Carousels and horizontal scroll
`scrollLeft` is 0 at the START in both directions; in RTL it goes negative toward the end (current Chrome, Safari, Firefox).

```js
const isRTL = () => document.documentElement.dir === 'rtl';
next.onclick = () => track.scrollBy({ left: (isRTL() ? -1 : 1) * step, behavior: 'smooth' }); // rtl-audit-ignore
prev.onclick = () => track.scrollBy({ left: (isRTL() ? 1 : -1) * step, behavior: 'smooth' }); // rtl-audit-ignore
const atStart = () => Math.abs(track.scrollLeft) < 2;
const atEnd = () => Math.abs(track.scrollLeft) + track.clientWidth >= track.scrollWidth - 2;
```

- Use `scroll-padding-inline` (Tailwind `scroll-px-4`) with snap, or the first card may snap a few pixels past the start.
- The "next" button sits at the inline end; its arrow is mirrored in RTL like every other directional icon.

## One layout, two font sizes
Do not change the root font size per language: rem-based widths, gaps and max-widths scale too, and the layout shifts when the language changes. Scale text only:

```css
:root:lang(ar) body { font-size: 1.0625rem; }   /* 17px Arabic body vs 16px English */
:root:lang(ar) h1 { font-size: calc(var(--h1) * 1.06); }
```
