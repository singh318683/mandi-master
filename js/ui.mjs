import {
  DAY_DEFS,
  GOODS,
  avgCost,
  capacity,
  counterOptions,
  inr,
  priceBounds,
  quoteCart,
  spoilsTonight,
  stockTotals,
  tellOf,
  walkWarning,
} from "./sim.mjs";
import { GOODS_COPY, line, tr } from "./strings.mjs";

const TELL_EMOJI = {
  brow: "🤨",
  sigh: "😮‍💨",
  happy: "😄",
  interested: "🙂",
  excited: "🤩",
  suspicious: "🧐",
  angry: "😠",
  neutral: "😐",
  greet: "🤨",
};

const CLOCK = {
  morning: "🌅 7:30 AM",
  midday: "☀️ 11:00 AM",
  afternoon: "🌤️ 2:30 PM",
  evening: "🌙 7:00 PM",
};

function e(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

function duo(key, lang, vars) {
  const t = tr(key, lang, vars);
  if (lang === "hi") return `<span class="hi">${e(t.hi)}</span>`;
  if (lang === "en") return `<span class="en">${e(t.en)}</span>`;
  return `<span class="en">${e(t.en)}</span><span class="hi">${e(t.hi)}</span>`;
}

function tx(key, lang, vars) {
  return e(line(key, lang, vars));
}

/** Short units stay in one script so prices don't read "/kg · /किलो". */
function unit(lang, key) {
  const t = tr(key, lang);
  return e(lang === "hi" ? t.hi : t.en);
}

function actionLabel(mainKey, subKey, lang) {
  const main = tr(mainKey, lang);
  const sub = tr(subKey, lang);
  if (lang === "hi") return `<span class="hi">${e(main.hi)}</span>`;
  if (lang === "en") return `<span class="en">${e(main.en)}</span><small>${e(sub.en)}</small>`;
  return `<span class="en">${e(main.en)}</span><small>${e(main.hi)} · ${e(sub.en)}</small>`;
}

function bunting() {
  const colors = ["#ffcc00", "#e53935", "#43a047", "#1e88e5", "#ff7a1a", "#d81b60"];
  const flags = Array.from({ length: 16 }, (_, i) => `<i style="border-top-color:${colors[i % colors.length]}"></i>`);
  return `<div class="bunting">${flags.join("")}</div>`;
}

function speech(key, lang, vars, who) {
  const t = tr(key, lang, vars);
  let main = t.say;
  let gloss = t.en;
  if (lang === "hi") {
    main = t.hi;
    gloss = t.say === t.hi ? "" : t.say;
  } else if (lang === "en") {
    main = t.en;
    gloss = t.say === t.en ? "" : t.say;
  } else if (t.say === t.en) {
    gloss = t.hi === t.en ? "" : t.hi;
  }
  return `<div class="bubble ${who}"><p>${e(main)}</p>${gloss ? `<p class="gloss">${e(gloss)}</p>` : ""}</div>`;
}

function faceSVG(who, tone) {
  const skin = who === "aunty" ? "#f0b48a" : "#f6c9a4";
  const hair = who === "aunty" ? "#e6e6ea" : "#4a3428";
  const brows = {
    brow: [-18, 8],
    suspicious: [-20, 6],
    sigh: [12, 14],
    angry: [16, 4],
    happy: [8, 12],
    excited: [10, 10],
    interested: [-6, 10],
    greet: [-12, 8],
    neutral: [0, 11],
  }[tone] || [0, 11];
  const mouth = {
    happy: "M62 132 Q100 162 138 132",
    excited: "M60 128 Q100 168 140 128",
    interested: "M72 134 Q100 150 128 134",
    brow: "M74 136 Q100 146 126 136",
    suspicious: "M70 136 Q100 124 132 140",
    sigh: "M68 146 Q100 134 132 146",
    angry: "M66 150 Q100 128 134 150",
    neutral: "M78 138 H122",
    greet: "M74 136 Q100 146 126 136",
  }[tone] || "M78 138 H122";
  const eyes = tone === "sigh" || tone === "happy" ? "M58 112 Q74 100 90 112 M110 112 Q126 100 142 112" : "";
  const bun = who === "aunty"
    ? `<circle cx="100" cy="46" r="26" fill="${hair}" stroke="#3b1f0e" stroke-width="3"/><circle cx="100" cy="78" r="6" fill="#c62828"/>`
    : `<path d="M48 96 Q48 28 100 28 Q152 28 152 96 L140 88 Q100 46 60 88 Z" fill="#2f6fed" stroke="#3b1f0e" stroke-width="3"/>`;
  return `<div class="face" aria-hidden="true"><svg viewBox="0 0 200 210">
    ${bun}
    <circle cx="100" cy="120" r="72" fill="${skin}" stroke="#3b1f0e" stroke-width="4"/>
    <g fill="#3b1f0e">
      <rect x="52" y="${88 + brows[1]}" width="34" height="8" rx="4" transform="rotate(${brows[0]} 69 ${92 + brows[1]})"/>
      <rect x="114" y="${88 + brows[1]}" width="34" height="8" rx="4" transform="rotate(${-brows[0]} 131 ${92 + brows[1]})"/>
    </g>
    ${eyes
      ? `<path d="${eyes}" fill="none" stroke="#3b1f0e" stroke-width="6" stroke-linecap="round"/>`
      : `<circle cx="74" cy="118" r="7" fill="#3b1f0e"/><circle cx="126" cy="118" r="7" fill="#3b1f0e"/>`}
    <path d="${mouth}" fill="none" stroke="#3b1f0e" stroke-width="6" stroke-linecap="round"/>
    ${tone === "sigh" ? `<text x="150" y="70" font-size="28">😮‍💨</text>` : ""}
  </svg></div>`;
}

function moodFace(mood) {
  if (mood < 30) return "😠";
  if (mood < 48) return "😐";
  if (mood < 75) return "🙂";
  return "😄";
}

function shelfTag(shelf, lang) {
  if (shelf <= 1) return `<span class="tag hot">${tx("ui.spoilsTonight", lang)}</span>`;
  if (shelf === 2) return `<span class="tag fresh">${tx("ui.shelf2", lang)}</span>`;
  return `<span class="tag down">${tx("ui.shelf3", lang)}</span>`;
}

function trendTag(day, good, lang) {
  const key = `trend.${day}.${good}`;
  const text = line(key, "en");
  const tone = text.includes("▲") ? "up" : text.includes("▼") ? "down" : "flat";
  return `<span class="tag ${tone}">${tx(key, lang)}</span>`;
}

export function marginHTML(game, good, lang) {
  const avg = avgCost(game.stock, good);
  if (!avg) return "";
  const price = game.asking[good];
  const pct = Math.round(((price - avg) / avg) * 100);
  const cls = pct < 0 ? "bad" : "good";
  const word = pct < 0 ? tx("ui.belowCost", lang) : `${tx("ui.margin", lang)} ${pct > 0 ? "+" : ""}${pct}%`;
  return `${tx("ui.cost", lang)} ${inr(Math.round(avg))} · <span class="${cls}">${word}</span>`;
}

export function sliderPercent(game, good) {
  const bounds = priceBounds(game, good);
  return ((game.asking[good] - bounds.min) / (bounds.max - bounds.min)) * 100;
}

function floaters() {
  const items = ["🍅", "🧅", "🌶️", "🌼", "🍋", "🥭"];
  return items.map((emo, i) => {
    const left = [6, 78, 18, 70, 40, 84][i];
    const top = [18, 22, 46, 52, 78, 74][i];
    return `<span class="floater" style="left:${left}%;top:${top}%;animation-delay:${i * 0.3}s">${emo}</span>`;
  }).join("");
}

function titleHTML(game) {
  const lang = game.lang;
  const primary = game.finished
    ? `<button class="btn green" data-act="again">${duo("ui.again", lang)}</button>`
    : `<button class="btn green" data-act="start">${duo("ui.play", lang)}</button>`;
  const done = game.finished
    ? `<p class="finished-note">${tx("ui.finishedBlurb", lang)} ${tx("hud.rep", lang)} ${game.rep.toFixed(1)}</p>`
    : "";
  return `<section class="title">
    ${bunting()}
    <div class="mandala"></div>
    ${floaters()}
    <p class="kicker">${duo("brand.kicker", lang)}</p>
    <div class="logo">
      <div class="produce">🍅🧅🌶️</div>
      <h1>MANDI<br>MASTER</h1>
      <p class="logo-hi">मंडी मास्टर</p>
    </div>
    <p class="tag">${tx("brand.tag1", lang)}</p>
    <p class="tag soft">${tx("brand.tag2", lang)}</p>
    ${done}
    <div class="title-actions">${primary}</div>
    <div class="title-tools">
      <button type="button" data-act="lang">${tx("ui.lang", lang)}</button>
      <button type="button" data-act="mute">${game.muted ? "🔇" : "🔊"} ${tx(game.muted ? "ui.soundOff" : "ui.soundOn", lang)}</button>
      <button type="button" data-act="reset">${tx("ui.reset", lang)}</button>
    </div>
  </section>`;
}

function morningHTML(game) {
  const lang = game.lang;
  const day = game.dayNumber;
  const def = DAY_DEFS[day];
  const totals = stockTotals(game.stock);
  const quote = quoteCart(game);
  const carry = GOODS.filter((g) => totals[g] > 0).map((g) => {
    const lots = game.stock.filter((lot) => lot.good === g);
    const spoil = lots.filter((lot) => spoilsTonight(lot, day)).reduce((sum, lot) => sum + lot.kg, 0);
    const bit = `${GOODS_COPY[g].emoji} ${totals[g]}`;
    return spoil ? `${bit} <span class="spoil">${tx("ui.spoilsTonight", lang)}</span>` : bit;
  }).join(" · ");
  const cards = GOODS.map((g) => {
    const meta = GOODS_COPY[g];
    const canAdd = quote.room > quote.kg && game.cash >= quote.cost + def.wholesale[g];
    const owned = totals[g]
      ? `<div class="owned">${tx("ui.have", lang)}: ${totals[g]} ${unit(lang, "ui.kg")}</div>`
      : "";
    const title = lang === "hi" ? meta.hiTitle : meta.enTitle;
    const titleHi = lang === "both" ? `<span class="hi">${e(meta.hiTitle)}</span>` : "";
    return `<article class="good card">
      <div class="good-ico">${meta.emoji}</div>
      <div>
        <h3>${e(title)}${titleHi}</h3>
        <div class="price-line">${inr(def.wholesale[g])}${unit(lang, "ui.perKg")}</div>
        <div class="tags">${trendTag(day, g, lang)}${shelfTag(def.shelf[g], lang)}</div>
        ${owned}
        <div class="stepper">
          <button type="button" class="qbtn minus" data-act="cart" data-good="${g}" data-delta="-1" ${game.cart[g] ? "" : "disabled"}>−</button>
          <div class="qty">${game.cart[g]} ${unit(lang, "ui.kg")}</div>
          <button type="button" class="qbtn plus" data-act="cart" data-good="${g}" data-delta="1" ${canAdd ? "" : "disabled"}>+</button>
          <button type="button" class="qbtn plus5" data-act="cart" data-good="${g}" data-delta="5" ${canAdd ? "" : "disabled"}>+5</button>
        </div>
      </div>
    </article>`;
  }).join("");
  const event = day > 1 ? `<div class="event-banner">${duo(`event.${day}`, lang)}</div>` : "";
  const news = tr(`news.${day}`, lang);
  const newsText = lang === "hi" ? news.hi : lang === "en" ? news.en : `${news.en}  ·  ${news.hi}`;
  return `<section class="pad">
    <h2>${duo("ui.morningTitle", lang)}</h2>
    <p class="sub">${duo("ui.morningSub", lang)}</p>
    <div class="goal-chip"><span>${duo("ui.goal", lang)}</span><b>${inr(def.goal)}</b></div>
    ${event}
    <div class="ticker"><div class="ticker-track">${e(newsText)} &nbsp;•&nbsp; ${e(newsText)} &nbsp;•&nbsp;</div></div>
    ${carry ? `<div class="carry">${tx("ui.carry", lang)}: ${carry}</div>` : ""}
    ${cards}
  </section>`;
}

function middayHTML(game) {
  const lang = game.lang;
  const def = DAY_DEFS[game.dayNumber];
  const totals = stockTotals(game.stock);
  const piles = GOODS.filter((g) => totals[g] > 0).map((g) => `
    <div class="pile">${GOODS_COPY[g].emoji.repeat(Math.min(3, totals[g]))}
      <span>${totals[g]} ${unit(lang, "ui.kg")} · ${inr(game.asking[g])}</span>
    </div>`).join("");
  const rows = GOODS.filter((g) => totals[g] > 0).map((g) => {
    const bounds = priceBounds(game, g);
    const pct = sliderPercent(game, g);
    const fairPct = ((bounds.fair - bounds.min) / (bounds.max - bounds.min)) * 100;
    const title = lang === "hi" ? GOODS_COPY[g].hiTitle : GOODS_COPY[g].enTitle;
    return `<div class="prow card">
      <div class="prow-h">
        <b>${GOODS_COPY[g].emoji} ${e(title)}</b>
        <div class="ask-val" data-price-out="${g}">${inr(game.asking[g])}</div>
      </div>
      <div class="meta" data-margin="${g}">${marginHTML(game, g, lang)}</div>
      <div class="slider-wrap">
        <input type="range" data-price="${g}" min="${bounds.min}" max="${bounds.max}" step="1" value="${game.asking[g]}" style="--p:${pct}%" aria-label="${e(title)}">
        <i class="fair-tick" style="left:${fairPct}%"></i>
      </div>
      <div class="meta">${tx("ui.going", lang)} ${inr(def.fair[g])}${unit(lang, "ui.perKg")}</div>
    </div>`;
  }).join("");
  return `<section class="pad">
    <h2>${duo("ui.midTitle", lang)}</h2>
    <p class="sub">${duo("ui.midSub", lang)}</p>
    <p class="sub">${tx("ui.room", lang)} ${totals.kg}/${capacity(game.stallLevel)} ${unit(lang, "ui.kg")}</p>
    <div class="stall-top">
      <div class="awning"></div>
      <div class="scallop"></div>
      <div class="stall-sign">${duo("ui.yourStall", lang)}</div>
      <div class="counter">${piles}</div>
    </div>
    ${rows}
    <div class="tip">💡 ${duo(`tip.${game.dayNumber}`, lang)}</div>
  </section>`;
}

function nameKey(h) {
  if (h.type === "aunty") {
    if (h.variant === "loyal") return "name.loyal";
    if (h.variant === "tough") return "name.tough";
    return "name.aunty";
  }
  return h.variant === "savvy" ? "name.savvy" : "name.tourist";
}

function traitKey(h) {
  if (h.type === "aunty") return `trait.${h.variant === "loyal" ? "loyal" : h.variant === "tough" ? "tough" : "classic"}`;
  if (h.variant === "savvy") return "trait.savvy";
  if (h.variant === "offers") return "trait.offers";
  return "trait.asks";
}

function afternoonHTML(game, ui) {
  const lang = game.lang;
  const h = game.haggle;
  if (!h) {
    return `<section class="pad"><h2>${duo("ui.soldOut", lang)}</h2></section>`;
  }
  const totals = stockTotals(game.stock);
  const goods = GOODS.filter((g) => totals[g] > 0 || g === h.good).map((g) => `
    <div>${GOODS_COPY[g].emoji}<b>${inr(game.asking[g])}</b></div>`).join("");
  const tone = tellOf(h);
  const yours = h.asking * h.qty;
  const theirs = h.offerPerKg == null ? "—" : inr(h.offerPerKg * h.qty);
  const theirKg = h.offerPerKg == null ? "" : `<small>${inr(h.offerPerKg)}${unit(lang, "ui.perKg")}</small>`;
  const coach = coachHTML(game, h, lang);
  const you = h.youKey ? speech(h.youKey, lang, h.youVars || {}, "you") : "";
  const them = h.themKey ? speech(h.themKey, lang, h.themVars || {}, "them") : "";
  return `<section>
    ${bunting()}
    <div class="aft-head">
      <div class="who">${duo(nameKey(h), lang)}</div>
      <div class="trait">${duo(traitKey(h), lang)}</div>
      <div class="progress-pips">${tx("ui.customer", lang)} ${h.index + 1} / ${h.queueLength}</div>
    </div>
    ${coach}
    ${them}
    <div class="stage">
      ${faceSVG(h.type === "aunty" ? "aunty" : "tourist", tone)}
      <div class="tell"><span class="emo">${TELL_EMOJI[tone] || "😐"}</span><small>${duo(`tell.${tone}`, lang)}</small></div>
    </div>
    ${you}
    <div class="goods-strip">${goods}</div>
    <div class="mood card">
      ${walkWarning(h) ? `<div class="walk-flag">⚠️ ${tx("ui.walk", lang)}</div>` : ""}
      <div class="mood-h"><span>${duo("ui.mood", lang)}</span></div>
      <div class="bar" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(h.mood)}" aria-label="${tx("ui.mood", lang)}">
        <i class="marker" style="left:${h.mood}%"></i>
      </div>
      <div class="mood-face">${moodFace(h.mood)}</div>
    </div>
    <div class="deal-card">
      <div class="deal-item">${tx("ui.item", lang)}: ${GOODS_COPY[h.good].emoji} ${e(lang === "hi" ? GOODS_COPY[h.good].hiTitle : GOODS_COPY[h.good].enTitle)} × ${h.qty} ${unit(lang, "ui.kg")}</div>
      <div class="pair">
        <div class="mine"><span>${tx("ui.yourPrice", lang)}</span><b>${inr(yours)}</b><small>${inr(h.asking)}${unit(lang, "ui.perKg")}</small></div>
        <div class="theirs"><span>${tx("ui.theirOffer", lang)}</span><b>${theirs}</b>${theirKg}</div>
      </div>
      <p class="going">${tx("ui.going", lang)} ${inr(h.fair)}${unit(lang, "ui.perKg")}</p>
    </div>
  </section>`;
}

function coachHTML(game, h, lang) {
  if (h.phase !== "talk") return "";
  if (h.type === "aunty" && !game.seenHaggleCoach && game.dayNumber === 1) {
    const key = h.praises > 0 ? "coach.counter" : "coach.praise";
    return `<div class="coach">👆 ${duo(key, lang)} <button type="button" class="linkish" data-act="coach-aunty">${tx("ui.skip", lang)}</button></div>`;
  }
  if (h.type === "tourist" && !game.seenTouristCoach && game.dayNumber === 1) {
    return `<div class="coach">👆 ${duo("coach.tourist", lang)} <button type="button" class="linkish" data-act="coach-tourist">${tx("ui.skip", lang)}</button></div>`;
  }
  return "";
}

function eveningHTML(game) {
  const lang = game.lang;
  const r = game.report;
  const def = DAY_DEFS[game.dayNumber];
  const wasteBits = GOODS.filter((g) => r.waste[g] > 0).map((g) => `${GOODS_COPY[g].emoji} ${r.waste[g]}kg`).join(" ");
  const carryBits = GOODS.filter((g) => r.carried[g] > 0).map((g) => `${GOODS_COPY[g].emoji} ${r.carried[g]}kg`).join(" ");
  const rushBits = GOODS.filter((g) => r.walk.sold[g] > 0).map((g) => `${GOODS_COPY[g].emoji} ${r.walk.sold[g]}kg`).join(" ");
  const starWidth = (r.stars / 3) * 100;
  const checks = [
    ["profit", "ui.checkProfit"],
    ["crowd", "ui.checkCrowd"],
    ["waste", "ui.checkWaste"],
    ["great", "ui.checkGreat"],
  ].map(([key, label]) => `<li class="${r.checks[key] ? "ok" : "no"}">${r.checks[key] ? "✓" : "○"} ${tx(label, lang)}</li>`).join("");
  const deals = r.deals.map((d) => {
    const name = tx(d.type === "aunty" ? "name.aunty" : d.variant === "savvy" ? "name.savvy" : "name.tourist", lang);
    const good = GOODS_COPY[d.good]?.emoji || "";
    if (d.missed) return `<li>${good} ${e(name)} — ${tx("ui.missed", lang)}</li>`;
    if (d.walked) return `<li>${good} ${e(name)} — ${tx("ui.walked", lang)}</li>`;
    const review = d.badReview ? " · ☆" : d.goodReview ? " · ★" : "";
    return `<li>${good} ${e(name)} ${d.qty}kg ${inr(d.revenue)}${review}</li>`;
  }).join("");
  let hintKey = "hint.fail";
  let hintTitle = "hint.failt";
  if (r.pass && game.dayNumber < 3) {
    hintKey = `hint.${game.dayNumber}`;
    hintTitle = `hint.${game.dayNumber}t`;
  } else if (r.pass && game.dayNumber === 3) {
    hintKey = "teaser.body";
    hintTitle = "teaser.title";
  }
  const level = r.leveledUp ? `<div class="event-banner">🏪 ${tx("ui.levelUp", lang)} — ${tx("ui.levelUpBody", lang)}</div>` : "";
  return `<section class="pad">
    <h2>🌙 ${duo("ui.eveningHead", lang, { day: game.dayNumber })}</h2>
    <div class="report">
      <div class="rowline"><span>${tx("ui.sales", lang)}</span><b class="goodnum">${inr(r.sales)}</b></div>
      <div class="rowline"><span>${tx("ui.haggles", lang)} ${inr(r.haggleRevenue)} · ${tx("ui.rush", lang)} ${inr(r.walk.revenue)}${rushBits ? ` (${rushBits})` : ""}</span><b></b></div>
      <div class="rowline"><span>${tx("ui.cogs", lang)}</span><b class="badnum">−${inr(r.cogs)}</b></div>
      ${r.freebieCost ? `<div class="rowline"><span>${tx("ui.freebieCost", lang)}</span><b class="badnum">−${inr(r.freebieCost)}</b></div>` : ""}
      <div class="rowline"><span>${tx("ui.waste", lang)} ${wasteBits || tx("ui.none", lang)}</span><b class="${r.waste.cost ? "badnum" : ""}">${r.waste.cost ? "−" + inr(r.waste.cost) : inr(0)}</b></div>
      <div class="rowline profit"><span>${duo("ui.profit", lang)}</span><b>${r.profit >= 0 ? "+" : ""}${inr(r.profit)}</b></div>
      <div class="rowline"><span>${tx("ui.goal", lang)}</span><b>${inr(def.goal)} ${r.pass ? "✓" : ""}</b></div>
      <div class="rowline"><span>${tx("ui.stars", lang)}</span><b><span class="stars" aria-label="${r.stars}">★★★<span class="on" style="width:${starWidth}%">★★★</span></span> ${r.stars}/3</b></div>
      <ul class="checks">${checks}</ul>
      <div class="rowline"><span>${tx("ui.rep", lang)}</span><b>⭐ ${r.rep.toFixed(1)}</b></div>
      <div class="rowline"><span>${tx("ui.happy", lang)}</span><b>${r.happy}/${r.served}</b></div>
      <div class="rowline"><span>${tx("ui.reviews", lang)}</span><b>${r.badReviews}</b></div>
      <div class="rowline"><span>${tx("ui.loyal", lang)}</span><b>${r.loyal ? tx("ui.loyalYes", lang) : tx("ui.loyalNone", lang)}</b></div>
      <div class="rowline"><span>${tx("ui.cashNow", lang)}</span><b>${inr(r.cash)}</b></div>
      <div class="rowline"><span>${tx("ui.carried", lang)}</span><b>${carryBits || tx("ui.none", lang)}</b></div>
      <ul class="deals">${deals}</ul>
    </div>
    ${level}
    <div class="hint-card">
      <h3>🪔 ${tx(hintTitle, lang)}</h3>
      <p>${duo(hintKey, lang)}</p>
    </div>
  </section>`;
}

function teaserHTML(game) {
  const lang = game.lang;
  return `<section class="teaser">
    ${bunting()}
    <div class="mandala"></div>
    <div class="logo">
      <div class="produce">🍅🧅🌶️</div>
      <h1>MANDI<br>MASTER</h1>
      <p class="logo-hi">मंडी मास्टर</p>
    </div>
    <div class="teaser-card">
      <h2>${duo("teaser.title", lang)}</h2>
      <p>${duo("teaser.body", lang)}</p>
      <p>${tx("teaser.rep", lang)}: ⭐ ${game.rep.toFixed(1)} · ${tx("hud.stall", lang)} ${game.stallLevel}</p>
    </div>
  </section>`;
}

function dockHTML(game, ui) {
  const lang = game.lang;
  const toast = ui.toast ? `<div class="toast">${tx(ui.toast, lang)}</div>` : "";
  if (game.phase === "morning") {
    const quote = quoteCart(game);
    const totals = stockTotals(game.stock);
    return `${toast}
      <div class="cartline"><span>🧺 ${tx("ui.cart", lang)}: ${quote.kg} ${unit(lang, "ui.kg")} · ${tx("ui.room", lang)} ${totals.kg + quote.kg}/${quote.cap}</span><b>${inr(quote.cost)}</b></div>
      <div class="dock-row">
        <button type="button" class="btn green" data-act="buy" ${quote.empty ? "disabled" : ""}>${duo("ui.buy", lang)}</button>
        <button type="button" class="btn orange" data-act="midday" ${totals.kg + quote.kg === 0 ? "disabled" : ""}>${duo("ui.toStall", lang)}</button>
      </div>`;
  }
  if (game.phase === "midday") {
    return `${toast}<div class="dock-row">
      <button type="button" class="btn ghost" data-act="morning">${duo("ui.backMarket", lang)}</button>
      <button type="button" class="btn orange" data-act="open">${duo("ui.open", lang)}</button>
    </div>`;
  }
  if (game.phase === "afternoon") {
    const h = game.haggle;
    if (!h) {
      return `${toast}<button type="button" class="btn green wide" data-act="next">${duo("ui.next", lang)}</button>`;
    }
    if (h.phase === "deal" || h.phase === "walk" || h.phase === "miss") {
      const kind = h.phase === "deal" ? "deal" : h.phase === "miss" ? "miss" : "walk";
      const title = h.phase === "deal" ? "ui.deal" : h.phase === "miss" ? "ui.missed" : "ui.walked";
      const extra = h.badReview
        ? `<div class="review-note">☆ ${tx("ui.reviews", lang)} ${h.repDelta}</div>`
        : h.goodReview
          ? `<div class="review-note">★ ${tx("hud.rep", lang)} +${h.repDelta}</div>`
          : h.earnedLoyal
            ? `<div class="review-note">❤️ ${tx("ui.loyalYes", lang)}</div>`
            : "";
      const amt = h.phase === "deal" ? `<em>+${inr(h.revenue)}</em>` : "";
      return `${toast}<div class="stamp ${kind}">${amt}<b>${tx(title, lang)}</b>${extra}</div>
        <button type="button" class="btn green wide" data-act="next">${duo("ui.next", lang)}</button>`;
    }
    if (ui.counterOpen) return `${toast}${sheetHTML(h, lang)}`;
    const noOffer = h.offerPerKg == null;
    const noChilli = (stockTotals(game.stock).chilli || 0) < 1 || h.freebies >= 1;
    const freeSub = noChilli ? "ui.needChilli" : "ui.freebieSub";
    return `${toast}<div class="actions">
      <button type="button" class="btn green" data-act="accept" ${noOffer ? "disabled" : ""}>✅ ${actionLabel("ui.accept", "ui.acceptSub", lang)}</button>
      <button type="button" class="btn orange" data-act="counter-open">🔁 ${actionLabel("ui.counter", "ui.counterSub", lang)}</button>
      <button type="button" class="btn purple" data-act="freebie" ${noChilli ? "disabled" : ""}>🎁 ${actionLabel("ui.freebie", freeSub, lang)}</button>
      <button type="button" class="btn blue" data-act="praise">⭐ ${actionLabel("ui.praise", "ui.praiseSub", lang)}</button>
    </div>`;
  }
  if (game.phase === "evening") {
    const r = game.report;
    if (!r) return "";
    const next = !r.pass
      ? ""
      : game.dayNumber >= 3
        ? `<button type="button" class="btn green" data-act="advance">${duo("ui.toTeaser", lang)}</button>`
        : `<button type="button" class="btn green" data-act="advance">${duo("ui.nextDay", lang)}</button>`;
    return `${toast}<p class="sub" style="margin-bottom:6px">${r.pass ? tx("ui.pass", lang) : tx("ui.fail", lang)}</p>
      <div class="dock-row">
        <button type="button" class="btn orange" data-act="retry">${duo("ui.retry", lang)}</button>
        ${next}
      </div>`;
  }
  if (game.phase === "teaser") {
    return `<button type="button" class="btn green wide" data-act="gate">${duo("ui.gate", lang)}</button>`;
  }
  return "";
}

function sheetHTML(h, lang) {
  const opts = counterOptions(h);
  const title = h.type === "tourist" && h.offerPerKg == null ? "ui.quoteTitle" : "ui.counterTitle";
  const note = h.type === "aunty" ? "tip.counterAunty" : "tip.counterTourist";
  if (!opts.length) {
    return `<div class="sheet"><h3>${tx(title, lang)}</h3><p>${tx("toast.met", lang)}</p>
      <button type="button" class="btn ghost wide" data-act="counter-close">${duo("ui.close", lang)}</button></div>`;
  }
  const buttons = opts.map((opt) => {
    const total = opt.perKg * h.qty;
    return `<button type="button" class="opt" data-act="counter" data-perkg="${opt.perKg}">
      <span><b>${inr(total)}</b><small>${inr(opt.perKg)}${unit(lang, "ui.perKg")} · ${tx(`opt.${opt.id}`, lang)}</small></span>
      <span class="zone ${opt.zone}">${tx(`zone.${opt.zone}`, lang)}</span>
    </button>`;
  }).join("");
  return `<div class="sheet"><h3>${duo(title, lang)}</h3>${buttons}<p class="sheet-note">${duo(note, lang)}</p>
    <button type="button" class="btn ghost wide" data-act="counter-close">${duo("ui.close", lang)}</button></div>`;
}

function hudHTML(game) {
  const lang = game.lang;
  const phaseKey = `phase.${game.phase}`;
  return `<div class="hud-row">
      <div class="pill"><span class="en">📅 ${e(tr("hud.day", lang).en)} ${game.dayNumber}</span><span class="hi">${e(tr("hud.day", lang).hi)} ${game.dayNumber}</span></div>
      <div class="pill">${CLOCK[game.phase] || ""}</div>
      <div class="pill cash">💰 ${inr(game.cash)}</div>
      <button type="button" class="icon-btn" data-act="mute" aria-label="${tx(game.muted ? "ui.soundOff" : "ui.soundOn", lang)}">${game.muted ? "🔇" : "🔊"}</button>
    </div>
    <div class="hud-row">
      <div class="hud-sub"><span class="en">⭐ ${e(tr("hud.rep", lang).en)} ${game.rep.toFixed(1)}</span><span class="hi">${e(tr("hud.rep", lang).hi)} ${game.rep.toFixed(1)}</span></div>
      <div class="hud-sub">${duo(phaseKey, lang)}</div>
      <div class="hud-sub"><span class="en">🏪 ${e(tr("hud.stall", lang).en)} ${game.stallLevel}</span><span class="hi">${e(tr("hud.stall", lang).hi)} ${game.stallLevel}</span></div>
      <button type="button" class="icon-btn" data-act="lang" aria-label="${tx("ui.lang", lang)}">अ</button>
    </div>`;
}

function overlayHTML(game, ui) {
  const lang = game.lang;
  if (ui.confirm) {
    return `<div class="modal"><div class="big">🗑️</div><h3>${duo("ui.reset", lang)}</h3><p>${tx("ui.resetAsk", lang)}</p>
      <div class="dock-row">
        <button type="button" class="btn ghost" data-act="confirm-no">${duo("ui.cancel", lang)}</button>
        <button type="button" class="btn red" data-act="confirm-yes">${duo("ui.yesReset", lang)}</button>
      </div></div>`;
  }
  if (!game.seenIntro && game.phase === "morning") {
    const step = ui.introStep || 0;
    const icons = ["🌅", "☀️", "🌤️"];
    return `<div class="modal splash-card"><div class="big">${icons[step]}</div><h3>${step + 1}/3</h3><p>${duo(`intro.${step + 1}`, lang)}</p>
      <button type="button" class="btn green wide" data-act="intro-next">${duo(step === 2 ? "ui.gotIt" : "ui.continue", lang)}</button>
      <button type="button" class="btn ghost wide" data-act="intro-skip">${duo("ui.skip", lang)}</button></div>`;
  }
  if (ui.splash && STR_PHASE[ui.splash]) {
    const icons = { morning: "🌅", midday: "☀️", afternoon: "🌤️", evening: "🌙" };
    return `<button type="button" class="modal splash-card" data-act="splash">
      <div class="big">${icons[ui.splash]}</div>
      <h3>${duo(`phase.${ui.splash}`, lang)}</h3>
      <p>${tx(`splash.${ui.splash}`, lang)}</p>
    </button>`;
  }
  return "";
}

const STR_PHASE = { morning: 1, midday: 1, afternoon: 1, evening: 1 };

export function render(els, game, ui) {
  els.app.dataset.lang = game.lang || "both";
  els.app.dataset.phase = game.phase;
  const showHud = game.phase !== "title" && game.phase !== "teaser";
  els.hud.hidden = !showHud;
  if (showHud) els.hud.innerHTML = hudHTML(game);
  const body = {
    title: titleHTML,
    morning: morningHTML,
    midday: middayHTML,
    afternoon: (g) => afternoonHTML(g, ui),
    evening: eveningHTML,
    teaser: teaserHTML,
  }[game.phase];
  els.screen.innerHTML = body ? body(game) : "";
  const dock = dockHTML(game, ui);
  els.dock.hidden = !dock;
  els.dock.innerHTML = dock;
  const overlay = overlayHTML(game, ui);
  els.overlay.hidden = !overlay;
  els.overlay.innerHTML = overlay;
}
