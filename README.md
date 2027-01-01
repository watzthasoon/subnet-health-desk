# Subnet Health & Anomaly Desk

Trust monitoring for Bittensor subnets — **Track 2: Data, Security & Trust
($5,000)**, Bittensor Global Hackathon (HackQuest). Health + trust score per
subnet with explained components, consensus anomaly flags, metagraph
drill-down, alert feed, hash-chained audit log, exportable trust report.

![Logo](docs/logo.png)

![Dashboard](docs/screenshot.png)

Video pitch: `video-pitch.mp4` (86s, labelled demo fixture)

Live demo: https://watzthasoon.github.io/subnet-health-desk/
(`?demo=1` recorded fixture, `?drill=<netuid>` deep-link drill-down)

## What it does

- **Subnet ranking** — health score (emission 25% · miners 20% · holder
  spread/HHI 15% · nakamoto 15% · deregistration risk 15% · price stability
  10%) across all live subnets, with anomaly flags carrying evidence values.
- **Trust score explanation** — every component labelled strong/mixed/weak
  with why it matters and its contribution; weakest components surfaced.
  With metagraph data, blends in validator trust, incentive spread and
  validator-stake spread.
- **Metagraph drill-down** — per subnet: validators/miners, stake
  concentration (top-1/5/10, HHI, nakamoto), vtrust distribution
  (mean/median/p10/p90 + histogram), incentive/emission concentration,
  clone-cluster (weight-copying) signal, top validator/miner tables.
- **Anomaly detectors** — stake/HHI concentration, nakamoto low, emission
  shift, price shock, miner burn, few active miners, deregistration risk,
  vtrust collapse, validator inactivity, incentive concentration, miner
  starvation, weight-copying suspected, validator stake concentration.
- **Anomaly harness — 59/59 synthetic scenarios passed**: weight-copying
  (6), vtrust collapse (7), emission spike (11), miner exit (9),
  concentration (15), combined attacks (3), healthy controls (8).
  Synthetic data proves detector coverage, never presented as live data.
- **Trust report export** — JSON bundle (ranking, alerts, harness, audit
  chain verification, drill-down) + printable HTML (Print → PDF).
- **Audit log** — hash-chained scan/drill-down events, tamper-evident,
  exportable.

## Data

Live: Taoswap API `https://api.taoswap.org/v2/subnets/` +
`/metagraph/{netuid}/` (no key, CORS `*`, read-only). Fixture fallback
(`src/fixture.js`, recorded 2027-01-02) is labelled DEMO in the UI when the
live API is unreachable. Never fake data; flags are signals with evidence
values, not accusations.

## Run

```bash
npm start        # http://localhost:4173
npm test         # 29 tests, node:test, zero dependencies
```

## Structure

- `src/core.js` — scoring, anomaly detectors, metagraph detail, trust
  explanation, audit chain (pure functions, browser + tests share them)
- `src/harness.js` — 59-scenario synthetic attack harness
- `src/report.js` — JSON/HTML trust report builder
- `src/fixture.js` — recorded live snapshot (demo/fallback, labelled)
- `index.html` — dashboard UI, no build step

## Judging fit (Track 2 — Data, Security & Trust)

Trustworthy data pipelines and security mechanisms for decentralized AI:
real-time subnet health/emissions/consensus-anomaly visibility, gaming
signals (weight-copying clone clusters, concentration, vtrust collapse)
made legible with evidence, and an auditable, exportable record.

## Disclosure

LLM-assisted development disclosed. Fresh build for this hackathon;
anomaly/audit patterns reused from builder's prior Agent Spend Desk
(different product, submitted elsewhere). Read-only monitoring:
never signs, stakes, or trades. MIT license.
