import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveApiUrl } from '../src/config/apiUrl.mjs';
test('backend origin and /api suffix resolve to one normalized API base', () => {
  for (const value of ['https://example.invalid','https://example.invalid/','https://example.invalid/api','https://example.invalid/api/'])
    assert.equal(resolveApiUrl(value,{production:true}),'https://example.invalid/api');
});
test('local fallback is permitted only for development', () => {
  assert.equal(resolveApiUrl(''),'http://localhost:5000/api');
  assert.throws(()=>resolveApiUrl('',{production:true}));
  assert.throws(()=>resolveApiUrl('http://localhost:5000/api',{production:true}));
});
test('reject duplicate API path, query, fragments and embedded credentials', () => {
  for (const value of ['https://example.invalid/api/api','https://example.invalid/api?x=1','https://example.invalid/#x','https://name:pass@example.invalid'])
    assert.throws(()=>resolveApiUrl(value,{production:true}));
});
