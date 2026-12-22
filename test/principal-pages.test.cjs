const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require('node:path').join(__dirname, '../app/scripts/service/resource.service.js'), 'utf8');
function load(pages, urls, held = false) {
  let factory;
  const angular = {copy: structuredClone, module: () => ({service: (_, f) => {factory = f;}})};
  vm.runInNewContext(source, {define: (_, fn) => fn(angular), URL});
  const calls = [];
  const baseUrls = Object.assign({getUsers: () => '/users', getGroups: () => '/groups'}, urls);
  const requests = [];
  const answer = ({url, ok, fail}) => {
    const page = pages[url];
    if (page instanceof Error) fail(page); else ok({data: page});
  };
  const service = factory({}, {doCall: (request, ok, fail) => {
    calls.push(request.url);
    requests.push({url: request.url, timeout: request.timeout, ok, fail, answer() { answer(this); }});
    if (!held) requests.at(-1).answer();
  }}, {get: url => ({url})}, {}, {}, baseUrls, {}, {}, {}, {defer: () => Promise.withResolvers()});
  return {service, calls, requests};
}
test('groups: requests 500 per page and follows every page before reporting success', () => {
  const firstUrl = '/groups?limit=500';
  const nextUrl = '/groups?offset=500&limit=500';
  const h = load({[firstUrl]: {groups: ['a'], paging: {next: nextUrl}},
    [nextUrl]: {groups: ['b'], paging: {}}});
  let result;
  h.service.getGroups(x => {result = x;}, assert.fail);
  assert.deepEqual([...result.groups], ['a', 'b']);
  assert.deepEqual(h.calls, [firstUrl, nextUrl]);
});
test('a failed next page cannot produce a partial success', () => {
  const h = load({'/groups?limit=500': {groups: ['a'], paging: {next: '/next'}}, '/next': new Error('offline')});
  let error;
  h.service.getGroups(assert.fail, x => {error = x;});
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

const ids = users => Array.from(users, user => user.id);
const people = (...names) => names.map(id => ({id}));
const everyone = () => true;
const settled = async promise => {
  let state = 'pending';
  promise.then(() => { state = 'resolved'; }, () => { state = 'rejected'; });
  await new Promise(resolve => setImmediate(resolve));
  return state;
};
test('no service reads the whole user directory', () => {
  assert.equal(load({}).service.getUsers, undefined);
});
test('a user search sends its text as one encoded parameter', async () => {
  const url = "/users?limit=50&q=O%27Neil%20%26%20S%C3%B8n%20%231%2B%25";
  const h = load({[url]: {users: []}});
  assert.deepEqual(ids(await h.service.createUserSearch().find("O'Neil & Søn #1+%", everyone, 8)), []);
  assert.deepEqual(h.calls, [url]);
});
test('a user search reads on past users it leaves out, and stops once it has enough', async () => {
  const h = load({
    '/users?limit=50&q=a': {users: people('member', 'owner'), paging: {next: '/users?limit=50&q=a&offset=2'}},
    '/users?limit=50&q=a&offset=2': {users: people('b', 'c'), paging: {next: '/users?limit=50&q=a&offset=4'}},
  });
  const accept = user => !['member', 'owner'].includes(user.id);
  assert.deepEqual(ids(await h.service.createUserSearch().find('a', accept, 2)), ['b', 'c']);
  assert.equal(h.calls.length, 2);
});
test('a new user search cancels the one before it, whose late answer or failure is dropped', async () => {
  for (const late of [{users: people('late')}, new Error('cancelled')]) {
    const h = load({'/users?limit=50&q=a': late, '/users?limit=50&q=ab': {users: people('ab')}}, {}, true);
    const search = h.service.createUserSearch();
    const first = search.find('a', everyone, 8);
    assert.equal(await settled(h.requests[0].timeout), 'pending');
    const second = search.find('ab', everyone, 8);
    assert.equal(await settled(h.requests[0].timeout), 'resolved');
    assert.equal(search.hasAnswered('ab'), false);
    h.requests[1].answer();
    h.requests[0].answer();
    assert.deepEqual(ids(await second), ['ab']);
    assert.equal(await settled(first), 'pending');
    assert.equal(search.hasAnswered('ab'), true);
    assert.equal(search.hasAnswered('a'), false);
  }
});
test('a failed user search is rejected, and one abandoned by its page is not', async () => {
  const h = load({'/users?limit=50&q=a': new Error('offline')}, {}, true);
  const search = h.service.createUserSearch();
  const failed = search.find('a', everyone, 8);
  h.requests[0].answer();
  await assert.rejects(failed, /offline/);
  assert.equal(search.hasAnswered('a'), false);
  const abandoned = search.find('a', everyone, 8);
  search.cancel();
  h.requests[1].answer();
  assert.equal(await settled(abandoned), 'pending');
});
test('Enter waits for the search of the text shown, until another key or leaving the input', async () => {
  const h = load({'/users?limit=50&q=ab': {users: people('ab')}}, {}, true);
  const search = h.service.createUserSearch();
  const press = (which, value) => search.keyPressed({which, target: {value}});
  assert.equal(search.isAwaited('ab'), false);
  press(13, 'ab ');
  assert.equal(search.isAwaited('ab'), true);
  assert.equal(search.isAwaited('abc'), false);
  press(27, 'ab');
  assert.equal(search.isAwaited('ab'), false);
  press(13, 'ab');
  search.left();
  assert.equal(search.isAwaited('ab'), false);
  press(13, '');
  assert.equal(search.isAwaited(''), false);
  const found = search.find('ab', everyone, 8);
  h.requests[0].answer();
  await found;
  press(13, 'ab');
  assert.equal(search.isAwaited('ab'), false, 'the matches shown are chosen from instead');
});
test('Enter waits again for a text answered before another search failed', async () => {
  const h = load({'/users?limit=50&q=a': {users: people('a')}, '/users?limit=50&q=ab': new Error('offline')});
  const search = h.service.createUserSearch();
  await search.find('a', everyone, 8);
  await assert.rejects(search.find('ab', everyone, 8), /offline/);
  assert.equal(search.hasAnswered('a'), false);
  search.keyPressed({which: 13, target: {value: 'a'}});
  assert.equal(search.isAwaited('a'), true);
});
