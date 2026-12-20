const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function load(name) {
  let make;
  const angular = {copy: structuredClone, module: () => ({service: (_, ctor) => {make = ctor;}})};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../app/scripts/service/' + name + '.service.js'), 'utf8'),
    {define: (_, factory) => factory(angular)});
  return make;
}
const schema = load('schema')({}, {}, {});
const data = load('data-manipulation')({}, {}, {}, {}, schema, {$on: () => {}}, {}, {}, {});
for (const bound of [false, true]) {
  for (const value of [false, true, undefined]) {
    test('preserves Boolean metadata on resize, bound=' + bound + ', default=' + value, () => {
      const original = {type: 'object', 'schema:identifier': 'Frozen', _ui: {inputType: 'boolean'},
        _annotations: {note: {'@value': 'local'}}, properties: {'@value': {type: ['boolean', 'null']}},
        _valueConstraints: {booleanType: 'xsd:boolean', requiredValue: true}};
      if (bound) original._valueConstraintRef = {id: 'urn:constraint', version: '1.2.2'};
      if (value !== undefined) original._valueConstraints.defaultValue = value;
      for (const editor of [data, schema]) {
        const field = {...structuredClone(original), minItems: 0, maxItems: 3};
        editor.setMinMax(field);
        assert.deepEqual(field.items, original);
        assert.equal(schema.getDefaultValueConstraint(field), value);
        assert.equal(data.getUserDefinedDefaultValue(field), value ?? null);
        delete field.minItems;
        editor.setMinMax(field);
        assert.deepEqual(field, original);
      }
    });
  }
}
