// Import the production helpers for unit tests without adding globals to a gauge.
const path = require('node:path');
const fs = require('node:fs');
const ts = require('typescript');
const root = path.resolve(__dirname, '../../src/instruments/src/RR17');
function load(name, base = root) {
  const file = path.resolve(base, name + '.ts');
  const result = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 },
  });
  const exports = {};
  const factory = new Function('exports', 'require', result.outputText);
  factory(exports, (id) => load(id, path.dirname(file)));
  return exports;
}
module.exports = load;
