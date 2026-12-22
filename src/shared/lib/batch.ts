/**
 * Groups bursts of events into single runs of `work`. The first event starts a
 * short window; everything inside it, and everything that arrives while `work`
 * is running, is covered by one following run.
 */
export function createBatcher(work: () => Promise<void>, delay: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let pending = false;
  let cancelled = false;

  const schedule = () => {
    if (cancelled) return;
    if (running) pending = true;
    else timer ??= setTimeout(() => void run(), delay);
  };
  const run = async () => {
    timer = undefined;
    running = true;
    try {
      await work();
    } finally {
      running = false;
      if (pending) {
        pending = false;
        schedule();
      }
    }
  };
  return {
    schedule,
    cancel: () => {
      cancelled = true;
      clearTimeout(timer);
    },
  };
}
