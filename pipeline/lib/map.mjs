// Inline SVG world map: highlighted countries carry data-in so the runtime can light them up.
import fs from "node:fs";
import path from "node:path";
import { geoArea, geoCentroid, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import { ROOT } from "./util.mjs";

const ALIASES = {
  america: "United States of America",
  usa: "United States of America",
  us: "United States of America",
  "united states": "United States of America",
  korea: "South Korea",
  "south korea": "South Korea",
  uk: "United Kingdom",
  britain: "United Kingdom",
  holland: "Netherlands",
  "the netherlands": "Netherlands",
  russia: "Russia",
};

const cache = {};
// 50m detail for zoomed-in maps, 110m when the view spans continents (keeps the HTML small).
function countries(res = "50m") {
  if (!cache[res]) {
    const topo = JSON.parse(fs.readFileSync(path.join(ROOT, `node_modules/world-atlas/countries-${res}.json`), "utf8"));
    cache[res] = feature(topo, topo.objects.countries).features;
  }
  return cache[res];
}

export function findCountry(name, res = "50m") {
  const want = (ALIASES[name.toLowerCase()] || name).toLowerCase();
  return countries(res).find((f) => f.properties.name.toLowerCase() === want);
}

/**
 * @param {{name:string, at:number, label?:string}[]} highlights
 * @param {{width:number, height:number, fit?:"world"|"highlights", colors:object, connectAt?:number}} opts
 */
export function mapSvg(highlights, { width, height, fit = "highlights", colors, idPrefix = "map" }) {
  // Decide detail level from how much of the globe the highlights span.
  let hits = highlights.map((h) => ({ ...h, f: findCountry(h.name, "110m") || findCountry(h.name, "50m") }));
  const lons = hits.filter((h) => h.f).map((h) => geoCentroidLon(h.f));
  const wide = fit === "world" || (lons.length && Math.max(...lons) - Math.min(...lons) > 60);
  const res = wide ? "110m" : "50m";
  hits = highlights.map((h) => ({ ...h, f: findCountry(h.name, res) || findCountry(h.name, "50m") }));
  const missing = hits.filter((h) => !h.f).map((h) => h.name);
  if (missing.length) throw new Error(`map: unknown countries ${missing.join(", ")}`);

  const pad = 40;
  const projection = geoNaturalEarth1();
  // Fit to each country's mainland (largest polygon) so overseas territories don't zoom the map out
  // (the Netherlands' Caribbean islands, France's departments, US Pacific islands).
  const target = fit === "world" ? { type: "Sphere" } : { type: "FeatureCollection", features: hits.map((h) => mainland(h.f)) };
  projection.fitExtent(
    [
      [pad, pad],
      [width - pad, height - pad],
    ],
    target,
  );
  const gp = geoPath(projection).digits(1);

  const base = countries(res)
    .filter((f) => !hits.some((h) => h.f === f))
    .map((f) => {
      const [[x0, y0], [x1, y1]] = gp.bounds(f);
      if (x1 < -50 || y1 < -50 || x0 > width + 50 || y0 > height + 50) return "";
      return `<path d="${gp(f)}"/>`;
    })
    .join("");

  const lit = hits
    .map(
      (h, k) =>
        `<path class="map-hit" data-in="${h.at}" data-anim="fill" data-fill="${colors.accent}" d="${gp(h.f)}" id="${idPrefix}-hit-${k}"/>`,
    )
    .join("");

  // Labels anchored at each country's projected centroid, clamped inside the frame.
  const labels = hits
    .map((h, k) => {
      if (h.label === false) return "";
      let [cx, cy] = gp.centroid(h.f);
      cx = Math.min(width - 90, Math.max(90, cx));
      cy = Math.min(height - 30, Math.max(30, cy));
      return `<div class="map-label" data-in="${h.at + 0.08}" data-anim="pop" style="left:${cx.toFixed(0)}px;top:${cy.toFixed(0)}px" id="${idPrefix}-label-${k}"><span>${h.label || h.name}</span></div>`;
    })
    .join("");

  return `<div class="map" data-layout-allow-overflow style="width:${width}px;height:${height}px">
  <svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
    <g class="map-base" fill="${colors.mapLand}" stroke="${colors.mapStroke}" stroke-width="0.6">${base}</g>
    <g class="map-lit" fill="${colors.mapLand}" stroke="${colors.mapStroke}" stroke-width="0.8">${lit}</g>
  </svg>
  ${labels}
</div>`;
}

function geoCentroidLon(f) {
  return geoCentroid(f)[0];
}

function mainland(f) {
  if (f.geometry.type !== "MultiPolygon") return f;
  const polys = f.geometry.coordinates.map((c) => ({ type: "Polygon", coordinates: c }));
  const biggest = polys.reduce((a, b) => (geoArea(b) > geoArea(a) ? b : a));
  return { ...f, geometry: biggest };
}
