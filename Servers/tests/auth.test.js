const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createLoginLimit } = require('../middleware/loginLimit');

let server, base, token;
const password = 'test-only-password';
process.env.JWT_SECRET = 'test-only-secret-32-bytes-or-more-not-for-production';
process.env.N8N_CALLBACK_SECRET = 'test-only-automation-key-not-for-production';
before(async () => {
  process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash(password, 4);
  server = require('../app').listen(0, '127.0.0.1');
  await new Promise(resolve => server.on('listening', resolve));
  base = 'http://127.0.0.1:' + server.address().port;
});
after(() => new Promise(resolve => server.close(resolve)));
const request = (path, options) => fetch(base + '/api' + path, options);
const json = body => ({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});

test('private dashboard, DSA and project endpoints reject anonymous requests', async () => {
  for (const path of ['/dashboard','/dsa/getDeck','/projects','/task','/content','/body','/daily-summaries']) {
    const response = await request(path);
    assert.equal(response.status, 401, path);
  }
});
test('automation key is restricted to callback routes', async () => {
  const headers = {'X-LifeOS-Automation-Key':process.env.N8N_CALLBACK_SECRET};
  assert.equal((await request('/dashboard',{headers})).status,401);
  assert.equal((await request('/daily-summaries',{headers})).status,401);
  assert.equal((await request('/daily-summaries/2026-12-29/retry-email',{...json({confirmedNotDelivered:true}),headers:{...headers,'Content-Type':'application/json'}})).status,401);
  assert.equal((await request('/automation/daily-summary',json({deliverEmail:true}))).status,401);
  assert.equal((await request('/automation/daily-summary',{...json({deliverEmail:true,deliverTelegram:true}),headers:{...headers,'Content-Type':'application/json'}})).status,400);
  assert.equal((await request('/automation/daily-summary/2026-12-29/email-sent',{...json({}),headers:{...headers,'Content-Type':'application/json'}})).status,400);

  assert.equal((await request('/daily-summaries/2026-12-29/retry-telegram',{...json({confirmedNotDelivered:true}),headers:{...headers,'Content-Type':'application/json'}})).status,401);
  assert.equal((await request('/automation/daily-summary',json({deliverTelegram:true}))).status,401);
  assert.equal((await request('/automation/daily-summary',{...json({deliverTelegram:'true'}),headers:{...headers,'Content-Type':'application/json'}})).status,400);
  assert.equal((await request('/automation/daily-summary/2026-12-29/telegram-sent',{...json({}),headers:{...headers,'Content-Type':'application/json'}})).status,400);

  assert.equal((await request('/task/create',{...json({}),headers:{...headers,'Content-Type':'application/json'}})).status,400);
  assert.equal((await request('/task/create',json({}))).status,401);
});
test('password sign-in issues scoped JWT; malformed, modified and expired tokens fail', async () => {
  assert.equal((await request('/auth/login',json({password:'wrong'}))).status,401);
  assert.equal((await request('/auth/login',json({password:42}))).status,400);
  const response = await request('/auth/login',json({password}));
  assert.equal(response.status,200);
  ({token} = await response.json());
  assert.equal((await request('/auth/me',{headers:{Authorization:'Bearer '+token}})).status,200);
  const expired = jwt.sign({role:'admin'},process.env.JWT_SECRET,{issuer:'lifeos',audience:'lifeos-workspace',subject:'workspace-owner',expiresIn:-1});
  for (const bad of ['junk',token+'x',expired]) assert.equal((await request('/auth/me',{headers:{Authorization:'Bearer '+bad}})).status,401);
});
test('unknown CORS origins are rejected and readiness reflects database disconnect', async () => {
  assert.equal((await request('/auth/me',{headers:{Origin:'https://untrusted.example'}})).status,403);
  assert.equal((await request('/ready')).status,503);
});
test('rate limiter blocks repeated attempts and resets after its window', () => {
  let time = 0, allowed = 0, blocked = 0;
  const limiter = createLoginLimit({limit:2,windowMs:1000,now:()=>time});
  const req = {ip:'127.0.0.1'};
  const res = {set(){}, status(n){assert.equal(n,429);return this;},json(){blocked++;}};
  const next = () => allowed++;
  limiter(req,res,next); limiter(req,res,next); limiter(req,res,next);
  assert.equal(allowed,2); assert.equal(blocked,1);
  time = 1001; limiter(req,res,next); assert.equal(allowed,3);
});
