import { DirectionalLight, Group, HemisphereLight, MathUtils, PCFShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { daylightAt } from '../world/daylight';
import type { Settlement } from '../world/settle';
import type { Terrain } from '../world/terrain';
import { SettlementGroup } from './settlement-group';
import { Sky } from './sky';
import { createTerrainMesh } from './terrain-mesh';
import { Water } from './water';

const MAX_PIXEL_RATIO = 1.75;
const LIGHT_DISTANCE = 70;
const RISE_SECONDS = 1.5;
const HIDDEN_DEPTH = 15;
const BEAM_SPEED = 0.7;
/** Width of the island that has to fit on the screen. */
const VIEW_WIDTH = 46;

const easeOut = (t: number): number => 1 - (1 - t) ** 4;

export class Stage {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 1, 1, 1_500);
  private readonly controls: OrbitControls;
  private readonly sky = new Sky();
  private readonly water = new Water();
  private readonly sun = new DirectionalLight();
  private readonly ambient = new HemisphereLight('#ffffff', '#8fae7a');
  private readonly island = new Group();
  private terrainMesh: ReturnType<typeof createTerrainMesh> | null = null;
  private settlement: SettlementGroup | null = null;
  private night = 0;
  private elapsed = 0;
  private rise = 1;
  private lastTime = 0;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly isMotionReduced: boolean,
    private readonly onFrame: (deltaSeconds: number) => void,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 140 });
    this.sun.shadow.normalBias = 0.08;
    this.scene.add(this.sky, this.water, this.sun, this.ambient, this.island);

    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, {
      enableDamping: true, enablePan: false, minPolarAngle: 0.5, maxPolarAngle: 1.46, autoRotate: !isMotionReduced, autoRotateSpeed: 0.35,
    });
    this.controls.target.set(0, 1.2, 0);
    this.camera.position.set(-20, 19, 44);
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
    // The loop stops by itself while the tab is hidden.
    this.renderer.setAnimationLoop((time) => this.render(time));
  }

  showIsland(terrain: Terrain, settlement: Settlement, isNew: boolean): void {
    for (const child of [...this.island.children]) {
      this.island.remove(child);
      if (child instanceof SettlementGroup) child.dispose();
    }
    this.terrainMesh?.geometry.dispose();
    this.terrainMesh?.material.dispose();
    this.terrainMesh = createTerrainMesh(terrain);
    this.settlement = new SettlementGroup(settlement);
    this.settlement.setNight(this.night);
    this.island.add(this.terrainMesh, this.settlement);
    this.water.setTerrain(terrain);
    if (isNew && !this.isMotionReduced) this.rise = 0;
  }

  setHour(hour: number): void {
    const daylight = daylightAt(hour);
    this.night = daylight.night;
    this.sky.setDaylight(daylight);
    this.water.setDaylight(daylight, this.sky.horizon);
    this.sun.position.set(...daylight.direction).multiplyScalar(LIGHT_DISTANCE);
    this.sun.color.setRGB(...daylight.light, SRGBColorSpace);
    this.sun.intensity = daylight.lightStrength;
    this.ambient.intensity = daylight.ambientStrength;
    this.ambient.color.setRGB(...daylight.skyBottom, SRGBColorSpace).lerp(this.sun.color, 0.35);
    this.settlement?.setNight(daylight.night);
  }

  private resize(): void {
    const { clientWidth, clientHeight } = this.canvas;
    if (clientWidth === 0 || clientHeight === 0) return;
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();
    const halfAngle = MathUtils.degToRad(this.camera.fov / 2);
    const distance = VIEW_WIDTH / 2 / (Math.tan(halfAngle) * Math.min(1.35, this.camera.aspect));
    this.camera.position.sub(this.controls.target).setLength(distance).add(this.controls.target);
    this.controls.minDistance = distance * 0.35;
    this.controls.maxDistance = distance * 1.5;
  }

  private render(time: number): void {
    const delta = Math.min((time - this.lastTime) / 1000, 0.1);
    this.lastTime = time;
    this.onFrame(delta);
    if (!this.isMotionReduced) this.elapsed += delta;
    this.rise = Math.min(1, this.rise + delta / RISE_SECONDS);
    this.island.position.y = (easeOut(this.rise) - 1) * HIDDEN_DEPTH;
    this.water.setTime(this.elapsed);
    this.settlement?.turnBeam(this.elapsed * BEAM_SPEED);
    this.controls.update(delta);
    this.renderer.render(this.scene, this.camera);
  }
}
