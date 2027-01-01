import './style.css';
import { Stage } from './scene/stage';
import { createIslandName, readIslandName } from './world/island-name';
import { hashText } from './world/random';
import { settle } from './world/settle';
import { generateTerrain } from './world/terrain';

const HOURS_PER_SECOND = 1.2;
const METRES_PER_UNIT = 40;
const TYPING_PAUSE = 350;

function byId<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`The page has no #${id}`);
  return element;
}

const nameField = byId('name', HTMLInputElement);
const hills = byId('hills', HTMLInputElement);
const forest = byId('forest', HTMLInputElement);
const hour = byId('hour', HTMLInputElement);
const clock = byId('clock', HTMLOutputElement);
const play = byId('play', HTMLButtonElement);
const facts = byId('facts', HTMLParagraphElement);

const isMotionReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let isPlaying = false;
let time = hour.valueAsNumber;

function showTime(): void {
  const minutes = Math.floor((time % 24) * 60);
  clock.value = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  stage?.setHour(time);
}

function createStage(): Stage | null {
  try {
    return new Stage(byId('scene', HTMLCanvasElement), isMotionReduced, (delta) => {
      if (!isPlaying) return;
      time = (time + delta * HOURS_PER_SECOND) % 24;
      hour.value = String(time);
      showTime();
    });
  } catch (error) {
    console.error('The 3D scene could not start', error);
    facts.textContent = 'This browser cannot show 3D graphics (WebGL 2).';
    return null;
  }
}
const stage = createStage();

function showIsland(isNew: boolean): void {
  if (!stage) return;
  const name = nameField.value.trim();
  const seed = hashText(name);
  const terrain = generateTerrain(seed, hills.valueAsNumber);
  const settlement = settle(terrain, seed, forest.valueAsNumber);
  stage.showIsland(terrain, settlement, isNew);
  const peak = Math.round((terrain.peak * METRES_PER_UNIT) / 10) * 10;
  facts.textContent = `${peak} m high, ${settlement.trees.length.toLocaleString('en-US')} trees, ${settlement.houses.length} houses`;
  try {
    history.replaceState(null, '', `#${encodeURIComponent(name)}`);
  } catch (error) {
    // Sandboxed frames may forbid it. The link is a convenience, so the island still works.
    console.info('The link was not updated', error);
  }
}

let typingTimer = 0;
nameField.addEventListener('input', () => {
  clearTimeout(typingTimer);
  typingTimer = window.setTimeout(() => showIsland(true), TYPING_PAUSE);
});
byId('another', HTMLButtonElement).addEventListener('click', () => {
  nameField.value = createIslandName(Math.random);
  showIsland(true);
});

let isRebuildPlanned = false;
for (const slider of [hills, forest]) {
  slider.addEventListener('input', () => {
    // A slider sends more events than there are frames; one rebuild per frame is enough.
    if (isRebuildPlanned) return;
    isRebuildPlanned = true;
    requestAnimationFrame(() => {
      isRebuildPlanned = false;
      showIsland(false);
    });
  });
}

function setPlaying(next: boolean): void {
  isPlaying = next;
  play.setAttribute('aria-pressed', String(next));
  play.textContent = next ? 'Stop the clock' : 'Play the day';
}
play.addEventListener('click', () => setPlaying(!isPlaying));
hour.addEventListener('input', () => {
  setPlaying(false);
  time = hour.valueAsNumber;
  showTime();
});

nameField.value = readIslandName(location.hash) ?? 'Kalyna';
showIsland(true);
showTime();
