import type { Random } from './random';

const STARTS = ['Kal', 'Mor', 'Vel', 'Tar', 'Lun', 'Sol', 'Bere', 'Ost', 'Zor', 'Hal', 'Nev', 'Ory'] as const;
const ENDINGS = ['yna', 'ava', 'mir', 'ika', 'holm', 'ora', 'ets', 'una', 'os', 'ey'] as const;
export const MAX_NAME_LENGTH = 24;

const pick = <T>(items: readonly T[], random: Random): T => items[Math.floor(random() * items.length)]!;

export const createIslandName = (random: Random): string => pick(STARTS, random) + pick(ENDINGS, random);

/** The address of the page comes from outside, so the name is cleaned before it is used. */
export function readIslandName(hash: string): string | null {
  try {
    const name = decodeURIComponent(hash.replace(/^#/, '')).trim();
    return name === '' ? null : [...name].slice(0, MAX_NAME_LENGTH).join('');
  } catch {
    // A broken link is not worth an error: the visitor simply gets a new island.
    return null;
  }
}
