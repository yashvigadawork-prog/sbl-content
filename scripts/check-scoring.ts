// Self-check for the pure scoring maths. Run: node --experimental-strip-types scripts/check-scoring.ts
import assert from 'node:assert/strict';

type Scoring = typeof import('../lib/scoring');
type Verbatim = typeof import('../lib/verbatim');
// Non-literal specifiers so tsc doesn't need allowImportingTsExtensions; types come from the lines above.
const s: Scoring = await import(new URL('../lib/scoring.ts', import.meta.url).href);
const v: Verbatim = await import(new URL('../lib/verbatim.ts', import.meta.url).href);

// minMaxScale
assert.deepEqual(s.minMaxScale({ a: 0, b: 5, c: 10 }), { a: 20, b: 55, c: 90 });
assert.deepEqual(s.minMaxScale({ a: 0, b: 10 }, 20, 90, true), { a: 90, b: 20 });
assert.deepEqual(s.minMaxScale({ a: 3, b: 3 }), { a: 55, b: 55 });

// monthlyCost (SAMPLE_DATA_SPEC §3 email row: 0 + 49 + 12 × 25)
assert.equal(s.monthlyCost({ ads_usd: 0, tools_usd: 49, team_hours: 12, hourly_rate_usd: 25 }), 349);

const ch = ['email', 'linkedin', 'paid_ads', 'substack'] as const;
const monthly = { email: 349, linkedin: 400, paid_ads: 1700 };
// historic ROI: email (3000−1047)/1047 best, paid_ads (0−5100)/5100 worst, substack no data
const roi = s.historicRoiScores(ch, { email: 3000, linkedin: 1200, paid_ads: 0 }, monthly);
assert.equal(roi.email.score, 90);
assert.equal(roi.paid_ads.score, 20);
assert.ok(roi.linkedin.score > 20 && roi.linkedin.score < 90);
assert.deepEqual(roi.substack, { score: 50, noData: true });
// history without a cost row → no data
assert.deepEqual(s.historicRoiScores(['x'], { x: 100 }, {}).x, { score: 50, noData: true });

// cost: cheapest highest
const cost = s.costScores(ch, monthly);
assert.equal(cost.email.score, 90);
assert.equal(cost.paid_ads.score, 20);
assert.deepEqual(cost.substack, { score: 50, noData: true });

// significant words + trend share
assert.deepEqual(s.significantWords(['Safest LinkedIn outreach, about the tool']), ['safest', 'linkedin', 'outreach']);
assert.equal(s.trendShare(['LinkedIn bans rise', 'Cold email tips', 'Outreach at scale', 'Rust 2.0'], ['linkedin', 'outreach']), 50);
assert.equal(s.trendShare([], ['linkedin']), 0);

// total: weights sum to 1
assert.equal(s.totalScore({ icp_fit: 80, historic_roi: 80, industry_gap: 80, trend: 80, competitor: 80, cost: 80 }), 80);
assert.equal(s.totalScore({ icp_fit: 100, historic_roi: 0, industry_gap: 0, trend: 0, competitor: 0, cost: 0 }), 25);

// tiers: 3/3/2, ties by icp_fit, email never experimental
const rows = [
  { channel: 'email', total: 10, icp_fit: 50 },
  { channel: 'a', total: 90, icp_fit: 10 },
  { channel: 'b', total: 90, icp_fit: 20 },
  { channel: 'c', total: 80, icp_fit: 0 },
  { channel: 'd', total: 70, icp_fit: 0 },
  { channel: 'e', total: 60, icp_fit: 0 },
  { channel: 'f', total: 50, icp_fit: 0 },
  { channel: 'g', total: 40, icp_fit: 0 },
];
const tiers = s.assignTiers(rows);
assert.deepEqual(tiers.map((r) => r.channel), ['b', 'a', 'c', 'd', 'e', 'f', 'g', 'email']);
assert.deepEqual(tiers.map((r) => r.tier), ['primary', 'primary', 'primary', 'secondary', 'secondary', 'secondary', 'experimental', 'secondary']);

// verbatim facts
const src = 'SBL.so has  “40% fewer” bans.\nIt runs in the cloud.';
const facts = [
  { fact: 'a', source_sentence: 'SBL.so has "40% fewer" bans.' },
  { fact: 'b', source_sentence: 'It runs   in the cloud.' },
  { fact: 'c', source_sentence: 'SBL.so has 50% fewer bans.' },
  { fact: 'd', source_sentence: '  ' },
];
assert.deepEqual(v.keepVerbatimFacts(facts, src).map((f) => f.fact), ['a', 'b']);

console.log('check-scoring: all assertions passed');
