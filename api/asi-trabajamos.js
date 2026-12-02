// Galería "Así Trabajamos": listado público y carga protegida por clave (ASI_PIN).
// Fotos en Vercel Blob (BLOB_READ_WRITE_TOKEN lo crea Vercel al conectar el almacenamiento).
import { put, list, del } from "@vercel/blob";
import { createHash, timingSafeEqual, randomBytes } from "node:crypto";

const PREFIX = "asi-trabajamos/";
const PPREFIX = "productos/";                // fotos reales de mostrador por producto
const SLUG = /^[a-z0-9-]{1,48}$/;
const MAX_BYTES = 3 * 1024 * 1024;           // 3 MB por foto (ya comprimida en el celular)
const MAX_FAILS = 5, BLOCK_MS = 15 * 60 * 1000; // 5 intentos fallidos → 15 min bloqueado
const fails = new Map();                     // por instancia: freno básico a la fuerza bruta

const ip = (req) => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "anon";
const sha = (s) => createHash("sha256").update(String(s)).digest();
function pinOk(pin) {
  const real = process.env.ASI_PIN;
  if (!real || typeof pin !== "string" || !/^\d{4,8}$/.test(pin)) return false;
  return timingSafeEqual(sha(pin), sha(real));
}
function blocked(k) { const f = fails.get(k); return f && f.n >= MAX_FAILS && Date.now() - f.t < BLOCK_MS; }
function fail(k) { const f = fails.get(k); const n = f && Date.now() - f.t < BLOCK_MS ? f.n + 1 : 1; fails.set(k, { n, t: Date.now() }); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b64u = (s) => Buffer.from(s, "utf8").toString("base64url");
const unb64u = (s) => { try { return Buffer.from(s, "base64url").toString("utf8"); } catch { return ""; } };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET" && req.query && req.query.productos) {
      const r = await list({ prefix: PPREFIX, limit: 1000 });
      const map = {};
      for (const b of r.blobs) {
        const m = /^productos\/([a-z0-9-]+)--(\d+)(?:__([A-Za-z0-9_-]+))?\.jpg$/.exec(b.pathname);
        if (!m) continue;
        const prev = map[m[1]];
        if (!prev || +m[2] > prev.t) map[m[1]] = { t: +m[2], url: b.url, credit: m[3] ? unb64u(m[3]) : "" };
      }
      return res.status(200).json({ productos: map });
    }
    if (req.method === "GET") {
      const out = []; let cursor;
      do {
        const r = await list({ prefix: PREFIX, limit: 1000, cursor });
        out.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined;
      } while (cursor);
      const photos = out
        .filter((b) => /\.jpg$/i.test(b.pathname))
        .map((b) => {
          const name = b.pathname.slice(PREFIX.length).replace(/\.jpg$/i, "");
          const cap = name.includes("__") ? unb64u(name.split("__")[1]) : "";
          return { url: b.url, caption: cap, uploadedAt: b.uploadedAt, size: b.size };
        })
        .sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
      return res.status(200).json({ photos });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "method" });

    const k = ip(req);
    if (blocked(k)) return res.status(429).json({ error: "blocked" });
    const { action, pin } = req.body || {};
    if (!pinOk(pin)) { fail(k); await wait(700); return res.status(401).json({ error: "pin" }); }
    fails.delete(k);

    if (action === "check") return res.status(200).json({ ok: true });

    if (action === "upload") {
      const { data, caption } = req.body;
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(data || ""));
      if (!m) return res.status(400).json({ error: "format" });
      const buf = Buffer.from(m[1], "base64");
      if (buf.length > MAX_BYTES) return res.status(413).json({ error: "size" });
      if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) return res.status(400).json({ error: "format" });
      const cap = String(caption || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 90);
      const path = `${PREFIX}${Date.now()}-${randomBytes(4).toString("hex")}${cap ? "__" + b64u(cap) : ""}.jpg`;
      const blob = await put(path, buf, { access: "public", contentType: "image/jpeg", addRandomSuffix: false });
      return res.status(200).json({ ok: true, url: blob.url });
    }

    if (action === "product" || action === "product-reset") {
      const slug = String(req.body.slug || "");
      if (!SLUG.test(slug)) return res.status(400).json({ error: "slug" });
      const old = await list({ prefix: `${PPREFIX}${slug}--`, limit: 100 });
      if (action === "product-reset") {
        if (old.blobs.length) await del(old.blobs.map((b) => b.url));
        return res.status(200).json({ ok: true });
      }
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body.data || ""));
      if (!m) return res.status(400).json({ error: "format" });
      const buf = Buffer.from(m[1], "base64");
      if (buf.length > MAX_BYTES) return res.status(413).json({ error: "size" });
      if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) return res.status(400).json({ error: "format" });
      const credit = String(req.body.credit || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 120);
      const path = `${PPREFIX}${slug}--${Date.now()}${credit ? "__" + b64u(credit) : ""}.jpg`;
      const blob = await put(path, buf, { access: "public", contentType: "image/jpeg", addRandomSuffix: false });
      if (old.blobs.length) await del(old.blobs.map((b) => b.url));
      return res.status(200).json({ ok: true, url: blob.url });
    }

    if (action === "delete") {
      const url = String(req.body.url || "");
      let u; try { u = new URL(url); } catch { return res.status(400).json({ error: "url" }); }
      if (!u.hostname.endsWith(".blob.vercel-storage.com") || !u.pathname.startsWith("/" + PREFIX))
        return res.status(400).json({ error: "url" });
      await del(url);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: "action" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "server" });
  }
}
