// 📸 끼룩 화면 HTML(순수: DOM을 모름). 피드(위 프로필 동그라미 줄 + 글 목록)와 갈매미 프로필(고른 사진, 고르다 만 사진, 올린 사진 격자).
//  · 사진은 render/gullPhotos.js가 찍음: 이미 찍은 것은 src를 바로, 아직이면 빈 img(data-ph 열쇠)와 찍을 목록(shots)을 돌려줌 → hud가 찍히는 대로 채움
//  · 글은 모두 이스케이프(이름은 플레이어가 지음). 플레이어 글: 가운뎃점과 괄호를 쓰지 않음
import { JOBS } from "../data/catalog.js";
import { avatarHtml } from "./homeApps.js";
import { kEmpty, kEsc } from "./phoneKit.js";
import { affinity, friendStage } from "../units/mind.js";
import { josa } from "../util.js";
import { KR } from "../world/kiruk.js";

export const KR_PROF_PX = 240, KR_POST_PX = 360;
const krAgo = (at, now) => { const s = Math.max(0, Math.floor((now - at) / 1000)); return s < 60 ? "방금" : s < 3600 ? `${Math.floor(s / 60)}분 전` : s < 86400 ? `${Math.floor(s / 3600)}시간 전` : `${Math.floor(s / 86400)}일 전`; };
/** 사진 칸 만드는 도구(찍을 목록을 모음) */
function krImgKit(photos) {
  const shots = new Map();
  const img = (key, ph, size, cls, alt) => {
    const url = photos?.peek?.(key) || null; if (!url && photos && ph) shots.set(key, { ph, size });
    return `<img class="${cls}" alt="${kEsc(alt)}" data-ph="${kEsc(key)}"${url ? ` src="${url}"` : ""} decoding="async">`;
  };
  return { shots, img };
}
/** 갈매미 얼굴: 프로필 사진이 있으면 그 사진, 없으면 메시지 앱과 같은 그린 얼굴 */
function krFace(w, kit, uid, u, size = "sm") {
  const p = w?.kiruk?.prof?.[String(uid)];
  if (p && kit.photos) return `<span class="kr-av ${size}" aria-hidden="true">${kit.img(KR.krProfKey(uid, p), p.ph, KR_PROF_PX, "kr-avimg", "")}</span>`;
  return avatarHtml(`u:${uid}`, { u, icon: JOBS[u?.job]?.icon || "🐦", gone: !u }, size === "md" ? "" : size);
}
/** 피드 HTML → { html, shots } */
export function kirukFeedHtml(w, { photos = null, now = Date.now(), focus = null } = {}) {
  const box = w?.kiruk, kit = { ...krImgKit(photos), photos }, units = w?.units || [];
  const unitOf = id => units.find(o => String(o.unitId) === String(id)) || null;
  const strip = units.length ? `<div class="kr-strip" role="list" aria-label="갈매미 프로필">${units.map(u => { const has = !!box?.prof?.[String(u.unitId)];
    return `<button type="button" class="kr-sq" role="listitem" data-krprof="${kEsc(u.unitId)}">${krFace(w, kit, u.unitId, u, "md")}<span class="kr-sqn">${kEsc(u.name)}</span>${has ? "" : `<span class="kr-sqs">곧 찍어요</span>`}</button>`; }).join("")}</div>` : "";
  const intro = `<p class="kr-intro">📸 갈매미들이 지내다가 직접 찍어 올린 사진이에요. 프로필 사진도 각자 찍고 골라요.</p>`;
  const posts = (box?.posts || []).slice().reverse();
  if (!posts.length) return { html: `${strip}${intro}${kEmpty({ icon: "📸", title: "아직 올라온 사진이 없어요", text: "갈매미들이 낚시하고 산책하다가 사진을 올려요. 조금만 기다려 주세요." })}`, shots: kit.shots };
  const body = posts.map(p => {
    const u = unitOf(p.u), name = u ? u.name : p.n || "떠난 갈매미", likes = p.lk.length + (p.me ? 1 : 0);
    const sub = p.pl ? `📍 ${p.pl}` : `${p.j || "🐦"} 마을 ${p.day}일째`;
    const who = `<button type="button" class="kr-who" data-krprof="${kEsc(p.u)}"${u ? "" : " disabled"}>${krFace(w, kit, p.u, u, "sm")}<span class="kr-hn"><b>${kEsc(name)}</b><span class="kr-sub">${kEsc(sub)}</span></span></button>`;
    const tags = (p.tags || []).map(t => ` <span class="kr-tag">#${kEsc(t)}</span>`).join("");
    const cms = (p.cm || []).map(c => `<p class="kr-cm"><b>${kEsc(unitOf(c.u)?.name || c.n)}</b> ${kEsc(c.t)}</p>`).join("");
    return `<article class="kr-post${String(p.id) === String(focus) ? " focus" : ""}" id="kr-p${kEsc(p.id)}">` +
      `<div class="kr-head">${who}<time class="kr-time">${kEsc(krAgo(p.at, now))}</time></div>` +
      `<div class="kr-pic">${kit.img(KR.krPostKey(p), p.ph, KR_POST_PX, "kr-img", `${name}의 사진, ${p.text}`)}</div>` +
      `<div class="kr-bar"><button type="button" class="kr-like${p.me ? " on" : ""}" data-krlike="${kEsc(p.id)}" aria-pressed="${p.me}" aria-label="좋아요">${p.me ? "❤️" : "🤍"}</button><span class="kr-n">좋아요 ${likes}</span></div>` +
      `<p class="kr-cap"><b>${kEsc(name)}</b> ${kEsc(p.text)}${tags}</p>${cms}</article>`;
  }).join("");
  return { html: `${strip}${intro}<div class="kr-feed">${body}</div><p class="k-foot">최근 사진 ${KR.KR_CAP}장이 남아요</p>`, shots: kit.shots };
}
/** 갈매미 프로필 HTML → { html, shots } */
export function kirukProfileHtml(w, uid, { photos = null, now = Date.now() } = {}) {
  const box = w?.kiruk, kit = { ...krImgKit(photos), photos }, units = w?.units || [], u = units.find(o => String(o.unitId) === String(uid));
  if (!u) return { html: kEmpty({ icon: "📸", title: "이 갈매미는 이제 마을에 없어요" }), shots: kit.shots };
  const p = box?.prof?.[String(uid)], posts = (box?.posts || []).filter(o => String(o.u) === String(uid)).reverse();
  const likes = posts.reduce((s, o) => s + o.lk.length + (o.me ? 1 : 0), 0), friends = units.filter(o => o !== u && friendStage(affinity(u, o)) >= 1).length;
  const big = p && photos ? `<span class="kr-av lg">${kit.img(KR.krProfKey(uid, p), p.ph, KR_PROF_PX, "kr-avimg", `${u.name}의 프로필 사진`)}</span>` : avatarHtml(`u:${uid}`, { u, icon: JOBS[u.job]?.icon || "🐦" }, "lg");
  const why = p ? `<p class="kr-why">「${kEsc(p.k)}」 사진으로 골랐어요. ${kEsc(p.why)}</p>` : `<p class="kr-why">아직 프로필 사진이 없어요. 깨어 있을 때 곧 찍어요</p>`;
  const stats = `<div class="kr-stats"><span><b>${posts.length}</b>사진</span><span><b>${likes}</b>받은 좋아요</span><span><b>${friends}</b>친구</span></div>`;
  const alts = p?.alts?.length && photos ? `<h4 class="k-h">고르다 만 사진</h4><div class="kr-alts">${p.alts.map((a, i) => `<figure class="kr-alt">${kit.img(KR.krProfKey(uid, p, i), a.ph, KR_PROF_PX, "kr-gimg", `${josa(u.name, "이", "가")} 고르지 않은 ${a.k} 사진`)}<figcaption>${kEsc(a.k)}</figcaption></figure>`).join("")}</div>` : "";
  const grid = posts.length ? `<h4 class="k-h">올린 사진</h4><div class="kr-grid">${posts.map(o => `<button type="button" class="kr-gb" data-krpost="${kEsc(o.id)}" aria-label="${kEsc(o.text)}">${kit.img(KR.krPostKey(o), o.ph, KR_POST_PX, "kr-gimg", "")}</button>`).join("")}</div>`
    : `<p class="k-foot">아직 올린 사진이 없어요</p>`;
  const job = JOBS[u.job];
  return { html: `<div class="kr-prof">${big}<b class="kr-pname">${kEsc(u.name)}</b><span class="kr-sub">${kEsc(`${job?.icon || "🐦"} ${job?.name || ""}`.trim())}</span>${why}${stats}</div>${alts}${grid}`, shots: kit.shots };
}

