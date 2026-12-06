/* PLL: 21 cases, one standard algorithm each. To change one, edit its `alg`. */
(function (root) {
  'use strict';
  var C = (root.CFOP = root.CFOP || {});
  C.data = C.data || {};
  var list = [
    ['Aa', "x (R' U R') D2 (R U' R') D2 R2 x'"],
    ['Ab', "x R2 D2 (R U R') D2 (R U' R) x'"],
    ['E', "x' (R U' R' D) (R U R' D') (R U R' D) (R U' R' D') x"],
    ['F', "(R' U' F') (R U R' U') R' F R2 (U' R' U') (R U R' U) R"],
    ['Ga', "R2 (U R' U R' U' R U') R2 D (U' R' U R) D'"],
    ['Gb', "(R' U' R U) D' R2 (U R' U R U' R U') R2 D"],
    ['Gc', "R2 (U' R U' R U R' U) R2 D' (U R U' R') D"],
    ['Gd', "(R U R' U') D R2 (U' R U' R' U R' U) R2 D'"],
    ['H', "(M2 U' M2) U2 (M2 U' M2)"],
    ['Ja', "(R' U L') U2 (R U' R') U2 R L"],
    ['Jb', "(R U R' F') (R U R' U') R' F R2 U' R'"],
    ['Na', "(R U R' U) (R U R' F') (R U R' U') R' F R2 U' R' U2 (R U' R')"],
    ['Nb', "(R' U R U' R') (F' U' F) (R U R') (F R' F') (R U' R)"],
    ['Ra', "(R U' R' U') (R U R D) (R' U' R D') (R' U2 R')"],
    ['Rb', "(R' U2) (R U2) (R' F R) (U R' U' R') F' R2"],
    ['T', "(R U R' U') (R' F R2) (U' R' U') (R U R' F')"],
    ['Ua', "(M2 U M) U2 (M' U M2)"],
    ['Ub', "(M2 U' M) U2 (M' U' M2)"],
    ['V', "(R' U R' U') (R D' R' D) (R' U D') (R2 U' R2) D R2"],
    ['Y', "F R (U' R' U') (R U R' F') (R U R' U') (R' F R F')"],
    ['Z', "(M2 U) (M2 U) (M' U2) M2 (U2 M')"]
  ];
  C.data.pll = {
    id: 'pll', title: 'PLL',
    cases: list.map(function (c) { return { id: c[0], name: c[0] + ' perm', alg: c[1] }; })
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
