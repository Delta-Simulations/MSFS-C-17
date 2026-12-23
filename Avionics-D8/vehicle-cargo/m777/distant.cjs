// Binary filter for kit.body. Preserve UV seams, normals and locked contacts.
const fs = require("node:fs");
const { MeshoptSimplifier } = require("meshoptimizer");
const input = fs.readFileSync(0);
const goals = [0.23, 0.23, 0.41, 0.41, 0.42, 0.172, 0.215];
let offset = 0;

function take(Type, count) {
    const view = new Type(input.buffer, input.byteOffset + offset, count);
    offset += view.byteLength;
    return view;
}

async function simplify() {
    await MeshoptSimplifier.ready;
    const result = [];
    while (offset < input.length) {
        const [vertices, faces, mesh] = take(Uint32Array, 3);
        const positions = take(Float32Array, vertices * 3);
        const attributes = take(Float32Array, vertices * 5);
        const indices = take(Uint32Array, faces * 3);
        const locked = Uint8Array.from(take(Uint32Array, vertices));
        const target = Math.max(8, Math.floor(goals[mesh] * faces));
        const [out] = MeshoptSimplifier.simplifyWithAttributes(
            indices, positions, 3, attributes, 5,
            [0.002, 0.002, 0.002, 0.014, 0.014], locked,
            3 * target, 0.028, ["Prune", "ErrorAbsolute", "Permissive"]
        );
        if (!out.length) throw new Error("Empty mesh " + mesh);
        result.push(
            Buffer.from(new Uint32Array([out.length / 3]).buffer),
            Buffer.from(out.buffer, out.byteOffset, out.byteLength)
        );
    }
    process.stdout.write(Buffer.concat(result));
}

simplify().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
