import assert from "node:assert/strict";
import {
  DAY_DEFS,
  addCart,
  commitCart,
  continueStory,
  counterOptions,
  haggleAction,
  newGame,
  nextCustomer,
  openStall,
  retryDay,
  spoilsTonight,
  startDay,
  stockTotals,
} from "../js/sim.mjs";

function buy(game, plan) {
  const got = {};
  for (const [good, kg] of Object.entries(plan)) {
    const res = addCart(game, good, kg);
    got[good] = res.moved;
    if (res.moved !== kg) {
      console.log(`  trim ${good}: wanted ${kg}, bought ${res.moved} (${res.error}) room left, cash ${game.cash}`);
    }
  }
  const committed = commitCart(game);
  if (!committed.ok) throw new Error("commit failed " + committed.error);
  return got;
}

function playCustomer(game, policy) {
  let guard = 0;
  while (game.haggle && game.haggle.phase === "talk") {
    const action = policy(game, game.haggle);
    const res = haggleAction(game, action);
    assert.equal(res.ok, true, res.error);
    guard += 1;
    if (guard > 8) throw new Error("haggle did not end");
  }
  if (game.phase === "afternoon") nextCustomer(game);
}

function sensible(game, h) {
  if (h.type === "aunty") {
    if (h.praises === 0) return { type: "praise" };
    const opts = counterOptions(h);
    const gentle = opts.find((o) => o.id === "gentle");
    if (h.pushes === 0 && gentle) return { type: "counter", perKg: gentle.perKg };
    return { type: "accept" };
  }
  if (h.offerPerKg == null) {
    const fair = counterOptions(h).find((o) => o.id === "fair") || counterOptions(h)[0];
    return { type: "counter", perKg: fair.perKg };
  }
  return { type: "accept" };
}

function sloppy(game, h) {
  if (h.type === "aunty") return { type: "accept" };
  const opts = counterOptions(h);
  const high = opts.find((o) => o.zone === "rip") || opts[opts.length - 1];
  if (high && h.quotedPerKg == null && h.phase === "talk") return { type: "counter", perKg: high.perKg };
  return { type: "accept" };
}

function fumble(game, h) {
  if (h.type === "aunty") {
    if (h.praises === 0) return { type: "praise" };
    return { type: "accept" };
  }
  if (h.offerPerKg == null) {
    const fair = counterOptions(h).find((o) => o.id === "fair") || counterOptions(h)[0];
    return { type: "counter", perKg: fair.perKg };
  }
  return { type: "accept" };
}

function runDay(game, plan, policy) {
  if (game.phase === "title") game.phase = "morning";
  buy(game, plan);
  assert.equal(openStall(game).ok, true);
  let guard = 0;
  while (game.phase === "afternoon") {
    playCustomer(game, policy);
    guard += 1;
    if (guard > 12) throw new Error("day did not finish");
  }
  return game.report;
}

function demandPlan(day, extra = 0) {
  const plan = { tomato: extra, onion: extra, chilli: Math.min(2, extra) };
  for (const c of DAY_DEFS[day].customers) plan[c.good] += c.qty;
  return plan;
}

const results = [];

function campaign(name, plans, policy) {
  const game = newGame();
  game.phase = "morning";
  const days = [];
  for (let d = 1; d <= 3; d += 1) {
    const report = runDay(game, plans[d], policy);
    days.push({
      day: d,
      profit: report.profit,
      goal: report.goal,
      stars: report.stars,
      pass: report.pass,
      waste: report.waste.cost,
      happy: `${report.happy}/${report.served}`,
      bad: report.badReviews,
      walked: report.walked,
      rep: report.rep,
      loyal: report.loyal,
      cash: report.cash,
    });
    if (report.pass) continueStory(game);
    else break;
  }
  results.push({ name, days });
  return days;
}

const sensibleDays = campaign("sensible", {
  1: { tomato: 8, onion: 6, chilli: 3 },
  2: { tomato: 7, onion: 5, chilli: 2 },
  3: { tomato: 5, onion: 12, chilli: 2 },
}, sensible);

const fumbleDays = campaign("fumble (praise then accept)", {
  1: { tomato: 8, onion: 6, chilli: 3 },
  2: { tomato: 7, onion: 5, chilli: 2 },
  3: { tomato: 5, onion: 12, chilli: 2 },
}, fumble);

const exactDays = campaign("exact+0 buffer", {
  1: demandPlan(1, 0),
  2: demandPlan(2, 0),
  3: demandPlan(3, 0),
}, sensible);

const bufferDays = campaign("demand+1", {
  1: demandPlan(1, 1),
  2: demandPlan(2, 1),
  3: demandPlan(3, 1),
}, sensible);

const sloppyDays = campaign("sloppy same buy as sensible", {
  1: { tomato: 8, onion: 6, chilli: 3 },
  2: { tomato: 7, onion: 5, chilli: 2 },
  3: { tomato: 5, onion: 12, chilli: 2 },
}, sloppy);

const preparedDays = campaign("prepared (extra tomatoes then onions)", {
  1: { tomato: 10, onion: 5, chilli: 3 },
  2: { tomato: 4, onion: 10, chilli: 2 },
  3: { tomato: 4, onion: 2, chilli: 2 },
}, sensible);

const naiveDay3 = (() => {
  const game = newGame();
  game.phase = "morning";
  const d1 = runDay(game, { tomato: 8, onion: 6, chilli: 3 }, sensible);
  if (!d1.pass) return d1;
  continueStory(game);
  const d2 = runDay(game, { tomato: 7, onion: 5, chilli: 2 }, sensible);
  if (!d2.pass) return d2;
  continueStory(game);
  return runDay(game, { tomato: 14, onion: 4, chilli: 2 }, sensible);
})();

console.log("\n=== campaigns ===");
for (const row of results) {
  console.log("\n" + row.name);
  for (const d of row.days) {
    console.log(
      `  day ${d.day} profit ${d.profit} goal ${d.goal} stars ${d.stars} pass ${d.pass} waste ₹${d.waste} happy ${d.happy} bad ${d.bad} walk ${d.walked} rep ${d.rep} loyal ${d.loyal} cash ${d.cash}`,
    );
  }
}
console.log("\nnaive day 3 (12 tomato) profit", naiveDay3.profit, "waste", naiveDay3.waste.cost, "stars", naiveDay3.stars, "pass", naiveDay3.pass);

// Spoilage timing: tomatoes bought day 1 last through day 1, spoil at end of day 2.
{
  const game = newGame();
  game.phase = "morning";
  buy(game, { tomato: 1, onion: 1, chilli: 1 });
  const tomato = game.stock.find((l) => l.good === "tomato");
  const onion = game.stock.find((l) => l.good === "onion");
  assert.equal(spoilsTonight(tomato, 1), false);
  assert.equal(spoilsTonight(tomato, 2), true);
  assert.equal(spoilsTonight(onion, 2), false);
  assert.equal(spoilsTonight(onion, 3), true);
}

// Holding the asking price twice makes Bargain Aunty walk.
{
  const game = newGame();
  game.phase = "morning";
  buy(game, { tomato: 4, onion: 1, chilli: 1 });
  openStall(game);
  assert.equal(game.haggle.type, "aunty");
  haggleAction(game, { type: "counter", perKg: game.haggle.asking });
  assert.equal(game.haggle.phase, "talk");
  assert.equal(game.haggle.reaction, "sigh");
  haggleAction(game, { type: "counter", perKg: game.haggle.asking });
  assert.equal(game.haggle.phase, "walk");
}

// A fair tourist quote does not create a bad review. A rip-off does.
{
  const game = newGame();
  game.phase = "morning";
  buy(game, { tomato: 8, onion: 1, chilli: 1 });
  openStall(game);
  // skip aunty by accepting
  haggleAction(game, { type: "accept" });
  nextCustomer(game);
  assert.equal(game.haggle.type, "tourist");
  haggleAction(game, { type: "counter", perKg: game.haggle.fair });
  assert.equal(game.haggle.phase, "deal");
  assert.equal(game.haggle.badReview, false);
  assert.ok(game.haggle.happy);
}

{
  const game = newGame();
  game.phase = "morning";
  buy(game, { tomato: 6, onion: 1, chilli: 1 });
  openStall(game);
  haggleAction(game, { type: "accept" });
  nextCustomer(game);
  const high = counterOptions(game.haggle).find((o) => o.zone === "rip");
  haggleAction(game, { type: "counter", perKg: high.perKg });
  assert.equal(game.haggle.badReview, true);
  assert.ok(game.rep < 3);
}

// Retry restores morning cash and stock.
{
  const game = newGame();
  game.phase = "morning";
  const cash = game.cash;
  buy(game, { tomato: 4, onion: 2, chilli: 1 });
  openStall(game);
  haggleAction(game, { type: "accept" });
  nextCustomer(game);
  retryDay(game);
  assert.equal(game.phase, "morning");
  assert.equal(game.cash, cash);
  assert.equal(stockTotals(game.stock).kg, 0);
}

// Sensible day 1 passes and banks more profit than giving every bargain away.
assert.equal(sensibleDays[0].pass, true, "sensible day 1 should pass");
assert.equal(sensibleDays[0].stars, 3);
assert.equal(fumbleDays[0].pass, true, "praise-then-accept should clear day 1");
assert.ok(fumbleDays[0].stars >= 1);
assert.equal(sloppyDays[0].pass, false, "half price and rip-offs should fail day 1");
assert.equal(sensibleDays[1].pass, true);
assert.ok(preparedDays[1].stars === 3, "stocking ahead of the strike should 3-star day 2");
assert.equal(sensibleDays[2].pass, true, "fair day 3 play should pass");
assert.equal(sensibleDays[2].stars, 3);
assert.equal(fumbleDays[2].pass, false, "day 3 should punish taking every low offer");
assert.equal(exactDays[2].pass, true);
assert.equal(naiveDay3.pass, false);
assert.ok(naiveDay3.waste.cost > 100);

console.log("\nbalance checks passed");

// Silence unused import if goals shift between runs.
void startDay;
