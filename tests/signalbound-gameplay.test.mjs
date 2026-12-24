import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../signalbound-gameplay.js', import.meta.url), 'utf8');
const context = { window: {} };
vm.runInNewContext(source, context);
const gameplay = context.window.SIGNALBOUND_GAMEPLAY;

test('day keys use UTC dates', () => {
  assert.equal(gameplay.dayKey(new Date('2026-04-15T23:59:59-07:00')), '2026-04-16');
});

test('route conditions stay stable during a day and rotate for other days', () => {
  const day = new Date('2026-04-16T08:00:00Z');
  const sameDay = new Date('2026-04-16T22:00:00Z');
  const modifiers = ['2026-04-16', '2026-04-17', '2026-04-18', '2026-04-19', '2026-04-20']
    .map(value => gameplay.modifierFor('luna', new Date(`${value}T12:00:00Z`)).id);

  assert.equal(gameplay.modifierFor('luna', day).id, gameplay.modifierFor('luna', sameDay).id);
  assert.ok(new Set(modifiers).size > 1);
});

test('invalid route ids return a harmless default and unknown modifier ids are rejected', () => {
  assert.equal(gameplay.modifierFor('').id, 'clear-skies');
  assert.equal(gameplay.getModifier('user-supplied-modifier'), null);
});

test('the route catalog can produce every defined condition', () => {
  const ids = new Set(Array.from({ length: 100 }, (_, index) =>
    gameplay.modifierFor(`route-${index}`, new Date('2026-04-16T00:00:00Z')).id
  ));

  assert.deepEqual([...ids].sort(), ['clear-skies', 'rich-vein', 'signal-storm', 'unstable-frontier']);
});

test('daily bounties are deterministic and scale from route rewards', () => {
  const routes = [{ id: 'luna', name: 'Luna-3', reward: 20 }, { id: 'echo', name: 'Echo-9', reward: 35 }];
  const first = gameplay.dailyBounty(routes, new Date('2026-04-16T00:00:00Z'));
  const again = gameplay.dailyBounty(routes, new Date('2026-04-16T23:00:00Z'));
  const route = routes.find(item => item.id === first.routeId);

  assert.deepEqual(JSON.parse(JSON.stringify(first)), JSON.parse(JSON.stringify(again)));
  assert.equal(first.reward, Math.max(10, Math.ceil(route.reward * 0.75)));
  assert.equal(gameplay.dailyBounty([], new Date('2026-04-16T00:00:00Z')), null);
});

test('daily bounties reject invalid route rewards', () => {
  assert.equal(gameplay.dailyBounty([{ id: 'broken', name: 'Broken', reward: NaN }]), null);
  assert.equal(gameplay.dailyBounty([{ id: 'broken', name: 'Broken', reward: -1 }]), null);
});

test('condition effects round trip durations and rewards safely', () => {
  const clearSkies = gameplay.getModifier('clear-skies');
  const richVein = gameplay.getModifier('rich-vein');

  assert.equal(gameplay.durationSeconds(100, clearSkies), 85);
  assert.equal(gameplay.durationSeconds(1, clearSkies), 1);
  assert.equal(gameplay.researchReward(100, richVein), 120);
  assert.equal(gameplay.researchReward(-5, richVein), 0);
});

test('hull risk is bounded after modifier and defensive reductions', () => {
  const unstable = gameplay.getModifier('unstable-frontier');
  const clear = gameplay.getModifier('clear-skies');

  assert.equal(gameplay.hullRisk(0.95, unstable), 1);
  assert.equal(gameplay.hullRisk(0.02, clear, 0.1), 0);
  assert.equal(gameplay.hullRisk(0.1, unstable, 0.05), 0.13);
});

test('event odds remain between zero and the supported maximum', () => {
  const storm = gameplay.getModifier('signal-storm');
  const clear = gameplay.getModifier('clear-skies');

  assert.ok(Math.abs(gameplay.eventChance(0.4, storm) - 0.6) < Number.EPSILON * 2);
  assert.equal(gameplay.eventChance(0.9, storm), 0.95);
  assert.equal(gameplay.eventChance(-0.2, clear), 0);
});

test('offline expedition progress respects the selected pause and hour caps', () => {
  assert.equal(gameplay.offlineElapsedSeconds(120, 3600, 0), 120);
  assert.equal(gameplay.offlineElapsedSeconds(120, 4 * 3600, 2), 120 + 2 * 3600);
});

test('station data and research production respect levels and caps', () => {
  assert.equal(gameplay.stationProduction(4 * 3600, 2, 1), 4);
  assert.equal(gameplay.stationProduction(24 * 3600, 8, 3), 48);
  assert.equal(gameplay.stationProduction(24 * 3600, 0, 3), 0);
  assert.equal(gameplay.researchProduction(4 * 3600, 2, 1), 20);
  assert.equal(gameplay.researchProduction(4 * 3600, 8, 0), 0);
});

test('mission stages progress at thirds and stop at arrival', () => {
  assert.equal(gameplay.missionStage(0, 300), 0);
  assert.equal(gameplay.missionStage(100, 300), 1);
  assert.equal(gameplay.missionStage(200, 300), 2);
  assert.equal(gameplay.missionStage(300, 300), 3);
  assert.equal(gameplay.missionStage(600, 300), 3);
  assert.equal(gameplay.missionStageTitle(2), 'Return');
  assert.equal(gameplay.missionStageTitle(3), 'Arrived');
});

test('early mission salvage returns partial value only after a checkpoint', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(gameplay.missionSalvage(100, 4, 0))), { data: 0, resources: 0 });
  assert.deepEqual(JSON.parse(JSON.stringify(gameplay.missionSalvage(100, 4, 1))), { data: 35, resources: 1 });
  assert.deepEqual(JSON.parse(JSON.stringify(gameplay.missionSalvage(100, 4, 2))), { data: 65, resources: 2 });
  assert.deepEqual(JSON.parse(JSON.stringify(gameplay.missionSalvage(100, 4, 3))), { data: 0, resources: 0 });
});
