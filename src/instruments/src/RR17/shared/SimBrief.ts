import { rrProcSpec, MAX_ROUTE_LENGTH } from './Procedures';
export interface ImportLeg {
  id: string;
  via: string;
  hint?: { lat: number; lon: number; type: string };
}

const MAX_LOG = 500;
const MAX_DRAFT_LEGS = 158;
const MAX_PACKET = 65536;
const inlet = (v) => (typeof v === 'string' ? v.trim().toUpperCase() : '');
const present = (v) => (typeof v === 'string' ? !!v.trim() && !/^(NONE|0)$/i.test(v.trim()) : !!v);

function rrTransferProc(x) {
  if (!x) return null;
  let words = x.words;
  // A previous EFB can leave an explicit DCT-only procedure record in storage.
  // Convert its fields once. No procedure roles are inferred from the identifiers.
  if (
    words === undefined &&
    Array.isArray(x.fixes) &&
    x.fixes.length &&
    [x.sid, x.star].every((v) => typeof v === 'string' && /^[A-Z0-9]{0,8}$/.test(v)) &&
    x.fixes.every((v) => typeof v === 'string' && /^[A-Z0-9]{1,7}$/.test(v))
  ) {
    words = [x.sid, ...x.fixes.join(' DCT ').split(' '), x.star].filter(Boolean);
  }
  if (!Array.isArray(words) || !words.every((w) => typeof w === 'string')) return null;
  const spec = rrProcSpec(words.join(' '), '', '', x.dep, x.arr);
  if (
    !spec ||
    spec.dep !== x.dep ||
    spec.arr !== x.arr ||
    spec.words.length !== words.length ||
    spec.words.some((w, i) => w !== words[i])
  )
    return null;
  return spec;
}

function rrOnly(data) {
  const bad = () => {
    throw Error('CHECK PREVIEW');
  };
  if (
    !data ||
    data.schema !== 2 ||
    !Number.isSafeInteger(data.time) ||
    data.time > Date.now() + 5000 ||
    Date.now() - data.time > 1800000 ||
    !Array.isArray(data.points) ||
    data.points.length < 2 ||
    data.points.length > MAX_LOG + 2
  )
    bad();
  const proc = data.reason ? null : rrTransferProc(data.proc);
  const { labels, types } = data;
  if (
    labels != null &&
    (!Array.isArray(labels) ||
      labels.length !== data.points.length ||
      labels.some((v) => typeof v !== 'string' || !/^[A-Z0-9]{0,8}$/.test(v)))
  )
    bad();
  if (
    types != null &&
    (!Array.isArray(types) ||
      types.length !== data.points.length ||
      types.some((v) => !['', 'W', 'V', 'N', 'A'].includes(v)))
  )
    bad();
  const points = data.points.map((p, i) => {
    if (!Array.isArray(p) || p.length !== 4) bad();
    const [id, lat, lon, direct] = p;
    const end = i === 0 || i === data.points.length - 1;
    const missing = lat === null && lon === null;
    if (
      typeof id !== 'string' ||
      !(end ? /^[A-Z][A-Z0-9]{3}$/ : /^[A-Z0-9]{1,7}$/).test(id) ||
      (!missing &&
        (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)) ||
      ![0, 1].includes(direct) ||
      (direct && end)
    )
      bad();
    const label = labels && labels[i];
    const via = !i
      ? 'DEP'
      : end
        ? 'ARR'
        : direct
          ? 'DCT'
          : label && label !== 'DCT'
            ? label
            : proc
              ? 'CHECK'
              : 'GAP';
    return { id, lat, lon, via, type: types ? types[i] : '' };
  });
  if (points[0].id === points[points.length - 1].id) bad();
  return {
    time: data.time,
    only: true,
    reason: proc
      ? ''
      : [
            'APPROACH',
            'CHECK SID STAR',
            'NAVLOG GAP',
            'ROUTE FORMAT',
            'UNSUPPORTED FIX',
            'FIX GAP',
            'CHECK DIRECT',
            'NO NAVLOG',
            'CHECK DEST',
            'ROUTE TOO LONG',
            'EMPTY ROUTE',
            'CHECK FIX DATA',
          ].includes(data.reason)
        ? data.reason
        : 'CHECK TRANSFER',
    proc,
    plan: { preview: true, from: points[0].id, to: points[points.length - 1].id, legs: points },
  };
}

type LogPoint = [string, number | null, number | null, number];
function logPosition(f): [number | null, number | null] {
  function coordinate(x) {
    if (x == null || x === '') return null;
    if (typeof x === 'number') return x;
    if (typeof x === 'string' && /^-?[0-9]+(?:[.][0-9]+)?$/.test(x.trim())) return Number(x);
    return NaN;
  }
  const lat = coordinate(f.pos_lat),
    lon = coordinate(f.pos_long);
  if (lat === null && lon === null) return [null, null];
  if (
    lat === null ||
    lon === null ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    Math.abs(lat) > 90 ||
    Math.abs(lon) > 180
  )
    throw Error('CHECK FIX DATA');
  return [lat, lon];
}
export function rrRouteTools(host) {
  const key = 'RR17.C2.REVIEW.1';
  const code = (s, re) =>
    typeof s === 'string' && re.test(s.trim().toUpperCase()) ? s.trim().toUpperCase() : '';
  const apt = (s) => code(s, /^[A-Z][A-Z0-9]{3}$/),
    fix = (s) => code(s, /^[A-Z0-9]{2,7}$/);
  function bad(m: string): never {
    throw Error(m);
  }
  function validate(p) {
    if (
      !p ||
      !apt(p.from) ||
      !apt(p.to) ||
      p.from === p.to ||
      !Array.isArray(p.legs) ||
      p.legs.length > MAX_DRAFT_LEGS
    )
      bad('CHECK ROUTE');
    const legs: ImportLeg[] = [];
    for (let a of p.legs) {
      if (
        !a ||
        !fix(a.id) ||
        (a.via && !code(a.via, /^[A-Z0-9]{1,7}$/)) ||
        (!legs.length && a.via) ||
        (legs.length && legs[legs.length - 1].id === fix(a.id))
      )
        bad('CHECK LEGS');
      const leg: ImportLeg = { id: fix(a.id), via: a.via || '' };
      if (a.hint != null) {
        const h = a.hint;
        if (
          !Number.isFinite(h.lat) ||
          !Number.isFinite(h.lon) ||
          Math.abs(h.lat) > 90 ||
          Math.abs(h.lon) > 180 ||
          !['V', 'N', 'W', 'A', ''].includes(h.type)
        )
          bad('CHECK FIX DATA');
        leg.hint = { lat: h.lat, lon: h.lon, type: h.type };
      }
      legs.push(leg);
    }
    if (apt(p.from) === apt(p.to)) bad('CHECK ROUTE');
    return { from: apt(p.from), to: apt(p.to), legs };
  }
  function decode(data) {
    const o = data && data.origin,
      d = data && data.destination,
      g = data && data.general;
    if (!o || !d || !g || !apt(o.icao_code) || !apt(d.icao_code) || typeof g.route !== 'string')
      bad('CHECK OFP');
    const from = apt(o.icao_code),
      to = apt(d.icao_code);
    const raw = g.route.trim().toUpperCase().replace(/\s+/g, ' ');
    if (from === to || raw.length > MAX_ROUTE_LENGTH || /[^A-Z0-9 /.+_-]/.test(raw)) bad('CHECK ROUTE');
    const spec = rrProcSpec(raw, from, to, o.plan_rwy, d.plan_rwy);
    const words = spec ? spec.words : [];
    const warnings: string[] = [];
    const warn = (message: string) => {
      if (!warnings.includes(message)) warnings.push(message);
    };
    if (!raw) warn('EMPTY ROUTE');
    if (!spec) warn('ROUTE FORMAT');
    if (present(g.approach) || present(d.approach)) warn('APPROACH');
    const procedureNames = [g.sid, o.sid, g.star, d.star].filter(present);
    if (procedureNames.some((v) => !words.includes(inlet(v)))) warn('CHECK SID STAR');

    // The OFP route is authoritative. The log can provide position and facility
    // hints but can omit an exit or include every point on an airway.
    const navlog = data.navlog && data.navlog.fix;
    const points = navlog == null ? [] : Array.isArray(navlog) ? navlog : [navlog];
    if (points.length > MAX_LOG) bad('CHECK NAVLOG');
    const log: LogPoint[] = [[from, ...logPosition(o), 0]];
    const labels: string[] = [''],
      types: string[] = ['A'];
    let destination = false,
      direct = procedureNames.length === 0;
    for (const item of points) {
      if (!item || typeof item.ident !== 'string') {
        warn('FIX GAP');
        continue;
      }
      const id = inlet(item.ident),
        type = inlet(item.type),
        via = inlet(item.via_airway);
      if (id === from && log.length === 1) continue;
      if (id === to && !destination) {
        destination = true;
        continue;
      }
      if (destination) {
        warn('CHECK DEST');
        continue;
      }
      if (
        !words.includes(id) &&
        (id === 'TOD' || id === 'TOC') &&
        ['LTLG', 'PSEUDO', 'MISC', 'WPT', ''].includes(type)
      )
        continue;
      if (['RWY', 'RUNWAY', 'SID', 'STAR'].includes(type)) {
        direct = false;
        continue;
      }
      if (
        !/^[A-Z0-9]{1,7}$/.test(id) ||
        (type === 'APT' && !apt(id)) ||
        !['WPT', 'VOR', 'NDB', 'FIX', 'INT', 'DME', 'VOR/DME', 'VORDME', 'APT', ''].includes(type)
      ) {
        warn('UNSUPPORTED FIX');
        continue;
      }
      if (via !== 'DCT' || String(item.is_sid_star) === '1') direct = false;
      const kind = ['VOR', 'VORDME', 'VOR/DME', 'DME'].includes(type)
        ? 'V'
        : type === 'NDB'
          ? 'N'
          : type === 'APT'
            ? 'A'
            : '';
      labels.push(via !== 'DCT' && words.includes(via) ? via : '');
      types.push(kind);
      log.push([id, ...logPosition(item), via === 'DCT' ? 1 : 0]);
    }
    log.push([to, ...logPosition(d), 0]);
    labels.push('');
    types.push('A');

    // Keep the existing draft transfer for positively identified direct legs.
    // Any additional route word (including an airway) goes through the CDU
    // database, even if the log is missing all the intermediate waypoints.
    const ids = words.filter((w) => w !== 'DCT'),
      fixes = log.slice(1, -1);
    let plan: ReturnType<typeof validate> | null = null;
    if (
      !warnings.length &&
      direct &&
      fixes.length <= MAX_DRAFT_LEGS &&
      fixes.length === ids.length &&
      !words.some((w, i) => w === 'DCT' && i && words[i - 1] === 'DCT') &&
      (fixes.length > 0 || (words.length === 1 && words[0] === 'DCT')) &&
      fixes.every(([id], i) => id === ids[i] && fix(id) && (!i || id !== ids[i - 1]))
    ) {
      const legs: ImportLeg[] = fixes.map(([id, lat, lon], i) => {
        const leg: ImportLeg = { id, via: '' };
        if (lat !== null && lon !== null) leg.hint = { lat, lon, type: types[i + 1] };
        return leg;
      });
      plan = validate({ from, to, legs });
    }
    const reason = warnings[0] || '';
    return {
      reason,
      proc: reason || plan ? null : spec,
      log: plan ? null : log,
      labels: plan ? undefined : labels,
      types: plan ? undefined : types,
      from,
      to,
      plan,
      warnings,
      route: raw,
      cycle: code(data.params && data.params.airac, /^\d{4}$/) || '----',
    };
  }
  async function fetchOFP(user) {
    if (!/^[1-9][0-9]{0,9}$/.test(user)) bad('CHECK PILOT ID');
    let timer;
    const controller = typeof host.AbortController === 'function' ? new host.AbortController() : null;
    try {
      const req = async () => {
        const options: RequestInit = {
          method: 'GET',
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
        };
        if (controller) options.signal = controller.signal;
        const res = await host.fetch(
          'https://www.simbrief.com/api/xml.fetcher.php?userid=' + user + '&json=1&stamp=' + Date.now(),
          options
        );
        if (!res.ok) bad(res.status === 400 || res.status === 404 ? 'NO OFP FOUND' : 'SIMBRIEF OFFLINE');
        const body = await res.text();
        if (body.length > 6000000) bad('OFP TOO LARGE');
        return decode(JSON.parse(body));
      };
      return await Promise.race([
        req(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            if (controller) controller.abort();
            reject(Error('REQUEST TIMEOUT'));
          }, 15000);
        }),
      ]);
    } catch (e) {
      bad(/^[A-Z ]{1,22}$/.test(e.message) ? e.message : 'SIMBRIEF OFFLINE');
    } finally {
      clearTimeout(timer);
    }
  }
  function read() {
    if (typeof host.GetStoredData !== 'function') bad('NO TABLET LINK');
    const s = host.GetStoredData(key);
    if (!s) bad('NO TABLET DRAFT');
    if (typeof s !== 'string' || s.length > MAX_PACKET) bad('CHECK TRANSFER');
    let obj;
    try {
      obj = JSON.parse(s);
    } catch (e) {
      bad('CHECK TRANSFER');
    }
    if (obj && obj.schema === 2) return rrOnly(obj);
    if (
      !obj ||
      obj.schema !== 1 ||
      !Number.isSafeInteger(obj.time) ||
      obj.time > Date.now() + 5000 ||
      Date.now() - obj.time > 30 * 60000
    )
      bad('DRAFT EXPIRED');
    return { time: obj.time, plan: validate(obj.plan) };
  }
  function publish(preview) {
    if (preview && !preview.plan && preview.log) {
      const packet = {
        schema: 2,
        time: Date.now(),
        points: preview.log,
        labels: preview.labels,
        types: preview.types,
        reason: preview.reason,
        proc: preview.proc || null,
      };
      const expected = rrOnly(packet);
      if (typeof host.SetStoredData !== 'function') bad('NO TABLET LINK');
      const encoded = JSON.stringify(packet);
      if (encoded.length > MAX_PACKET) bad('ROUTE TOO LONG');
      host.SetStoredData(key, encoded);
      if (JSON.stringify(read()) !== JSON.stringify(expected)) bad('CHECK PREVIEW');
      return;
    }
    if (!preview || !preview.plan || preview.warnings.length) bad('CHECK ROUTE');
    if (typeof host.SetStoredData !== 'function') bad('NO TABLET LINK');
    const data = { schema: 1, time: Date.now(), plan: validate(preview.plan) };
    host.SetStoredData(key, JSON.stringify(data));
    if (JSON.stringify(read()) !== JSON.stringify({ time: data.time, plan: data.plan }))
      bad('CHECK TRANSFER');
  }
  function clear() {
    if (typeof host.SetStoredData !== 'function') bad('NO TABLET LINK');
    host.SetStoredData(key, '');
    if (host.GetStoredData(key)) bad('CHECK TRANSFER');
  }
  return { read, publish, clear, fetchOFP, decode, validate };
}
