/* Per-set case analysis: is the algorithm valid for the set, which case is it
   (signature), and what do you see on the cube (recognition group). */
(function (root) {
  'use strict';
  var C = (root.CFOP = root.CFOP || {});
  var cube = C.cube;

  // The 12 side stickers of the top layer, walking front, right, back, left.
  var RING = [
    [[-1, 1, 1], [0, 0, 1]], [[0, 1, 1], [0, 0, 1]], [[1, 1, 1], [0, 0, 1]],
    [[1, 1, 1], [1, 0, 0]], [[1, 1, 0], [1, 0, 0]], [[1, 1, -1], [1, 0, 0]],
    [[1, 1, -1], [0, 0, -1]], [[0, 1, -1], [0, 0, -1]], [[-1, 1, -1], [0, 0, -1]],
    [[-1, 1, -1], [-1, 0, 0]], [[-1, 1, 0], [-1, 0, 0]], [[-1, 1, 1], [-1, 0, 0]]
  ];
  var UP = [0, 1, 0];

  function lowerLayersHome(state) {
    return state.every(function (st) { return st.hp[1] === 1 || cube.isHome(st); });
  }

  function ringColours(state) {
    var at = cube.index(state);
    return RING.map(function (r) { return at(r[0], r[1]).c; });
  }

  /* ---------- PLL ---------- */

  function analysePLL(state) {
    if (!lowerLayersHome(state)) return { ok: false, error: 'This does not leave the first two layers solved.' };
    var topOk = state.every(function (st) { return st.n[1] !== 1 || st.c === 'U'; });
    if (!topOk) return { ok: false, error: 'This does not leave the top face all yellow.' };

    var d = ringColours(state).map(function (c) { return 'FRBL'.indexOf(c); });
    var best = null;
    for (var s = 0; s < 4; s++) {
      for (var add = 0; add < 4; add++) {
        var str = '';
        for (var i = 0; i < 12; i++) str += (d[(i + 3 * s) % 12] + add) % 4;
        if (best === null || str < best) best = str;
      }
    }
    if (best === '000111222333') return { ok: false, error: 'This algorithm does not change the cube.' };

    var bars = 0, headlights = 0, blocks = 0;
    for (var side = 0; side < 4; side++) {
      var a = d[side * 3], b = d[side * 3 + 1], c = d[side * 3 + 2];
      if (a === b && b === c) bars++;
      else {
        if (a === c) headlights++;
        if (a === b || b === c) blocks++;
      }
    }
    var group = bars > 0 ? 'bar' : headlights === 4 ? 'hl4' : headlights > 0 ? 'hl1' : 'none';
    var bits = [];
    if (bars) bits.push('1 full bar');
    if (headlights) bits.push(headlights + (headlights === 1 ? ' set of headlights' : ' sets of headlights'));
    if (blocks) bits.push(blocks + (blocks === 1 ? ' block' : ' blocks'));
    if (!bits.length) bits.push('no headlights, no blocks');
    return { ok: true, sig: best, group: group, hint: bits.join(', ') };
  }

  /* ---------- OLL ---------- */

  var OLL_SHAPE = {};
  function shape(name, nums) { nums.forEach(function (n) { OLL_SHAPE[n] = name; }); }
  shape('cross', [21, 22, 23, 24, 25, 26, 27]);
  shape('dot', [1, 2, 3, 4, 17, 18, 19, 20]);
  shape('corners', [28, 57]);
  shape('i', [51, 52, 55, 56]);
  shape('t', [33, 45]);
  shape('c', [34, 46]);
  shape('knight', [13, 14, 15, 16]);
  shape('biglightning', [39, 40]);
  shape('smalll', [47, 48, 49, 50, 53, 54]);
  shape('square', [5, 6]);
  shape('smalllightning', [7, 8, 11, 12]);
  shape('fish', [9, 10, 35, 37]);
  shape('p', [31, 32, 43, 44]);
  shape('w', [36, 38]);
  shape('awkward', [29, 30, 41, 42]);

  function analyseOLL(state) {
    if (!lowerLayersHome(state)) return { ok: false, error: 'This does not leave the first two layers solved.' };
    var bits = ringColours(state).map(function (c) { return c === 'U' ? '1' : '0'; });
    var best = null;
    for (var s = 0; s < 4; s++) {
      var str = '';
      for (var i = 0; i < 12; i++) str += bits[(i + 3 * s) % 12];
      if (best === null || str < best) best = str;
    }
    if (best === '000000000000') return { ok: false, error: 'The top is already all yellow in this case.' };

    var at = cube.index(state);
    function up(x, z) { return at([x, 1, z], UP).c === 'U'; }
    var e = [up(0, -1), up(1, 0), up(0, 1), up(-1, 0)]; // back, right, front, left
    var edgeCount = e.filter(Boolean).length;
    var edges = edgeCount === 4 ? 'cross' : edgeCount === 0 ? 'dot' :
      ((e[0] && e[2]) || (e[1] && e[3])) ? 'line' : 'L';
    var corners = [up(-1, -1), up(1, -1), up(1, 1), up(-1, 1)].filter(Boolean).length;
    return {
      ok: true, sig: best, edges: edges, corners: corners,
      hint: (edges === 'cross' ? 'All four edges yellow' : edges === 'dot' ? 'No edges yellow' : 'Yellow edges make ' + (edges === 'L' ? 'an L' : 'a line')) +
        ', ' + (corners === 0 ? 'no' : corners) + (corners === 1 ? ' yellow corner' : ' yellow corners')
    };
  }

  /* ---------- F2L (front-right slot) ---------- */

  var CORNER = [1, -1, 1], EDGE = [1, 0, 1];
  function same(a, b) { return a[0] === b[0] && a[1] === b[1] && a[2] === b[2]; }
  function isPair(st) { return same(st.hp, CORNER) || same(st.hp, EDGE); }

  function analyseF2L(state, alg) {
    var restOk = state.every(function (st) { return st.hp[1] === 1 || isPair(st) || cube.isHome(st); });
    if (!restOk) return { ok: false, error: 'This disturbs the cross or another solved pair.' };
    var pair = state.filter(isPair);
    var placed = pair.every(function (st) { return st.p[1] === 1 || same(st.p, st.hp); });
    if (!placed) return { ok: false, error: 'The corner or edge ends up in a different slot.' };
    if (pair.every(cube.isHome)) return { ok: false, error: 'The pair is already solved in this case.' };

    var best = null, s = state;
    var Umove = cube.parse('U');
    for (var k = 0; k < 4; k++) {
      var str = s.filter(isPair).map(function (st) { return st.p.join('') + st.n.join(''); }).join('/');
      if (best === null || str < best) best = str;
      s = cube.apply(s, Umove);
    }

    var cornerUp = pair.some(function (st) { return same(st.hp, CORNER) && st.p[1] === 1; });
    var edgeUp = pair.some(function (st) { return same(st.hp, EDGE) && st.p[1] === 1; });
    var whiteUp = pair.some(function (st) { return st.c === 'D' && st.n[1] === 1; });
    var turns = alg ? cube.parse(alg).filter(function (t) { return 'xyz'.indexOf(t.b) === -1; }).length : 99;

    var group;
    if (cornerUp && edgeUp) group = turns <= 4 ? 'basic' : whiteUp ? 'whiteup' : 'whiteside';
    else if (cornerUp) group = 'edgeslot';
    else if (edgeUp) group = 'cornerslot';
    else group = 'bothslot';
    return { ok: true, sig: best, group: group, hint: '' };
  }

  /* ---------- catalogue ---------- */

  var GROUPS = {
    pll: [
      ['bar', 'Full bar', 'One side is a solid three-sticker bar'],
      ['hl4', 'Headlights on every side', 'All four corners match, only edges are wrong'],
      ['hl1', 'One set of headlights', 'Exactly one side has matching corners'],
      ['none', 'No headlights', 'No side has matching corners']
    ],
    oll: [
      ['cross', 'Cross', 'All four edges yellow'],
      ['dot', 'Dot', 'No edges yellow'],
      ['i', 'Line: I shapes', 'Line, no yellow corners'],
      ['knight', 'Line: Knight move', 'Line plus one yellow corner'],
      ['t', 'Line: T shapes', 'Line plus two corners on one side'],
      ['c', 'Line: C shapes', ''],
      ['biglightning', 'Line: Big lightning', ''],
      ['smalll', 'L: Small L shapes', 'L of edges, no yellow corners'],
      ['square', 'L: Square', 'L plus the corner inside it'],
      ['smalllightning', 'L: Small lightning', ''],
      ['fish', 'L: Fish', ''],
      ['p', 'L: P shapes', ''],
      ['w', 'L: W shapes', ''],
      ['awkward', 'L: Awkward', ''],
      ['corners', 'All corners yellow', 'Only two edges need flipping']
    ],
    f2l: [
      ['basic', 'Basic inserts', 'Three or four moves'],
      ['whiteside', 'Both on top, white facing sideways', ''],
      ['whiteup', 'Both on top, white facing up', ''],
      ['cornerslot', 'Edge on top, corner in the slot', ''],
      ['edgeslot', 'Corner on top, edge in the slot', ''],
      ['bothslot', 'Both in the slot', 'Corner twisted and/or edge flipped']
    ]
  };

  function analyse(setId, alg, caseId) {
    var state;
    try {
      state = cube.caseState(alg);
    } catch (err) {
      return { ok: false, error: err.message };
    }
    var res = setId === 'pll' ? analysePLL(state) :
      setId === 'oll' ? analyseOLL(state) : analyseF2L(state, alg);
    res.state = state;
    if (res.ok && setId === 'oll') res.group = OLL_SHAPE[caseId];
    return res;
  }

  // Build the list of cases for a set. `overrides` maps case id -> the user's own algorithm.
  // Group and identity always come from the built-in algorithm; the picture follows the one in use.
  function build(setId, overrides) {
    overrides = overrides || {};
    return C.data[setId].cases.map(function (entry) {
      var base = analyse(setId, entry.alg, entry.id);
      var used = base, alg = entry.alg, custom = false;
      var own = overrides[entry.id];
      if (own && base.ok) {
        var mine = analyse(setId, own, entry.id);
        if (mine.ok && mine.sig === base.sig) { used = mine; alg = own; custom = true; }
      }
      return {
        set: setId, id: String(entry.id), name: entry.name, alg: alg, defaultAlg: entry.alg,
        custom: custom, ok: base.ok, error: base.error, sig: base.sig,
        group: base.group, hint: used.hint || '', state: used.state, info: base
      };
    });
  }

  // Check a pasted algorithm against a case. Returns {ok} or {ok:false, error}.
  function checkAlg(setId, entry, alg) {
    var base = analyse(setId, entry.defaultAlg || entry.alg, entry.id);
    var mine = analyse(setId, alg, entry.id);
    if (!mine.ok) return { ok: false, error: mine.error };
    if (mine.sig !== base.sig) return { ok: false, error: 'That algorithm solves a different case.' };
    return { ok: true };
  }

  C.features = { analyse: analyse, build: build, checkAlg: checkAlg, GROUPS: GROUPS, OLL_SHAPE: OLL_SHAPE };
  C.data = C.data || {};

  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
