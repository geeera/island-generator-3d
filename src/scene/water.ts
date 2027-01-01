import { Color, DataTexture, DataUtils, HalfFloatType, LinearFilter, Mesh, PlaneGeometry, RedFormat, ShaderMaterial, Vector3 } from 'three';
import type { Daylight } from '../world/daylight';
import { GRID, type Terrain, WORLD_SIZE } from '../world/terrain';

const SEA_SIZE = 900;

const vertexShader = /* glsl */ `
  varying vec3 vPosition;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPosition = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uHeights;
  uniform float uTime;
  uniform float uNight;
  uniform vec3 uSunDirection;
  uniform vec3 uSunColor;
  uniform vec3 uHorizon;
  varying vec3 vPosition;

  float wave(vec2 p) {
    return sin(p.x * 1.1 + uTime * 0.7 + sin(p.y * 0.7 + uTime * 0.3) * 1.3) * sin(p.y * 0.9 - uTime * 0.5 + sin(p.x * 0.6) * 1.1);
  }

  void main() {
    vec2 p = vPosition.xz;
    vec2 uv = p / ${WORLD_SIZE.toFixed(1)} + 0.5;
    vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    float depth = mix(5.0, -texture2D(uHeights, uv).r, inside.x * inside.y);
    float ripple = wave(p) * 0.5 + wave(p * 2.3 + 7.0) * 0.3;

    vec3 shallow = mix(vec3(0.36, 0.89, 0.83), vec3(0.10, 0.30, 0.52), uNight);
    vec3 deep = mix(vec3(0.02, 0.43, 0.68), vec3(0.03, 0.10, 0.30), uNight);
    vec3 color = mix(shallow, deep, smoothstep(0.1, 4.2, depth + ripple * 0.25));

    // Two rings of foam run towards the shore and fade with depth.
    float ring = sin(depth * 5.5 + uTime * 1.1 + ripple * 1.6);
    float foam = smoothstep(0.86, 0.96, ring) * smoothstep(1.7, 0.2, depth) + smoothstep(0.2, 0.05, depth + ripple * 0.08);
    color = mix(color, mix(vec3(1.0), vec3(0.45, 0.58, 0.85), uNight), clamp(foam, 0.0, 1.0) * 0.9);

    vec3 view = normalize(cameraPosition - vPosition);
    vec3 normal = normalize(vec3(wave(p * 1.7 + 3.0) * 0.16, 1.0, wave(p * 1.9 - 5.0) * 0.16));
    float glint = pow(max(dot(reflect(-uSunDirection, normal), view), 0.0), 180.0);
    color += uSunColor * step(0.35, glint) * 0.55;

    float haze = smoothstep(50.0, 330.0, length(p));
    gl_FragColor = vec4(mix(color, uHorizon, haze), mix(mix(0.72, 0.96, smoothstep(0.0, 3.0, depth)), 1.0, haze));
    #include <colorspace_fragment>
  }
`;

export class Water extends Mesh<PlaneGeometry, ShaderMaterial> {
  constructor() {
    super(
      new PlaneGeometry(SEA_SIZE, SEA_SIZE).rotateX(-Math.PI / 2),
      new ShaderMaterial({
        vertexShader, fragmentShader, transparent: true,
        uniforms: {
          uHeights: { value: null }, uTime: { value: 0 }, uNight: { value: 0 },
          uSunDirection: { value: new Vector3(0, 1, 0) }, uSunColor: { value: new Color() }, uHorizon: { value: new Color() },
        },
      }),
    );
  }

  /** The shader needs the seabed to know where the shore is. */
  setTerrain({ heights }: Terrain): void {
    // Half floats can be filtered on every WebGL 2 device, full floats cannot.
    const texture = new DataTexture(Uint16Array.from(heights, DataUtils.toHalfFloat), GRID + 1, GRID + 1, RedFormat, HalfFloatType);
    texture.minFilter = LinearFilter;
    texture.magFilter = LinearFilter;
    texture.needsUpdate = true;
    (this.uniform('uHeights').value as DataTexture | null)?.dispose();
    this.uniform('uHeights').value = texture;
  }

  setDaylight({ night, direction, light }: Daylight, horizon: Color): void {
    this.uniform('uNight').value = night;
    (this.uniform('uSunDirection').value as Vector3).set(...direction);
    (this.uniform('uSunColor').value as Color).setRGB(...light);
    (this.uniform('uHorizon').value as Color).copy(horizon);
  }

  setTime(seconds: number): void {
    this.uniform('uTime').value = seconds;
  }

  private uniform(name: string): { value: unknown } {
    const uniform = this.material.uniforms[name];
    if (!uniform) throw new Error(`The water has no uniform ${name}`);
    return uniform;
  }
}
