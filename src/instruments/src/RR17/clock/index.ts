import { paint, PanelClock } from './Display';

function read(name: string, unit: string): number {
  try {
    const v = SimVar.GetSimVarValue(name, unit);
    return typeof v === 'boolean' ? Number(v) : Number.isFinite(v) ? v : NaN;
  } catch (_) {
    return NaN;
  }
}

class RR17Auxiliary extends BaseInstrument {
  private clocks = [new PanelClock('P'), new PanelClock('CP')];
  private lastDraw = -Infinity;
  private fallback: number | null = null;
  private visibleFace: HTMLCanvasElement | null = null;

  get templateID() {
    return 'RR17_AUX';
  }
  get IsGlassCockpit() {
    return true;
  }
  connectedCallback() {
    super.connectedCallback();
    // Some hosts throttle Update on auxiliary textures. This timer schedules
    // painting only. All displayed times still come from the simulation.
    if (this.fallback === null) this.fallback = setInterval(() => this.draw(), 100);
    this.draw();
  }
  disconnectedCallback() {
    if (this.fallback !== null) clearInterval(this.fallback);
    this.fallback = null;
    this.lastDraw = -Infinity;
    this.visibleFace = null;
    if (typeof super.disconnectedCallback === 'function') super.disconnectedCallback();
  }
  Update() {
    super.Update();
    this.draw();
  }
  private draw() {
    const now = Date.now();
    if (now >= this.lastDraw && now - this.lastDraw < 95) return;
    const front = this.querySelector('canvas');
    if (!front || !front.parentNode) return;
    // Present a complete new texture on each tick. Coherent can retain the
    // previous frame indefinitely when the same canvas stays visible.
    let back = this.querySelector<HTMLCanvasElement>('canvas[data-rr-buffer]');
    if (!back) {
      back = front.cloneNode(false) as HTMLCanvasElement;
      back.setAttribute('data-rr-buffer', '1');
      back.style.visibility = 'hidden';
      front.parentNode.appendChild(back);
    }
    const next = this.visibleFace === front ? back : front;
    const g = next.getContext('2d');
    if (!g) return;
    paint(g, read, this.clocks);
    next.style.visibility = 'visible';
    (next === front ? back : front).style.visibility = 'hidden';
    this.visibleFace = next;
    this.lastDraw = now;
  }
}
registerInstrument('rr17-aux-element', RR17Auxiliary);
