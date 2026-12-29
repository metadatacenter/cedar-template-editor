const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// The shared icon rule paints every icon in the primary color, which disappears on a filled control unless the
// control asks for the inverse tone.
const FILLED = /\b(btn-save|badge-button|btn-additional-info|pf-(?:btn|keybar__btn)--primary)\b/;
const app = path.join(__dirname, '../app');

function templates(directory) {
  return fs.readdirSync(directory, {withFileTypes: true}).flatMap(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? templates(file) : entry.name.endsWith('.html') ? [file] : [];
  });
}

test('every filled button that holds an icon asks for the inverse icon tone', () => {
  const found = [];
  for (const file of [...templates(path.join(app, 'scripts')), path.join(app, 'index.html')]) {
    for (const [, attributes, body] of fs.readFileSync(file, 'utf8').matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)) {
      if (!FILLED.test(attributes) || !/\bfa\b/.test(body)) continue;
      found.push(path.basename(file));
      assert.match(attributes, /data-cedar-icon-tone="inverse"/, `${path.relative(app, file)}: <button${attributes}>`);
    }
  }
  assert.ok(found.length >= 7, `only ${found.length} filled buttons with an icon were found`);
});
