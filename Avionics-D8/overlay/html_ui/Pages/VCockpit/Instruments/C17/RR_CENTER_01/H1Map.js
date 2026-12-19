(function () {
    'use strict';

    // D1, ordinary sim navigation. C-17 FM figures 1-196 and 1-198.
    // A short-lived committed slot prevents a partially updated route drawing as direct.
    function rrReadRoute(read, mem, now, secondary) {
        const stamp = (k, name) => {
            const hi = read(k + name + 'HI', 'number'), lo = read(k + name, 'number');
            return Number.isInteger(hi) && hi > 0 && Number.isInteger(lo) && lo >= 0 && lo < 1000000
                ? hi * 1000000 + lo
                : 0;
        };
        let latest = 0, prefix = '', source = 0;
        for (let i = 1; i <= 5; i++) {
            if (secondary && (i === 5 || i % 2 !== (secondary === 'P' ? 1 : 0)))
                continue;
            const k = (secondary ? 'L:RR17_SEC_' : 'L:RR17_D1_') + i + '_', beat = stamp(k, 'BEAT');
            if (!beat || beat < now - 6000 || beat > now + 5000)
                continue;
            const serial = stamp(k, 'SERIAL');
            if (serial > 0 &&
                serial <= now + 5000 &&
                ((serial > latest && i !== 5) ||
                    (i === 5 && (!source || serial >= latest || read(prefix + 'STATE', 'number') !== 2)))) {
                latest = serial;
                prefix = k;
                source = i;
            }
        }
        if (!prefix)
            return { points: [], status: 'NO CDU PLAN' };
        const get = (k) => (k === 'COMMIT' || k === 'SERIAL' ? stamp(prefix, k) : read(prefix + k, 'number'));
        if (get('COMMIT') !== latest)
            return { points: [], status: 'RESOLVING' };
        const state = get('STATE'), n = get('N');
        if (!state)
            return { points: [], status: 'NO CDU PLAN' };
        const gap = { points: [], status: 'ROUTE GAP' };
        if (![1, 2, 3].includes(state) || !Number.isInteger(n) || n < 2 || n > (source === 5 ? 512 : 160))
            return gap;
        if (mem.value && mem.source === source && mem.serial === latest && state === mem.value.state)
            return mem.value;
        const points = [];
        for (let i = 0; i < n; i++) {
            const f = (j) => get('P' + i + '_' + j), lat = f(1), lon = f(2), type = f(3);
            let code = f(0), id = '';
            if (!Number.isSafeInteger(code) ||
                code <= 0 ||
                code >= Math.pow(37, 7) ||
                !Number.isFinite(lat) ||
                !Number.isFinite(lon) ||
                Math.abs(lat) > 90 ||
                Math.abs(lon) > 180)
                return gap;
            while (code) {
                const digit = code % 37;
                if (!digit)
                    return gap;
                id = (digit - 1).toString(36).toUpperCase() + id;
                code = Math.floor(code / 37);
            }
            points.push({
                id,
                lat,
                lon,
                type: type % 10,
                gap: type >= 10,
                hidden: source === 5 && type % 10 === 9,
            });
        }
        if (get('SERIAL') !== latest || get('COMMIT') !== latest)
            return gap;
        mem.serial = latest;
        mem.source = source;
        return (mem.value = { state, points, source });
    }

    const rrAtlas = window.rr17Atlas;
    // Natural Earth. Packed 10-degree blocks at two levels of detail.
    function rrEarth(ctx, fix, zoom, w, origin, polar) {
        const cx = 520, cy = 315, level = zoom >= 7 ? 1 : 0;
        const my = (lat) => polar
            ? (-lat * w) / 360
            : ((1 -
                Math.asinh(Math.tan((Math.min(85.05113, Math.max(-85.05113, lat)) * Math.PI) / 180)) / Math.PI) *
                w) /
                2;
        const y0 = my(fix.lat), y = (lat) => cy + my(lat) - y0;
        const cities = [], range = (360 * cx) / w, blocks = [];
        ctx.fillStyle = '#15364c';
        ctx.fillRect(0, 0, 1040, 630);
        for (let a = Math.floor((fix.lon - range) / 10); a <= Math.floor((fix.lon + range) / 10); a++) {
            const i = ((a + 54) % 36) - 18, offset = 360 * (a - i);
            for (let j = -9; j < 9; j++) {
                if (y(j * 10) < 0 || y(j * 10 + 10) > 630)
                    continue;
                const tile = rrAtlas[[level, i, j].join(',')];
                if (!tile)
                    continue;
                const x = (lon) => cx + ((lon + offset / 36 - fix.lon) * w) / 360;
                blocks.push({ x, tile });
                for (const city of tile[4]) {
                    const u = x(city[0]), v = y(city[1]);
                    if (u > 0 && u < 1040 && v > 0 && v < 630)
                        cities.push([u, v, city[2], city[3]]);
                }
            }
        }
        for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            for (const { tile, x } of blocks) {
                if (!tile[k])
                    continue;
                const data = atob(tile[k]);
                let i = 0;
                function read() {
                    let n = 0, s = 0, b;
                    do {
                        b = data.charCodeAt(i++);
                        n |= (b & 127) << s;
                        s += 7;
                    } while (b & 128);
                    return n;
                }
                const delta = () => {
                    let a = read();
                    return (a >>> 1) ^ -(a & 1);
                };
                while (i < data.length) {
                    const len = read(), end = i + len;
                    let lon = 0, lat = 0, first = true;
                    while (i < end) {
                        lon += delta();
                        lat += delta();
                        const u = x(lon / 1e4), v = y(lat / 1e4);
                        if (first)
                            ctx.moveTo(u, v);
                        else
                            ctx.lineTo(u, v);
                        first = false;
                    }
                    if (k < 2)
                        ctx.closePath();
                }
            }
            if (k < 2) {
                ctx.fillStyle = k ? '#15364c' : '#364e47';
                ctx.fill('evenodd');
            }
            else {
                ctx.strokeStyle = k === 2 ? '#b9b49b' : '#769183';
                ctx.lineWidth = k === 2 ? 1.6 : 1;
                ctx.stroke();
            }
        }
        ctx.font = '16px Arial';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#203338';
        ctx.fillStyle = '#e0e6d9';
        const placed = [];
        for (const [u, v, name] of cities.sort((a, b) => b[3] - a[3])) {
            if (placed.some(([x, y]) => Math.abs(u - x) < 124 && Math.abs(v - y) < 35))
                continue;
            placed.push([u, v]);
            ctx.fillRect(u - 2, v - 2, 5, 5);
            ctx.strokeText(name, u + 6, v + 5);
            ctx.fillText(name, u + 6, v + 5);
        }
    }
    function rr17Plane(ctx) {
        // Original planform based on the supplied overhead view. Both halves share the centerline.
        ctx.scale(0.89, 0.89);
        ctx.beginPath();
        ctx.moveTo(0, -36);
        function half(s) {
            ctx.bezierCurveTo(s * 3, -36, s * 4.4, -31, s * 4.4, -26);
            for (const [x, y] of [
                [4.4, -12],
                [12, -8],
                [12, -13],
                [12.8, -14],
                [15.8, -14],
                [16.6, -13],
                [16.5, -5.5],
                [23, -2],
                [23, -7],
                [24, -8],
                [27, -8],
                [27.6, -7],
                [27.4, 0.4],
                [35.5, 5.5],
                [36, 4.3],
                [36.4, 9.4],
                [32, 9.2],
                [14, 5],
                [6, 5],
                [5.5, 12],
                [3, 21],
                [2, 25],
                [13.7, 31],
                [14, 34.5],
                [1, 32],
                [0, 36],
            ])
                ctx.lineTo(x * s, y);
        }
        half(1);
        ctx.lineTo(0, -36);
        half(-1);
        ctx.closePath();
        ctx.fillStyle = '#ffca58';
        ctx.fill();
        ctx.lineWidth = 1.9;
        ctx.strokeStyle = '#0b151b';
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -32);
        ctx.lineTo(0, 31);
        ctx.strokeStyle = '#ffca58';
        ctx.lineWidth = 2.3;
        ctx.stroke();
    }
    // The tracker belongs to this aircraft instrument, never to durable or account storage.
    function rrMap(el, host, track) {
        const cachePlan = {}, getVar = (name, unit) => host.SimVar.GetSimVarValue(name, unit);
        const doc = el.ownerDocument;
        el.innerHTML =
            '<style>#rr-map{position:absolute;top:0;left:0;width:100%;height:calc(100% - 57px);background:#19212a;color:white;font:18px Arial;overflow:hidden}#rr-map .rr-map-view{position:relative;width:100%;height:calc(100% - 122px);overflow:hidden}#rr-map canvas{position:absolute;top:0;left:0;display:block;width:100%;height:100%}#rr-map header,#rr-map footer{display:flex;align-items:center;justify-content:space-between;padding:0 16px;height:61px;background:#242e38}#rr-map button{background:#354553;border:1px solid #71818d;border-radius:4px;color:white;font:bold 17px Arial;min-width:50px;padding:11px 12px;cursor:pointer}#rr-map button.sel{background:#fcba46;color:#141d25}#rr-map button:disabled{opacity:.5}#rr-map small{font-size:15px}</style>' +
                '<header><b>Moving map</b><button>World</button><button>Streets</button><button>Dark</button><button>−</button><span></span><button>+</button><button>Trail</button><button>Clear trail</button></header><div class="rr-map-view"><canvas width="1040" height="630"></canvas><canvas width="1040" height="630" style="visibility:hidden"></canvas></div><footer><div></div><small></small></footer>';
        const buttons = el.querySelectorAll('button'), canvas = el.querySelector('canvas'), status = el.querySelector('footer div'), credit = el.querySelector('small');
        const faces = el.querySelectorAll('canvas'), surfaces = [faces[0].getContext('2d'), faces[1].getContext('2d')];
        let front = 0, ctx = surfaces[0];
        let zoom = 9, style = 0, history = true, alive = true, cache = new Map(), notice = '';
        // Only a provider-issued, publishable map key may be configured by the local package owner.
        const key = String(host.RR17GeoapifyPublicKey || '').trim();
        const scale = (lat) => Math.min(85.05112878, Math.max(-85.05112878, lat));
        const proj = (p, w) => ({
            x: ((p.lon + 180) * w) / 360,
            y: ((1 - Math.asinh(Math.tan((scale(p.lat) * Math.PI) / 180)) / Math.PI) * w) / 2,
        });
        const width = canvas.width, height = canvas.height, cx = width / 2, cy = height / 2;
        function line(a, b, color, thick) {
            ctx.strokeStyle = color;
            ctx.lineWidth = thick;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
        }
        function draw() {
            if (!alive)
                return;
            // Sample position even if the host misses the instrument update event.
            const back = 1 - front;
            ctx = surfaces[back];
            try {
                track.tick();
                paintMap();
                faces[back].style.visibility = 'visible';
                faces[front].style.visibility = 'hidden';
                front = back;
            }
            catch (e) {
                status.textContent = 'Map refresh failed. Retrying';
                if (!host.rrMapError)
                    console.warn('C17 map', String(e));
                host.rrMapError = String(e);
            }
        }
        function paintMap() {
            const { trail, fix, leg, reason } = track.state();
            ctx.fillStyle = '#101d29';
            ctx.fillRect(0, 0, width, height);
            ctx.font = 'bold 19px Arial';
            ctx.fillStyle = 'white';
            credit.textContent = notice || 'Natural Earth  •  North up';
            [0, 1, 2].forEach((i) => (buttons[i].className = i === style ? 'sel' : ''));
            buttons[5].className = history ? 'sel' : '';
            el.querySelector('header span').textContent = 'Z' + zoom;
            if (!fix) {
                status.textContent = reason;
                ctx.fillText(reason, 380, 300);
                cache.clear();
                return;
            }
            const count = 2 ** zoom, w = count * 256, origin = proj(fix, w);
            const polar = Math.abs(fix.lat) > 83;
            const place = (p) => {
                const q = proj(p, w);
                return {
                    x: cx + ((q.x - origin.x + w * 1.5) % w) - w / 2,
                    y: polar ? cy + ((fix.lat - p.lat) * w) / 360 : cy + q.y - origin.y,
                };
            };
            if (polar) {
                style = 0;
                credit.textContent = 'Natural Earth  /  Polar overview';
            }
            const scaleNm = (21600 * Math.max(0.001, Math.cos((fix.lat * Math.PI) / 180))) / w;
            const bar = 10 ** Math.floor(Math.log10(scaleNm * 330)), px = bar / scaleNm;
            rrEarth(ctx, fix, zoom, w, origin, polar);
            ctx.font = 'bold 19px Arial';
            if (style) {
                const keep = new Set();
                credit.textContent = '© OpenStreetMap contributors  •  Powered by Geoapify';
                for (let x = Math.floor((origin.x - cx) / 256); x <= (origin.x + cx) / 256; x++)
                    for (let y = Math.max(0, Math.floor((origin.y - cy) / 256)); y <= Math.min(count - 1, (origin.y + cy) / 256); y++) {
                        const id = zoom + '/' + (((x % count) + count) % count) + '/' + y;
                        keep.add(id);
                        let im = cache.get(id);
                        if (!im) {
                            im = new host.Image();
                            cache.set(id, im);
                            const chosen = style;
                            im.onerror = () => {
                                if (!alive || style !== chosen || cache.get(id) !== im)
                                    return;
                                style = 0;
                                cache.clear();
                                notice = 'Tiles unavailable  •  Natural Earth';
                                draw();
                            };
                            im.src =
                                'https://maps.geoapify.com/v1/tile/' +
                                    (style === 1 ? 'osm-bright' : 'dark-matter') +
                                    '/' +
                                    id +
                                    '.png?apiKey=' +
                                    encodeURIComponent(key);
                        }
                        if (im.complete && im.naturalWidth)
                            ctx.drawImage(im, Math.round(cx + x * 256 - origin.x), Math.round(cy + y * 256 - origin.y), 256, 256);
                    }
                for (const id of cache.keys())
                    if (!keep.has(id))
                        cache.delete(id);
            }
            function segment(a, b, c, n) {
                if (Math.abs(a.x - b.x) < w / 2) {
                    line(a, b, '#06121f', n + 2);
                    line(a, b, c, n);
                }
            }
            let route = null;
            try {
                const plan = rrReadRoute(getVar, cachePlan, Date.now());
                if (plan.source === 5 && plan.state === 2)
                    route = plan.points;
            }
            catch (_) { }
            if (route) {
                for (let i = 1; i < route.length; i++)
                    if (!route[i].gap)
                        segment(place(route[i - 1]), place(route[i]), '#ff65ee', 4);
                let labels = [];
                for (const p of route) {
                    if (p.hidden)
                        continue;
                    const q = place(p);
                    if (q.x < 0 || q.x > width || q.y < 0 || q.y > height)
                        continue;
                    ctx.fillStyle = '#ff8cee';
                    ctx.fillRect(q.x - 3, q.y - 3, 6, 6);
                    if (labels.length >= 32 || labels.some((t) => Math.abs(q.x - t.x) < 85 && Math.abs(q.y - t.y) < 20))
                        continue;
                    labels.push(q);
                    ctx.strokeStyle = '#081421';
                    ctx.lineWidth = 4;
                    ctx.strokeText(p.id, q.x + 6, q.y - 6);
                    ctx.fillText(p.id, q.x + 6, q.y - 6);
                }
            }
            if (history)
                for (let i = 1; i < trail.length; i++)
                    segment(place(trail[i - 1]), place(trail[i]), '#40e0ed', 3);
            if (leg && !route) {
                const b = place(leg.end);
                if (leg.start)
                    segment(place(leg.start), b, '#fe65db', 4);
                ctx.fillStyle = '#fc70dd';
                ctx.fillRect(b.x - 6, b.y - 6, 12, 12);
                ctx.strokeStyle = '#101d29';
                ctx.lineWidth = 4;
                ctx.strokeText(leg.end.id, b.x + 10, b.y - 6);
                ctx.fillText(leg.end.id, b.x + 10, b.y - 6);
            }
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate((fix.hdg * Math.PI) / 180);
            rr17Plane(ctx);
            ctx.restore();
            ctx.fillStyle = '#101d29';
            ctx.fillRect(14, 14, 314, 83);
            ctx.fillStyle = '#fe79dc';
            ctx.fillText(route
                ? 'FMS ' + route[0].id + ' / ' + route[route.length - 1].id
                : leg
                    ? (leg.start ? 'Active leg to ' : 'Next fix only  ') + leg.end.id
                    : 'No active GPS leg', 28, 46);
            ctx.fillStyle = '#48e5eb';
            ctx.fillText(history ? 'Flown trail  /  this flight' : 'Trail hidden', 28, 78);
            ctx.fillStyle = '#101d29';
            ctx.fillRect(14, height - 72, px + 48, 58);
            ctx.fillStyle = 'white';
            ctx.fillText(bar + ' NM', 28, height - 43);
            line({ x: 28, y: height - 29 }, { x: 28 + px, y: height - 29 }, 'white', 3);
            status.textContent =
                fix.lat.toFixed(4) +
                    '°    ' +
                    fix.lon.toFixed(4) +
                    '°    /    ' +
                    (Math.round((fix.hdg + 360) % 360) % 360) +
                    '°T';
        }
        buttons.forEach((b, i) => (b.onclick = () => {
            notice = '';
            if (i <= 2) {
                cache.clear();
                style = i;
                if (style && !key) {
                    style = 0;
                    notice = 'Streets and Dark require a Geoapify public key';
                }
            }
            if (i === 3 || i === 4) {
                zoom = Math.max(3, Math.min(16, zoom + (i === 3 ? -1 : 1)));
                cache.clear();
            }
            if (i === 5)
                history = !history;
            if (i === 6)
                track.reset();
            draw();
        }));
        draw();
        const timer = host.setInterval(draw, 500);
        return () => {
            alive = false;
            host.clearInterval(timer);
            cache.clear();
            el.textContent = '';
        };
    }
    window.rr17OpenMap = rrMap;

})();
