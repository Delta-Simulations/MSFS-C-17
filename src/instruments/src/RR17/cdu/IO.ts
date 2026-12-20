// MSFS-only boundary. No files, external requests, COM transmit, ATC filing or EFB writes.
export const timeout = (p, ms) =>
  new Promise<any>((ok, fail) => {
    const id = setTimeout(() => fail(Error('NO READBACK')), ms);
    Promise.resolve(p).then(
      (x) => {
        clearTimeout(id);
        ok(x);
      },
      (e) => {
        clearTimeout(id);
        fail(e);
      }
    );
  });
export function createIO(sim: SimApi) {
  const read = (n, u = 'number') => {
    try {
      const value = sim.GetSimVarValue(n, u),
        v = typeof value === 'boolean' ? +value : value;
      return u === 'string'
        ? typeof v === 'string'
          ? v.trim().toUpperCase()
          : ''
        : Number.isFinite(v)
          ? v
          : null;
    } catch (_) {
      return u === 'string' ? '' : null;
    }
  };
  const yes = (n) => read(n, 'Bool') === 1;
  const put = (n, u, v) => timeout(sim.SetSimVarValue(n, u, v), 1800);
  function powered(i) {
    const loc = ['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'][i - 1];
    return (
      !!loc &&
      yes('CIRCUIT ON:' + (69 + i)) &&
      yes('L:C17_Cpit_Pacs') &&
      read('L:C17_DU_' + loc + '_BRT', 'enum') > 0
    );
  }
  function radio(n) {
    if (
      ![1, 2].includes(n) ||
      !yes('CIRCUIT ON:' + (n === 1 ? 52 : 54)) ||
      read('COM STATUS:' + n, 'Enum') !== 0
    )
      return null;
    const active = read('COM ACTIVE FREQUENCY:' + n, 'Hz'),
      stby = read('COM STANDBY FREQUENCY:' + n, 'Hz'),
      spacing = read('COM SPACING MODE:' + n, 'Enum');
    if (![active, stby].every((x) => x >= 118000000 && x <= 136990000)) return null;
    return { active: Math.round(active), stby: Math.round(stby), spacing };
  }
  async function command(head, n, swap, entry) {
    const before = radio(n);
    if (!powered(head) || !before) throw Error('COM UNAVAILABLE');
    let want = before.active;
    if (!swap) {
      if (!/^\d{3}\.?\d{3}$/.test(entry)) throw Error('ENTER XXX.XXX');
      const ch = Number(entry.replace('.', ''));
      if (ch < 118000 || ch > 136990 || ![0, 5, 10, 15].includes(ch % 25)) throw Error('BAD CHANNEL');
      if (ch % 25 !== 0 && before.spacing !== 1) throw Error('CHECK SPACING');
      want = ch * 1000;
    }
    if (before.stby === want) return 'NO CHANGE';
    const event = swap
      ? n === 1
        ? 'COM_STBY_RADIO_SWAP'
        : 'COM2_RADIO_SWAP'
      : n === 1
        ? 'COM_STBY_RADIO_SET_HZ'
        : 'COM2_STBY_RADIO_SET_HZ';
    await put('K:' + event, swap ? 'number' : 'Hz', swap ? 0 : want);
    for (let i = 0; i < 18; i++) {
      if (!powered(head)) throw Error('NO POWER');
      const after = radio(n);
      if (after && after.stby === want && after.active === (swap ? before.stby : before.active))
        return 'COM ' + n + ' CONFIRMED';
      await new Promise((r) => setTimeout(r, 55));
    }
    throw Error('COM UNCONFIRMED');
  }
  return { read, yes, put, powered, radio, command };
}
// Optional resources never block instrument registration. All URLs are local MSFS assets.
