// Indexed messages shared through RR17_D1_5_VNOTICE. Zero clears a refusal.
export const vnavNotices = [
  '', 'NO FPL', 'CHECK VNAV', 'CHECK NAV', 'CHECK AP', 'AP MODE',
  'LOWER ALT', 'SET ALT', 'NO AT ALT', 'CHECK PATH', 'BELOW PATH',
  'STEEP PATH', 'GP ACTIVE', 'CHECK MOD', 'VNAV OFF', 'PLAN CHG',
];

export function vnavRefusal(message: string) {
  switch (message) {
    case 'CHECK GPS NAV': return 3;
    case 'CHECK AP AIRBORNE': return 4;
    case 'CHECK AP MODE': return 5;
    case 'SET LOWER ALT': return 6;
    case 'SET ALT SEL': return 7;
    case 'NO AT CONSTRAINT': return 8;
    case 'CHECK PATH':
    case 'CHECK GUIDANCE': return 9;
    case 'BELOW PATH': return 10;
    case 'PATH TOO STEEP': return 11;
    case 'GP ACTIVE': return 12;
    case 'CHECK MOD': return 13;
    default: return 2;
  }
}
