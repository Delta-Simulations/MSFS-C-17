export function readFms(io, cache) {
  const get = (k) => io.read('L:RR17_D1_5_' + k, 'number'),
    stamp = (k) => get(k + 'HI') * 1000000 + get(k === 'CDU_' ? 'CDU_LO' : k);
  const id = stamp('SERIAL'),
    age = Date.now() - stamp('BEAT');
  const valid = () =>
    id > 0 &&
    get('STATE') === 2 &&
    get('CDU_VALID') === 2 &&
    stamp('CDU_') === id &&
    stamp('COMMIT') === id &&
    stamp('SERIAL') === id;
  if (age > 6000 || age < -5000 || !valid()) return null;
  if (cache && cache.serial === id && (cache.revision || 0) === (get('CDU_REV') || 0)) return cache;
  const size = get('CDU_SIZE');
  if (!Number.isInteger(size) || size < 10 || size > 16384) return null;
  let raw = '';
  for (let i = 0; i < size; i += 4) {
    const v = get('CDU_D' + i / 4);
    if (!Number.isInteger(v) || v < 0 || v >= 268435456) return null;
    raw += String.fromCharCode(v >> 21, (v >> 14) & 127, (v >> 7) & 127, v & 127);
  }
  if (!valid()) return null;
  try {
    const data = JSON.parse(raw.slice(0, size));
    if (!data.from || !data.to || !Array.isArray(data.legs)) return null;
    data.serial = id;
    return data;
  } catch (_) {
    return null;
  }
}
