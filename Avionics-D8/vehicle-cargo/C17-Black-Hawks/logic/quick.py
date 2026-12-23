"""Add stationary vehicle placement to the RR17M1 controller in memory."""
from pathlib import Path

def patch(js: str) -> str:
    controller = js.replace('\r\n', '\n')

    def sub(old, new):
        nonlocal controller
        if controller.count(old) != 1:
            raise ValueError("Expected one RR17M1 anchor: " + old[:60])
        controller = controller.replace(old, new, 1)

    # Keep the native tick's own definition of active() specific to the M1.
    # Other EFB services use the exported checks and must see reservations too.
    sub('return { Panel, tick, active, moving, snapshot, command, instruction };',
        '''return { Panel, tick, active: () => !!quick || active() || otherCargo(),
    moving: () => !!quick || moving(), snapshot, command, instruction };''')
    sub('return mixed() ? mixSnapshot(original) : original;',
        'return quickSnapshot(mixed() ? mixSnapshot(original) : original);')
    sub('  function instruction(s) {', '''  function instruction(s) {
    if (s.quickPending) return s.quickRetry ?
      {key:'retry',text:s.quickUnloading?'Retry Quick Unload':'Retry Quick Add',ok:!s.quickHold} :
      {key:'quick',text:'Verifying',ok:false};
    if (s.otherCargo) return {key:'load',text:'Bay occupied',ok:false};''')
    sub('  function command(key) {\n    if (lock > 0) return;', '''  function command(key, expectedMix) {
    if (otherCargo()) return;
    if (quick) {
      const info=snapshot();
      if (key === 'keepQuick' && info.canKeepWeights) {
        quick.releasing = true;
        reset();
        quickTick(snapshot());
      } else if (key === 'cancelQuick' && info.canCancelQuick) {
        quick.cancel = true;
        quick.step = '';
        reset();
        quickTick(snapshot());
      } else if (key === 'retry' && info.quickRetry && !info.quickHold) {
        reset();
        quickTick(snapshot());
      }
      return;
    }
    if (key === 'quickUnload') {
      const info=snapshot();
      if (expectedMix !== !!info.mix || !info.canQuickUnload) return;
      beginQuick(info,true);
      return;
    }
    if (key === 'quick') {
      const info=snapshot();
      if (expectedMix !== !!info.mix || !info.canQuick) return;
      beginQuick(info);
      return;
    }
    if (lock > 0) return;
    selecting = null;''')
    sub("        write(mixKey,'number',key==='mix'?1:0);",
        "        selecting = key === 'mix';\n        write(mixKey,'number',selecting?1:0);")
    sub('    if (lock > 0 || !active()) return;',
        '''    if (otherCargo()) return;
    recoverQuick(100);\n    if (quick) return quickTick(snapshot());
    if (lock > 0 || !active()) return;''')
    block = Path(__file__).with_name('quick.js').read_text(encoding='utf-8').rstrip()
    sub('  function tick(dt) {', block + '\n\n  function tick(dt) {')
    return controller
