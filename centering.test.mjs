import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const script = readFileSync(new URL('app.js', import.meta.url), 'utf8');
const gears = [...html.matchAll(/data-gear="(\w+)"/g)].map(match => match[1]);

// Exercise the real input handlers and observe the center, pen and ink on the two canvases.
function studio() {
  const noop = () => {};
  const elements = {};
  function getElementById(id) {
    return elements[id] ??= {
      style: { setProperty: noop }, classList: { toggle: noop, add: noop, remove: noop },
      addEventListener(type, handler) { this[type] = handler; },
      getBoundingClientRect: () => ({ width: 1000, height: 800, left: 0, top: 0 }),
      querySelector: () => ({}), setAttribute: noop,
      setPointerCapture: noop, hasPointerCapture: () => false
    };
  }
  const view = { ink: [] };
  const context = {
    setTransform: noop, clearRect: noop, save: noop, restore: noop, translate: noop,
    scale: noop, beginPath: noop, closePath: noop, stroke: noop, fill: noop,
    moveTo: noop, lineTo: noop, setLineDash: noop
  };
  getElementById('gearCanvas').getContext = () => ({
    ...context,
    arc(x, y, radius) {
      if (radius === 7) view.center = [x, y];
      if (radius === 6) view.pen = [x, y];
    }
  });
  getElementById('drawingCanvas').getContext = () => ({
    ...context, moveTo(x, y) { view.ink.push([x, y]); }
  });
  getElementById('keepCenterInput').checked = /id="keepCenterInput"[^>]*\bchecked/.test(html);
  let frame;
  runInNewContext(script, {
    document: { getElementById, querySelectorAll: () => [], querySelector: getElementById },
    window: { addEventListener: noop }, requestAnimationFrame(fn) { frame = fn; }
  });
  frame(1);
  elements.playButton.click();
  frame(41);
  elements.playButton.click();
  return {
    view, elements, frame,
    select(gear) { elements.gearPicker.click({ target: { closest: () => ({ dataset: { gear } }) } }); }
  };
}

test('switching gears over existing ink keeps the center and starts at the new pen', () => {
  const { view, elements, select, frame } = studio();
  const { center, pen } = view;
  const count = view.ink.length;
  select('star');
  assert.deepEqual(view.center, center);
  assert.notDeepEqual(view.pen, pen);
  const start = view.pen;
  elements.playButton.click();
  frame(57);
  assert.deepEqual(view.ink[count], start);
  for (const gear of gears) {
    select(gear);
    assert.deepEqual(view.center, center, gear);
  }
});

test('a manually placed center survives changes to gear, hole and radius', () => {
  const { view, elements, select } = studio();
  const { gearCanvas, holeInput, radiusInput } = elements;
  gearCanvas.pointerdown({ pointerId: 1, clientX: 570, clientY: 400 });
  gearCanvas.pointermove({ pointerId: 1, clientX: 420, clientY: 300 });
  gearCanvas.pointerup({ pointerId: 1 });
  select('petal');
  holeInput.value = '12';
  holeInput.input();
  radiusInput.value = '150';
  radiusInput.input();
  assert.deepEqual(view.center, [420, 300]);
});

test('turning off the lock keeps the current pen connected after a gear switch', () => {
  const { view, elements, select } = studio();
  select('triangle');
  const { center, pen } = view;
  elements.keepCenterInput.checked = false;
  elements.keepCenterInput.change?.();
  select('orbit');
  assert.notDeepEqual(view.center, center);
  assert.ok(Math.hypot(view.pen[0] - pen[0], view.pen[1] - pen[1]) < 1e-9);
});
