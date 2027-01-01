import { test } from 'node:test';
import assert from 'node:assert/strict';
import { concentration, vtrustDistribution, cloneClusters, metagraphDetail,
  allMetagraphAnomalies, trustExplanation, percentile } from '../src/core.js';
import { buildScenarios, runHarness } from '../src/harness.js';
import { buildReport, reportHtml } from '../src/report.js';
import { FIXTURE } from '../src/fixture.js';

test('harness has 50+ scenarios across 5 attack families + controls', () => {
  const s = buildScenarios();
  assert.ok(s.length >= 50, s.length);
  for (const f of ['weight_copying', 'vtrust_collapse', 'emission_spike', 'miner_exit', 'concentration'])
    assert.ok(s.some((x) => x.family === f), f);
});
test('harness all scenarios pass', () => {
  const r = runHarness();
  assert.equal(r.passed, r.total, JSON.stringify(r.results.filter((x) => !x.pass)));
});
test('concentration top shares, HHI, nakamoto', () => {
  const c = concentration([50, 25, 25]);
  assert.equal(c.top1, 0.5); assert.equal(c.nakamoto, 2); assert.ok(c.hhi > 0.37 && c.hhi < 0.38);
  assert.equal(concentration([]).total, 0);
});
test('vtrust distribution buckets and percentiles', () => {
  const n = [0.1, 0.3, 0.55, 0.75, 0.95].map((v, i) => ({ is_validator: true, uid: i, vtrust: v }));
  const d = vtrustDistribution(n);
  assert.deepEqual(d.buckets, [1, 1, 1, 1, 1]); assert.equal(d.lowTrust, 2); assert.equal(d.median, 0.55);
});
test('clone clusters detect identical incentive miners only', () => {
  const n = [...Array.from({ length: 6 }, (_, i) => ({ uid: i, incentive: 0.02 })),
    { uid: 9, incentive: 0.5 }, { uid: 10, is_validator: true, incentive: 0.02 }];
  const c = cloneClusters(n);
  assert.equal(c.length, 1); assert.equal(c[0].count, 6);
});
test('metagraph detail on recorded SN1 fixture', () => {
  const d = metagraphDetail(FIXTURE.metagraphs['1']);
  assert.equal(d.stats.neurons, 256);
  assert.ok(d.vtrust.mean > 0.9);
  assert.ok(d.incentive.top1 > 0.5);
  assert.ok(d.topValidators.length > 0 && d.topMiners.length > 0);
});
test('allMetagraphAnomalies merges phase1+2 codes', () => {
  const neurons = [...Array.from({ length: 10 }, (_, i) => ({ uid: i, is_validator: true, vtrust: 0.2, stake: 100 })),
    ...Array.from({ length: 12 }, (_, i) => ({ uid: 20 + i, incentive: 0.03, stake: 1 }))];
  const codes = allMetagraphAnomalies(1, 'X', neurons).anomalies.map((a) => a.code);
  assert.ok(codes.includes('vtrust_collapse') && codes.includes('weight_copying_suspected'));
});
test('trust explanation components, weakest, summary', () => {
  const t = trustExplanation(FIXTURE.subnets[0]);
  assert.equal(t.components.length, 6);
  assert.equal(t.weakest.length, 3);
  assert.ok(t.summary.includes('Trust'));
  assert.ok(t.components.every((c) => c.why && c.label && c.verdict));
});
test('trust with metagraph adds 3 components and blends score', () => {
  const t = trustExplanation(FIXTURE.subnets[0], FIXTURE.metagraphs['1']);
  assert.equal(t.components.length, 9); assert.equal(t.withMetagraph, true);
  assert.ok(t.score >= 0 && t.score <= 100);
});
test('percentile edges', () => {
  assert.equal(percentile([], 0.5), 0); assert.equal(percentile([1, 2, 3], 0), 1);
});
test('report JSON structure + harness + audit verify', () => {
  const r = buildReport({ subnets: FIXTURE.subnets, alerts: [], audit: [], source: 'fixture' });
  assert.equal(r.summary.subnets, FIXTURE.subnets.length);
  assert.ok(r.harness.total >= 50 && r.harness.passed === r.harness.total);
  assert.equal(r.audit.verify.ok, true);
  assert.ok(r.ranked[0].trust.score >= r.ranked.at(-1).trust.score);
});
test('report HTML printable, escaped, contains ranking', () => {
  const r = buildReport({ subnets: FIXTURE.subnets, alerts: [{ severity: 'warn', netuid: 1, name: '<x>', code: 'hhi_high', detail: 'a&b' }], audit: [] });
  const html = reportHtml(r);
  assert.ok(html.includes('Trust Report') && html.includes('Print'));
  assert.ok(!html.includes('<x>') && html.includes('&lt;x&gt;'));
});
test('report drill section renders', () => {
  const s = FIXTURE.subnets[0]; const n = FIXTURE.metagraphs['1'];
  const drill = { netuid: 1, name: 'Apex', trust: trustExplanation(s, n), detail: metagraphDetail(n) };
  const html = reportHtml(buildReport({ subnets: FIXTURE.subnets, drill }));
  assert.ok(html.includes('Drill-down SN1'));
});
