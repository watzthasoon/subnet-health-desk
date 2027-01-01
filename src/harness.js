// Anomaly harness: 60 synthetic attack scenarios across 5 families.
// Each scenario builds a subnet and/or metagraph, runs the real detectors,
// and asserts the expected anomaly code fires (or, for controls, none do).
// Synthetic data is labelled as such everywhere it surfaces; live data
// remains Taoswap. This proves detector coverage, not live prevalence.
import { subnetAnomalies, allMetagraphAnomalies } from './core.js';

const baseSubnet = (over = {}) => ({
  id: 7, name: 'HarnessSN', emission_percent: 2, active_miners: 60,
  hhi_normalized: 0.03, nakamoto_coefficient: 18, price_evolution_h_24: 1,
  dereg: { risk_level: 'low', prune_rank: 100 }, top10_share: 0.35,
  emission_evolution_d_1: 1, emission_miner_burn: 0, volume_24h: 5000, ...over,
});
const val = (over = {}) => ({ is_validator: true, type: 'validator', stake: 1000, vtrust: 0.9, consensus: 0.9, incentive: 0, dividends: 0.01, emission: 0.01, last_update: 10, ...over });
const miner = (over = {}) => ({ is_validator: false, type: 'miner', stake: 10, vtrust: 0, consensus: 0, incentive: 0.01, dividends: 0, emission: 0.01, last_update: 10, ...over });
const healthyMeta = () => [
  ...Array.from({ length: 12 }, (_, i) => val({ uid: i, stake: 1000 - i * 40, vtrust: 0.85 + (i % 3) * 0.04 })),
  ...Array.from({ length: 60 }, (_, i) => miner({ uid: 20 + i, incentive: 0.004 + i * 0.00037 })),
];

export function buildScenarios() {
  const S = [];
  const add = (family, name, expect, subnet, neurons) => S.push({ family, name, expect, subnet, neurons });

  // Weight copying: clone clusters of identical incentive
  for (const n of [4, 6, 8, 12, 20, 30]) {
    const neurons = [...healthyMeta(), ...Array.from({ length: n }, (_, i) => miner({ uid: 200 + i, incentive: 0.042 }))];
    add('weight_copying', `${n} clone miners identical incentive`, 'weight_copying_suspected', baseSubnet(), neurons);
  }
  // Vtrust collapse: mean / median / inactivity variants
  for (const vt of [0.1, 0.25, 0.4, 0.49]) {
    const neurons = [...Array.from({ length: 10 }, (_, i) => val({ uid: i, vtrust: vt })),
      ...Array.from({ length: 40 }, (_, i) => miner({ uid: 20 + i, incentive: 0.005 + (i % 13) * 0.0013 }))];
    add('vtrust_collapse', `mean vtrust ${vt}`, 'vtrust_collapse', baseSubnet(), neurons);
  }
  for (const inactive of [7, 9, 11]) {
    const neurons = [...Array.from({ length: 12 }, (_, i) => val({ uid: i, vtrust: i < inactive ? 0 : 0.9 })),
      ...Array.from({ length: 40 }, (_, i) => miner({ uid: 20 + i, incentive: 0.006 + (i % 11) * 0.0017 }))];
    add('vtrust_collapse', `${inactive}/12 validators inactive`, 'validator_inactivity', baseSubnet(), neurons);
  }
  // Emission spike / shift (subnet-level)
  for (const e of [55, 80, 120, 200, -60, -90]) {
    add('emission_spike', `emission 1d ${e}%`, 'emission_shift_1d', baseSubnet({ emission_evolution_d_1: e }), null);
  }
  for (const p of [25, 45, 80, -30, -70]) {
    add('emission_spike', `price 24h ${p}%`, 'price_shock_24h', baseSubnet({ price_evolution_h_24: p }), null);
  }
  // Miner exit / starvation
  for (const m of [0, 1, 2]) {
    add('miner_exit', `${m} active miners, material emission`, 'few_active_miners', baseSubnet({ active_miners: m, emission_percent: 1.5 }), null);
  }
  for (const earning of [1, 2, 3]) {
    const neurons = [...Array.from({ length: 8 }, (_, i) => val({ uid: i })),
      ...Array.from({ length: 100 }, (_, i) => miner({ uid: 20 + i, incentive: i < earning ? 0.3 / earning + i * 0.001 : 0 }))];
    add('miner_exit', `only ${earning}/100 miners earning`, 'miner_starvation', baseSubnet(), neurons);
  }
  for (const burn of [85, 95, 100]) {
    add('miner_exit', `miner burn ${burn}%`, 'miner_burn_high', baseSubnet({ emission_miner_burn: burn }), null);
  }
  // Concentration: holders, HHI, nakamoto, validator stake, incentive
  for (const t of [0.8, 0.9, 0.99]) add('concentration', `top10 share ${t}`, 'stake_concentration', baseSubnet({ top10_share: t }), null);
  for (const h of [0.16, 0.3, 0.6]) add('concentration', `HHI ${h}`, 'hhi_high', baseSubnet({ hhi_normalized: h }), null);
  for (const n of [1, 2, 3]) add('concentration', `nakamoto ${n}`, 'nakamoto_low', baseSubnet({ nakamoto_coefficient: n }), null);
  for (const top of [0.55, 0.75, 0.95]) {
    const neurons = [val({ uid: 0, stake: top * 10000 }),
      ...Array.from({ length: 9 }, (_, i) => val({ uid: i + 1, stake: (1 - top) * 10000 / 9 })),
      ...Array.from({ length: 40 }, (_, i) => miner({ uid: 20 + i, incentive: 0.005 + (i % 13) * 0.0013 }))];
    add('concentration', `top validator stake ${(top * 100).toFixed(0)}%`, 'validator_stake_concentration', baseSubnet(), neurons);
  }
  for (const top of [0.55, 0.8, 0.99]) {
    const neurons = [...Array.from({ length: 8 }, (_, i) => val({ uid: i })),
      miner({ uid: 20, incentive: top }),
      ...Array.from({ length: 30 }, (_, i) => miner({ uid: 21 + i, incentive: (1 - top) / 30 + i * 0.00001 }))];
    add('concentration', `top miner incentive ${(top * 100).toFixed(0)}%`, 'incentive_concentration', baseSubnet(), neurons);
  }
  // Combined attacks
  add('combined', 'copying + vtrust collapse', 'weight_copying_suspected', baseSubnet(),
    [...Array.from({ length: 10 }, (_, i) => val({ uid: i, vtrust: 0.2 })),
     ...Array.from({ length: 16 }, (_, i) => miner({ uid: 20 + i, incentive: 0.03 }))]);
  add('combined', 'concentration + emission spike', 'emission_shift_1d',
    baseSubnet({ top10_share: 0.95, hhi_normalized: 0.5, emission_evolution_d_1: 150 }), null);
  add('combined', 'miner exit + dereg risk', 'dereg_risk',
    baseSubnet({ active_miners: 1, dereg: { risk_level: 'critical', prune_rank: 1 } }), null);
  // Healthy controls: expect NO flag of the named family (expect=null => no critical/warn at all)
  for (let i = 0; i < 8; i++) {
    add('control_healthy', `healthy variant ${i + 1}`, null,
      baseSubnet({ emission_percent: 1 + i * 0.4, active_miners: 40 + i * 8, nakamoto_coefficient: 12 + i }),
      healthyMeta());
  }
  return S;
}

export function runHarness() {
  const scenarios = buildScenarios();
  const results = scenarios.map((sc) => {
    const codes = [
      ...subnetAnomalies(sc.subnet).map((a) => a.code),
      ...(sc.neurons ? allMetagraphAnomalies(sc.subnet.id, sc.subnet.name, sc.neurons).anomalies.map((a) => a.code) : []),
    ];
    const pass = sc.expect ? codes.includes(sc.expect) : codes.length === 0;
    return { family: sc.family, name: sc.name, expect: sc.expect, codes, pass };
  });
  const byFamily = {};
  for (const r of results) {
    byFamily[r.family] ??= { total: 0, passed: 0 };
    byFamily[r.family].total++; if (r.pass) byFamily[r.family].passed++;
  }
  return { total: results.length, passed: results.filter((r) => r.pass).length, byFamily, results };
}
