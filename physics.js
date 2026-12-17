/* SI inside the solver. UI inputs retain the units on the workbench. */
(function (root) {
  'use strict';
  const G = 9.80665, IN = 0.0254, OZ = 0.028349523125;
  const defaults = Object.freeze({ length: 442, drop: 46, angle: 26, radius: 48, density: 1.2 });
  const stock = Object.freeze({
    weight: 5, balance: 1.5, height: 0.65, rear: 6, axle: 0.12, rolling: 0.003,
    wheel: 2.6, spin: 4, inertia: 0.56, diameter: 1.18, shaft: 0.087,
    area: 3.2, drag: 0.55
  });

  function geometry(track) {
    const angle = track.angle * Math.PI / 180, radius = track.radius * IN;
    const straight = (track.drop * IN - radius * (1 - Math.cos(angle))) / Math.sin(angle);
    const flatStart = straight + radius * angle, length = track.length * IN;
    if (!(straight > 0 && flatStart + 7 * IN < length)) {
      throw Error('Allow room for the ramp, curve and car. Try a longer track or a smaller drop.');
    }
    return {angle, radius, straight, flatStart, length};
  }

  // The balance point follows a rounded incline at a constant normal offset.
  // Start and timer trigger on the nose. Wheel spin is referred to COM speed.
  function simulate(car, track = defaults, step = 0.004) {
    const {angle, radius, straight, flatStart, length} = geometry(track);
    const mass = car.weight * OZ, behind = (car.rear - car.balance) * IN;
    const h = car.height * IN, r = radius - h;
    const rotating = car.spin * car.wheel * 0.001 * car.inertia;
    const effective = mass + rotating;
    const bearing = car.axle * car.shaft / car.diameter * (1 - 4 * car.wheel * 0.001 / mass);
    const aero = 0.5 * track.density * car.drag * car.area * IN * IN;
    // A fitted track loss shifts every car's rolling coefficient. The total cannot go negative.
    const rolling = Math.max(0, car.rolling + (track.rolling || 0));
    if (!(step > 0 && r > 0 && mass > 4 * car.wheel * 0.001 && behind > 0)) throw Error('Invalid car geometry or mass.');
    let t = 0, v = 0, peak = 0, s = 0, potential = 0;
    const losses = {axle: 0, rolling: 0, air: 0};
    const samples = [{s, v, t}];
    function result(finished) {
      return {finished, time: t, speed: v, peak, samples, distance: s, potential, losses,
        translation: mass * v * v / 2, rotation: rotating * v * v / 2};
    }
    // Integrate work in space, splitting exactly at both tangencies.
    // Within the bend map the balance point's arc to track station for replay.
    const ramp = straight + behind, bend = r * angle;
    const segments = [
      {distance: ramp, end: ramp, slope: angle},
      {distance: bend, end: flatStart + behind, slope: angle, curved: true},
      {distance: length - flatStart - behind, end: length, slope: 0}
    ];
    for (const part of segments) {
      const n = Math.ceil(part.distance / step), ds = part.distance / n;
      const start = s;
      for (let i = 0; i < n; i++) {
        const theta = part.curved ? angle * (1 - (i + 0.5) / n) : part.slope;
        const curvature = part.curved ? 1 / r : 0;
        const normal0 = mass * G * Math.cos(theta);
        const drive = mass * G * Math.sin(theta);
        const resistance = bearing + rolling;
        // d(v²)/ds = 2(F - K v²)/m_eff. Implicit midpoint in squared speed.
        const force = drive - resistance * normal0;
        const k = aero + resistance * mass * curvature;
        const v2 = v * v;
        const next2 = (v2 * (effective - ds * k) + 2 * ds * force) / (effective + ds * k);
        const stop = next2 <= 0;
        const next = stop ? 0 : Math.sqrt(next2);
        const avg2 = (v2 + next * next) / 2;
        const dx = stop ? (v ? effective * v2 / (2 * (k * avg2 - force)) : 0) : ds;
        const normal = normal0 + mass * curvature * avg2;
        potential += drive * dx;
        losses.axle += bearing * normal * dx;
        losses.rolling += rolling * normal * dx;
        losses.air += aero * avg2 * dx;
        if (v + next) t += 2 * dx / (v + next);
        v = next;
        peak = Math.max(v, peak);
        s = start + (part.end - start) * (i + dx / ds) / n;
        samples.push({s, v, t});
        if (stop) return result(false);
      }
    }
    return result(true);
  }

  function sample(run, value, key = 't') {
    const a = run.samples;
    let lo = 0, hi = a.length - 1;
    if (value <= 0) return a[0];
    if (value >= a[hi][key]) return a[hi];
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (a[m][key] <= value) lo = m;
      else hi = m;
    }
    const p = a[lo], q = a[hi];
    const f = (value - p[key]) / (q[key] - p[key]);
    return {s: p.s + f * (q.s - p.s), v: p.v + f * (q.v - p.v), t: p.t + f * (q.t - p.t)};
  }

  function compare(a,b) {
    if (!a.finished && !b.finished) return {winner: -1, gap: null, margin: null};
    const winner = !b.finished || (a.finished && a.time < b.time) ? 0 : 1;
    const [first,last] = winner ? [b,a] : [a,b];
    const gap = last.finished ? last.time - first.time : null;
    return {winner: gap !== null && gap < 1e-9 ? -1 : winner, gap,
      margin: (first.distance - sample(last, first.time).s) / IN};
  }
  const api = {G, IN, OZ, defaults, stock, geometry, simulate, sample, compare};
  if (typeof module === 'object') module.exports = api;
  else root.Derby = api;
})(globalThis);
