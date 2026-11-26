// @vitest-environment node
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const tokens = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

function luminance(token: string) {
  const hex = tokens.match(
    new RegExp(`--${token}:\\s*#([\\da-f]{6});`, 'i'),
  )?.[1];
  if (!hex) throw new Error(`Missing color token ${token}`);
  const linear = [0, 2, 4].map((index) => {
    const channel = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

const pairs = [
  ['ink', 'paper', 4.5],
  ['ink', 'paper-sunken', 4.5],
  ['ink-muted', 'paper', 4.5],
  ['ink-muted', 'paper-sunken', 4.5],
  ['forest', 'paper', 4.5],
  ['paper', 'forest', 4.5],
  ['brick', 'paper', 4.5],
  ['brick', 'paper-sunken', 4.5],
  ['ochre', 'paper', 4.5],
  ['ink', 'forest-tint', 4.5],
  ['ink', 'ochre-tint', 4.5],
  ['edge', 'paper', 3],
  ['edge', 'paper-sunken', 3],
  ['edge', 'paper-raised', 3],
  ['forest', 'paper-sunken', 4.5],
  ['forest', 'forest-tint', 4.5],
  ['ochre', 'paper-sunken', 4.5],
  ['brick', 'brick-tint', 4.5],
  ['paper', 'ink', 4.5],
] as const;

test.each(pairs)(
  'AT-A11Y-02 %s / %s meets %s:1',
  (first, second, threshold) => {
    const colors = [luminance(first), luminance(second)];
    const ratio = (Math.max(...colors) + 0.05) / (Math.min(...colors) + 0.05);
    expect(ratio).toBeGreaterThanOrEqual(threshold);
  },
);
