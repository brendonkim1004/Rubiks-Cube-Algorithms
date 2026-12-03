/* Cube simulator: 54 stickers, each with a position and a facing direction.
   Axes: x = right, y = up, z = front. Loaded as a plain script in the browser
   and with require() in Node (tests). */
(function (root) {
  'use strict';
  var C = (root.CFOP = root.CFOP || {});

  var FACE_NORMALS = {
    U: [0, 1, 0], D: [0, -1, 0],
    R: [1, 0, 0], L: [-1, 0, 0],
    F: [0, 0, 1], B: [0, 0, -1]
  };

  // base move -> [axis, layers, dir]; dir -1 = clockwise seen from the positive end of the axis
  var ALL = [-1, 0, 1];
  var MOVES = {
    R: [0, [1], -1], L: [0, [-1], 1], M: [0, [0], 1],
    r: [0, [1, 0], -1], l: [0, [-1, 0], 1], x: [0, ALL, -1],
    U: [1, [1], -1], D: [1, [-1], 1], E: [1, [0], 1],
    u: [1, [1, 0], -1], d: [1, [-1, 0], 1], y: [1, ALL, -1],
    F: [2, [1], -1], B: [2, [-1], 1], S: [2, [0], -1],
    f: [2, [1, 0], -1], b: [2, [-1, 0], 1], z: [2, ALL, -1]
  };

  function rot(v, axis, dir) {
    var x = v[0], y = v[1], z = v[2];
    if (axis === 0) return dir < 0 ? [x, z, -y] : [x, -z, y];
    if (axis === 1) return dir < 0 ? [-z, y, x] : [z, y, -x];
    return dir < 0 ? [y, -x, z] : [-y, x, z];
  }

  function solved() {
    var s = [];
    Object.keys(FACE_NORMALS).forEach(function (face) {
      var n = FACE_NORMALS[face];
      var axis = n[0] !== 0 ? 0 : n[1] !== 0 ? 1 : 2;
      var others = [0, 1, 2].filter(function (a) { return a !== axis; });
      for (var a = -1; a <= 1; a++) {
        for (var b = -1; b <= 1; b++) {
          var p = [0, 0, 0];
          p[axis] = n[axis];
          p[others[0]] = a;
          p[others[1]] = b;
          s.push({ p: p, n: n.slice(), c: face, hp: p.slice(), hn: n.slice() });
        }
      }
    });
    return s;
  }

  function applyMove(state, base, amount) {
    var m = MOVES[base];
    var axis = m[0], layers = m[1], dir = m[2];
    var out = state;
    for (var k = 0; k < amount; k++) {
      out = out.map(function (st) {
        if (layers.indexOf(st.p[axis]) === -1) return st;
        return { p: rot(st.p, axis, dir), n: rot(st.n, axis, dir), c: st.c, hp: st.hp, hn: st.hn };
      });
    }
    return out;
  }

  // "R U2 R' (r' U) Rw x" -> [{b:'R',a:1}, ...]; throws on anything it can't read
  function parse(text) {
    var clean = String(text)
      .replace(/[’‘`´]/g, "'")
      .replace(/[()\[\],]/g, ' ')
      .replace(/\s+/g, '');
    var re = /([UDLRFBMESxyzudlrfb])(w?)(2?)('?)/g;
    var tokens = [];
    var consumed = 0, m;
    while ((m = re.exec(clean)) !== null) {
      if (m.index !== consumed) break;
      var base = m[1];
      if (m[2]) {
        if ('UDLRFB'.indexOf(base) === -1) throw new Error('"' + m[0] + '" is not a move');
        base = base.toLowerCase();
      }
      var amount = m[3] ? 2 : (m[4] ? 3 : 1);
      tokens.push({ b: base, a: amount });
      consumed = re.lastIndex;
    }
    if (consumed !== clean.length) {
      throw new Error('Can\'t read "' + clean.slice(consumed, consumed + 6) + '"');
    }
    if (!tokens.length) throw new Error('No moves');
    return tokens;
  }

  function invert(tokens) {
    return tokens.slice().reverse().map(function (t) { return { b: t.b, a: 4 - t.a }; });
  }

  function apply(state, tokens) {
    var s = state;
    tokens.forEach(function (t) { s = applyMove(s, t.b, t.a); });
    return s;
  }

  function isHome(st) {
    return st.p[0] === st.hp[0] && st.p[1] === st.hp[1] && st.p[2] === st.hp[2] &&
      st.n[0] === st.hn[0] && st.n[1] === st.hn[1] && st.n[2] === st.hn[2];
  }

  function isCenter(st) {
    return Math.abs(st.hp[0]) + Math.abs(st.hp[1]) + Math.abs(st.hp[2]) === 1;
  }

  function centersHome(state) {
    return state.every(function (st) { return !isCenter(st) || isHome(st); });
  }

  var ROTATIONS = [];
  ['', 'x', 'x2', "x'", 'z', "z'"].forEach(function (a) {
    ['', 'y', 'y2', "y'"].forEach(function (b) {
      var t = (a + b);
      ROTATIONS.push(t ? parse(t) : []);
    });
  });

  // The position you start from: doing `alg` on it gives a solved cube.
  // Held yellow on top, green in front (centres in their home places).
  function caseState(alg) {
    var inv = invert(typeof alg === 'string' ? parse(alg) : alg);
    for (var i = 0; i < ROTATIONS.length; i++) {
      var s = apply(apply(solved(), ROTATIONS[i]), inv);
      if (centersHome(s)) return s;
    }
    throw new Error('Could not orient cube');
  }

  function key(p, n) { return p.join(',') + '|' + n.join(','); }

  function index(state) {
    var map = {};
    state.forEach(function (st) { map[key(st.p, st.n)] = st; });
    return function (p, n) { return map[key(p, n)]; };
  }

  // every face a single colour (any orientation)
  function isSolved(state) {
    var seen = {};
    return state.every(function (st) {
      var k = st.n.join(',');
      if (!seen[k]) seen[k] = st.c;
      return seen[k] === st.c;
    });
  }

  C.cube = {
    FACE_NORMALS: FACE_NORMALS, solved: solved, parse: parse, invert: invert, apply: apply,
    caseState: caseState, isHome: isHome, isCenter: isCenter, index: index, isSolved: isSolved
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
