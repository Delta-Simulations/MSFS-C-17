import { rrProcSpec } from './Procedures';
export interface ImportLeg {
  id: string;
  via: string;
  hint?: { lat: number; lon: number; type: string };
}
function rrTransferProc(o) {
  const x = o.proc;
  if (!x || !Array.isArray(x.fixes)) return null;
  const p = rrProcSpec([x.sid, x.fixes.join(' DCT '), x.star].join(' '), '', '', x.dep, x.arr);
  return p &&
    ['sid', 'star', 'dep', 'arr'].every((k) => x[k] === p[k]) &&
    JSON.stringify(x.fixes) === JSON.stringify(p.fixes)
    ? p
    : null;
}
function rrOnly(data) {
  const bad = () => {
    throw Error('CHECK PREVIEW');
  };
  if (
    !data ||
    !(data.schema === 2) ||
    !Number.isSafeInteger(data.time) ||
    data.time > Date.now() + 5000 ||
    Date.now() - data.time > 1800000
  )
    bad();
  if (!Array.isArray(data.points) || data.points.length < 2 || data.points.length > 80) bad();
  const proc = data.reason ? null : rrTransferProc(data);
  // Optional labels preserve the actual inbound segment. They never authorize a leg.
  const labels = data.labels;
  if (
    labels != null &&
    (!Array.isArray(labels) ||
      labels.length !== data.points.length ||
      labels.some((v) => typeof v !== 'string' || !/^[A-Z0-9]{0,7}$/.test(v)))
  )
    bad();
  const points = data.points.map((p, i) => {
    if (!Array.isArray(p) || p.length !== 4) bad();
    const name = p[0],
      lat = p[1],
      lon = p[2],
      direct = p[3];
    if (
      typeof name !== 'string' ||
      !/^[A-Z0-9]{2,7}$/.test(name) ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      Math.abs(lat) > 90 ||
      Math.abs(lon) > 180 ||
      ![0, 1].includes(direct) ||
      (direct && (i === 0 || i === data.points.length - 1))
    )
      bad();
    const label = labels && labels[i];
    const via = !i
      ? 'DEP'
      : i === data.points.length - 1
        ? 'ARR'
        : direct
          ? 'DCT'
          : label && label !== 'DCT'
            ? label
            : 'GAP';
    return { id: name, lat, lon, via };
  });
  if (!/^[A-Z][A-Z0-9]{3}$/.test(points[0].id) || !/^[A-Z][A-Z0-9]{3}$/.test(points[points.length - 1].id))
    bad();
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
          ].includes(data.reason)
        ? data.reason
        : 'CHECK TRANSFER',
    proc,
    plan: { preview: true, from: points[0].id, to: points[points.length - 1].id, legs: points },
  };
}
function rrLog(o, d, fixes, raw, from, to, labels: string[] = []) {
  function pos(id, f, direct) {
    const parse = (x) =>
      typeof x === 'number'
        ? x
        : typeof x === 'string' && /^-?[0-9]+(?:[.][0-9]+)?$/.test(x)
          ? Number(x)
          : NaN;
    const lat = parse(f.pos_lat),
      lon = parse(f.pos_long);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
      return null;
    return [id, lat, lon, direct ? 1 : 0];
  }
  const start = pos(from, o, false),
    end = pos(to, d, false);
  if (!start || !end || from === to) return null;
  const tokens = ' ' + raw.trim().replace(/\s+/g, ' ') + ' ',
    out = [start];
  let prev = '';
  for (const f of fixes) {
    if (!f) {
      prev = '';
      continue;
    }
    const id = String(f.ident || '').toUpperCase(),
      type = String(f.type || '').toUpperCase();
    if ((id === 'TOD' || id === 'TOC') && ['LTLG', 'PSEUDO', 'MISC', 'WPT', ''].includes(type)) continue;
    if (
      id === from ||
      id === to ||
      !/^[A-Z0-9]{2,7}$/.test(id) ||
      !['WPT', 'VOR', 'NDB', 'FIX', 'INT', 'DME', 'VOR/DME', 'VORDME', 'APT'].includes(type)
    ) {
      prev = '';
      continue;
    }
    const direct =
      prev &&
      String(f.via_airway).toUpperCase() === 'DCT' &&
      tokens.includes(' ' + prev + ' DCT ' + id + ' ');
    const p = pos(id, f, direct);
    prev = '';
    if (!p) continue;
    // A named SID, STAR or airway is display metadata, never an implied direct path.
    const via = String(f.via_airway || '')
      .trim()
      .toUpperCase();
    labels.push(
      via !== 'DCT' && /^[A-Z0-9]{1,7}$/.test(via) && tokens.includes(' ' + via + ' ') ? via : ''
    );
    out.push(p);
    prev = id;
  }
  out.push(end);
  labels.unshift('');
  labels.push('');
  return out.length > 2 && out.length <= 80 ? out : null;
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
    if (!p || !apt(p.from) || !apt(p.to) || p.from === p.to || !Array.isArray(p.legs) || p.legs.length > 40)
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
      to = apt(d.icao_code),
      legs: ImportLeg[] = [],
      warnings: string[] = [];
    const warn = (w) => {
      if (!warnings.includes(w)) warnings.push(w);
    };
    const raw = g.route.trim().toUpperCase();
    if (raw.length > 1200 || /[^A-Z0-9 /.+_-]/.test(raw)) bad('CHECK ROUTE');
    if (!raw) warn('EMPTY ROUTE');
    if (
      [g.sid, g.star, g.approach, o.sid, d.star, d.approach].some(
        (s) => typeof s === 'string' && s.trim() && !/^NONE$/i.test(s.trim())
      )
    )
      warn('PROCEDURE GAP');
    let points = data.navlog && data.navlog.fix;
    if (!Array.isArray(points) || points.length > 500) bad('CHECK NAVLOG');
    let fromSeen = false,
      toSeen = false;
    for (let item of points) {
      if (!item || typeof item.ident !== 'string') {
        warn('FIX GAP');
        continue;
      }
      const id = fix(item.ident),
        type = String(item.type || '').toUpperCase(),
        via = code(item.via_airway, /^[A-Z0-9]{1,7}$/);
      const endpoint =
        item === points[points.length - 1] &&
        id === to &&
        type === 'APT' &&
        legs.length > 0 &&
        via === legs[legs.length - 1].id &&
        legs.every((l) => !l.via);
      if ((String(item.is_sid_star) === '1' && !endpoint) || /^(SID|STAR|APPROACH|RUNWAY|RWY)$/.test(type))
        warn('PROCEDURE GAP');
      if (id === from && !legs.length && !fromSeen) {
        fromSeen = true;
        continue;
      }
      if (id === to && !toSeen) {
        toSeen = true;
        continue;
      }
      if (toSeen) {
        warn('CHECK DEST');
        continue;
      }
      if (
        (id === 'TOC' || id === 'TOD') &&
        ['ltlg', 'pseudo', 'misc', 'wpt', ''].includes(type.toLowerCase())
      )
        continue;
      if (
        ['RWY', 'RUNWAY', 'SID', 'STAR'].includes(type) &&
        String(item.is_sid_star) === '1' &&
        raw.split(/\s+/).indexOf(id) < 0
      ) {
        warn('PROCEDURE GAP');
        continue;
      }
      if (
        !id ||
        (type === 'APT' && !apt(id)) ||
        !['WPT', 'VOR', 'NDB', 'FIX', 'INT', 'DME', 'VOR/DME', 'VORDME', 'APT'].includes(type)
      ) {
        warn('UNSUPPORTED FIX');
        continue;
      }
      if (!via || !Object.prototype.hasOwnProperty.call(item, 'via_airway')) {
        warn('ROUTING GAP');
        continue;
      }
      if (!legs.length && via !== 'DCT') {
        warn('AIRWAY GAP');
        continue;
      }
      if (legs.length >= 40) {
        warn('ROUTE TOO LONG');
        continue;
      }
      const leg: ImportLeg = { id, via: via === 'DCT' ? '' : via };
      const pos = (v) =>
        typeof v === 'number'
          ? v
          : typeof v === 'string' && /^-?[0-9]+(?:[.][0-9]+)?$/.test(v)
            ? Number(v)
            : NaN;
      const lat = pos(item.pos_lat),
        lon = pos(item.pos_long);
      if (Number.isFinite(lat) && Number.isFinite(lon))
        leg.hint = {
          lat,
          lon,
          type: ['VOR', 'DME', 'VOR/DME', 'VORDME'].includes(type)
            ? 'V'
            : type === 'NDB'
              ? 'N'
              : type === 'APT'
                ? 'A'
                : '',
        };
      legs.push(leg);
    }
    // A navlog can include intermediate airway fixes. Require a complete match to
    // either its expanded or contracted token sequence before allowing transfer.
    const variants: string[][] = [[], []];
    for (let i = 0; i < legs.length; i++) {
      const l = legs[i];
      if (l.via) variants[0].push(l.via);
      variants[0].push(l.id);
      if (l.via && i && legs[i - 1].via === l.via) variants[1].pop();
      else if (l.via) variants[1].push(l.via);
      variants[1].push(l.id);
    }
    const tokens = raw.split(/\s+/).filter((x) => x && x !== 'DCT');
    if (tokens[0] === from) tokens.shift();
    if (tokens[tokens.length - 1] === to) tokens.pop();
    if (!variants.some((v) => v.join(' ') === tokens.join(' '))) warn('ROUTING GAP');
    const spec = rrProcSpec(raw, from, to, o.plan_rwy, d.plan_rwy);
    const hasProc = spec && (spec.sid || spec.star);
    const labels: string[] = [];
    const log = rrLog(o, d, points, raw, from, to, labels);
    const procedureLog = hasProc ? log : null;
    const indexed =
      procedureLog && spec && spec.fixes.map((id) => procedureLog.map((p) => p[0]).indexOf(id));
    const consistent =
      spec &&
      procedureLog &&
      indexed &&
      indexed.every(
        (i, j) =>
          i > 0 &&
          procedureLog.filter((p) => p[0] === spec.fixes[j]).length === 1 &&
          (!j || (i === indexed[j - 1] + 1 && procedureLog[i][3] === 1))
      );
    if (!legs.length && raw !== 'DCT' && !consistent) warn('CHECK DIRECT');
    if (hasProc) warn('PROCEDURE GAP');
    if (!toSeen && points.length === 0) warn('NO NAVLOG');
    let plan: ReturnType<typeof validate> | null = null;
    if (!warnings.length) plan = validate({ from, to, legs });
    const present = (v) =>
      v != null &&
      v !== false &&
      v !== 0 &&
      (typeof v !== 'string' || (!!v.trim() && !/^(NONE|0)$/i.test(v.trim())));
    const approach = present(g.approach) || present(d.approach),
      gap = warnings.some((w) => !['PROCEDURE GAP', 'AIRWAY GAP', 'ROUTING GAP'].includes(w));
    const mismatch =
      spec &&
      [
        [g.sid, o.sid],
        [g.star, d.star],
      ].some((a, i) =>
        a.some((v) => present(v) && String(v).trim().toUpperCase() !== (i ? spec.star : spec.sid))
      );
    const issue = warnings.find((w) => !['PROCEDURE GAP', 'AIRWAY GAP', 'ROUTING GAP'].includes(w));
    const reason = approach
      ? 'APPROACH'
      : gap || (hasProc && !consistent)
        ? issue || 'NAVLOG GAP'
        : !spec
          ? 'ROUTE FORMAT'
          : mismatch
            ? 'CHECK SID STAR'
            : '';
    return {
      reason,
      proc: reason ? null : spec,
      log: plan ? null : log,
      labels: plan ? undefined : labels,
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
    if (typeof s !== 'string' || s.length > 9000) bad('CHECK TRANSFER');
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
    if (preview && !preview.plan && preview.log && preview.warnings.length) {
      const packet = {
        schema: 2,
        time: Date.now(),
        points: preview.log,
        labels: preview.labels,
        reason: preview.reason,
        proc: preview.proc || null,
      };
      const expected = rrOnly(packet);
      if (typeof host.SetStoredData !== 'function') bad('NO TABLET LINK');
      host.SetStoredData(key, JSON.stringify(packet));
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
