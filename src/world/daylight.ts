export type Rgb = readonly [number, number, number];

export interface Daylight {
  readonly skyTop: Rgb;
  readonly skyBottom: Rgb;
  readonly light: Rgb;
  readonly lightStrength: number;
  readonly ambientStrength: number;
  /** From 0 in the day to 1 at night: lamps, stars and the lighthouse. */
  readonly night: number;
  /** Unit vector towards the sun, or towards the moon at night. */
  readonly direction: readonly [number, number, number];
}

const hex = (value: number): Rgb => [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];

interface Key extends Omit<Daylight, 'direction'> {
  readonly hour: number;
}
const key = (hour: number, top: number, bottom: number, light: number, lightStrength: number, ambientStrength: number, night: number): Key => ({
  hour, skyTop: hex(top), skyBottom: hex(bottom), light: hex(light), lightStrength, ambientStrength, night,
});

const MIDNIGHT = [0x0a1440, 0x27408a, 0x9db8ff, 0.9, 0.55, 1] as const;
const KEYS: readonly Key[] = [
  key(0, ...MIDNIGHT),
  key(4.5, ...MIDNIGHT),
  key(6, 0x4b5fb5, 0xffb199, 0xffb08a, 1.1, 0.8, 0.6),
  key(7.5, 0x58b4ea, 0xffe3c2, 0xffdcae, 2.4, 1, 0),
  key(11, 0x2fa3e6, 0xbdeaf7, 0xfff6e5, 3.1, 1.15, 0),
  key(16, 0x3aa0e0, 0xcdeaf0, 0xffeccb, 2.9, 1.1, 0),
  key(18.6, 0x5a78cf, 0xffc07a, 0xffa865, 2.5, 0.85, 0),
  key(20, 0x343a92, 0xff8a7a, 0xff8f78, 1, 0.75, 0.8),
  key(21.5, ...MIDNIGHT),
  key(24, ...MIDNIGHT),
];

const SUNRISE = 5.5;
const SUNSET = 20.2;
/** The light never comes from the horizon itself: shadows would become endless. */
const MIN_ELEVATION = 0.16;

function direction(hour: number): Daylight['direction'] {
  const isDay = hour >= SUNRISE && hour < SUNSET;
  const nightLength = 24 - SUNSET + SUNRISE;
  const progress = isDay ? (hour - SUNRISE) / (SUNSET - SUNRISE) : ((hour - SUNSET + 24) % 24) / nightLength;
  const angle = progress * Math.PI;
  const vector = [-Math.cos(angle), Math.max(MIN_ELEVATION, Math.sin(angle) * 0.9), 0.55] as const;
  const length = Math.hypot(...vector);
  return [vector[0] / length, vector[1] / length, vector[2] / length];
}

export function daylightAt(hour: number): Daylight {
  const time = ((hour % 24) + 24) % 24;
  const index = Math.max(1, KEYS.findIndex((entry) => entry.hour > time));
  const from = KEYS[index - 1]!;
  const to = KEYS[index]!;
  const t = (time - from.hour) / (to.hour - from.hour);
  const mix = (a: number, b: number) => a + (b - a) * t;
  const mixColor = (a: Rgb, b: Rgb): Rgb => [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])];
  return {
    skyTop: mixColor(from.skyTop, to.skyTop),
    skyBottom: mixColor(from.skyBottom, to.skyBottom),
    light: mixColor(from.light, to.light),
    lightStrength: mix(from.lightStrength, to.lightStrength),
    ambientStrength: mix(from.ambientStrength, to.ambientStrength),
    night: mix(from.night, to.night),
    direction: direction(time),
  };
}
