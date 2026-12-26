// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';

const tokens = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

function blockFor(selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = tokens.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\n\\}`));
  if (!match?.[1]) throw new Error(`Missing CSS block for ${selector}`);
  return match[1];
}

const themeBlocks = {
  light: blockFor(':root'),
  dark: blockFor(":root[data-theme='dark']"),
} as const;

type ThemeName = keyof typeof themeBlocks;

function hexOf(theme: ThemeName, token: string) {
  const hex = themeBlocks[theme].match(
    new RegExp(`--${token}:\\s*#([\\da-f]{6});`, 'i'),
  )?.[1];
  if (!hex) throw new Error(`Missing color token --${token} in ${theme}`);
  return hex;
}

function luminance(theme: ThemeName, token: string) {
  const hex = hexOf(theme, token);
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
  ['ink', 'paper-raised', 4.5],
  ['ink-muted', 'paper', 4.5],
  ['ink-muted', 'paper-sunken', 4.5],
  ['ink-muted', 'paper-raised', 4.5],
  ['forest', 'paper', 4.5],
  ['paper', 'forest', 4.5],
  ['cobalt', 'paper', 4.5],
  ['cobalt', 'paper-raised', 4.5],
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
  ['forest', 'rail-current', 4.5],
  ['ochre', 'paper-sunken', 4.5],
  ['brick', 'brick-tint', 4.5],
  ['paper', 'ink', 4.5],
  ['rail-muted', 'rail', 4.5],
  ['ink', 'rail-current', 4.5],
  ['rail-icon', 'rail-current', 3],
  ['academic', 'academic-wash', 4.5],
  ['academic', 'paper', 4.5],
  ['academic-icon', 'rail-current', 3],
  ['projects', 'projects-wash', 4.5],
  ['projects', 'paper', 4.5],
  ['projects-icon', 'rail-current', 3],
  ['career', 'career-wash', 4.5],
  ['career', 'paper', 4.5],
  ['career-icon', 'rail-current', 3],
  ['income', 'income-wash', 4.5],
  ['income', 'paper', 4.5],
  ['income-icon', 'rail-current', 3],
  ['review', 'review-wash', 4.5],
  ['review', 'paper', 4.5],
  ['review-icon', 'rail-current', 3],
] as const;

const themePairCases = (['light', 'dark'] as const).flatMap((theme) =>
  pairs.map(
    ([first, second, threshold]) => [theme, first, second, threshold] as const,
  ),
);

test.each(themePairCases)(
  'AT-A11Y-02 [%s] %s / %s meets %s:1',
  (theme, first, second, threshold) => {
    const colors = [luminance(theme, first), luminance(theme, second)];
    const ratio = (Math.max(...colors) + 0.05) / (Math.min(...colors) + 0.05);
    expect(ratio).toBeGreaterThanOrEqual(threshold);
  },
);

test('Light and dark palettes avoid green hues', () => {
  const hexes = [...tokens.matchAll(/#([\da-f]{6})/gi)].map((m) => m[1]!);
  const overlays = [
    ...tokens.matchAll(/rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)/gi),
  ].map((m) =>
    m
      .slice(1, 4)
      .map((v) => Number(v).toString(16).padStart(2, '0'))
      .join(''),
  );
  for (const hex of [...hexes, ...overlays]) {
    const r = Number.parseInt(hex.slice(0, 2), 16) / 255;
    const g = Number.parseInt(hex.slice(2, 4), 16) / 255;
    const b = Number.parseInt(hex.slice(4, 6), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    const d = max - min;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    let h = 0;
    if (d !== 0) {
      if (max === r) h = (((g - b) / d) % 6) * 60;
      else if (max === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
      if (h < 0) h += 360;
    }
    const isGreen = s > 0.15 && l > 0.08 && l < 0.94 && h >= 75 && h <= 168;
    expect(isGreen, `#${hex} should not fall in green hue range`).toBe(false);
  }
});

test('component CSS uses tokens for colors, shadows and motion', () => {
  const root = new URL('../', import.meta.url);
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .map((p) => p.replaceAll('\\', '/'))
    .filter((p) => p.endsWith('.css') && p !== 'styles/tokens.css');
  expect(files.length).toBeGreaterThan(0);
  for (const path of files) {
    const css = readFileSync(new URL(path, root), 'utf8').replace(
      /\/\*[\s\S]*?\*\//g,
      '',
    );
    expect(css, path).not.toMatch(/#[\da-f]{3,8}\b|\brgba?\s*\(/i);
    expect(css, path).not.toMatch(
      /\b(?:transition|animation)(?:-duration|-delay)?\s*:[^;{}]*\d(?:ms|s)\b/i,
    );
    expect(css, path).not.toMatch(/box-shadow:(?!\s*(?:var\(|none))/i);
  }
});
