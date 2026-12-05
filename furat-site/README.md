# إعدادية الفرات للبنين — تطبيق المدرسة

تطبيق ويب (PWA) على Cloudflare Pages، وقاعدة البيانات Firebase، والإشعارات عبر OneSignal.

## هيكل الملفات

| الملف | ما فيه |
| --- | --- |
| `index.html` | الهيكل فقط: الرأس والتبويبات والنوافذ، وشاشة الافتتاح وسكربتها الصغير |
| `css/app.css` | نظام التصميم كاملاً: الرموز (الألوان والحركة والزوايا)، المكوّنات، الوضع الليلي، تقليل الحركة |
| `js/app.js` | منطق التطبيق: البيانات، النشر، الإشعارات، الجدول، الدرجات، الشرح التعريفي، العمل بدون إنترنت |
| `js/motion.js` | طبقة الحركة: مؤشر التبويبات، انتقالات View Transitions، بطاقة الإشعار، القصاصات الذهبية، تصغير الرأس |
| `_worker.js` | الخادم: إرسال الإشعارات (`/send-push`)، ورفع الملفات إلى R2 وحذفها |
| `OneSignalSDKWorker.js` | عامل الخدمة: إشعارات OneSignal + التخزين للعمل بدون إنترنت |

## عند تعديل CSS أو JS

ارفع رقم الإصدار `?v=` في ثلاثة أماكن معاً، وإلا سيبقى المستخدمون على النسخة القديمة:

1. `index.html` (روابط `app.css` و`app.js` و`motion.js`)
2. `OneSignalSDKWorker.js` في قائمة `CORE`
3. `VER` في `OneSignalSDKWorker.js` (الحالي `furat-v19`، التالي `furat-v20`)

## إعدادات Cloudflare المطلوبة

- `ONESIGNAL_REST_KEY`: مفتاح REST من OneSignal (يدعم الصيغة الجديدة `os_v2_...` والقديمة)
- `BUCKET`: ربط R2 لرفع الصور والفيديو والملفات

## فحوص الجودة قبل النشر

```bash
python3 .agents/skills/arabic-rtl/scripts/rtl_audit.py index.html css/app.css js/app.js js/motion.js
.agents/skills/impeccable/scripts/impeccable detect --json index.html css/app.css js/app.js js/motion.js
```

## نظام التصميم (v18 «الفرات»)

- الألوان: الحبر `#0E1B2C`، النهر `#1F4E79`، الذهب `#D4AF37`، الحجر `#EEF1F5`، القصب `#2F7D5B`.
- الخطوط: El Messiri للعناوين، IBM Plex Sans Arabic للنص.
- الزوايا حسب المستوى: قسم 20، صف 14، زر 12، شارة دائرية.
- الحركة: نوابض `--spring` و`--spring-soft` و`--spring-pop` (منحنيات `linear()` محسوبة من معادلة النابض)، على `transform` و`opacity` فقط.
- الأيقونات: Font Awesome فقط. لا إيموجي في الأزرار أو العناوين أو الرسائل.
