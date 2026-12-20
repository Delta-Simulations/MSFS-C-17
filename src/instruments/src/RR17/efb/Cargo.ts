import { Airdrop, cargoState } from '../cdu/Airdrop';
import { drawPanel } from '../cdu/Panel';
import { createIO } from '../cdu/IO';

// React owns the root. Keep the keypad stable while the sim refreshes the display.
function mountCargo(root: HTMLElement) {
  const io = createIO(typeof SimVar === 'undefined' ? window.SimVar : SimVar);
  const ad = new Airdrop();
  let scratch = '',
    message = '',
    shown = false,
    busy = false,
    alive = true,
    last = '';
  const el = (parent: HTMLElement, css: string, text = '', tag = 'div') => {
    const node = document.createElement(tag);
    node.style.cssText = 'box-sizing:border-box;position:absolute;text-align:center;' + css;
    node.textContent = text;
    parent.appendChild(node);
    return node;
  };
  const pos = (x: number, y: number, w: number, h: number) =>
    'left:' + x + 'px;top:' + y + 'px;width:' + w + 'px;height:' + h + 'px;';
  const key = (
    parent: HTMLElement,
    k: string,
    label: string,
    x: number,
    y: number,
    w: number,
    h: number,
    primary = false,
  ) => {
    const node = el(
      parent,
      pos(x, y, w, h) +
        'cursor:pointer;color:#f4f8ff;border:1px solid ' +
        (primary ? '#56b6ff;background:#146ea8;' : '#61788d;background:#304252;') +
        'border-radius:5px;font:bold 17px Arial;padding:0;',
      label,
      'button',
    );
    node.setAttribute('type', 'button');
    node.setAttribute('data-cargo-key', k);
    node.onclick = () => press(k);
  };
  const frame =
    'pointer-events:auto;color:#eef6ff;background:#343a40;border-radius:6px;box-shadow:0 2px 8px #111;font:16px Arial;';
  const tile = el(root, pos(650, 497, 350, 156) + frame);
  el(
    tile,
    pos(10, 13, 330, 19) + 'font:bold 16px Arial;color:#b3c4d6;letter-spacing:1px;',
    'AIRDROP  /  CDU',
  );
  const summary = el(tile, pos(8, 42, 334, 22) + 'font:bold 17px Arial;');
  const info = el(tile, pos(8, 71, 334, 22) + 'color:#a9dcff;');
  key(tile, 'OPEN', 'OPEN AIRDROP', 12, 101, 326, 43, true);
  const modal = el(root, pos(14, 24, 1012, 644) + frame + 'display:none;background:#18232d;z-index:2;');
  el(
    modal,
    pos(22, 20, 300, 26) + 'font:bold 19px Arial;text-align:left;letter-spacing:1px;',
    'CARGO  /  AIRDROP',
  );
  const status = el(modal, pos(295, 21, 558, 25) + 'color:#a9dcff;font:bold 16px Arial;');
  key(modal, 'CLOSE', 'CLOSE', 883, 10, 112, 42);
  const screen = el(modal, pos(77, 68, 510, 474) + 'background:#030806;overflow:hidden;');
  for (let i = 0; i < 6; i++) {
    const y = Math.round(68 + (474 * (197 + i * 136)) / 1004 - 24);
    for (const side of ['L', 'R'])
      key(modal, side + (i + 1), side + (i + 1), side === 'L' ? 14 : 596, y, 54, 48);
  }
  key(modal, 'INDEX', 'INDEX', 14, 565, 144, 56, true);
  key(modal, 'PREVPAGE', 'PREV', 168, 565, 138, 56);
  key(modal, 'NEXTPAGE', 'NEXT', 316, 565, 138, 56);
  key(modal, 'SETUP', 'EFB LINK', 464, 565, 186, 56, true);
  const grid = ['ABCDEF', 'GHIJKL', 'MNOPQR', 'STUVWX', 'YZ/-+.', '123456', '7890'];
  grid.forEach((row, i) => [...row].forEach((k, j) => key(modal, k, k, 670 + 55 * j, 68 + i * 60, 50, 54)));
  key(modal, 'SPACE', 'SP', 890, 428, 105, 54);
  key(modal, 'DELETE', 'DEL', 670, 494, 104, 48);
  key(modal, 'CLEAR', 'CLR', 780, 494, 104, 48);
  key(modal, 'RESET', 'CLR ALL', 890, 494, 105, 48);
  el(
    modal,
    pos(670, 566, 325, 60) + 'color:#b3c4d6;font:16px/24px Arial;white-space:pre-line;',
    'Type a value, then tap its side key.\nUse EFB LINK for mode and waypoint.',
  );
  function paint() {
    if (!alive || busy) return;
    ad.refresh(io.read);
    ad.observe(io.read);
    const state = cargoState(io.read);
    const details = state.loaded
      ? state.modeName + (state.mode === 0 ? '   WP ' + state.waypoint : '')
      : 'NO AIRDROP LOAD';
    const mode = ad.linkStatus + '   /   ' + details;
    const index = ad.index ? 'AD02' : 'AD01';
    const name = ad.sheet === 'menu' ? ad.model(io.read, '', '').rows[ad.index][2] : '';
    summary.textContent = index + '    ' + name;
    info.textContent = mode;
    status.textContent = mode;
    if (!shown) return;
    const view = ad.model(io.read, scratch, message);
    const id = JSON.stringify(view);
    if (last !== id) {
      screen.innerHTML = drawPanel({ ...view, amber: false, msgLit: !!message }).replace(
        'width="1080" height="1004"',
        'width="510" height="474"',
      );
      last = id;
    }
  }
  async function press(k: string) {
    if (!alive || busy) return;
    const previous = message;
    message = '';
    if (k === 'OPEN') {
      ad.enter('CARGO');
      shown = true;
    } else if (k === 'CLOSE') shown = false;
    else if (k === 'SETUP') ad.sheet = 'link';
    else if (k === 'RESET') scratch = '';
    else if (k === 'CLEAR') {
      if (!previous) scratch = scratch === 'DELETE' ? '' : scratch.slice(0, -1);
    } else if (k === 'DELETE') scratch = 'DELETE';
    else if (k.length === 1 || k === 'SPACE') {
      if (scratch === 'DELETE') scratch = '';
      if (scratch.length < 18) scratch += k === 'SPACE' ? ' ' : k;
    } else {
      busy = true;
      try {
        const result = await ad.input(k, scratch, io);
        if (result === 'BACK') shown = false;
        else if (result === 'USED') scratch = '';
        else if (result.startsWith('COPY ')) scratch = result.slice(5);
        else message = result;
      } catch {
        message = 'CHECK EFB LINK';
      } finally {
        busy = false;
      }
    }
    if (!alive) return;
    if (!shown) {
      ad.enter('CARGO');
      scratch = '';
    }
    modal.style.display = shown ? 'block' : 'none';
    tile.style.display = shown ? 'none' : 'block';
    paint();
  }
  paint();
  const timer = setInterval(paint, 250);
  return () => {
    alive = false;
    clearInterval(timer);
    root.textContent = '';
  };
}
(window as any).rr17MountCargo = mountCargo;
