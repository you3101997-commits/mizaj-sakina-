// Acceptance tests for the counting rules.  Run:  node scripts/verify-logic.mjs
import assert from "node:assert/strict";
import {
  CYCLE_GOAL,
  applyResetSession,
  applySwitch,
  applyTap,
  applyTarget,
  applyUndo,
  completedRounds,
  defaultState,
  sanitize,
} from "../src/lib/tasbeeh.ts";

let n = 0;
const ok = (name, fn) => {
  fn();
  n++;
  console.log("  ✓", name);
};
const tapN = (s, k) => {
  const events = { rounds: 0, cycles: 0 };
  for (let i = 0; i < k; i++) {
    const r = applyTap(s);
    s = r.state;
    if (r.roundDone) events.rounds++;
    if (r.cycleDone) events.cycles++;
  }
  return { s, events };
};

console.log("Smart Tasbeeh — counting rules");

ok("main counter, round counter and grand total all +1 per press", () => {
  const { s } = tapN(defaultState(), 7);
  assert.equal(s.dhikrTotal, 7);
  assert.equal(s.roundCount, 7);
  assert.equal(s.grandTotal, 7);
});

ok("round resets to 0 at target; main counter keeps counting; event fires", () => {
  const { s, events } = tapN(defaultState(), 25);
  assert.equal(s.roundCount, 5);
  assert.equal(s.dhikrTotal, 25);
  assert.equal(events.rounds, 2);
});

ok("completedRounds = floor(dhikrTotal / roundTarget)", () => {
  const { s } = tapN(defaultState(), 96);
  assert.equal(completedRounds(s.dhikrTotal, s.roundTarget), 9);
  assert.equal(completedRounds(96, 33), 2);
  assert.equal(completedRounds(99, 99), 1);
});

ok("changing target never touches dhikrTotal or grandTotal", () => {
  const { s } = tapN(defaultState(), 42);
  for (const t of [33, 99, 100, 7, 10]) {
    const x = applyTarget(s, t);
    assert.equal(x.dhikrTotal, 42);
    assert.equal(x.grandTotal, 42);
    assert.ok(x.roundCount < x.roundTarget);
  }
  assert.equal(applyTarget(s, 0).roundTarget, 1);
  assert.equal(applyTarget(s, 10 ** 9).roundTarget, 100000);
});

ok("switching dhikr resets session + round, keeps grand total, stores history", () => {
  const { s } = tapN(defaultState(), 15);
  const x = applySwitch(s, "hamd");
  assert.equal(x.activeDhikr, "hamd");
  assert.equal(x.dhikrTotal, 0);
  assert.equal(x.roundCount, 0);
  assert.equal(x.grandTotal, 15);
  assert.equal(x.stats.subhan.lifetime, 15);
  assert.equal(x.stats.subhan.lastSession, 15);
  assert.equal(x.stats.subhan.bestSession, 15);
  assert.equal(applySwitch(x, "hamd"), x); // same dhikr = no-op
});

ok("manual session reset keeps grand total and target", () => {
  let { s } = tapN(defaultState(), 12);
  s = applyTarget(s, 33);
  const x = applyResetSession(s);
  assert.equal(x.dhikrTotal, 0);
  assert.equal(x.roundCount, 0);
  assert.equal(x.grandTotal, 12);
  assert.equal(x.roundTarget, 33);
});

ok("grand total is independent of the selected dhikr", () => {
  let { s } = tapN(defaultState(), 5);
  s = applySwitch(s, "akbar");
  s = tapN(s, 5).s;
  assert.equal(s.grandTotal, 10);
});

ok("grand total starts a new cycle only at exactly 100,000", () => {
  let s = { ...defaultState(), grandTotal: CYCLE_GOAL - 2 };
  let r = applyTap(s);
  assert.equal(r.state.grandTotal, CYCLE_GOAL - 1);
  assert.equal(r.cycleDone, false);
  r = applyTap(r.state);
  assert.equal(r.cycleDone, true);
  assert.equal(r.state.grandTotal, 0);
  assert.equal(r.state.cycles.length, 1);
  assert.equal(r.state.cycles[0].cycle, 1);
  assert.ok(r.state.cycles[0].completedAt > 0);
  // switching / resetting does not touch the history
  const x = applyResetSession(applySwitch(r.state, "tahlil"));
  assert.equal(x.cycles.length, 1);
});

ok("undo removes exactly one press", () => {
  const { s } = tapN(defaultState(), 3);
  const u = applyUndo(s);
  assert.equal(u.dhikrTotal, 2);
  assert.equal(u.roundCount, 2);
  assert.equal(u.grandTotal, 2);
  assert.equal(applyUndo(defaultState()).dhikrTotal, 0);
});

ok("persisted data is validated (corrupt / hostile input is repaired)", () => {
  const s = sanitize({ grandTotal: -5, roundTarget: "x", activeDhikr: "nope", settings: { theme: "zzz", reminders: { morningTime: "99:99" } } });
  assert.equal(s.grandTotal, 0);
  assert.equal(s.roundTarget, 10);
  assert.equal(s.activeDhikr, "subhan");
  assert.equal(s.settings.theme, "purple");
  assert.equal(s.settings.reminders.morningTime, "06:00");
  const t = sanitize(JSON.parse(JSON.stringify(tapN(defaultState(), 30).s)));
  assert.equal(t.dhikrTotal, 30);
  assert.equal(t.grandTotal, 30);
});

console.log(`\n${n} checks passed`);
