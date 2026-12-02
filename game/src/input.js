// BLOOMVALE — keyboard and mouse. Keys 1-4 pick a tool, WASD/arrows walk
// the gardener, Space works the plot at her feet, N ends the day, V sells
// the harvest, P pauses, M mutes, R restarts an ended run.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_SELL = 8;
export const ACTION_RESTART = 16;
export const ACTION_MUTE = 32;

const TOOL_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };

export function createInput(canvas, toLogical) {
  const keys = new Set();
  let actions = 0;
  let toolIndex = -1;
  let mouse = { x: -1, y: -1, inside: false };
  let click = null;
  let clickHandlers = [];

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    if (TOOL_KEYS[event.code] !== undefined) toolIndex = TOOL_KEYS[event.code];
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    }
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyN') actions |= ACTION_END_DAY;
    if (event.code === 'KeyV') actions |= ACTION_SELL;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onMouseMove(event) {
    const p = toLogical(event.clientX, event.clientY);
    mouse = { x: p.x, y: p.y, inside: true };
  }
  function onMouseLeave() {
    mouse.inside = false;
  }
  function onClick(event) {
    const p = toLogical(event.clientX, event.clientY);
    click = { x: p.x, y: p.y };
    for (const handler of clickHandlers) handler(click);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseleave', onMouseLeave);
  canvas.addEventListener('click', onClick);

  return {
    /** -1..1 movement from WASD / arrows, this frame. */
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        x *= Math.SQRT1_2;
        y *= Math.SQRT1_2;
      }
      return { x, y };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Tool index picked by keys 1-4 since the last read, or -1. */
    takeToolKey() {
      const taken = toolIndex;
      toolIndex = -1;
      return taken;
    },
    mouse() {
      return mouse;
    },
    /** The last click (logical coords), consumed on read. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
    onClick(handler) {
      clickHandlers.push(handler);
    },
  };
}
