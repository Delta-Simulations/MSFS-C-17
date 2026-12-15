// D6. WTLine owns both the active and temporary plans. No automatic AP engagement.
// GPS override makes GPS GROUND SPEED and GPS GROUND TRUE TRACK outputs.
// Use the simulator's world velocity for the LNAV input, including in a crosswind.
export function rrGroundMotion(
  east: number,
  north: number,
  heading: number
): { gs: number; track: number } | null {
  if (!Number.isFinite(east) || !Number.isFinite(north)) return null;
  const gs = Math.hypot(east, north);
  const track = gs < 0.5 ? heading : ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
  return Number.isFinite(track) ? { gs, track } : null;
}
