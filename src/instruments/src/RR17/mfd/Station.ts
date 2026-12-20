import type { Coordinates, DisplayRoute, Side, SimRead } from '../shared/Types';
import type { TrafficFrame } from '../shared/TrafficLink';
import { scope } from './Cockpit';
import { rrProject } from './Projection';
import { drawTraffic } from './Traffic';

const white = '#f3f6ff',
  green = '#54ff68',
  cyan = '#65e7ff',
  yellow = '#ffe334',
  magenta = '#ff52e6';
const rad = Math.PI / 180;
const delta = (deg: number) => ((deg + 540) % 360) - 180;
const valid = (p: Coordinates) =>
  Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;

// TO 1C-17A-1 Fig 1-262. The simulator supplies navigation and TCAS,
// but no decoded SKE slots, reference aircraft, guidance or commands.
// Don't treat ordinary traffic as formation members.
export function rrStation(
  g: CanvasRenderingContext2D,
  read: SimRead,
  side: Side,
  route: DisplayRoute = { points: [] },
  frame?: TrafficFrame
) {
  const tf = scope(read, side);
  const key = 'L:RR17_' + side + '_';
  const origin = { lat: read('PLANE LATITUDE', 'degrees'), lon: read('PLANE LONGITUDE', 'degrees') };
  const trueH = read('PLANE HEADING DEGREES TRUE', 'degrees');
  const magnetic = read('PLANE HEADING DEGREES MAGNETIC', 'degrees');
  const reference = read(key + 'HDG_REF', 'number');
  const useTrue = reference === 1 && Number.isFinite(trueH);
  const heading = useTrue ? trueH : magnetic;
  const canProject = valid(origin) && Number.isFinite(trueH);
  const ground = frame?.status === 'GROUND' || !!read('SIM ON GROUND', 'Bool');
  const plan = !!read(key + 'PPI_PLN', 'bool');
  const showLegs = plan && canProject && route.state === 2 && route.points.length > 1;
  const live = frame?.status === 'LIVE' && canProject && !ground;

  g.save();
  g.lineWidth = 2;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  function text(s: string, x: number, y: number, color = white, px = 22) {
    g.fillStyle = color;
    g.font = 'bold ' + px + 'px Consolas, monospace';
    g.fillText(s, x, y);
  }
  function line(x: number, y: number, u: number, v: number, color = white) {
    g.strokeStyle = color;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(u, v);
    g.stroke();
  }

  g.save();
  g.beginPath();
  g.rect(12, 75, 776, 615);
  g.clip();
  g.strokeStyle = white;
  g.setLineDash([16, 11]);
  for (let i = 1; i <= 4; i++) {
    const r = (tf.r * i) / 4;
    g.beginPath();
    g.arc(400, tf.y, r, 0, 2 * Math.PI);
    g.stroke();
    const x = 400 - r * (tf.pos === 0 ? 0.6 : 0.5),
      y = tf.y + (tf.pos === 0 ? -1 : 1) * r * (tf.pos === 0 ? 0.8 : Math.sqrt(0.75));
    g.fillStyle = '#010308';
    g.fillRect(x - 17, y - 11, 34, 22);
    text(String(tf.interval * i), x, y, white, 19);
  }
  g.setLineDash([]);

  // Only the primary leg lines are shown on this PPI. Preserve route
  // discontinuities and suppress any off-scale antipodal joins.
  if (showLegs) {
    const scale = tf.r / tf.range;
    g.save();
    g.beginPath();
    g.arc(400, tf.y, tf.r, 0, 2 * Math.PI);
    g.clip();
    g.strokeStyle = magenta;
    g.lineWidth = 3;
    g.beginPath();
    let prev: [number, number] | undefined;
    const path: ((Coordinates & { gap?: boolean }) | null)[] = route.samples || route.points;
    for (const p of path) {
      if (!p || !valid(p)) {
        prev = undefined;
        continue;
      }
      const next = rrProject(origin, p, trueH);
      if (prev && !p.gap && Math.hypot(next[0] - prev[0], next[1] - prev[1]) < 10800) {
        g.moveTo(400 + prev[0] * scale, tf.y + prev[1] * scale);
        g.lineTo(400 + next[0] * scale, tf.y + next[1] * scale);
      }
      prev = next;
    }
    g.stroke();
    g.restore();
  }
  g.restore();
  g.setLineDash([]);
  line(400, tf.y - 24, 400, tf.y + 24);
  line(379, tf.y, 421, tf.y);
  line(391, tf.y + 15, 409, tf.y + 15);

  // The aft view has no forward arc. Keep the numeric heading above the cross.
  const r = tf.r,
    cy = tf.y;
  const span = (tf.pos === 1 ? 60 : 34) * rad;
  if (tf.pos !== 2) {
    g.strokeStyle = white;
    g.beginPath();
    g.arc(400, cy, r, -Math.PI / 2 - span, -Math.PI / 2 + span);
    g.stroke();
    if (Number.isFinite(heading)) {
      for (let angle = 0; angle < 360; angle += 5) {
        const a = delta(angle - heading) * rad;
        if (Math.abs(a) > span) continue;
        const x = Math.sin(a),
          y = -Math.cos(a);
        const tick = angle % 10 === 0 ? 19 : 10;
        line(400 + r * x, cy + r * y, 400 + (r - tick) * x, cy + (r - tick) * y);
        if (angle % 30 === 0) {
          const label = angle % 90 === 0 ? 'NESW'[angle / 90] : ('0' + angle / 10).slice(-2);
          text(label, 400 + (r - 41) * x, cy + (r - 41) * y, white, 23);
        }
      }
    }
    line(400, 56, 400, cy - r + 7);
  }
  g.strokeRect(349, 14, 102, 42);
  text(
    Number.isFinite(heading) ? ('00' + (Math.round(heading) % 360 || 360)).slice(-3) : '---',
    400,
    36,
    green,
    35
  );
  text(useTrue ? 'T' : 'M', 475, 39, white, 24);
  if (reference === 2 || (reference === 1 && !useTrue))
    text(reference === 2 ? 'NO GRID' : 'NO TRUE', 270, 39, yellow, 18);
  if (plan) text(showLegs ? 'PLN' : 'NO PLAN', 95, 39, showLegs ? magenta : yellow);

  text('NO SKE DATA', 673, 37, yellow, 25);
  text(
    ground ? 'TCAS STBY' : !canProject ? 'TFC POS' : live ? 'TCAS TA/RA' : 'TFC WAIT',
    679,
    72,
    live ? cyan : yellow,
    21
  );
  text(tf.interval + ' KFT/DIV', 672, 720);
  const gs = read('GROUND VELOCITY', 'knots');
  const track = read('GPS GROUND MAGNETIC TRACK', 'degrees');
  const da =
    gs > 2 && Number.isFinite(track) && Number.isFinite(magnetic) ? Math.round(delta(track - magnetic)) : NaN;
  g.textAlign = 'left';
  text(
    'DA ' + (Number.isFinite(da) ? Math.abs(da) + (da < 0 ? 'L' : da > 0 ? 'R' : '') : '---'),
    40,
    676,
    green
  );
  text('GS ' + (Number.isFinite(gs) && gs >= 0 ? Math.round(gs) : '---'), 40, 710, green, 25);
  if (!ground && Number.isFinite(trueH)) {
    const speed = read('AMBIENT WIND VELOCITY', 'knots'),
      from = read('AMBIENT WIND DIRECTION', 'degrees');
    if (Number.isFinite(speed) && speed >= 4 && Number.isFinite(from) && from >= 0 && from <= 360) {
      const wind = (from - trueH) * rad;
      const component = (v: number, horizontal: boolean) => {
        if (Math.abs(v) < 4 || Math.abs(v) > 299) return;
        const x = horizontal ? 129 : 49,
          y = 642;
        g.fillStyle = '#010308';
        g.fillRect(x - 13, y - 13, 71, 26);
        const u = horizontal ? Math.sign(v) : 0,
          w = horizontal ? 0 : Math.sign(v);
        line(x - 10 * u, y - 10 * w, x + 10 * u, y + 10 * w, green);
        for (const k of [-7, 7]) line(x + 10 * u, y + 10 * w, x + 3 * u + k * w, y + 3 * w + k * u, green);
        text(String(Math.round(Math.abs(v))), x + 17, y, green);
      };
      component(speed * Math.cos(wind), false);
      component(-speed * Math.sin(wind), true);
    }
  }
  g.restore();

  // Reuse the traffic scope projection, alert priority and command handling.
  if (live && frame) drawTraffic(g, 8, read, side, frame);
}
