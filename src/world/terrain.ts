import { createNoise, layered } from './noise';
import { createRandom } from './random';

/** Side of the square that holds the island, in metres of the scene. Sea level is zero. */
export const WORLD_SIZE = 64;
export const GRID = 168;
const DEEPEST = -5;
const BEACH = 0.9;

export interface Terrain {
  /** (GRID + 1)² heights, row by row. */
  readonly heights: Float32Array;
  readonly peak: number;
}

const smoothstep = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** `hills` goes from 0, a flat island, to 1, a mountain. */
export function generateTerrain(seed: number, hills: number): Terrain {
  const noise = createNoise(createRandom(seed));
  const heights = new Float32Array((GRID + 1) ** 2);
  let peak = 0;
  for (let row = 0; row <= GRID; row += 1) {
    for (let column = 0; column <= GRID; column += 1) {
      const x = (column / GRID) * 2 - 1;
      const y = (row / GRID) * 2 - 1;
      // Bending the coordinates turns a round island into one with bays and capes.
      const bentX = x + layered(noise, x * 1.7 + 5, y * 1.7, 3) * 0.62;
      const bentY = y + layered(noise, x * 1.7, y * 1.7 + 31, 3) * 0.62;
      const distance = Math.hypot(bentX, bentY * 1.18);
      const land = 1 - smoothstep(0.12, 0.84, distance);
      // The sea always wins at the border, whatever the noise says.
      const border = 1 - smoothstep(0.8, 0.97, Math.max(Math.abs(x), Math.abs(y)));
      const ridge = (1 - Math.abs(layered(noise, x * 1.7 + 11, y * 1.7 - 4, 4)) * 1.9) ** 2;
      // Beyond the shore the seabed keeps falling, so the shallows end before the grid does.
      const shelf = smoothstep(0.58, 1.05, distance) * 4;
      const detail = layered(noise, x * 5, y * 5, 4);
      let height = (land - 0.27) * 4.4 + detail * 1.1 * land + ridge * land ** 2.4 * (1 + hills * 10) - shelf;
      if (height > 0 && height < BEACH) height = height ** 2 / BEACH;
      height = DEEPEST + (Math.max(DEEPEST, height) - DEEPEST) * border;
      heights[row * (GRID + 1) + column] = height;
      peak = Math.max(peak, height);
    }
  }
  return { heights, peak };
}

/** Height at any point, interpolated between the grid points. */
export function heightAt({ heights }: Terrain, x: number, z: number): number {
  const toGrid = (value: number) => Math.min(GRID - 1e-6, Math.max(0, (value / WORLD_SIZE + 0.5) * GRID));
  const column = toGrid(x);
  const row = toGrid(z);
  const left = Math.floor(column);
  const top = Math.floor(row);
  const at = (r: number, c: number) => heights[r * (GRID + 1) + c]!;
  const u = column - left;
  const v = row - top;
  return (at(top, left) * (1 - u) + at(top, left + 1) * u) * (1 - v) + (at(top + 1, left) * (1 - u) + at(top + 1, left + 1) * u) * v;
}

/** Steepness as rise over run: 0 is flat, 1 is 45 degrees. */
export function slopeAt(terrain: Terrain, x: number, z: number): number {
  const step = WORLD_SIZE / GRID;
  return Math.hypot(
    heightAt(terrain, x + step, z) - heightAt(terrain, x - step, z),
    heightAt(terrain, x, z + step) - heightAt(terrain, x, z - step),
  ) / (2 * step);
}
