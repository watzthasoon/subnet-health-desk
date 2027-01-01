// Exportable trust report: JSON bundle + printable HTML summary.
import { healthScore, subnetAnomalies, trustExplanation, allMetagraphAnomalies, auditVerify } from './core.js';
import { runHarness } from './harness.js';

export function buildReport({ subnets = [], alerts = [], audit = [], source = 'fixture', drill = null, generatedAt = new Date().toISOString() } = {}) {
  const ranked = subnets.map((s) => ({
    netuid: s.id, name: s.name, health: healthScore(s), trust: trustExplanation(s),
    flags: subnetAnomalies(s),
  })).sort((a, b) => b.trust.score - a.trust.score);
  const harness = runHarness();
  return {
    product: 'Subnet Health & Anomaly Desk', track: 'Bittensor Global Hackathon Track 2 — Data, Security & Trust',
    generatedAt, source, dataSource: 'https://api.taoswap.org (read-only, no key)',
    disclosure: 'LLM-assisted development disclosed. Flags are signals with evidence values, not accusations. Read-only monitoring: never signs, stakes, or trades.',
    summary: {
      subnets: subnets.length, alerts: alerts.length,
      critical: alerts.filter((a) => a.severity === 'critical').length,
      healthiest: ranked[0] ? { netuid: ranked[0].netuid, name: ranked[0].name, trust: ranked[0].trust.score } : null,
      weakest: ranked.at(-1) ? { netuid: ranked.at(-1).netuid, name: ranked.at(-1).name, trust: ranked.at(-1).trust.score } : null,
    },
    harness: { total: harness.total, passed: harness.passed, byFamily: harness.byFamily,
      note: 'Synthetic attack scenarios proving detector coverage; not live prevalence.' },
    audit: { entries: audit.length, verify: auditVerify(audit), log: audit },
    alerts, ranked, drill,
  };
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function reportHtml(report) {
  const rows = report.ranked.slice(0, 30).map((r) =>
    `<tr><td>SN${r.netuid} ${esc(r.name)}</td><td>${r.trust.score} (${r.trust.grade})</td><td>${r.health.score}</td><td>${r.flags.length}</td><td>${esc(r.trust.weakest.map((c) => `${c.label} ${c.value}`).join(', '))}</td></tr>`).join('');
  const alerts = report.alerts.slice(0, 40).map((a) =>
    `<li><b>${esc(a.severity)}</b> SN${a.netuid} ${esc(a.name)} — ${esc(a.code.replaceAll('_', ' '))}: ${esc(a.detail)}</li>`).join('');
  const drill = report.drill ? `<h2>Drill-down SN${report.drill.netuid} ${esc(report.drill.name)}</h2>
    <p>${esc(report.drill.trust?.summary ?? '')}</p>
    <p>Validators ${report.drill.detail.stats.activeValidators}/${report.drill.detail.stats.validators} active ·
    mean vtrust ${report.drill.detail.vtrust.mean.toFixed(2)} · median ${report.drill.detail.vtrust.median.toFixed(2)} ·
    top-1 incentive ${(report.drill.detail.incentive.top1 * 100).toFixed(1)}% ·
    validator stake nakamoto ${report.drill.detail.validatorStake.nakamoto}</p>` : '';
  return `<!doctype html><html><head><meta charset="utf-8"><title>Subnet Health &amp; Anomaly Desk — Trust Report</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:900px;margin:32px auto;padding:0 20px;color:#14202e}
table{width:100%;border-collapse:collapse;font-size:13px}th,td{border-bottom:1px solid #dde3ea;padding:6px;text-align:left}
@media print{button{display:none}}</style></head><body>
<h1>Subnet Health &amp; Anomaly Desk — Trust Report</h1>
<p>${esc(report.track)}<br>Generated ${esc(report.generatedAt)} · source: ${esc(report.source)} · ${esc(report.dataSource)}</p>
<p><b>${report.summary.subnets}</b> subnets · <b>${report.summary.alerts}</b> flags (${report.summary.critical} critical) ·
anomaly harness <b>${report.harness.passed}/${report.harness.total}</b> synthetic scenarios passed ·
audit chain ${report.audit.verify.ok ? 'verified' : 'BROKEN'} (${report.audit.entries} entries)</p>
${drill}
<h2>Trust ranking (top 30)</h2><table><thead><tr><th>Subnet</th><th>Trust</th><th>Health</th><th>Flags</th><th>Weakest components</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Alerts</h2><ul>${alerts || '<li>No flags.</li>'}</ul>
<p><i>${esc(report.disclosure)}</i></p>
<button onclick="print()">Print / save PDF</button></body></html>`;
}
