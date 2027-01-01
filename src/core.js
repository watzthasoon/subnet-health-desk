// Subnet Health & Anomaly Desk — core scoring + anomaly engine.
// Pure functions, shared by browser UI and node:test suite. No dependencies.

export const clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);

// Health score 0-100 from subnet-level fields (Taoswap /v2/subnets/).
// Components: emission share, miner activity, holder spread (HHI),
// decentralisation (nakamoto), price stability 24h, deregistration risk.
export function healthScore(s) {
  if (!s || s.id === 0) return { score: 0, grade: '—', parts: {} };
  const emission = clamp(Math.log10(1 + num(s.emission_percent)) * 55); // ~3% => 33, 16% => 68
  const miners = clamp(num(s.active_miners) * 4); // 25 active miners => 100
  const spread = clamp(100 - num(s.hhi_normalized, 0.1) * 600); // HHI .05 => 70
  const nakamoto = clamp(num(s.nakamoto_coefficient) * 7);
  const stability = clamp(100 - Math.abs(num(s.price_evolution_h_24)) * 4);
  const risk = { low: 100, medium: 60, high: 25, critical: 0 }[s.dereg?.risk_level] ?? 70;
  const parts = { emission, miners, spread, nakamoto, stability, risk };
  const score = Math.round(
    emission * 0.25 + miners * 0.2 + spread * 0.15 + nakamoto * 0.15 + stability * 0.1 + risk * 0.15,
  );
  const grade = score >= 75 ? 'A' : score >= 60 ? 'B' : score >= 45 ? 'C' : score >= 30 ? 'D' : 'F';
  return { score, grade, parts };
}

// Subnet-level anomaly flags. Each flag carries evidence values so a judge
// can verify against the source API. Severity: info | warn | critical.
export function subnetAnomalies(s) {
  const out = [];
  if (!s || s.id === 0) return out;
  const push = (code, severity, detail) => out.push({ netuid: s.id, name: s.name, code, severity, detail });
  if (num(s.top10_share) > 0.75) push('stake_concentration', 'warn', `top-10 holders ${(s.top10_share * 100).toFixed(1)}% of stake`);
  if (num(s.hhi_normalized) > 0.15) push('hhi_high', 'warn', `HHI ${num(s.hhi_normalized).toFixed(3)}`);
  if (num(s.nakamoto_coefficient, 99) <= 3) push('nakamoto_low', 'critical', `nakamoto coefficient ${s.nakamoto_coefficient}`);
  if (Math.abs(num(s.emission_evolution_d_1)) > 50) push('emission_shift_1d', 'warn', `emission ${num(s.emission_evolution_d_1).toFixed(1)}% in 1d`);
  if (Math.abs(num(s.price_evolution_h_24)) > 20) push('price_shock_24h', 'warn', `alpha price ${num(s.price_evolution_h_24).toFixed(1)}% in 24h`);
  if (num(s.emission_miner_burn) > 80) push('miner_burn_high', 'info', `${num(s.emission_miner_burn).toFixed(0)}% of miner emission burned`);
  if (num(s.active_miners) <= 2 && num(s.emission_percent) > 0.1) push('few_active_miners', 'critical', `only ${s.active_miners} active miners earning ${num(s.emission_percent).toFixed(2)}% emission`);
  if (['high', 'critical'].includes(s.dereg?.risk_level)) push('dereg_risk', 'critical', `deregistration risk ${s.dereg.risk_level}, prune rank ${s.dereg.prune_rank}`);
  if (num(s.volume_24h) === 0 && num(s.emission_percent) > 0.5) push('no_volume', 'info', 'zero 24h volume despite material emission');
  return out;
}

// Metagraph aggregates: validators/miners, vtrust, incentive concentration.
export function metagraphStats(neurons = []) {
  const vals = neurons.filter((n) => n.is_validator);
  const miners = neurons.filter((n) => !n.is_validator);
  const activeVals = vals.filter((n) => num(n.vtrust) > 0);
  const meanVtrust = activeVals.length ? activeVals.reduce((a, n) => a + num(n.vtrust), 0) / activeVals.length : 0;
  const inc = miners.map((n) => num(n.incentive)).sort((a, b) => b - a);
  const incTotal = inc.reduce((a, b) => a + b, 0);
  const top1 = incTotal ? inc[0] / incTotal : 0;
  const top5 = incTotal ? inc.slice(0, 5).reduce((a, b) => a + b, 0) / incTotal : 0;
  const earning = miners.filter((n) => num(n.incentive) > 0).length;
  const stale = neurons.filter((n) => num(n.last_update) > 100000).length;
  return {
    neurons: neurons.length, validators: vals.length, activeValidators: activeVals.length,
    miners: miners.length, earningMiners: earning, meanVtrust, top1Incentive: top1,
    top5Incentive: top5, staleNeurons: stale,
  };
}

export function metagraphAnomalies(netuid, name, neurons = []) {
  const st = metagraphStats(neurons);
  const out = [];
  const push = (code, severity, detail) => out.push({ netuid, name, code, severity, detail });
  if (st.activeValidators > 0 && st.meanVtrust < 0.5) push('vtrust_collapse', 'critical', `mean validator vtrust ${st.meanVtrust.toFixed(2)} across ${st.activeValidators} active validators`);
  if (st.top1Incentive > 0.5) push('incentive_concentration', 'critical', `top miner takes ${(st.top1Incentive * 100).toFixed(1)}% of incentive (weight-copying / collusion signal)`);
  else if (st.top5Incentive > 0.8 && st.earningMiners > 5) push('incentive_concentration', 'warn', `top-5 miners take ${(st.top5Incentive * 100).toFixed(1)}% of incentive`);
  if (st.validators > 0 && st.activeValidators / st.validators < 0.5) push('validator_inactivity', 'warn', `only ${st.activeValidators}/${st.validators} validators with vtrust > 0`);
  if (st.miners > 0 && st.earningMiners / st.miners < 0.05) push('miner_starvation', 'warn', `only ${st.earningMiners}/${st.miners} miners earning incentive`);
  if (st.neurons > 0 && st.staleNeurons / st.neurons > 0.5) push('stale_metagraph', 'info', `${st.staleNeurons}/${st.neurons} neurons not updated in >100k blocks`);
  return { stats: st, anomalies: out };
}

// Hash-chained audit log (FNV-1a 64-bit via BigInt; tamper-evident, not crypto).
export function fnv(str) {
  let h = 0xcbf29ce484222325n;
  for (let i = 0; i < str.length; i++) { h ^= BigInt(str.charCodeAt(i)); h = (h * 0x100000001b3n) & 0xffffffffffffffffn; }
  return h.toString(16).padStart(16, '0');
}
export function auditAppend(log, entry) {
  const prev = log.length ? log[log.length - 1].hash : 'genesis';
  const body = { ...entry, prev, seq: log.length };
  return [...log, { ...body, hash: fnv(JSON.stringify(body)) }];
}
export function auditVerify(log) {
  for (let i = 0; i < log.length; i++) {
    const { hash, ...body } = log[i];
    if (fnv(JSON.stringify(body)) !== hash) return { ok: false, at: i };
    if (body.prev !== (i ? log[i - 1].hash : 'genesis')) return { ok: false, at: i };
  }
  return { ok: true, entries: log.length };
}
export const SEVERITY_ORDER = { critical: 0, warn: 1, info: 2 };
export const sortAlerts = (a) => [...a].sort((x, y) => SEVERITY_ORDER[x.severity] - SEVERITY_ORDER[y.severity] || x.netuid - y.netuid);

// ---- Phase 2: metagraph drill-down, trust explanation ----

export function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.floor(p * sorted.length)));
  return sorted[i];
}

export function concentration(values) {
  const v = [...values].map((x) => num(x)).filter((x) => x > 0).sort((a, b) => b - a);
  const total = v.reduce((a, b) => a + b, 0);
  if (!total) return { total: 0, holders: 0, top1: 0, top5: 0, top10: 0, hhi: 0, nakamoto: 0 };
  const share = (n) => v.slice(0, n).reduce((a, b) => a + b, 0) / total;
  let cum = 0, nakamoto = 0;
  for (const x of v) { cum += x / total; nakamoto++; if (cum > 0.5) break; }
  return {
    total, holders: v.length, top1: share(1), top5: share(5), top10: share(10),
    hhi: v.reduce((a, x) => a + (x / total) ** 2, 0), nakamoto,
  };
}

export function vtrustDistribution(neurons = []) {
  const vals = neurons.filter((n) => n.is_validator);
  const active = vals.filter((n) => num(n.vtrust) > 0);
  const sorted = active.map((n) => num(n.vtrust)).sort((a, b) => a - b);
  const buckets = [0, 0, 0, 0, 0]; // 0-.2 .2-.4 .4-.6 .6-.8 .8-1
  for (const v of sorted) buckets[Math.min(4, Math.floor(v * 5))]++;
  return {
    validators: vals.length, active: active.length, inactive: vals.length - active.length,
    mean: sorted.length ? sorted.reduce((a, b) => a + b, 0) / sorted.length : 0,
    median: percentile(sorted, 0.5), p10: percentile(sorted, 0.1), p90: percentile(sorted, 0.9),
    min: sorted[0] ?? 0, max: sorted.at(-1) ?? 0, buckets,
    lowTrust: active.filter((n) => num(n.vtrust) < 0.5).length,
  };
}

// Clone-cluster signal: many miners with (near-)identical positive incentive
// is the observable surface of weight-copying / Sybil reward splitting.
export function cloneClusters(neurons = []) {
  const groups = new Map();
  for (const n of neurons) {
    if (n.is_validator) continue;
    const inc = num(n.incentive);
    if (inc <= 0) continue;
    const key = inc.toFixed(6);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(n.uid);
  }
  return [...groups.entries()]
    .filter(([, uids]) => uids.length >= 4)
    .map(([incentive, uids]) => ({ incentive: +incentive, count: uids.length, uids }))
    .sort((a, b) => b.count - a.count);
}

export function metagraphDetail(neurons = []) {
  const vals = neurons.filter((n) => n.is_validator);
  const miners = neurons.filter((n) => !n.is_validator);
  const top = (arr, key, n = 8) => [...arr].sort((a, b) => num(b[key]) - num(a[key])).slice(0, n)
    .map((x) => ({ uid: x.uid, stake: num(x.stake), vtrust: num(x.vtrust), consensus: num(x.consensus),
      incentive: num(x.incentive), dividends: num(x.dividends), emission: num(x.emission),
      hotkey: x.hotkey ? `${x.hotkey.slice(0, 6)}…${x.hotkey.slice(-4)}` : null }));
  return {
    stats: metagraphStats(neurons),
    stake: concentration(neurons.map((n) => n.stake)),
    validatorStake: concentration(vals.map((n) => n.stake)),
    incentive: concentration(miners.map((n) => n.incentive)),
    emission: concentration(neurons.map((n) => n.emission)),
    vtrust: vtrustDistribution(neurons),
    clones: cloneClusters(neurons),
    topValidators: top(vals, 'stake'),
    topMiners: top(miners, 'incentive'),
  };
}

// Extra metagraph anomaly codes (phase 2), merged into drill-down + harness.
export function metagraphAnomalies2(netuid, name, neurons = []) {
  const d = metagraphDetail(neurons);
  const out = [];
  const push = (code, severity, detail) => out.push({ netuid, name, code, severity, detail });
  if (d.clones.length && d.clones[0].count >= 8)
    push('weight_copying_suspected', 'critical', `${d.clones[0].count} miners share identical incentive ${d.clones[0].incentive} — weight-copying / Sybil split signal`);
  else if (d.clones.length)
    push('weight_copying_suspected', 'warn', `${d.clones[0].count} miners share identical incentive ${d.clones[0].incentive}`);
  if (d.validatorStake.top1 > 0.5)
    push('validator_stake_concentration', 'critical', `top validator holds ${(d.validatorStake.top1 * 100).toFixed(1)}% of validator stake, nakamoto ${d.validatorStake.nakamoto}`);
  else if (d.validatorStake.top5 > 0.85 && d.validatorStake.holders > 5)
    push('validator_stake_concentration', 'warn', `top-5 validators hold ${(d.validatorStake.top5 * 100).toFixed(1)}% of validator stake`);
  if (d.vtrust.active >= 4 && d.vtrust.median < 0.5)
    push('vtrust_median_low', 'warn', `median validator vtrust ${d.vtrust.median.toFixed(2)}, ${d.vtrust.lowTrust}/${d.vtrust.active} below 0.5`);
  if (d.emission.top1 > 0.6)
    push('emission_concentration', 'warn', `top neuron takes ${(d.emission.top1 * 100).toFixed(1)}% of emission`);
  return out;
}

export function allMetagraphAnomalies(netuid, name, neurons = []) {
  const base = metagraphAnomalies(netuid, name, neurons);
  return { stats: base.stats, detail: metagraphDetail(neurons),
    anomalies: sortAlerts([...base.anomalies, ...metagraphAnomalies2(netuid, name, neurons)]) };
}

// Trust score with per-component explanation. Subnet-level always;
// metagraph components added when neurons are supplied.
export function trustExplanation(s, neurons = null) {
  const h = healthScore(s);
  const labels = {
    emission: ['Emission share', 'Share of network emission this subnet earns; near-zero means the market is abandoning it'],
    miners: ['Active miners', 'Miners actually earning; few miners = fragile, gameable supply'],
    spread: ['Holder spread (HHI)', 'How concentrated alpha holdings are; concentrated = easier price/weight manipulation'],
    nakamoto: ['Nakamoto coefficient', 'Entities needed to control >50%; low = collusion is cheap'],
    stability: ['Price stability 24h', 'Large alpha moves signal speculation or distress, not utility'],
    risk: ['Deregistration risk', 'Prune rank vs immunity; high risk subnets can vanish'],
  };
  const weights = { emission: 25, miners: 20, spread: 15, nakamoto: 15, stability: 10, risk: 15 };
  const components = Object.entries(h.parts).map(([key, value]) => ({
    key, label: labels[key][0], why: labels[key][1], weight: weights[key],
    value: Math.round(value), contribution: +(value * weights[key] / 100).toFixed(1),
    verdict: value >= 70 ? 'strong' : value >= 45 ? 'mixed' : 'weak',
  }));
  let score = h.score, meta = null;
  if (neurons?.length) {
    const d = metagraphDetail(neurons);
    const vt = clamp(d.vtrust.mean * 100);
    const conc = clamp(100 - d.incentive.top5 * 100);
    const vstake = clamp(100 - d.validatorStake.top5 * 100);
    meta = [
      { key: 'vtrust', label: 'Validator trust (mean vtrust)', why: 'Validators agreeing with consensus; collapse = broken scoring or copying', weight: 15, value: Math.round(vt), contribution: +(vt * 0.15).toFixed(1), verdict: vt >= 70 ? 'strong' : vt >= 45 ? 'mixed' : 'weak' },
      { key: 'incentive_spread', label: 'Incentive spread', why: 'Top-5 miner share of incentive; concentrated = winner-take-all or collusion', weight: 10, value: Math.round(conc), contribution: +(conc * 0.10).toFixed(1), verdict: conc >= 70 ? 'strong' : conc >= 45 ? 'mixed' : 'weak' },
      { key: 'validator_stake_spread', label: 'Validator stake spread', why: 'Top-5 validator stake share; concentrated stake controls weights', weight: 10, value: Math.round(vstake), contribution: +(vstake * 0.10).toFixed(1), verdict: vstake >= 70 ? 'strong' : vstake >= 45 ? 'mixed' : 'weak' },
    ];
    score = Math.round(h.score * 0.65 + vt * 0.15 + conc * 0.10 + vstake * 0.10);
    components.push(...meta);
  }
  const weakest = [...components].sort((a, b) => a.value - b.value).slice(0, 3);
  return {
    netuid: s?.id, name: s?.name, score, grade: score >= 75 ? 'A' : score >= 60 ? 'B' : score >= 45 ? 'C' : score >= 30 ? 'D' : 'F',
    healthScore: h.score, withMetagraph: !!meta, components, weakest,
    summary: `Trust ${score}/100. Weakest: ${weakest.map((c) => `${c.label} ${c.value}`).join(', ')}.`,
  };
}
