/* Page behaviour: tabs, case strip, pinned panel, grouped grid, marks, editing. */
(function () {
  'use strict';
  var C = window.CFOP;
  var SETS = ['pll', 'oll', 'f2l'];
  var STORE_KEY = 'cfop-helper-v1';

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  /* ---------- saved data ---------- */

  function blank() {
    return { algs: { pll: {}, oll: {}, f2l: {} }, marks: { pll: {}, oll: {}, f2l: {} }, ui: {} };
  }
  function clean(raw) {
    var d = blank();
    if (!raw || typeof raw !== 'object') return d;
    SETS.forEach(function (s) {
      ['algs', 'marks'].forEach(function (kind) {
        var src = raw[kind] && raw[kind][s];
        if (!src || typeof src !== 'object') return;
        Object.keys(src).forEach(function (id) {
          var v = src[id];
          if (kind === 'marks' && v !== 'learned' && v !== 'learning') return;
          if (kind === 'algs' && typeof v !== 'string') return;
          d[kind][s][id] = v;
        });
      });
    });
    if (raw.ui && typeof raw.ui === 'object') d.ui = raw.ui;
    return d;
  }
  var saved;
  try { saved = clean(JSON.parse(localStorage.getItem(STORE_KEY))); } catch (e) { saved = blank(); }
  var storageWorks = true;
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); }
    catch (e) { storageWorks = false; }
  }

  /* ---------- state ---------- */

  var ui = {
    set: SETS.indexOf(saved.ui.set) !== -1 ? saved.ui.set : 'pll',
    groupBy: saved.ui.groupBy === 'name' ? 'name' : 'look',
    filter: ['all', 'learning', 'todo', 'learned'].indexOf(saved.ui.filter) !== -1 ? saved.ui.filter : 'all',
    sel: (saved.ui.sel && typeof saved.ui.sel === 'object') ? saved.ui.sel : {},
    hover: null,
    rot: 0,          // quarter turns of the view, clockwise seen from above
    editing: false,
    editError: ''
  };
  var cases = {};   // set -> built case list
  var svgCache = {};

  function rebuild(setId) { cases[setId] = C.features.build(setId, saved.algs[setId]); }
  SETS.forEach(rebuild);

  function svg(c) {
    var k = c.set + '/' + c.id + '/' + c.alg;
    if (!svgCache[k]) svgCache[k] = C.render.draw(c.set, c.state);
    return svgCache[k];
  }
  function mark(c) { return saved.marks[c.set][c.id] || ''; }
  function find(setId, id) {
    return cases[setId].filter(function (c) { return c.id === String(id); })[0];
  }
  function groupTitle(c) {
    var g = C.features.GROUPS[c.set].filter(function (x) { return x[0] === c.group; })[0];
    return g ? g[1] : '';
  }

  // The cases on screen, in display order, as [{title, note, items}]
  function sections() {
    var list = cases[ui.set].filter(function (c) {
      var m = mark(c);
      return ui.filter === 'all' || (ui.filter === 'learning' && m === 'learning') ||
        (ui.filter === 'learned' && m === 'learned') || (ui.filter === 'todo' && m !== 'learned');
    });
    if (ui.groupBy === 'name') return list.length ? [{ title: '', note: '', items: list }] : [];
    return C.features.GROUPS[ui.set].map(function (g) {
      return { title: g[1], note: g[2], items: list.filter(function (c) { return c.group === g[0]; }) };
    }).filter(function (s) { return s.items.length; });
  }
  function visible() {
    return sections().reduce(function (all, s) { return all.concat(s.items); }, []);
  }
  function selected() {
    var c = ui.sel[ui.set] && find(ui.set, ui.sel[ui.set]);
    if (c) return c;
    var v = visible();
    return v[0] || cases[ui.set][0];
  }
  function persistUi() {
    saved.ui = { set: ui.set, groupBy: ui.groupBy, filter: ui.filter, sel: ui.sel };
    save();
  }

  /* ---------- rendering ---------- */

  function icon(paths) {
    return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths + '</svg>';
  }
  var ICON = {
    left: icon('<path d="M15 5l-7 7 7 7"/>'),
    right: icon('<path d="M9 5l7 7-7 7"/>'),
    ccw: icon('<path d="M3 4v6h6"/><path d="M5.2 15a8 8 0 1 0 1.2-8.4L3 10"/>'),
    cw: icon('<path d="M21 4v6h-6"/><path d="M18.8 15a8 8 0 1 1-1.2-8.4L21 10"/>')
  };

  function badge(c) {
    var m = mark(c);
    if (m) return '<span class="dot ' + m + '" title="' + (m === 'learned' ? 'Learned' : 'Learning') + '"></span>';
    return '';
  }

  function renderTabs() {
    $('tabs').innerHTML = SETS.map(function (s) {
      var all = cases[s];
      var learned = all.filter(function (c) { return mark(c) === 'learned'; }).length;
      var learning = all.filter(function (c) { return mark(c) === 'learning'; }).length;
      return '<button class="tab' + (s === ui.set ? ' on' : '') + '" data-set="' + s + '">' +
        '<span class="tab-name">' + C.data[s].title + '</span>' +
        '<span class="tab-count">' + learned + ' of ' + all.length + '<span class="tab-word"> learned</span>' +
        (learning ? '<span class="lrn" title="' + learning + ' learning">' + learning + '<span class="tab-word"> learning</span></span>' : '') + '</span></button>';
    }).join('');
  }

  function renderControls() {
    [['groupBy', ui.groupBy], ['filter', ui.filter]].forEach(function (pair) {
      Array.prototype.forEach.call($(pair[0]).querySelectorAll('button'), function (b) {
        b.classList.toggle('on', b.dataset.v === pair[1]);
      });
    });
    $('storeWarn').hidden = storageWorks;
  }

  function shortName(c) { return c.id; }

  function item(c, cls, short) {
    var sel = selected();
    return '<button class="' + cls + (sel && sel.id === c.id ? ' sel' : '') + (mark(c) ? ' m-' + mark(c) : '') +
      '" data-id="' + esc(c.id) + '" title="' + esc(c.name) + '">' + svg(c) + '<span class="nm">' + esc(short ? shortName(c) : c.name) + '</span>' + badge(c) + '</button>';
  }

  function renderGrid() {
    var secs = sections();
    $('grid').innerHTML = secs.map(function (s) {
      return '<section class="group">' +
        (s.title ? '<h3>' + esc(s.title) + ' <span class="n">' + s.items.length + '</span>' +
          (s.note ? '<span class="note">' + esc(s.note) + '</span>' : '') + '</h3>' : '') +
        '<div class="cards">' + s.items.map(function (c) { return item(c, 'card'); }).join('') + '</div></section>';
    }).join('') || '<p class="empty">Nothing matches this filter. Choose &ldquo;All&rdquo; to see every case.</p>';
  }

  // algorithm with bracketed chunks; named triggers are coloured and listed underneath
  function algHtml(alg, asTyped) {
    var s = C.triggers.split(alg, asTyped), out = '', open = false;
    function gap() { return out.replace(/<[^>]+>/g, '').slice(-1) === '(' ? '' : ' '; }
    function mv(p) {
      var cls = /^[xyz]/.test(p.text) ? 'mv rot' : 'mv';
      return '<span class="' + cls + '">' + esc(p.text) + '</span>';
    }
    s.parts.forEach(function (p) {
      if (p.type === 'open') { out += ' <span class="br">(</span>'; return; }
      if (p.type === 'close') { out += '<span class="br">)</span>'; return; }
      var grouped = p.type === 'named' || p.type === 'insert';
      if (grouped && p.first) {
        out += gap() + '<span class="chunk' + (p.type === 'named' ? ' trg trg-' + p.key + '" title="' + esc(p.name) : '') + '">' +
          (s.custom ? '' : '<span class="br">(</span>');
        open = true;
      } else out += gap();
      out += mv(p);
      if (grouped && p.last) { out += (s.custom ? '' : '<span class="br">)</span>') + '</span>'; open = false; }
    });
    var legend = s.legend.map(function (l) {
      return '<span class="lg trg-' + l.key + '">' + esc(l.name) + '</span>';
    }).join('');
    return '<div class="alg">' + out.trim() + '</div>' + (legend ? '<div class="legend">' + legend + '</div>' : '');
  }

  /* ----- turning the cube to look at a case from another side ----- */
  function quarter() { return ((ui.rot % 4) + 4) % 4; }
  function cubeHtml(c) {
    if (c.set !== 'f2l') return svg(c); // the top-down picture is simply spun with CSS
    var s = c.state, y = C.cube.parse('y');
    for (var i = 0; i < quarter(); i++) s = C.cube.apply(s, y);
    return C.render.draw('f2l', s);
  }
  function rotNoteHtml() {
    var k = quarter();
    if (!k) return '';
    return '<span>Do <b class="mv">' + ['', "y'", 'y2', 'y'][k] + '</b> first, then the algorithm</span>' +
      '<button class="btn quiet" data-act="rot0">Reset view</button>';
  }
  function rotate(delta) {
    ui.rot = delta === 0 ? Math.round(ui.rot / 4) * 4 : ui.rot + delta;
    var c = find(ui.set, $('panel').dataset.id), spin = $('panel').querySelector('.spin');
    if (!c || !spin) return;
    if (c.set === 'f2l') {
      spin.innerHTML = cubeHtml(c);
      spin.classList.remove('turn'); void spin.offsetWidth; spin.classList.add('turn');
    } else spin.style.transform = 'rotate(' + ui.rot * 90 + 'deg)';
    var note = $('rotNote');
    if (note) note.innerHTML = rotNoteHtml();
    $('panel').dataset.turned = quarter() ? '1' : '';
  }

  function renderPanel() {
    var pinned = selected();
    var c = (!ui.editing && ui.hover && find(ui.set, ui.hover)) || pinned;
    if (!c) { $('panel').innerHTML = ''; return; }
    var m = mark(c);
    var preview = c.id !== pinned.id;
    var vis = visible(), pos = vis.map(function (x) { return x.id; }).indexOf(c.id);
    var n = vis.length, at = pos === -1 ? 0 : pos;
    var prevC = n > 1 ? vis[(at - 1 + n) % n] : null, nextC = n > 1 ? vis[(pos === -1 ? 0 : at + 1) % n] : null;
    function navBtn(kind, to, arrow, key) {
      return '<button class="nav ' + kind + '" data-act="' + kind + '"' + (to ? '' : ' disabled') +
        ' title="' + (to ? esc(to.name) : 'No other case') + ' (' + key + ')">' +
        arrow +
        '<span class="nav-nm">' + (to ? esc(shortName(to)) : '') + '</span></button>';
    }
    var h = navBtn('prev', prevC, ICON.left, 'A or left arrow') + navBtn('next', nextC, ICON.right, 'D or right arrow') +
      '<div class="cube-row">' +
      '<button class="rotbtn" data-act="rotl" title="Turn the cube to the left (Z)" aria-label="Turn cube left">' + ICON.ccw + '</button>' +
      '<div class="panel-cube"><div class="spin" style="transform:rotate(' + (c.set === 'f2l' ? 0 : ui.rot * 90) + 'deg)">' + cubeHtml(c) + '</div></div>' +
      '<button class="rotbtn" data-act="rotr" title="Turn the cube to the right (C)" aria-label="Turn cube right">' + ICON.cw + '</button>' +
      '</div><div class="panel-info">';
    h += '<div class="panel-head"><h2>' + esc(c.name) + '</h2><p class="sub">' +
      (groupTitle(c) ? '<span>' + esc(groupTitle(c)) + '</span>' : '') +
      (pos !== -1 ? '<span class="count">' + (pos + 1) + ' of ' + vis.length + '</span>' : '') + '</p></div>';
    if (c.hint) h += '<div class="hint">' + esc(c.hint) + '</div>';
    h += '<div class="rot-note" id="rotNote">' + rotNoteHtml() + '</div>';
    if (ui.editing) {
      h += '<form class="edit" id="editForm"><input id="editInput" type="text" spellcheck="false" autocomplete="off" value="' + esc(c.custom ? c.alg : C.triggers.toText(c.alg)) + '">' +
        '<button type="submit" class="btn primary">Save</button><button type="button" class="btn" data-act="cancel">Cancel</button></form>' +
        '<div class="edit-msg' + (ui.editError ? ' err' : '') + '">' +
        esc(ui.editError || 'Change the moves or move the brackets. Brackets are kept exactly as you type them; it is only saved if it solves this case.') + '</div>';
    } else {
      h += algHtml(c.alg, c.custom);
      h += '<div class="actions">' +
        '<span class="status" role="group" aria-label="Progress on this case">' +
        '<button class="new' + (m ? '' : ' on') + '" data-act="new" aria-pressed="' + !m + '">New</button>' +
        '<button class="learning' + (m === 'learning' ? ' on' : '') + '" data-act="learning" aria-pressed="' + (m === 'learning') + '" title="Learning (L)">Learning</button>' +
        '<button class="learned' + (m === 'learned' ? ' on' : '') + '" data-act="learned" aria-pressed="' + (m === 'learned') + '" title="Learned (K)">Learned</button></span>' +
        (c.custom ? '<span class="own">Your version</span><button class="btn" data-act="reset" title="Go back to the built-in algorithm">Reset</button>' : '') +
        '<button class="btn" data-act="edit" title="Edit algorithm (E)">Edit<span class="wide-only"> algorithm</span></button></div>';
    }
    h += '</div>';
    $('panel').innerHTML = h;
    $('panel').dataset.id = c.id;
    $('panel').dataset.turned = quarter() ? '1' : '';
    if (ui.editing) { var inp = $('editInput'); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  }

  function markSelection() {
    var sel = selected();
    ['strip', 'grid'].forEach(function (id) {
      Array.prototype.forEach.call($(id).querySelectorAll('[data-id]'), function (el) {
        el.classList.toggle('sel', !!sel && el.dataset.id === sel.id);
      });
    });
  }

  // top strip: every case on screen as picture + short name
  function renderStrip() {
    $('strip').innerHTML = sections().map(function (s, i) {
      return (i ? '<span class="strip-gap" aria-hidden="true"></span>' : '') +
        s.items.map(function (c) { return item(c, 'chip-case', true); }).join('');
    }).join('') || '<span class="strip-empty">Nothing matches this filter.</span>';
  }

  function showInStrip(smooth) {
    var s = $('strip'), el = s.querySelector('.sel');
    if (!el) return;
    var left = el.offsetLeft - s.offsetLeft - s.clientWidth / 2 + el.offsetWidth / 2;
    s.scrollTo({ left: Math.max(0, left), behavior: smooth ? 'smooth' : 'auto' });
  }

  function renderAll() {
    renderTabs(); renderControls(); renderStrip(); renderGrid(); renderPanel();
    showInStrip(false);
  }

  function syncOffset() {}

  /* ---------- actions ---------- */

  function setBrowse(open) {
    ui.browse = open;
    $('browser').hidden = !open;
    $('browseBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
    document.body.classList.toggle('browsing', open);
    if (open) {
      var cur = $('grid').querySelector('.sel');
      if (cur) cur.scrollIntoView({ block: 'center' });
    }
  }


  var slideTimer = null;
  function slide(dir) {
    var p = $('panel');
    p.classList.remove('slide-next', 'slide-prev');
    void p.offsetWidth; // restart the animation
    p.classList.add(dir > 0 ? 'slide-next' : 'slide-prev');
    clearTimeout(slideTimer);
    slideTimer = setTimeout(function () { p.classList.remove('slide-next', 'slide-prev'); }, 320);
  }

  // opts.dir: +1 / -1 forces the slide direction (used when stepping wraps round)
  function select(id, opts) {
    var before = selected(), ids = visible().map(function (c) { return c.id; });
    if (!before || before.id !== String(id)) ui.rot = 0;
    ui.sel[ui.set] = String(id);
    ui.hover = null; ui.editing = false; ui.editError = '';
    persistUi();
    markSelection(); renderPanel();
    if (before && before.id !== String(id)) {
      var dir = (opts && opts.dir) || (ids.indexOf(String(id)) >= ids.indexOf(before.id) ? 1 : -1);
      slide(dir);
      showInStrip(true);
    }
    var hash = '#' + ui.set + '/' + encodeURIComponent(ui.sel[ui.set]);
    if (location.hash !== hash) history.replaceState(null, '', hash);
  }

  function setSet(s) {
    if (SETS.indexOf(s) === -1) return;
    ui.set = s; ui.hover = null; ui.editing = false; ui.rot = 0;
    persistUi(); renderAll();
    select(selected().id);
  }

  function toggleMark(kind) {
    var c = selected();
    if (!c) return;
    if (saved.marks[c.set][c.id] === kind) delete saved.marks[c.set][c.id];
    else saved.marks[c.set][c.id] = kind;
    save();
    renderAll();
  }

  function step(delta) {
    var v = visible();
    if (!v.length) return;
    var cur = selected();
    var i = v.map(function (c) { return c.id; }).indexOf(cur.id);
    var next = i === -1 ? 0 : (i + delta + v.length) % v.length;
    select(v[next].id, { dir: delta });
  }

  function fromHash() {
    var m = /^#(pll|oll|f2l)(?:\/(.+))?$/.exec(location.hash);
    if (!m) return false;
    ui.set = m[1];
    if (m[2]) {
      var id = decodeURIComponent(m[2]);
      if (find(ui.set, id)) ui.sel[ui.set] = id;
    }
    return true;
  }

  /* ---------- events ---------- */

  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-set]');
    if (b) setSet(b.dataset.set);
  });

  ['groupBy', 'filter'].forEach(function (id) {
    $(id).addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]');
      if (!b) return;
      ui[id] = b.dataset.v; ui.hover = null;
      persistUi(); renderAll();
    });
  });

  $('grid').addEventListener('click', function (e) {
    var b = e.target.closest('[data-id]');
    if (!b) return;
    select(b.dataset.id);
    setBrowse(false);
  });
  (function () {
    var s = $('strip'), down = false, dragged = false, startX = 0, startLeft = 0;
    s.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      down = true; dragged = false; startX = e.clientX; startLeft = s.scrollLeft;
      e.preventDefault(); // no text selection or image dragging while scrolling
    });
    window.addEventListener('mousemove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      if (!dragged && Math.abs(dx) > 5) { dragged = true; s.classList.add('dragging'); }
      if (dragged) s.scrollLeft = startLeft - dx;
    });
    window.addEventListener('mouseup', function () {
      if (!down) return;
      down = false; s.classList.remove('dragging');
      setTimeout(function () { dragged = false; }, 0);
    });
    s.addEventListener('click', function (e) {
      var b = e.target.closest('[data-id]');
      if (!b || dragged) return;
      select(b.dataset.id);
    });
    s.addEventListener('wheel', function (e) {
      if (s.scrollWidth <= s.clientWidth) return;
      var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (e.deltaMode === 1) d *= 32;
      s.scrollLeft += d;
      e.preventDefault();
    }, { passive: false });
  })();

  // phones: swipe the big picture area sideways to move between cases
  (function () {
    var p = $('panel'), sx = 0, sy = 0, tracking = false;
    p.addEventListener('touchstart', function (e) {
      tracking = e.touches.length === 1 && !ui.editing && !e.target.closest('input, textarea');
      if (tracking) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }
    }, { passive: true });
    p.addEventListener('touchend', function (e) {
      if (!tracking) return;
      tracking = false;
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) step(dx < 0 ? 1 : -1);
    }, { passive: true });
    p.addEventListener('touchcancel', function () { tracking = false; }, { passive: true });
  })();

  $('browseBtn').addEventListener('click', function () { setBrowse(!ui.browse); });
  $('browser').addEventListener('click', function (e) {
    if (e.target === $('browser') || e.target.closest('[data-close]')) setBrowse(false);
  });

  $('panel').addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var act = b.dataset.act, c = selected();
    if (act === 'prev' || act === 'next') { step(act === 'prev' ? -1 : 1); return; }
    if (act === 'rotl' || act === 'rotr' || act === 'rot0') { rotate(act === 'rotl' ? -1 : act === 'rotr' ? 1 : 0); return; }
    if (act === 'new') {
      if (saved.marks[c.set][c.id]) { delete saved.marks[c.set][c.id]; save(); renderAll(); }
    } else if (act === 'learning' || act === 'learned') {
      // marking acts on the case being shown, so pin it first if it is only a preview
      var shown = $('panel').dataset.id;
      if (shown && shown !== c.id) ui.sel[ui.set] = shown;
      toggleMark(act);
    } else if (act === 'edit') { ui.editing = true; ui.editError = ''; ui.hover = null; renderPanel(); syncOffset(); }
    else if (act === 'cancel') { ui.editing = false; renderPanel(); syncOffset(); }
    else if (act === 'reset') {
      delete saved.algs[c.set][c.id]; save(); rebuild(c.set); renderAll();
    }
  });
  $('panel').addEventListener('submit', function (e) {
    e.preventDefault();
    var c = selected(), text = $('editInput').value.trim().replace(/\s+/g, ' ');
    var res = C.features.checkAlg(c.set, c, text);
    if (!res.ok) { ui.editError = res.error; renderPanel(); $('editInput').value = text; syncOffset(); return; }
    if (text === C.triggers.toText(c.defaultAlg)) delete saved.algs[c.set][c.id];
    else saved.algs[c.set][c.id] = text;
    save(); rebuild(c.set);
    ui.editing = false; ui.editError = '';
    renderAll();
  });

  document.addEventListener('keydown', function (e) {
    if (!$('sync').hidden) {
      if (e.key === 'Escape') setSync(false);
      return;
    }
    if (!$('keys').hidden) {
      if (e.key === 'Escape' || e.key === '?') setKeys(false);
      return;
    }
    if (e.target.matches('input, textarea')) {
      if (e.key === 'Escape' && ui.editing) { ui.editing = false; renderPanel(); syncOffset(); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && ui.browse) { setBrowse(false); return; }
    if (e.key === '?') { setKeys(true); return; }
    if (e.key === ' ') { setBrowse(!ui.browse); e.preventDefault(); return; }
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { step(1); e.preventDefault(); }
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { step(-1); e.preventDefault(); }
    else if (e.key === 'z' || e.key === 'Z') rotate(-1);
    else if (e.key === 'c' || e.key === 'C') rotate(1);
    else if (e.key === 'l' || e.key === 'L') toggleMark('learning');
    else if (e.key === 'k' || e.key === 'K') toggleMark('learned');
    else if (e.key === '1' || e.key === '2' || e.key === '3') setSet(SETS[+e.key - 1]);
    else if (e.key === 'e' || e.key === 'E') { ui.editing = true; ui.editError = ''; renderPanel(); e.preventDefault(); }
  });

  $('exportBtn').addEventListener('click', function () {
    var data = JSON.stringify({ app: 'cfop-helper', version: 1, algs: saved.algs, marks: saved.marks }, null, 2);
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = 'cfop-helper-backup.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  $('importBtn').addEventListener('click', function () { $('importFile').click(); });
  $('importFile').addEventListener('change', function () {
    var file = this.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var msg = $('ioMsg');
      try {
        var raw = JSON.parse(reader.result);
        if (!raw || raw.app !== 'cfop-helper') throw new Error('not a backup');
        var d = clean(raw);
        saved.algs = d.algs; saved.marks = d.marks;
        save(); SETS.forEach(rebuild); renderAll();
        msg.textContent = 'Backup loaded'; msg.className = 'io-msg ok';
      } catch (err) {
        msg.textContent = 'That file is not a CFOP Helper backup.'; msg.className = 'io-msg err';
      }
      setTimeout(function () { msg.textContent = ''; }, 4000);
    };
    reader.readAsText(file);
    this.value = '';
  });

  /* ---------- sync code: the whole setup as one line of text to copy between devices ---------- */

  var CODE_PREFIX = 'BK1-';
  function counts(d) {
    var n = { learned: 0, learning: 0, algs: 0 };
    SETS.forEach(function (s) {
      Object.keys(d.marks[s]).forEach(function (id) { n[d.marks[s][id]]++; });
      n.algs += Object.keys(d.algs[s]).length;
    });
    return n.learned + ' learned, ' + n.learning + ' learning, ' + n.algs + ' edited algorithm' + (n.algs === 1 ? '' : 's');
  }
  function makeCode() {
    var o = { a: {}, m: {} };
    SETS.forEach(function (s) {
      if (Object.keys(saved.algs[s]).length) o.a[s] = saved.algs[s];
      var ids = { learned: [], learning: [] };
      Object.keys(saved.marks[s]).forEach(function (id) { ids[saved.marks[s][id]].push(id); });
      if (ids.learned.length || ids.learning.length) o.m[s] = [ids.learned.join(','), ids.learning.join(',')];
    });
    var bytes = unescape(encodeURIComponent(JSON.stringify(o)));
    return CODE_PREFIX + btoa(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  // -> cleaned data, or throws
  function readCode(text) {
    text = String(text).trim();
    if (text.charAt(0) === '{') {            // a pasted backup file also works
      var file = JSON.parse(text);
      if (!file || file.app !== 'cfop-helper') throw new Error('not a backup');
      return clean(file);
    }
    text = text.replace(/\s+/g, '');
    if (text.indexOf(CODE_PREFIX) !== 0) throw new Error('not a code');
    var b64 = text.slice(CODE_PREFIX.length).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    var o = JSON.parse(decodeURIComponent(escape(atob(b64))));
    if (!o || typeof o !== 'object') throw new Error('not a code');
    var raw = { algs: {}, marks: {} };
    SETS.forEach(function (s) {
      raw.algs[s] = (o.a && o.a[s]) || {};
      raw.marks[s] = {};
      var m = (o.m && o.m[s]) || [];
      ['learned', 'learning'].forEach(function (state, i) {
        String(m[i] || '').split(',').forEach(function (id) { if (id) raw.marks[s][id] = state; });
      });
    });
    return clean(raw);
  }
  function syncMsg(id, text, cls) { var el = $(id); el.textContent = text; el.className = 'sync-msg ' + (cls || ''); }
  function setSync(open) {
    $('sync').hidden = !open;
    if (!open) return;
    if (ui.browse) setBrowse(false);
    $('syncOut').value = makeCode();
    $('syncSummary').textContent = 'It holds ' + counts(saved) + '.';
    $('syncIn').value = '';
    syncMsg('syncCopyMsg', ''); syncMsg('syncLoadMsg', '');
  }
  $('syncBtn').addEventListener('click', function () { setSync(true); });
  function setKeys(open) {
    if (open && ui.browse) setBrowse(false);
    $('keys').hidden = !open;
  }
  $('keysBtn').addEventListener('click', function () { setKeys(true); });
  $('keys').addEventListener('click', function (e) {
    if (e.target === $('keys') || e.target.closest('[data-close]')) setKeys(false);
  });
  $('sync').addEventListener('click', function (e) {
    if (e.target === $('sync') || e.target.closest('[data-close]')) setSync(false);
  });
  $('syncOut').addEventListener('focus', function () { this.select(); });
  $('syncCopy').addEventListener('click', function () {
    var out = $('syncOut');
    function done() { syncMsg('syncCopyMsg', 'Copied.', 'ok'); }
    function fallback() {
      out.focus(); out.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { /* ignore */ }
      if (ok) done(); else syncMsg('syncCopyMsg', 'Could not copy automatically. The code is selected: copy it yourself.', 'err');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(out.value).then(done, fallback);
    else fallback();
  });
  $('syncLoad').addEventListener('click', function () {
    var text = $('syncIn').value;
    if (!text.trim()) { syncMsg('syncLoadMsg', 'Paste a code first.', 'err'); return; }
    var d;
    try { d = readCode(text); }
    catch (err) { syncMsg('syncLoadMsg', 'That is not a valid code. Check that all of it was copied.', 'err'); return; }
    saved.algs = d.algs; saved.marks = d.marks;
    save(); SETS.forEach(rebuild); renderAll();
    $('syncOut').value = makeCode();
    $('syncSummary').textContent = 'It holds ' + counts(saved) + '.';
    syncMsg('syncLoadMsg', 'Loaded: ' + counts(saved) + '.', 'ok');
  });

  window.addEventListener('hashchange', function () { if (fromHash()) { renderAll(); markSelection(); } });
  window.addEventListener('resize', syncOffset);

  fromHash();
  renderAll();
  select(selected().id);
  syncOffset();
})();
