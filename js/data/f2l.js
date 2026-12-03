/* F2L: the 41 standard cases for the front-right slot, one algorithm each.
   To change one, edit its `alg`. */
(function (root) {
  'use strict';
  var C = (root.CFOP = root.CFOP || {});
  C.data = C.data || {};
  var list = [
    [1, "U R U' R'"],
    [2, "U' F' U F"],
    [3, "F' U' F"],
    [4, "R U R'"],
    [5, "U' R U R' U2 R U' R'"],
    [6, "U F' U' F U2 F' U F"],
    [7, "U' R U2 R' U2 R U' R'"],
    [8, "U F' U2 F U2 F' U F"],
    [9, "U' R U' R' U F' U' F"],
    [10, "U' R U R' U R U R'"],
    [11, "U' R U2 R' U F' U' F"],
    [12, "R U' R' U R U' R' U2 R U' R'"],
    [13, "U F' U F U' F' U' F"],
    [14, "U' R U' R' U R U R'"],
    [15, "R' D' R U' R' D R U R U' R'"],
    [16, "R U' R' U2 F' U' F"],
    [17, "R U2 R' U' R U R'"],
    [18, "F' U2 F U F' U' F"],
    [19, "U R U2 R' U R U' R'"],
    [20, "U' F' U2 F U' F' U F"],
    [21, "U2 R U R' U R U' R'"],
    [22, "U2 F' U' F U' F' U F"],
    [23, "U R U' R' U' R U' R' U R U' R'"],
    [24, "F U R U' R' F' R U' R'"],
    [25, "U' R' F R F' R U R'"],
    [26, "U R U' R' F R' F' R"],
    [27, "R U' R' U R U' R'"],
    [28, "R U R' U' F R' F' R"],
    [29, "R' F R F' R' F R F'"],
    [30, "R U R' U' R U R'"],
    [31, "U' R' F R F' R U' R'"],
    [32, "R U R' U' R U R' U' R U R'"],
    [33, "U' R U' R' U2 R U' R'"],
    [34, "U R U R' U2 R U R'"],
    [35, "U' R U R' U F' U' F"],
    [36, "U F' U' F U' R U R'"],
    [37, "R2 U2 F R2 F' U2 R' U R'"],
    [38, "R U' R' U R U2 R' U R U' R'"],
    [39, "R U' R' U' R U R' U2 R U' R'"],
    [40, "R U' R' U F' U' F U' F' U' F"],
    [41, "R U' R' F' L' U2 L F"]
  ];
  C.data.f2l = {
    id: 'f2l', title: 'F2L',
    cases: list.map(function (c) { return { id: c[0], name: 'F2L ' + c[0], alg: c[1] }; })
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
