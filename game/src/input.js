// Keyboard and mouse. One clear job: turn raw events into a plain input state the
// game loop reads — thrust, turn, brake, scan request, nav target, pause, restart.
export function createInput() {
  return {
    thrust: false,
    left: false,
    right: false,
    brake: false,
    scanQueued: false,
    navTarget: null, // { x, y } in canvas pixels, or null
    launchQueued: false,
    restartQueued: false,
    pauseQueued: false,
    muteQueued: false,
  };
}

const KEYMAP = {
  KeyW: 'thrust', ArrowUp: 'thrust',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyS: 'brake', ArrowDown: 'brake',
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) {
      input[mapped] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'Space' || event.code === 'KeyE') {
      input.scanQueued = true;
      event.preventDefault();
    } else if (event.code === 'Enter') {
      input.launchQueued = true;
    } else if (event.code === 'KeyR') {
      input.restartQueued = true;
    } else if (event.code === 'KeyP') {
      input.pauseQueued = true;
    } else if (event.code === 'KeyM') {
      input.muteQueued = true;
    }
  });
  window.addEventListener('keyup', (event) => {
    const mapped = KEYMAP[event.code];
    if (mapped) input[mapped] = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.navTarget = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    input.launchQueued = true;
  });
  window.addEventListener('blur', () => {
    input.thrust = false;
    input.left = false;
    input.right = false;
    input.brake = false;
  });
}
