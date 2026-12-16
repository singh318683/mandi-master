import { play, setMuted } from "./audio.mjs";
import { clearGame, loadGame, saveGame } from "./state.mjs";
import {
  addCart,
  commitCart,
  continueStory,
  goMidday,
  goMorning,
  haggleAction,
  newGame,
  setCart,
  nextCustomer,
  openStall,
  quoteCart,
  retryDay,
  setAsking,
} from "./sim.mjs";
import { marginHTML, render, sliderPercent } from "./ui.mjs";

const els = {
  app: document.getElementById("app"),
  hud: document.getElementById("hud"),
  screen: document.getElementById("screen"),
  dock: document.getElementById("dock"),
  overlay: document.getElementById("overlay"),
};

let game = hydrate(loadGame(localStorage) || newGame());
const ui = {
  counterOpen: false,
  splash: null,
  confirm: false,
  toast: null,
  introStep: 0,
  mark: "",
  scroll: false,
  splashTimer: 0,
  toastTimer: 0,
  buyStep: 0,
};

function hydrate(saved) {
  saved.seenIntro = Boolean(saved.seenIntro);
  saved.seenHaggleCoach = Boolean(saved.seenHaggleCoach);
  saved.seenTouristCoach = Boolean(saved.seenTouristCoach);
  saved.muted = Boolean(saved.muted);
  saved.lang = saved.lang || "both";
  saved.bestStars = saved.bestStars || { 1: 0, 2: 0, 3: 0 };
  saved.finished = Boolean(saved.finished);
  return saved;
}

function persist() {
  saveGame(game, localStorage);
}

function toast(key) {
  ui.toast = key;
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => {
    ui.toast = null;
    draw();
  }, 1700);
}

function armSplash(phase) {
  ui.splash = phase;
  clearTimeout(ui.splashTimer);
  ui.splashTimer = setTimeout(() => {
    if (ui.splash === phase) {
      ui.splash = null;
      draw();
    }
  }, 1200);
}

function notePhase(before) {
  if (before === game.phase) return;
  if (game.phase === "title" || game.phase === "teaser") return;
  if (game.phase === "morning" && !game.seenIntro) return;
  armSplash(game.phase);
}

function draw() {
  setMuted(game.muted);
  const mark = `${game.phase}:${game.custIndex}:${game.haggle?.phase || ""}:${game.haggle?.index ?? ""}`;
  if (mark !== ui.mark) {
    ui.counterOpen = false;
    ui.scroll = true;
    ui.mark = mark;
  }
  render(els, game, ui);
  if (ui.scroll) {
    els.screen.scrollTop = 0;
    ui.scroll = false;
  }
}

function fresh(settings) {
  const lang = game.lang;
  const muted = game.muted;
  game = newGame();
  if (settings) {
    game.lang = lang;
    game.muted = muted;
  }
}

function soundFor(action, haggle) {
  if (!haggle) return "tap";
  if (haggle.phase === "deal") return "deal";
  if (haggle.phase === "walk") return "walk";
  if (haggle.reaction === "sigh" || haggle.reaction === "suspicious" || haggle.reaction === "angry") return "warn";
  if (action === "praise") return "praise";
  if (action === "freebie") return "freebie";
  if (action === "buy" || action === "midday") return "buy";
  if (action === "open") return "open";
  return "tap";
}

function onAct(act, el) {
  const before = game.phase;
  if (act === "splash") {
    ui.splash = null;
    draw();
    return;
  }
  if (act === "lang") {
    const order = ["both", "en", "hi"];
    game.lang = order[(order.indexOf(game.lang) + 1) % order.length];
    persist();
    play("tap");
    draw();
    return;
  }
  if (act === "mute") {
    game.muted = !game.muted;
    setMuted(game.muted);
    persist();
    if (!game.muted) play("tap");
    draw();
    return;
  }
  if (act === "reset") {
    ui.confirm = true;
    draw();
    return;
  }
  if (act === "confirm-no") {
    ui.confirm = false;
    draw();
    return;
  }
  if (act === "confirm-yes") {
    ui.confirm = false;
    fresh(true);
    clearGame(localStorage);
    persist();
    play("tap");
    draw();
    return;
  }
  if (act === "intro-next") {
    ui.introStep += 1;
    if (ui.introStep >= 3) {
      game.seenIntro = true;
      ui.introStep = 0;
    }
    persist();
    play("tap");
    draw();
    return;
  }
  if (act === "intro-skip") {
    game.seenIntro = true;
    ui.introStep = 0;
    persist();
    play("tap");
    draw();
    return;
  }
  if (act === "coach-aunty") {
    game.seenHaggleCoach = true;
    persist();
    draw();
    return;
  }
  if (act === "coach-tourist") {
    game.seenTouristCoach = true;
    persist();
    draw();
    return;
  }
  if (act === "buy-next") {
    ui.buyStep = Math.min(3, (ui.buyStep || 0) + 1);
    play("tap");
    draw();
    return;
  }
  if (act === "buy-back") {
    ui.buyStep = Math.max(0, (ui.buyStep || 0) - 1);
    play("tap");
    draw();
    return;
  }
  if (act === "buy-skip") {
    const good = ["tomato", "onion", "chilli"][ui.buyStep || 0];
    if (good) setCart(game, good, 0);
    ui.buyStep = Math.min(3, (ui.buyStep || 0) + 1);
    persist();
    play("tap");
    draw();
    return;
  }
  if (act === "start") {
    ui.buyStep = 0;
    game.phase = "morning";
    notePhase(before);
    persist();
    play("open");
    draw();
    return;
  }
  if (act === "again") {
    ui.buyStep = 0;
    fresh(true);
    game.seenIntro = true;
    game.seenHaggleCoach = true;
    game.seenTouristCoach = true;
    game.phase = "morning";
    notePhase("title");
    persist();
    play("open");
    draw();
    return;
  }
  if (act === "gate") {
    game.phase = "title";
    persist();
    play("tap");
    draw();
    return;
  }
  if (act === "cart") {
    const res = addCart(game, el.dataset.good, Number(el.dataset.delta));
    if (!res.ok) toast(res.error === "space" ? "toast.space" : "toast.cash");
    else play("tap");
    persist();
    draw();
    return;
  }
  if (act === "buy") {
    const res = commitCart(game);
    if (!res.ok) toast(res.error === "space" ? "toast.space" : res.error === "cash" ? "toast.cash" : "toast.empty");
    else {
      toast("toast.bought");
      play("buy");
    }
    persist();
    draw();
    return;
  }
  if (act === "midday") {
    const quote = quoteCart(game);
    if (!quote.empty) {
      const bought = commitCart(game);
      if (!bought.ok) {
        toast(bought.error === "space" ? "toast.space" : "toast.cash");
        persist();
        draw();
        return;
      }
    }
    const go = goMidday(game);
    if (!go.ok) toast("toast.empty");
    else play("tap");
    notePhase(before);
    persist();
    draw();
    return;
  }
  if (act === "morning") {
    ui.buyStep = 3;
    goMorning(game);
    notePhase(before);
    persist();
    play("tap");
    draw();
    return;
  }
  if (act === "open") {
    const res = openStall(game);
    if (!res.ok) toast("toast.empty");
    else play("open");
    notePhase(before);
    persist();
    draw();
    return;
  }
  if (act === "counter-open") {
    ui.counterOpen = true;
    play("tap");
    draw();
    return;
  }
  if (act === "counter-close") {
    ui.counterOpen = false;
    play("tap");
    draw();
    return;
  }
  if (act === "accept" || act === "praise" || act === "freebie" || act === "counter") {
    const action = act === "counter"
      ? { type: "counter", perKg: Number(el.dataset.perkg) }
      : { type: act };
    const res = haggleAction(game, action);
    if (!res.ok) {
      const map = { "no-offer": "toast.noOffer", "no-chilli": "toast.noChilli", used: "toast.noChilli" };
      toast(map[res.error] || "toast.noOffer");
      play("warn");
    } else {
      ui.counterOpen = false;
      if (game.dayNumber === 1 && game.haggle?.type === "aunty" && game.haggle.phase !== "talk") game.seenHaggleCoach = true;
      if (game.dayNumber === 1 && game.haggle?.type === "tourist" && game.haggle.phase !== "talk") game.seenTouristCoach = true;
      play(soundFor(act, game.haggle));
    }
    persist();
    draw();
    return;
  }
  if (act === "next") {
    nextCustomer(game);
    if (game.phase === "evening") play(game.report?.pass ? "star" : "fail");
    else play("tap");
    notePhase(before);
    persist();
    draw();
    return;
  }
  if (act === "retry") {
    ui.buyStep = 0;
    retryDay(game);
    notePhase(before);
    persist();
    play("tap");
    draw();
    return;
  }
  if (act === "advance") {
    ui.buyStep = 0;
    continueStory(game);
    notePhase(before);
    persist();
    play(game.phase === "teaser" ? "star" : "open");
    draw();
    return;
  }
}

els.app.addEventListener("click", (event) => {
  if (event.target.id === "overlay" && ui.splash && (game.seenIntro || game.phase !== "morning")) {
    ui.splash = null;
    draw();
    return;
  }
  const el = event.target.closest("[data-act]");
  if (!el || el.hasAttribute("disabled")) return;
  onAct(el.dataset.act, el);
});

els.app.addEventListener("input", (event) => {
  const slider = event.target.closest("[data-price]");
  if (!slider) return;
  const good = slider.dataset.price;
  const price = setAsking(game, good, Number(slider.value));
  const out = els.screen.querySelector(`[data-price-out="${good}"]`);
  const margin = els.screen.querySelector(`[data-margin="${good}"]`);
  if (out) out.textContent = `₹${price.toLocaleString("en-IN")}`;
  if (margin) margin.innerHTML = marginHTML(game, good, game.lang);
  slider.style.setProperty("--p", `${sliderPercent(game, good)}%`);
});

els.app.addEventListener("change", (event) => {
  if (event.target.matches("[data-price]")) persist();
});

window.addEventListener("error", (event) => {
  console.error(event.error || event.message);
});

draw();
