const test = require('node:test');
const assert = require('node:assert/strict');
const { tier, cost, frontier } = require('../source/leaderboards/js/dashboard-math.js');

test('subscription budgets keep exact boundaries in the lower bracket', () => {
  assert.deepEqual([null, -1, 0, 0.01, 10, 10.01, 30, 30.01, 100, 100.01].map(tier),
    ['unknown', 'unknown', 'free', '10', '10', '30', '30', '100', '100', 'above']);
});

test('API cost uses the selected share of input tokens', () => {
  assert.equal(cost(2, 10, 0.75), 4);
  assert.equal(cost(2, 10, 0.5), 6);
});

test('frontier keeps equal choices and removes dominated choices', () => {
  const points = [
    { id: 'a', cost: 1, score: 80 },
    { id: 'b', cost: 1, score: 80 },
    { id: 'c', cost: 2, score: 80 },
    { id: 'd', cost: 2, score: 90 },
    { id: 'e', cost: 1, score: 70 }
  ];
  assert.deepEqual(frontier(points).map(p => p.id), ['a', 'b', 'd']);
});
