import type { z } from 'zod';
import type { appDataSchema } from './schema.ts';

export type AppData = z.infer<typeof appDataSchema>;
export type Settings = AppData['settings'];
export type Collection = Exclude<keyof AppData, 'settings'>;
export type Entity<K extends Collection = Collection> = AppData[K][number];
export type EntityFields<K extends Collection> = Omit<
  Entity<K>,
  'id' | 'createdAt' | 'updatedAt' | 'origin'
>;
export type Task = Entity<'tasks'>;
