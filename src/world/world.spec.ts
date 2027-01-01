import { describe, expect, it } from 'vitest';
import { daylightAt } from './daylight';
import { createIslandName, MAX_NAME_LENGTH, readIslandName } from './island-name';
import { createRandom, hashText } from './random';
import { settle } from './settle';
import { generateTerrain, GRID, heightAt, slopeAt, WORLD_SIZE } from './terrain';

const names = ['Kalyna', 'Velika', 'Zoros', 'Острів', 'a', 'Nevey', 'Tarholm', 'Lunora'];

describe('terrain', () => {
  it('builds the same island from the same name', () => {
    expect(generateTerrain(hashText('Kalyna'), 0.5)).toEqual(generateTerrain(hashText('Kalyna'), 0.5));
    expect(generateTerrain(hashText('Kalyna'), 0.5).peak).not.toBe(generateTerrain(hashText('Kalina'), 0.5).peak);
  });

  it.each(names)('surrounds %s with sea and leaves enough land', (name) => {
    for (const hills of [0, 1]) {
      const { heights, peak } = generateTerrain(hashText(name), hills);
      const row = GRID + 1;
      for (let index = 0; index < row; index += 1) {
        for (const edge of [index, index * row, index * row + GRID, GRID * row + index]) expect(heights[edge]).toBeLessThan(-1);
      }
      const land = heights.filter((height) => height > 0).length / heights.length;
      expect(land).toBeGreaterThan(0.08);
      expect(land).toBeLessThan(0.6);
      expect(peak).toBeLessThan(20);
    }
  });

  it('makes higher mountains when asked', () => {
    const seed = hashText('Kalyna');
    expect(generateTerrain(seed, 1).peak).toBeGreaterThan(generateTerrain(seed, 0).peak + 2);
  });

  it('interpolates heights and stays inside the grid', () => {
    const terrain = generateTerrain(1, 0.5);
    const step = WORLD_SIZE / GRID;
    const exact = terrain.heights[40 * (GRID + 1) + 60]!;
    expect(heightAt(terrain, 60 * step - WORLD_SIZE / 2, 40 * step - WORLD_SIZE / 2)).toBeCloseTo(exact, 3);
    expect(Number.isFinite(heightAt(terrain, 1_000, -1_000))).toBe(true);
  });
});

describe('settle', () => {
  it.each(names)('keeps everything on %s dry and apart', (name) => {
    const seed = hashText(name);
    const terrain = generateTerrain(seed, 0.6);
    const { trees, houses, lighthouse } = settle(terrain, seed, 0.6);
    expect(houses.length).toBeGreaterThan(3);
    expect(lighthouse).not.toBeNull();
    for (const { x, y, z } of [...trees, ...houses, lighthouse!]) {
      expect(y).toBeGreaterThan(0.5);
      expect(y).toBeCloseTo(heightAt(terrain, x, z));
    }
    for (const house of houses) {
      expect(slopeAt(terrain, house.x, house.z)).toBeLessThan(0.5);
      for (const other of [...houses.filter((item) => item !== house), ...trees]) {
        expect(Math.hypot(house.x - other.x, house.z - other.z)).toBeGreaterThan(1.2);
      }
    }
  });

  it('plants more trees in a denser forest', () => {
    const terrain = generateTerrain(3, 0.5);
    const count = (forest: number) => settle(terrain, 3, forest).trees.length;
    expect(count(0)).toBeLessThan(count(0.5));
    expect(count(0.5)).toBeLessThan(count(1));
  });
});

describe('daylight', () => {
  it('has no jump at midnight or anywhere else in the colours', () => {
    for (let hour = 0; hour < 24; hour += 0.05) {
      const now = daylightAt(hour);
      const next = daylightAt(hour + 0.05);
      expect(Math.abs(now.skyTop[0] - next.skyTop[0])).toBeLessThan(0.05);
      expect(Math.abs(now.lightStrength - next.lightStrength)).toBeLessThan(0.15);
      expect(Math.hypot(...now.direction)).toBeCloseTo(1);
      expect(now.direction[1]).toBeGreaterThan(0.1);
    }
  });
  it('switches the lamps on at night only', () => {
    expect(daylightAt(12).night).toBe(0);
    expect(daylightAt(1).night).toBe(1);
  });
});

describe('names', () => {
  it('reads a name from a link and survives a broken one', () => {
    expect(readIslandName('#%D0%9E%D1%81%D1%82%D1%80%D1%96%D0%B2')).toBe('Острів');
    expect(readIslandName('#%E0%A4%A')).toBeNull();
    expect(readIslandName('')).toBeNull();
    expect(readIslandName(`#${'x'.repeat(100)}`)).toHaveLength(MAX_NAME_LENGTH);
  });
  it('invents names', () => expect(createIslandName(createRandom(1))).toMatch(/^[A-Z][a-z]{4,8}$/));
});
