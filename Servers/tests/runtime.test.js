const { test } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { spawnSync } = require('node:child_process');
const { configIssues, parseOrigins } = require('../config/runtime');

const valid = {
  NODE_ENV: 'production',
  MONGO_URI: 'mongodb://127.0.0.1:27017/lifeos-test',
  JWT_SECRET: 'test-only-data-not-production-secret-32',
  ADMIN_PASSWORD_HASH: bcrypt.hashSync('test-only-password', 10),
  FRONTEND_URL: 'https://example.invalid',
  N8N_CALLBACK_SECRET: 'another-test-only-data-not-production-secret'
};
test('production configuration succeeds with valid scoped credentials and origin', () => {
  assert.deepEqual(configIssues(valid), []);
  assert.deepEqual(parseOrigins('https://example.invalid/, https://other.invalid'), ['https://example.invalid','https://other.invalid']);
});
test('missing or malformed settings identify names without revealing secret values', () => {
  const marker = 'should-never-be-printed';
  const issues = configIssues({ NODE_ENV:'production', MONGO_URI:marker, JWT_SECRET:marker, ADMIN_PASSWORD_HASH:marker });
  for (const key of ['MONGO_URI','JWT_SECRET','ADMIN_PASSWORD_HASH','FRONTEND_URL']) assert(issues.some(x=>x.startsWith(key)));
  assert(!issues.join(' ').includes(marker));
  assert.throws(() => parseOrigins('https://example.invalid/api'));
  assert.throws(() => parseOrigins('*'));
});
test('reject weak callback keys and insecure origins without silently downgrading authentication', () => {
  assert(configIssues({...valid,N8N_CALLBACK_SECRET:valid.JWT_SECRET}).some(x=>x.startsWith('N8N_CALLBACK_SECRET')));
  assert(configIssues({...valid,FRONTEND_URL:'http://example.invalid'}).some(x=>x.startsWith('FRONTEND_URL')));
  assert(configIssues({...valid,PORT:'0'}).some(x=>x.startsWith('PORT')));
});
test('server exits nonzero with actionable diagnostics before a MongoDB connection when config is invalid', () => {
  const result = spawnSync(process.execPath,['server.js'], {
    cwd:require('node:path').join(__dirname,'..'),
    env:{...process.env,NODE_ENV:'production',MONGO_URI:'INVALID_TEST_URI',JWT_SECRET:'INVALID_TEST_SECRET',ADMIN_PASSWORD_HASH:'INVALID_TEST_PASSWORD',FRONTEND_URL:'',N8N_CALLBACK_SECRET:''},
    encoding:'utf8', timeout:5000
  });
  assert.equal(result.status,1);
  for (const key of ['MONGO_URI','JWT_SECRET','ADMIN_PASSWORD_HASH','FRONTEND_URL']) assert(result.stderr.includes(key));
  assert(!result.stderr.includes('INVALID_TEST_'));
});
