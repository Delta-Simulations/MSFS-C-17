// Delta 4.7.0 cockpit profile. Match the installed MCK legends in the A1 screenshot.
export function decodeEvent(e: unknown) {
  if (typeof e !== 'string') return null;
  let m = /^RR17_([1-4])_(L[1-6]|R[1-6]|PREVPAGE|NEXTPAGE|IDX|COMM|INDEX|SKE|MSG)$/.exec(e);
  if (m) return { head: +m[1], key: m[2] };
  m = /^RR17_MCP_([12])_(CDI|CRS1|CRS2|FPL|PFP|DATA|NVAD|ARPT|DCLT)$/.exec(e);
  if (m) return { seat: +m[1], mcp: true, key: m[2] };
  m = /^B747_8_FMC_([12])_BTN_([A-Z0-9]+(?:_Long)?)$/.exec(e);
  if (!m) return null;
  const key = m[2];
  if (/^(?:[LR][1-6]|PREVPAGE|NEXTPAGE)$/.test(key)) return { head: +m[1], key };
  const mapped = {
    INIT: 'INIT',
    HOLD: 'HOLD',
    DEPARR: 'AD',
    RTE: 'FPL',
    VNAV: 'VNAV',
    FIX: 'DIRECT',
    LEGS: 'LEGS',
    MENU: 'IDX',
    FMCCOMM: 'COMM',
    PROG: 'PROG',
    EXEC: 'EXEC',
    NAVRAD: 'NAV',
    CLR: 'CLR',
    CLR_Long: 'CLEAR',
    DOT: '.',
    SP: 'SPACE',
    DEL: 'DELETE',
    DIV: '/',
    PLUSMINUS: 'SIGN',
  }[key];
  if (!mapped && !/^[A-Z0-9]$/.test(key)) return null;
  return { seat: +m[1], key: mapped || key };
}
