const test = require('node:test');
const assert = require('node:assert');
const app = require('../src/app');
const http = require('http');

test('Health endpoint returns status ok and database connected', async (t) => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;

  try {
    const res = await fetch(`http://localhost:${port}/api/health`);
    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.strictEqual(body.status, 'ok');
    assert.strictEqual(body.service, 'certichain-server');
    assert.strictEqual(body.database, 'connected');
  } finally {
    server.close();
  }
});
