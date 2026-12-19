'use strict';

// Small offline interpreter for the arithmetic used by the XML gauge tests.
// Compile each Value separately. A new frame retains SimVars, never operand stacks.
const binary = new Map([
  ['+', (a, b) => a + b], ['-', (a, b) => a - b],
  ['*', (a, b) => a * b], ['/', (a, b) => a / b],
  ['min', Math.min], ['max', Math.max],
  ['==', (a, b) => +(a === b)], ['!=', (a, b) => +(a !== b)],
  ['>', (a, b) => +(a > b)], ['>=', (a, b) => +(a >= b)],
  ['<', (a, b) => +(a < b)], ['<=', (a, b) => +(a <= b)],
  ['and', (a, b) => +(!!a && !!b)], ['or', (a, b) => +(!!a || !!b)],
]);

function compile(body) {
  const source = body.replace(/\(\*[\s\S]*?\*\)/g, ' ')
    .replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&')
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (_, n) =>
      String.fromCodePoint(/^x/i.test(n) ? parseInt(n.slice(1), 16) : Number(n)));
  const tokens = source.match(/\([^()]*\)|[{}]|[^\s(){}]+|[()]/g) || [];
  let i = 0;
  function block() {
    const ops = [];
    while (i < tokens.length && tokens[i] !== '}') {
      const token = tokens[i++];
      if (token === 'if') {
        const yes = branch();
        let no = [];
        if (tokens[i] === 'els') { i++; no = branch(); }
        ops.push({yes, no});
      } else if (token === '!' || binary.has(token)) {
        ops.push(token);
      } else if (Number.isFinite(Number(token))) {
        ops.push(Number(token));
      } else {
        const match = /^\(\s*(>?)\s*([A-Za-z]:[^,()]+)(?:,[^()]*)?\)$/.exec(token);
        if (!match) throw Error('Unsupported gauge token ' + token);
        ops.push({key: match[2].trim(), write: !!match[1]});
      }
    }
    return ops;
  }
  function branch() {
    if (tokens[i++] !== '{') throw Error('Expected { in gauge branch');
    const ops = block();
    if (tokens[i++] !== '}') throw Error('Unclosed gauge branch');
    return ops;
  }
  const ops = block();
  if (i !== tokens.length) throw Error('Unexpected } in gauge');
  return ops;
}

let lastXml, program;
module.exports = (xml, vars, onWrite = () => {}) => {
  // Regression tests typically run many simulation ticks on the same XML.
  if (xml !== lastXml) {
    const clean = String(xml).replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<Comment\b[^>]*>[\s\S]*?<\/Comment\s*>/gi, ' ')
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
    program = Array.from(clean.matchAll(/<Value\b[^>]*>([\s\S]*?)<\/Value\s*>/gi),
      match => compile(match[1]));
    if (!program.length) throw Error('No gauge Value sections found');
    lastXml = xml;
  }
  const stack = [];
  function pop() {
    if (!stack.length) throw Error('Gauge RPN stack underflow');
    return stack.pop();
  }
  function run(ops) {
    for (const op of ops) {
      if (typeof op === 'number') stack.push(op);
      else if (op === '!') stack.push(+!pop());
      else if (typeof op === 'string') {
        const right = pop();
        stack.push(binary.get(op)(pop(), right));
      } else if (op.yes) run(pop() ? op.yes : op.no);
      else if (op.write) {
        const value = pop();
        vars[op.key] = value;
        onWrite(op.key, value);
      } else stack.push(Number(vars[op.key] ?? 0));
    }
  }
  for (const ops of program) {
    stack.length = 0;
    run(ops);
  }
  return vars;
};
