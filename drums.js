// כתיבת תווים לתופים: מסמנים מכות על רשת, והאפליקציה מציירת תווי תופים אמיתיים, מנגנת אותם, ושולחת כתמונה.
// התווים נשמרים ברשומת "תווים" (sheets) בשדה notation:
// { meter: '4/4', tempo: 90, bars: 2, grid: { hh: 'x-x-x-x-...', sd: '----x-------x---', ... } }
// כל תו במחרוזת הוא שש-עשרית: '-' שקט, 'x' מכה, 'X' הדגשה (בהי-האט: הי-האט פתוח).
(function () {
  'use strict';
  const LA = window.LazyApp;
  if (!LA) return;
  const h = LA.helpers;
  // משקלים. groups: כמה שש-עשריות בכל פעמה (4 = רבע, 6 = רבע מנוקד). unit: הפעמה שהטמפו סופר.
  // דף בלי משקל שמור הוא 4/4.
  const meter = (top, bottom, groups, unit) => ({
    top, bottom, groups, unit, mark: unit === 6 ? '♩.' : '♩',
    steps: groups.reduce((x, y) => x + y, 0),
    starts: groups.map((_, i) => groups.slice(0, i).reduce((x, y) => x + y, 0))
  });
  const METERS = {
    '4/4': meter(4, 4, [4, 4, 4, 4], 4),
    '3/4': meter(3, 4, [4, 4, 4], 4),
    '2/4': meter(2, 4, [4, 4], 4),
    '6/8': meter(6, 8, [6, 6], 6),
    '12/8': meter(12, 8, [6, 6, 6, 6], 6),
    '9/8': meter(9, 8, [6, 6, 6], 6),
    '5/4': meter(5, 4, [4, 4, 4, 4, 4], 4),
    '7/8': meter(7, 8, [4, 4, 6], 4)
  };
  const TEMPO_HINT = {
    '6/8': 'ב-6/8 הטמפו סופר שתי פעמות בתיבה (על 1 ועל 4).',
    '9/8': 'ב-9/8 הטמפו סופר שלוש פעמות בתיבה (על 1, 4 ו-7).',
    '12/8': 'ב-12/8 הטמפו סופר ארבע פעמות בתיבה (על 1, 4, 7 ו-10).',
    '7/8': 'ב-7/8 החלוקה היא 2+2+3, והטמפו סופר רבעים (כל רבע הוא שתי שמיניות).'
  };
  const meterOf = n => METERS[n?.meter] || METERS['4/4'];

  // מיקום על החמשה: 0 = הקו התחתון (E4), כל צעד = חצי רווח
  const INSTR = [
    { id: 'cr', label: 'קראש', pos: 10, x: true },
    { id: 'rd', label: 'רייד', pos: 8, x: true },
    { id: 'hh', label: 'הי-האט', pos: 9, x: true },
    { id: 't1', label: 'טום 1', pos: 7 },
    { id: 't2', label: 'טום 2', pos: 6 },
    { id: 'sd', label: 'סנר', pos: 5 },
    { id: 'ft', label: 'טום רצפה', pos: 3 },
    { id: 'bd', label: 'בס', pos: 1, down: true }
  ];
  const UP = INSTR.filter(i => !i.down), DOWN = INSTR.filter(i => i.down);

  const PRESETS = {
    'רוק': { hh: 'x-x-x-x-x-x-x-x-', sd: '----x-------x---', bd: 'x-------x-x-----' },
    'שש-עשריות': { hh: 'xxxxxxxxxxxxxxxx', sd: '----x-------x---', bd: 'x-----x-x-------' },
    'פופ': { hh: 'x-x-x-x-x-x-x-X-', sd: '----x-------x---', bd: 'x--x--x-x-------' },
    'פאנק': { hh: 'x-x-x-x-x-x-x-x-', sd: '----x--x-x--x---', bd: 'x-x----x--x-----' },
    'פיל': { t1: 'xxxx------------', t2: '----xxxx--------', ft: '--------xxxx----', sd: '------------xxxx', bd: 'x---x---x---x---' },
    'שאפל': { rd: 'x--x-xx--x-xx--x', sd: '----x-------x---', bd: 'x-----x-x-----x-' }
  };
  const PRESETS_BY_METER = {
    '4/4': PRESETS,
    '3/4': {
      'ואלס': { hh: 'x-x-x-x-x-x-', sd: '----x---x---', bd: 'x-----------' },
      'רוק': { hh: 'x-x-x-x-x-x-', sd: '--------x---', bd: 'x---x-------' },
      'רייד': { rd: 'x---x-x-x-x-', sd: '----x---x---', bd: 'x-----------' },
      'פיל': { sd: 'xxxx--------', t1: '----xxxx----', ft: '--------xxxx', bd: 'x---x---x---' }
    },
    '2/4': {
      'מארש': { hh: 'x-x-x-x-', sd: '----x---', bd: 'x-------' },
      'פולקה': { hh: '--x---x-', sd: '--x---x-', bd: 'x---x---' },
      'פיל': { sd: 'xxxx----', ft: '----xxxx', bd: 'x---x---' }
    },
    '6/8': {
      'בסיסי': { hh: 'x-x-x-x-x-x-', sd: '------x-----', bd: 'x-----------' },
      'בלדה': { hh: 'x-x-x-x-x-x-', sd: '------x-----', bd: 'x---x-----x-' },
      'רייד': { rd: 'x-x-x-x-x-x-', sd: '------x-----', bd: 'x---------x-' },
      'שש-עשריות': { hh: 'xxxxxxxxxxxx', sd: '------x-----', bd: 'x-----------' },
      'פיל': { sd: 'xxxx--------', t1: '----xxxx----', ft: '--------xxxx', bd: 'x-----x-----' }
    },
    '12/8': {
      'בלוז איטי': { hh: 'x-x-x-x-x-x-x-x-x-x-x-x-', sd: '------x-----------x-----', bd: 'x-----------x-----------' },
      'שאפל': { hh: 'x---x-x---x-x---x-x---x-', sd: '------x-----------x-----', bd: 'x-----------x---x-------' },
      'רייד': { rd: 'x-x-x-x-x-x-x-x-x-x-x-x-', sd: '------x-----------x-----', bd: 'x---------x-x-----------' },
      'פיל': { sd: 'x-x-x-------------------', t1: '------x-x-x-------------', t2: '------------x-x-x-------', ft: '------------------x-x-x-', bd: 'x-----x-----x-----x-----' }
    },
    '9/8': {
      'בסיסי': { hh: 'x-x-x-x-x-x-x-x-x-', sd: '------------x-----', bd: 'x-----x-----------' },
      'רייד': { rd: 'x-x-x-x-x-x-x-x-x-', sd: '------x-----x-----', bd: 'x-----------------' }
    },
    '5/4': {
      'רוק': { hh: 'x-x-x-x-x-x-x-x-x-x-', sd: '----x-------x-------', bd: 'x-------x-------x---' },
      '3+2': { rd: 'x---x-x-x---x---x-x-', sd: '--------x-------x---', bd: 'x-----x-----x-------' },
      'פיל': { sd: 'xxxx------------xxxx', t1: '----xxxx------------', t2: '--------xxxx--------', ft: '------------xxxx----', bd: 'x---x---x---x---x---' }
    },
    '7/8': {
      'רוק': { hh: 'x-x-x-x-x-x-x-', sd: '----x-----x---', bd: 'x-------x-----' },
      'בלקני': { hh: 'x-x-x-x-x-x-x-', sd: '--x---x---x-x-', bd: 'x---x---x-----' },
      'פיל': { sd: 'xxxx----------', t1: '----xxxx------', ft: '--------xxxxxx', bd: 'x---x---x-----' }
    }
  };
  const presetsOf = n => PRESETS_BY_METER[n.meter] || PRESETS;

  // ---------- נתונים ----------
  const cellOf = (n, id, i) => ((n.grid[id] || '')[i] || '-');
  function normalize(n) {
    const bars = Math.max(1, Math.min(16, +n?.bars || 1));
    const meter = METERS[n?.meter] ? n.meter : '4/4';
    const len = bars * METERS[meter].steps;
    const grid = {};
    for (const ins of INSTR) grid[ins.id] = String(n?.grid?.[ins.id] || '').padEnd(len, '-').slice(0, len);
    return { meter, tempo: Math.max(40, Math.min(240, +n?.tempo || 90)), bars, grid };
  }
  const empty = () => normalize({ tempo: 90, bars: 1, grid: {} });
  const hasNotes = n => n && Object.values(n.grid || {}).some(g => /[xX]/.test(g));

  // ---------- ציור התווים (SVG) ----------
  const GAP = 9;            // רווח בין קווי החמשה
  const STEP_W = 15;        // רוחב שש-עשרית
  const BAR_PAD = 12;
  const CLEF_W = 34;
  const ROW_H = 118;
  const STAFF_TOP = 38;
  function renderSvg(nRaw, opts = {}) {
    const n = normalize(nRaw);
    const M = meterOf(n), STEPS = M.steps;
    const perRow = STEPS > 16 ? 1 : opts.perRow || 2; // תיבה ארוכה מקבלת שורה משלה
    const barW = BAR_PAD * 2 + STEPS * STEP_W;
    const width = CLEF_W + 16 + perRow * barW + 6;
    const rows = Math.ceil(n.bars / perRow);
    const titleH = opts.title ? 30 : 0;
    const height = titleH + rows * ROW_H + 6;
    const out = [];
    const ink = '#142E3F';
    if (opts.title) out.push(`<text x="${width / 2}" y="24" text-anchor="middle" font-family="Rubik, Heebo, sans-serif" font-weight="800" font-size="18" fill="${ink}">${h.esc(opts.title)}</text><text x="8" y="${titleH + 18}" direction="ltr" font-family="Georgia, serif" font-size="13" fill="${ink}">${M.mark} = ${n.tempo}</text>`);

    for (let r = 0; r < rows; r++) {
      const top = titleH + r * ROW_H + STAFF_TOP;
      const bottom = top + 4 * GAP;
      const yOf = p => bottom - p * GAP / 2;
      const left = 4;
      const barsHere = Math.min(perRow, n.bars - r * perRow);
      const right = CLEF_W + 16 + barsHere * barW;
      for (let k = 0; k < 5; k++) out.push(`<line x1="${left}" x2="${right}" y1="${top + k * GAP}" y2="${top + k * GAP}" stroke="${ink}" stroke-width="1"/>`);
      // מפתח הקשה, ומשקל בשורה הראשונה
      out.push(`<rect x="${left + 8}" y="${top + GAP}" width="4" height="${GAP * 2}" fill="${ink}"/><rect x="${left + 15}" y="${top + GAP}" width="4" height="${GAP * 2}" fill="${ink}"/>`);
      if (r === 0) out.push(`<text x="${left + 34}" y="${top + GAP * 2 - 1}" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="${M.top > 9 ? 17 : 21}" fill="${ink}">${M.top}</text><text x="${left + 34}" y="${top + GAP * 4 - 1}" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="21" fill="${ink}">${M.bottom}</text>`);

      for (let b = 0; b < barsHere; b++) {
        const bar = r * perRow + b;
        const bx = CLEF_W + 16 + b * barW;
        const xOf = s => bx + BAR_PAD + s * STEP_W + STEP_W / 2;
        // קו תיבה
        const isLast = bar === n.bars - 1;
        out.push(`<line x1="${bx + barW}" x2="${bx + barW}" y1="${top}" y2="${bottom}" stroke="${ink}" stroke-width="${isLast ? 1 : 1.2}"/>`);
        if (isLast) out.push(`<rect x="${bx + barW + 2.5}" y="${top}" width="3.5" height="${4 * GAP}" fill="${ink}"/>`);
        if (opts.playStep != null && Math.floor(opts.playStep / STEPS) === bar) {
          const ps = opts.playStep % STEPS;
          out.push(`<rect x="${xOf(ps) - STEP_W / 2}" y="${top - 26}" width="${STEP_W}" height="${4 * GAP + 52}" rx="4" fill="#ED7473" opacity=".22"/>`);
        }
        for (let beat = 0; beat < M.groups.length; beat++) {
          out.push(...voice(n, bar, beat, UP, false, xOf, yOf, top, bottom, ink));
          out.push(...voice(n, bar, beat, DOWN, true, xOf, yOf, top, bottom, ink));
        }
      }
    }
    return `<svg class="drum-svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg" direction="ltr" role="img" aria-label="תווי תופים">${out.join('')}</svg>`;
  }

  // קול אחד (ידיים למעלה או רגל למטה) בפעמה אחת
  function voice(n, bar, beat, instrs, down, xOf, yOf, top, bottom, ink) {
    const out = [];
    const M = meterOf(n), B = M.groups[beat], start = M.starts[beat], six = B === 6;
    const base = bar * M.steps + start;
    const onsets = [];
    for (let p = 0; p < B; p++) {
      const hits = instrs.filter(i => cellOf(n, i.id, base + p) !== '-');
      if (hits.length) onsets.push({ p, hits });
    }
    // ב-6/8: ממלא רווח במנוחות של שמינית, ושש-עשרית בקצוות
    const rests = (a, b) => {
      while (a < b) {
        const g = a % 2 || b - a === 1 ? 1 : 2;
        out.push(smallRest(g, xOf(start + a) - 3, top + GAP * 2, ink));
        a += g;
      }
    };
    // מנוחות: רק לקול העליון
    if (!down) {
      const restX = xOf(start);
      if (!onsets.length) {
        const qx = xOf(start + (six ? 2 : 1)) - 2;
        out.push(quarterRest(qx, top + GAP * 2, ink));
        if (six) out.push(`<circle cx="${qx + 9}" cy="${top + GAP * 2 - 4}" r="1.5" fill="${ink}"/>`);
      } else if (six) rests(0, onsets[0].p);
      else if (onsets[0].p > 0) out.push(smallRest(onsets[0].p, restX - 3, top + GAP * 2, ink));
    }
    if (!onsets.length) return out;
    onsets.forEach((o, i) => { o.d = (i < onsets.length - 1 ? onsets[i + 1].p : B) - o.p; });
    // ב-6/8 יש מרווחים שאי אפשר לכתוב בתו אחד: כותבים תו קצר יותר, ומשלימים במנוחות
    if (six) for (const o of onsets) {
      const full = o.d;
      if (o.p % 2 && full > 3) o.d = 1; else if (full === 5) o.d = 4;
      if (!down) rests(o.p + o.d, o.p + full);
    }

    const STEM = 30;
    const sx = o => xOf(start + o.p) + (down ? -4.6 : 4.6);
    const ys = o => o.hits.map(i => yOf(i.pos));
    // קו הקורה: משותף לכל הפעמה
    const beamY = down
      ? Math.max(...onsets.map(o => Math.max(...ys(o)))) + STEM
      : Math.min(...onsets.map(o => Math.min(...ys(o)))) - STEM;

    for (const o of onsets) {
      const x = xOf(start + o.p);
      for (const ins of o.hits) {
        const y = yOf(ins.pos);
        if (ins.pos >= 10) out.push(`<line x1="${x - 8}" x2="${x + 8}" y1="${yOf(10)}" y2="${yOf(10)}" stroke="${ink}" stroke-width="1"/>`);
        out.push(ins.x
          ? `<path d="M${x - 4} ${y - 4}L${x + 4} ${y + 4}M${x - 4} ${y + 4}L${x + 4} ${y - 4}" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>`
          : `<ellipse cx="${x}" cy="${y}" rx="5" ry="3.7" transform="rotate(-20 ${x} ${y})" fill="${ink}"/>`);
        if (o.d === 3 || o.d === 6) out.push(`<circle cx="${x + 9}" cy="${y - (ins.pos % 2 === 0 ? 2.5 : 0)}" r="1.5" fill="${ink}"/>`);
        const v = cellOf(n, ins.id, base + o.p);
        if (v === 'X') {
          const ay = down ? bottom + 30 : Math.min(beamY, top) - 9;
          out.push(ins.id === 'hh'
            ? `<circle cx="${x}" cy="${ay}" r="3.2" fill="none" stroke="${ink}" stroke-width="1.3"/>`
            : `<path d="M${x - 5} ${ay - 3}L${x + 5} ${ay}L${x - 5} ${ay + 3}" fill="none" stroke="${ink}" stroke-width="1.3"/>`);
        }
      }
      const yy = ys(o);
      const from = down ? Math.min(...yy) : Math.max(...yy);
      out.push(`<line x1="${sx(o)}" x2="${sx(o)}" y1="${from}" y2="${beamY}" stroke="${ink}" stroke-width="1.3"/>`);
    }

    const dir = down ? -1 : 1; // הקורה השנייה פנימה לכיוון התווים
    function flag(o) {
      const flags = o.d === 1 ? 2 : o.d < 4 ? 1 : 0;
      for (let f = 0; f < flags; f++) {
        const y0 = beamY + dir * f * 7;
        out.push(down
          ? `<path d="M${sx(o)} ${y0}c1 -6 9 -8 8 -16" fill="none" stroke="${ink}" stroke-width="1.8"/>`
          : `<path d="M${sx(o)} ${y0}c1 6 9 8 8 16" fill="none" stroke="${ink}" stroke-width="1.8"/>`);
      }
    }
    // קורות ב-6/8: רבע לא מתחבר לקורה, וקורה שנייה מחברת רק שש-עשריות סמוכות
    function beams68() {
      const groups = [[]];
      for (const o of onsets) { if (o.d >= 4) groups.push([]); else groups[groups.length - 1].push(o); }
      const line = (x1, x2, y) => out.push(`<line x1="${x1}" x2="${x2}" y1="${y}" y2="${y}" stroke="${ink}" stroke-width="4"/>`);
      for (const g of groups) {
        if (!g.length) continue;
        if (g.length === 1) { flag(g[0]); continue; }
        line(sx(g[0]), sx(g[g.length - 1]), beamY);
        g.forEach((o, i) => {
          if (o.d !== 1) return;
          if (g[i + 1]?.d === 1) line(sx(o), sx(g[i + 1]), beamY + dir * 7);
          else if (g[i - 1]?.d !== 1) line(sx(o), sx(o) + (i ? -7 : 7), beamY + dir * 7);
        });
      }
    }
    if (six) { beams68(); return out; }
    if (onsets.length === 1) {
      flag(onsets[0]);
      return out;
    }
    // קורה ראשית
    out.push(`<line x1="${sx(onsets[0])}" x2="${sx(onsets[onsets.length - 1])}" y1="${beamY}" y2="${beamY}" stroke="${ink}" stroke-width="4"/>`);
    // קורה שנייה לשש-עשריות
    const y2 = beamY + dir * 7;
    const linked = new Set();
    onsets.forEach((o, i) => {
      if (o.d !== 1) return;
      const nx = onsets[i + 1];
      if (nx && (nx.d === 1 || i + 1 === onsets.length - 1)) {
        out.push(`<line x1="${sx(o)}" x2="${sx(nx)}" y1="${y2}" y2="${y2}" stroke="${ink}" stroke-width="4"/>`);
        linked.add(i); linked.add(i + 1);
      } else if (!linked.has(i)) {
        const toLeft = i > 0;
        out.push(`<line x1="${sx(o)}" x2="${sx(o) + (toLeft ? -7 : 7)}" y1="${y2}" y2="${y2}" stroke="${ink}" stroke-width="4"/>`);
      }
    });
    // שש-עשרית אחרונה אחרי שמינית מנוקדת
    const last = onsets[onsets.length - 1], prev = onsets[onsets.length - 2];
    if (last.d === 1 && prev && prev.d === 3 && !linked.has(onsets.length - 1)) {
      out.push(`<line x1="${sx(last)}" x2="${sx(last) - 7}" y1="${y2}" y2="${y2}" stroke="${ink}" stroke-width="4"/>`);
    }
    return out;
  }
  const quarterRest = (x, y, ink) => `<path d="M${x - 2} ${y - 11}l5 6.5-4 4.5 5 6.5c-3-1.5-6 0-3.5 4.5-4.5-3-3.5-7 0-6l-4.5-5.5 4-4.5z" fill="${ink}"/>`;
  function smallRest(gap, x, y, ink) {
    const one = (yy) => `<circle cx="${x - 1}" cy="${yy}" r="2" fill="${ink}"/>`;
    const tail = `<path d="M${x - 1} ${y - 3}c2 1 5 0 6-2L${x + 1} ${y + 10}" fill="none" stroke="${ink}" stroke-width="1.4"/>`;
    if (gap === 1) return one(y - 3) + one(y + 3) + `<path d="M${x - 1} ${y - 3}c2 1 5 0 6-2L${x} ${y + 13}M${x - 1} ${y + 3}c2 1 4 0 5-2" fill="none" stroke="${ink}" stroke-width="1.4"/>`;
    if (gap === 2) return one(y - 3) + tail;
    return one(y - 3) + tail + `<circle cx="${x + 9}" cy="${y - 4}" r="1.5" fill="${ink}"/>`;
  }

  // ---------- נגינה (Web Audio) ----------
  let actx = null, noise = null;
  function audio() {
    if (!actx) {
      actx = new (window.AudioContext || window.webkitAudioContext)();
      noise = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  function env(g, t, peak, decay) { g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + decay); }
  function noiseHit(t, type, freq, peak, decay) {
    const src = actx.createBufferSource(); src.buffer = noise;
    const f = actx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = actx.createGain(); env(g, t, peak, decay);
    src.connect(f).connect(g).connect(actx.destination); src.start(t); src.stop(t + decay + .05);
  }
  function toneHit(t, wave, f0, f1, peak, decay) {
    const o = actx.createOscillator(); o.type = wave;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + decay * .7);
    const g = actx.createGain(); env(g, t, peak, decay);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + decay + .05);
  }
  const SOUND = {
    bd: (t, a) => toneHit(t, 'sine', 150, 42, 1 * a, .32),
    sd: (t, a) => { noiseHit(t, 'highpass', 1200, .55 * a, .18); toneHit(t, 'triangle', 220, 160, .35 * a, .1); },
    hh: (t, a, open) => noiseHit(t, 'highpass', 7500, .28 * a, open ? .32 : .05),
    rd: (t, a) => { noiseHit(t, 'bandpass', 6000, .22 * a, .45); toneHit(t, 'square', 620, 600, .03 * a, .4); },
    cr: (t, a) => noiseHit(t, 'highpass', 3500, .42 * a, 1.3),
    t1: (t, a) => toneHit(t, 'sine', 300, 190, .75 * a, .3),
    t2: (t, a) => toneHit(t, 'sine', 220, 140, .75 * a, .34),
    ft: (t, a) => toneHit(t, 'sine', 140, 85, .85 * a, .42)
  };
  const player = { timer: null, step: 0, next: 0, n: null, onStep: null };
  function play(n, onStep) {
    stop();
    audio();
    player.n = normalize(n); player.step = 0; player.next = actx.currentTime + .08; player.onStep = onStep;
    player.timer = setInterval(() => {
      const dur = 60 / player.n.tempo / meterOf(player.n).unit;
      while (player.next < actx.currentTime + .12) {
        const s = player.step, t = player.next;
        for (const ins of INSTR) {
          const v = cellOf(player.n, ins.id, s);
          if (v !== '-') SOUND[ins.id](t, v === 'X' && ins.id !== 'hh' ? 1.4 : 1, ins.id === 'hh' && v === 'X');
        }
        const delay = Math.max(0, (t - actx.currentTime) * 1000);
        setTimeout(() => { if (player.timer && player.onStep) player.onStep(s); }, delay);
        player.step = (s + 1) % (player.n.bars * meterOf(player.n).steps);
        player.next += dur;
      }
    }, 25);
  }
  function stop() {
    if (player.timer) clearInterval(player.timer);
    player.timer = null;
    if (player.onStep) player.onStep(null);
    player.onStep = null;
  }
  window.addEventListener('hashchange', () => { stop(); ed.playing = false; });

  // ---------- תמונה לשליחה ----------
  async function toPng(svgText, name) {
    const svg = svgText.replace('<svg ', '<svg style="background:#fff" ');
    const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);
    const w = +m[1], hh = +m[2], k = 2.5;
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = Math.round((w + 24) * k); c.height = Math.round((hh + 24) * k);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 12 * k, 12 * k, w * k, hh * k);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const file = new File([blob], `${name || 'תווים'}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    h.toast('התמונה ירדה. אפשר לשלוח אותה בוואטסאפ.');
  }

  // ---------- עיצוב ----------
  const css = document.createElement('style');
  css.textContent = `
    .drum-sheet { overflow-x: auto; padding: 10px; border-radius: var(--radius); background: #fff; border: 1px solid var(--line); }
    .drum-sheet svg { display: block; width: 100%; height: auto; min-width: 340px; }
    .dg { direction: ltr; margin-top: 12px; user-select: none; -webkit-user-select: none; }
    .dg__row { display: grid; grid-template-columns: 58px repeat(var(--steps, 16), minmax(0, 1fr)); gap: 2px; margin-bottom: 3px; }
    .dg.wide { overflow-x: auto; padding-bottom: 6px; }
    .dg.wide .dg__row, .dg.wide .dg__nums { width: calc(58px + var(--steps) * 23px); }
    .dg.wide .dg__lab, .dg.wide .dg__nums > :first-child { position: sticky; left: 0; z-index: 1; background: var(--surface); }
    .dg__lab { display: flex; align-items: center; justify-content: flex-end; padding-inline-end: 6px; font-size: 12px; font-weight: 800; color: var(--muted); direction: rtl; }
    .dg__c { height: 38px; padding: 0; border: 0; border-radius: 7px; background: var(--surface-2); cursor: pointer; position: relative; }
    .dg__c.b1, .dg__c.b3 { background: color-mix(in srgb, var(--surface-2) 55%, var(--line)); }
    .dg__c.beat { margin-inline-start: 3px; }
    .dg__c.on { background: var(--accent); }
    .dg__c.acc { background: #142E3F; }
    .dg__c.acc::after { content: ">"; position: absolute; inset: 0; display: grid; place-items: center; color: #fff; font-weight: 900; font-size: 12px; }
    .dg__c.acc.hh::after { content: "o"; }
    .dg__c.now { outline: 2px solid #142E3F; outline-offset: -2px; }
    .dg__nums { display: grid; grid-template-columns: 58px repeat(var(--steps, 16), minmax(0, 1fr)); gap: 2px; font-size: 10.5px; font-weight: 800; color: var(--muted); text-align: center; }
    .dg__nums span.beat { margin-inline-start: 3px; }
    .w-tools { display: flex; gap: 8px; overflow-x: auto; padding: 2px 0 4px; scrollbar-width: none; }
    .w-tools::-webkit-scrollbar { display: none; }
    .w-row { display: flex; gap: 10px; align-items: flex-end; }
    .w-row > .f { flex: 1; }
    .tempo { display: flex; align-items: center; gap: 6px; }
    .tempo input { width: 64px !important; text-align: center; padding: 12px 4px !important; }
    .tempo button { width: 44px; height: 52px; border-radius: 14px; border: 1.5px solid var(--line); background: var(--surface); font-size: 20px; font-weight: 800; cursor: pointer; }
    .w-play { position: sticky; bottom: 92px; z-index: 5; display: flex; gap: 8px; margin-top: 14px; }
    .w-play > * { flex: 1; }
  `;
  document.head.append(css);

  // ---------- מסך הכתיבה ----------
  const ed = { other: {}, id: null, name: '', n: null, bar: 0, playing: false };
  const sheetById = id => (h.rows.sheets || []).find(s => s.id === id);

  function gridHtml() {
    const n = ed.n, b = ed.bar, { steps: STEPS, starts, bottom } = meterOf(n);
    const groupOf = s => starts.filter(x => x <= s).length - 1;
    const isBeat = s => s > 0 && starts.includes(s);
    const count = s => bottom === 8 ? (s % 2 ? '' : s / 2 + 1) : s % 4 === 0 ? s / 4 + 1 : ['', 'e', '+', 'a'][s % 4];
    const nums = `<div class="dg__nums"><span></span>${Array.from({ length: STEPS }, (_, s) => `<span class="${isBeat(s) ? 'beat' : ''}">${count(s)}</span>`).join('')}</div>`;
    return nums + INSTR.map(ins => `<div class="dg__row"><span class="dg__lab">${h.esc(ins.label)}</span>${Array.from({ length: STEPS }, (_, s) => {
      const v = cellOf(n, ins.id, b * STEPS + s);
      return `<button type="button" class="dg__c b${groupOf(s) % 2} ${isBeat(s) ? 'beat' : ''} ${v !== '-' ? 'on' : ''} ${v === 'X' ? 'acc' : ''} ${ins.id === 'hh' ? 'hh' : ''}" data-dg="${ins.id}" data-s="${b * STEPS + s}" aria-label="${h.esc(ins.label)} ${s + 1}"></button>`;
    }).join('')}</div>`).join('');
  }
  function refresh(playStep) {
    const svgBox = document.querySelector('[data-w-svg]');
    if (svgBox) svgBox.innerHTML = renderSvg(ed.n, { perRow: 2, playStep });
    const g = document.querySelector('[data-w-grid]');
    if (g && playStep == null) { g.style.setProperty('--steps', meterOf(ed.n).steps); g.innerHTML = gridHtml(); }
    document.querySelectorAll('.dg__c.now').forEach(c => c.classList.remove('now'));
    if (playStep != null) document.querySelectorAll(`.dg__c[data-s="${playStep}"]`).forEach(c => c.classList.add('now'));
    const bars = document.querySelector('[data-w-bars]');
    if (bars && playStep == null) bars.innerHTML = barsHtml();
  }
  const barsHtml = () => Array.from({ length: ed.n.bars }, (_, i) => `<button type="button" class="chip-btn ${i === ed.bar ? 'on' : ''}" data-w-bar="${i}">תיבה ${i + 1}</button>`).join('')
    + `<button type="button" class="chip-btn" data-w-add>${h.icon('plus')}תיבה</button>`;

  LA.view('write', params => {
    const id = params.get('id') || 'new';
    if (ed.id !== id) {
      const sh = id === 'new' ? null : sheetById(id);
      ed.id = id; ed.name = sh ? sh.name : ''; ed.n = normalize(sh && sh.notation ? sh.notation : empty()); ed.bar = 0; ed.other = {};
    }
    if (ed.bar >= ed.n.bars) ed.bar = 0;
    const back = id === 'new' ? '#/t/sheets' : `#/t/sheets/${encodeURIComponent(id)}`;
    return `${h.top('כתיבת תווים', ed.name || 'תווים חדשים', back)}
      <section class="card set">
        <div class="w-row">
          <div class="f"><label for="w-name">שם</label><input id="w-name" data-w-name value="${h.esc(ed.name)}" placeholder="למשל: גרוב רוק 1"></div>
          <div class="f" style="flex:none"><label for="w-tempo">טמפו</label><div class="tempo"><button type="button" data-w-tempo="-5" aria-label="לאט יותר">−</button><input id="w-tempo" data-w-tempo-in type="text" inputmode="numeric" dir="ltr" value="${ed.n.tempo}"><button type="button" data-w-tempo="5" aria-label="מהר יותר">+</button></div></div>
        </div>
        <div class="w-tools" role="group" aria-label="משקל" style="margin-top:12px;align-items:center;flex-wrap:wrap"><b style="font-size:14px">משקל</b>${Object.keys(METERS).map(m => `<button type="button" class="chip-btn ${m === ed.n.meter ? 'on' : ''}" dir="ltr" aria-pressed="${m === ed.n.meter}" data-w-meter="${m}">${m}</button>`).join('')}</div>
        ${TEMPO_HINT[ed.n.meter] ? `<p class="muted" style="font-size:13px;margin-top:6px">${TEMPO_HINT[ed.n.meter]}</p>` : ''}
      </section>
      <section class="card set">
        <h3>התווים</h3>
        <div class="drum-sheet" data-w-svg>${renderSvg(ed.n, { perRow: 2 })}</div>
      </section>
      <section class="card set">
        <h3>מסמנים מכות</h3>
        <p class="muted" style="font-size:13.5px">לחיצה אחת: מכה. שנייה: הדגשה (בהי-האט: פתוח). שלישית: מחיקה.</p>
        <div class="w-tools" data-w-bars style="margin-top:10px">${barsHtml()}</div>
        <div class="dg ${meterOf(ed.n).steps > 16 ? 'wide' : ''}" data-w-grid style="--steps:${meterOf(ed.n).steps}">${gridHtml()}</div>
        <p class="muted" style="font-size:13px;margin-top:12px">מקצב מוכן לתיבה הזאת:</p>
        <div class="w-tools" style="margin-top:6px">${Object.keys(presetsOf(ed.n)).map(k => `<button type="button" class="chip-btn" data-w-preset="${h.esc(k)}">${h.esc(k)}</button>`).join('')}</div>
        <div class="w-tools" style="margin-top:8px">
          ${ed.bar > 0 ? `<button type="button" class="chip-btn" data-w-copy>העתקת התיבה הקודמת</button>` : ''}
          <button type="button" class="chip-btn" data-w-clear>ניקוי התיבה</button>
          ${ed.n.bars > 1 ? `<button type="button" class="chip-btn" data-w-del>${h.icon('trash')}מחיקת התיבה</button>` : ''}
        </div>
      </section>
      <div class="w-play">
        <button type="button" class="btn btn--ghost" data-w-play>${ed.playing ? '■ עצירה' : '▶ ניגון'}</button>
        <button type="button" class="btn btn--primary" data-w-save>${h.icon('check')}שמירה</button>
      </div>
      <div style="height:90px"></div>`;
  });

  function setBar(fn) {
    const n = ed.n, b = ed.bar, STEPS = meterOf(n).steps;
    for (const ins of INSTR) {
      const g = n.grid[ins.id].split('');
      const part = fn(ins.id, g.slice(b * STEPS, (b + 1) * STEPS).join(''));
      g.splice(b * STEPS, STEPS, ...part.padEnd(STEPS, '-').slice(0, STEPS).split(''));
      n.grid[ins.id] = g.join('');
    }
  }
  // ציור מחדש בלי לקפוץ לראש המסך
  const rerender = () => { const y = window.scrollY; h.render(); window.scrollTo(0, y); };
  const restartIfPlaying = () => { if (ed.playing) play(ed.n, s => refresh(s)); };

  document.addEventListener('input', e => {
    if (e.target.closest('[data-w-name]')) ed.name = e.target.value;
    if (e.target.closest('[data-w-tempo-in]')) { const v = +e.target.value; if (v >= 40 && v <= 240) { ed.n.tempo = v; if (player.n) player.n.tempo = v; } }
  });
  document.addEventListener('click', async e => {
    const el = e.target.closest('[data-dg],[data-w-bar],[data-w-add],[data-w-preset],[data-w-meter],[data-w-copy],[data-w-clear],[data-w-del],[data-w-tempo],[data-w-play],[data-w-save],[data-sheet-play],[data-sheet-png]');
    if (!el) return;
    const ds = el.dataset;
    const STEPS = ed.n ? meterOf(ed.n).steps : 16;
    if (ds.dg) {
      const i = +ds.s, g = ed.n.grid[ds.dg].split('');
      g[i] = g[i] === '-' ? 'x' : g[i] === 'x' ? 'X' : '-';
      ed.n.grid[ds.dg] = g.join('');
      el.classList.toggle('on', g[i] !== '-'); el.classList.toggle('acc', g[i] === 'X');
      if (g[i] !== '-') { try { audio(); SOUND[ds.dg](actx.currentTime, g[i] === 'X' && ds.dg !== 'hh' ? 1.4 : 1, ds.dg === 'hh' && g[i] === 'X'); } catch { /* בלי צליל */ } }
      const svgBox = document.querySelector('[data-w-svg]'); if (svgBox) svgBox.innerHTML = renderSvg(ed.n, { perRow: 2 });
      if (player.n) player.n = normalize(ed.n);
      return;
    }
    if (ds.wBar !== undefined) { ed.bar = +ds.wBar; rerender(); return; }
    if (el.hasAttribute('data-w-add')) {
      if (ed.n.bars >= 16) { h.toast('עד 16 תיבות'); return; }
      const last = ed.n.bars - 1;
      ed.n.bars++;
      for (const ins of INSTR) ed.n.grid[ins.id] += ed.n.grid[ins.id].slice(last * STEPS, (last + 1) * STEPS);
      ed.bar = ed.n.bars - 1; restartIfPlaying(); rerender(); h.toast('נוספה תיבה, העתק של הקודמת'); return;
    }
    if (ds.wMeter) {
      if (ds.wMeter === ed.n.meter) return;
      // כל משקל שומר את התווים שלו עד היציאה מהמסך, כך שאפשר לחזור בלי לאבד כלום
      const from = ed.n, wasEmpty = !hasNotes(from);
      ed.other[from.meter] = from;
      const kept = ed.other[ds.wMeter];
      ed.n = kept || normalize({ meter: ds.wMeter, bars: 1, grid: {}, tempo: Math.round(from.tempo * meterOf(from).unit / METERS[ds.wMeter].unit) });
      ed.bar = 0; restartIfPlaying(); rerender();
      if (!wasEmpty && !kept) h.toast(`דף חדש ב-${ds.wMeter}. מה שכתבת ב-${from.meter} יחזור אם תלחץ עליו`);
      return;
    }
    if (ds.wPreset) { const p = presetsOf(ed.n)[ds.wPreset]; setBar(id => p[id] || ''); restartIfPlaying(); rerender(); return; }
    if (el.hasAttribute('data-w-copy')) { const b = ed.bar - 1; setBar(id => ed.n.grid[id].slice(b * STEPS, (b + 1) * STEPS)); restartIfPlaying(); rerender(); return; }
    if (el.hasAttribute('data-w-clear')) { setBar(() => ''); restartIfPlaying(); rerender(); return; }
    if (el.hasAttribute('data-w-del')) {
      const b = ed.bar;
      for (const ins of INSTR) { const g = ed.n.grid[ins.id]; ed.n.grid[ins.id] = g.slice(0, b * STEPS) + g.slice((b + 1) * STEPS); }
      ed.n.bars--; ed.bar = Math.max(0, b - 1); restartIfPlaying(); rerender(); return;
    }
    if (ds.wTempo) {
      ed.n.tempo = Math.max(40, Math.min(240, ed.n.tempo + +ds.wTempo));
      const inp = document.querySelector('[data-w-tempo-in]'); if (inp) inp.value = ed.n.tempo;
      if (player.n) player.n.tempo = ed.n.tempo;
      return;
    }
    if (el.hasAttribute('data-w-play')) {
      if (ed.playing) { ed.playing = false; stop(); el.textContent = '▶ ניגון'; refresh(null); }
      else { ed.playing = true; el.textContent = '■ עצירה'; play(ed.n, s => { if (s == null) return; refresh(s); }); }
      return;
    }
    if (el.hasAttribute('data-w-save')) {
      const name = (ed.name || '').trim();
      if (!name) { h.toast('צריך לתת שם לתווים'); document.querySelector('[data-w-name]')?.focus(); return; }
      ed.playing = false; stop();
      const old = ed.id !== 'new' ? sheetById(ed.id) : null;
      try {
        const saved = await h.save('sheets', { ...(old || { style: '', level: '', link: '', photo: '', notes: '' }), name, notation: normalize(ed.n) });
        ed.id = null;
        location.hash = `#/t/sheets/${encodeURIComponent(saved.id)}`;
        setTimeout(() => h.toast('התווים נשמרו'), 30);
      } catch (err) { h.toast(err.message || 'השמירה נכשלה'); }
      return;
    }
    // בכרטיס התווים
    if (ds.sheetPlay) {
      const sh = sheetById(ds.sheetPlay); if (!sh) return;
      const box = document.querySelector('[data-sheet-svg]');
      if (player.timer) { stop(); el.textContent = '▶ ניגון'; if (box) box.innerHTML = renderSvg(sh.notation, { perRow: 2 }); }
      else { el.textContent = '■ עצירה'; play(sh.notation, s => { if (box) box.innerHTML = renderSvg(sh.notation, { perRow: 2, playStep: s }); }); }
      return;
    }
    if (ds.sheetPng) {
      const sh = sheetById(ds.sheetPng); if (!sh) return;
      try { await toPng(renderSvg(sh.notation, { perRow: 2, title: sh.name }), sh.name); } catch { h.toast('לא הצלחתי ליצור תמונה'); }
    }
  });

  // ---------- חיבור לכרטיס התווים ----------
  LA.actions('sheets', sh => [`<a class="action" href="#/x/write?id=${encodeURIComponent(sh.id)}">${h.icon('edit')}${hasNotes(sh.notation) ? 'עריכת תווים' : 'כתיבת תווים'}</a>`]);
  LA.detail('sheets', sh => hasNotes(sh.notation)
    ? `<section class="card set"><h3>התווים</h3>
        <p class="muted" style="font-size:13.5px">משקל ${normalize(sh.notation).meter} · ${normalize(sh.notation).bars} תיבות · טמפו ${normalize(sh.notation).tempo}</p>
        <div class="drum-sheet" data-sheet-svg style="margin-top:10px">${renderSvg(sh.notation, { perRow: 2 })}</div>
        <div class="btn-row"><button class="btn btn--ghost btn--sm" data-sheet-play="${h.esc(sh.id)}">▶ ניגון</button><button class="btn btn--primary btn--sm" data-sheet-png="${h.esc(sh.id)}">${h.icon('download')}שליחה כתמונה</button></div>
      </section>`
    : `<section class="card set"><h3>התווים</h3><p class="muted">עוד לא נכתבו תווים לדף הזה.</p>
        <div class="btn-row"><a class="btn btn--primary btn--sm" href="#/x/write?id=${encodeURIComponent(sh.id)}">${h.icon('edit')}לכתוב תווים</a></div></section>`);

  window.DrumNotation = { renderSvg, normalize, hasNotes };
})();
