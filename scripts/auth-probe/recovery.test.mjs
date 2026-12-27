import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { createRecoveryProbe, notSubmitted } from "./recovery.mjs";

const staff = "staff@example.test";
const other = "other@example.test";
const source = "source-1";
const accepted = { status: 202, body: "Solicitud recibida." };

function fixture(options = {}) {
  let time = 0;
  const events = [];
  const calls = [];
  const probe = createRecoveryProbe({
    now: () => time,
    wait: async (ms) => { time += ms; },
    issue: async (email) => ({ message: { email }, expiresAt: time + 60_000 }),
    send: async (message) => { calls.push(message); },
    record: (event) => events.push(event),
    ...options,
  });
  return { ...probe, events, calls, advance: (ms) => { time += ms; } };
}

test("acknowledges both addresses before lookup and while delivery is stalled", async () => {
  const started = Promise.withResolvers();
  const blocked = Promise.withResolvers();
  const lookedUp = Promise.withResolvers();
  let lookups = 0;
  const p = fixture({
    issue: async (email) => {
      if (++lookups === 2) lookedUp.resolve();
      return email === staff ? { message: { email }, expiresAt: 60_000 } : null;
    },
    send: async () => { started.resolve(); await blocked.promise; },
  });
  assert.deepEqual(p.submit(staff, source), accepted);
  assert.deepEqual(p.submit(other, source), accepted);
  assert.equal(lookups, 0);
  await Promise.all([started.promise, lookedUp.promise]);
  p.advance(61_000);
  assert.deepEqual(p.submit(staff, "source-2"), accepted);
  blocked.resolve();
  await p.drain();
  assert.equal(lookups, 2);
  assert.deepEqual(p.events.map(e => e.result).sort(), ["duplicate", "sent", "skipped"]);
});

test("compares receipt latency with slow and unavailable delivery", async () => {
  for (const mode of ["slow", "offline"]) {
    const samples = { known: [], unknown: [] };
    const jobs = [];
    let attempts = 0;
    for (let i = 0; i < 21; i++) {
      const probe = createRecoveryProbe({
        issue: async email => email === staff ? { message: {}, expiresAt: Date.now() + 60_000 } : null,
        send: async () => {
          attempts++;
          if (mode === "offline") throw new Error("Synthetic outage");
          await sleep(100);
        },
        record: () => {},
      });
      for (const email of i % 2 ? [staff, other] : [other, staff]) {
        const start = performance.now();
        const reply = probe.submit(email, source);
        const elapsed = performance.now() - start;
        samples[email === staff ? "known" : "unknown"].push(elapsed);
        assert.deepEqual(reply, accepted);
      }
      jobs.push(probe.drain());
    }
    assert.equal(attempts, 0);
    await Promise.all(jobs);
    assert.equal(attempts, 21);
    const median = values => values.sort((a, b) => a - b)[10];
    const known = median(samples.known);
    const unknown = median(samples.unknown);
    console.log("M01-013", mode, "median receipt ms (known, unknown)", known, unknown);
    // Coarse regression guard. This is not a statistical guarantee.
    assert.ok(Math.max(known, unknown) < 25 && Math.abs(known - unknown) < 5);
  }
});

test("coalesces concurrent and recent requests across case and source", async () => {
  const p = fixture();
  for (const address of [staff, " STAFF@EXAMPLE.TEST "]) {
    assert.deepEqual(p.submit(address, source), accepted);
  }
  await p.drain();
  p.advance(59_999);
  p.submit(staff, "source-2");
  await p.drain();
  assert.equal(p.calls.length, 1);
  assert.equal(p.events.filter(e => e.result === "duplicate").length, 2);
});

test("limits the normalized account across sources and restores its budget", async () => {
  const p = fixture();
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(p.submit(i % 2 ? staff.toUpperCase() : staff, "source-" + i), accepted);
    await p.drain();
    p.advance(60_000);
  }
  assert.equal(p.calls.length, 3);
  assert.equal(p.events.at(-1).result, "limited");
  p.advance(11 * 60_000);
  p.submit(staff, source);
  await p.drain();
  assert.equal(p.calls.length, 4);
});

test("limits one source across addresses before issuing a token", async () => {
  const p = fixture();
  for (let i = 0; i <= 10; i++) {
    assert.deepEqual(p.submit("staff+" + i + "@example.test", source), accepted);
  }
  await p.drain();
  assert.equal(p.calls.length, 10);
  assert.equal(p.events.filter(e => e.result === "limited").length, 1);
  p.submit(other, "source-2");
  await p.drain();
  assert.equal(p.calls.length, 11);
  p.advance(900_000);
  p.submit(staff, source);
  await p.drain();
  assert.equal(p.calls.length, 12);
});

test("retries once after confirmed non-submission using the same message", async () => {
  for (const success of [true, false]) {
    const attempts = [];
    const p = fixture({ send: async (message) => {
      attempts.push(message);
      if (attempts.length === 1 || !success) return notSubmitted;
    } });
    p.submit(staff, source);
    await p.drain();
    assert.equal(attempts.length, 2);
    assert.ok(attempts[0] === attempts[1]);
    assert.equal(p.events[0].elapsedMs, 250);
    assert.equal(p.events[0].result, success ? "sent" : "exhausted");
  }
});

test("discards stale work before asking for a token", async () => {
  let lookups = 0;
  const p = fixture({ issue: async () => { lookups++; } });
  p.submit(staff, source);
  p.advance(30_000);
  await p.drain();
  assert.equal(lookups, 0);
  assert.equal(p.events[0].result, "expired");
});

test("checks expiry before sending, before waiting and after a delayed wakeup", async () => {
  for (const expiresAt of [0, 250, 500, 60_000]) {
    let calls = 0;
    const p = fixture({
      issue: async () => ({ message: {}, expiresAt }),
      send: async () => { calls++; return notSubmitted; },
      wait: async () => p.advance(expiresAt === 500 ? 500 : 30_000),
    });
    p.submit(staff, source);
    await p.drain();
    assert.equal(calls, expiresAt ? 1 : 0);
    assert.equal(p.events[0].result, "expired");
    if (expiresAt <= 250) assert.equal(p.events[0].elapsedMs, 0);
  }
});

test("never retries ambiguous errors and records only independent IDs, results and times", async () => {
  let attempts = 0;
  const fail = async () => {
    attempts++;
    throw new Error("staff@example.test https://auth.example.test/?token=PRIVATE password PRIVATE");
  };
  for (const options of [{ issue: fail }, { send: fail }]) {
    const p = fixture(options);
    assert.deepEqual(p.submit(staff, source), accepted);
    await p.drain();
    p.submit(staff, source);
    assert.deepEqual(p.events.map(e => e.result), ["uncertain", "duplicate"]);
    for (const event of p.events) {
      assert.deepEqual(Object.keys(event).sort(), ["elapsedMs", "id", "result"]);
      assert.match(event.id, /^[a-f0-9-]{36}$/);
      assert.equal(event.elapsedMs, 0);
    }
    assert.notEqual(p.events[0].id, p.events[1].id);
    assert.ok(!JSON.stringify(p.events).includes("PRIVATE"));
  }
  assert.equal(attempts, 2);
});

test("rejects non-synthetic inputs and bounds concurrency", async () => {
  const p = fixture();
  assert.throws(() => p.submit("staff@example.org", source), /Synthetic/);
  assert.throws(() => p.submit(staff, "untrusted"), /Synthetic/);
  for (let i = 0; i < 17; i++) p.submit("user" + i + "@example.test", "source-" + i);
  await p.drain();
  assert.equal(p.calls.length, 16);
  assert.equal(p.events.filter(e => e.result === "limited").length, 1);
});
