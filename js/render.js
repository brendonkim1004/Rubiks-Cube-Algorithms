/* Draws a cube state as an SVG string: a top-down view (PLL, OLL) or an
   angled 3-D view (F2L). */
(function (root) {
  'use strict';
  var C = (root.CFOP = root.CFOP || {});

  var COL = { U: '#f5d312', D: '#f2f2f2', F: '#1faa52', B: '#2f6fe0', R: '#f28a1c', L: '#dc3030' };
  var GREY = '#4a515c';
  var BODY = '#14171c';

  function f(n) { return Math.round(n * 100) / 100; }

  /* ---------- top-down view ---------- */

  var O = 18.5, FACE = 63, CELL = FACE / 3, GAP = 1.4, STRIP = 10, OFF = 2.6;

  function cellRect(col, row, fill) {
    return '<rect x="' + f(O + col * CELL + GAP / 2) + '" y="' + f(O + row * CELL + GAP / 2) +
      '" width="' + f(CELL - GAP) + '" height="' + f(CELL - GAP) + '" rx="2.2" fill="' + fill + '"/>';
  }

  function sideRect(st, fill, faint) {
    var x, y, w, h;
    var along = CELL - GAP - 2;
    if (st.n[2] !== 0) { // front (below) or back (above)
      x = O + (st.p[0] + 1) * CELL + GAP / 2 + 1; w = along; h = STRIP;
      y = st.n[2] > 0 ? O + FACE + OFF : O - OFF - STRIP;
    } else {
      y = O + (st.p[2] + 1) * CELL + GAP / 2 + 1; h = along; w = STRIP;
      x = st.n[0] > 0 ? O + FACE + OFF : O - OFF - STRIP;
    }
    return '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) +
      '" rx="1.8" fill="' + fill + '"' + (faint ? ' opacity="0.28"' : '') + '/>';
  }

  function centre(x, z) { return [O + (x + 1.5) * CELL, O + (z + 1.5) * CELL]; }

  function arrow(a, b, both) {
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var len = Math.sqrt(dx * dx + dy * dy);
    var ux = dx / len, uy = dy / len;
    var pad = 5, head = 4.6, half = 2.7;
    var s = [a[0] + ux * pad, a[1] + uy * pad], e = [b[0] - ux * pad, b[1] - uy * pad];
    function tip(p, sx, sy) {
      var bx = p[0] - sx * head, by = p[1] - sy * head;
      return '<polygon points="' + f(p[0]) + ',' + f(p[1]) + ' ' + f(bx - sy * half) + ',' + f(by + sx * half) +
        ' ' + f(bx + sy * half) + ',' + f(by - sx * half) + '"/>';
    }
    var ls = both ? [s[0] + ux * head * 0.8, s[1] + uy * head * 0.8] : s;
    var le = [e[0] - ux * head * 0.8, e[1] - uy * head * 0.8];
    return '<line x1="' + f(ls[0]) + '" y1="' + f(ls[1]) + '" x2="' + f(le[0]) + '" y2="' + f(le[1]) + '"/>' +
      tip(e, ux, uy) + (both ? tip(s, -ux, -uy) : '');
  }

  // mode 'pll': real colours plus arrows showing where each piece has to go.
  // mode 'oll': yellow stickers only.
  function topView(state, mode) {
    var out = '<svg class="cube cube-top" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">';
    out += '<rect x="' + (O - 1.6) + '" y="' + (O - 1.6) + '" width="' + (FACE + 3.2) + '" height="' + (FACE + 3.2) + '" rx="4" fill="' + BODY + '"/>';
    var moves = [];
    state.forEach(function (st) {
      if (st.p[1] !== 1) return;
      if (st.n[1] === 1) {
        var fill = mode === 'oll' ? (st.c === 'U' ? COL.U : GREY) : COL[st.c];
        out += cellRect(st.p[0] + 1, st.p[2] + 1, fill);
        if (mode === 'pll' && (st.p[0] !== st.hp[0] || st.p[2] !== st.hp[2])) {
          moves.push({ from: [st.p[0], st.p[2]], to: [st.hp[0], st.hp[2]] });
        }
      } else if (st.n[1] === 0) {
        if (mode === 'oll') out += sideRect(st, st.c === 'U' ? COL.U : GREY, st.c !== 'U');
        else out += sideRect(st, COL[st.c], false);
      }
    });
    if (moves.length) {
      out += '<g class="arrows" stroke="#10131a" stroke-width="2.1" stroke-linecap="round" fill="#10131a">';
      var done = {};
      moves.forEach(function (m) {
        var k = m.from.join() + '>' + m.to.join(), back = m.to.join() + '>' + m.from.join();
        if (done[k]) return;
        var both = moves.some(function (o) { return o.from.join() + '>' + o.to.join() === back; });
        done[k] = true;
        if (both) done[back] = true;
        out += arrow(centre(m.from[0], m.from[1]), centre(m.to[0], m.to[1]), both);
      });
      out += '</g>';
    }
    return out + '</svg>';
  }

  /* ---------- 3-D view (top, front, right) ---------- */

  var SCALE = 17.5, CX = 50, CY = 53;
  function proj(v) {
    return f(CX + (v[0] - v[2]) * 0.7071 * SCALE) + ',' + f(CY - (-v[0] + 2 * v[1] - v[2]) * 0.4082 * SCALE);
  }
  function quad(c, a, b, ha, hb) {
    function pt(sa, sb) {
      return proj([c[0] + a[0] * ha * sa + b[0] * hb * sb, c[1] + a[1] * ha * sa + b[1] * hb * sb, c[2] + a[2] * ha * sa + b[2] * hb * sb]);
    }
    return pt(1, 1) + ' ' + pt(1, -1) + ' ' + pt(-1, -1) + ' ' + pt(-1, 1);
  }
  function tangents(n) {
    if (n[0] !== 0) return [[0, 1, 0], [0, 0, 1]];
    if (n[1] !== 0) return [[1, 0, 0], [0, 0, 1]];
    return [[1, 0, 0], [0, 1, 0]];
  }

  // Last-layer pieces are grey; the back and left sides of the top layer are
  // shown as thin flaps so a piece sitting there is still visible.
  function isoView(state) {
    var out = '<svg class="cube cube-iso" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">';
    [[0, 1, 0], [0, 0, 1], [1, 0, 0]].forEach(function (n) {
      var t = tangents(n);
      out += '<polygon points="' + quad([n[0] * 1.5, n[1] * 1.5, n[2] * 1.5], t[0], t[1], 1.5, 1.5) +
        '" fill="' + BODY + '" stroke="' + BODY + '" stroke-width="2.4" stroke-linejoin="round"/>';
    });
    state.forEach(function (st) {
      var fill = st.hp[1] === 1 ? GREY : COL[st.c];
      var n = st.n, p = st.p;
      if (n[1] === 1 || n[2] === 1 || n[0] === 1) {
        var t = tangents(n);
        out += '<polygon points="' + quad([p[0] + n[0] * 0.5, p[1] + n[1] * 0.5, p[2] + n[2] * 0.5], t[0], t[1], 0.44, 0.44) +
          '" fill="' + fill + '" stroke="' + fill + '" stroke-width="1.2" stroke-linejoin="round"/>';
      } else if (p[1] === 1 && (n[2] === -1 || n[0] === -1)) {
        var along = n[2] !== 0 ? [1, 0, 0] : [0, 0, 1];
        var c = [p[0] + n[0] * 0.8, 1.5, p[2] + n[2] * 0.8];
        out += '<polygon points="' + quad(c, along, n, 0.42, 0.15) +
          '" fill="' + fill + '" stroke="' + fill + '" stroke-width="1" stroke-linejoin="round"' +
          (st.hp[1] === 1 ? ' opacity="0.45"' : '') + '/>';
      }
    });
    return out + '</svg>';
  }

  function draw(setId, state) {
    return setId === 'f2l' ? isoView(state) : topView(state, setId);
  }

  C.render = { draw: draw, topView: topView, isoView: isoView };
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
