const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const [source, output] = process.argv.slice(2);
assert.ok(source && output, 'Usage: stage-efb.cjs SOURCE NEW_OUTPUT');
assert.notEqual(path.resolve(source), path.resolve(output));
const original = fs.readFileSync(source, 'utf8');
const newline = original.includes('Para Door R\x22\r\n') ? '\r\n' : '\n';
const block = text => text.split('\n').map(line=>'\t'+line).join(newline);
function insertAfter(text, anchor, addition) {
  assert.equal(text.split(anchor).length,2,'Expected unique anchor '+anchor);
  return text.replace(anchor,()=>anchor+addition);
}

// Match the EFB's existing door controls and use its bundled React and SimVar hooks.
let view = insertAfter(original, "let [rearDoorR, setRearDoorR] = useSimVar('L:C17_PARA_R', 'bool');",
  newline + block(fs.readFileSync(path.join(__dirname,'controls.txt'),'utf8').trimEnd().replace(/^\uFEFF/,'').replaceAll('\r\n','\n')));
view = insertAfter(view, "let [WXDome, setWXDome] = useSimVar('L:C17_Radome_Open', 'bool');", newline + block(fs.readFileSync(path.join(__dirname,'satcom.txt'),'utf8').trimEnd().replace(/^\uFEFF/,'').replaceAll('\r\n','\n')));
view = insertAfter(view, 'children: "Crew Door"'+newline+'\t        })', ', satcomButton');
for(const side of ['R','L']){
  const anchor = 'children: "Para Door '+side+'"'+newline+'\t        })';
  const top = side === 'R' ? 310 : 650;
  view = insertAfter(view, anchor, ", deflectorButton('"+side+"', "+top+", rearDoor"+side+", manualDeflector"+side+", setManualDeflector"+side+")");
}
const bundle = html => html.split('<script id="C17EFB_BUNDLED_LOGIC">')[1].split('</script>')[0];
new (require("node:vm").Script)(bundle(view));
fs.writeFileSync(output,view,{flag:'wx'});
