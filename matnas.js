/* טופס "דו"ח עבודה חודשי" של המתנ"ס, ממולא מהשיעורים שהתקיימו.
   הטופס הוא ציור אחד (SVG), ולכן המסך, ההדפסה והתמונה זהים.
   תעודת זהות וחתימה: טל ממלא פעם אחת במסך, והן נשמרות רק בזיכרון של המכשיר. לא בענן ולא בקוד. */
(function () {
  const LA = window.LazyApp;
  if (!LA) return;
  const MATNAS = 'מתנ"ס', HELD = 'התקיים', PLANNED = 'מתוכנן', CANCELED = 'בוטל', TEACHER = 'טל אופנר';
  const LOGO = 'data:image/png;base64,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';
  const W = 794, H = 1123;
  const pad = n => String(n).padStart(2, '0');
  const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  const monthOf = k => { const m = /^(\d{4})-(\d\d)$/.exec(k || ''); return m ? new Date(+m[1], +m[2] - 1, 1) : new Date(new Date().getFullYear(), new Date().getMonth(), 1); };

  // ---------- פרטים אישיים: רק במכשיר הזה ----------
  const ID_KEY = 'lazy-app:tal-drums:matnas-id', SIGN_KEY = 'lazy-app:tal-drums:matnas-sign';
  const load = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
  const store = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); return true; } catch { return false; } };
  const idOk = v => /^\d{9}$/.test(v) && [...v].reduce((a, c, i) => { const n = +c * (i % 2 + 1); return a + (n > 9 ? n - 9 : n); }, 0) % 10 === 0;
  // חתימה: רשימת קווים, כל קו [[x,y],...]
  const loadSign = () => { try { const v = JSON.parse(load(SIGN_KEY) || '[]'); return Array.isArray(v) ? v.map(st => st.map(q => [+q[0] || 0, +q[1] || 0])) : []; } catch { return []; } };
  const strokePath = strokes => strokes.map(st => 'M' + st.map(q => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L') + (st.length === 1 ? 'l.1 0' : '')).join('');
  function signSvg(strokes, x, y, w, hh) {
    const all = strokes.flat(); if (!all.length) return '';
    const xs = all.map(q => q[0]), ys = all.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(...xs) - x0, bh = Math.max(...ys) - y0;
    const k = Math.min(w / (bw || 1), hh / (bh || 1), 1);
    return `<path transform="translate(${(x + (w - bw * k) / 2).toFixed(1)} ${(y + hh - bh * k).toFixed(1)}) scale(${k.toFixed(4)}) translate(${-x0} ${-y0})" d="${strokePath(strokes)}" fill="none" stroke="#000" stroke-width="${(1.7 / k).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  function collect(h, month) {
    const st = Object.fromEntries((h.rows.students || []).map(s => [s.id, s]));
    const mine = (h.rows.lessons || []).filter(l => (l.kind || (st[l.student] || {}).kind) === MATNAS && l.when && keyOf(new Date(l.when)) === keyOf(month));
    const days = {}, total = { 30: 0, 45: 0 }, other = [];
    for (const l of mine.filter(l => l.status === HELD)) {
      const mins = parseInt(l.duration, 10) || parseInt((st[l.student] || {}).duration, 10) || 0;
      const d = new Date(l.when).getDate();
      if (mins !== 30 && mins !== 45) { other.push(`${d}.${month.getMonth() + 1} ${(st[l.student] || {}).name || ''} (${mins ? mins + ' דק׳' : 'בלי משך'})`); continue; }
      (days[d] = days[d] || { 30: 0, 45: 0 })[mins]++; total[mins]++;
    }
    return { days, total, other, open: mine.filter(l => l.status === PLANNED && new Date(l.when) < new Date()).length, canceled: mine.filter(l => l.status === CANCELED).length };
  }

  function form(month, d, me, esc) {
    const o = [];
    const line = (x1, y1, x2, y2, w = 1.2) => o.push(`<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#000" stroke-width="${w}"/>`);
    const text = (x, y, s, size = 17, more = '') => o.push(`<text x="${x}" y="${y}" font-size="${size}" ${more}>${esc(String(s))}</text>`);
    const mid = 'text-anchor="middle"', bold = 'font-weight="700"', ink = 'text-anchor="middle" font-weight="700" fill="#000" font-family="Arial, sans-serif"';
    o.push(`<image href="${LOGO}" x="341" y="28" width="112" height="79"/>`);
    text(714, 122, 'בס"ד', 16, bold);
    text(W / 2, 134, 'מרכז תקוותנו קרית ארבע חברון', 17, mid);
    text(W / 2, 162, 'דו"ח עבודה חודשי למורים למוסיקה', 21, `${mid} ${bold} text-decoration="underline"`);
    text(506, 194, 'חודש ושנה:', 17, bold); line(290, 197, 410, 197);
    text(350, 192, `${pad(month.getMonth() + 1)}/${month.getFullYear()}`, 17, `${ink} direction="ltr"`);
    text(714, 226, 'שם המורה:', 17, bold); line(450, 229, 620, 229); text(535, 224, me.name, 17, ink);
    text(280, 226, 'ת.ז:', 17, bold); line(80, 229, 238, 229); if (me.id) text(159, 224, me.id, 17, `${ink} direction="ltr"`);
    // הטבלה
    const L = 280, R = 514, A = 354, B = 428, T = 244, RH = 19.2, top = T + 42;
    const bot = top + 31 * RH, end = bot + 23;
    o.push(`<rect x="${L}" y="${T}" width="${R - L}" height="${end - T}" fill="none" stroke="#000" stroke-width="2.6"/>`);
    line(L, T + 21, B, T + 21, 2.2); line(L, top, R, top, 2.6); line(B, T, B, end); line(A, T + 21, A, end); line(L, bot, R, bot, 2.4);
    text((B + R) / 2, T + 27, 'היום בחודש', 15, `${mid} ${bold}`); text((L + B) / 2, T + 16, 'סוג השיעור', 15, `${mid} ${bold}`);
    text((A + B) / 2, T + 37, "30 דק'", 14, `${mid} ${bold}`); text((L + A) / 2, T + 37, "45 דק'", 14, `${mid} ${bold}`);
    for (let i = 1; i <= 31; i++) {
      const y = top + i * RH, v = d.days[i];
      if (i < 31) line(L, y.toFixed(1), R, y.toFixed(1), 1);
      text((B + R) / 2, (y - 4.4).toFixed(1), i, 14.5, `${mid} ${bold}`);
      if (v && v[30]) text((A + B) / 2, (y - 3.8).toFixed(1), v[30], 15.5, ink);
      if (v && v[45]) text((L + A) / 2, (y - 3.8).toFixed(1), v[45], 15.5, ink);
    }
    text((B + R) / 2, end - 7.5, 'סה"כ לסוג:', 13.5, `${mid} ${bold}`);
    text((A + B) / 2, end - 6, d.total[30], 16, ink); text((L + A) / 2, end - 6, d.total[45], 16, ink);
    // החלק התחתון
    text(714, end + 30, 'הערות:', 16, bold); line(80, end + 33, 652, end + 33); line(80, end + 58, 714, end + 58); line(80, end + 83, 714, end + 83);
    text(714, end + 112, 'הריני מצהיר/ה שכל הפרטים שמסרתי לעיל - שלמים, נכונים ומדויקים.', 16, bold);
    text(714, end + 148, 'תאריך:', 16, bold); line(540, end + 151, 652, end + 151); if (me.date) text(596, end + 146, me.date, 15.5, `${ink} direction="ltr"`);
    text(530, end + 148, 'חתימת העובד:', 16, bold); line(312, end + 151, 418, end + 151); o.push(signSvg(me.sign, 317, end + 116, 96, 33));
    text(302, end + 148, 'אישור הנהלה:', 16, bold); line(80, end + 151, 192, end + 151);
    text(W / 2, end + 188, 'קרן ילדנו מרכז תקוותנו – קריית ארבע-חברון', 16, `${mid} ${bold}`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" direction="rtl" font-family="David, 'Times New Roman', serif" role="img" aria-label="דוח עבודה חודשי"><rect width="${W}" height="${H}" fill="#fff"/>${o.join('')}</svg>`;
  }

  const isoDay = d => `${keyOf(d)}-${pad(d.getDate())}`;
  const signDate = () => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(dateValue); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
  let dateValue = isoDay(new Date()), draft = null; // draft: חתימה שמציירים עכשיו ועוד לא נשמרה
  let current = { svg: '', name: '', toast: () => {} };

  LA.view('matnas-form', (params, h) => {
    const month = monthOf(params.get('m')), key = keyOf(month), d = collect(h, month);
    const title = month.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
    const id = load(ID_KEY), sign = loadSign();
    current = { h, svg: form(month, d, { name: TEACHER, id, sign, date: signDate() }, h.esc), name: `דיווח שיעורים מתנס - ${title}`, toast: h.toast };
    const go = n => { const x = new Date(month); x.setMonth(x.getMonth() + n); return `<a class="btn btn--ghost btn--sm" href="#/x/matnas-form?m=${keyOf(x)}">${n < 0 ? h.icon('back') : ''}${h.esc(x.toLocaleDateString('he-IL', { month: 'long' }))}</a>`; };
    const warn = [];
    if (d.open) warn.push(`${d.open === 1 ? 'שיעור אחד שכבר עבר עוד לא סומן' : `${d.open} שיעורים שכבר עברו עוד לא סומנו`} "התקיים" או "בוטל", ולכן לא נספרו.`);
    if (d.other.length) warn.push(`לא נכנסו לטופס, כי המשך שלהם אינו 30 או 45 דקות: ${d.other.join(', ')}.`);
    const n = d.total[30] + d.total[45];
    return `${h.top('טופס למתנ"ס', title, `#/x/report?m=${key}`)}
      <div class="rep-nav">${go(-1)}<b>${h.esc(title)}</b>${go(1)}</div>
      ${warn.length ? `<section class="card set"><h3>לבדוק לפני ששולחים</h3>${warn.map(w => `<p class="muted">${h.esc(w)}</p>`).join('')}</section>` : ''}
      <section class="card set"><p class="muted">${n} שיעורים שהתקיימו.${d.canceled ? ` ${d.canceled === 1 ? 'שיעור אחד שבוטל לא נספר' : `${d.canceled} שיעורים שבוטלו לא נספרו`}.` : ''}</p>
        <div class="btn-row"><button class="btn btn--primary btn--sm" type="button" data-mform="print">${h.icon('file')}הדפסה או PDF</button><button class="btn btn--ghost btn--sm" type="button" data-mform="image">${h.icon('download')}שליחה כתמונה</button></div></section>
      <details class="card set mdet" ${id && sign.length ? '' : 'open'}><summary>הפרטים שלי בטופס${id && sign.length ? '' : ' (צריך למלא פעם אחת)'}</summary>
        <div class="f"><label for="mf-id">תעודת זהות</label><input id="mf-id" type="text" inputmode="numeric" autocomplete="off" maxlength="9" dir="ltr" value="${h.esc(id)}"></div>
        <div class="f"><label for="mf-date">תאריך החתימה</label><input id="mf-date" type="date" value="${h.esc(dateValue)}"></div>
        <p class="mlab">חתימה: מציירים כאן עם האצבע או העכבר</p><canvas id="mf-sign" class="msign" width="640" height="220" aria-label="מקום לחתימה"></canvas>
        <div class="btn-row"><button class="btn btn--primary btn--sm" type="button" data-mform="save">שמירה</button><button class="btn btn--ghost btn--sm" type="button" data-mform="clear">ניקוי החתימה</button></div>
        <p class="muted">תעודת הזהות והחתימה נשמרות רק במכשיר הזה, ולא בענן. במכשיר אחר ממלאים שוב.</p></details>
      <div class="mform">${current.svg}</div><div style="height:20px"></div>`;
  });

  // ---------- ציור החתימה ----------
  const strokes = () => draft || loadSign();
  function paint(c) {
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    g.lineWidth = 5; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#000';
    g.stroke(new Path2D(strokePath(strokes())));
  }
  const at = (c, e) => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) * c.width / b.width, (e.clientY - b.top) * c.height / b.height].map(n => Math.round(n * 10) / 10); };
  let drawing = false;
  document.addEventListener('pointerdown', e => {
    const c = e.target; if (c.id !== 'mf-sign') return;
    e.preventDefault(); drawing = true; try { c.setPointerCapture(e.pointerId); } catch { /* ריק */ }
    draft = strokes().slice(); draft.push([at(c, e)]); paint(c);
  });
  document.addEventListener('pointermove', e => { const c = e.target; if (!drawing || c.id !== 'mf-sign') return; draft[draft.length - 1].push(at(c, e)); paint(c); });
  for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => { drawing = false; });
  // המסך נבנה מחדש אחרי כל שינוי, ולכן מציירים את החתימה השמורה כשהיא מופיעה
  new MutationObserver(() => { const c = document.getElementById('mf-sign'); if (c && !c.dataset.ready) { c.dataset.ready = '1'; draft = null; paint(c); } }).observe(document.body, { childList: true, subtree: true });

  function saveMe() {
    const id = document.getElementById('mf-id').value.replace(/\D/g, '');
    if (id && !idOk(id)) { current.toast('מספר תעודת הזהות לא תקין. כדאי לבדוק את הספרות (9 ספרות).'); return; }
    dateValue = document.getElementById('mf-date').value;
    const ok = store(ID_KEY, id) && store(SIGN_KEY, strokes().length ? JSON.stringify(strokes()) : '');
    current.h.render();
    current.toast(ok ? 'נשמר, והטופס עודכן.' : 'המכשיר לא מאפשר לשמור. הפרטים לא נשמרו.');
  }

  function print() {
    const box = document.createElement('div'), css = document.createElement('style');
    box.id = 'mform-print'; box.innerHTML = current.svg;
    css.textContent = '@page{size:A4;margin:0}@media screen{#mform-print{display:none}}@media print{html,body{margin:0!important;padding:0!important;background:#fff!important}body>*:not(#mform-print){display:none!important}#mform-print{display:block!important}#mform-print svg{display:block;width:210mm;height:296mm}}';
    document.head.append(css); document.body.append(box);
    const old = document.title; document.title = current.name; // שם הקובץ כששומרים כ-PDF
    // מנקים רק כשחוזרים לגעת במסך: בטלפון ההדפסה נמשכת גם אחרי ש-print חוזר
    const done = () => { box.remove(); css.remove(); document.title = old; };
    window.print();
    setTimeout(() => { window.addEventListener('pointerdown', done, { once: true }); window.addEventListener('hashchange', done, { once: true }); }, 500);
  }

  async function image() {
    const { svg, name, toast } = current;
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', `<svg width="${W}" height="${H}" `));
    await img.decode();
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    const file = new File([blob], `${name}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('התמונה ירדה למכשיר.');
  }

  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-mform]');
    if (!b) return;
    if (b.dataset.mform === 'save') saveMe();
    else if (b.dataset.mform === 'clear') { draft = []; paint(document.getElementById('mf-sign')); }
    else if (b.dataset.mform === 'print') print();
    else image().catch(() => current.toast('לא הצלחנו להכין תמונה. נסו "הדפסה או PDF".'));
  });

  const css = document.createElement('style');
  css.textContent = '.mform{border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;background:#fff}.mform svg{display:block;width:100%;height:auto}.mdet summary{font-weight:700;cursor:pointer}.mdet .f{margin-top:12px}.mdet .mlab{margin:14px 0 6px;font-weight:700}.msign{display:block;width:100%;max-width:420px;height:auto;background:#fff;border:2px dashed var(--line);border-radius:14px;touch-action:none;cursor:crosshair}';
  document.head.append(css);
})();
