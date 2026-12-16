# Mandi Master

Buy low. Haggle smart. Build the biggest stall in the market.

A mobile-first web prototype of a Delhi mandi: three days of buying stock, pricing a stall, and haggling. Hindi and English are both on screen from the first tap. More languages can be added by giving each entry in `js/strings.mjs` another field.

## Play

Open the site, then:

1. **Morning** — buy tomatoes, then onions, then green chillies, one item at a time, and confirm the cart. Cash and stall space are limited. Fresh goods spoil in one to three days.
2. **Midday** — set asking prices. The mark on each slider is today's going rate.
3. **Afternoon** — each customer has a mood and a tell. Accept, counter, add a free handful of chillies, or praise the quality. Bargain Aunty opens at half price and walks if you push twice. Tourists overpay, and a rip-off becomes a bad review.
4. **Evening** — profit, waste, and reputation. One star clears the day. Three stars grow the stall.

Day 1 is the lesson. Day 2 brings rain and higher tomato prices. Day 3 is a heat wave and a truck strike: tomatoes bought that morning wilt the same night, and taking every low offer will miss the goal.

Progress is stored in this browser under `localStorage` key `mandi-master-v1`. Reputation, cash, stock, loyalty, and the current phase survive a reload. Reset from the title screen.

## Run locally

The game is static ES modules, so open it through a local server (not as a file).

```bash
python3 -m http.server 4173
```

Then visit `http://localhost:4173` on a phone, or narrow the desktop window. The page centers a portrait stall on larger screens.

Check the day tuning with:

```bash
node tests/balance.mjs
```

## Deploy

Host the repository root as a static site. On Vercel, import the repo and leave the framework, build command, and output directory empty — there is no build step. `index.html` at the root is the app.
