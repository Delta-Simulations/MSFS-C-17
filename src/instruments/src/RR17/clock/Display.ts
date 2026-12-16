type Read = (key: string, unit: string) => number;

const two = (n: number) => String(n).padStart(2, '0');
export function clockTime(seconds: number, elapsed = false) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--:--';
  const n = Math.floor(seconds);
  return [elapsed ? Math.floor(n / 3600) : Math.floor(n / 3600) % 24, Math.floor(n / 60) % 60, n % 60]
    .map(two)
    .join(':');
}
// Keep elapsed tenths separate from whole-second UTC and local clock fields.
function elapsedText(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--:--.-';
  if (seconds > 0 && seconds < 0.1) return '<0.1 s';
  const tenths = Math.floor(seconds * 10);
  return clockTime(tenths / 10, true) + '.' + (tenths % 10);
}
export function distance(read: Read, rx: 1 | 2) {
  if (read('NAV HAS DME:' + rx, 'Bool') !== 1) return '---';
  const nm = read('NAV DME:' + rx, 'nautical miles');
  if (!Number.isFinite(nm) || nm < 0) return '---';
  return nm.toFixed(nm < 99.95 ? 1 : 0);
}

export class PanelClock {
  private lastPress = 0;
  private started: number | null = null;
  private stopped: number | null = null;
  constructor(private side: 'P' | 'CP') {}
  sample(read: Read) {
    const prefix = 'L:RR17_CLOCK_' + this.side + '_';
    const mode = read(prefix + 'SEL', 'number');
    const press = read(prefix + 'CTRL', 'number');
    const now = read('E:SIMULATION TIME', 'seconds');
    if (Number.isFinite(now) && Number.isFinite(press)) {
      // A simulation time reset cannot leave an elapsed timer running backwards.
      if (this.started !== null && now < this.started) this.started = this.stopped = null;
      const count = (press - this.lastPress + 65536) % 65536;
      if (Number.isInteger(count) && count > 0 && count < 32) {
        for (let i = 0; i < count; i++) {
          if (this.started === null) this.started = now;
          else if (this.stopped === null) this.stopped = now;
          else this.started = this.stopped = null;
        }
      }
      this.lastPress = press;
    }
    const running = this.started !== null && this.stopped === null;
    const elapsed = this.started === null ? 0 : (this.stopped === null ? now : this.stopped) - this.started;
    const timer = elapsedText(elapsed);
    const utc = clockTime(read('E:ZULU TIME', 'seconds'));
    return {
      mode: mode === 2 ? 'ET' : mode === 1 ? 'LOCAL' : 'UTC',
      time: mode === 2 ? timer : mode === 1 ? clockTime(read('E:LOCAL TIME', 'seconds')) : utc,
      bottom: mode === 2 ? 'UTC ' + utc : 'ET ' + timer,
      running,
      held: this.stopped !== null,
    };
  }
}

export function paint(g: CanvasRenderingContext2D, read: Read, clocks: PanelClock[]) {
  g.fillStyle = '#010404';
  g.fillRect(0, 0, 1024, 1024);
  if (read('CIRCUIT GENERAL PANEL ON', 'Bool') !== 1) return;
  const green = '#a9fc99',
    dim = '#88df9b';
  const text = (s: string, x: number, y: number, size: number, width: number, color = green) => {
    g.fillStyle = color;
    g.font = 'bold ' + size + 'px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // Some Coherent canvases ignore fillText's optional maximum width.
    // Fit the clock rows to their own chords while retaining the digit height.
    const measured = y < 512 && g.measureText ? g.measureText(s).width : 0;
    if (measured > width) {
      g.save();
      g.translate(x, y);
      g.scale(width / measured, 1);
      g.fillText(s, 0, 0);
      g.restore();
    } else g.fillText(s, x, y, width);
  };
  for (let i = 0; i < 2; i++) {
    const x = i === 0 ? 256 : 768;
    const clock = clocks[i].sample(read);
    text(clock.mode, x, 114, 60, 254, dim);
    text(clock.time, x, 226, 108, 416);
    text(clock.bottom, x, 327, 58, 398, dim);
    text(clock.running ? 'RUN' : clock.held ? 'HOLD' : 'RESET', x, 399, 54, 214);
    text(distance(read, i === 0 ? 1 : 2), x, 722, 174, 408);
  }
}
