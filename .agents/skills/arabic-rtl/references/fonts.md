# Arabic typefaces

All of these are free on Google Fonts. Load only the weights you use, and only weights the family actually has (column 2).

| Typeface | Weights on Google Fonts | Feel | Good for | Optional Latin pair |
|---|---|---|---|---|
| IBM Plex Sans Arabic | 100 to 700 (static) | neutral, technical, very readable | SaaS, dashboards, B2B, long text | IBM Plex Sans |
| Cairo | 200 to 1000 (variable) | friendly, rounded, wide weight range | startups, apps, marketing, social | Cairo's own Latin, Inter, Urbanist |
| Tajawal | 200, 300, 400, 500, 700, 800, 900 (no 600) | clean, light, modern | corporate, finance, clinics | Inter, DM Sans |
| Readex Pro | 160 to 700 (variable) | geometric, contemporary | tech brands, landing pages | Readex Pro's own Latin, Lexend |
| Alexandria | 100 to 900 (variable) | geometric, strong display | headlines, bold brands | Outfit, Poppins |
| Noto Kufi Arabic | 100 to 900 (variable) | sturdy Kufi, many weights | UI, government, multi-script | Noto Sans |
| Almarai | 300, 400, 700, 800 (no 500, 600) | simple, Gulf-market familiar | retail, e-commerce, Gulf brands | Inter |
| Rubik | 300 to 900 (variable) | soft, rounded, has Arabic | consumer apps, playful brands | Rubik |
| El Messiri | 400 to 700 (variable) | elegant, slightly decorative | hospitality, events, luxury headings | Playfair Display, DM Serif |
| Noto Naskh Arabic | 400 to 700 (variable) | traditional Naskh, book-like | articles, long reading, editorial | Source Serif, Noto Serif |
| Amiri | 400, 700 | classical Naskh | Quranic or classical quotes, invitations | EB Garamond |

## Rules
- Use one Arabic family for UI and at most one for display. Kufi/geometric for UI and headlines, Naskh for long reading.
- Most of these Arabic families ship their own Latin letters, so in `font-family: "Tajawal", "DM Sans"` English words render in Tajawal and DM Sans is never used. Two correct options:
  1. Use the Arabic family's own Latin (simplest, consistent): `font-family: "Tajawal", system-ui, sans-serif;`
  2. Want a specific Latin design? Put the Latin-only family FIRST: `font-family: "DM Sans", "Tajawal", system-ui, sans-serif;`. DM Sans has no Arabic letters, so the browser takes Latin from DM Sans and Arabic from Tajawal. (Only works if the Latin font really has no Arabic glyphs.) Digits then come from the Latin font too: pick one whose numerals suit prices (add `font-variant-numeric: lining-nums tabular-nums` if it defaults to old-style figures).
- Load only weights the family has (see the table). Asking for a missing weight (for example `font-semibold`/600 with Tajawal) makes the browser fake a bold. Map Tailwind weights to real ones (`font-medium` 500, `font-bold` 700).
- Arabic glyphs sit lower and taller than Latin. If English words look too big or too small next to Arabic, adjust the Latin family with `size-adjust` in an `@font-face` rule rather than shrinking the Arabic.
- `font-display: swap` and preload the main weight; Arabic fonts are larger files than Latin ones.
- Check these letters render joined and complete in every weight you use: لا، ـهـ، ـة، ي، ئ، ؤ، and diacritics if the copy uses them.
- Never use a Latin-only font and rely on the browser fallback for Arabic: it mixes a random system font into the design.
