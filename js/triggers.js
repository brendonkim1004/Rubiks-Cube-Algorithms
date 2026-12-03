/* Splits an algorithm into bracketed chunks and names the well-known triggers in it. */
(function (root) {
  'use strict';
  var C = (root.CFOP = root.CFOP || {});

  // [colour key, name, moves]. Mirrors and wide versions share the colour of the original.
  var NAMED = [
    ['sune', 'Sune', "R U R' U R U2 R'"],
    ['antisune', 'Anti-Sune', "R U2 R' U' R U' R'"],
    ['sune', 'Left Sune', "L' U' L U' L' U2 L"],
    ['antisune', 'Left Anti-Sune', "L' U2 L U L' U L"],
    ['sune', 'Mirror Sune', "R' U' R U' R' U2 R"],
    ['antisune', 'Mirror Anti-Sune', "R' U2 R U R' U R"],
    ['sexy', 'Sexy move', "R U R' U'"],
    ['sexy', 'Wide sexy move', "r U R' U'"],
    ['sexy', 'Left sexy move', "L' U' L U"],
    ['unsexy', 'Reverse sexy move', "U R U' R'"],
    ['unsexy', 'Left reverse sexy move', "U' L' U L"],
    ['sledge', 'Sledgehammer', "R' F R F'"],
    ['sledge', 'Left sledgehammer', "L F' L' F"],
    ['hedge', 'Hedgeslammer', "F R' F' R"],
    ['hedge', 'Left hedgeslammer', "F' L F L'"]
  ];

  function norm(text) { return String(text).replace(/[’‘`´]/g, "'").replace(/\[/g, '(').replace(/\]/g, ')'); }
  function moveKey(m) {
    var t = C.cube.parse(m)[0];
    return t.b + t.a;
  }
  function label(m) {
    var t = C.cube.parse(m)[0];
    return t.b + (t.a === 2 ? '2' : t.a === 3 ? "'" : '');
  }
  NAMED.forEach(function (n) { n[3] = n[2].split(' ').map(moveKey); });

  function namedAt(keys, i) {
    for (var k = 0; k < NAMED.length; k++) {
      var seq = NAMED[k][3], ok = i + seq.length <= keys.length;
      for (var j = 0; ok && j < seq.length; j++) ok = keys[i + j] === seq[j];
      if (ok) return NAMED[k];
    }
    return null;
  }
  // a three-move insert such as R U R', F' U2 F, R' D' R
  function insertAt(keys, i) {
    if (i + 3 > keys.length) return false;
    var a = keys[i], m = keys[i + 1], b = keys[i + 2];
    return 'RLFBrlf'.indexOf(a[0]) !== -1 && a[1] !== '2' && 'UD'.indexOf(m[0]) !== -1 &&
      b[0] === a[0] && +b[1] === 4 - +a[1];
  }

  // -> { parts: [{type:'plain'|'named'|'insert'|'open'|'close', text, key, name}], legend: [{key,name}], custom }
  // asTyped: keep the brackets exactly as written (even if there are none) instead of adding them
  function split(text, asTyped) {
    var raw = norm(text).match(/[()]|[UDLRFBMESxyzudlrfb]w?2?'?/g) || [];
    var custom = !!asTyped || raw.indexOf('(') !== -1;
    var moves = raw.filter(function (t) { return t !== '(' && t !== ')'; });
    var keys = moves.map(moveKey), n = keys.length;
    // where the user typed their own brackets, a trigger may not straddle one
    var cut = [], seenMoves = 0;
    raw.forEach(function (t) {
      if (t === '(' || t === ')') { if (seenMoves > 0) cut[seenMoves - 1] = true; } else seenMoves++;
    });
    function crosses(i, len) {
      for (var j = i; j < i + len - 1; j++) if (cut[j]) return true;
      return false;
    }

    // choose the grouping that covers the most moves, named triggers first
    var best = new Array(n + 1), pick = new Array(n);
    best[n] = 0;
    for (var i = n - 1; i >= 0; i--) {
      best[i] = best[i + 1]; pick[i] = null;
      var nm = namedAt(keys, i);
      if (nm && !crosses(i, nm[3].length) && nm[3].length * 4 + best[i + nm[3].length] >= best[i]) {
        best[i] = nm[3].length * 4 + best[i + nm[3].length]; pick[i] = { len: nm[3].length, named: nm };
      }
      if (!custom && insertAt(keys, i) && 3 + best[i + 3] > best[i]) {
        best[i] = 3 + best[i + 3]; pick[i] = { len: 3 };
      }
    }
    var tag = new Array(n), legend = [], seen = {};
    for (i = 0; i < n;) {
      var p = pick[i];
      if (!p) { tag[i] = { type: 'plain' }; i++; continue; }
      for (var j = 0; j < p.len; j++) {
        tag[i + j] = p.named ? { type: 'named', key: p.named[0], name: p.named[1] } : { type: 'insert' };
        tag[i + j].first = j === 0; tag[i + j].last = j === p.len - 1;
      }
      if (p.named && !seen[p.named[1]]) { seen[p.named[1]] = true; legend.push({ key: p.named[0], name: p.named[1] }); }
      i += p.len;
    }

    var parts = [], mi = 0;
    raw.forEach(function (t) {
      if (t === '(' || t === ')') { parts.push({ type: t === '(' ? 'open' : 'close', text: t }); return; }
      var g = tag[mi++];
      parts.push({ type: g.type, key: g.key, name: g.name, text: label(t), first: g.first, last: g.last });
    });
    return { parts: parts, legend: legend, custom: custom };
  }

  // plain text with brackets, e.g. "(R U R' U') R' F R2 U' R' U' (R U R') F'"
  function toText(text) {
    var s = split(text), out = '';
    s.parts.forEach(function (p, i) {
      var open = p.type === 'open' || (!s.custom && p.first), close = p.type === 'close' || (!s.custom && p.last);
      if (p.type === 'open') { out += (out && !/\($/.test(out) ? ' ' : '') + '('; return; }
      if (p.type === 'close') { out += ')'; return; }
      out += (out && !/\($/.test(out) ? ' ' : '') + (open ? '(' : '') + p.text + (close ? ')' : '');
    });
    return out;
  }

  C.triggers = { split: split, toText: toText, NAMED: NAMED };
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
