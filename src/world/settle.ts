import { createNoise } from './noise';
import { createRandom } from './random';
import { heightAt, slopeAt, type Terrain, WORLD_SIZE } from './terrain';

export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly angle: number;
  readonly scale: number;
  /** From 0 to 1, for small differences in colour. */
  readonly tint: number;
}

export interface Settlement {
  readonly trees: readonly Spot[];
  readonly houses: readonly Spot[];
  readonly lighthouse: Spot | null;
}

const TREE_SPACING = 0.92;
const HOUSE_COUNT = 16;
const HOUSE_ATTEMPTS = 4_000;
const HOUSE_SPACING = 1.7;
const VILLAGE_RADIUS = 11;
const LIGHTHOUSE_CLEARING = 2.2;

const distance = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Puts a lighthouse, a village and a forest where they could really stand. */
export function settle(terrain: Terrain, seed: number, forest: number): Settlement {
  const random = createRandom(seed ^ 0x9e3779b9);
  const spot = (x: number, z: number, scale: number): Spot => ({
    x, z, y: heightAt(terrain, x, z), angle: random() * Math.PI * 2, scale, tint: random(),
  });
  const point = () => ({ x: (random() - 0.5) * WORLD_SIZE * 0.86, z: (random() - 0.5) * WORLD_SIZE * 0.86 });

  const flatCoast = Array.from({ length: HOUSE_ATTEMPTS }, point).filter(({ x, z }) => {
    const height = heightAt(terrain, x, z);
    return height > 0.55 && height < 2.6 && slopeAt(terrain, x, z) < 0.5;
  });

  // The lighthouse takes the flat spot farthest from the middle, which is usually a cape.
  const cape = flatCoast.toSorted((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z))[0];
  const lighthouse = cape ? spot(cape.x, cape.z, 1) : null;

  const houses: Spot[] = [];
  // The village grows around the place with the most flat land nearby.
  const neighbours = (center: { x: number; z: number }) => flatCoast.filter((other) => distance(center, other) < VILLAGE_RADIUS / 2).length;
  const center = flatCoast.slice(0, 60).map((place) => ({ place, count: neighbours(place) })).sort((a, b) => b.count - a.count)[0]?.place;
  for (const place of flatCoast) {
    if (!center || houses.length >= HOUSE_COUNT) break;
    if (distance(place, center) > VILLAGE_RADIUS) continue;
    if (lighthouse && distance(place, lighthouse) < LIGHTHOUSE_CLEARING) continue;
    if (houses.some((house) => distance(place, house) < HOUSE_SPACING)) continue;
    houses.push(spot(place.x, place.z, 0.85 + random() * 0.35));
  }

  const density = createNoise(random);
  const trees: Spot[] = [];
  const cells = Math.floor(WORLD_SIZE / TREE_SPACING);
  for (let row = 0; row < cells; row += 1) {
    for (let column = 0; column < cells; column += 1) {
      const x = (column + random()) * TREE_SPACING - WORLD_SIZE / 2;
      const z = (row + random()) * TREE_SPACING - WORLD_SIZE / 2;
      const scale = 0.65 + random() * 0.65;
      if (density(x / 8, z / 8) * 0.9 + 0.5 > forest * 1.35) continue;
      const height = heightAt(terrain, x, z);
      if (height < 0.75 || height > 6.4 || slopeAt(terrain, x, z) > 0.95) continue;
      const place = { x, z };
      if (houses.some((house) => distance(place, house) < 1.25)) continue;
      if (lighthouse && distance(place, lighthouse) < LIGHTHOUSE_CLEARING) continue;
      trees.push(spot(x, z, scale));
    }
  }
  return { trees, houses, lighthouse };
}
