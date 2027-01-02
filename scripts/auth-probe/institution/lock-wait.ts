import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import type { Tx } from "./access";

export type Barrier = (owner: Tx) => Promise<void>;
type Participant = (pause?: Barrier) => Promise<void>;

// Both pools have one verified connection. Confirm the actual lock edge before
// letting the holder continue. An early denial or a slow query is not evidence.
export async function contend(first: Participant, second: Participant, waiter: number) {
  let pending: Promise<void> | undefined;
  let ended = false;
  const errors: unknown[] = [];
  const pause = async (owner: Tx) => {
    assert.equal(pending, undefined);
    pending = second().catch(error => { errors.push(error); }).finally(() => { ended = true; });
    const deadline = performance.now() + 3000;
    do {
      const [state] = await owner.$queryRaw<{ blocked: boolean }[]>`
        SELECT pg_backend_pid() = ANY(pg_blocking_pids(${waiter}::int)) AS blocked`;
      assert.ok(!ended, "Contender finished before the lock was observed");
      if (state.blocked) return;
      await delay(20);
    } while (performance.now() < deadline);
    throw new Error("Expected PostgreSQL lock wait");
  };
  try {
    await first(pause);
    assert.ok(pending, "Holder never reached its barrier");
  } catch (error) {
    errors.push(error);
  } finally {
    await pending;
  }
  if (errors.length) throw new AggregateError(errors, "Concurrency probe failed");
}
