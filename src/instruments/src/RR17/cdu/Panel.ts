const glyph = {
  A: 'M0 7L2.5 0 5 7M1 4.5H4',
  B: 'M0 7V0H3Q5 0 5 1.7T3 3.4H0M3 3.4Q5 3.4 5 5.2T3 7H0',
  C: 'M5 1Q4 0 2.5 0Q0 0 0 3.5T2.5 7Q4 7 5 6',
  D: 'M0 7V0H2Q5 0 5 3.5T2 7Z',
  E: 'M5 0H0V7H5M0 3.5H4',
  F: 'M5 0H0V7M0 3.5H4',
  G: 'M5 1Q4 0 2.5 0Q0 0 0 3.5T2.5 7Q4 7 5 6V3.8H3',
  H: 'M0 0V7M5 0V7M0 3.5H5',
  I: 'M1 0H4M2.5 0V7M1 7H4',
  J: 'M1 0H5V5Q5 7 2.5 7T0 5',
  K: 'M0 0V7M5 0L0 4.5M2 2.7L5 7',
  L: 'M0 0V7H5',
  M: 'M0 7V0L2.5 5 5 0V7',
  N: 'M0 7V0L5 7V0',
  O: 'M2.5 0Q0 0 0 3.5T2.5 7T5 3.5T2.5 0Z',
  P: 'M0 7V0H3Q5 0 5 2T3 4H0',
  Q: 'M2.5 0Q0 0 0 3.5T2.5 7T5 3.5T2.5 0M3 5L5 7',
  R: 'M0 7V0H3Q5 0 5 2T3 4H0M2.5 4L5 7',
  S: 'M5 1Q4 0 2.5 0Q0 0 0 1.7Q0 3 2.5 3.5T5 5.3Q5 7 2.5 7Q1 7 0 6',
  T: 'M0 0H5M2.5 0V7',
  U: 'M0 0V4.8Q0 7 2.5 7T5 4.8V0',
  V: 'M0 0L2.5 7 5 0',
  W: 'M0 0L1 7 2.5 2.5 4 7 5 0',
  X: 'M0 0L5 7M5 0L0 7',
  Y: 'M0 0L2.5 3.5 5 0M2.5 3.5V7',
  Z: 'M0 0H5L0 7H5',
  0: 'M2.5 0Q0 0 0 3.5T2.5 7T5 3.5T2.5 0ZM.5 5.8L4.5 1.2',
  1: 'M1 1.5L2.5 0V7M1 7H4',
  2: 'M0 1.6Q.6 0 2.5 0Q5 0 5 1.7Q5 3 3 4.4L0 7H5',
  3: 'M0 .7Q1 0 2.5 0Q5 0 5 1.6T2.5 3.4H2Q5 3.4 5 5.2T2.5 7Q1 7 0 6.3',
  4: 'M4 7V0L0 4.8H5',
  5: 'M5 0H.6L0 3.4Q1 3 2.5 3Q5 3 5 5T2.5 7Q1 7 0 6.3',
  6: 'M4.5 0Q0 0 0 4.8Q0 7 2.5 7T5 5T2.5 3Q1 3 0 4',
  7: 'M0 0H5L1.5 7',
  8: 'M2.5 0Q.2 0 .2 1.7T2.5 3.4T4.8 1.7T2.5 0M2.5 3.4Q0 3.4 0 5.2T2.5 7T5 5.2T2.5 3.4',
  9: 'M.5 7Q5 7 5 2.2Q5 0 2.5 0T0 2T2.5 4Q4 4 5 3',
  '<': 'M4.5 1.4L.5 3.5 4.5 5.6',
  '>': 'M.5 1.4L4.5 3.5 .5 5.6',
  '(': 'M3.5 0Q1 3.5 3.5 7',
  ')': 'M1.5 0Q4 3.5 1.5 7',
  '-': 'M.5 3.5H4.5',
  '+': 'M0 3.5H5M2.5 1V6',
  '/': 'M0 7L5 0',
  '.': 'M2.5 6.5V7',
  ':': 'M2.5 1.8V2M2.5 5V5.2',
  '?': 'M0 1.5Q.4 0 2.5 0Q5 0 5 1.8Q5 3 2.5 4V4.8M2.5 6.7V7',
  '*': 'M2.5 1V6M0 2L5 5M0 5L5 2',
  '→': 'M0 3.5H5M2.5 1L5 3.5 2.5 6',
  '←': 'M5 3.5H0M2.5 1L0 3.5 2.5 6',
  'Δ': 'M0 7L2.5 0 5 7Z',
  '°': 'M2.5 0A1.4 1.4 0 1 1 2.49 0Z',
  "'": 'M3 0L2 2',
};
const phosphors = {
  amber: { glass: '#241005', text: '#fff125', highlight: '#ffed20', ink: '#482008', weight: 0.93 },
  green: { glass: '#010605', text: '#63ff4c', highlight: '#58f941', ink: '#063609', weight: 0.8 },
};

export function drawPanel(view) {
  const palette = view.amber ? phosphors.amber : phosphors.green;
  const out = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1004" viewBox="0 0 1080 1004">' +
      '<rect width="1080" height="1004" fill="' + palette.glass + '"/>',
  ];
  function text(t, x, y, w, h, align, rev?) {
    if (!t) return;
    t = String(t).toUpperCase();
    const len = t.length * w;
    x -= align === 'right' ? len : align === 'center' ? len / 2 : 0;
    if (rev)
      out.push(
        '<rect x="' +
          (x - 2) +
          '" y="' +
          (y - h * 0.7) +
          '" width="' +
          (len + 4) +
          '" height="' +
          h * 1.4 +
          '" fill="' +
          palette.highlight +
          '"/>'
      );
    out.push(
      '<g fill="none" stroke-linejoin="round" stroke-linecap="round" stroke-width="' +
        (rev ? 0.48 : palette.weight) +
        '" stroke="' +
        (rev ? palette.ink : palette.text) +
        '">'
    );
    for (let i = 0; i < t.length; i++) {
      const d = glyph[t[i]];
      if (d)
        out.push(
          '<path transform="translate(' +
            (x + (i + 0.17) * w) +
            ' ' +
            (y - h / 2) +
            ') scale(' +
            w * 0.131 +
            ' ' +
            h / 7 +
            ')" d="' +
            d +
            '"/>'
        );
    }
    out.push('</g>');
  }
  const maxWidth = view.msgLit || view.focus ? 820 : 1020;
  text(view.title, 540, 53, Math.min(41, maxWidth / view.title.length), 44, 'center');
  if (view.msgLit) {
    out.push('<g aria-label="MSG">');
    text('MSG', 32, 53, 27, 30, 'left', true);
    out.push('</g>');
  }
  if (view.focus) text('MCK', 1048, 53, 27, 30, 'right', true);
  for (let i = 0; i < 6; i++) {
    const row = view.rows[i] || [],
      y = [197, 333, 469, 605, 741, 877][i];
    if (view.airdrop && row[6]) {
      const center = row[6];
      const mid = center.x || 540;
      for (const [label, data, x, align, limit, reverse] of [
        [row[2], row[0], 30, 'left', mid - 188, row[4]],
        [center.label, center.value, mid, 'center', 262, center.reverse],
        [row[3], row[1], 1050, 'right', 890 - mid, row[5]],
      ]) {
        text(label, x, y - 59, Math.min(38, limit / Math.max(1, (label || '').length)), 36, align);
        text(data, x, y, Math.min(43, limit / Math.max(1, (data || '').length)), 48, align, reverse);
      }
      continue;
    }
    for (let j = 0; j < 2; j++) {
      const t = row[j] || '',
        align = j ? 'right' : 'left',
        x = j ? 1050 : 30;
      if (view.airdrop) {
        const label = row[j + 2] || '';
        const limit = row[3 - j] ? 488 : 1010;
        text(label, x, y - 59, Math.min(38, limit / Math.max(1, label.length)), 36, align);
        text(t, x, y, Math.min(43, (row[1 - j] ? 494 : 1010) / Math.max(1, t.length)), 48, align, !!row[j + 4]);
      } else {
        text(row[j + 2], x, y - 61, 30, 33, align);
        text(t, x, y, Math.min(42, 494 / Math.max(1, t.length)), 53, align, !!row[j + 4]);
      }
    }
  }
  text('(' + (view.message || view.scratch || '').slice(0, 18), 28, 965, 40, 44, 'left');
  text(')', 788, 965, 40, 44, 'left');
  text(view.count || '1/1', 1046, 965, Math.min(38, 195 / (view.count || '1/1').length), 42, 'right');
  out.push('</svg>');
  return out.join('');
}
