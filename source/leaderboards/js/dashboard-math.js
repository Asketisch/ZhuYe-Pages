(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LeaderboardMath = factory();
}(this, function () {
  'use strict';
  function tier(price) {
    if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) return 'unknown';
    if (price === 0) return 'free';
    if (price <= 10) return '10';
    if (price <= 30) return '30';
    if (price <= 100) return '100';
    return 'above';
  }
  function cost(input, output, inputShare) {
    return inputShare * input + (1 - inputShare) * output;
  }
  function frontier(points) {
    return points.filter(function (point) {
      return !points.some(function (other) {
        return other.cost <= point.cost && other.score >= point.score &&
          (other.cost < point.cost || other.score > point.score);
      });
    });
  }
  return { tier: tier, cost: cost, frontier: frontier };
}));
