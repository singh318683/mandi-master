/**
 * Mandi Master — Delhi days 1–3, pure rules.
 * Money is whole rupees. Stock is whole kilograms.
 * Actions mutate the game object, which is JSON-serializable.
 */

export const GOODS = ["tomato", "onion", "chilli"];

/** Stall level 1 holds 20 kg, then +6 kg per level, up to level 3. */
export function capacity(stallLevel) {
  return 14 + stallLevel * 6;
}

export function inr(n) {
  const v = Math.round(Number(n) || 0);
  const sign = v < 0 ? "−" : "";
  return sign + "₹" + Math.abs(v).toLocaleString("en-IN");
}

const AUNTY = {
  classic: { open: 0.5, ceiling: 0.84, fairCap: 1, patience: 3, mood: 50 },
  tough: { open: 0.44, ceiling: 0.74, fairCap: 0.94, patience: 2, mood: 42 },
  loyal: { open: 0.62, ceiling: 0.95, fairCap: 1.06, patience: 4, mood: 66 },
};

const TOURIST = {
  asks: { happy: 1.38, warn: 1.58, rip: 1.82, extraAt: 1.12, offer: null },
  offers: { happy: 1.38, warn: 1.58, rip: 1.82, extraAt: 1.12, offer: 1.26 },
  savvy: { happy: 1.14, warn: 1.26, rip: 1.4, extraAt: 0, offer: null },
};

export const DAY_DEFS = {
  1: {
    goal: 200,
    threeStar: 250,
    wholesale: { tomato: 15, onion: 14, chilli: 28 },
    fair: { tomato: 34, onion: 30, chilli: 50 },
    shelf: { tomato: 2, onion: 3, chilli: 2 },
    walkFrac: 0.36,
    customers: [
      { type: "aunty", good: "tomato", qty: 2, variant: "classic" },
      { type: "tourist", good: "tomato", qty: 3, variant: "asks" },
      { type: "aunty", good: "onion", qty: 3, variant: "classic" },
      { type: "tourist", good: "onion", qty: 2, variant: "offers" },
      { type: "aunty", good: "chilli", qty: 1, variant: "classic" },
      { type: "tourist", good: "chilli", qty: 1, variant: "offers" },
    ],
  },
  2: {
    goal: 260,
    threeStar: 340,
    wholesale: { tomato: 26, onion: 16, chilli: 26 },
    fair: { tomato: 48, onion: 32, chilli: 48 },
    shelf: { tomato: 2, onion: 3, chilli: 2 },
    walkFrac: 0.28,
    customers: [
      { type: "aunty", good: "tomato", qty: 3, variant: "classic" },
      { type: "tourist", good: "tomato", qty: 3, variant: "asks" },
      { type: "aunty", good: "tomato", qty: 2, variant: "tough" },
      { type: "aunty", good: "onion", qty: 3, variant: "classic" },
      { type: "tourist", good: "onion", qty: 2, variant: "offers" },
      { type: "tourist", good: "chilli", qty: 2, variant: "asks" },
    ],
  },
  3: {
    goal: 300,
    threeStar: 315,
    wholesale: { tomato: 32, onion: 28, chilli: 34 },
    fair: { tomato: 54, onion: 48, chilli: 58 },
    shelf: { tomato: 1, onion: 3, chilli: 2 },
    walkFrac: 0.08,
    customers: [
      { type: "aunty", good: "onion", qty: 4, variant: "tough" },
      { type: "tourist", good: "tomato", qty: 3, variant: "asks" },
      { type: "aunty", good: "tomato", qty: 2, variant: "classic" },
      { type: "tourist", good: "onion", qty: 3, variant: "savvy" },
      { type: "aunty", good: "onion", qty: 3, variant: "tough" },
      { type: "tourist", good: "chilli", qty: 2, variant: "asks" },
      { type: "aunty", good: "onion", qty: 3, variant: "classic" },
    ],
  },
};

export function newGame() {
  const game = {
    v: 1,
    cash: 900,
    rep: 3,
    stallLevel: 1,
    loyal: false,
    unlocked: 1,
    bestStars: { 1: 0, 2: 0, 3: 0 },
    seenIntro: false,
    seenHaggleCoach: false,
    lang: "both",
    muted: false,
    finished: false,
    stock: [],
  };
  startDay(game, 1);
  game.phase = "title";
  return game;
}

export function startDay(game, n) {
  const def = DAY_DEFS[n];
  game.dayNumber = n;
  game.phase = "morning";
  game.cart = { tomato: 0, onion: 0, chilli: 0 };
  game.asking = { tomato: def.fair.tomato, onion: def.fair.onion, chilli: def.fair.chilli };
  game.spentToday = 0;
  game.freebieCost = 0;
  game.haggleRevenue = 0;
  game.haggleCogs = 0;
  game.happy = 0;
  game.served = 0;
  game.walked = 0;
  game.badReviews = 0;
  game.goodReviews = 0;
  game.missed = 0;
  game.deals = [];
  game.queue = [];
  game.custIndex = 0;
  game.haggle = null;
  game.report = null;
  game.progressApplied = false;
  game.soldOut = false;
  game.snapshot = {
    cash: game.cash,
    rep: game.rep,
    loyal: game.loyal,
    stallLevel: game.stallLevel,
    stock: structuredClone(game.stock),
  };
  return game;
}

export function stockTotals(stock) {
  const out = { tomato: 0, onion: 0, chilli: 0, kg: 0, value: 0 };
  for (const lot of stock || []) {
    out[lot.good] += lot.kg;
    out.kg += lot.kg;
    out.value += lot.kg * lot.cost;
  }
  return out;
}

export function avgCost(stock, good) {
  let kg = 0;
  let value = 0;
  for (const lot of stock || []) {
    if (lot.good !== good) continue;
    kg += lot.kg;
    value += lot.kg * lot.cost;
  }
  return kg ? value / kg : 0;
}

export function spoilsTonight(lot, dayNumber) {
  return dayNumber - lot.boughtDay + 1 >= lot.shelf;
}

export function quoteCart(game) {
  const def = DAY_DEFS[game.dayNumber];
  let kg = 0;
  let cost = 0;
  for (const g of GOODS) {
    const q = game.cart[g] || 0;
    kg += q;
    cost += q * def.wholesale[g];
  }
  const have = stockTotals(game.stock).kg;
  const cap = capacity(game.stallLevel);
  return {
    kg,
    cost,
    have,
    cap,
    room: Math.max(0, cap - have),
    fit: have + kg <= cap,
    afford: cost <= game.cash,
    empty: kg === 0,
  };
}

export function setCart(game, good, kg) {
  if (!GOODS.includes(good)) return { ok: false, error: "good" };
  kg = Math.max(0, Math.round(kg));
  const prev = game.cart[good];
  game.cart[good] = kg;
  const quote = quoteCart(game);
  if (!quote.fit || !quote.afford) {
    game.cart[good] = prev;
    return { ok: false, error: !quote.fit ? "space" : "cash", quote: quoteCart(game) };
  }
  return { ok: true, quote };
}

export function addCart(game, good, delta) {
  let moved = 0;
  const step = delta < 0 ? -1 : 1;
  let left = Math.abs(delta);
  let error = null;
  while (left > 0) {
    const res = setCart(game, good, (game.cart[good] || 0) + step);
    if (!res.ok) {
      error = res.error;
      break;
    }
    moved += 1;
    left -= 1;
  }
  return { ok: moved > 0, moved, error, quote: quoteCart(game) };
}

export function commitCart(game) {
  const quote = quoteCart(game);
  if (quote.empty) return { ok: false, error: "empty" };
  if (!quote.fit || !quote.afford) return { ok: false, error: quote.fit ? "cash" : "space" };
  const def = DAY_DEFS[game.dayNumber];
  for (const g of GOODS) {
    const q = game.cart[g];
    if (q > 0) {
      game.stock.push({
        good: g,
        kg: q,
        cost: def.wholesale[g],
        boughtDay: game.dayNumber,
        shelf: def.shelf[g],
      });
    }
  }
  game.cash -= quote.cost;
  game.spentToday += quote.cost;
  game.cart = { tomato: 0, onion: 0, chilli: 0 };
  return { ok: true, quote };
}

export function priceBounds(game, good) {
  const fair = DAY_DEFS[game.dayNumber].fair[good];
  return { min: Math.max(1, Math.round(fair * 0.45)), max: Math.round(fair * 2.3), fair };
}

export function setAsking(game, good, price) {
  const bounds = priceBounds(game, good);
  game.asking[good] = Math.max(bounds.min, Math.min(bounds.max, Math.round(price)));
  return game.asking[good];
}

export function goMidday(game) {
  if (stockTotals(game.stock).kg <= 0) return { ok: false, error: "empty" };
  if (game.phase !== "morning") return { ok: false, error: "phase" };
  game.phase = "midday";
  return { ok: true };
}

export function goMorning(game) {
  if (game.phase !== "midday") return { ok: false, error: "phase" };
  game.phase = "morning";
  return { ok: true };
}

export function openStall(game) {
  if (game.phase !== "morning" && game.phase !== "midday") return { ok: false, error: "phase" };
  if (stockTotals(game.stock).kg <= 0) return { ok: false, error: "empty" };
  const def = DAY_DEFS[game.dayNumber];
  for (const g of GOODS) {
    if (!game.asking[g]) game.asking[g] = def.fair[g];
  }
  game.queue = def.customers.map((c) => ({ ...c }));
  game.custIndex = 0;
  game.phase = "afternoon";
  game.soldOut = false;
  game.haggle = null;
  const started = startCustomer(game);
  if (!started) settleDay(game);
  return { ok: true };
}

export function haggleAction(game, action) {
  const h = game.haggle;
  if (!h || h.phase !== "talk") return { ok: false, error: "idle" };
  if (action.type === "accept") {
    if (h.offerPerKg == null) return { ok: false, error: "no-offer" };
    h.youKey = "dlg.you.accept";
    h.youVars = { price: h.offerPerKg * h.qty, perKg: h.offerPerKg };
    closeDeal(game, h, h.offerPerKg, h.type === "aunty" ? "dlg.aunty.deal" : "dlg.tourist.deal");
    return { ok: true };
  }
  if (action.type === "praise") {
    praise(game, h);
    return { ok: true };
  }
  if (action.type === "freebie") {
    if (h.freebies >= 1) return { ok: false, error: "used" };
    if ((stockTotals(game.stock).chilli || 0) < 1) return { ok: false, error: "no-chilli" };
    freebie(game, h);
    return { ok: true };
  }
  if (action.type === "counter") {
    const perKg = Math.round(action.perKg);
    if (!perKg || perKg < 1) return { ok: false, error: "price" };
    if (h.type === "aunty") auntyCounter(game, h, perKg);
    else touristQuote(game, h, perKg);
    return { ok: true };
  }
  return { ok: false, error: "bad-action" };
}

export function nextCustomer(game) {
  const h = game.haggle;
  if (!h || (h.phase !== "deal" && h.phase !== "walk" && h.phase !== "miss")) return { ok: false, error: "busy" };
  game.custIndex += 1;
  game.haggle = null;
  if (game.custIndex >= game.queue.length || !startCustomer(game)) {
    game.soldOut = game.custIndex < game.queue.length;
    settleDay(game);
  }
  return { ok: true };
}

export function retryDay(game) {
  const snap = game.snapshot;
  if (!snap) return { ok: false };
  game.cash = snap.cash;
  game.rep = snap.rep;
  game.loyal = snap.loyal;
  game.stallLevel = snap.stallLevel;
  game.stock = structuredClone(snap.stock);
  startDay(game, game.dayNumber);
  return { ok: true };
}

export function continueStory(game) {
  const report = game.report;
  if (!report?.pass) return { ok: false, error: "fail" };
  if (!game.progressApplied) {
    game.unlocked = Math.max(game.unlocked, game.dayNumber + 1);
    if (report.leveledUp) {
      game.stallLevel = Math.min(3, game.snapshot.stallLevel + 1);
    }
    const key = String(game.dayNumber);
    game.bestStars[key] = Math.max(game.bestStars[key] || 0, report.stars);
    game.progressApplied = true;
  }
  if (game.dayNumber >= 3) {
    game.phase = "teaser";
    game.finished = true;
    return { ok: true, teaser: true };
  }
  startDay(game, game.dayNumber + 1);
  return { ok: true };
}

export function counterOptions(h) {
  if (!h || h.phase !== "talk") return [];
  if (h.type === "tourist") return touristOptions(h);
  if (h.offerPerKg == null || h.offerPerKg >= h.asking) return [];
  const offer = h.offerPerKg;
  const asking = h.asking;
  const gentle = Math.min(asking, Math.max(offer + 1, Math.round(offer + (asking - offer) * 0.42)));
  const firm = Math.min(asking, Math.max(gentle, Math.round(offer + (asking - offer) * 0.75)));
  const raw = [
    { id: "gentle", perKg: gentle },
    { id: "firm", perKg: firm },
    { id: "hold", perKg: asking },
  ];
  const seen = new Set();
  const opts = [];
  for (const opt of raw) {
    if (seen.has(opt.perKg) || opt.perKg <= offer) continue;
    seen.add(opt.perKg);
    opts.push({ ...opt, zone: auntyZone(opt.perKg, h.fair) });
  }
  return opts;
}

export function tellOf(h) {
  if (!h) return "neutral";
  if (h.phase === "walk" || h.reaction === "angry") return "angry";
  if (h.reaction === "sigh") return "sigh";
  if (h.reaction === "suspicious") return "suspicious";
  if (h.reaction === "excited") return "excited";
  if (h.reaction === "happy") return "happy";
  if (h.reaction === "interested") return "interested";
  if (h.reaction === "brow") return "brow";
  if (h.mood >= 78) return "happy";
  if (h.mood >= 62) return "interested";
  if (h.mood < 36) return "sigh";
  if (h.mood < 48) return "brow";
  return "neutral";
}

export function walkWarning(h) {
  if (!h || h.phase !== "talk") return false;
  if (h.type === "aunty" && (h.mood < 36 || h.patience <= 1) && h.pushes > 0) return true;
  if (h.type === "tourist" && h.suspicious && h.offerPerKg != null && h.phase === "talk") return true;
  return false;
}

function auntyZone(perKg, fair) {
  if (perKg > fair * 1.02) return "rip";
  if (perKg >= fair * 0.96) return "risky";
  if (perKg >= fair * 0.84) return "bold";
  return "fair";
}

function touristZone(ratio, h) {
  if (ratio <= h.happyCeil) return "fair";
  if (ratio <= h.warnCeil) return "bold";
  if (ratio <= h.ripCeil) return "risky";
  return "rip";
}

function touristOptions(h) {
  const fair = h.fair;
  const asking = h.asking;
  const savvy = h.variant === "savvy";
  const high = Math.max(asking + 4, Math.round(fair * (savvy ? 1.55 : 1.95)));
  const raw = [];
  if (h.offerPerKg == null) {
    raw.push({ id: "fair", perKg: fair });
    raw.push({ id: "ask", perKg: asking });
    raw.push({ id: "high", perKg: high });
  } else {
    const up = Math.max(h.offerPerKg + 2, asking);
    raw.push({ id: "ask", perKg: up });
    raw.push({ id: "high", perKg: Math.max(high, h.offerPerKg + 6) });
  }
  const seen = new Set();
  const opts = [];
  for (const opt of raw) {
    if (seen.has(opt.perKg)) continue;
    if (h.offerPerKg != null && opt.perKg <= h.offerPerKg) continue;
    seen.add(opt.perKg);
    opts.push({ ...opt, zone: touristZone(opt.perKg / fair, h) });
  }
  return opts;
}

function startCustomer(game) {
  const tmpl = game.queue[game.custIndex];
  if (!tmpl) return false;
  const totals = stockTotals(game.stock);
  const good = tmpl.good;
  const defEarly = DAY_DEFS[game.dayNumber];
  if ((totals[good] || 0) < 1) {
    const h = {
      type: tmpl.type,
      variant: tmpl.variant,
      good,
      qty: tmpl.qty,
      asking: game.asking[good],
      fair: defEarly.fair[good],
      mood: 40,
      patience: 0,
      praises: 0,
      freebies: 0,
      pushes: 0,
      offerPerKg: null,
      maxPerKg: null,
      phase: "miss",
      reaction: "brow",
      themKey: "dlg.miss",
      themVars: { qty: tmpl.qty, good, offerKg: 0, offer: 0, perKg: game.asking[good], price: 0, fair: defEarly.fair[good], asking: game.asking[good] },
      youKey: null,
      youVars: null,
      missed: true,
      happy: false,
      badReview: false,
      goodReview: false,
      repDelta: 0,
      revenue: 0,
      cogs: 0,
      soldQty: 0,
      dealPerKg: 0,
      bonus: 0,
      index: game.custIndex,
      queueLength: game.queue.length,
    };
    game.haggle = h;
    game.served += 1;
    game.missed += 1;
    game.deals.push({
      type: h.type,
      variant: h.variant,
      good,
      qty: 0,
      revenue: 0,
      walked: false,
      missed: true,
      happy: false,
      badReview: false,
      goodReview: false,
      perKg: 0,
      earnedLoyal: false,
      lostLoyal: false,
      repDelta: 0,
    });
    return true;
  }
  const qty = Math.min(tmpl.qty, totals[good]);
  const def = DAY_DEFS[game.dayNumber];
  const asking = game.asking[good];
  const fair = def.fair[good];
  const h = {
    type: tmpl.type,
    variant: tmpl.variant,
    good,
    qty,
    asking,
    fair,
    mood: 50,
    patience: 3,
    praises: 0,
    freebies: 0,
    pushes: 0,
    offerPerKg: null,
    maxPerKg: null,
    happyCeil: 1,
    warnCeil: 1,
    ripCeil: 1,
    extraAt: 0,
    suspicious: false,
    forceBad: false,
    phase: "talk",
    reaction: "greet",
    themKey: "",
    themVars: {},
    youKey: null,
    youVars: null,
    earnedLoyal: false,
    lostLoyal: false,
    happy: false,
    badReview: false,
    goodReview: false,
    repDelta: 0,
    revenue: 0,
    cogs: 0,
    soldQty: 0,
    dealPerKg: 0,
    bonus: 0,
    forgives: false,
    quotedPerKg: null,
    index: game.custIndex,
    queueLength: game.queue.length,
  };

  if (tmpl.type === "aunty") {
    const loyal = game.loyal && tmpl.variant !== "tough";
    const spec = loyal ? AUNTY.loyal : AUNTY[tmpl.variant] || AUNTY.classic;
    h.variant = loyal && tmpl.variant !== "tough" ? "loyal" : tmpl.variant;
    let mood = spec.mood;
    if (game.rep >= 4) mood += 4;
    if (game.rep < 2.5) mood -= 6;
    h.mood = clamp(mood, 0, 100);
    h.patience = spec.patience;
    let offer = Math.max(1, Math.round(asking * spec.open));
    let max = Math.min(Math.round(asking * spec.ceiling), Math.round(fair * spec.fairCap));
    if (game.rep >= 4.2) max += 2;
    if (offer >= asking) offer = asking;
    max = Math.max(max, offer);
    h.offerPerKg = offer;
    h.maxPerKg = max;
    h.themKey = "dlg.aunty.greet";
    h.themVars = varsOf(h);
    h.reaction = "brow";
  } else {
    const spec = TOURIST[tmpl.variant] || TOURIST.asks;
    h.mood = tmpl.variant === "savvy" ? 56 : 74;
    if (game.rep < 2.4) h.mood -= 8;
    h.patience = tmpl.variant === "savvy" ? 2 : 3;
    let happy = spec.happy;
    if (game.rep >= 4) happy += 0.04;
    if (game.rep < 2.4) happy -= 0.08;
    h.happyCeil = happy;
    h.warnCeil = spec.warn;
    h.ripCeil = spec.rip;
    h.extraAt = spec.extraAt;
    if (spec.offer) {
      h.offerPerKg = Math.max(1, Math.round(fair * spec.offer));
      h.themKey = "dlg.tourist.offer";
      h.reaction = "excited";
    } else {
      h.themKey = "dlg.tourist.ask";
      h.reaction = "excited";
    }
    h.themVars = varsOf(h);
  }
  game.haggle = h;
  return true;
}

function varsOf(h) {
  return {
    qty: h.qty,
    good: h.good,
    offerKg: h.offerPerKg || 0,
    offer: (h.offerPerKg || 0) * h.qty,
    perKg: h.dealPerKg || h.quotedPerKg || h.asking,
    price: h.revenue || (h.offerPerKg || 0) * h.qty,
    fair: h.fair,
    asking: h.asking,
  };
}

function refreshVars(h) {
  h.themVars = {
    ...varsOf(h),
    offerKg: h.offerPerKg || 0,
    offer: (h.offerPerKg || 0) * h.qty,
    perKg: h.dealPerKg || h.quotedPerKg || h.offerPerKg || h.asking,
    price: h.revenue || (h.dealPerKg || h.offerPerKg || 0) * h.qty,
    qty: h.soldQty || h.qty,
  };
}

function praise(game, h) {
  h.youKey = h.praises >= 1 ? "dlg.you.praiseAgain" : "dlg.you.praise";
  h.youVars = { good: h.good };
  if (h.praises >= 1) {
    h.mood = clamp(h.mood - 4, 0, 100);
    h.reaction = "brow";
    h.themKey = h.type === "aunty" ? "dlg.aunty.bas" : "dlg.tourist.bas";
    refreshVars(h);
    return;
  }
  h.praises += 1;
  if (h.type === "aunty") {
    h.mood = clamp(h.mood + (h.variant === "tough" ? 10 : 16), 0, 100);
    h.maxPerKg = Math.min(Math.round(h.fair * 1.08), Math.round(h.maxPerKg * 1.06) + 1);
    const share = h.variant === "tough" ? 0.22 : 0.42;
    const lifted = Math.round(h.offerPerKg + Math.max(2, (h.maxPerKg - h.offerPerKg) * share));
    h.offerPerKg = Math.min(h.asking, lifted);
    h.reaction = "interested";
    h.themKey = "dlg.aunty.praise";
  } else {
    h.mood = clamp(h.mood + 12, 0, 100);
    h.happyCeil += 0.08;
    h.warnCeil += 0.05;
    h.reaction = "interested";
    h.themKey = "dlg.tourist.praise";
  }
  refreshVars(h);
}

function freebie(game, h) {
  const consumed = consume(game.stock, "chilli", 1);
  game.stock = consumed.stock;
  game.freebieCost += consumed.cost;
  h.freebies += 1;
  h.forgives = true;
  h.youKey = "dlg.you.freebie";
  h.youVars = { good: h.good };
  if (h.type === "aunty") {
    h.mood = clamp(h.mood + 26, 0, 100);
    h.maxPerKg = Math.min(Math.round(h.fair * 1.12), Math.round(h.maxPerKg * 1.1) + 2);
    const bumped = Math.round((h.offerPerKg + h.maxPerKg) / 2);
    h.offerPerKg = Math.max(h.offerPerKg + 1, Math.min(h.maxPerKg, bumped, h.asking));
    h.patience += 1;
    h.reaction = "happy";
    h.themKey = "dlg.aunty.freebie";
    refreshVars(h);
    return;
  }
  h.mood = clamp(h.mood + 18, 0, 100);
  h.happyCeil += 0.14;
  h.ripCeil += 0.18;
  h.warnCeil += 0.1;
  h.reaction = "happy";
  h.themKey = "dlg.tourist.freebie";
  refreshVars(h);
  if (h.quotedPerKg && h.quotedPerKg / h.fair <= h.happyCeil) {
    closeDeal(game, h, h.quotedPerKg, "dlg.tourist.deal");
  }
}

function auntyCounter(game, h, perKg) {
  h.youKey = "dlg.you.counter";
  h.youVars = { price: perKg * h.qty, perKg, good: h.good };
  if (perKg <= h.offerPerKg) {
    closeDeal(game, h, h.offerPerKg, "dlg.aunty.deal");
    return;
  }
  if (perKg <= h.maxPerKg) {
    const span = Math.max(1, h.maxPerKg - h.offerPerKg);
    const t = (perKg - h.offerPerKg) / span;
    const acceptLine = 0.6 + (h.mood - 50) / 220;
    if (t <= acceptLine || h.mood >= 86) {
      h.mood = clamp(h.mood + 8, 0, 100);
      h.reaction = "happy";
      closeDeal(game, h, perKg, "dlg.aunty.acceptHappy");
      return;
    }
    const raised = Math.min(h.maxPerKg, Math.round(h.offerPerKg + (perKg - h.offerPerKg) * 0.55));
    h.offerPerKg = Math.min(h.asking, Math.max(h.offerPerKg + 1, raised));
    h.mood = clamp(h.mood - 4, 0, 100);
    h.pushes += 1;
    h.reaction = "brow";
    h.themKey = "dlg.aunty.raise";
    refreshVars(h);
    return;
  }
  const over = (perKg - h.maxPerKg) / Math.max(1, h.maxPerKg);
  h.mood = clamp(h.mood - Math.round(18 + over * 16), 0, 100);
  h.patience -= 1;
  h.pushes += 1;
  h.reaction = "sigh";
  h.themKey = "dlg.aunty.sigh";
  refreshVars(h);
  if (h.mood < 28 || h.patience <= 0) {
    h.reaction = "angry";
    walkAway(game, h, "dlg.aunty.walk");
  }
}

function touristQuote(game, h, perKg) {
  h.quotedPerKg = perKg;
  h.youKey = "dlg.you.quote";
  h.youVars = { perKg, price: perKg * h.qty, good: h.good };
  if (h.offerPerKg != null && perKg <= h.offerPerKg) {
    closeDeal(game, h, h.offerPerKg, "dlg.tourist.deal");
    return;
  }
  const ratio = perKg / h.fair;
  if (ratio <= h.happyCeil) {
    h.mood = 90;
    h.reaction = "excited";
    const key = h.extraAt && ratio <= h.extraAt ? "dlg.tourist.steal" : "dlg.tourist.deal";
    closeDeal(game, h, perKg, key);
    return;
  }
  if (ratio <= h.warnCeil) {
    const counter = Math.max(1, Math.min(perKg - 1, Math.round(h.fair * Math.min(h.happyCeil, ratio - 0.02))));
    h.offerPerKg = Math.max(1, counter);
    h.mood = clamp(h.mood - 14, 0, 100);
    h.patience -= 1;
    h.suspicious = true;
    h.reaction = "brow";
    h.themKey = "dlg.tourist.hesitate";
    refreshVars(h);
    if (h.patience <= 0 || h.mood < 24) walkAway(game, h, "dlg.tourist.walk");
    return;
  }
  if (ratio <= h.ripCeil || h.forgives) {
    h.suspicious = true;
    h.mood = h.forgives ? 68 : 34;
    h.reaction = "suspicious";
    if (!h.forgives) h.forceBad = true;
    closeDeal(game, h, perKg, h.forgives ? "dlg.tourist.deal" : "dlg.tourist.ripBuy");
    return;
  }
  h.suspicious = true;
  h.mood = 12;
  h.reaction = "angry";
  h.forceBad = true;
  walkAway(game, h, "dlg.tourist.walk");
}

function closeDeal(game, h, perKg, lineKey) {
  const totals = stockTotals(game.stock);
  let qty = Math.min(h.qty, totals[h.good] || 0);
  if (h.type === "tourist" && h.extraAt && perKg / h.fair <= h.extraAt && (totals[h.good] || 0) > qty) {
    qty += 1;
    h.bonus = 1;
  }
  if (qty <= 0) {
    walkAway(game, h, h.type === "aunty" ? "dlg.aunty.walk" : "dlg.tourist.walk");
    return;
  }
  const sold = consume(game.stock, h.good, qty);
  game.stock = sold.stock;
  const revenue = perKg * sold.sold;
  game.cash += revenue;
  game.haggleRevenue += revenue;
  game.haggleCogs += sold.cost;
  h.revenue = revenue;
  h.cogs = sold.cost;
  h.soldQty = sold.sold;
  h.dealPerKg = perKg;
  h.phase = "deal";
  h.themKey = lineKey;
  const ratio = perKg / h.fair;

  if (h.type === "aunty") {
    if (h.mood >= 60) {
      h.happy = true;
      h.repDelta = 0.1;
      h.reaction = "happy";
      if (h.praises > 0 && h.mood >= 64 && h.variant !== "tough") h.earnedLoyal = true;
      else if (h.mood >= 74 && h.variant !== "tough") h.earnedLoyal = true;
    } else if (h.mood >= 42) {
      h.happy = true;
      h.repDelta = 0;
      h.reaction = "interested";
    } else {
      h.happy = false;
      h.repDelta = 0;
      h.reaction = "brow";
    }
    if (h.earnedLoyal && !game.loyal) h.repDelta += 0.2;
    if (ratio <= 0.7 && h.happy) h.repDelta += 0.05;
  } else if (h.forceBad) {
    h.badReview = true;
    h.happy = false;
    h.repDelta = -0.5;
    h.reaction = "suspicious";
    h.themKey = "dlg.tourist.ripBuy";
  } else if (ratio <= 1.15) {
    h.happy = true;
    h.goodReview = true;
    h.repDelta = 0.25;
    h.reaction = h.reaction === "excited" ? "excited" : "happy";
  } else {
    h.happy = true;
    h.repDelta = 0.1;
    h.reaction = "happy";
  }

  if (h.earnedLoyal) game.loyal = true;
  bumpRep(game, h.repDelta);
  if (h.happy) game.happy += 1;
  game.served += 1;
  if (h.badReview) game.badReviews += 1;
  if (h.goodReview) game.goodReviews += 1;
  refreshVars(h);
  game.deals.push(dealSummary(h));
}

function walkAway(game, h, key) {
  h.phase = "walk";
  h.themKey = key;
  h.happy = false;
  h.lostLoyal = Boolean(game.loyal && h.type === "aunty" && h.mood < 30);
  if (h.lostLoyal) game.loyal = false;
  if (h.type === "tourist" && h.forceBad) {
    h.badReview = true;
    h.repDelta = -0.35;
    game.badReviews += 1;
  } else {
    h.repDelta = -0.1;
  }
  bumpRep(game, h.repDelta);
  game.walked += 1;
  game.served += 1;
  refreshVars(h);
  game.deals.push(dealSummary(h));
}

function dealSummary(h) {
  return {
    type: h.type,
    variant: h.variant,
    good: h.good,
    qty: h.soldQty || 0,
    revenue: h.revenue || 0,
    walked: h.phase === "walk",
    happy: h.happy,
    badReview: h.badReview,
    goodReview: h.goodReview,
    perKg: h.dealPerKg || 0,
    earnedLoyal: h.earnedLoyal,
    lostLoyal: h.lostLoyal,
    repDelta: h.repDelta,
  };
}

function settleDay(game) {
  if (game.report) {
    game.phase = "evening";
    return game.report;
  }
  const def = DAY_DEFS[game.dayNumber];
  const walk = applyWalkIn(game, def);
  const waste = applySpoil(game);
  const profit = game.haggleRevenue + walk.revenue - game.haggleCogs - walk.cogs - waste.cost - game.freebieCost;
  const carried = stockTotals(game.stock);
  const denom = game.haggleCogs + walk.cogs + waste.cost + game.freebieCost + carried.value;
  const wasteRatio = denom > 0 ? waste.cost / denom : 0;
  const happyRatio = game.served > 0 ? game.happy / game.served : 0;
  let stars = 0;
  const pass = profit >= def.goal;
  const threeLine = def.threeStar ?? Math.round(def.goal * 1.25);
  if (pass) {
    stars = 1;
    if (wasteRatio <= 0.2 && happyRatio >= 0.5 && game.badReviews === 0) stars = 2;
    if (
      profit >= threeLine &&
      wasteRatio <= 0.12 &&
      happyRatio >= 0.75 &&
      game.badReviews === 0 &&
      game.walked <= 1
    ) {
      stars = 3;
    }
  }
  game.report = {
    profit,
    goal: def.goal,
    pass,
    stars,
    wasteRatio,
    happyRatio,
    waste,
    walk,
    sales: game.haggleRevenue + walk.revenue,
    haggleRevenue: game.haggleRevenue,
    cogs: game.haggleCogs + walk.cogs,
    freebieCost: game.freebieCost,
    happy: game.happy,
    served: game.served,
    walked: game.walked,
    badReviews: game.badReviews,
    goodReviews: game.goodReviews,
    missed: game.missed,
    loyal: game.loyal,
    rep: game.rep,
    cash: game.cash,
    carried: { tomato: carried.tomato, onion: carried.onion, chilli: carried.chilli },
    leveledUp: stars === 3 && game.stallLevel < 3,
    threeStar: threeLine,
    checks: {
      profit: pass,
      crowd: happyRatio >= 0.5 && game.badReviews === 0,
      waste: wasteRatio <= 0.2,
      great: profit >= threeLine && wasteRatio <= 0.12 && happyRatio >= 0.75 && game.badReviews === 0 && game.walked <= 1,
    },
    soldOut: game.soldOut,
    deals: game.deals,
  };
  game.phase = "evening";
  game.haggle = null;
  return game.report;
}

function applyWalkIn(game, def) {
  const repFactor = clamp(0.75 + (game.rep - 2.5) * 0.18, 0.45, 1.25);
  let revenue = 0;
  let cogs = 0;
  const sold = { tomato: 0, onion: 0, chilli: 0 };
  for (const g of GOODS) {
    const have = stockTotals(game.stock)[g];
    if (have <= 0) continue;
    const ratio = game.asking[g] / def.fair[g];
    let frac = def.walkFrac * repFactor;
    if (ratio > 1.12) frac *= 0.65;
    if (ratio > 1.35) frac *= 0.4;
    if (ratio > 1.6) frac = 0;
    let qty = Math.round(have * frac);
    if (qty < 1 && have >= 3 && frac >= 0.28 && ratio <= 1.15) qty = 1;
    qty = Math.min(have, qty);
    if (qty <= 0) continue;
    const took = consume(game.stock, g, qty);
    game.stock = took.stock;
    const rev = qty * game.asking[g];
    revenue += rev;
    cogs += took.cost;
    sold[g] = qty;
  }
  game.cash += revenue;
  return { revenue, cogs, sold };
}

function applySpoil(game) {
  const keep = [];
  const wasted = { tomato: 0, onion: 0, chilli: 0, cost: 0, lots: [] };
  for (const lot of game.stock) {
    if (spoilsTonight(lot, game.dayNumber)) {
      wasted[lot.good] += lot.kg;
      wasted.cost += lot.kg * lot.cost;
      wasted.lots.push(lot);
    } else {
      keep.push(lot);
    }
  }
  game.stock = keep;
  return wasted;
}

function consume(stock, good, kg) {
  let need = kg;
  let cost = 0;
  const next = [];
  for (const lot of stock) {
    if (lot.good !== good || need <= 0) {
      next.push(lot);
      continue;
    }
    const take = Math.min(lot.kg, need);
    cost += take * lot.cost;
    need -= take;
    if (lot.kg > take) next.push({ ...lot, kg: lot.kg - take });
  }
  return { stock: next, cost, sold: kg - need };
}

function bumpRep(game, delta) {
  game.rep = Math.round(clamp(game.rep + delta, 1, 5) * 10) / 10;
}

function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}
