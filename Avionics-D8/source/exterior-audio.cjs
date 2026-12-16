'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const sound = require('./engine-sound.cjs');

// Queue only the player's C-17 audio. The installer owns all file writes,
// backups and layout changes. Preserve opt-in across later gauge-only updates.
module.exports = function exteriorAudio(root, local, requested) {
  const { content } = JSON.parse(fs.readFileSync(path.join(root, 'layout.json'), 'utf8'));
  function find(relative) {
    const rows = content.filter(row => row.path.toLowerCase() === relative.toLowerCase());
    assert(rows.length <= 1, 'Duplicate audio layout entry for ' + relative);
    return rows[0]?.path;
  }
  const xmlPath = find('SimObjects/Airplanes/C17/Sound/sound.xml');
  if (!xmlPath || !fs.existsSync(path.join(root, xmlPath))) {
    assert(!requested, 'Missing C-17 player Sound/sound.xml or layout entry');
    return false;
  }
  const xml = fs.readFileSync(path.join(root, xmlPath), 'utf8');
  const installed = sound.remove(xml) !== xml;
  if (!requested && !installed) return false;

  const pending = new Map([[xmlPath, Buffer.from(sound(xml))]]);
  const dir = path.posix.dirname(xmlPath);
  for (const [file, bytes] of sound.assets()) {
    const target = dir + '/' + file;
    const relative = find(target) || target;
    // Do not take over an unrelated wave file on the first opt-in.
    if (!installed && fs.existsSync(path.join(root, relative))) {
      assert(fs.readFileSync(path.join(root, relative)).equals(bytes), 'Existing audio file conflict for ' + relative);
    }
    pending.set(relative, bytes);
  }
  for (const [relative, bytes] of pending) {
    const conflict = [...local.keys()].find(key => key.toLowerCase() === relative.toLowerCase());
    assert(!conflict || (conflict === relative && bytes.equals(local.get(conflict))),
      'Local payload conflict for ' + relative);
  }
  for (const [relative, bytes] of pending) local.set(relative, bytes);
  return true;
};
