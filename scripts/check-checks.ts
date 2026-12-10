// Self-check for lib/checks.ts. Run: node --experimental-strip-types scripts/check-checks.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { findUnverifiedNumbers, formatChecks, isFaqSchema, extractNumbers } from "../lib/checks.ts";

const company = readFileSync(new URL("../company.md", import.meta.url), "utf8");
const source = "We reached 1,200 prospects and 38% replied. Use 25 connection requests a day.";

assert.deepEqual(extractNumbers("5,000+ teams, $99/month, 4.7 rating"), ["5000", "$99", "4.7"]);
// numbers from the source pass
assert.deepEqual(findUnverifiedNumbers("We got a 38% reply rate from 1200 prospects", source, company), []);
// a [Checked] company fact passes ($99/month, 7-day trial)
assert.deepEqual(findUnverifiedNumbers("Plans start at $99 a month", source, company), []);
// a [Claimed]-only figure is flagged (0 bans is claimed; 50M+ messages is claimed)
assert.ok(findUnverifiedNumbers("We've sent 50M messages", source, company).includes("50m"));
// an invented number is flagged
assert.deepEqual(findUnverifiedNumbers("Teams see 3x more replies and 47% more meetings", source, company), ["3x", "47%"]);
// small counts and years are benign
assert.deepEqual(findUnverifiedNumbers("3 steps for 2026", source, company), []);

const x = formatChecks({ channel: "x_thread", body: ["a", "b", "c", "x".repeat(281)].join("\n---\n"), hashtags: ["#a", "#b", "#c"], alt_text: "alt", best_time: "Tue 9am" });
assert.equal(x.find((r) => r.id === "tweet_len")!.ok, false);
assert.equal(x.find((r) => r.id === "tweets")!.ok, true);

const e = formatChecks({ channel: "email_newsletter", subject_lines: [{ text: "a" }, { text: "b" }, { text: "c" }], preview_text: "x".repeat(50), body: "Hi. Unsubscribe anytime." });
assert.ok(e.every((r) => r.ok), JSON.stringify(e));

assert.equal(isFaqSchema({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: "Q?", acceptedAnswer: { "@type": "Answer", text: "A." } }] }), true);
assert.equal(isFaqSchema("{bad"), false);
console.log("checks: all assertions passed");
