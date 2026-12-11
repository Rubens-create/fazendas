import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const loadConfig = require('next/dist/server/config').default;

test('allows multipart uploads larger than 33 MB through the Next proxy', async () => {
  const config = await loadConfig('phase-production-build', process.cwd());
  assert.equal(config.experimental.middlewareClientMaxBodySize, 50 * 1024 * 1024);
});
