# HackQuest submission draft — Subnet Health & Anomaly Desk
# DO NOT SUBMIT without Moken approval. Prepared 2027-01-02 WIB.
# Hackathon: 2026 Bittensor Global Hackathon
# https://www.hackquest.io/hackathons/2026-Bittensor-Global-Hackathon
# Deadline: 19 Jan 2027 22:59 WIB. Registered solo as Caestylux.

## Track
Track 2: Data, Security & Trust

## Project name
Subnet Health & Anomaly Desk

## Intro (139/200 chars)
Trust monitoring for Bittensor subnets: explained health scores, consensus anomaly flags with evidence, metagraph drill-down, audit export.

## Sectors
AI, DeFi, Infra
(alt if available: Data, Security, Developer Tools — pick closest in UI)

## Tech stack
Web3, JavaScript, Node.js, HTML/CSS
(zero-dependency, no build step; node:test)

## Logo
docs/logo.png (512x512)

## Images gallery (up to 4)
- docs/screenshot-demo.png (labelled DEMO fixture)
- docs/screenshot-live.png (note: VM screenshot shows fixture fallback; live loads in visitor browser)
- docs/logo.png if gallery accepts

## Pitch video + Demo video
video-pitch.mp4 (same file both slots, as Agent Spend Desk)
Release asset: https://github.com/watzthasoon/subnet-health-desk/releases/download/v1.0-hackathon/video-pitch.mp4

## Codebase / repo
https://github.com/watzthasoon/subnet-health-desk

## Live demo / project link
https://watzthasoon.github.io/subnet-health-desk/
Demo fixture: https://watzthasoon.github.io/subnet-health-desk/?demo=1

## X post
TBD — draft in X-POST-DRAFT.md, not posted yet. Fill after posting if Moken approves.

## Team intro (151/200 chars)
Solo builder Caestylux. I build agent payment infrastructure and security tooling, with LLM-assisted development disclosed. This is my Bittensor build.

## Description
Subnet Health & Anomaly Desk — trust monitoring for Bittensor subnets, Track 2: Data, Security & Trust. Ranks subnets by explained health/trust score (emission share, active miners, holder spread/HHI, Nakamoto coefficient, deregistration risk, price stability; metagraph blend: validator trust, incentive spread, validator-stake spread). Consensus anomaly flags with evidence values: weight-copying clone clusters, vtrust collapse, stake/incentive/emission concentration, low Nakamoto, miner exit/burn, emission/price shocks. Metagraph drill-down per subnet: validators/miners, stake concentration, vtrust distribution, top tables. Alert feed critical-first. Synthetic anomaly harness 59/59 scenarios passed; 29/29 tests. Hash-chained audit log and exportable trust report (JSON + printable HTML). Live mode reads Taoswap API in-browser (no key, read-only); demo fixture recorded 2027-01-02 is labelled DEMO in UI, never presented as live. Read-only: never signs, stakes, or trades. LLM-assisted development disclosed. Fresh build for this hackathon; anomaly/audit patterns reused from builder's prior Agent Spend Desk (different product). Solo Caestylux. Live demo: https://watzthasoon.github.io/subnet-health-desk/ Code: https://github.com/watzthasoon/subnet-health-desk

## Progress during hackathon
Built fresh Jan 2027: phase 1 live Taoswap ranking/health/anomaly/alert/audit (148 subnets verified live via API), phase 2 metagraph drill-down + 59/59 anomaly harness + trust explanation + report export, phase 3 logo/video/submission pack. 29/29 tests, zero dependencies, MIT. Live demo on GitHub Pages; fixture fallback labelled DEMO. LLM-assisted disclosed.

## Deployment / ecosystem
Bittensor (read-only monitoring via Taoswap API). No contract deployed; no TAO/staking/signing. If UI forces chain fields: note "off-chain read-only analytics, no contract".

## Fundraising status
No fundraising to date. Solo builder Caestylux, built for Bittensor Global Hackathon Track 2.

## Wallet (completeness)
Connect private project/payout wallet 0xB556...04E7 at submission (Moken approves/signs; same wallet as Agent Spend Desk HackQuest). Payout USDC chain unstated — confirm at claim.

## Completeness checklist (target 100)
- [x] Name, Intro, Sectors, Tech stack
- [x] Logo docs/logo.png
- [x] Pitch video + Demo video video-pitch.mp4
- [x] Team intro
- [ ] Wallet connect (Moken)
- [ ] X post link (optional, after approval)
