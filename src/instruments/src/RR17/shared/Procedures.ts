export function rrProcSpec(raw: string, from: string, to: string, dep?: string, arr?: string) {
  if (typeof raw !== 'string' || raw.length > 250) return null;
  const w = raw.trim().toUpperCase().split(/\s+/);
  if (w[0] === from) w.shift();
  if (w[w.length - 1] === to) w.pop();
  const name = /^[A-Z][A-Z0-9]{1,6}[0-9][A-Z]?$/;
  const sid = w.length > 1 && name.test(w[0]) && w[1] !== 'DCT' ? w.shift() : '';
  const star = w.length > 1 && name.test(w[w.length - 1]) && w[w.length - 2] !== 'DCT' ? w.pop() : '';
  if (w[0] === 'DCT') w.shift();
  if (w[w.length - 1] === 'DCT') w.pop();
  if (w.length < 1 || w.length > 15 || w.length % 2 !== 1) return null;
  const fixes: string[] = [];
  for (let i = 0; i < w.length; i++) {
    if (i % 2) {
      if (w[i] !== 'DCT') return null;
    } else if (/^[A-Z0-9]{2,7}$/.test(w[i]) && w[i] !== 'DCT' && fixes.indexOf(w[i]) < 0) fixes.push(w[i]);
    else return null;
  }
  function rwy(s) {
    const v = String(s || '')
      .toUpperCase()
      .replace(/^RWY?/, '');
    return /^(0?[1-9]|[12][0-9]|3[0-6])[LCR]?$/.test(v) ? v.replace(/^([1-9])([LCR]?)$/, '0$1$2') : '';
  }
  if ((dep && !rwy(dep)) || (arr && !rwy(arr))) return null;
  return { sid, star, fixes, dep: rwy(dep), arr: rwy(arr) };
}
