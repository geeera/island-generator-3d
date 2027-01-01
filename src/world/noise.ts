import type { Random } from './random';

export type Noise2D = (x: number, y: number) => number;

const TABLE_SIZE = 256;
const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Gradient noise, roughly from -1 to 1. Zero at whole coordinates. */
export function createNoise(random: Random): Noise2D {
  const order = Array.from({ length: TABLE_SIZE }, (_, index) => index);
  for (let index = TABLE_SIZE - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [order[index], order[other]] = [order[other]!, order[index]!];
  }
  const gradient = (x: number, y: number, dx: number, dy: number): number => {
    const angle = (order[(order[x & 255]! + y) & 255]! / TABLE_SIZE) * Math.PI * 2;
    return Math.cos(angle) * dx + Math.sin(angle) * dy;
  };
  return (x, y) => {
    const left = Math.floor(x);
    const top = Math.floor(y);
    const dx = x - left;
    const dy = y - top;
    const u = fade(dx);
    const upper = mix(gradient(left, top, dx, dy), gradient(left + 1, top, dx - 1, dy), u);
    const lower = mix(gradient(left, top + 1, dx, dy - 1), gradient(left + 1, top + 1, dx - 1, dy - 1), u);
    return mix(upper, lower, fade(dy)) * Math.SQRT2;
  };
}

/** Several layers of noise, each twice as fine and half as strong. */
export function layered(noise: Noise2D, x: number, y: number, layers: number): number {
  let sum = 0;
  let strength = 0.5;
  for (let layer = 0; layer < layers; layer += 1) {
    const scale = 2 ** layer;
    sum += noise(x * scale + layer * 17.3, y * scale - layer * 9.1) * strength;
    strength /= 2;
  }
  return sum;
}
