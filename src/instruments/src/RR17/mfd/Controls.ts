import type { SimRead } from '../shared/Types';

export type Video = 'OFF' | 'WX' | 'TERR';
// Shared by the native video surface, canvas mask, route and traffic layers.
// Keep MAP registration stable even between radar frames and in clear skies.
export const wxMap = { y: 445, radius: 356, degrees: 120, arc: (2 * Math.PI) / 3 };
export function rrVideo(mode: number, read: SimRead, side: string): Video {
  const key = 'L:RR17_' + side;
  if (mode === 10) return read(key + '_PPI_TERR', 'Bool') ? 'TERR' : 'WX';
  if (mode === 7) return 'TERR'; // The chart stays north-up.
  if (mode !== 2 && mode !== 11) return 'OFF';
  switch (read(key + '_VIDEO', 'number')) {
    case 1:
      return 'OFF';
    case 2:
      return 'WX';
    default:
      return 'TERR';
  }
}

export function rrLevel(device: number, read: SimRead) {
  const key = 'L:RR17_MFD' + device;
  const level = (name: string) => Math.max(-4, Math.min(4, read(key + name, 'number') || 0));
  return { brightness: 1 + 0.16 * level('_BRT'), contrast: 1 + 0.12 * level('_BKGND') };
}

// Apply contrast to the whole instrument, including the native map behind the canvases.
// For runtimes without filter support use a neutral veil and change symbol intensity.
export function rrAdjust(surface: HTMLElement, device: number, read: SimRead, g: CanvasRenderingContext2D) {
  const { brightness, contrast } = rrLevel(device, read);
  if (
    surface.style &&
    typeof CSS !== 'undefined' &&
    CSS.supports &&
    CSS.supports('filter', 'contrast(1.1)')
  ) {
    const value =
      brightness === 1 && contrast === 1
        ? 'none'
        : 'brightness(' + brightness + ') contrast(' + contrast + ')';
    if (surface.style.filter !== value) surface.style.filter = value;
    return;
  }
  if (brightness === 1 && contrast === 1) return;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  if (contrast < 1) {
    g.fillStyle = 'rgba(110,110,110,' + (1 - contrast) * 0.62 + ')';
    g.fillRect(0, 0, 1024, 1024);
  }
  const gain = brightness * Math.max(1, contrast);
  if (gain < 1) {
    g.fillStyle = 'rgba(0,0,0,' + (1 - gain) + ')';
    g.fillRect(0, 0, 1024, 1024);
  } else if (gain > 1) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = Math.min(1, gain - 1);
    g.drawImage(g.canvas, 0, 0);
  }
  g.restore();
}
