// The editor's use of GET /bioportal/search, and of POST /bioportal/integrated-search for a stored value set:
// which requests it sends and what it reads from the answers. A replacement for either route has to satisfy
// these tests before the route is removed. Every editor module between
// the caller and $http is the real one. The answers are synthetic and have the shape the route serializes.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scripts = path.join(__dirname, '../app/scripts');
const SERVER = 'https://terminology.test';
const ontologyUrl = acronym => `https://data.bioontology.org/ontologies/${acronym}`;

// The registry lists both ontologies. Only NCIT stands for one held locally: the editor is never told which are.
const ONTOLOGIES = [
  {id: 'NCIT', name: 'NCI Thesaurus', details: {hasSubmissions: true}},
  {id: 'REMOTE', name: 'Remote Only Ontology', details: {hasSubmissions: true}}
];

const BRANCH = 'http://remote.test/onto.owl#Neoplasm';
// A stored rule that admits one EPA list, as a template holds it.
const EPA_LIST = {
  uri: 'https://metadatacenter.test/value-sets/epa-pfas/both', name: 'PFAS', vsCollection: 'EPA-PFAS',
  sourceSystem: 'epa', numTerms: 1200
};

const angular = {
  extend: Object.assign,
  forEach: (items, fn) => Object.entries(items || {}).forEach(([key, value]) => fn(value, key)),
  isArray: Array.isArray,
  isDefined: value => value !== undefined,
  isObject: value => value !== null && typeof value === 'object',
  isUndefined: value => value === undefined
};
const $q = {
  when: value => Promise.resolve(value),
  all: async work => Array.isArray(work) ? Promise.all(work)
    : Object.fromEntries(await Promise.all(Object.entries(work).map(async ([key, value]) => [key, await value])))
};

function load(file, register, ...dependencies) {
  let constructor;
  const module = () => ({[register]: (_, registered) => {constructor = registered;}});
  vm.runInNewContext(fs.readFileSync(path.join(scripts, file), 'utf8'), {
    define: (_, factory) => factory({...angular, module}, {terminologyRestAPI: SERVER}),
    console: {log: () => {}}
  });
  return constructor(...dependencies);
}

const settled = () => new Promise(resolve => setImmediate(resolve));
const plain = value => JSON.parse(JSON.stringify(value));

// A request as its path and decoded parameters, so parameter order does not matter.
function parsed(url) {
  const {origin, pathname, searchParams, hash} = new URL(url);
  assert.equal(origin, SERVER);
  assert.equal(hash, '', `an unencoded # cuts the request short: ${url}`);
  const params = Object.fromEntries(searchParams);
  assert.equal(Object.keys(params).length, [...searchParams].length, `a parameter is repeated: ${url}`);
  return {path: pathname, ...params};
}
const search = params => ({path: '/bioportal/search', limit: '500', offset: '0', ...params});

// The editor's terminology modules over an $http that answers each request with answer(request).
async function editor(answer = () => page([])) {
  const requests = [];
  const messages = [];
  const startup = [];
  const $http = async ({method, url, data}) => {
    const request = parsed(url);
    if (request.path === '/bioportal/ontologies') {
      startup.push(request);
      return {data: structuredClone(ONTOLOGIES), headers: () => null};
    }
    // Integrated search is the one route sent a body.
    assert.equal(method, request.path === '/bioportal/integrated-search' ? 'POST' : 'GET');
    if (method === 'POST') {
      request.body = plain(data);
    }
    requests.push(request);
    return {data: await answer(request), headers: () => null};
  };
  const ui = {
    flashWarning: key => messages.push(key),
    showBackendError: key => messages.push(key)
  };
  const translate = {instant: key => key};
  const urls = load('service/url.service.js', 'service');
  urls.init();
  const http = load('service/controlled-term-http.service.js', 'service',
    load('service/http-builder.service.js', 'service'), urls);
  const backend = load('service/authorized-backend.service.js', 'service', $http, {}, ui, {getToken: () => null}, {});
  const data = load('controlled-term/controlled-term-data.service.js', 'service', ui, http, backend, translate, $q);
  const terms = load('controlled-term/controlled-term.service.js', 'factory', $q, {}, data);
  await data.init();
  return {requests, startup, messages, urls, data, terms, translate};
}

const failure = status => () => Promise.reject({status, data: null});

const hit = (type, iri, prefLabel, source, more = {}) => ({
  id: iri, '@id': iri, '@type': `http://data.bioontology.org/metadata/${type}`, type, prefLabel, notation: null,
  definition: null, source, matchType: 'prefLabel', matchedSynonyms: [], ...more
});

const page = (collection, {offset = 0, next = false} = {}) => ({
  totalCount: offset + collection.length + (next ? 1 : 0), collection, request: {limit: 500, offset},
  currentOffset: offset, paging: next ? {first: 'x', next: 'x', last: 'x'} : {first: 'x', last: 'x'}
});

test('a class search is sent with the query, sources and page it was asked for', async () => {
  const {urls} = await editor();
  const query = 'B & T cell #1+';
  assert.deepEqual(parsed(urls.searchClasses(query, 'NCIT,REMOTE', 20, 3)),
    search({q: query, scope: 'classes', sources: 'NCIT,REMOTE', limit: '20', offset: '40'}));
  assert.deepEqual(parsed(urls.searchClasses(query, '', 20)), search({q: query, scope: 'classes', limit: '20'}));
});

test('starting up reads the ontology list, asks for nothing else and completes', async () => {
  const {startup, requests, data} = await editor();
  assert.deepEqual(startup, [{path: '/bioportal/ontologies'}]);
  assert.deepEqual(requests, []);
  assert.deepEqual(plain(data.getAllOntologies().map(ontology => ontology.id)), ['NCIT', 'REMOTE']);
  // Loaded, so another start asks for nothing.
  assert.equal(await data.init(), true);
  assert.equal(startup.length, 1);
});

test('no terminology address names a value set route or a removed search scope', async () => {
  const {urls} = await editor();
  const built = Object.keys(urls).filter(name => typeof urls[name] === 'function' && name !== 'init').flatMap(name => {
    try {
      return [urls[name]('q', 'NCIT', 'https://example.org/c', 2, 2, 10)].filter(url => typeof url === 'string');
    } catch (e) {
      return [];
    }
  });
  assert.ok(built.some(url => url.includes('/bioportal/search')));
  for (const url of built) {
    assert.doesNotMatch(url, /vs-collections|value-sets|scope=[^&]*value/, url);
  }
});

// The picker an author adds field types, properties and value constraints with.

async function picker(settings, answer) {
  const app = await editor(answer);
  const directive = load('controlled-term/controlled-term-search.directive.js', 'directive', {});
  const tsc = {searchQuery: 'melanoma', ...settings};
  directive.controller.call(tsc, $q, {}, {$watch: () => {}}, () => {}, app.terms, app.data);
  tsc.search();
  await settled();
  return {...app, tsc};
}

const pickerRequests = [
  ['a field type searches the classes of every source',
    {searchMode: 'field', searchScope: 'classes'}, search({q: 'melanoma', scope: 'classes'})],
  ['a field type can be limited to a remote-only source',
    {searchMode: 'field', searchScope: 'classes', selectedOntologies: [{id: 'REMOTE'}]},
    search({q: 'melanoma', scope: 'classes', sources: 'REMOTE'})],
  ['a value constraint searches classes across local and remote sources',
    {searchMode: 'values', searchScope: 'classes', selectedOntologies: [{id: 'NCIT'}, {id: 'REMOTE'}]},
    search({q: 'melanoma', scope: 'classes', sources: 'NCIT,REMOTE'})],
  ['a property is searched for on its own route',
    {searchMode: 'properties', searchScope: 'properties', selectedOntologies: [{id: 'REMOTE'}]},
    {path: '/bioportal/property-search', q: 'melanoma', sources: 'REMOTE', limit: '500', offset: '0'}]
];
for (const [name, settings, expected] of pickerRequests) {
  test(`picker: ${name}`, async () => {
    assert.deepEqual((await picker(settings)).requests, [expected]);
  });
}

test('picker: results keep the served order and show the source each came from', async () => {
  const hits = [
    hit('OntologyClass', 'http://remote.test/onto.owl#M1', 'Melanoma', ontologyUrl('REMOTE')),
    hit('OntologyClass', 'http://ncit.test/C3224', 'Melanoma', ontologyUrl('NCIT') + '/'),
    hit('OntologyClass', 'http://unlisted.test/1', 'Acral melanoma', ontologyUrl('UNLISTED'))
  ];
  const {tsc} = await picker({searchMode: 'values', searchScope: 'classes'}, () => page(hits));
  assert.equal(tsc.resultsFound, true);
  assert.equal(tsc.searchFinished, true);
  assert.deepEqual(plain(tsc.searchResults.map(({prefLabel, source}) => [prefLabel, source.id, source.name])), [
    ['Melanoma', 'REMOTE', 'Remote Only Ontology'],
    ['Melanoma', 'NCIT', 'NCI Thesaurus'],
    ['Acral melanoma', 'UNLISTED', 'UNLISTED']
  ]);
  assert.deepEqual(plain(tsc.searchResults.map(result => result.details)), hits);
});

test('picker: the current term is selected and its details are read from its remote-only source', async () => {
  const iri = 'http://remote.test/onto.owl#M1';
  const tree = [{'@id': iri, prefLabel: 'Melanoma'}];
  const classPath = `/bioportal/ontologies/REMOTE/classes/${encodeURIComponent(iri)}`;
  const {tsc, requests} = await picker(
    {searchMode: 'values', searchScope: 'classes', searchTerm: {uri: iri}},
    request => ({
      '/bioportal/search': page([
        hit('OntologyClass', 'http://ncit.test/C3224', 'Melanoma', ontologyUrl('NCIT')),
        hit('OntologyClass', iri, 'Melanoma', ontologyUrl('REMOTE'))
      ]),
      [classPath]: {'@id': iri, prefLabel: 'Melanoma', hasChildren: true},
      [`${classPath}/tree`]: tree
    })[request.path]);
  assert.deepEqual(requests.slice(1), [{path: classPath}, {path: `${classPath}/tree`}]);
  assert.equal(tsc.selectedResultId, 1);
  assert.equal(tsc.selectedClass['@id'], iri);
  assert.equal(tsc.selectedClass.hasChildren, true);
  assert.equal(tsc.currentOntology.info.id, 'REMOTE');
  assert.deepEqual(plain(tsc.currentOntology.tree), tree);
});

for (const [name, answer, messages] of [
  ['an empty answer', () => page([]), []],
  ['an unavailable BioPortal', failure(502), ['TERMINOLOGY.errorTerminology']],
  ['any other failure', failure(500), ['TERMINOLOGY.errorBioPortal']]
]) {
  test(`picker: ${name} ends the search with nothing found`, async () => {
    const app = await picker({searchMode: 'field', searchScope: 'classes'}, answer);
    assert.equal(app.tsc.resultsFound, false);
    assert.equal(app.tsc.searchFinished, true);
    assert.equal(app.tsc.showSearchPreloader, false);
    assert.deepEqual(app.messages, messages);
  });
}

// The suggestions offered while filling in a field that has value constraints.

async function autocomplete(constraints, answer) {
  const app = await editor(answer);
  const service = load('controlled-term/autocomplete.service.js', 'factory', app.translate, app.terms, app.data,
    {getValueConstraint: () => constraints, getId: () => 'field'});
  const type = async (query, next = false) => {
    app.requests.length = 0;
    const outcomes = await Promise.allSettled(service.updateFieldAutocomplete({}, query, next));
    return {requests: [...app.requests], outcomes, results: plain(service.autocompleteResultsCache.field[query].results)};
  };
  return {...app, type};
}

test('picker: a field\'s values are searched after a property was entered by hand', async () => {
  const {tsc} = await picker({searchMode: 'properties', searchScope: 'properties'});
  tsc.switchToCreate('properties');
  assert.deepEqual([tsc.isCreating(), tsc.isSearching()], [true, false]);
  // Opening the dialog for the field's values sets these two and leaves the picker's mode alone.
  tsc.searchMode = 'values';
  tsc.searchScope = 'classes';
  assert.deepEqual([tsc.isCreating(), tsc.isSearchingClasses()], [false, true]);
});

test('autocomplete: an ontology is searched by acronym and its answer keeps the served order', async () => {
  const {type} = await autocomplete({ontologies: [{acronym: 'REMOTE', uri: ontologyUrl('REMOTE')}]}, () => page([
    hit('OntologyClass', 'http://remote.test/onto.owl#M1', 'Melanoma', ontologyUrl('REMOTE'), {notation: 'M1'}),
    hit('OntologyClass', 'http://remote.test/onto.owl#M2', 'Black tumor', ontologyUrl('REMOTE'),
      {matchType: 'synonym', matchedSynonyms: ['Melanocytic cancer']})
  ]));
  const {requests, results} = await type('melan');
  assert.deepEqual(requests, [search({q: 'melan', scope: 'classes', sources: 'REMOTE', suggest: 'true'})]);
  assert.deepEqual(results, [
    {'@id': 'http://remote.test/onto.owl#M1', notation: 'M1', label: 'Melanoma', fullLabel: 'Melanoma',
      type: 'OntologyClass', source: 'REMOTE', sourceUri: ontologyUrl('REMOTE')},
    {'@id': 'http://remote.test/onto.owl#M2', notation: null, label: 'Black tumor',
      matchedSynonym: 'Melanocytic cancer', fullLabel: 'Black tumor Melanocytic cancer',
      type: 'OntologyClass', source: 'REMOTE', sourceUri: ontologyUrl('REMOTE')}
  ]);
});

test('autocomplete: a branch is searched by source, root and depth', async () => {
  const {type} = await autocomplete({branches: [{acronym: 'REMOTE', uri: BRANCH, maxDepth: 3}]}, () => page([
    hit('OntologyClass', 'http://remote.test/onto.owl#M1', 'Melanoma', ontologyUrl('REMOTE'))
  ]));
  const {requests, results} = await type('melan');
  assert.deepEqual(requests, [search({
    q: 'melan', scope: 'classes', source_acronym: 'REMOTE', term_iri: BRANCH, max_depth: '3', suggest: 'true'
  })]);
  assert.deepEqual(results.map(({label, source, sourceUri}) => [label, source, sourceUri]),
    [['Melanoma', 'REMOTE', BRANCH]]);
});

test('autocomplete: further pages are searched for until there is no next link', async () => {
  const term = n => hit('OntologyClass', `http://remote.test/onto.owl#M${n}`, `Melanoma ${n}`, ontologyUrl('REMOTE'));
  const {type} = await autocomplete({ontologies: [{acronym: 'REMOTE', uri: ontologyUrl('REMOTE')}]},
    ({offset}) => offset === '0' ? page([term(1), term(2)], {next: true}) : page([term(2), term(3)], {offset: 500}));
  await type('melan');
  const second = await type('melan', true);
  assert.deepEqual(second.requests,
    [search({q: 'melan', scope: 'classes', sources: 'REMOTE', suggest: 'true', offset: '500'})]);
  assert.deepEqual(second.results.map(result => result.label), ['Melanoma 1', 'Melanoma 2', 'Melanoma 3']);
  assert.deepEqual((await type('melan', true)).requests, []);
});

test('autocomplete: each source is searched separately, so one that fails leaves the others\' answers', async () => {
  const {type, messages} = await autocomplete(
    {ontologies: ['REMOTE', 'NCIT'].map(acronym => ({acronym, uri: ontologyUrl(acronym)}))},
    ({sources}) => sources === 'REMOTE' ? failure(502)()
      : page([hit('OntologyClass', 'http://ncit.test/C3224', 'Melanoma', ontologyUrl('NCIT'))]));
  const {requests, results} = await type('melan');
  assert.deepEqual(requests.map(request => request.sources), ['REMOTE', 'NCIT']);
  assert.deepEqual(results.map(({label, source}) => [label, source]), [['Melanoma', 'NCIT']]);
  assert.deepEqual(messages, ['TERMINOLOGY.errorTerminology']);
});

test('autocomplete: an empty answer is shown as no results', async () => {
  const {type} = await autocomplete({ontologies: [{acronym: 'REMOTE', uri: ontologyUrl('REMOTE')}]});
  assert.deepEqual((await type('melan')).results, [{label: 'GENERIC.NoResults'}]);
});

// Integrated search answers with the envelope of a POST, which has a total and no links.
const integrated = body => ({path: '/bioportal/integrated-search', body: {
  valueConstraints: {ontologies: [], branches: [], classes: [], valueSets: [EPA_LIST]}, limit: 500, offset: 0, ...body
}});
const chemical = n => hit('OntologyClass', `https://comptox.test/DTXSID${n}`, `PFAS ${n}`, 'EPA-PFAS',
  {sourceSystem: 'epa'});
const answered = (collection, offset, totalCount) =>
  ({totalCount, collection, request: {limit: 500, offset}, currentOffset: offset});

test('autocomplete: a stored EPA list is searched by the text typed and offers its answers', async () => {
  const {type} = await autocomplete({valueSets: [EPA_LIST]}, () => answered([chemical(1), chemical(2)], 0, 2));
  const typed = await type('pfas');
  assert.deepEqual(typed.requests, [integrated({inputText: 'pfas'})]);
  assert.deepEqual(typed.results.map(({label, source, sourceUri}) => [label, source, sourceUri]),
    [['PFAS 1', 'EPA-PFAS', EPA_LIST.uri], ['PFAS 2', 'EPA-PFAS', EPA_LIST.uri]]);
  assert.deepEqual((await type('pfas', true)).requests, [], 'everything was read');
});

test('autocomplete: a list longer than a page is read on until its total is reached', async () => {
  const {type} = await autocomplete({valueSets: [EPA_LIST]},
    ({body}) => answered([chemical(body.offset + 1)], body.offset, 1200));
  assert.deepEqual((await type('pfas')).requests, [integrated({inputText: 'pfas'})]);
  assert.deepEqual((await type('pfas', true)).requests, [integrated({inputText: 'pfas', offset: 500})]);
  const last = await type('pfas', true);
  assert.deepEqual(last.requests, [integrated({inputText: 'pfas', offset: 1000})]);
  assert.deepEqual(last.results.map(({label}) => label), ['PFAS 1', 'PFAS 501', 'PFAS 1001']);
  assert.deepEqual((await type('pfas', true)).requests, []);
});

test('autocomplete: listing a whole EPA list sends no text', async () => {
  const {type} = await autocomplete({valueSets: [EPA_LIST]}, () => answered([chemical(1)], 0, 1));
  const {requests, results} = await type('*');
  assert.deepEqual(requests, [integrated()]);
  assert.deepEqual(results.map(({label}) => label), ['PFAS 1']);
});

test('autocomplete: answers listed one by one are offered from the field, whatever their type and source', async () => {
  const {type} = await autocomplete({classes: [
    {uri: 'https://cadsr.test/v1', label: 'Melanoma, NOS', prefLabel: 'Melanoma, NOS', type: 'Value', source: 'CADSR-VS'},
    {uri: 'http://remote.test/onto.owl#M1', label: 'Melanoma', type: 'OntologyClass', source: 'REMOTE'},
    {uri: 'https://cadsr.test/v2', label: 'Other', prefLabel: 'Other', type: 'Value', source: 'CADSR-VS'}
  ]});
  const typed = await type('melan');
  assert.deepEqual(typed.requests, []);
  assert.deepEqual(typed.results.map(({label, type, source}) => [label, type, source]),
    [['Melanoma, NOS', 'Value', 'CADSR-VS'], ['Melanoma', 'OntologyClass', 'REMOTE']]);
});

test('autocomplete: unfiltered lists do not use the search route', async () => {
  const {type} = await autocomplete({
    ontologies: [{acronym: 'REMOTE', uri: ontologyUrl('REMOTE')}],
    branches: [{acronym: 'REMOTE', uri: BRANCH, maxDepth: 3}]
  });
  assert.deepEqual((await type('*')).requests, [
    {path: '/bioportal/ontologies/REMOTE/classes', limit: '500', offset: '0'},
    {path: `/bioportal/ontologies/REMOTE/classes/${encodeURIComponent(BRANCH)}/descendants`, limit: '500', offset: '0'}
  ]);
});
