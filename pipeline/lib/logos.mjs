// Logo resolution chain, cached in library/logos/ with provenance in index.json:
//   1. library/logos/<slug>.(svg|png)   (hand-placed or previously fetched)
//   2. simple-icons                     (CC0 brand glyphs, monochrome + brand hex)
//   3. Wikidata P154 "logo image"       (Wikimedia Commons file, usually SVG)
//   4. site favicon via Google s2       (needs a domain; raster, last resort)
//   5. null → caller renders a monogram
import fs from "node:fs";
import path from "node:path";
import * as si from "simple-icons";
import { LIB, readJson, writeJson, slugify } from "./util.mjs";

const DIR = path.join(LIB, "logos");
const INDEX = path.join(DIR, "index.json");
const UA = { "User-Agent": "reel-edit/0.1 (local video pipeline)" };
const icons = Object.values(si).filter((x) => x && x.slug);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;
// Wikimedia rate-limits bursts: space requests ≥ 700 ms apart and back off on 429 / HTML error pages.
async function politeFetch(url, opts = {}) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const wait = last + 700 - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    const res = await fetch(url, { headers: UA, redirect: "follow", ...opts });
    const type = res.headers.get("content-type") || "";
    const limited = res.status === 429 || (url.includes("api.php") && !type.includes("json"));
    if (!limited) return res;
    await sleep(Math.min(8000, Number(res.headers.get("retry-after") || 0) * 1000) || 1500 * 2 ** attempt);
  }
  throw new Error(`rate limited: ${url}`);
}

const index = () => (fs.existsSync(INDEX) ? readJson(INDEX) : {});

export async function resolveLogo({ name, slug, wikidata, domain }) {
  slug = slug || slugify(name).replace(/-/g, "");
  const idx = index();
  for (const ext of ["svg", "png"]) {
    const f = path.join(DIR, `${slug}.${ext}`);
    if (fs.existsSync(f)) return { slug, file: f, ...(idx[slug] || { source: "library" }) };
  }

  const icon = icons.find((x) => x.slug === slug || x.title.toLowerCase() === name.toLowerCase());
  if (icon) {
    const f = path.join(DIR, `${slug}.svg`);
    fs.writeFileSync(f, icon.svg.replace("<svg ", `<svg fill="#${icon.hex}" `));
    return record(slug, f, { source: "simple-icons", license: "CC0-1.0 (brand trademark applies)", hex: icon.hex });
  }

  try {
    const hit = await fromWikidata(wikidata || name);
    if (hit) {
      const f = path.join(DIR, `${slug}.${hit.ext}`);
      fs.writeFileSync(f, hit.buf);
      return record(slug, f, { source: "wikidata", entity: hit.entity, url: hit.url, license: "see Wikimedia Commons file page" });
    }
  } catch (e) {
    console.warn(`wikidata lookup failed for ${name}: ${e.message}`);
  }

  if (domain) {
    const res = await fetch(`https://www.google.com/s2/favicons?domain=${domain}&sz=256`, { headers: UA });
    const buf = res.ok ? Buffer.from(await res.arrayBuffer()) : null;
    // PNG IHDR width at byte 16; Google returns a 16px default when it has nothing better.
    if (buf && buf.length > 24 && buf.readUInt32BE(16) >= 128) {
      const f = path.join(DIR, `${slug}.png`);
      fs.writeFileSync(f, buf);
      return record(slug, f, { source: "favicon", url: `https://${domain}` });
    }
  }
  return null;
}

function record(slug, file, meta) {
  const idx = index();
  idx[slug] = { ...meta, fetchedAt: new Date().toISOString() };
  writeJson(INDEX, idx);
  return { slug, file, ...meta };
}

async function fromWikidata(query) {
  let entity = /^Q\d+$/.test(query) ? query : null;
  if (!entity) {
    const s = await (
      await politeFetch(
        `https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=en&type=item&limit=5&search=${encodeURIComponent(query)}`,
      )
    ).json();
    // Prefer an entity that actually has a logo claim.
    for (const cand of s.search || []) {
      const file = await logoClaim(cand.id);
      if (file) return download(cand.id, file);
    }
    return null;
  }
  const file = await logoClaim(entity);
  return file ? download(entity, file) : null;
}

async function logoClaim(id) {
  const r = await (
    await politeFetch(`https://www.wikidata.org/w/api.php?action=wbgetclaims&format=json&property=P154&entity=${id}`)
  ).json();
  const claims = r.claims?.P154 || [];
  const best = claims.find((c) => c.rank === "preferred") || claims[0];
  return best?.mainsnak?.datavalue?.value || null;
}

async function download(entity, file) {
  const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}`;
  const isSvg = /\.svg$/i.test(file);
  const res = await politeFetch(isSvg ? url : `${url}?width=512`);
  if (!res.ok) return null;
  return { entity, url, ext: isSvg ? "svg" : "png", buf: Buffer.from(await res.arrayBuffer()) };
}
