const { spawnSync } = require('node:child_process');
const path = require('node:path');
function run(test, settings = {}) {
  const env = { ...process.env };
  for (const key of ['D6', 'BLANK', 'NORWY', 'RR17_TEST_2020', 'RR17_GP_TEST']) delete env[key];
  const result = spawnSync(process.execPath, [path.join(__dirname, test + '.cjs')], {
    env: { ...env, ...settings },
    stdio: 'inherit',
    timeout: 60000,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
run('entry-check');
run('profile-check');
run('legacy-facilities');
run('legacy-layers');
run('offline', { RR17_TEST_2020: '1' });
run('radio-check');
run('radio-controls');
run('readout-check');
run('ske-check');
run('nav-display-check');
run('aux-check');
run('marker-check');
run('approach-check');
run('afcs-controls');
run('category');
run('compass');
run('cdu-color');
run('unit-bindings');
run('cdu-msg');
run('alignment');
run('ils-check');
run('wacap');
run('overhead');
run('lighting');
run('dashboard-materials');
run('dashboard');
run('afcs-readout');
run('center-button');
run('center-layers');
run('center-display');
run('vertical-release');
run('gp-display');
run('hud-check');
run('predictor-check');
run('offline', { RR17_GP_TEST: '1' });
run('offline', { RR17_GP_TEST: '1', RR17_TEST_2020: '1' });
run('arrival-check');
run('progress-check');
run('simbrief-check');
run('display-check');
run('tcas-check');
run('traffic-display');
run('systems-check');
run('motion-check');
run('descent-check');
run('offline');
run('offline', { D6: '1' });
run('offline', { D6: '1', BLANK: 'blank' });
run('offline', { D6: '1', BLANK: 'bad' });
console.log('OFFLINE ONLY — D8 regression suite passed');
