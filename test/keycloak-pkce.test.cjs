const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../app/scripts/handlers/KeycloakUserHandler.js'), 'utf8');

// Loads the handler against an adapter that records the options each sign-in starts with.
function handler() {
  const calls = {};
  const context = {
    window: {location: {origin: 'https://cedar.example.org'}},
    Keycloak(config) {
      calls.config = config;
      return {init: options => { calls.init = options; return Promise.resolve(true); }};
    }
  };
  vm.runInNewContext(source, context);
  return {handler: new context.KeycloakUserHandler(), calls};
}

test('sign-in binds the authorization code to the page with PKCE', async () => {
  const {handler: keycloak, calls} = handler();
  let authenticated;
  await keycloak.initUserHandler(value => { authenticated = value; }, () => assert.fail('init failed'));
  assert.equal(authenticated, true);
  assert.equal(calls.init.pkceMethod, 'S256');
  assert.equal(calls.init.silentCheckSsoRedirectUri, 'https://cedar.example.org/silent-check-sso.html');
  assert.equal(calls.config.url, 'https://auth.example.org');
});
