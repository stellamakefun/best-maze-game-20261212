// Keyboard and mouse: WASD/arrows to walk, Shift to dash, and clicks
// that hand the keeper a route through the corridors.

export class Input {
  constructor(canvas, view) {
    this.keys = new Set();
    this.axisX = 0;
    this.axisY = 0;
    this.dash = false;
    this.mouse = { x: -1, y: -1 };
    this.onKey = null;   // (code) => void, for one-shot actions
    this.onClick = null; // (x, y) => void, in view coordinates

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat && this.onKey) this.onKey(event.code);
      this.keys.add(event.code);
      this.refresh();
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
      this.refresh();
    });
    window.addEventListener('blur', () => { this.keys.clear(); this.refresh(); });

    const toView = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * view.w,
        y: ((event.clientY - rect.top) / rect.height) * view.h,
      };
    };
    canvas.addEventListener('mousemove', (event) => { this.mouse = toView(event); });
    canvas.addEventListener('click', (event) => {
      const p = toView(event);
      if (this.onClick) this.onClick(p.x, p.y);
    });
  }

  refresh() {
    const k = this.keys;
    this.axisX = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    this.axisY = (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0);
    this.dash = k.has('ShiftLeft') || k.has('ShiftRight');
  }
}
