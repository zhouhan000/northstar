import { useEffect, useState, useSyncExternalStore } from 'react';
import { systemClock, type Clock } from '../domain/clock.ts';
import { nextDayDelay, toDateString } from '../domain/dates.ts';
import type { StoreState } from './bootGate.ts';
import type { Store } from './store.ts';

export function useStore<T>(
  store: Store,
  selector: (state: StoreState) => T,
): T {
  return selector(
    useSyncExternalStore(store.subscribe, store.getState, store.getState),
  );
}

export function useToday(timezone: string, clock: Clock = systemClock): string {
  const [now, setNow] = useState(clock);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      const current = clock();
      setNow(current);
      timer = setTimeout(refresh, nextDayDelay(current, timezone));
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [clock, timezone]);
  return toDateString(now, timezone);
}
