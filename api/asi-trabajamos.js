// Galería "Así Trabajamos" y fotos reales de producto, en Vercel Blob.
//
// Rapidez y cupo (plan Hobby: 1 GB de almacenamiento, 2.000 operaciones avanzadas al mes;
// listar y subir son operaciones avanzadas):
//  - Las visitas NO listan archivos: leen meta/manifest.json directamente desde la CDN de Blob.
//  - Solo las escrituras (con clave) listan el almacenamiento y reescriben el índice.
//  - El índice lleva el espacio usado y las operaciones del mes para mostrar el indicador
//    y bloquear subidas antes de pasar el cupo gratuito.
import { put, list, del } from "@vercel/blob";
import { createHash, timingSafeEqual, randomBytes } from "node:crypto";

const PREFIX = "asi-trabajamos/";
const PPREFIX = "productos/";
const MANIFEST = "meta/manifest.json";
const SLUG = /^[a-z0-9-]{1,48}$/;
const MAX_BYTES = 3 * 1024 * 1024;               // por foto (ya comprimida en el celular)
const STORAGE_LIMIT = 1024 * 1024 * 1024;        // 1 GB incluido en Hobby
const STORAGE_CAP = Math.floor(STORAGE_LIMIT * 0.95);
const OPS_LIMIT = 2000;                          // operaciones avanzadas incluidas por mes
const OPS_CAP = 1850;                            // margen para listados y otras operaciones
const OPS_PER_UPLOAD = 3;                        // subir + listar + reescribir índice
const MAX_FAILS = 5, BLOCK_MS = 15 * 60 * 1000;
const fails = new Map();

const ip = (req) => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "anon";
const sha = (s) => createHash("sha256").update(String(s)).digest();
function pinOk(pin) {
  const real = process.env.ASI_PIN;
  if (!real || typeof pin !== "string" || pin.length < 3 || pin.length > 32) return false;
  // sin distinguir mayúsculas: el celular puede poner la primera letra en mayúscula
  return timingSafeEqual(sha(pin.trim().toLowerCase()), sha(real.trim().toLowerCase()));
}
function blocked(k) { const f = fails.get(k); return f && f.n >= MAX_FAILS && Date.now() - f.t < BLOCK_MS; }
function fail(k) { const f = fails.get(k); const n = f && Date.now() - f.t < BLOCK_MS ? f.n + 1 : 1; fails.set(k, { n, t: Date.now() }); }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b64u = (s) => Buffer.from(s, "utf8").toString("base64url");
const unb64u = (s) => { try { return Buffer.from(s, "base64url").toString("utf8"); } catch { return ""; } };
const month = () => new Date().toISOString().slice(0, 7);
function storeBase() {
  const m = /^vercel_blob_rw_([A-Za-z0-9]+)_/.exec(process.env.BLOB_READ_WRITE_TOKEN || "");
  return m ? `https://${m[1].toLowerCase()}.public.blob.vercel-storage.com` : null;
}

async function readManifest() {
  const base = storeBase(); if (!base) return null;
  try {
    const r = await fetch(`${base}/${MANIFEST}?nc=${Date.now()}`, { cache: "no-store" });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

// Reconstruye el índice desde el almacenamiento (1 operación de listado por cada 1.000 archivos).
async function rebuild(prev, opsUsed) {
  const all = []; let cursor, lists = 0;
  do { const r = await list({ limit: 1000, cursor }); lists++; all.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
  let bytes = 0; const photos = []; const productos = {};
  for (const b of all) {
    if (b.pathname === MANIFEST) continue;
    bytes += b.size;
    if (b.pathname.startsWith(PREFIX) && /\.jpg$/i.test(b.pathname)) {
      const name = b.pathname.slice(PREFIX.length).replace(/\.jpg$/i, "");
      photos.push({ url: b.url, caption: name.includes("__") ? unb64u(name.split("__")[1]) : "", uploadedAt: b.uploadedAt, size: b.size });
    }
    const m = /^productos\/([a-z0-9-]+)--(\d+)(?:__([A-Za-z0-9_-]+))?\.jpg$/.exec(b.pathname);
    if (m && (!productos[m[1]] || +m[2] > productos[m[1]].t)) productos[m[1]] = { t: +m[2], url: b.url, credit: m[3] ? unb64u(m[3]) : "", size: b.size };
  }
  photos.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  const sameMonth = prev && prev.usage && prev.usage.month === month();
  const ops = (sameMonth ? prev.usage.ops : 0) + opsUsed + lists + 1; // +1: escritura del índice
  const man = {
    v: 2, updatedAt: new Date().toISOString(), photos, productos,
    usage: { bytes, files: all.length, storageLimit: STORAGE_LIMIT, storageCap: STORAGE_CAP, month: month(), ops, opsLimit: OPS_LIMIT, opsCap: OPS_CAP, opsPerUpload: OPS_PER_UPLOAD },
  };
  await put(MANIFEST, JSON.stringify(man), { access: "public", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });
  return man;
}

function quotaError(man, incoming) {
  const u = man && man.usage; if (!u) return null;
  const ops = u.month === month() ? u.ops : 0;
  if (ops + OPS_PER_UPLOAD > OPS_CAP) return "ops";
  if (u.bytes + incoming > STORAGE_CAP) return "storage";
  return null;
}
function jpeg(data) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(data || ""));
  if (!m) return null;
  const buf = Buffer.from(m[1], "base64");
  if (buf.length > MAX_BYTES || !(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) return null;
  return buf;
}

export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      // Respaldo para el navegador si el índice aún no existe; la CDN lo guarda 5 minutos.
      res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=86400");
      const man = (await readManifest()) || (await rebuild(null, 0));
      return res.status(200).json({ ...man, base: storeBase() });
    }
    res.setHeader("Cache-Control", "no-store");
    if (req.method !== "POST") return res.status(405).json({ error: "method" });

    const k = ip(req);
    if (blocked(k)) return res.status(429).json({ error: "blocked" });
    const { action, pin } = req.body || {};
    if (!pinOk(pin)) { fail(k); await wait(700); return res.status(401).json({ error: "pin" }); }
    fails.delete(k);

    const prev = await readManifest();
    if (action === "check") return res.status(200).json({ ok: true, manifest: prev || (await rebuild(null, 0)) });

    if (action === "upload") {
      const buf = jpeg(req.body.data); if (!buf) return res.status(400).json({ error: "format" });
      const q = quotaError(prev, buf.length); if (q) return res.status(507).json({ error: "quota", kind: q, manifest: prev });
      const cap = String(req.body.caption || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 90);
      await put(`${PREFIX}${Date.now()}-${randomBytes(4).toString("hex")}${cap ? "__" + b64u(cap) : ""}.jpg`, buf, { access: "public", contentType: "image/jpeg", addRandomSuffix: false });
      return res.status(200).json({ ok: true, manifest: await rebuild(prev, 1) });
    }

    if (action === "product" || action === "product-reset") {
      const slug = String(req.body.slug || "");
      if (!SLUG.test(slug)) return res.status(400).json({ error: "slug" });
      const cur = prev && prev.productos && prev.productos[slug];
      if (action === "product-reset") {
        if (cur) await del(cur.url);
        return res.status(200).json({ ok: true, manifest: await rebuild(prev, 0) });
      }
      const buf = jpeg(req.body.data); if (!buf) return res.status(400).json({ error: "format" });
      const q = quotaError(prev, buf.length); if (q) return res.status(507).json({ error: "quota", kind: q, manifest: prev });
      const credit = String(req.body.credit || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 120);
      await put(`${PPREFIX}${slug}--${Date.now()}${credit ? "__" + b64u(credit) : ""}.jpg`, buf, { access: "public", contentType: "image/jpeg", addRandomSuffix: false });
      if (cur) await del(cur.url);
      return res.status(200).json({ ok: true, manifest: await rebuild(prev, 1) });
    }

    if (action === "delete") {
      const url = String(req.body.url || "");
      let u; try { u = new URL(url); } catch { return res.status(400).json({ error: "url" }); }
      if (!u.hostname.endsWith(".blob.vercel-storage.com") || !u.pathname.startsWith("/" + PREFIX)) return res.status(400).json({ error: "url" });
      await del(url);
      return res.status(200).json({ ok: true, manifest: await rebuild(prev, 0) });
    }
    return res.status(400).json({ error: "action" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "server" });
  }
}
