'use strict';
const assert = require('node:assert/strict');

function one(items, name) {
  assert.equal(items.length, 1, 'Expected one ' + name);
  return items[0];
}

function replaceOne(xml, pattern, render) {
  one([...xml.matchAll(pattern)], pattern.source);
  return xml.replace(pattern, render);
}

// MSFS SDK, Aircraft Autopilot / Flight Assistance Events. AP_MACH_SET is a
// mode switch. AP_MACH_VAR_SET takes the target in hundredths of Mach.
function speedControl(component) {
  const setCode = (tag, value) => {
    component = replaceOne(
      component,
      new RegExp('<' + tag + '>[^<]*</' + tag + '>', 'g'),
      () => '<' + tag + '>' + value + '</' + tag + '>'
    );
  };
  for (const [turn, step] of [
    ['CLOCKWISE', 'INC'],
    ['ANTICLOCKWISE', 'DEC'],
  ]) {
    // Use Delta's normal wheel events for drag too. Speeds are not angles.
    const tag = turn + '_CODE_DEFAULT_IM';
    const code = one([...component.matchAll(new RegExp('<' + tag + '>([^<]*)</' + tag + '>', 'g'))], tag)[1];
    assert(code.includes('K:AP_MACH_VAR_' + step) && code.includes('K:AP_SPD_VAR_' + step));
    setCode(turn + '_CODE_DRAG_IM', code.replace(/[ \t]+(?=\r?\n)/g, ''));
  }
  setCode(
    'LEFT_SINGLE_CODE',
    '(L:C17_MACHIAS,bool) if{ (A:AIRSPEED MACH,mach) 100 * near (&gt;K:AP_MACH_VAR_SET) } els{ (A:AIRSPEED INDICATED,knots) near (&gt;K:AP_SPD_VAR_SET) }'
  );
  return component;
}

module.exports = function afcsControls(g, xml) {
  const node = (id) =>
    one(
      g.nodes.filter((n) => n.name === id),
      id
    );
  const clip = (id, path, ...aliases) => {
    const a = one(
      g.animations.filter((a) => a.name === id || aliases.includes(a.name)),
      id + ' clip'
    );
    assert.deepEqual(a.channels, [{ sampler: 0, target: { node: g.nodes.indexOf(node(id)), path } }], id);
    return a;
  };

  // Asobo_EX1 Autopilot_ParametersFn uses a one-based FD index as the payload.
  for (const [id, index] of [
    ['BUTTON_FD', 1],
    ['BUTTON_FD_2', 2],
  ]) {
    clip(id, 'translation');
    const button = new RegExp(
      '(<NODE_ID>' +
        id +
        '</NODE_ID>\\s*<TOOLTIPID>[^<]*</TOOLTIPID>\\s*<LEFT_SINGLE_CODE>)[^<]*</LEFT_SINGLE_CODE>',
      'g'
    );
    xml = replaceOne(
      xml,
      button,
      (_, start) => start + index + ' (&gt;K:TOGGLE_FLIGHT_DIRECTOR)</LEFT_SINGLE_CODE>'
    );
  }
  xml = replaceOne(
    xml,
    /<Component ID="Knob_SPD_SEL" Node="Knob_SPD_SEL">[\s\S]*?<\/Component>/g,
    speedControl
  );

  // The Delta pushbutton template resolves the animation by NODE_ID.
  const button = 'PushButton_IAS_MACH';
  assert(xml.includes('<NODE_ID>' + button + '</NODE_ID>') && !xml.includes(button + 'Action'));
  clip(button, 'translation', button + 'Action').name = button;

  // The native vertical-speed template already handles input and direction.
  // Reuse Delta's 100-step local Y rotation without changing any binary data.
  // The wheel's 90-degree mounting rotation belongs outside the animated node.
  const wheelId = 'wheel_autopilot_vert_speed';
  assert.match(
    xml,
    /<UseTemplate Name="ASOBO_AUTOPILOT_Knob_VerticalSpeed_Template">\s*<NODE_ID>wheel_autopilot_vert_speed<\/NODE_ID>\s*<ANIM_NAME>wheel_autopilot_vert_speed<\/ANIM_NAME>/
  );
  const wheel = node(wheelId);
  const index = g.nodes.indexOf(wheel);
  const panel = node('AFCSPANEL');
  const frameId = 'RR17_VS_WHEEL_FRAME';
  const source = one(clip('Knob_SPD_SEL', 'rotation').samplers, 'speed selector sampler');
  const output = g.accessors[source.output];
  assert(output.type === 'VEC4' && output.count === 101 && source.interpolation === 'LINEAR');
  const animation = {
    name: wheelId,
    channels: [{ sampler: 0, target: { node: index, path: 'rotation' } }],
    samplers: [{ ...source }],
  };
  const bound = g.animations.filter(
    (a) => a.name === wheelId || a.channels.some((c) => c.target.node === index)
  );
  if (g.nodes.some((n) => n.name === frameId)) {
    const frame = node(frameId);
    assert(panel.children.includes(g.nodes.indexOf(frame)) && !panel.children.includes(index));
    assert.deepEqual(frame.children, [index]);
    assert.deepEqual(bound, [animation]);
  } else {
    assert.deepEqual(bound, [], 'Unexpected V/S wheel animation');
    const pos = panel.children.indexOf(index);
    assert(
      pos >= 0 &&
        wheel.translation &&
        !wheel.matrix &&
        wheel.rotation?.[2] > 0.707 &&
        wheel.rotation[3] > 0.707
    );
    const frame = {
      name: frameId,
      extensions: { ASOBO_unique_id: { id: frameId } },
      translation: wheel.translation,
      rotation: wheel.rotation,
      children: [index],
    };
    panel.children[pos] = g.nodes.push(frame) - 1;
    delete wheel.translation;
    delete wheel.rotation;
    g.animations.push(animation);
  }
  return { g, xml };
};
