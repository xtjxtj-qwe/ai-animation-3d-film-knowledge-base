// Shared test helpers for Stage32.
export function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

export function assertClose(actual, expected, tol, msg) {
  if (typeof actual !== 'number' || !Number.isFinite(actual)) throw new Error(`${msg}: actual not finite (${actual})`);
  if (Math.abs(actual - expected) > tol) {
    throw new Error(`${msg}: expected ${expected}, actual ${actual}, tol ${tol}`);
  }
}

export function assertThrows(fn, pattern, msg) {
  let threw = false;
  let error = null;
  try {
    fn();
  } catch (e) {
    threw = true;
    error = e;
  }
  if (!threw) throw new Error(`${msg}: expected throw`);
  if (pattern && !pattern.test(String(error?.message))) {
    throw new Error(`${msg}: wrong error message: ${error.message}`);
  }
}

export function makeRunner() {
  const results = [];
  return {
    results,
    check(name, fn) {
      try {
        const detail = fn();
        results.push({ name, status: 'PASS', detail: detail ?? null });
      } catch (e) {
        results.push({ name, status: 'FAIL', error: e instanceof Error ? e.message : String(e), detail: null });
      }
    }
  };
}
