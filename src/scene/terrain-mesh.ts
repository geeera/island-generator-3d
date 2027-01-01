import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardMaterial } from 'three';
import { GRID, type Terrain, WORLD_SIZE } from '../world/terrain';

const SEABED = new Color('#d9c58f');
const SAND = new Color('#f6dfa4');
const GRASS = new Color('#8ccf4d');
const MEADOW = new Color('#5cae45');
const ROCK = new Color('#8f8a94');
const SNOW = new Color('#ffffff');
const STEEP_NORMAL = 0.64;

function colorFor(height: number, upward: number, variation: number, target: Color): Color {
  if (height < 0) return target.copy(SEABED);
  if (height < 0.42) return target.copy(SAND);
  if (height > 7.4 + variation && upward > 0.6) return target.copy(SNOW);
  if (upward < STEEP_NORMAL || height > 6.3 + variation) return target.copy(ROCK).offsetHSL(0, 0, variation * 0.05);
  return target.lerpColors(GRASS, MEADOW, Math.min(1, height / 4 + variation * 0.35));
}

/** Each triangle has its own colour and normal, which gives the cut-paper look. */
export function createTerrainMesh({ heights }: Terrain): Mesh<BufferGeometry, MeshStandardMaterial> {
  const triangles = GRID * GRID * 2;
  const positions = new Float32Array(triangles * 9);
  const normals = new Float32Array(triangles * 9);
  const colors = new Float32Array(triangles * 9);
  const step = WORLD_SIZE / GRID;
  const color = new Color();
  let offset = 0;

  const addTriangle = (corners: readonly (readonly [number, number])[]): void => {
    const points = corners.map(([row, column]) => [
      column * step - WORLD_SIZE / 2, heights[row * (GRID + 1) + column]!, row * step - WORLD_SIZE / 2,
    ] as const);
    const [a, b, c] = points as [(typeof points)[0], (typeof points)[0], (typeof points)[0]];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
    const length = Math.hypot(...normal);
    const [row, column] = corners[0]!;
    const variation = Math.sin(row * 12.9 + column * 78.2);
    colorFor((a[1] + b[1] + c[1]) / 3, normal[1] / length, variation, color);
    for (const point of points) {
      positions.set(point, offset);
      normals.set([normal[0] / length, normal[1] / length, normal[2] / length], offset);
      colors.set([color.r, color.g, color.b], offset);
      offset += 3;
    }
  };

  for (let row = 0; row < GRID; row += 1) {
    for (let column = 0; column < GRID; column += 1) {
      addTriangle([[row, column], [row + 1, column], [row, column + 1]]);
      addTriangle([[row, column + 1], [row + 1, column], [row + 1, column + 1]]);
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
