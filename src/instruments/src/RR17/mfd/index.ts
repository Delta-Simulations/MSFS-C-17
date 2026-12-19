import { panelState, bandTest, ppiPlan, alignment } from './Cockpit';
import { drawTraffic } from './Traffic';
import { trafficReader } from '../shared/TrafficLink';
import { rrAdjust, wxMap } from './Controls';
import type { RouteCache, DisplayRoute } from '../shared/Types';
import { rrPfd } from './Primary';
import { rrLayers, rrPpi } from './Layers';
import { rrNav, rrNearby } from './Navigation';
import { rrSystems, rrEngineClock } from './Systems';
import { rrStation } from './Station';
import { drawTaws } from './Taws';
import { rrReadRoute } from '../shared/RouteReader';
export function registerMfd(device: 1 | 2 | 3 | 4) {
  function rrKeys(n) {
    const first = [0, 0, 3, 6, 0][n],
      slot = 'L:RR17_D2_MFD' + n,
      legacy = 'L:MFDX' + n + ' mode';
    const put = (k, u, v) => {
      try {
        const p = SimVar.SetSimVarValue(k, u, v);
        if (p && p.catch) p.catch(() => {});
      } catch (_) {}
    };
    let current = first,
      lastSlot = 0,
      queued: number | null = null,
      started = false;
    function event(args) {
      const name = typeof args === 'string' ? args : args && args[0];
      const hit = typeof name === 'string' && /^RR17_D2_([1-4])_([0-9]|10|11)$/.exec(name);
      if (!hit || Number(hit[1]) !== n) return false;
      queued = Number(hit[2]);
      return true;
    }
    function sample(read) {
      const raw = read(slot, 'number');
      const valid = Number.isInteger(raw) && raw >= 1 && raw <= 12;
      if (!started) {
        started = true;
        if (n === 2 || n === 3) {
          const side = n === 2 ? 'P' : 'CP',
            ready = 'L:RR17_D2_INIT_' + side;
          if (read(ready, 'number') !== 1) {
            if (read('L:MFDX' + n, 'Bool') !== 1) {
              put('L:RR17_' + side + '_RANGE', 'enum', 2);
              put('L:RR17_' + side + '_RADAR_RANGE', 'enum', 2);
              put('L:RR17_' + side + '_FPL', 'Bool', 1);
              put('L:RR17_' + side + '_PFP', 'Bool', 1);
            }
            put(ready, 'number', 1);
          }
        }
        if (!valid && queued === null) put(legacy, 'enum', first);
      }
      if (queued !== null) {
        current = queued;
        queued = null;
      } else if (valid && raw !== lastSlot) current = raw - 1;
      if (valid) lastSlot = raw;
      return current;
    }
    return { event, sample };
  }
  class RR17MFD extends BaseInstrument {
    readTraffic = trafficReader();
    rrControl: ReturnType<typeof rrKeys>;
    rrFallback: number | null;
    rrFrame: number;
    rrAt: number;
    rrSent: number;
    layers: ReturnType<typeof rrLayers> | null;
    rrFaces: [HTMLCanvasElement, HTMLCanvasElement | null] | null;
    canvas: HTMLCanvasElement | null;
    g: CanvasRenderingContext2D | null;
    mode: number;
    mem: RouteCache;
    secMem: RouteCache={};
    secondary:DisplayRoute={points:[]};
    timers: { seconds?: number };
    near: ReturnType<typeof rrNearby>;
    route: DisplayRoute;
    routeAt: number;
    error: string | null;
    get templateID() {
      return 'RR17_D1_MFD' + device;
    }
    get IsGlassCockpit() {
      return true;
    }
    get isInteractive() {
      return true;
    }
    rrKeysForDisplay() {
      return this.rrControl || (this.rrControl = rrKeys(device));
    }
    onInteractionEvent(args) {
      if (this.rrKeysForDisplay().event(args)) this.rrDraw(true);
    }
    connectedCallback() {
      super.connectedCallback();
      this.attachGlass();
      if (this.rrFallback == null && typeof setInterval === 'function') {
        this.rrFallback = setInterval(() => {
          if (!this.rrFrame || Date.now() - this.rrFrame > 175) this.rrDraw(true);
        }, 120);
      }
    }
    Init() {
      super.Init();
      this.attachGlass();
    }
    disconnectedCallback() {
      if (this.rrFallback != null) clearInterval(this.rrFallback);
      if (this.layers) this.layers.destroy();
      this.layers = null;
      this.rrFallback = null;
      this.rrFrame = 0;
      this.rrFaces = null;
      this.canvas = null;
      this.g = null;
      if (typeof super.disconnectedCallback === 'function') super.disconnectedCallback();
    }
    attachGlass() {
      const canvas = this.querySelector('canvas');
      if (!canvas || (this.rrFaces && this.rrFaces[0] === canvas)) return;
      let back: HTMLCanvasElement | null = null;
      if (canvas.parentNode && canvas.cloneNode) {
        back = canvas.parentNode.querySelector<HTMLCanvasElement>('canvas[data-rr-buffer]');
        if (!back) {
          back = canvas.cloneNode(false) as HTMLCanvasElement;
          back.setAttribute('data-rr-buffer', '1');
          canvas.parentNode.appendChild(back);
        }
        back.style.visibility = 'hidden';
      }
      if (this.layers) this.layers.destroy();
      this.rrFaces = [canvas, back];
      this.canvas = canvas;
      this.g = canvas.getContext('2d');
      this.rrFrame = 0;
      this.mode = -1;
      this.layers = rrLayers(canvas, device);
      this.mem = {};
      this.timers = {};
      this.near = rrNearby();
      this.route = { points: [] };
      this.routeAt = 0;
    }
    rrReport(value, now) {
      if (this.rrSent === value && now >= this.rrAt && now - this.rrAt < 1000) return;
      this.rrSent = value;
      this.rrAt = now;
      const send = (field, v) => {
        try {
          const p = SimVar.SetSimVarValue('L:RR17_D3_' + field + '_' + device, 'number', v);
          if (p && p.catch) p.catch(() => {});
        } catch (_) {}
      };
      send('SHOWN', value);
      send('LIVE', Math.floor(now / 1000) % 1000000);
    }
    Update() {
      super.Update();
      this.rrDraw(false);
    }
    rrDraw(force) {
      if (!this.canvas || this.canvas.isConnected === false) this.attachGlass();
      const now = Date.now();
      if (
        !this.layers ||
        !this.rrFaces ||
        !this.canvas ||
        !this.g ||
        (!force && now - this.rrFrame < (this.mode === 0 ? 33 : 100) && now >= this.rrFrame)
      )
        return;
      this.rrFrame = now;
      const side = device < 3 ? 'P' : 'CP',
        key = 'L:MFDX' + device;
      const read = (name, unit) => {
        try {
          const raw = SimVar.GetSimVarValue(name, unit || 'number'),
            v = typeof raw === 'boolean' ? +raw : raw;
          return unit === 'string'
            ? typeof v === 'string'
              ? v.trim().toUpperCase()
              : ''
            : Number.isFinite(v)
              ? v
              : null;
        } catch (_) {
          return unit === 'string' ? '' : null;
        }
      };
      const power =
        read('CIRCUIT GENERAL PANEL ON', 'Bool') === 1 &&
        read('L:C17_Cpit_Pacs', 'Bool') === 1 &&
        read('L:C17_PFD' + device + '_BRT', 'enum') > 0 &&
        read(key + ' on', 'Bool') !== 1;
      if (!power) {
        this.layers.update(-1, read, side, now);
        this.canvas.style.visibility = 'hidden';
        this.routeAt = 0;
        this.mem = {};
        this.timers = {};
        this.mode = -1;
        this.rrReport(0, now);
        return;
      }
      const requestedMode=this.rrKeysForDisplay().sample(read);
      const pos=read('L:RR17_'+side+'_MAP_POS','number');
      const mode=requestedMode===2 && pos===1?11:requestedMode;
      const aft=mode===2&&pos===2;
      const test=read('L:RR17_'+side+'_MCP_TEST','bool')===1;
      const panel=panelState(read,side);
      rrEngineClock(read, this.timers || (this.timers = {}), mode === 3 || mode === 4);
      const centered = mode === 11,
        map = centered || mode === 2;
      // Draw the new page completely before changing which surface Coherent composites.
      const prev = this.canvas,
        alternate = this.rrFaces[0] === prev ? this.rrFaces[1] : this.rrFaces[0];
      // Coherent can retain a canvas texture until the DOM surface changes.
      // Present every completed draw, including consecutive frames on the same page.
      const swap = !!alternate && this.mode >= 0;
      const next = alternate && swap ? alternate : prev;
      const g = swap ? next.getContext('2d') : this.g;
      if (!g) {
        this.rrReport(-1, now);
        return;
      }
      g.save();
      try {
        g.fillStyle = '#010308';
        g.fillRect(0, 0, 1024, 1024);
        // C17int model texture bounds x .07379..92139, y .06116..87891.
        g.translate(92, 73);
        g.scale(1.045, 1.067);
        g.beginPath();
        g.rect(0, 0, 800, 760);
        g.clip();
        const dim = read('L:MFDX dim', 'enum');
        g.globalAlpha = [1, 0.8, 0.58, 0.36][dim] || 1;
        this.layers.update(test?-1:mode, read, side, now);
        if(test)alignment(g);
        else {
        if (this.layers.visible) {
          const chart = mode === 7,
            left = chart ? 0 : 15,
            top = chart ? 0 : 87,
            width = chart ? 800 : 770,
            ht = chart ? 760 : 544;
          next.style.background = 'transparent';
          if (mode !== 10) {
            g.save();
            if (centered) {
              g.beginPath();
              if (this.layers.video === 'WX') {
                g.moveTo(400, 380);
                g.arc(400, 380, 292, -(Math.PI + wxMap.arc) / 2, (wxMap.arc - Math.PI) / 2);
              } else g.arc(400, 380, 292, 0, 2 * Math.PI);
              g.clip();
            } else if (this.layers.video === 'WX') {
              g.beginPath();
              g.moveTo(400, wxMap.y);
              g.arc(400, wxMap.y, wxMap.radius, -(Math.PI + wxMap.arc) / 2, (wxMap.arc - Math.PI) / 2);
              g.clip();
            }
            if (mode === 2 && this.layers.video === 'TERR') {
              g.beginPath();
              g.arc(400, 565, 476, -Math.PI, 0);
              g.clip();
            }
            if (map && this.layers.video === 'TERR') {
              const range = [5,10,20,40,80,160,320][read('L:RR17_'+side+'_RANGE','enum')] || 20;
              if (range > 160) {
                g.beginPath();
                g.arc(400, centered ? 380 : 565, (centered ? 292 : 476)*160/range, 0, 2*Math.PI);
                g.clip();
              }
            }
            g.clearRect(left, top, width, ht);
            g.fillStyle = 'rgba(0,4,12,0.10)';
            g.fillRect(left, top, width, ht);
            g.restore();
          }
        }
        if (!centered && mode >= 8) {
          const plan = mode === 10 && read('L:RR17_'+side+'_PPI_PLN','bool') === 1;
          if ((mode === 9 || plan) && (this.mode !== mode || now >= this.routeAt || now < this.routeAt - 350)) {
            this.routeAt = now + 350;
            this.route = rrReadRoute(read, this.mem, now);
          }
          if (mode === 9) rrStation(g, read, side, this.route, this.readTraffic(read, now));
          else {
            rrPpi(g, mode, read, side, this.layers);
            if (mode === 10 && this.layers.video === 'TERR')
              drawTaws(g, read, side, this.route, !!this.layers.visible);
            else if (plan && !panel.test && !panel.off)
              ppiPlan(g, read, side, this.route, false);
          }
        }
        else if (mode === 0) rrPfd(g, read, 1, side, this);
        else if (mode === 1 || map || mode === 7) {
          if (
            (map || mode === 7) &&
            (this.mode !== mode || now >= this.routeAt || now < this.routeAt - 350)
          ) {
            this.routeAt = now + 350;
            this.route = rrReadRoute(read, this.mem, now);
          }
          if(map&&!aft&&this.layers.video==='WX' && panel.test)bandTest(g,centered?380:wxMap.y,centered?292:wxMap.radius,wxMap.arc,panel.ground);
          const sec=(map||mode===7)&&read('L:RR17_'+side+'_SEC_PLN','bool')===1;
          if(sec)this.secondary=rrReadRoute(read,this.secMem,now,side);
          rrNav(g, mode, read, side, this.route, map || mode===7 ? this.near(read, side, now) : [], this.layers.visible,sec?this.secondary:undefined);
          if (!aft && (map || mode === 7)) {
            const st = this.layers.status,
              video = this.layers.video || 'OFF';
            g.fillStyle = this.layers.visible ? '#9be1bd' : '#ffd056';
            g.font = mode === 7 ? '24px Consolas, monospace' : 'bold 20px Consolas, monospace';
            g.textBaseline = 'middle';
            g.textAlign = 'left';
            const radarFail = video === 'WX' && !panel.test &&
              (panel.off || (!this.layers.visible && ['ERROR','IMAGE ERROR','UNAVAILABLE','STALE'].includes(st)));
            const label = radarFail ? 'RDR FAIL' : video==='WX'&&panel.test?panel.label:this.layers.visible
              ? video === 'WX'
                ? panel.label + (panel.ground?' MSL':'   ' + wxMap.degrees + ' DEG')
                : mode === 7
                  ? 'TERR MSL'
                  : this.layers.groundTerrain ? 'TAWS RWY' : 'TAWS'
              : video === 'OFF'
                ? 'RDR OFF'
                : (video === 'WX' ? panel.label : video) +
                  ' ' +
                  (st === 'LOADING' || st === 'BINDING' ? 'WAIT' : st || 'WAIT');
            if (mode === 7) {
              g.lineWidth = 4;
              g.strokeStyle = '#010308';
              g.strokeText(label, 25, 728);
            }
            if (mode === 2 && radarFail) {
              g.fillStyle = '#ffd056';
              g.fillText(label, 505, 29);
            } else if (mode === 2 && video === 'TERR' && this.layers.visible) {
              g.fillStyle = '#65e7ff';
              g.font = 'bold 23px Consolas, monospace';
              g.fillText(label, 508, 29);
            } else g.fillText(label, 25, mode === 7 ? 728 : centered ? 672 : 593);
          }
        } else if (mode >= 3 && mode <= 6) {
          rrSystems(g, mode, read, this.timers);
        } else throw Error('MODE');
        const beacon=read('L:RR17_'+side+'_BCN','number');
        if ((map&&beacon!==1&&beacon!==3) || mode === 8) {
          const frame = this.readTraffic(read, now);
          if (mode === 8 && frame.status === 'LIVE') {
            g.font = 'bold 22px Consolas, monospace';
            g.fillStyle = '#56dfff';
            g.textAlign = 'right';
            g.fillText('TA/RA', 750, 730);
          }
          drawTraffic(g, mode, read, side, frame);
        }
        }
        rrAdjust(this, device, read, g);
        this.mode = mode;
        this.error = null;
      } catch (e) {
        this.error = String(e);
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.fillStyle = '#010308';
        g.fillRect(0, 0, 1024, 1024);
        g.fillStyle = '#ffcc45';
        g.font = 'bold 32px monospace';
        g.textAlign = 'center';
        g.fillText('MFD ' + device + '  DATA UNAVAILABLE', 512, 475);
      } finally {
        g.restore();
      }
      next.style.visibility = 'visible';
      if (swap) prev.style.visibility = 'hidden';
      if (!alternate) next.style.opacity = next.style.opacity === '1' ? '0.999' : '1';
      this.canvas = next;
      this.g = g;
      this.rrReport(this.error ? -1 : mode + 1, now);
    }
  }
  registerInstrument('rr17-d1-mfd' + device + '-element', RR17MFD);
}
