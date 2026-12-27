// In-process experiment only. Never mount this as a route or use it as a durable queue.
import { randomUUID } from "node:crypto";
import { setImmediate as defer, setTimeout as sleep } from "node:timers/promises";

// Only a test transport that can prove non-submission may return this value.
// A thrown exception (including any curl error) has an uncertain outcome.
export const notSubmitted = Symbol("not submitted");
const windowMs = 15 * 60_000;
const receipt = Object.freeze({ status: 202, body: "Solicitud recibida." });

export function createRecoveryProbe({ issue, send, record, now = Date.now, wait = sleep }) {
  const sources = new Map();
  const accounts = new Map();
  const pending = new Map();

  function admit(buckets, key, limit, time) {
    for (const [id, times] of buckets) {
      while (times.length && times[0] <= time - windowMs) times.shift();
      if (!times.length) buckets.delete(id);
    }
    const times = buckets.get(key) ?? [];
    if (times.length >= limit || (!times.length && buckets.size >= 256)) return false;
    times.push(time);
    buckets.set(key, times);
    return true;
  }

  async function processJob(email, started) {
    // Defer both account lookup and delivery, even for an unknown account.
    await defer();
    const deadline = started + 30_000;
    if (now() >= deadline) return "expired";
    const job = await issue(email);
    if (!job) return "skipped";
    const end = Math.min(deadline, job.expiresAt);
    if (!Number.isFinite(end) || now() >= end) return "expired";
    const result = await send(job.message);
    if (result === undefined) return "sent";
    if (result !== notSubmitted) return "uncertain";
    if (now() + 250 >= end) return "expired";
    await wait(250);
    if (now() >= end) return "expired";
    const retry = await send(job.message);
    if (retry === notSubmitted) return "exhausted";
    return retry === undefined ? "sent" : "uncertain";
  }

  // The caller supplies a trusted synthetic source, never a request header.
  function submit(address, source) {
    const email = address.trim().toLowerCase();
    const started = now();
    const id = randomUUID();
    const finish = (result) => record({ id, result, elapsedMs: now() - started });
    if (!/^[a-z0-9._+-]{1,64}@example\.test$/.test(email) ||
        !/^source-[0-9]{1,6}$/.test(source)) {
      throw new Error("Synthetic recovery input required");
    }
    if (!admit(sources, source, 10, started)) {
      finish("limited");
    } else if (pending.has(email) || (accounts.get(email) ?? []).some(t => started - t < 60_000)) {
      finish("duplicate");
    } else if (pending.size >= 16 || !admit(accounts, email, 3, started)) {
      finish("limited");
    } else {
      const job = processJob(email, started)
        .then(finish, () => finish("uncertain"))
        .finally(() => pending.delete(email));
      pending.set(email, job);
    }
    return receipt;
  }

  return { submit, drain: () => Promise.all([...pending.values()]) };
}
