// BLOOMVALE — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// The game moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the garden's random rolls. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HARVEST, EVENT_PLANT, EVENT_WATER, EVENT_COIN, EVENT_DAY_END, EVENT_WIN, EVENT_OVER, EVENT_TILL, EVENT_WEED, EVENT_ERROR, TOOLS } from './world.js';
import { plotAt } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_END_DAY, ACTION_SELL, ACTION_RESTART, ACTION_MUTE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, sidebarHit } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  // Frozen mid-air droplets and harvest popups would hang in the still
  // frame: clear them so the shot shows the garden, not its particles.
  world.state.particles = [];
  world.state.toasts = [];
  let painted = 0;
  function paint() {
    renderer.setMouse({ x: 640, y: 300, inside: false });
    renderer.draw(world, scene.screen, scene.best);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  // Debug hook for the headless playtest (read-only view of the live state).
  window.__bloomvale = { world, get screen() { return screen; }, get best() { return best; } };

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Berkebun! Cangkul tanah, tanam benih, siram sampai tumbuh.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const score = world.score();
    if (score > best) {
      best = score;
      saveBest(best);
    }
    announce(world.state.won
      ? `Panen raya! Kekayaan ${world.wealth()} koin. Skor ${score}.`
      : `Musim berakhir. Kekayaan ${world.wealth()} koin. Skor ${score}.`);
  }

  function playEvent(event) {
    if (event & EVENT_PLANT) audio.plant();
    else if (event & EVENT_TILL) audio.till();
    else if (event & EVENT_WATER) audio.water();
    else if (event & EVENT_HARVEST) audio.harvest();
    else if (event & EVENT_COIN) audio.coin();
    else if (event & EVENT_WEED) audio.till();
    else if (event & EVENT_ERROR) audio.error();
    if (event & EVENT_DAY_END) audio.dayEnd();
    if (event & EVENT_WIN) audio.win();
    if (event & EVENT_OVER) endGame();
  }

  /** A click: sidebar first (tools, seeds, buttons), else the garden. */
  function handleClick(point) {
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Lanjut berkebun.');
      return;
    }
    const hit = sidebarHit(point.x, point.y);
    if (hit) {
      if (hit.kind === 'tool') {
        world.state.tool = TOOLS[hit.index];
      } else if (hit.kind === 'seed') {
        world.state.selectedCrop = hit.crop;
        world.state.tool = 'seed';
      } else if (hit.kind === 'buy') {
        playEvent(world.buySeed(hit.crop));
      } else if (hit.kind === 'sellAll') {
        playEvent(world.sellAll());
      } else if (hit.kind === 'endDay') {
        playEvent(world.endDay());
        if (world.state.over) endGame();
      }
      return;
    }
    const plot = plotAt(point.x, point.y);
    if (plot >= 0) {
      audio.unlock();
      world.walkToPlot(plot);
    }
  }
  input.onClick(handleClick);

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    if (toolKey >= 0 && toolKey < TOOLS.length && screen === SCREEN_PLAY) {
      world.state.tool = TOOLS[toolKey];
    }
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Suara mati.' : 'Suara hidup.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
      return;
    }
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Lanjut berkebun.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_END_DAY) {
      playEvent(world.endDay());
      if (world.state.over) endGame();
    }
    if (actions & ACTION_SELL) playEvent(world.sellAll());
    if (actions & ACTION_CONFIRM) {
      const plot = world.nearestPlot();
      if (plot >= 0) {
        const event = world.applyTool(plot);
        world.state.gardener.action = world.state.tool;
        world.state.gardener.actionT = 0.28;
        playEvent(event);
      }
    }
  }

  function step() {
    const move = input.direction();
    const event = world.step(STEP, move.x, move.y);
    playEvent(event);
    if (world.state.over && screen === SCREEN_PLAY) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    renderer.setMouse(input.mouse());
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      // The title screen still lets the garden sway: advance particles only.
      if (screen === SCREEN_TITLE) world.step(0, 0, 0);
    }
    renderer.draw(world, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Bloomvale. Klik atau tekan Spasi untuk mulai berkebun.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
