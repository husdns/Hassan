# CSS for RTL and bilingual layouts

## Physical to logical

| Instead of | Use |
|---|---|
| `margin-left` / `margin-right` | `margin-inline-start` / `margin-inline-end` |
| `padding-left` / `padding-right` | `padding-inline-start` / `padding-inline-end` |
| `left: 0` / `right: 0` | `inset-inline-start: 0` / `inset-inline-end: 0` |
| `border-left` | `border-inline-start` |
| `border-top-left-radius` | `border-start-start-radius` |
| `border-top-right-radius` | `border-start-end-radius` |
| `text-align: left` / `right` | `text-align: start` / `end` |
| `float: left` | `float: inline-start` |
| `margin: 0 auto 0 0` | `margin-inline-end: auto` |

`inline` = the reading direction (right to left in Arabic), `block` = top to bottom. Width and height can stay as they are (`inline-size` / `block-size` exist if you want consistency).

## Things that already follow `dir` (do not touch)
- Flexbox `row`, grid columns, `justify-content: flex-start`, `gap`.
- Inline text and inline-block order.
- Table column order.
Adding `row-reverse` or swapping grid areas for RTL double-flips the layout.

## Things that do NOT follow `dir`
- `left`, `right`, `margin-left` and the other physical properties.
- `transform: translateX()` (slide-in panels, carousels): flip the sign for RTL, for example `transform: translateX(calc(var(--dir, 1) * 100%))` with `[dir="rtl"] { --dir: -1; }`.
- `background-position: left` and gradients written `to right`: there are no logical keywords for these, so set them per direction with a `[dir="rtl"]` rule.
- Box shadows with an x offset, and absolutely positioned decorations.
- `scrollLeft` in JS: in RTL it is 0 at the start and negative toward the end in modern browsers.

## Tailwind CSS
- Logical utilities (v3.3+): `ms-4` `me-4` (margin start/end), `ps-4` `pe-4` (padding), `start-0` `end-0` (inset), `text-start` `text-end`, `border-s` `border-e`, `rounded-s-lg` `rounded-e-lg`, `float-start`.
- Direction variants: `rtl:` and `ltr:`, for example `rtl:rotate-180` on an arrow icon, `rtl:-translate-x-full`.
- Replace `ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`, `text-left`, `text-right` in Arabic layouts.

## Bidi
Inside Arabic text, isolate anything left to right:

```html
<p>اشتغلت على <bdi>Webflow</bdi> و<bdi>Framer</bdi> لأكتر من 5 سنين.</p>
<p>الباقة بـ <span dir="ltr">$500 - $1,000</span> حسب عدد الصفحات.</p>
<a href="tel:+201001234567" dir="ltr">+20 100 123 4567</a>
```

- `<bdi>` isolates without choosing a direction; `dir="ltr"` forces it. Use `dir="ltr"` for numbers with signs, ranges, phone numbers, code and URLs.
- In React/Next.js, make a tiny `<Ltr>` component (`<span dir="ltr">{children}</span>`) and use it in copy.
- For CMS rich text you cannot edit, `unicode-bidi: plaintext` on the paragraph lets each paragraph pick its own direction from its first strong letter.
- Never insert invisible control characters (U+200F and friends) into HTML by hand; use elements and attributes.

## Bilingual sites
- One stylesheet, logical properties, `dir` on `<html>` per locale. Do not keep a separate `rtl.css` that overrides everything.
- Language switcher keeps the user on the same page; add `hreflang` links (`ar`, `en`, `x-default`).
- Test the longest Arabic strings in nav and buttons; Arabic can be longer than English.
