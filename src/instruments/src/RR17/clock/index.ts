import { paint, PanelClock } from './Display';
function read(name: string, unit: string): number {
  try {
    const api = SimVar as typeof SimVar & { GetGlobalVarValue?: (name: string, unit: string) => number };
    const time = name === 'ZULU TIME' || name === 'LOCAL TIME' || name === 'ABSOLUTE TIME';
    const v =
      time && typeof api.GetGlobalVarValue === 'function'
        ? api.GetGlobalVarValue(name, unit)
        : api.GetSimVarValue(name, unit);
    return typeof v === 'boolean' ? Number(v) : Number.isFinite(v) ? v : NaN;
  } catch (_) {
    return NaN;
  }
}
class RR17Auxiliary extends BaseInstrument {
  private clocks = [new PanelClock('P'), new PanelClock('CP')];
  private frame = 0;
  get templateID() {
    return 'RR17_AUX';
  }
  get IsGlassCockpit() {
    return true;
  }
  Update() {
    super.Update();
    const now = Date.now();
    if (now >= this.frame && now - this.frame < 150) return;
    this.frame = now;
    const canvas = this.querySelector('canvas');
    const g = canvas && canvas.getContext('2d');
    if (g) paint(g, read, this.clocks);
  }
}
registerInstrument('rr17-aux-element', RR17Auxiliary);
