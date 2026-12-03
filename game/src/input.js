// input.js — keyboard + mouse state, one object the physics step reads.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    left: false, right: false, up: false, down: false,
    drift: false, nitro: false, mouseX: -1, mouseY: -1, clicked: false,
    pressed: new Set(),
  };
  const sync = () => {
    input.left = keys.has('ArrowLeft') || keys.has('KeyA');
    input.right = keys.has('ArrowRight') || keys.has('KeyD');
    input.up = keys.has('ArrowUp') || keys.has('KeyW');
    input.down = keys.has('ArrowDown') || keys.has('KeyS');
    input.drift = keys.has('Space');
    input.nitro = keys.has('ShiftLeft') || keys.has('ShiftRight');
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) input.pressed.add(e.code);
    keys.add(e.code); sync();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); sync(); });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', () => { input.clicked = true; });
  input.consume = () => {
    const was = { clicked: input.clicked, pressed: new Set(input.pressed) };
    input.clicked = false; input.pressed.clear();
    return was;
  };
  return input;
}
