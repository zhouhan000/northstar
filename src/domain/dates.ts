const DAY = 86_400_000;

function epoch(date: string): number {
  const value = Date.parse(`${date}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(value) ||
    new Date(value).toISOString().slice(0, 10) !== date
  ) {
    throw new RangeError(`无效的日历日期：${date}`);
  }
  return value;
}

export function calendarParts(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return {
    year: get('year').padStart(4, '0'),
    month: get('month'),
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
  };
}

export function toDateString(date: Date, timezone: string): string {
  const { year, month, day } = calendarParts(date, timezone);
  return `${year}-${month}-${day}`;
}

export function addDays(date: string, days: number): string {
  return new Date(epoch(date) + days * DAY).toISOString().slice(0, 10);
}

export function diffDays(date: string, from: string): number {
  return (epoch(date) - epoch(from)) / DAY;
}

export function weekStart(date: string, startsOn: number): string {
  const weekday = new Date(epoch(date)).getUTCDay();
  return addDays(date, -((weekday - startsOn + 7) % 7));
}

export function weekRange(
  date: string,
  startsOn: number,
): readonly [string, string] {
  const start = weekStart(date, startsOn);
  return [start, addDays(start, 6)];
}

export function isInRange(date: string, start: string, end: string): boolean {
  return date >= start && date <= end;
}

export function formatCountdown(date: string, today: string): string {
  const days = diffDays(date, today);
  if (days < 0) return '已结束';
  return days === 0 ? '今天' : `${days} 天`;
}

export function nextDayDelay(now: Date, timezone: string): number {
  const today = toDateString(now, timezone);
  const current = now.getTime();
  let low = current;
  let high = current + 2 * DAY;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (toDateString(new Date(middle), timezone) === today) low = middle;
    else high = middle;
  }
  return high - current;
}
