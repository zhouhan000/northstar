import { createEmpty } from './empty.ts';
import { createStarter } from './starter.ts';
import { createDemo } from './demo.ts';

export const seeds = {
  starter: createStarter,
  demo: createDemo,
  empty: createEmpty,
};
export type SeedMode = keyof typeof seeds;
