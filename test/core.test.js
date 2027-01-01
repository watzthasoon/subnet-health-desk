import { test } from 'node:test';
import assert from 'node:assert/strict';
import { healthScore, subnetAnomalies, metagraphStats, metagraphAnomalies, auditAppend, auditVerify, sortAlerts } from '../src/core.js';
import { FIXTURE } from '../src/fixture.js';

const healthy = { id: 9, name: 'Good', emission_percent: 3, active_miners: 40, hhi_normalized: 0.02, nakamoto_coefficient: 15, price_evolution_h_24: 1, dereg: { risk_level: 'low' }, top10_share: 0.3, emission_evolution_d_1: 2, emission_miner_burn: 0, volume_24h: 100 };
const sick = { id: 99, name: 'Sick', emission_percent: 0.5, active_miners: 1, hhi_normalized: 0.3, nakamoto_coefficient: 2, price_evolution_h_24: -35, dereg: { risk_level: 'critical', prune_rank: 1 }, top10_share: 0.9, emission_evolution_d_1: 120, emission_miner_burn: 95, volume_24h: 0 };

test('healthy subnet scores high, sick scores low', () => {
  assert.ok(healthScore(healthy).score >= 70);
  assert.ok(healthScore(sick).score < 35);
  assert.equal(healthScore({ id: 0 }).score, 0);
});
test('sick subnet raises critical flags with evidence', () => {
  const codes = subnetAnomalies(sick).map((a) => a.code);
  for (const c of ['nakamoto_low', 'few_active_miners', 'dereg_risk', 'stake_concentration', 'emission_shift_1d', 'price_shock_24h']) assert.ok(codes.includes(c), c);
  assert.equal(subnetAnomalies(healthy).length, 0);
});
test('fixture is real recorded data', () => {
  assert.ok(FIXTURE.subnets.length >= 20);
  assert.ok(FIXTURE.subnets.every((s) => s.id > 0 && 'emission_percent' in s));
  assert.equal(FIXTURE.metagraphs['1'].length, 256);
});
test('metagraph stats + concentration flag', () => {
  const neurons = [
    { is_validator: true, vtrust: 0.9 }, { is_validator: true, vtrust: 0 },
    ...Array.from({ length: 10 }, (_, i) => ({ is_validator: false, incentive: i === 0 ? 0.9 : 0.01, last_update: 10 })),
  ];
  const st = metagraphStats(neurons);
  assert.equal(st.activeValidators, 1); assert.ok(st.top1Incentive > 0.85);
  assert.ok(metagraphAnomalies(1, 'X', neurons).anomalies.some((a) => a.code === 'incentive_concentration' && a.severity === 'critical'));
});
test('vtrust collapse flagged', () => {
  const neurons = Array.from({ length: 4 }, () => ({ is_validator: true, vtrust: 0.2 }));
  assert.ok(metagraphAnomalies(2, 'Y', neurons).anomalies.some((a) => a.code === 'vtrust_collapse'));
});
test('audit chain verifies and detects tamper', () => {
  let log = []; log = auditAppend(log, { event: 'scan', alerts: 3 }); log = auditAppend(log, { event: 'drilldown', netuid: 1 });
  assert.deepEqual(auditVerify(log), { ok: true, entries: 2 });
  const bad = structuredClone(log); bad[0].alerts = 0;
  assert.equal(auditVerify(bad).ok, false);
});
test('alerts sort critical first', () => {
  const s = sortAlerts([{ severity: 'info', netuid: 1 }, { severity: 'critical', netuid: 9 }, { severity: 'warn', netuid: 2 }]);
  assert.deepEqual(s.map((a) => a.severity), ['critical', 'warn', 'info']);
});
test('every fixture subnet scores and flags without crashing', () => {
  for (const s of FIXTURE.subnets) { const h = healthScore(s); assert.ok(h.score >= 0 && h.score <= 100); subnetAnomalies(s); }
});
