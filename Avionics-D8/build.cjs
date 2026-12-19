// Compile the self-registering Coherent gauges without an extra React instrument template.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const { rollup } = require('rollup');
const source = path.resolve(__dirname, '../src/instruments/src/RR17');
const overlay = path.join(__dirname, 'overlay/html_ui/Pages/VCockpit/Instruments/C17');
const check = process.argv.includes('--check');
const entries = [
  ['cdu/Mount', 'RR_CENTER_01/Mount'],
  ['efb/Cargo', 'airdrop-tablet'],
  ['efb/Map', 'RR_CENTER_01/H1Map'],
  ['efb/Routes', 'RR_CENTER_01/H1Routes'],
  ['fms/index', 'RR17_D5/core'],
  ['hud/index', 'LegacyHUD/template'],
  ['clock/index', 'RR17_AUX/template'],
  ['radio/Display', 'radio-display'],
];
for (const [index, tag] of ['LWR_P', 'LWR_CP', 'UPR_P', 'UPR_CP'].entries()) {
  entries.push(
    ['cdu/' + tag, 'RR_CENTER_01/' + tag],
    ['mfd/MFD' + (index + 1), 'RR17_D1/MFD' + (index + 1)]
  );
}

function compile() {
  const config = ts.readConfigFile(path.join(source, 'tsconfig.json'), ts.sys.readFile);
  if (config.error) throw Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'));
  const options = ts.parseJsonConfigFileContent(config.config, ts.sys, source, {
    noEmit: false,
    noEmitOnError: true,
    newLine: ts.NewLineKind.LineFeed,
  });
  const program = ts.createProgram(options.fileNames, options.options);
  const modules = new Map();
  const result = program.emit(undefined, (_, text, bom, onError, sources) => {
    modules.set(path.resolve(sources[0].fileName), text);
  });
  const diagnostics = [...options.errors, ...result.diagnostics];
  if (result.emitSkipped || diagnostics.length) {
    throw Error(
      ts.formatDiagnostics(diagnostics, {
        getCanonicalFileName: (n) => n,
        getCurrentDirectory: () => process.cwd(),
        getNewLine: () => '\n',
      })
    );
  }
  const vendor = path.join(source, 'vendor/qr.js');
  modules.set(vendor, fs.readFileSync(vendor, 'utf8').replace(/\r\n/g, '\n'));
  return {
    name: 'rr17-typescript',
    resolveId(id, importer) {
      const target = importer ? path.resolve(path.dirname(importer), id) : path.resolve(id);
      for (const file of [target, target + '.ts', target + '.js']) if (modules.has(file)) return file;
      throw Error('Missing instrument module ' + id + ' from ' + (importer || source));
    },
    load(id) {
      return modules.get(id);
    },
  };
}

async function build() {
  const plugin = compile(),
    outputs = new Map();
  for (const [input, output] of entries) {
    const bundle = await rollup({
      input: path.join(source, input + '.ts'),
      plugins: [plugin],
      treeshake: false,
      context: 'window',
      onwarn(w) {
        throw Error(w.message);
      },
    });
    try {
      const radio = input === 'radio/Display';
      const result = await bundle.generate({ format: 'iife', name: radio ? 'RR17Radio' : undefined });
      assert.equal(result.output.length, 1);
      const [chunk] = result.output;
      new vm.Script(chunk.code, { filename: output + '.js' });
      if(input==='efb/Cargo'){
        const html=path.join(overlay,'C17EFB/template.html');
        outputs.set(html,require('./source/airdrop-tablet.cjs')(fs.readFileSync(html,'utf8'),chunk.code));
        continue;
      }
      outputs.set(path.join(radio ? path.join(__dirname, 'source') : overlay, output + '.js'), chunk.code);
    } finally {
      await bundle.close();
    }
  }
  for (const [file, code] of outputs) {
    const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === code;
    if (check) assert.ok(same, 'Stale gauge ' + file);
    else if (!same) fs.writeFileSync(file, code);
  }
  verifyPedestal();
  console.log(
    'OFFLINE ONLY — ' +
      outputs.size +
      ' gauge scripts ' +
      (check ? 'verified' : 'built') +
      ' and pedestal assets checked'
  );
}

function verifyPedestal() {
  // The two stock-derived model files already in the overlay also support
  // a repeated build. Verify the specific pedestal parts on every run.
  const mdl = path.join(__dirname, 'overlay', 'SimObjects', 'Airplanes', 'C17', 'model');
  const gltf = path.join(mdl, 'C17int.gltf'),
    xml = path.join(mdl, 'C17INT.xml');
  let model = require('./source/pedestal.cjs')(
    JSON.parse(fs.readFileSync(gltf, 'utf8')),
    fs.readFileSync(xml, 'utf8')
  );
  model = require('./source/rockers.cjs')(model.g, model.xml);
  model = require('./source/radar-controls.cjs')(model.g, model.xml);
  model = require('./source/radio.cjs')(model.g, model.xml);
  model = require('./source/radio-controls.cjs')(model.g, model.xml);
  model = require('./source/nav-display.cjs')(model.g, model.xml);
  model = require('./source/ske.cjs')(model.g, model.xml);
  model = require('./source/auxiliary.cjs')(model.g, model.xml);
  model = require('./source/lnav.cjs')(model.g, model.xml);
  model = require('./source/vnav.cjs')(model.g, model.xml);
  model = require('./source/afcs-controls.cjs')(model.g, model.xml);
  model = require('./source/approach.cjs')(model.g, model.xml);
  model = require('./source/center-map.cjs')(model.g, model.xml);
  model = require('./source/bdhi.cjs')(model.g, model.xml);
  model = require('./source/compass.cjs')(model.g, model.xml);
  model = require('./source/category.cjs')(model.g, model.xml);
  model = require('./source/unit-bindings.cjs')(model.g, model.xml);
  model = require('./source/overhead.cjs').model(model.g, model.xml);
  model = require('./source/lighting.cjs')(model.g, model.xml);
  model = require('./source/dashboard.cjs')(model.g, model.xml);
  model = require('./source/zone-controls.cjs')(model.g, model.xml);
  model = require('./source/starter-lenses.cjs')(model.g, model.xml);
  for (const extension of ['cockpit-links','weather-knobs','flap-index','mcp-extra','airdrop-motion']) {
    model = require('./source/'+extension+'.cjs')(model.g, model.xml);
  }
  model = require('./source/display-tester.cjs').model(model.g, model.xml);
  model = require('./world-cargo/bind.cjs')(model.g, model.xml);
  for (const [name, content] of [
    [gltf, JSON.stringify(model.g)],
    [xml, model.xml],
  ]) {
    const current = fs.readFileSync(name, 'utf8');
    if (process.argv.includes('--check')) assert.ok(content === current, name);
    else if (content !== current) fs.writeFileSync(name, content);
  }
}
build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
