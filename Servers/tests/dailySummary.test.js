const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calendarBounds, collectMetrics, formatSummary, createDailySummaryService } = require('../services/dailySummary');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const instant = new Date('2026-12-29T17:30:00Z'); // 23:00 IST

function fixture() {
  const stored = new Map();
  const query = value => ({ lean: async () => value == null ? null : structuredClone(value) });
  const match = (doc, filter) => Object.entries(filter).every(([key, value]) =>
    value && typeof value === 'object' && '$lte' in value ? doc[key] <= value.$lte : doc[key] === value
  );
  const DailySummary = {
    findById: id => query(stored.get(id)),
    findOneAndUpdate(filter, update, opts) {
      let doc = stored.get(filter._id);
      if (!doc && opts.upsert) {
        doc = structuredClone(update.$setOnInsert);
        stored.set(doc._id, doc);
      } else if (!doc || !match(doc, filter)) return query(null);
      if (update.$set) Object.assign(doc, update.$set);
      if (update.$unset) for (const key of Object.keys(update.$unset)) delete doc[key];
      return query(doc);
    },
    find: () => ({ sort: () => ({ limit: n => query([...stored.values()].sort((a,b) => b.date.localeCompare(a.date)).slice(0,n)) }) })
  };
  const calls = [];
  return {
    stored, calls,
    models: {
      DailySummary,
      Task: { countDocuments: async filter => { calls.push(filter); return filter.status === 'completed' ? 3 : 4; } },
      DSA: { aggregate: async pipeline => { calls.push(pipeline); return [{ reviewed: 4, passed: 2 }]; } },
      Project: { countDocuments: async () => 2 },
      Content: { countDocuments: async () => 1 },
      BodyLog: { findOne: () => ({ select: () => query(null) }) }
    }
  };
}

test('IST calendar date rolls over at 18:30 UTC, not midnight UTC or DSA study-day reset', () => {
  assert.equal(calendarBounds(new Date('2026-12-29T18:29:59Z')).date, '2026-12-29');
  const b = calendarBounds(new Date('2026-12-29T18:30:00Z'));
  assert.equal(b.date, '2026-12-30');
  assert.equal(b.start.toISOString(), '2026-12-29T18:30:00.000Z');
  assert.equal(b.end.toISOString(), '2026-12-30T18:30:00.000Z');
});

test('actual metrics use reviewed events, snapshot time and explicit missing nutrition', async () => {
  const f = fixture();
  const metrics = await collectMetrics(f.models, instant);
  assert.deepEqual(metrics, {
    tasksCompleted:3,tasksOpen:4,dsaReviewed:4,dsaPassed:2,projectsUpdated:2,
    contentStaged:1,gymLogged:false,calories:null,protein:null
  });
  assert.equal(f.calls[0].updatedAt.$gte.toISOString(),'2026-12-28T18:30:00.000Z');
  assert.equal(f.calls[0].updatedAt.$lt.toISOString(),'2026-12-29T17:30:00.001Z');
  assert.match(formatSummary('2026-12-29', metrics), /Nutrition: Not logged/);
  assert.match(formatSummary('2026-12-29', metrics), /DSA: 2 passed \/ 4 reviewed/);
});

test('daily report is immutable and concurrent calls claim delivery only once', async () => {
  const f = fixture();
  const service = createDailySummaryService(f.models);
  const a = await service.generate({ now:instant });
  assert.equal(a.shouldSend,false);
  assert.equal(a.report.telegramStatus,'pending');
  const [b,c] = await Promise.all([
    service.generate({now:instant,deliverTelegram:true}),
    service.generate({now:instant,deliverTelegram:true})
  ]);
  assert.equal(Number(b.shouldSend)+Number(c.shouldSend),1);
  const winner = b.shouldSend ? b : c;
  assert.equal(f.stored.size,1);
  assert.equal(winner.report.generatedAt.toISOString(),instant.toISOString());
  assert.equal(winner.report.telegramClaimId,undefined);
  assert.equal((await service.history())[0].telegramClaimId,undefined);
  assert.equal(await service.confirm('2026-12-29','wrong'),null);
  const sent = await service.confirm('2026-12-29',winner.claimId,instant);
  assert.equal(sent.telegramStatus,'sent');
  const again = await service.confirm('2026-12-29',winner.claimId,new Date(instant.getTime()+1000));
  assert.equal(again.telegramSentAt.toISOString(),instant.toISOString());
  assert.equal((await service.generate({now:instant,deliverTelegram:true})).shouldSend,false);
});

test('ambiguous claim cannot auto-send again; owner release has five-minute guard and invalidates old claim', async () => {
  const f = fixture();
  const svc = createDailySummaryService(f.models);
  const first = await svc.generate({now:instant,deliverTelegram:true});
  assert.equal((await svc.generate({now:instant,deliverTelegram:true})).shouldSend,false);
  assert.equal(await svc.release('2026-12-29',new Date(instant.getTime()+60_000)),null);
  assert.equal(await svc.release('2026-12-28',new Date(instant.getTime()+360_000)),null);
  assert.equal((await svc.release('2026-12-29',new Date(instant.getTime()+360_000))).telegramStatus,'pending');
  const second = await svc.generate({now:new Date(instant.getTime()+360_000),deliverTelegram:true});
  assert.equal(second.shouldSend,true);
  assert.notEqual(second.claimId,first.claimId);
  assert.equal(await svc.confirm('2026-12-29',first.claimId),null);
});

test('workflow is inactive, uses IST, authenticated API, conditional send and safe acknowledgement', () => {
  const workflow = JSON.parse(readFileSync(path.join(__dirname,'../../automation/LifeOS_Daily_Summary.json'),'utf8'));
  assert.equal(workflow.active,false);
  assert.equal(workflow.settings.timezone,'Asia/Kolkata');
  assert.equal(workflow.nodes.find(n=>n.type.endsWith('.scheduleTrigger')).parameters.rule.interval[0].expression,'0 23 * * *');
  const sender = workflow.nodes.find(n=>n.type.endsWith('.telegram'));
  assert.equal(sender.parameters.chatId,'REPLACE_WITH_PRIVATE_CHAT_ID');
  assert.equal(sender.retryOnFail,undefined);
  assert.equal(workflow.nodes.filter(n=>n.type.endsWith('.httpRequest')).every(n=>n.parameters.genericAuthType==='httpHeaderAuth'),true);
  assert.equal(workflow.connections['Telegram delivery claimed?'].main[0][0].node,'Send Telegram report');
  assert.equal(workflow.connections['Telegram delivery claimed?'].main[1][0].node,'Already saved or claimed');
  assert.equal(workflow.connections['Send Telegram report'].main[0][0].node,'Confirm Telegram delivery');
});
