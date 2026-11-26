export const STORAGE_BUDGET = 5 * 1024 * 1024;

export function estimateUsage(
  entries: Iterable<readonly [string, string | null]>,
) {
  let bytes = 0;
  for (const [key, value] of entries) {
    if (value !== null) bytes += 2 * (key.length + value.length);
  }
  const ratio = bytes / STORAGE_BUDGET;
  return { bytes, budget: STORAGE_BUDGET, ratio, nearLimit: ratio >= 0.8 };
}

export type StorageUsage = ReturnType<typeof estimateUsage>;
