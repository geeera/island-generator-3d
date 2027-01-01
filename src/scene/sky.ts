import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector3 } from 'three';
import type { Daylight } from '../world/daylight';

const fragmentShader = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uBottom;
  uniform vec3 uSun;
  uniform vec3 uDirection;
  uniform float uNight;
  varying vec3 vDirection;

  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }

  void main() {
    vec3 direction = normalize(vDirection);
    vec3 color = mix(uBottom, uTop, pow(clamp(direction.y, 0.0, 1.0), 0.55));
    vec3 cell = floor(direction * 130.0);
    float star = step(0.9965, hash(cell)) * smoothstep(0.5, 0.1, length(fract(direction * 130.0) - 0.5));
    color += star * uNight * smoothstep(0.03, 0.3, direction.y);
    float facing = dot(direction, uDirection);
    color = mix(color, mix(vec3(1.0, 0.96, 0.82), vec3(0.93, 0.95, 1.0), uNight), smoothstep(0.9982, 0.9986, facing));
    color += uSun * pow(max(facing, 0.0), 24.0) * 0.28;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

export class Sky extends Mesh<SphereGeometry, ShaderMaterial> {
  readonly horizon = new Color();
  private readonly top = new Color();
  private readonly sun = new Color();
  private readonly toSun = new Vector3(0, 1, 0);

  constructor() {
    super(
      new SphereGeometry(700, 32, 20),
      new ShaderMaterial({
        side: BackSide, depthWrite: false, fragmentShader,
        vertexShader: 'varying vec3 vDirection; void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      }),
    );
    this.material.uniforms = {
      uTop: { value: this.top }, uBottom: { value: this.horizon }, uSun: { value: this.sun }, uDirection: { value: this.toSun }, uNight: { value: 0 },
    };
  }

  setDaylight({ skyTop, skyBottom, light, direction, night }: Daylight): void {
    this.top.setRGB(...skyTop, SRGBColorSpace);
    this.horizon.setRGB(...skyBottom, SRGBColorSpace);
    this.sun.setRGB(...light, SRGBColorSpace);
    this.toSun.set(...direction);
    const uniform = this.material.uniforms['uNight'];
    if (uniform) uniform.value = night;
  }
}
