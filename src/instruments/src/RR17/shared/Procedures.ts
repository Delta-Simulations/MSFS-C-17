export const MAX_ROUTE_LENGTH = 4096;

// Normalise the OFP text only. The CDU's FacilityLoader determines whether a
// word is a SID, STAR, fix or airway in the current airport/route context.
export function rrProcSpec(raw: string, from: string, to: string, dep?: string, arr?: string) {
  if (typeof raw !== 'string' || raw.length > MAX_ROUTE_LENGTH) return null;
  const words = raw.trim().toUpperCase().split(/\s+/);
  function runway(s?: string) {
    const value = String(s || '')
      .trim()
      .toUpperCase()
      .replace(/^RWY?/, '');
    return /^(0?[1-9]|[12][0-9]|3[0-6])[LCR]?$/.test(value)
      ? value.replace(/^([1-9])([LCR]?)$/, '0$1$2')
      : '';
  }
  function airport(first: boolean, expected: string, selected?: string) {
    const planned = runway(selected);
    if (selected && !planned) return null;
    const word = words[first ? 0 : words.length - 1] || '';
    if (!expected || (word !== expected && !word.startsWith(expected + '/'))) return planned;
    if (first) words.shift();
    else words.pop();
    if (word === expected) return planned;
    const specified = runway(word.slice(expected.length + 1));
    return specified && (!planned || specified === planned) ? specified : null;
  }
  const departure = airport(true, from, dep);
  const arrival = airport(false, to, arr);
  if (
    departure === null ||
    arrival === null ||
    !words.length ||
    words.some((w) => !/^[A-Z0-9]{1,8}$/.test(w))
  )
    return null;
  return { words, dep: departure, arr: arrival };
}
