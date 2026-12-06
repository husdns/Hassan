const APP_ID = "278e16ac-df8a-433d-b55c-9d0cc628355a";
const DB = "https://euphrates-124eb-default-rtdb.firebaseio.com/furat/users/";
const MAX_UPLOAD = 90 * 1024 * 1024; /* حد الطلب الواحد في Cloudflare للخطة المجانية 100MB */
const EXT = {
  "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov", "video/3gpp": "3gp", "video/x-matroska": "mkv",
  "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp",
  "audio/webm": "weba", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/aac": "aac", "audio/wav": "wav"
};

async function authed(uid, ph) {
  if (!uid || !ph) return false;
  const u = await (await fetch(DB + encodeURIComponent(uid) + ".json")).json();
  return !!(u && u.passHash && u.passHash === ph);
}
async function userOf(uid, ph) {
  if (!uid || !ph) return null;
  const u = await (await fetch(DB + encodeURIComponent(uid) + ".json")).json();
  return u && u.passHash && u.passHash === ph ? u : null;
}
const HW = "https://euphrates-124eb-default-rtdb.firebaseio.com/furat/homeworks.json";
/* تاريخ اليوم بتوقيت بغداد: نسخة واحدة لكل يوم */
const dayKey = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    /* ===== رفع ملف إلى R2 (للكادر المسجّل فقط) ===== */
    if (path === "/upload" && request.method === "POST") {
      try {
        if (!env.BUCKET) return json({ error: "R2_OFF" }, 501);
        const uid = request.headers.get("X-Uid"), ph = request.headers.get("X-Ph");
        if (!(await authed(uid, ph))) return json({ error: "unauthorized" }, 401);
        const type = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
        const ext = EXT[type];
        if (!ext) return json({ error: "نوع الملف غير مسموح" }, 415);
        const len = parseInt(request.headers.get("Content-Length") || "0", 10);
        if (!len) return json({ error: "الحجم غير معروف" }, 411);
        if (len > MAX_UPLOAD) return json({ error: "الملف أكبر من الحد المسموح" }, 413);
        let name = "";
        try { name = decodeURIComponent(request.headers.get("X-Name") || "").slice(0, 100); } catch (_) {}
        const key = "u/" + Date.now().toString(36) + "-" + crypto.randomUUID().slice(0, 8) + "." + ext;
        await env.BUCKET.put(key, request.body, { httpMetadata: { contentType: type }, customMetadata: { by: String(uid), name } });
        return json({ key, url: "/f/" + key });
      } catch (e) {
        return json({ error: String(e) }, 500);
      }
    }

    /* ===== عرض/تشغيل الملفات (يدعم التقديم داخل الفيديو Range) ===== */
    if (path.startsWith("/f/") && (request.method === "GET" || request.method === "HEAD")) {
      if (!env.BUCKET) return new Response("R2 not configured", { status: 501 });
      const key = decodeURIComponent(path.slice(3));
      if (!key.startsWith("u/")) return new Response("not found", { status: 404 });
      const hasRange = request.headers.has("Range");
      const obj = await env.BUCKET.get(key, hasRange ? { range: request.headers } : undefined);
      if (!obj) return new Response("not found", { status: 404 });
      const h = new Headers();
      obj.writeHttpMetadata(h);
      h.set("ETag", obj.httpEtag);
      h.set("Accept-Ranges", "bytes");
      h.set("Cache-Control", "public, max-age=31536000, immutable");
      h.set("X-Content-Type-Options", "nosniff");
      let status = 200;
      if (hasRange && obj.range) {
        const r = obj.range;
        let start, end;
        if (r.suffix !== undefined) { start = obj.size - r.suffix; end = obj.size - 1; }
        else { start = r.offset || 0; end = start + (r.length !== undefined ? r.length : obj.size - start) - 1; }
        h.set("Content-Range", "bytes " + start + "-" + end + "/" + obj.size);
        h.set("Content-Length", String(end - start + 1));
        status = 206;
      } else {
        h.set("Content-Length", String(obj.size));
      }
      return new Response(request.method === "HEAD" ? null : obj.body, { status, headers: h });
    }

    /* ===== حذف ملف من R2 ===== */
    if (path === "/delete-file" && request.method === "POST") {
      try {
        if (!env.BUCKET) return json({ error: "R2_OFF" }, 501);
        const { uid, ph, key } = await request.json();
        if (!(await authed(uid, ph))) return json({ error: "unauthorized" }, 401);
        if (typeof key !== "string" || !key.startsWith("u/") || key.includes("..")) return json({ error: "bad key" }, 400);
        await env.BUCKET.delete(key);
        return json({ ok: true });
      } catch (e) {
        return json({ error: String(e) }, 500);
      }
    }

    /* ===== النسخ الاحتياطي اليومي للواجبات في R2 =====
       أي زيارة للموقع تطلبه، والخادم ينشئ نسخة واحدة فقط لليوم (لا يكتب فوق نسخة موجودة).
       البيانات تُقرأ من قاعدة البيانات مباشرة على الخادم، لا من المتصفح. */
    if (path === "/hw-backup" && request.method === "POST") {
      try {
        if (!env.BUCKET) return json({ error: "R2_OFF" }, 501);
        const key = "b/hw/" + dayKey() + ".json";
        if (await env.BUCKET.head(key)) return json({ ok: true, key, created: false });
        const r = await fetch(HW);
        if (!r.ok) return json({ error: "db " + r.status }, 502);
        const txt = await r.text();
        let n = 0; try { n = Object.keys(JSON.parse(txt) || {}).length; } catch (_) { return json({ error: "bad db json" }, 502); }
        await env.BUCKET.put(key, txt, { httpMetadata: { contentType: "application/json" }, customMetadata: { count: String(n), at: String(Date.now()) } });
        return json({ ok: true, key, created: true, count: n });
      } catch (e) {
        return json({ error: String(e) }, 500);
      }
    }
    /* قائمة النسخ / قراءة نسخة: للمدير والمعاون فقط */
    if ((path === "/hw-backups" || path === "/hw-backup-get") && request.method === "POST") {
      try {
        if (!env.BUCKET) return json({ error: "R2_OFF" }, 501);
        const { uid, ph, key } = await request.json();
        const u = await userOf(uid, ph);
        if (!u || (u.role !== "manager" && u.role !== "vice")) return json({ error: "unauthorized" }, 401);
        if (path === "/hw-backups") {
          const out = []; let cursor;
          do {
            const l = await env.BUCKET.list({ prefix: "b/hw/", cursor, include: ["customMetadata"] });
            l.objects.forEach(o => out.push({ key: o.key, size: o.size, count: +(o.customMetadata && o.customMetadata.count || 0), at: +(o.customMetadata && o.customMetadata.at || 0) || o.uploaded.getTime() }));
            cursor = l.truncated ? l.cursor : undefined;
          } while (cursor);
          return json({ ok: true, list: out.sort((a, b) => b.key.localeCompare(a.key)) });
        }
        if (typeof key !== "string" || !/^b\/hw\/\d{4}-\d{2}-\d{2}\.json$/.test(key)) return json({ error: "bad key" }, 400);
        const obj = await env.BUCKET.get(key);
        if (!obj) return json({ error: "not found" }, 404);
        return new Response(obj.body, { headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
      } catch (e) {
        return json({ error: String(e) }, 500);
      }
    }

    if (path === "/send-push" && request.method === "POST") {
      try {
        const { uid, ph, title, body, classType, sendAfter } = await request.json();
        if (!uid || !ph || !title) return new Response("bad request", { status: 400 });
        if (!(await authed(uid, ph))) return new Response("unauthorized", { status: 401 });
        const key = String(env.ONESIGNAL_REST_KEY || "").trim();
        if (!key) return json({ errors: ["ONESIGNAL_REST_KEY is not set"] }, 500);
        /* المفاتيح الجديدة (os_v2_...) تستخدم Key، والقديمة تستخدم Basic */
        const auth = (key.startsWith("os_v2_") ? "Key " : "Basic ") + key;
        const site = url.origin;
        const r = await fetch("https://api.onesignal.com/notifications", {
          method: "POST",
          headers: { "Content-Type": "application/json; charset=utf-8", "Authorization": auth },
          body: JSON.stringify({
            app_id: APP_ID,
            target_channel: "push",
            filters: classType ? [{ field: "tag", key: "class", relation: "=", value: String(classType) }] : [{ field: "tag", key: "class", relation: "exists" }],
            headings: { ar: String(title).slice(0, 120), en: String(title).slice(0, 120) },
            contents: { ar: String(body || " ").slice(0, 300), en: String(body || " ").slice(0, 300) },
            web_url: site + "/",
            chrome_web_icon: site + "/icon-192.png",
            firefox_icon: site + "/icon-192.png",
            chrome_web_badge: site + "/icon-maskable-192.png",
            priority: 10,
            ttl: 259200,
            ...(typeof sendAfter === "string" && !isNaN(Date.parse(sendAfter)) ? { send_after: new Date(sendAfter).toISOString() } : {})
          })
        });
        return new Response(await r.text(), { status: r.status, headers: { "Content-Type": "application/json" } });
      } catch (e) {
        return new Response(String(e), { status: 500 });
      }
    }
    return env.ASSETS.fetch(request);
  }
};
