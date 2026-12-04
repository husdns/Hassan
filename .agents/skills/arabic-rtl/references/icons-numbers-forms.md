# Icons, numbers and forms

## Icons

Mirror in RTL (they point along the reading direction):
- Back / next / previous / forward arrows, chevrons, carousel arrows, "read more" arrows
- Breadcrumb separators, list or menu arrows, expand-to-side icons
- Send (paper plane), reply, forward, undo / redo, external link arrows
- Progress bars, sliders, steppers, timelines, a "text align start" icon
- Sidebar open/close, drawer, indent / outdent, sort-by direction when it shows a side

Do not mirror:
- Logos, brand icons, social icons
- Play, pause, fast forward on media players (media follows the timeline, not the language)
- Clocks, refresh/rotate (circular), download/upload (vertical), checkmarks, close (×), search, plus, settings
- Charts with numeric axes, maps, photos and illustrations of real things
- Icons that contain Latin letters or numbers

Code:

```css
[dir="rtl"] .icon-directional { transform: scaleX(-1); }
```

Tailwind: `rtl:-scale-x-100` (or `rtl:rotate-180` for simple arrows). In React icon libraries, add the class only to directional icons.

## Numbers, dates and money

```js
const n = new Intl.NumberFormat('ar-EG', { numberingSystem: 'latn' }).format(12500); // "12,500"
const price = new Intl.NumberFormat('ar-SA', { style: 'currency', currency: 'SAR', numberingSystem: 'latn' }).format(499);
const d = new Intl.DateTimeFormat('ar-EG', { dateStyle: 'long', numberingSystem: 'latn' }).format(new Date());
```

- Pick Western (123) or Arabic-Indic (١٢٣) digits once per site, in copy and in formatted values. Drop `numberingSystem: 'latn'` if you chose Arabic-Indic.
- Percentages, ranges and prices with symbols go inside `dir="ltr"` when written in Arabic sentences.
- Phone numbers are always LTR, with the country code first.
- Do not mirror numbers inside charts or tables; align numeric table columns to the end and use tabular figures (`font-variant-numeric: tabular-nums`).

## Forms

```html
<label for="name">الاسم</label>
<input id="name" type="text" autocomplete="name">

<label for="email">الإيميل</label>
<input id="email" type="email" dir="ltr" autocomplete="email" placeholder="name@company.com">

<label for="phone">رقم الموبايل</label>
<input id="phone" type="tel" dir="ltr" autocomplete="tel" placeholder="+20 100 123 4567">
```

- Labels, help text and errors in Arabic, aligned to the start (right).
- `dir="ltr"` on email, URL, phone, card, code, password and username fields, plus `text-align: right` so the value lines up with the Arabic fields above and below. Keep their label in Arabic.
- `type="date"` follows the page direction; the native picker is fine, but check it at phone width.
- Input icons (search, eye) sit at the inline end or start with logical properties, not `right: 12px`.
- Error messages say what happened and how to fix it, in the brand's Arabic register: "الإيميل ده مش صحيح. اكتبه بالشكل ده: name@company.com".
- Checkbox and radio order follows `dir` automatically; the control sits at the start (right).
