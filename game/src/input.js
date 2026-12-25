// Keyboard input with edge-triggered presses; the moon slider is pointer-driven in hud.js.

const PREVENT = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyF', 'KeyP', 'KeyR', 'KeyM',
]);

export function createInput() {
  const down = new Set();
  const pressed = new Set();

  const onKeyDown = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (PREVENT.has(e.code)) e.preventDefault();
    if (!e.repeat) {
      down.add(e.code);
      pressed.add(e.code);
    } else {
      down.add(e.code);
    }
  };
  const onKeyUp = (e) => {
    down.delete(e.code);
  };
  const onBlur = () => {
    down.clear();
  };

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return {
    isDown(...codes) {
      for (const c of codes) if (down.has(c)) return true;
      return false;
    },
    wasPressed(code) {
      return pressed.has(code);
    },
    consume(code) {
      if (pressed.has(code)) {
        pressed.delete(code);
        return true;
      }
      return false;
    },
    axis() {
      let x = 0;
      let y = 0;
      if (this.isDown('KeyA', 'ArrowLeft')) x -= 1;
      if (this.isDown('KeyD', 'ArrowRight')) x += 1;
      if (this.isDown('KeyW', 'ArrowUp')) y -= 1;
      if (this.isDown('KeyS', 'ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) {
        const inv = Math.SQRT1_2;
        x *= inv;
        y *= inv;
      }
      return { x, y };
    },
    endFrame() {
      pressed.clear();
    },
    clear() {
      down.clear();
      pressed.clear();
    },
  };
}
