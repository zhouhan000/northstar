import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyTheme,
  createThemePreference,
  readThemePreference,
  THEME_META_COLOR,
  THEME_STORAGE_KEY,
  writeThemePreference,
} from '../../src/data/storage/themePreference.ts';

test('theme preference defaults to light, persists dark/light, and ignores invalid values', () => {
  const map = new Map<string, string>();
  const pref = createThemePreference(() => ({
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  }));

  assert.equal(pref.read(), 'light');

  pref.write('dark');
  assert.equal(map.get(THEME_STORAGE_KEY), 'dark');
  assert.equal(pref.read(), 'dark');

  map.set(THEME_STORAGE_KEY, 'unknown');
  assert.equal(pref.read(), 'light');

  pref.write('light');
  assert.equal(pref.read(), 'light');
});

test('theme preference degrades safely when storage throws or document is absent', () => {
  const failing = createThemePreference(() => {
    throw new Error('blocked');
  });
  assert.equal(failing.read(), 'light');
  assert.doesNotThrow(() => failing.write('dark'));
  assert.equal(readThemePreference(), 'light');
  assert.doesNotThrow(() => writeThemePreference('dark'));
  assert.doesNotThrow(() => applyTheme('dark'));
  assert.equal(THEME_META_COLOR.light, '#F8F7F3');
  assert.equal(THEME_META_COLOR.dark, '#171615');
});
