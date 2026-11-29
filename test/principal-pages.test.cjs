const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../app/scripts/service/resource.service.js'), 'utf8');
function load(pages) {
  let factory;
  const angular = {copy: structuredClone, module: () => ({service: (_, f) => {factory = f;}})};
  vm.runInNewContext(source, {define: (_, fn) => fn(angular)});
  const calls = [];
  const service = factory({}, {doCall: (url, ok, fail) => {
    calls.push(url);
    const page = pages[url];
    if (page instanceof Error) fail(page); else ok({data: page});
  }}, {get: x => x}, {}, {}, {getUsers: () => '/users', getGroups: () => '/groups'}, {}, {}, {});
  return {service, calls};
}
for (const key of ['users', 'groups']) {
  test(`${key}: follows every page before reporting success`, () => {
    const h = load({['/' + key]: {[key]: ['a'], paging: {next: '/' + key + '?offset=1'}},
      ['/' + key + '?offset=1']: {[key]: ['b'], paging: {}}});
    let result;
    h.service[key === 'users' ? 'getUsers' : 'getGroups'](x => {result = x;}, assert.fail);
    assert.deepEqual([...result[key]], ['a', 'b']);
    assert.equal(h.calls.length, 2);
  });
}
test('a failed next page cannot produce a partial success', () => {
  const h = load({'/users': {users: ['a'], paging: {next: '/next'}}, '/next': new Error('offline')});
  let error;
  h.service.getUsers(assert.fail, x => {error = x;});
  assert.equal(error.message, 'offline');
});
