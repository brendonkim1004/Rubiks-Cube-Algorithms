/* Checks every built-in algorithm with the simulator.  Run: node tests/verify.js */
'use strict';
const path = require('path');
const js = (f) => require(path.join(__dirname, '..', 'js', f));
js('cube.js'); js('features.js'); js('triggers.js'); js('data/pll.js'); js('data/oll.js'); js('data/f2l.js');
const C = globalThis.CFOP;
const { cube, features } = C;

let failures = 0;
const fail = (msg) => { failures++; console.log('  FAIL  ' + msg); };

// simulator sanity
const order = (alg) => { let s = cube.solved(), n = 0; const t = cube.parse(alg); do { s = cube.apply(s, t); n++; } while (!cube.isSolved(s) && n < 2000); return n; };
[["R U R' U'", 6], ["R U", 105], ["R U2 D' B D'", 1260], ["M' U M U", 0], ["r U R' U' r' F R F'", 0]].forEach(([a, n]) => {
  if (n && order(a) !== n) fail(`simulator: order of ${a} is ${order(a)}, expected ${n}`);
});
if (!cube.isSolved(cube.apply(cube.solved(), cube.parse("r R' M  l' L M  u U' E  d' D E  f F' S'  b' B S'"))))
  fail('simulator: wide/slice moves disagree');
if (!cube.isSolved(cube.apply(cube.solved(), cube.parse("x L R' M  y U' D E  z F' B S'"))) ||
    !cube.isSolved(cube.apply(cube.solved(), cube.parse("x M R' L"))))
  fail('simulator: rotations disagree with face turns');

const expectCount = { pll: 21, oll: 57, f2l: 41 };
const built = {};
for (const set of ['pll', 'oll', 'f2l']) {
  console.log(`\n${set.toUpperCase()}`);
  const cases = built[set] = features.build(set);
  if (cases.length !== expectCount[set]) fail(`${cases.length} cases, expected ${expectCount[set]}`);
  const seen = {};
  for (const c of cases) {
    if (!c.ok) { fail(`${c.name}: ${c.error}   [${c.alg}]`); continue; }
    if (!cube.isSolved(cube.apply(c.state, cube.parse(c.alg)))) fail(`${c.name}: picture + algorithm is not solved`);
    if (seen[c.sig]) fail(`${c.name} is the same case as ${seen[c.sig]}`);
    seen[c.sig] = c.name;
    if (!c.group) fail(`${c.name}: no group`);
  }
  const groups = {};
  cases.forEach((c) => { (groups[c.group] = groups[c.group] || []).push(c.id); });
  features.GROUPS[set].forEach(([id, title]) => console.log(`  ${title}: ${(groups[id] || []).join(' ')}`));
}

// PLL: names cross-checked against a second well-known algorithm for the same case
console.log('\nPLL name cross-checks');
const alt = {
  Aa: "l' U R' D2 R U' R' D2 R2 x'", Ua: "R U' R U R U R U' R' U' R2", Ub: "R2 U R U R' U' R' U' R' U R'",
  Ja: "L' U' L F L' U' L U L F' L2 U L", Ra: "L U2 L' U2 L F' L' U' L U L F L2",
  Rb: "R' U2 R U2 R' F R U R' U' R' F' R2", Z: "M2 U M2 U M' U2 M2 U2 M'",
  H: "M2 U' M2 U2 M2 U' M2", T: "R U R' U' R' F R2 U' R' U' R U R' F'",
  Y: "F R U' R' U' R U R' F' R U R' U' R' F R F'", Jb: "R U R' F' R U R' U' R' F R2 U' R'",
  V: "R' U R' U' y R' F' R2 U' R' U R' F R F", Nb: "R' U L' U2 R U' L R' U L' U2 R U' L",
  Na: "L U' R U2 L' U R' L U' R U2 L' U R'"
};
for (const id of Object.keys(alt)) {
  const c = built.pll.find((x) => x.id === id);
  const r = features.checkAlg('pll', c, alt[id]);
  if (!r.ok) fail(`${id}: second algorithm disagrees (${r.error})`);
}
const expectPll = { bar: 'F Ja Jb Ua Ub', hl4: 'H Z', hl1: 'Aa Ab Ga Gb Gc Gd Ra Rb T', none: 'E Na Nb V Y' };
for (const g of Object.keys(expectPll)) {
  const got = built.pll.filter((c) => c.group === g).map((c) => c.id).sort().join(' ');
  if (got !== expectPll[g]) fail(`PLL group ${g}: got "${got}", expected "${expectPll[g]}"`);
}

// OLL: each number must have the edge shape and yellow-corner count that number is known for
console.log('OLL shape checks');
const ollExpect = {};
const put = (edges, corners, nums) => nums.forEach((n) => { ollExpect[n] = [edges, corners]; });
put('dot', 0, [1, 2]); put('dot', 1, [3, 4]); put('dot', 2, [17, 18, 19]); put('dot', 4, [20]);
put('L', 1, [5, 6, 7, 8, 9, 10, 11, 12]); put('line', 1, [13, 14, 15, 16]);
put('cross', 0, [21, 22]); put('cross', 2, [23, 24, 25]); put('cross', 1, [26, 27]);
put('L', 4, [28]); put('line', 4, [57]);
put('L', 2, [29, 30, 31, 32, 35, 36, 37, 38, 41, 42, 43, 44]);
put('line', 2, [33, 34, 39, 40, 45, 46]);
put('L', 0, [47, 48, 49, 50, 53, 54]); put('line', 0, [51, 52, 55, 56]);
for (const c of built.oll) {
  if (!c.ok) continue;
  const e = ollExpect[c.id];
  if (!e) { fail(`${c.name}: no expectation`); continue; }
  if (c.info.edges !== e[0] || c.info.corners !== e[1])
    fail(`${c.name}: looks like ${c.info.edges}/${c.info.corners} corners, expected ${e[0]}/${e[1]}   [${c.alg}]`);
}

// F2L: group sizes are fixed by counting the possible positions
console.log('F2L group sizes');
const f2lSizes = { basic: 4, whiteside: 12, whiteup: 8, edgeslot: 6, cornerslot: 6, bothslot: 5 };
for (const g of Object.keys(f2lSizes)) {
  const n = built.f2l.filter((c) => c.ok && c.group === g).length;
  if (n !== f2lSizes[g]) fail(`F2L group ${g}: ${n} cases, expected ${f2lSizes[g]}`);
}

// edit check
const t = built.pll.find((x) => x.id === 'T');
if (features.checkAlg('pll', t, "R U R' U'").ok) fail('edit check accepted a wrong algorithm');
if (features.checkAlg('pll', t, "banana").ok) fail('edit check accepted nonsense');
if (!features.checkAlg('pll', t, "U (R U R' U') R' F R2 U' R' U' R U R' F' U2").ok) fail('edit check rejected T perm with extra top turns');

// bracket grouping and trigger names
console.log('Trigger grouping');
const tg = (alg, want, names) => {
  const got = C.triggers.toText(alg), leg = C.triggers.split(alg).legend.map((l) => l.name).join(', ');
  if (got !== want) fail(`brackets for "${alg}": got "${got}", expected "${want}"`);
  if (names !== undefined && leg !== names) fail(`triggers for "${alg}": got "${leg}", expected "${names}"`);
};
tg("R U R' U' R' F R2 U' R' U' R U R' F'", "(R U R' U') R' F R2 U' R' U' (R U R') F'", 'Sexy move');
tg("R U R' U' R' F R F'", "(R U R' U') (R' F R F')", 'Sexy move, Sledgehammer');
tg("R U R' U R U2 R'", "(R U R' U R U2 R')", 'Sune');
tg("F R U R' U' F'", "F (R U R' U') F'", 'Sexy move');
tg("U' R U R' U2 R U' R'", "U' (R U R') U2 (R U' R')", '');
tg("Rw U R' U' r' F R F'", "(r U R' U') r' F R F'", 'Wide sexy move');
tg("F (R U R' U') F'", "F (R U R' U') F'", 'Sexy move');
tg("(R U R') U' R' F R F'", "(R U R') U' (R' F R F')".replace("(R' F R F')", "R' F R F'"), 'Sledgehammer');
for (const set of ['pll', 'oll', 'f2l']) for (const c of built[set]) {
  const plain = C.triggers.toText(c.alg).replace(/[()]/g, '');
  const same = JSON.stringify(cube.parse(plain)) === JSON.stringify(cube.parse(c.alg));
  if (!same) fail(`${c.name}: bracketed text changes the algorithm`);
}

console.log(failures ? `\n${failures} FAILURE(S)` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
