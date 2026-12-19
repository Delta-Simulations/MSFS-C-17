import rrQR from '../vendor/qr';
import { rrRouteTools } from '../shared/SimBrief';
// User-facing side of the Navigraph device flow. The host broker owns app credentials,
// S256 verifier, device code and tokens. Never put them in the gauge or shared storage.
function rrDevice(host, view) {
  const broker = host.RR17Identity;
  let seq = 0,
    timer: number | undefined,
    expiry: number | undefined;
  const allowed = (url) => {
    const u = new URL(url);
    if (
      !['https://identity.api.navigraph.com', 'https://navigraph.com'].includes(u.origin) ||
      u.username ||
      u.password ||
      u.hash ||
      !/^\/code(?:\/default\.aspx)?\/?$/i.test(u.pathname) ||
      Array.from(u.searchParams.keys()).some((k) => k !== 'user_code')
    )
      throw Error('Invalid authorization URL');
    return u.href;
  };
  const configured =
    !!broker && ['begin', 'check', 'forget', 'cancel'].every((k) => typeof broker[k] === 'function');
  function stop() {
    ++seq;
    clearTimeout(timer);
    clearTimeout(expiry);
    if (configured)
      Promise.resolve()
        .then(() => broker.cancel())
        .catch(() => {});
  }
  async function start() {
    if (!configured) {
      view({ state: 'unconfigured' });
      return;
    }
    const id = ++seq;
    const end = (state) => {
      if (id === seq) {
        stop();
        view({ state });
      }
    };
    view({ state: 'requesting' });
    expiry = setTimeout(() => end('expired'), 20000);
    try {
      const info = await broker.begin({ provider: 'navigraph', scope: 'openid fmsdata', method: 'S256' });
      if (id !== seq) return;
      const code = info.user_code,
        url = allowed(info.verification_uri_complete),
        manual = allowed(info.verification_uri);
      if (
        !/^[A-Z0-9-]{4,16}$/.test(code) ||
        new URL(url).searchParams.get('user_code') !== code ||
        new URL(manual).search ||
        !Number.isFinite(info.expires_in) ||
        info.expires_in < 1 ||
        !Number.isFinite(info.interval) ||
        info.interval < 1
      )
        throw Error('Bad challenge');
      clearTimeout(expiry);
      expiry = setTimeout(() => end('expired'), Math.min(info.expires_in, 1800) * 1000);
      let delay = Math.max(1, info.interval) * 1000;
      view({ state: 'pending', url, manual, code });
      const tick = async () => {
        if (id !== seq) return;
        try {
          const q = await broker.check();
          if (id !== seq) return;
          if (q.status === 'connected' && q.verified === true) {
            clearTimeout(expiry);
            seq++;
            view({ state: 'connected' });
            return;
          }
          if (q.status === 'slow_down') delay += 5000;
          else if (q.status !== 'authorization_pending') {
            end(q.status === 'expired_token' ? 'expired' : 'denied');
            return;
          }
          timer = setTimeout(tick, delay);
        } catch (_) {
          end('offline');
        }
      };
      timer = setTimeout(tick, delay);
    } catch (_) {
      end('offline');
    }
  }
  return {
    start,
    stop,
    configured,
    forget: async () => {
      stop();
      try {
        await broker.forget();
        view({ state: 'disconnected' });
      } catch (_) {
        view({ state: 'offline' });
      }
    },
  };
}
function rrTablet(el, host, qrMaker) {
  const doc = el.ownerDocument;
  const tools = rrRouteTools(host);
  let id = '',
    plan: ReturnType<typeof tools.decode> | null = null,
    version = 0,
    active = true;
  el.innerHTML =
    '<style>' +
    '#rr-route{position:absolute;top:0;left:0;width:100%;height:calc(100% - 57px);box-sizing:border-box;overflow:auto;background:#242b32;color:#ecf0f3;font-family:Arial,sans-serif;padding:28px 35px;font-size:19px;line-height:1.32}' +
    '#rr-route *{box-sizing:border-box}#rr-route h1{font-size:32px;margin:0 0 12px}#rr-route h2{font-size:23px;margin:0 0 10px}#rr-route main{display:flex;border-top:2px solid #697784;padding-top:22px}#rr-route article{width:58%;padding-right:32px}#rr-route aside{width:42%;padding-left:30px;border-left:1px solid #697784}' +
    '#rr-route button,#rr-route a{display:inline-block;cursor:pointer;color:#ffd07a;background:#353f49;border:1px solid #72808d;border-radius:4px;min-height:46px;font-size:17px;font-weight:bold;padding:10px 12px;margin:4px 6px 4px 0;text-decoration:none}#rr-route .hot{background:#ffb336;color:#191e22;border-color:#ffb336}#rr-route button:disabled{opacity:.48;cursor:default}' +
    '#rr-route .keypad{display:flex;flex-wrap:wrap;max-width:440px}#rr-route .keypad button{width:15%;min-height:50px;font-size:21px}#rr-route .rr-id{border-bottom:2px solid #ffb336;font:26px monospace;padding:8px;letter-spacing:3px;margin-bottom:9px}' +
    '#rr-route p{margin:10px 0;color:#c3ced7}#rr-route .out{font:20px monospace;white-space:pre-wrap;overflow-wrap:anywhere;padding:13px;background:#171d23;margin:14px 0;min-height:72px;max-height:144px;overflow:auto;color:#edfbff}#rr-route .note{color:#ffcf78;font-size:17px}#rr-route svg{background:white;display:block;width:205px;height:205px;margin:12px 0}' +
    '</style><h1>Flight plan</h1><main><article><h2>SimBrief</h2>Numeric Pilot ID<div class="rr-id"></div><div class="keypad"></div><button class="hot" id="rr-get">Import latest flight</button><button id="rr-clear">Clear transfer</button><div class="out"></div><button id="rr-send">Send to CDU</button><p class="note" id="rr-msg"></p></article><aside><h2>Navigraph</h2><div id="rr-account"></div><p class="note">Sign in only on Navigraph’s website. The tablet never needs your password.</p><h2 style="margin-top:26px">On the CDU</h2><p>Press IDX, then the down arrow. Select TABLET on the fourth left key. Review the route before replacing your local draft.</p><p>Transfer expires after 30 minutes. Sending a draft does not activate guidance.</p><p id="rr-du-report" style="font:16px monospace;white-space:pre-line"></p><p style="display:none"></p></aside></main>';
  const q = (s) => el.querySelector(s),
    label = q('.rr-id'),
    msg = q('#rr-msg'),
    send = q('#rr-send'),
    out = q('.out'),
    fetchBtn = q('#rr-get'),
    account = q('#rr-account');
  function button(parent, name, fn) {
    const b = doc.createElement('button');
    b.textContent = name;
    b.onclick = fn;
    parent.appendChild(b);
    return b;
  }
  function reset() {
    version++;
    plan = null;
    msg.textContent = '';
    label.textContent = id || '—';
    send.textContent = 'Send to CDU';
    send.disabled = true;
    fetchBtn.disabled = !id;
    out.textContent = 'No preview loaded';
  }
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '←', 'CLR'])
    button(q('.keypad'), k, () => {
      id = k === 'CLR' ? '' : k === '←' ? id.slice(0, -1) : (id + k).slice(0, 10);
      reset();
    });
  reset();
  fetchBtn.onclick = async () => {
    reset();
    const cur = version;
    fetchBtn.disabled = true;
    out.textContent = 'Requesting latest flight…';
    try {
      const p = await tools.fetchOFP(id);
      if (!active || cur !== version) return;
      plan = p;
      out.textContent = p.from + '  /  ' + p.to + '    AIRAC ' + p.cycle + '\n' + p.route;
      msg.textContent =
        p.log && p.proc
          ? 'Review on CDU and select CHECK PROC to resolve this route against the simulator database.'
          : p.warnings.length
            ? (p.log ? 'Preview only / ' : 'Review only / ') + (p.reason || p.warnings.join(' / '))
            : 'Check airports and route. CDU validation still required.';
      send.disabled = !p.plan && !p.log;
      send.textContent = p.log ? (p.proc ? 'Check on CDU' : 'Preview on CDU') : 'Send to CDU';
    } catch (e) {
      if (active && cur === version) out.textContent = e.message;
    } finally {
      if (active && cur === version) fetchBtn.disabled = false;
    }
  };
  send.onclick = () => {
    if (!plan) return;
    try {
      tools.publish(plan);
      msg.textContent = plan.log
        ? plan.proc
          ? 'IDX 2 / L4. Review all pages, then CHECK PROC.'
          : 'Preview only / ' + plan.reason + ' / No EXEC.'
        : 'Draft available on CDU / IDX 2 / L4. Active plan unchanged.';
    } catch (e) {
      msg.textContent = e.message;
    }
  };
  q('#rr-clear').onclick = () => {
    id = '';
    reset();
    try {
      tools.clear();
      msg.textContent = 'Transfer cleared. Existing CDU drafts stay local.';
    } catch (e) {
      msg.textContent = e.message;
    }
  };
  function show(info) {
    if (!active) return;
    account.textContent = '';
    const p = doc.createElement('p');
    account.appendChild(p);
    p.textContent = {
      requesting: 'Requesting a one-time code…',
      unconfigured: 'Developer access required for account linking. SimBrief import is separate.',
      disconnected: 'Signed out',
      offline: 'Sign-in unavailable',
      denied: 'Permission denied',
      connected: 'Account connected',
      expired: 'Code expired',
      pending: 'Scan or open Navigraph and approve this code.',
      idle: 'Link your account using a QR code or browser.',
    }[info.state];
    if (info.state === 'pending') {
      const qr = qrMaker(0, 'M');
      qr.addData(info.url);
      qr.make();
      const box = doc.createElement('div');
      box.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 20 });
      account.appendChild(box);
      const a = doc.createElement('a');
      a.href = info.url;
      a.rel = 'noopener noreferrer';
      a.target = '_blank';
      a.textContent = 'Open Navigraph';
      a.onclick = (e) => {
        if (typeof host.OpenBrowser === 'function') {
          e.preventDefault();
          host.OpenBrowser(info.url);
        }
      };
      account.appendChild(a);
      const hint = doc.createElement('p');
      hint.textContent = info.manual + '  /  ' + info.code;
      account.appendChild(hint);
    }
    if (['requesting', 'pending'].includes(info.state))
      button(account, 'Cancel', () => {
        device.stop();
        show({ state: 'idle' });
      });
    else if (info.state === 'connected') button(account, 'Disconnect', () => device.forget());
    else button(account, 'Connect Navigraph', () => device.start()).disabled = !device.configured;
  }
  function powerReport() {
    const box = q('#rr-du-report');
    if (!box) return;
    const sim = typeof SimVar !== 'undefined' ? SimVar : host.SimVar;
    function v(name, unit) {
      try {
        const n = sim.GetSimVarValue(name, unit);
        return Number.isFinite(n) ? Math.round(n) : '?';
      } catch (e) {
        return '?';
      }
    }
    const du = ['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'];
    box.textContent =
      'H2   CDU POWER    PACS ' +
      v('L:C17_Cpit_Pacs', 'Bool') +
      '\nCIR 70-73  ' +
      du.map((x, i) => v('CIRCUIT ON:' + (70 + i), 'Bool')).join('   ') +
      '\nBRT        ' +
      du.map((x) => v('L:C17_DU_' + x + '_BRT', 'enum')).join('  ');
  }
  powerReport();
  const reportTimer = host.setInterval(powerReport, 1200);
  const device = rrDevice(host, show);
  show({ state: device.configured ? 'idle' : 'unconfigured' });
  return () => {
    host.clearInterval(reportTimer);
    active = false;
    version++;
    device.stop();
    el.textContent = '';
  };
}

window.rr17OpenRoutes = (el) => rrTablet(el, window, rrQR);
