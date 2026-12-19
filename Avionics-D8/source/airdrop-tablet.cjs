'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
module.exports = function tablet(html, code) {
  const start = '/* RR17 cargo editor begin */',
    end = '/* RR17 cargo editor end */';
  const editor =
    start +
    '\n' +
    code +
    `
  function RR17CargoLink(){
    const root=react.useRef(null);
    react.useEffect(()=>window.rr17MountCargo(root.current),[]);
    return jsxRuntime.jsx('div',{ref:root,style:{position:'absolute',top:0,left:0,width:1040,height:810,pointerEvents:'none',zIndex:12}});
  }
  ` +
    end;
  function replace(from, to) {
    assert.equal(html.split(from).length, 2, 'Unexpected Cargo template ' + from.slice(0, 40));
    html = html.replace(from, () => to);
  }
  if (html.includes(start)) {
    assert(html.indexOf(end) > html.indexOf(start));
    replace(html.slice(html.indexOf(start), html.indexOf(end) + end.length), editor);
  } else {
    replace('const Cargo = () => {', editor + '\n\tconst Cargo = () => {');
    replace(
      'jsxRuntime.jsx(ImagesCargo, {})',
      'jsxRuntime.jsx(ImagesCargo, {}), jsxRuntime.jsx(RR17CargoLink, {})',
    );
    replace(
      'children: Airdrop_drop_WP',
      'children: fp_Waypoint_count > 0 && Airdrop_drop_WP >= 1 && Airdrop_drop_WP <= fp_Waypoint_count ? Airdrop_drop_WP : "--"',
    );
    for (const [op, expr] of [
      ['-', 'Math.max(1, Airdrop_drop_WP - 1)'],
      ['+', 'Math.min(fp_Waypoint_count, Airdrop_drop_WP + 1)'],
    ]) {
      replace(
        'onClick: () => setAirdrop_drop_WP(' + expr + ')',
        'disabled: !(fp_Waypoint_count >= 1) || airdrop_control_mode !== 0, onClick: () => fp_Waypoint_count >= 1 && airdrop_control_mode === 0 && setAirdrop_drop_WP(Math.max(1, Math.min(fp_Waypoint_count, Airdrop_drop_WP ' +
          op +
          ' 1)))',
      );
    }
  }
  assert(html.includes('jsxRuntime.jsx(RR17CargoLink, {})'));
  new vm.Script(html.split('<script id="C17EFB_BUNDLED_LOGIC">')[1].split('</script>')[0]);
  return html;
};
