import type { Live } from './session';

export type Recipe = {
  run?: (live: Live) => Promise<void>;
  pending?: 'BLOCKED' | 'NOT RUN';
  reason?: string;
  widths?: number[];
  zones?: string[];
  members?: number;
  timeout?: number;
  accountOffset?:number;
};

export const automated = (run: NonNullable<Recipe['run']>, options?: Omit<Recipe, 'run'>): Recipe => ({ run, ...options });
export const pending = (status: NonNullable<Recipe['pending']>, reason: string): Recipe => ({ pending: status, reason });
