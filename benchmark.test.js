const test = require('node:test');
const assert = require('node:assert/strict');
const {defaults, simulate} = require('./physics');
const {presets, fresh, validate, ruleDefaults} = require('./store');
const {violations} = require('./analysis');

// Keep each body's frontal area, drag and height together. Only vary the
// listed choices so zero friction and arbitrarily small wheels cannot win.
function candidates() {
  const cars = [];
  for (const name of ['Classic wedge', 'Stock block', 'Low-profile racer'])
    for (const weight of [4.5, 4.75, 5])
      for (const balance of [0.75, 1, 1.25, 1.5])
        for (const spin of [3, 4])
          for (const wheel of [1.7, 2.6])
            for (const axle of [0.075, 0.12]) {
              const body = presets.find(p => p.name === name);
              const car = {...body, weight, balance, spin, wheel, axle};
              if (!violations(car, ruleDefaults).length) cars.push(car);
            }
  return cars;
}

test('benchmark presets match the fastest eligible combinations on all three example tracks', () => {
  const cars = candidates();
  assert.equal(cars.length, 288);
  const state = fresh();
  assert.deepEqual(state.cars.map(c => c.name), ['Classic wedge', 'Rear-weighted wedge']);
  for (const length of [358, 442, 526]) {
    const track = {...defaults, length};
    const ranked = cars.map(car => ({car, run: simulate(car, track)}))
      .filter(({run}) => run.finished).sort((a, b) => a.run.time - b.run.time);
    for (const [name, eligible] of [
      ['Benchmark · 4 stock wheels', c => c.spin === 4 && c.wheel === 2.6],
      ['Benchmark · 3 stock wheels', c => c.wheel === 2.6],
      ['Benchmark · 3 light wheels', () => true]
    ]) {
      const best = ranked.find(({car}) => eligible(car));
      const preset = presets.find(p => p.name === name);
      assert.deepEqual(preset, {...best.car, name});
      validate({...state, track, cars: [state.cars[0], preset]});
    }
  }
});
