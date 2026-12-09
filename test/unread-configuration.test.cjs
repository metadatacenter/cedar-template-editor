const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const app = path.join(root, 'app');

// A configuration key that nothing reads looks exactly like one that works, so a key whose reader
// was removed stays in the file and misleads whoever edits it next. Each test here collects the keys
// a configuration declares and fails on any that no code reads. A key counts as read when the code
// that reads the configuration contains a property access (`.key`), a string or bracket access
// (`'key'`, `["key"]`), or a destructuring of it (`{key} = config`, `({key}) =>`). An object literal
// that only writes the key, such as `{key: 1}`, does not count.

function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isRead(key, corpus) {
  const k = escape(key);
  return new RegExp(`\\.${k}(?![\\w$])`).test(corpus) ||
      new RegExp(`(['"\`])${k}\\1`).test(corpus) ||
      new RegExp(`\\{[^{}]*(?<![\\w$])${k}(?![\\w$])[^{}]*\\}(?:\\s*=(?!=)|\\s*\\)\\s*=>)`).test(corpus);
}

// Returns the property names `value` declares, down to `depth` levels of objects. An array is not a
// level: the properties of the objects in it count as the properties of the array's own level. A
// key that starts with `_comment` documents the file, because JSON has no comments, and is skipped.
function declaredKeys(value, depth = Infinity) {
  const keys = new Set();
  const walk = (node, level) => {
    if (Array.isArray(node)) {
      node.forEach((item) => walk(item, level));
    } else if (node !== null && typeof node === 'object' && level < depth) {
      for (const [key, child] of Object.entries(node)) {
        if (!key.startsWith('_comment')) {
          keys.add(key);
        }
        walk(child, level + 1);
      }
    }
  };
  walk(value, 0);
  return [...keys].sort();
}

// Returns the keys among `keys` that `corpus` never reads and `allowlist` does not explain.
function unreadKeys(keys, corpus, allowlist = {}) {
  return keys.filter((key) => !Object.hasOwn(allowlist, key) && !isRead(key, corpus));
}

function filesUnder(dir, extensions, excluded = []) {
  const found = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (excluded.includes(full)) {
      continue;
    }
    if (entry.isDirectory()) {
      found.push(...filesUnder(full, extensions, excluded));
    } else if (extensions.includes(path.extname(entry.name))) {
      found.push(full);
    }
  }
  return found;
}

function read(file) {
  return fs.readFileSync(file, 'utf8');
}

function readJson(relative) {
  return JSON.parse(read(path.join(app, relative)));
}

// The source template of version.js only assigns globals, so the targets of its assignments are
// removed before it joins the corpus. What remains are the globals it reads to compose others.
const versionSource = read(path.join(app, 'config/src/version.js'));

// The editor's own code: its scripts and templates, its pages, its module loader configuration and
// its build. The unit tests are left out, because a key that only a test reads is still a key the
// editor ignores.
const appCorpus = [
  ...filesUnder(path.join(app, 'scripts'), ['.js', '.html'], [path.join(app, 'scripts/unit')]),
  ...['index.html', 'silent-check-sso.html', 'require-config.js'].map((file) => path.join(app, file)),
  path.join(root, 'gulpfile.js')
].map(read).join('\n') + '\n' + versionSource.replace(/window\.[\w$]+\s*=(?!=)/g, '');

// The configuration files the editor's services load. Each service receives the parsed file through
// a RequireJS `json!` dependency and reads its keys directly. The two files the build generates are
// checked in their tracked source form under config/src/.
const serviceConfigs = {
  'field-type-service.conf.json': 'service/field-type.service.js',
  'header-service.conf.json': 'layout/header.service.js',
  'messaging-service.conf.json': 'service/messaging.service.js',
  'rich-text-config-service.conf.json': 'service/rich-text-config.service.js',
  'u-i-settings-service.conf.json': 'service/ui-settings.service.js',
  'src/url-service.conf.json': 'service/url.service.js'
};

test('every configuration file a service loads is loaded through the dependency this test expects', () => {
  for (const [file, service] of Object.entries(serviceConfigs)) {
    const loaded = 'json!config/' + file.replace(/^src\//, '');
    assert.ok(read(path.join(app, 'scripts', service)).includes(loaded), `${service} loads ${loaded}`);
  }
  const loaders = filesUnder(path.join(app, 'scripts'), ['.js'], [path.join(app, 'scripts/unit')])
      .map(read).join('\n').match(/json!config\/[\w./-]+/g);
  const expected = [...Object.keys(serviceConfigs), 'src/embeddable-editor-config.json']
      .map((file) => 'json!config/' + file.replace(/^src\//, ''));
  assert.deepEqual([...new Set(loaders)].sort(), [...new Set(expected)].sort(),
      'a configuration file loaded by a service this test does not cover needs a test of its own');
});

test('every key in the service configuration files is read by the editor', () => {
  // The rich-text configuration is handed to CKEditor whole, so only its top-level keys, the names
  // of configurations the editor asks for, are the editor's to read. CKEditor's options are checked
  // against CKEditor below.
  const depth = {'rich-text-config-service.conf.json': 1};
  for (const file of Object.keys(serviceConfigs)) {
    const keys = declaredKeys(readJson(path.join('config', file)), depth[file]);
    assert.ok(keys.length > 0, `${file} declares keys`);
    assert.deepEqual(unreadKeys(keys, appCorpus), [], `keys of ${file} that nothing reads`);
  }
});

test('every CKEditor option in the rich-text configuration is one CKEditor reads', () => {
  const ckeditor = read(path.join(app, 'bower_components/ng-ckeditor/libs/ckeditor/ckeditor.js'));
  const configs = readJson('config/rich-text-config-service.conf.json');
  for (const [name, options] of Object.entries(configs)) {
    const allowlist = {};
    // CKEditor reads a named toolbar as `config["toolbar_" + config.toolbar]`, a concatenation
    // that the text of its bundle cannot show for any one name.
    if (typeof options.toolbar === 'string' && ckeditor.includes('config["toolbar_"+')) {
      allowlist['toolbar_' + options.toolbar] = 'read by the name its toolbar option gives';
    }
    assert.deepEqual(unreadKeys(declaredKeys(options, 1), ckeditor, allowlist), [],
        `options of the ${name} rich-text configuration that CKEditor does not read`);
  }
});

test('every global version.js sets is read by the editor or its build', () => {
  const globals = [...versionSource.matchAll(/window\.([\w$]+)\s*=(?!=)/g)].map(([, name]) => name);
  assert.ok(globals.length > 0, 'version.js sets globals');
  assert.deepEqual(unreadKeys(globals, appCorpus), [], 'globals of version.js that nothing reads');
});

// The configuration this host gives the embeddable editor: the file CeeConfigService loads, and every
// key a controller adds to a copy of it before assigning the copy to the editor.
function ceeConfigKeys() {
  const keys = new Set(declaredKeys(readJson('config/src/embeddable-editor-config.json'), 1));
  const scripts = filesUnder(path.join(app, 'scripts'), ['.js'], [path.join(app, 'scripts/unit')]);
  for (const source of scripts.map(read)) {
    const copies = source.matchAll(/([\w$]+)\s*=\s*(?:angular\.copy\()?CeeConfigService\.getConfig\(\)/g);
    for (const [, name] of copies) {
      for (const [, key] of source.matchAll(new RegExp(`(?<![\\w$.])${escape(name)}\\.([\\w$]+)\\s*=(?!=)`, 'g'))) {
        keys.add(key);
      }
    }
  }
  return [...keys].sort();
}

// Returns the property names a TypeScript interface declares, or null when `source` lacks it.
function interfaceKeys(source, name) {
  const match = new RegExp(`export interface ${name}(?:\\s+extends\\s+([^{]+))?\\s*\\{`).exec(source);
  if (!match) {
    return null;
  }
  const keys = [];
  if (match[1]) {
    for (const parent of match[1].split(',')) {
      const parentName = parent.trim().split(/[\s<]/, 1)[0];
      const parentKeys = parentName ? interfaceKeys(source, parentName) : null;
      if (parentKeys) keys.push(...parentKeys);
    }
  }
  const body = source.slice(match.index, source.indexOf('\n}', match.index));
  keys.push(...[...body.matchAll(/^\s+([A-Za-z_$][\w$]*)\??:/gm)].map(([, key]) => key));
  return keys;
}

test('the host adds the read-only setting to the configuration it gives the embeddable editor', () => {
  assert.ok(ceeConfigKeys().includes('readOnlyMode'), 'the controller-added keys are found');
});

test('every key this host gives the embeddable editor is one the installed package declares', (t) => {
  const declarations = path.join(root, 'node_modules/cedar-embeddable-editor/cedar-embeddable-editor.d.ts');
  if (!fs.existsSync(declarations)) {
    t.skip('the embeddable editor package is not installed');
    return;
  }
  const accepted = interfaceKeys(read(declarations), 'CeeConfig');
  assert.ok(accepted && accepted.length > 0, 'the package declares CeeConfig');
  assert.deepEqual(ceeConfigKeys().filter((key) => !accepted.includes(key)), [],
      'keys the embeddable editor does not accept');
});

test('every key this host gives the embeddable editor is one the editor\'s source reads', (t) => {
  // CEE spells every key it reads once, in this map, and its own tests hold the map to the keys
  // its components read. The source sits beside this repository on a workstation and not in CI.
  const reader = path.join(root, '../cedar-embeddable-editor/src/app/modules/shared/util/config-reader.ts');
  if (!fs.existsSync(reader)) {
    t.skip('the embeddable editor source is not checked out beside this repository');
    return;
  }
  const source = read(reader);
  const map = source.slice(source.indexOf('export const CEE_CONFIG_KEY = {'));
  const readByCee = [...map.slice(0, map.indexOf('}')).matchAll(/^\s+[\w$]+:\s*'([\w$]+)'/gm)]
      .map(([, key]) => key);
  assert.ok(readByCee.length > 0, 'the editor source spells its configuration keys');
  assert.deepEqual(ceeConfigKeys().filter((key) => !readByCee.includes(key)), [],
      'keys the embeddable editor never reads');
});

test('the check reports a key nothing reads and accepts one that is read', () => {
  const corpus = [
    'var delay = config.delay;',
    "var limit = config['requestLimit'];",
    'const {stickyThreshold, scrollSelector: selector} = config;'
  ].join('\n');
  const config = {
    _comment: 'documentation',
    delay: 1,
    requestLimit: 2,
    stickyThreshold: 3,
    scrollSelector: 'x',
    nested: [{neverRead: true}],
    retired: false
  };
  const keys = declaredKeys(config);
  assert.ok(!keys.includes('_comment'));
  assert.deepEqual(unreadKeys(keys, corpus), ['nested', 'neverRead', 'retired']);
  assert.deepEqual(unreadKeys(keys, corpus, {nested: 'reason', neverRead: 'reason'}), ['retired']);
  assert.ok(!isRead('delay', 'config.delayed; config.myDelay;'), 'a longer name does not count');
  assert.ok(!isRead('delay', 'service.init({delay: 1000});'), 'writing the key does not count');
  assert.ok(isRead('delay', 'const show = ({delay}) => delay;'), 'a destructured parameter counts');
});
