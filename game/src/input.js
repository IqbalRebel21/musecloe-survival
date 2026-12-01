// Cinderwood — keyboard and mouse, polled once per fixed step.
// Held keys steer; pressed edges (eat, build, attack, pause, ...) fire once.
export function createInput(canvas) {
  const down = new Set();
  const edges = new Set();
  let mouseDown = false;
  let mouseX = 0;
  let mouseY = 0;

  const CODE = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  window.addEventListener('keydown', (e) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      down.add(e.code);
      edges.add(e.code);
    }
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => { down.clear(); mouseDown = false; });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = e.clientX - r.left;
    mouseY = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    mouseDown = true;
    edges.add('Mouse');
    const r = canvas.getBoundingClientRect();
    mouseX = e.clientX - r.left;
    mouseY = e.clientY - r.top;
  });
  window.addEventListener('mouseup', () => { mouseDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  function has(code) {
    return edges.has(code);
  }

  return {
    /** The input for one fixed step; call once per step, then endStep(). */
    poll() {
      let mx = 0;
      let my = 0;
      if (down.has('KeyA') || down.has('ArrowLeft')) mx -= 1;
      if (down.has('KeyD') || down.has('ArrowRight')) mx += 1;
      if (down.has('KeyW') || down.has('ArrowUp')) my -= 1;
      if (down.has('KeyS') || down.has('ArrowDown')) my += 1;
      let selectIndex = -1;
      for (let i = 0; i < 4; i += 1) {
        if (has(`Digit${i + 1}`) || has(`Numpad${i + 1}`)) selectIndex = i;
      }
      return {
        moveX: mx,
        moveY: my,
        gather: down.has('KeyE') || mouseDown,
        eatPressed: has('KeyQ'),
        buildPressed: has('KeyF'),
        attackPressed: has('Space'),
        pausePressed: has('KeyP') || has('Escape'),
        mutePressed: has('KeyM'),
        restartPressed: has('KeyR'),
        startPressed: has('Enter') || has('Mouse'),
        selectIndex,
        mouseX,
        mouseY,
      };
    },
    /** Clear the pressed edges after the step that read them. */
    endStep() {
      edges.clear();
    },
    get mouse() {
      return { x: mouseX, y: mouseY, down: mouseDown };
    },
    get keysDown() {
      return down;
    },
  };
}
