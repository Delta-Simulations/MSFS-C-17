import type { Side, SimRead } from '../shared/Types';
import type { TrafficFrame, TrafficTarget } from '../shared/TrafficLink';
import { scope } from './Cockpit';
import { rrProject } from './Projection';
import { rrVideo, wxMap } from './Controls';

const cyan = '#65e7ff',
  amber = '#ffcc35',
  red = '#ff4444',
  black = '#010308';

function symbol(g: CanvasRenderingContext2D, target: TrafficTarget, x: number, y: number, forward: boolean) {
  const level = target.level;
  const color = level === 3 ? red : level === 2 ? amber : forward ? '#f3f6ff' : cyan;
  g.save();
  g.translate(x, y);
  g.beginPath();
  if (level === 3) g.rect(-10, -10, 20, 20);
  else if (level === 2) g.arc(0, 0, 10, 0, Math.PI * 2);
  else {
    g.moveTo(0, -11);
    g.lineTo(9, 0);
    g.lineTo(0, 11);
    g.lineTo(-9, 0);
    g.closePath();
  }
  g.strokeStyle = black;
  g.lineWidth = 5;
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = 2.5;
  g.stroke();
  g.fillStyle = color;
  if (level !== 0) g.fill();
  // The arrow denotes the other aircraft's reported vertical trend, independently of its alert.
  if (Math.abs(target.verticalSpeed) >= 500) {
    const up = target.verticalSpeed > 0 ? -1 : 1;
    g.beginPath();
    g.moveTo(18, -10 * up);
    g.lineTo(18, 10 * up);
    g.lineTo(13, 4 * up);
    g.moveTo(18, 10 * up);
    g.lineTo(23, 4 * up);
    g.strokeStyle = black;
    g.lineWidth = 5;
    g.stroke();
    g.strokeStyle = color;
    g.lineWidth = 2.5;
    g.stroke();
  }
  const value = Math.round(Math.abs(target.altitude) / 100);
  const label = (target.altitude < 0 ? '-' : '+') + (value < 10 ? '0' : '') + value;
  const dy = target.altitude < 0 ? 28 : -25;
  g.font = 'bold 20px Consolas, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,3,8,0.85)';
  g.fillRect(-7 * label.length, dy - 11, 14 * label.length, 22);
  g.fillStyle = color;
  g.fillText(label, 0, dy);
  g.restore();
}

export function commandText(key: string) {
  return key.replace(/([a-z])([A-Z0-9])/g, '$1 $2').toUpperCase();
}

export function drawTraffic(
  g: CanvasRenderingContext2D,
  mode: number,
  read: SimRead,
  side: Side,
  frame: TrafficFrame
) {
  const centered = mode === 11,
    map = mode === 2 || centered;
  if (!map && mode !== 8) return;
  g.save();
  g.setLineDash([]);
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.font = 'bold 23px Consolas, monospace';
  const pos = { lat: read('PLANE LATITUDE', 'degrees'), lon: read('PLANE LONGITUDE', 'degrees') };
  const heading = read('PLANE HEADING DEGREES TRUE', 'degrees');
  const ground = frame.status === 'GROUND' || !!read('SIM ON GROUND', 'Bool');
  const validPosition =
    [pos.lat, pos.lon, heading].every(Number.isFinite) && Math.abs(pos.lat) <= 90 && Math.abs(pos.lon) <= 180;
  const live = frame.status === 'LIVE' && validPosition;
  if (map || !live || ground) {
    const label = ground
      ? 'TFC STBY'
      : live
        ? 'TCAS TA/RA'
        : frame.status === 'LIVE'
          ? 'TFC POS'
          : 'TFC WAIT';
    g.fillStyle = ground || live ? cyan : amber;
    if (centered) {
      g.textAlign = 'left';
      g.fillText(label, 25, 704);
    } else if (map) {
      g.textAlign = 'right';
      g.fillText(label, 756, 59);
    } else g.fillText(label, 400, 472);
    g.textAlign = 'center';
  }
  if (ground || !live) {
    g.restore();
    return;
  }
  const tf=scope(read,side),aft=mode===2&&read('L:RR17_'+side+'_MAP_POS','number')===2;
  const range = !map?tf.range:[5, 10, 20, 40, 80, 160, 320][read('L:RR17_' + side + '_RANGE', 'enum')] || 20;
  const wx = !aft && mode === 2 && rrVideo(mode, read, side) === 'WX';
  const radius = centered ? 292 : wx ? wxMap.radius : map ? 476 : tf.r,
    cy = centered ? 380 : aft?155:wx ? wxMap.y : map ? 565 : tf.y;
  g.save();
  g.beginPath();
  if(!map)g.rect(12,75,776,615);
  else if(aft)g.rect(15,155,770,476);
  else if (map && !centered) g.rect(15, 90, 770, 541);
  else g.arc(400, cy, radius + 2, 0, Math.PI * 2);
  g.clip();
  // Render the SDK's higher alert levels last, so ordinary traffic cannot obscure them.
  for (const target of frame.targets.slice().sort((a, b) => a.level - b.level)) {
    const [u, v] = rrProject(pos, target, heading);
    if (Math.hypot(u, v) > range) continue;
    symbol(g, target, 400 + (u * radius) / range, cy + (v * radius) / range, mode === 2);
  }
  g.restore();
  const commands = [frame.primary, frame.secondary].filter(Boolean).map(commandText);
  if (commands.length) {
    const y = map ? 115 : 108;
    g.fillStyle = black;
    g.fillRect(177, y - 17, 446, commands.length * 32 + 3);
    g.fillStyle = red;
    g.font = 'bold 24px Consolas, monospace';
    commands.forEach((command, i) => g.fillText('RA  ' + command, 400, y + 32 * i, 438));
  } else if (frame.targets.some((p) => p.level === 2)) {
    g.fillStyle = black;
    g.fillRect(310, 96, 180, 34);
    g.fillStyle = amber;
    g.fillText('TRAFFIC', 400, 113);
  }
  g.restore();
}
