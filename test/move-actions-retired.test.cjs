const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadModule(relPath, registerKey) {
  let captured;
  const mod = {};
  mod[registerKey] = (_, fn) => { captured = fn; };
  const angular = {
    copy: structuredClone,
    forEach: (list, fn) => {
      if (Array.isArray(list)) list.forEach(fn);
    },
    isArray: Array.isArray,
    isUndefined: (v) => v === undefined,
    isDefined: (v) => v !== undefined,
    isObject: (v) => v !== null && typeof v === 'object',
    extend: Object.assign,
    module: () => mod
  };
  const jQuery = () => ({on: () => {}, off: () => {}, find: () => ({on: () => {}})});
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', relPath), 'utf8'), {
    define: (_, factory) => factory(angular),
    jQuery,
    $: jQuery,
    setTimeout: () => {},
    Promise
  });
  return captured;
}

test('terms modal template omits move/sortable controls and keeps delete', () => {
  const html = fs.readFileSync(
    path.join(__dirname, '..', 'app/scripts/modal/cedar-terms-modal.directive.html'),
    'utf8'
  );
  assert.equal(html.includes('ui-sortable'), false);
  assert.equal(html.includes('Move to top'), false);
  assert.equal(html.includes('Move to...'), false);
  assert.equal(html.includes('applyChange'), false);
  assert.equal(html.includes('terms.delete($index)'), true);
});

test('terms modal controller omits move authoring and ignores stored moves in applyActions', () => {
  const dirFn = loadModule('app/scripts/modal/cedar-terms-modal.directive.js', 'directive');
  const ddo = dirFn({}, {}, {}, {});
  const vmInst = {};
  const scope = {$on: () => {}, $watch: () => {}};
  const rootScope = {$on: () => {}, $broadcast: () => {}};
  ddo.controller.call(vmInst, () => {}, scope, rootScope, {}, {}, {}, {}, {});

  assert.equal(vmInst.sortableOptions, undefined);
  assert.equal(vmInst.applyChange, undefined);

  const items = [
    {termUri: 'urn:a', label: 'A'},
    {termUri: 'urn:b', label: 'B'},
    {termUri: 'urn:c', label: 'C'}
  ];
  const result = vmInst.applyActions(items, [
    {action: 'move', termUri: 'urn:c', to: 0},
    {action: 'delete', termUri: 'urn:b'}
  ]);
  assert.deepEqual(result.map(i => i.termUri), ['urn:a', 'urn:c']);
});

test('data-manipulation applyActions applies delete and ignores stored move actions', () => {
  const schema = loadModule('app/scripts/service/schema.service.js', 'service')({}, {}, {});
  const data = loadModule('app/scripts/service/data-manipulation.service.js', 'service')(
    {}, {}, {}, {}, schema, {$on: () => {}}, {}, {}, {});

  const items = [
    {'@id': 'urn:a', label: 'A'},
    {'@id': 'urn:b', label: 'B'},
    {'@id': 'urn:c', label: 'C'}
  ];
  const result = data.applyActions(items, [
    {action: 'move', termUri: 'urn:c', to: 0},
    {action: 'delete', termUri: 'urn:b'}
  ]);
  assert.deepEqual(result.map(i => i['@id']), ['urn:a', 'urn:c']);
});

test('autocomplete service does not fetch terms for stored move actions', () => {
  const AutocompleteFactory = loadModule('app/scripts/controlled-term/autocomplete.service.js', 'factory');
  let fetched = 0;
  const controlledTermDataService = {
    getClassById: () => { fetched += 1; return Promise.resolve({}); },
    getValueTermById: () => { fetched += 1; return Promise.resolve({}); }
  };
  const dataManipulation = {
    schemaOf: (f) => f,
    getValueConstraint: (f) => f._valueConstraints,
    getId: () => 'f1'
  };
  const svc = AutocompleteFactory({}, {}, controlledTermDataService, dataManipulation);
  const promises = svc.updateFieldAutocomplete({
    _valueConstraints: {
      actions: [
        {action: 'move', termUri: 'urn:outside:1', source: 'LOINC', sourceUri: 'urn:loinc', type: 'OntologyClass', to: 0},
        {action: 'move', termUri: 'urn:outside:2', source: 'VS', sourceUri: 'urn:vs', type: 'Value', to: 1}
      ]
    }
  }, '*', false);

  assert.equal(fetched, 0);
  assert.equal(promises.length, 0);
});
