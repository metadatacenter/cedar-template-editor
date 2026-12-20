const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../app/scripts/service/resource.service.js'), 'utf8');
function load(pages, urls) {
  let factory;
  const angular = {copy: structuredClone, module: () => ({service: (_, f) => {factory = f;}})};
  vm.runInNewContext(source, {define: (_, fn) => fn(angular), URL});
  const calls = [];
  const baseUrls = Object.assign({getUsers: () => '/users', getGroups: () => '/groups'}, urls);
  const service = factory({}, {doCall: (url, ok, fail) => {
    calls.push(url);
    const page = pages[url];
    if (page instanceof Error) fail(page); else ok({data: page});
  }}, {get: x => x}, {}, {}, baseUrls, {}, {}, {});
  return {service, calls};
}
for (const key of ['users', 'groups']) {
  test(`${key}: requests 500 per page and follows every page before reporting success`, () => {
    const firstUrl = `/${key}?limit=500`;
    const nextUrl = `/${key}?offset=500&limit=500`;
    const h = load({[firstUrl]: {[key]: ['a'], paging: {next: nextUrl}},
      [nextUrl]: {[key]: ['b'], paging: {}}});
    let result;
    h.service[key === 'users' ? 'getUsers' : 'getGroups'](x => {result = x;}, assert.fail);
    assert.deepEqual([...result[key]], ['a', 'b']);
    assert.deepEqual(h.calls, [firstUrl, nextUrl]);
  });
}
test('a failed next page cannot produce a partial success', () => {
  const h = load({'/users?limit=500': {users: ['a'], paging: {next: '/next'}}, '/next': new Error('offline')});
  let error;
  h.service.getUsers(assert.fail, x => {error = x;});
  assert.equal(error.message, 'offline');
});
test('refuses a next page that downgrades HTTPS to HTTP or leaves the origin', () => {
  for (const next of [
    'http://group.example.org/groups?offset=500&limit=500',
    'https://other.example.org/groups?offset=500&limit=500',
  ]) {
    const h = load(
      {'https://group.example.org/groups?limit=500': {groups: ['a'], paging: {next}}},
      {getGroups: () => 'https://group.example.org/groups'}
    );
    let error;
    h.service.getGroups(assert.fail, x => {error = x;});
    assert.equal(error.data.message, 'Invalid principal pagination');
    assert.deepEqual(h.calls, ['https://group.example.org/groups?limit=500']);
  }
});
