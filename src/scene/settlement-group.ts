import {
  BufferAttribute, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, Group, InstancedMesh, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, BoxGeometry, AdditiveBlending, DoubleSide, Quaternion, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Settlement, Spot } from '../world/settle';

const UP = new Vector3(0, 1, 0);
const ROOFS = ['#e8492f', '#f2683c', '#d93a4a', '#f5a33b'] as const;
const LAMP_DAY = new Color('#4d6a80');
const LAMP_NIGHT = new Color('#ffd977');
const BEAM_LENGTH = 26;

function placeAll(geometry: BufferGeometry, material: Material, spots: readonly Spot[], paint?: (spot: Spot, color: Color) => void): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, spots.length);
  const matrix = new Matrix4();
  const color = new Color();
  spots.forEach((spot, index) => {
    matrix.compose(new Vector3(spot.x, spot.y, spot.z), new Quaternion().setFromAxisAngle(UP, spot.angle), new Vector3().setScalar(spot.scale));
    mesh.setMatrixAt(index, matrix);
    if (!paint) return;
    paint(spot, color);
    mesh.setColorAt(index, color);
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const merge = (parts: BufferGeometry[]): BufferGeometry => {
  const merged = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return merged;
};

const createCrown = () =>
  merge([new ConeGeometry(0.55, 1, 7).translate(0, 0.85, 0), new ConeGeometry(0.43, 0.9, 7).translate(0, 1.4, 0), new ConeGeometry(0.29, 0.75, 7).translate(0, 1.92, 0)]);

const createWindows = () =>
  merge([-0.24, 0.24].flatMap((x) => [0.511, -0.511].map((z) => new BoxGeometry(0.19, 0.22, 0.03).translate(x, 0.44, z))));

/** Everything people and trees added to the island. Uses one draw call per kind of thing. */
export class SettlementGroup extends Group {
  private readonly lamps = new MeshBasicMaterial({ color: LAMP_DAY });
  private readonly beamMaterial = new MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  });
  private readonly beam = new Group();

  constructor({ trees, houses, lighthouse }: Settlement) {
    super();
    const paper = (color = '#ffffff') => new MeshStandardMaterial({ color, roughness: 0.9, flatShading: true });
    this.add(
      placeAll(new CylinderGeometry(0.09, 0.12, 0.7, 5).translate(0, 0.2, 0), paper('#7a4a32'), trees),
      placeAll(createCrown(), paper(), trees, ({ tint }, color) => color.setHSL(0.37 + tint * 0.05, 0.52, 0.2 + tint * 0.12)),
      placeAll(new BoxGeometry(0.95, 1.1, 1).translate(0, 0.25, 0), paper('#fff3df'), houses),
      // A cone with four sides, turned by an eighth, is a hipped roof.
      placeAll(new ConeGeometry(0.88, 0.7, 4).rotateY(Math.PI / 4).translate(0, 1.15, 0), paper(), houses, ({ tint }, color) => color.set(ROOFS[Math.floor(tint * ROOFS.length)] ?? ROOFS[0])),
      placeAll(createWindows(), this.lamps, houses),
    );
    if (lighthouse) this.addLighthouse(lighthouse, paper);
  }

  /** `night` goes from 0 to 1. */
  setNight(night: number): void {
    this.lamps.color.lerpColors(LAMP_DAY, LAMP_NIGHT, night);
    this.beamMaterial.opacity = night * 0.2;
    this.beam.visible = night > 0.01;
  }

  turnBeam(angle: number): void {
    this.beam.rotation.y = angle;
  }

  override dispose(): void {
    this.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      for (const material of [object.material].flat()) material.dispose();
      if (object instanceof InstancedMesh) object.dispose();
    });
  }

  private addLighthouse({ x, y, z }: Spot, paper: (color: string) => MeshStandardMaterial): void {
    const tower = new Group();
    const radiusAt = (height: number) => 0.62 - height * 0.065;
    const stripes = Array.from({ length: 5 }, (_, index) =>
      new Mesh(new CylinderGeometry(radiusAt(index + 1), radiusAt(index), 0.9, 14).translate(0, index * 0.9 + 0.3, 0), paper(index % 2 ? '#e8362f' : '#ffffff')),
    );
    const gallery = new Mesh(new CylinderGeometry(0.5, 0.42, 0.14, 14).translate(0, 4.42, 0), paper('#25304f'));
    const lantern = new Mesh(new CylinderGeometry(0.25, 0.25, 0.5, 10).translate(0, 4.72, 0), this.lamps);
    const roof = new Mesh(new ConeGeometry(0.42, 0.45, 12).translate(0, 5.18, 0), paper('#e8362f'));
    tower.add(...stripes, gallery, lantern, roof);
    for (const part of tower.children) part.castShadow = part !== lantern;

    const cone = new ConeGeometry(2.1, BEAM_LENGTH, 20, 1, true).translate(0, -BEAM_LENGTH / 2, 0).rotateZ(Math.PI / 2);
    // The light fades with distance: the tip of the cone is bright and the far edge is black, which adds nothing.
    const ends = cone.getAttribute('position');
    const fade = new Float32Array(ends.count * 3);
    for (let index = 0; index < ends.count; index += 1) {
      const strength = Math.abs(ends.getX(index)) < 1 ? 1 : 0;
      fade.set([LAMP_NIGHT.r * strength, LAMP_NIGHT.g * strength, LAMP_NIGHT.b * strength], index * 3);
    }
    cone.setAttribute('color', new BufferAttribute(fade, 3));
    this.beam.position.y = 4.72;
    this.beam.add(new Mesh(cone, this.beamMaterial));
    tower.add(this.beam);
    tower.position.set(x, y, z);
    this.add(tower);
  }
}
