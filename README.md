# Saanjha · shared rural freight

**When neighbours share a tempo, everyone pays less.**

Saanjha is a voice-first app that pools small rural loads into shared trips, so every tempo leaves the village full. It is built for farmers and drivers who have never used an app: big buttons, very little text, and an AI assistant (Saathi) that does everything by voice in Hindi, Punjabi or English.

> GAVS Hackathon (Tech4Bharat) · Applied AI Systems · Problem: *Rural freight moves half-empty, late and at high cost*

---

## The problem

Gurpreet in Kheri, Punjab, has 4 quintals of wheat for Khanna Mandi. He phones the one driver he knows, waits a day, then pays ₹2,400 for a full tempo carrying a quarter load. Two neighbours send their own tempos down the same road that morning, each one mostly empty.

## What Saanjha does

The farmer taps the mic and says *"4 क्विंटल गेहूं, खेड़ी से खन्ना, कल"*. Saanjha finds neighbours going the same way, puts all three loads in one tempo (850 / 1,000 kg), and splits the fare by weight and distance. Each farmer sees only their own share; neighbours' names and fares stay private.

| | Before | With Saanjha |
|---|---|---|
| Gurpreet pays | ₹2,400 | **₹1,165** (locked) |
| Tempo load | 400 / 1,000 kg | **850 / 1,000 kg** |
| Tempos on the road | 3 | **1** |

## Features in this prototype

| # | Feature | Where to see it |
|---|---|---|
| 1 | **Price drop**: the longer you can wait, the cheaper (alone ₹2,400 → today ₹1,415 → tomorrow ₹1,165 → day after ₹986) | Farmer → Send → *See prices* |
| 2 | **Two-way calling**: farmer ↔ driver call in the app, numbers stay private | Load page / trip page → 📞 |
| 3 | **Voice notes and text**: book by voice with Saathi; chat with text or recorded voice notes | Yellow mic button on every screen; Chat |
| 4 | **Shipment tracking**: live route map, timeline, "गाड़ी कहाँ है?" by voice | Farmer → My loads → a load |
| 5 | **Guaranteed price**: locked at booking, can only go down | Price options + load page 🔒 |
| 6 | **Driver trip count & earnings**: trips today/week/all, daily chart, average load, history | Driver → Earnings |
| 7 | **Payment security + wallet**: farmer's money is held by Saanjha and released to the driver only when the farmer's 4-digit delivery code is entered; UPI top-up and withdraw | Wallet; driver delivery step |
| 8 | **Re-matching on cancellation**: driver cancels → new driver in seconds, same price or less, farmer notified | Driver trip → *I can't do this trip* |
| 9 | **Phone-call add-on**: small farmers and older drivers book or join with a keypad phone (press 1 / 2) | Login → *No smartphone?* |
| 10 | **Fair price split**: every shipper sees the same breakdown (weight × distance) | Load page → *How it was set* |

Also: OTP login with role choice (farmer or driver), Hindi / Punjabi / English switch, 20 vegetables plus grains (English + local names), online/offline for drivers (offline pauses new offers), accept/skip (skipping never counts against a driver), notifications, help & FAQ, profile editing.

## Try it (2-minute demo)

1. Open the app → **Quick demo → Gurpreet (farmer)**.
2. Tap the big yellow mic, or the ▶ button inside Saathi to play a demo conversation. Or use *Fill a simple form* → *See prices* → pick **Shared, tomorrow** → *Lock price & pay*.
3. Profile → **Log out / switch role** → **Balwinder (driver)** → accept the shared Kheri trip.
4. Tap **Picked** at each stop → enter the farmer's delivery code (shown in the demo) → *Confirm delivery*.
5. Switch back to Gurpreet: the load shows *Delivered*, the payment was released and the saving is shown.
6. Try **I can't do this trip** as the driver to see re-matching, and **No smartphone?** on the login screen for the phone-call version.

Tip: Profile → **Auto-match drivers** lets a simulated driver accept and complete trips on its own, so the whole journey can be watched from the farmer's phone. **Reset demo data** restores the starting data.

Voice needs Chrome (Android or desktop) or Safari on iPhone, plus microphone permission. Where voice isn't available, Saathi works with tap-to-reply buttons and typing.

## How the matching works

- Waiting loads are grouped by mandi and ready date.
- For each option (today / tomorrow / day after), Saanjha tries combinations of nearby loads that fit the vehicle and picks the one that gives the shipper the lowest fare.
- Fare = vehicle base + per-km rate for the longest pickup; each shipper's share = fare × (their kg × km) ÷ (everyone's kg × km).
- Farmers on a shared trip see only how many others are on board, never their names, villages or fares.
- On cancellation the trip is reassigned to the next suitable vehicle at the same fare or less.

## Call-first Saathi (Lyzr agent runs the conversation)

Tap the mic, the yellow "Speak" card or "Call helpline" and Saanjha starts a **hands-free call with Saathi**.
A compact call bar sits at the bottom; the app behind it changes as you talk.

- **Saathi leads the conversation** (Lyzr agent "Saanjha Saathi Call", gemini-3.1-flash-lite). It talks like a person,
  asks one thing at a time in Hindi, Punjabi or English, and tells the app what to do.
- **The app does the work** and shows it: the Send form fills itself, the price page opens and highlights the
  chosen option, the booked load opens, the driver's trip page ticks off pickups.
- Farmer by voice: send a load (crop → quantity → village → mandi → price choice → read-back → book), add money,
  track the tempo, cancel, message or call the driver, wallet, language, dark mode, talk to a human.
- Driver by voice: go online/offline, hear offers and accept or skip, confirm each pickup, give delivery codes,
  earnings, withdraw to UPI, message or call a farmer, hand the trip over.
- **Safe by design**: prices, matching and money stay in the app's code. Booking, top-ups, withdrawals and
  cancellations run only after a spoken "yes"; any rupee amount the agent says must come from the app's data,
  otherwise the app speaks its own line. Without the AI (no key, offline) the classic Saathi panel takes over.
- Code: `api/talk.ts` (server, holds the key) · `src/voice/call.ts` (app snapshot, actions, checks) ·
  `src/components/CallBar.tsx` (call UI and listen/speak loop) · `src/voice/draft.ts` (form ↔ voice sync).
  Agent prompt and schema: [`lyzr/saathi-call-agent.md`](lyzr/saathi-call-agent.md).

## Classic Saathi: Lyzr intent agent

Saathi's understanding runs on a **Lyzr Agent Studio** agent ("Saanjha Saathi", gpt-4o-mini, structured JSON output).
It turns free speech in Hindi, Punjabi, English or a mix ("ਅੱਠ ਬੋਰੀਆਂ ਆਲੂ, khedi se khanna, parson share kar do")
into a structured intent: crop, kg, village, mandi, day, share, or a short answer to a question.

- The app does all pricing, pooling and booking itself; the AI never sets a price.
- `api/saathi.ts` is a Vercel function that holds the Lyzr key and calls the agent; the browser never sees the key.
- If the key isn't set, Lyzr is slow, or the reply is unusable, Saathi falls back to the built-in rule-based parser.
- Agent prompt, schema and setup: [`lyzr/saathi-agent.md`](lyzr/saathi-agent.md).
- To enable: set `LYZR_API_KEY` in Vercel → Project → Settings → Environment Variables, then redeploy.

## Saanjha HQ (team dashboard)

A third login on the first screen, **Saanjha HQ**, opens a desktop dashboard for the Saanjha team at `/admin`. No password yet; it is a prototype.

It runs on its own sample network for Ludhiana district (about 950 farmers, 46 drivers, 60 days of loads), generated in the browser from a fixed seed. It is deliberately not wired to the phone prototype, so it shows what HQ would see once many farmers and drivers use Saanjha.

| Page | What it shows |
|---|---|
| Overview | Live map of today's trips (moving tempos, waiting loads), activity feed, KPIs, loads per day, mandi demand, alerts |
| Trips | Every trip with filters and search; a drawer with the timeline, each farmer's price vs sending alone, and the driver |
| Matching desk | Pools still waiting for a driver, nearest free drivers to offer them to, and merge suggestions for part-full tempos |
| Alerts | Perishable loads without a driver, wrong delivery codes, payouts stuck at the bank, helpline handovers |
| Farmers, Drivers | Tables with drawers: history, savings, earnings by week, payouts |
| Analytics | Cost per quintal shared vs alone, tempo fill, wait-for-driver times, mandi by weekday heatmap, crop mix, booking channels, next-week estimate |
| Payments | Money held, released, withdrawn and refunded |
| Saathi AI calls | Calls per day, outcomes, reply time, languages, Lyzr credits, call excerpts |
| Pricing | Vehicle rates and a shared-trip simulator that shows each farmer's split |

Code lives in `src/admin/` and loads only when `/admin` is opened.

## Tech

- React + TypeScript + Vite, deployed on Vercel; installable on the home screen (PWA).
- Browser speech APIs for speech-to-text and text-to-speech (`hi-IN`, `pa-IN`, `en-IN`; Punjabi speech falls back to a Hindi voice via Gurmukhi→Devanagari transliteration), with a Lyzr AI agent for understanding and a rule-based Hindi/Punjabi/English parser as fallback for crops, quantities (kg, quintal, Devanagari and Gurmukhi numerals), villages, mandis and days.
- Data is stored on the device (localStorage) with sample villages and loads around Ludhiana, so the prototype runs with no backend.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

## Prototype limits and next steps

- Data lives on one device; next: a shared database (Supabase) so farmer and driver phones sync live, plus the admin dashboard.
- Payments, calls and SMS are simulated; next: Razorpay UPI, Exotel/Twilio masked calls, and the phone-call line.
- Voice uses the browser; next: Sarvam / Bhashini speech for Punjabi, and an LLM for free-form understanding.
- Matching is a small exhaustive search per load; next: cluster-wide optimisation (OR-Tools / quantum-inspired annealing) benchmarked against the one-load-per-trip baseline.
