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

test('data-manipulation deleteFieldAddedOntology removes only the matching address-less ontology', () => {
  const schema = loadModule('app/scripts/service/schema.service.js', 'service')({}, {}, {});
  const data = loadModule('app/scripts/service/data-manipulation.service.js', 'service')(
    {}, {}, {}, {}, schema, {$on: () => {}}, {}, {}, {});
  const doid = {acronym: 'DOID', name: 'Human Disease Ontology', iri: 'http://purl.obolibrary.org/obo/doid'};
  const obi = {acronym: 'OBI', name: 'Ontology for Biomedical Investigations', iri: 'http://purl.obolibrary.org/obo/obi'};
  const node = {
    type: 'object',
    _ui: {inputType: 'textfield'},
    properties: {'@id': {type: 'string'}, 'rdfs:label': {type: ['string', 'null']}},
    _valueConstraints: {ontologies: [doid, obi]}
  };
  data.deleteFieldAddedOntology({acronym: 'OBI', name: 'Ontology for Biomedical Investigations'}, node);
  assert.deepEqual(node._valueConstraints.ontologies.map(o => o.acronym), ['DOID']);
});

test('controlled-term controller stages ontology without uri, deduplicates by acronym, and deletes the right entry', () => {
  const Ctor = loadModule('app/scripts/controlled-term/controlled-term.directive.controller.js', 'controller');
  const dataManipulation = {
    termCountOrUnknown: (v) => (typeof v === 'number' ? v : undefined),
    schemaOf: (f) => f,
    getId: () => 'f1'
  };
  const element = {find: () => ({on: () => {}, off: () => {}}), parents: () => ({length: 0, on: () => {}, off: () => {}, modal: () => {}})};
  const scope = {$on: () => {}, $watch: () => {}, field: null};
  const rootScope = {propertiesOf: () => ({}), schemaOf: (f) => f, $broadcast: () => {}, $on: () => {}};
  const vmInst = {};
  const data = {getOntologyTermCount: () => Promise.resolve(undefined)};
  Ctor.call(vmInst, element, {}, {}, rootScope, scope, (fn) => fn && fn(), data, {}, {}, dataManipulation);

  vmInst.valueConstraint = {ontologies: [], branches: [], classes: [], valueSets: []};
  vmInst.field = {_valueConstraints: vmInst.valueConstraint};
  vmInst.currentOntology = {
    info: {
      id: 'DOID',
      name: 'Human Disease Ontology',
      '@id': 'https://data.bioontology.org/ontologies/DOID',
      iri: 'http://purl.obolibrary.org/obo/doid',
      sourceSystem: 'bioportal',
      details: {numberOfClasses: 1200}
    }
  };
  vmInst.stageOntologyValueConstraint();
  assert.equal(vmInst.stagedOntologyValueConstraints.length, 1);
  assert.equal('uri' in vmInst.stagedOntologyValueConstraints[0], false);
  assert.equal(vmInst.stagedOntologyValueConstraints[0].acronym, 'DOID');
  assert.equal(vmInst.stagedOntologyValueConstraints[0].iri, 'http://purl.obolibrary.org/obo/doid');

  vmInst.addOntologyToValueConstraint();
  // Adding a second address-less ontology must NOT collide on undefined === undefined
  vmInst.currentOntology = {
    info: {id: 'OBI', name: 'OBI', '@id': 'https://data.bioontology.org/ontologies/OBI', sourceSystem: 'bioportal'}
  };
  vmInst.stageOntologyValueConstraint();
  vmInst.addOntologyToValueConstraint();
  assert.deepEqual(vmInst.valueConstraint.ontologies.map(o => o.acronym), ['DOID', 'OBI']);

  // Deleting OBI removes only OBI, not DOID
  vmInst.deleteFieldAddedOntology({acronym: 'OBI', sourceSystem: 'bioportal'});
  assert.deepEqual(vmInst.valueConstraint.ontologies.map(o => o.acronym), ['DOID']);
});

test('autocomplete service keys address-less ontologies by iri/acronym instead of undefined uri', () => {
  const seenKeys = [];
  const AutocompleteFactory = loadModule('app/scripts/controlled-term/autocomplete.service.js', 'factory');
  const controlledTermDataService = {
    autocompleteOntology: () => Promise.resolve({collection: []})
  };
  const dataManipulation = {
    schemaOf: (f) => f,
    getValueConstraint: (f) => f._valueConstraints,
    getId: () => 'f1'
  };
  const svc = AutocompleteFactory({}, {}, controlledTermDataService, dataManipulation);
  svc.removeAutocompleteResultsForSource = (_id, _q, key) => { seenKeys.push(['remove', key]); };
  svc.getPage = (_id, _q, _t, key) => { seenKeys.push(['page', key]); return 1; };
  svc.getSize = (_id, _q, _t, key) => { seenKeys.push(['size', key]); return 50; };
  svc.processAutocompleteClassResults = (_id, _q, _t, key) => { seenKeys.push(['process', key]); };

  svc.updateFieldAutocomplete({
    _valueConstraints: {
      ontologies: [
        {acronym: 'DOID', iri: 'http://purl.obolibrary.org/obo/doid'},
        {acronym: 'OBI', sourceSystem: 'bioportal'}
      ]
    }
  }, '*', false);

  assert.ok(seenKeys.some(([op, k]) => op === 'page' && k === 'http://purl.obolibrary.org/obo/doid'));
  assert.ok(seenKeys.some(([op, k]) => op === 'page' && k === 'bioportal:OBI'));
  assert.equal(seenKeys.some(([, k]) => k === undefined), false);
});

test('cedar-terms-modal getAcronym handles missing or non-URL sourceUri without throwing', () => {
  const dirFn = loadModule('app/scripts/modal/cedar-terms-modal.directive.js', 'directive');
  const ddo = dirFn({}, {}, {}, {});
  const vmInst = {};
  const scope = {$on: () => {}, $watch: () => {}};
  const rootScope = {$on: () => {}, $broadcast: () => {}};
  ddo.controller.call(vmInst, () => {}, scope, rootScope, {}, {}, {}, {}, {});
  assert.equal(vmInst.getAcronym(undefined, 'x', 'OntologyClass'), '');
  assert.equal(vmInst.getAcronym('', 'x', 'OntologyClass'), '');
  assert.equal(vmInst.getAcronym('bioportal:OBI', 'x', 'OntologyClass'), 'OBI');
  assert.equal(vmInst.getAcronym('DOID', 'x', 'OntologyClass'), 'DOID');
  assert.equal(vmInst.getAcronym('https://data.bioontology.org/ontologies/DOID', 'x', 'OntologyClass'), 'DOID');
});
