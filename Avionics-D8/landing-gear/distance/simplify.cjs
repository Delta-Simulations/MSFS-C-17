const {MeshoptSimplifier: reducer} = require("meshoptimizer");
const payload = require("node:fs").readFileSync(0);
let offset = 0;
function read(C, n) {
  const value = new C(payload.buffer, payload.byteOffset + offset, n);
  offset += n*C.BYTES_PER_ELEMENT;
  return value;
}
(async ()=>{
  await reducer.ready;
  const output=[];
  while (offset<payload.length) {
    const [n, count, target]=read(Uint32Array,3);
    const [error]=read(Float32Array,1);
    const v=read(Float32Array,3*n), f=read(Uint32Array,count*3);
    const [faces]=reducer.simplify(f,v,3,3*target,error,["ErrorAbsolute"]);
    const data=faces.length ? faces : f;
    output.push(Buffer.from(new Uint32Array([data.length/3]).buffer),
      Buffer.from(data.buffer,data.byteOffset,data.byteLength));
  }
  process.stdout.write(Buffer.concat(output));
})().catch(e=>{console.error(e); process.exitCode=1;});
