import type { ComponentType } from 'react';
// Keep route styles available if the initial dynamic import fails offline.
import './features/pathways/pathways.css';
import './features/review/review.css';

function route(
  name: 'Career' | 'Income' | 'Review',
  load: () => Promise<ComponentType>,
) {
  let failures = 0;
  let component: ComponentType | undefined;
  return async () => {
    try {
      // Browsers can cache a rejected import. Retry only the same build's local asset.
      const path =
        failures &&
        document.querySelector<HTMLMetaElement>(
          'meta[name="route-' + name + '"]',
        )?.content;
      if (!component && path && path.startsWith('./assets/' + name + '-')) {
        const url = new URL(path, window.location.href);
        url.searchParams.set('retry', String(failures));
        const module = (await import(/* @vite-ignore */ url.href)) as Record<
          string,
          ComponentType
        >;
        component = module[name];
      }
      component ??= await load();
      return { default: component };
    } catch (error) {
      failures++;
      throw error;
    }
  };
}
export const Career = route(
  'Career',
  async () => (await import('./features/pathways/Career')).Career,
);
export const Income = route(
  'Income',
  async () => (await import('./features/pathways/Income')).Income,
);
export const Review = route(
  'Review',
  async () => (await import('./features/review/Review')).Review,
);
let preload: Promise<void> | undefined;
export function preloadModules() {
  return (preload ??= Promise.all([Career(), Income(), Review()])
    .then(() => {})
    .catch(() => {
      preload = undefined;
    }));
}
