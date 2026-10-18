// float-screens components: storyboard row → the BODY of one floating screen. compose.mjs owns placement and
// motion (it wraps every body in an untimed, GSAP-driven wrapper outside the chapter clips, because a <video> must
// never sit inside a timed wrapper). build.mjs also calls these for its chapter HTML, which compose ignores.
//
// Media (`src`): a path relative to the project (research/media/x.mp4, evidence/y.jpg). compose copies it into the
// build and passes `media` = { url, video, w, h, start, dur, mediaStart } on the row.
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// The picture inside a screen: a timed <video> (own data-start, never nested in a timed element) or an <img>.
// `zoom` + `pos` crop into the footage (e.g. the phone screen inside a hand-held clip).
export function mediaHtml(row) {
  const m = row.media;
  if (!m) return `<div class="fs-media fs-empty"></div>`;
  const pos = row.pos || "50% 50%";
  const style = `object-position:${pos};transform-origin:${pos};${row.zoom ? `transform:scale(${row.zoom});` : ""}`;
  if (m.video)
    return `<div class="fs-media"><video id="${row.id}-v" src="${m.url}" data-start="${m.start}" data-duration="${m.dur}" data-media-start="${m.mediaStart}" data-track-index="${m.track}" muted playsinline style="${style}"></video></div>`;
  return `<div class="fs-media"><img src="${m.url}" alt="" style="${style}"></div>`;
}

const sheen = `<i class="fs-sheen"></i>`;
const tick = `<svg class="fs-tick" viewBox="0 0 22 22"><path fill="#1d9bf0" d="M20.4 11c0-1.3-.8-2.5-2-3 .4-1.2.1-2.6-.8-3.5s-2.3-1.2-3.5-.8c-.5-1.2-1.7-2-3-2s-2.5.8-3 2c-1.2-.4-2.6-.1-3.5.8S3.5 6.8 3.9 8c-1.2.5-2 1.7-2 3s.8 2.5 2 3c-.4 1.2-.1 2.6.8 3.5s2.3 1.2 3.5.8c.5 1.2 1.7 2 3 2s2.5-.8 3-2c1.2.4 2.6.1 3.5-.8s1.2-2.3.8-3.5c1.2-.5 2-1.7 2-3z"/><path fill="#fff" d="M9.6 14.7 6.5 11.6l1.3-1.3 1.8 1.8 4.6-4.6 1.3 1.3z"/></svg>`;
const xLogo = `<svg class="fs-xlogo" viewBox="0 0 24 24"><path fill="#e7e9ea" d="M18.2 2.3h3.4l-7.4 8.4 8.7 11.5h-6.8l-5.3-7-6.1 7H1.3l7.9-9L.9 2.3h7l4.8 6.4 5.5-6.4zm-1.2 17.9h1.9L7.1 4.2H5.1l11.9 16z"/></svg>`;

export const components = {
  // A phone mockup playing footage. {src, at, until?, mediaStart?, zoom?, pos?, enter?, full?, tilt?}
  phone: (row) =>
    `<div class="fs-phone"><div class="fs-phone-screen">${mediaHtml(row)}<i class="fs-island"></i>${row.label ? `<span class="fs-label">${esc(row.label)}</span>` : ""}</div>${sheen}</div>`,

  // A floating app / browser window: traffic lights + title over landscape footage or a photo. {src, title?, …}
  window: (row) =>
    `<div class="fs-window"><div class="fs-chrome"><i></i><i></i><i></i><b>${esc(row.title || "")}</b></div>${mediaHtml(row)}${sheen}</div>`,

  // An X post: avatar, name, tick, handle, the post's own video/photo. `text` only verbatim from the post.
  xpost: (row) => {
    const av = row.avatarMedia ? `<img src="${row.avatarMedia}" alt="">` : `<span>${esc((row.name || "?").slice(0, 1))}</span>`;
    return `<div class="fs-xpost"><div class="fs-xhead"><div class="fs-av">${av}</div><div class="fs-who"><b>${esc(row.name || "")}${row.verified === false ? "" : tick}</b><span>${esc(row.handle || "")}${row.date ? ` · ${esc(row.date)}` : ""}</span></div>${xLogo}</div>${row.text ? `<p class="fs-xtext">${esc(row.text)}</p>` : ""}${row.media ? mediaHtml(row) : ""}${sheen}</div>`;
  },

  // A glossy photo card with an optional caption strip. {src, caption?}
  photo: (row) => `<div class="fs-photo">${mediaHtml(row)}${row.caption ? `<span class="fs-photo-cap">${esc(row.caption)}</span>` : ""}${sheen}</div>`,

  // iOS-style notification banner. {app, title, body, icon: messages|settings|alert|lock}
  notif: (row) =>
    `<div class="fs-notif"><i class="fs-app ${esc(row.icon || "messages")}"></i><div class="fs-ntext"><div class="fs-nrow"><span>${esc(row.app || "Messages")}</span><span>${esc(row.time || "now")}</span></div><b>${esc(row.title || "")}</b><p>${esc(row.body || "")}</p></div></div>`,

  // Kinetic word: a small lead line + the key word big (serif italic accent, or `style: "block"`). {lead?, text, style?}
  word: (row) =>
    `<div class="fs-word ${row.style || "serif"}">${row.lead ? `<span class="fs-lead">${esc(row.lead)}</span>` : ""}<b>${esc(row.text)}</b></div>`,

  // A pill chip: {text, icon?: dot|check|x|lock, tone?: accent|alert|blue|plain}
  badge: (row) => `<div class="fs-badge ${row.tone || "plain"}"><i class="fs-bicon ${row.icon || "dot"}"></i>${esc(row.text)}</div>`,

  // A rubber-stamp slam. {text}
  stamp: (row) => `<div class="fs-stamp"><b>${esc(row.text)}</b></div>`,

  // Face punch-in (hard cut to a tighter crop on a punch line). {at, until?, zoom?} — no body.
  punch: () => "",
};
