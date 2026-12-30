// תוספות למערכת שיעורי התופים של טל:
// 1. יצירה אוטומטית של שיעורים מהמערכת הקבועה של כל תלמיד
// 2. דשבורד: השיעורים של היום, מה עשינו בפעם הקודמת, דיווח בלחיצה, מי חייב
// 3. דוח חודשי: מתנ"ס (מי, מתי, כמה שעות), כרמי צור, ותלמידים פרטיים
// 4. אישור תשלום לשליחה בוואטסאפ
(function () {
  'use strict';
  const LA = window.LazyApp;
  if (!LA) return;
  const h = LA.helpers;

  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const HORIZON = 14; // כמה ימים קדימה נוצרים שיעורים
  const MATNAS = 'מתנ"ס', PRIVATE = 'פרטי', SETTLEMENT = 'כרמי צור';
  const HELD = 'התקיים', PLANNED = 'מתוכנן', CANCELED = 'בוטל';

  const pad = n => String(n).padStart(2, '0');
  const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const monthKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const minutes = v => parseInt(String(v || ''), 10) || 0;
  const hours = m => (Math.round(m / 6) / 10).toLocaleString('he-IL');
  const timeOf = iso => new Date(iso).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
  const dateOf = iso => new Date(iso).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
  const intl = s => { let d = String(s || '').replace(/\D/g, ''); if (d.startsWith('972')) return d; if (d.startsWith('0')) d = d.slice(1); return '972' + d; };

  const rows = id => h.rows[id] || [];
  const student = id => rows('students').find(s => s.id === id);
  const kindOf = l => l.kind || (student(l.student) || {}).kind || '';
  // ---------- מחירון ----------
  // h.settings.pricing.versions: [{ from: 'YYYY-MM-DD', prices: { סוג: { דקות: מחיר } }, travel }]
  // כל שיעור מקבל את המחיר מהגרסה שהייתה בתוקף ביום שלו. בלי גרסה שמורה: המחירון ההתחלתי מ-blueprint.js
  const KINDS = [PRIVATE, SETTLEMENT, MATNAS];
  const DURS = { [PRIVATE]: [30, 40], [SETTLEMENT]: [30, 40], [MATNAS]: [30, 45] };
  const BASE_PRICING = window.BLUEPRINT.pricing || { prices: {}, travel: 0 };
  function versions() {
    const v = h.settings.pricing && h.settings.pricing.versions;
    return (v && v.length ? v : [{ from: '2000-01-01', ...BASE_PRICING }]).slice().sort((a, b) => (a.from < b.from ? -1 : 1));
  }
  const currentPricing = () => { const v = versions(); return v[v.length - 1]; };
  function versionFor(date) {
    const k = dayKey(new Date(date));
    const vs = versions();
    let v = vs[0];
    for (const x of vs) if (x.from <= k) v = x;
    return v;
  }
  function listPrice(kind, mins, v) {
    const t = (v.prices || {})[kind] || {};
    if (+t[mins]) return +t[mins];
    const any = Object.entries(t).find(([, p]) => +p); // אין מחיר למשך הזה: לפי דקה מהמחיר הקיים
    return any ? Math.round(+any[1] / +any[0] * mins) : 0;
  }
  // מחיר שיעור: מחיר ידני בשיעור > מחיר מיוחד לתלמיד > המחירון. ועוד דמי הגעה אם מסומן לתלמיד
  function priceParts(s, kind, mins, date) {
    const v = versionFor(date || new Date());
    const special = s && s.price !== '' && s.price != null && +s.price > 0;
    const base = special ? +s.price : listPrice(kind, mins, v);
    // דמי הגעה: סכום שמוגדר בכרטיס של כל תלמיד (ריק = בלי)
    const travel = s && s.travel !== true ? (+s.travel || 0) : (+v.travel || 0);
    return { base, travel, total: base + travel, special };
  }
  const priceOf = l => {
    if (l.price !== undefined && l.price !== '' && l.price != null) return +l.price || 0;
    const s = student(l.student) || {};
    return priceParts(s, kindOf(l), lessonMinutes(l), l.when).total;
  };
  // כרמי צור גובה מההורים מחיר אחר ממה שהוא משלם לטל. נשמר במחירון תחת PARENTS. לא הוגדר: 10 ₪ יותר
  const PARENTS = 'כרמי צור: גבייה מההורים';
  function parentsPrice(v, mins) {
    const own = ((v.prices || {})[PARENTS] || {})[mins];
    if (own !== undefined) return own;
    const base = +((v.prices || {})[SETTLEMENT] || {})[mins];
    return base ? base + 10 : '';
  }
  // ההפרש לשיעור בין הגבייה מההורים לתשלום לטל
  function parentsGap(l) {
    const v = versionFor(l.when);
    const own = lessonMinutes(l);
    const mins = +parentsPrice(v, own) ? own : DURS[SETTLEMENT].find(m => +parentsPrice(v, m)); // משך בלי מחיר: ההפרש של משך אחר
    return mins ? +parentsPrice(v, mins) - listPrice(SETTLEMENT, mins, v) : 0;
  }
  const perHour = (price, mins) => (mins ? Math.round(price / mins * 60) : 0);
  const lessonMinutes = l => minutes(l.duration) || minutes((student(l.student) || {}).duration);

  // ---------- 1. יצירת שיעורים מהמערכת הקבועה ----------
  let busy = false;
  async function generate() {
    if (busy) return false;
    busy = true;
    let changed = false;
    try {
      const today = startOfDay(new Date());
      const until = new Date(today); until.setDate(until.getDate() + HORIZON);
      for (const s of rows('students').slice()) {
        const wd = DAYS.indexOf(s.day);
        const tm = String(s.time || '').match(/^(\d{1,2}):(\d{2})$/);
        if (s.stopped || wd < 0 || !tm) continue;
        const sig = `${s.day}|${s.time}|${s.duration || ''}|${s.kind || ''}`;
        let from = today;
        if (s.gen_sig && s.gen_sig !== sig) {
          // היום או השעה השתנו: מוחקים את השיעורים העתידיים שנוצרו לבד ועוד לא דווחו
          for (const l of rows('lessons').filter(l => l.student === s.id && l.auto && l.status === PLANNED && new Date(l.when) >= new Date())) {
            await h.remove('lessons', l.id);
          }
        } else if (s.generated_until) {
          const next = startOfDay(s.generated_until); next.setDate(next.getDate() + 1);
          if (next > from) from = next;
        }
        if (from > until && s.gen_sig === sig) continue;
        const taken = new Set(rows('lessons').filter(l => l.student === s.id).flatMap(l => [dayKey(new Date(l.when))].concat(l.moved_from ? [dayKey(new Date(l.moved_from))] : [])));
        for (let d = new Date(from); d <= until; d.setDate(d.getDate() + 1)) {
          if (d.getDay() !== wd || taken.has(dayKey(d))) continue;
          const when = new Date(d); when.setHours(+tm[1], +tm[2], 0, 0);
          const lesson = { student: s.id, when: when.toISOString(), duration: s.duration || '', status: PLANNED, did: '', homework: '', sheet: '', kind: s.kind, auto: true };
          if (s._sample) lesson._sample = true;
          await h.save('lessons', lesson);
          changed = true;
        }
        await h.save('students', { ...s, generated_until: dayKey(until), gen_sig: sig });
      }
    } catch (err) {
      h.toast(err.message || 'לא הצלחתי ליצור את השיעורים');
    } finally {
      busy = false;
    }
    return changed;
  }

  // ---------- כסף ----------
  function balances() {
    const lessons = rows('lessons').filter(l => l.status === HELD);
    const pays = rows('payments');
    const privates = rows('students').filter(s => s.kind === PRIVATE).map(s => {
      const owed = lessons.filter(l => l.student === s.id).reduce((a, l) => a + priceOf(l), 0);
      const paid = pays.filter(p => p.student === s.id).reduce((a, p) => a + (+p.amount || 0), 0);
      return { s, owed, paid, balance: owed - paid };
    });
    const stOwed = lessons.filter(l => kindOf(l) === SETTLEMENT).reduce((a, l) => a + priceOf(l), 0);
    const stPaid = pays.filter(p => p.payer === SETTLEMENT).reduce((a, p) => a + (+p.amount || 0), 0);
    return { privates, settlement: stOwed - stPaid };
  }

  // ---------- עיצוב משותף למסכים המיוחדים ----------
  const css = document.createElement('style');
  css.textContent = `
    .lesson { padding: 16px; margin-bottom: 12px; }
    .lesson__head { display: flex; align-items: center; gap: 12px; }
    .lesson__time { flex: none; display: grid; place-items: center; min-width: 62px; height: 52px; padding: 0 8px; border-radius: 16px; font-family: var(--font-head); font-weight: var(--num-weight); font-size: 19px; color: var(--on-accent); background: var(--accent); }
    .lesson__name { flex: 1; min-width: 0; }
    .lesson__name b { display: block; font-size: 17px; }
    .lesson__name small { color: var(--muted); font-size: 13px; }
    .lesson__prev { margin-top: 12px; padding: 12px 14px; border-radius: 16px; background: var(--surface-2); font-size: 14.5px; line-height: 1.5; }
    .lesson__prev dt { font-size: 12.5px; font-weight: 800; color: var(--muted); }
    .lesson__prev dd { margin: 0 0 6px; }
    .lesson__prev dd:last-child { margin-bottom: 0; }
    .lesson__btns { display: flex; gap: 8px; margin-top: 12px; }
    .lesson__btns > * { flex: 1; min-height: 48px; }
    .lesson.is-held { opacity: .82; }
    .lesson__btns .btn { padding: 0 10px; }
    .lesson__links { display: flex; gap: 8px; }
    .lesson__links > * { flex: 1; }
    .lesson__plan { display: block; }
    .lesson__note { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; margin-top: 8px; font-size: 14px; font-weight: 700; color: var(--muted); }
    .lesson__note .i { width: 16px; height: 16px; }
    .move-quick { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .move-row { display: flex; gap: 10px; }
    .move-row > .f { flex: 1; }
    .price-row { display: flex !important; flex-direction: row !important; align-items: center; gap: 10px; margin-top: 10px; }
    .price-row__dur { flex: none; width: 64px; font-weight: 800; }
    .price-row .money-in { flex: 1; max-width: 150px; }
    .price-row__hour { flex: 1; font-size: 13.5px; font-weight: 700; color: var(--muted); }
    .wa-sum { white-space: pre-line; padding: 14px; border-radius: 16px; background: var(--surface-2); font-size: 14.5px; line-height: 1.6; margin-top: 12px; }
    .rep-nav { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin: 6px 0 14px; }
    .rep-nav b { font-family: var(--font-head); font-size: 20px; }
    .rep-table { width: 100%; border-collapse: collapse; font-size: 14.5px; margin-top: 10px; }
    .rep-table th, .rep-table td { padding: 9px 6px; text-align: start; border-bottom: 1px solid var(--line); }
    .rep-table th { font-size: 12.5px; color: var(--muted); font-weight: 800; }
    .rep-table tfoot td { font-weight: 800; border-bottom: 0; }
    .rep-sum { display: flex; gap: 10px; margin-top: 12px; }
    .rep-sum > div { flex: 1; padding: 12px; border-radius: 16px; background: var(--surface-2); }
    .rep-sum b { display: block; font-family: var(--font-head); font-weight: var(--num-weight); font-size: 24px; }
    .rep-sum span { font-size: 12.5px; color: var(--muted); font-weight: 700; }
    .card.set h3 + p { margin-top: 4px; }
    .receipt { padding: 22px; }
    .receipt h2 { font-size: 24px; }
    .receipt dl { margin: 16px 0 0; display: grid; gap: 10px; }
    .receipt dl div { display: flex; justify-content: space-between; gap: 12px; padding-bottom: 10px; border-bottom: 1px dashed var(--line); }
    .receipt dt { color: var(--muted); font-weight: 700; }
    .receipt dd { margin: 0; font-weight: 800; }
    .receipt .big { font-family: var(--font-head); font-size: 34px; font-weight: var(--num-weight); margin-top: 14px; }
    @media print { .nav, .top a, .no-print, .toast { display: none !important; } body { background: #fff; } }
  `;
  document.head.append(css);

  const chip = (v, color) => `<span class="status" style="--c:var(--c-${color})">${h.esc(v)}</span>`;
  const KIND_COLOR = { [MATNAS]: 'blue', [PRIVATE]: 'purple', [SETTLEMENT]: 'teal' };
  const STATUS_COLOR = { [PLANNED]: 'yellow', [HELD]: 'green', [CANCELED]: 'gray' };

  function lessonCard(l) {
    const s = student(l.student) || {};
    const prev = rows('lessons')
      .filter(x => x.student === l.student && x.id !== l.id && x.status === HELD && new Date(x.when) < new Date(l.when))
      .sort((a, b) => new Date(b.when) - new Date(a.when))[0];
    const sheet = prev && prev.sheet ? rows('sheets').find(n => n.id === prev.sheet) : null;
    const held = l.status === HELD;
    return `<article class="card lesson ${held ? 'is-held' : ''}">
      <a class="lesson__head" href="#/t/lessons/${h.esc(l.id)}">
        <span class="lesson__time ltr">${h.esc(timeOf(l.when))}</span>
        <span class="lesson__name"><b>${h.esc(s.name || 'תלמיד')}</b><small>${h.esc(l.duration || s.duration || '')}${s.level ? ' · ' + h.esc(s.level) : ''}${l.moved_from ? ` · הוזז מ${h.esc(h.relDay(l.moved_from))}` : ''}</small></span>
        ${chip(kindOf(l), KIND_COLOR[kindOf(l)] || 'gray')}
      </a>
      ${prev ? `<dl class="lesson__prev">
        <dt>בפעם הקודמת (${h.esc(h.relDay(prev.when))})</dt><dd>${h.esc(prev.did || 'לא נרשם')}</dd>
        ${prev.homework ? `<dt>תרגיל לבית</dt><dd>${h.esc(prev.homework)}</dd>` : ''}
        ${sheet ? `<dt>תווים</dt><dd><a href="#/t/sheets/${h.esc(sheet.id)}">${h.esc(sheet.name)}</a></dd>` : ''}
      </dl>` : `<p class="lesson__prev">שיעור ראשון שנרשם במערכת.</p>`}
      <div class="lesson__btns">
        ${l.status === PLANNED
          ? `<button class="btn btn--primary btn--sm" data-set-status="${HELD}" data-t="lessons" data-id="${h.esc(l.id)}">${h.icon('check')}התקיים</button>
             <a class="btn btn--ghost btn--sm" href="#/x/move?id=${encodeURIComponent(l.id)}">${h.icon('clock')}הזזה</a>
             <button class="btn btn--ghost btn--sm" data-set-status="${CANCELED}" data-t="lessons" data-id="${h.esc(l.id)}">בוטל</button>`
          : `${chip(l.status, STATUS_COLOR[l.status] || 'gray')}`}
      </div>
      ${(() => { const C = window.Curriculum; const plan = C ? (l.plan || []).map(id => (h.rows.curriculum || []).find(c => c.id === id)).filter(Boolean) : []; return plan.length ? `<a class="lesson__plan" href="#/x/lessonplan?id=${encodeURIComponent(l.id)}"><b>מערך השיעור</b>${plan.map(p => h.esc(p.name)).join(' · ')}</a>` : ''; })()}
      <div class="lesson__links">
        <a class="lesson__note" href="#/x/lessonplan?id=${encodeURIComponent(l.id)}">${h.icon('list')}${(l.plan || []).length ? 'מערך שיעור' : 'בניית מערך'}</a>
        <a class="lesson__note" href="#/t/lessons/${h.esc(l.id)}/edit">${h.icon('edit')}${l.did ? 'עריכת סיכום' : 'מה עשינו'}</a>
      </div>
    </article>`;
  }


  // ---------- לו"ז יומי ----------
  // #/x/day?d=YYYY-MM-DD : כל השיעורים של היום לפי שעות, עם הפסקות בין שיעור לשיעור, ומעבר בין ימים בשבוע
  const DAY_LETTERS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
  const parseDay = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : startOfDay(new Date()); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const hm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const gapText = m => m >= 60 ? `${Math.floor(m / 60)} ש׳${m % 60 ? ` ו-${m % 60} דק׳` : ''}` : `${m} דק׳`;
  LA.view('day', params => {
    const day = parseDay(params.get('d'));
    const key = dayKey(day), todayK = dayKey(new Date());
    const all = rows('lessons');
    const ofDay = k => all.filter(l => dayKey(new Date(l.when)) === k);
    const list = ofDay(key).sort((a, b) => new Date(a.when) - new Date(b.when));
    const active = list.filter(l => l.status !== CANCELED);
    const weekStart = addDays(day, -day.getDay());
    const week = [...Array(7)].map((_, i) => addDays(weekStart, i));
    const teachMin = active.reduce((a, l) => a + (lessonMinutes(l) || 30), 0);
    const endOf = l => new Date(new Date(l.when).getTime() + (lessonMinutes(l) || 30) * 60000);
    let html = '', lastEnd = null;
    for (const l of list) {
      const s = student(l.student) || {};
      const start = new Date(l.when), end = endOf(l);
      const canceled = l.status === CANCELED;
      if (!canceled && lastEnd) {
        const gap = Math.round((start - lastEnd) / 60000);
        if (gap > 0) html += `<div class="day__gap">${gap >= 30 ? '☕ ' : ''}הפסקה ${gapText(gap)} <bdi dir="ltr">${hm(lastEnd)}–${hm(start)}</bdi></div>`;
        else if (gap < 0) html += `<div class="day__gap day__gap--warn">⚠️ חפיפה של ${gapText(-gap)}</div>`;
      }
      const kind = kindOf(l);
      html += `<article class="day__slot ${canceled ? 'is-off' : ''} ${l.status === HELD ? 'is-held' : ''}" style="--c:var(--c-${KIND_COLOR[kind] || 'gray'})">
        <a class="day__time ltr" href="#/t/lessons/${h.esc(l.id)}"><b>${hm(start)}</b><small>${hm(end)}</small></a>
        <a class="day__main" href="#/t/lessons/${h.esc(l.id)}"><b>${h.esc(s.name || 'תלמיד')}</b><small>${h.esc(kind)} · ${lessonMinutes(l) || '?'} דק׳${l.moved_from ? ' · הוזז' : ''}</small></a>
        <span class="day__end">${l.status === PLANNED
          ? `<button class="btn btn--primary btn--sm" data-set-status="${HELD}" data-t="lessons" data-id="${h.esc(l.id)}" >${h.icon('check')}התקיים</button>`
          : chip(l.status, STATUS_COLOR[l.status] || 'gray')}</span>
      </article>`;
      if (!canceled) lastEnd = !lastEnd || end > lastEnd ? end : lastEnd;
    }
    const title = day.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
    return `${h.top('לו"ז', key === todayK ? 'היום' : '')}
      <div class="day__week">
        <a class="icon-btn" href="#/x/day?d=${dayKey(addDays(weekStart, -7))}" aria-label="שבוע קודם">›</a>
        ${week.map(d => { const k = dayKey(d), n = ofDay(k).filter(l => l.status !== CANCELED).length; return `<a class="day__d ${k === key ? 'on' : ''} ${k === todayK ? 'is-today' : ''}" href="#/x/day?d=${k}"><small>${DAY_LETTERS[d.getDay()]}</small><b>${d.getDate()}</b><em>${n ? n : ''}</em></a>`; }).join('')}
        <a class="icon-btn" href="#/x/day?d=${dayKey(addDays(weekStart, 7))}" aria-label="שבוע הבא">‹</a>
      </div>
      <div class="day__head">
        <h2>${h.esc(title)}</h2>
        ${key !== todayK ? `<a class="chip-btn" href="#/x/day">היום</a>` : ''}
      </div>
      ${active.length ? `<p class="muted day__sum">${active.length === 1 ? 'שיעור אחד' : `${active.length} שיעורים`} · <bdi dir="ltr">${hm(new Date(active[0].when))}–${hm(lastEnd)}</bdi> · הוראה: ${gapText(teachMin)}</p>` : ''}
      <div class="day__list">${html || `<div class="empty"><b>אין שיעורים ביום הזה</b>אפשר לבחור יום אחר למעלה, או להוסיף שיעור.</div>`}</div>
      <p class="muted" style="text-align:center;margin-top:14px"><a href="#/t/lessons">כל השיעורים כרשימה</a></p>
      <a class="fab" href="#/t/lessons/new">${h.icon('plus')}שיעור חדש</a>`;
  });

  // ---------- 2. דשבורד ----------
  LA.view('home', () => {
    const now = new Date();
    const hour = now.getHours();
    const hello = hour < 12 ? 'בוקר טוב' : hour < 17 ? 'צהריים טובים' : 'ערב טוב';
    const name = h.settings.owner || window.BLUEPRINT.owner || '';
    const lessons = rows('lessons');
    const todayKey = dayKey(now);
    const today = lessons.filter(l => dayKey(new Date(l.when)) === todayKey && l.status !== CANCELED).sort((a, b) => new Date(a.when) - new Date(b.when));
    const thisMonth = lessons.filter(l => monthKey(new Date(l.when)) === monthKey(now) && l.status === HELD);
    const matnasMin = thisMonth.filter(l => kindOf(l) === MATNAS).reduce((a, l) => a + lessonMinutes(l), 0);
    const late = lessons.filter(l => l.status === PLANNED && new Date(l.when) < startOfDay(now)).sort((a, b) => new Date(b.when) - new Date(a.when));
    const b = balances();
    const debtors = b.privates.filter(x => x.balance > 0).sort((x, y) => y.balance - x.balance);
    const totalDebt = debtors.reduce((a, x) => a + x.balance, 0) + Math.max(0, b.settlement);
    const next = lessons.filter(l => l.status === PLANNED && new Date(l.when) > now && dayKey(new Date(l.when)) !== todayKey).sort((a, c) => new Date(a.when) - new Date(c.when)).slice(0, 5);

    return `${h.top(h.settings.name || window.BLUEPRINT.name)}
      <div class="greet"><h1>${h.esc(hello)}${name ? ', ' + h.esc(name) : ''}</h1><p>${h.esc(now.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }))}</p></div>
      <div class="kpis">
        <div class="kpi"><b>${today.length}</b><span>${today.length === 1 ? 'שיעור היום' : 'שיעורים היום'}</span></div>
        <div class="kpi"><b>${thisMonth.length}</b><span>התקיימו החודש</span></div>
        <div class="kpi"><b>${hours(matnasMin)}</b><span>שעות מתנ"ס החודש</span></div>
        <a class="kpi" href="#/x/report"><b class="ltr">${h.esc(h.money(totalDebt) || '₪0')}</b><span>מגיע לך</span></a>
      </div>

      ${late.length ? `<section class="section"><div class="section__head"><h2>מחכים לדיווח (${late.length})</h2><a href="#/t/lessons">הכל</a></div>
        ${late.slice(0, 3).map(lessonCard).join('')}</section>` : ''}

      <div class="quick">
        <a class="chip-btn" href="#/t/lessons/new">${h.icon('plus')}שיעור</a>
        <a class="chip-btn" href="#/t/students/new">${h.icon('plus')}תלמיד</a>
        <a class="chip-btn" href="#/t/payments/new">${h.icon('plus')}תשלום</a>
        <a class="chip-btn" href="#/t/curriculum">${h.icon('list')}תוכנית לימודים</a>
        <a class="chip-btn on" href="#/x/write?id=new">${h.icon('edit')}כתיבת תווים</a>
        <a class="chip-btn" href="#/t/sheets">${h.icon('file')}ספריית תווים</a>
      </div>
      <section class="section"><div class="section__head"><h2>השיעורים של היום</h2><a href="#/x/day">ללו"ז המלא</a></div>
        ${today.length ? today.map(lessonCard).join('') : `<div class="empty"><b>אין שיעורים היום</b>${next[0] ? `השיעור הבא: ${h.esc((student(next[0].student) || {}).name || '')}, ${h.esc(h.relDay(next[0].when))} ב-${h.esc(timeOf(next[0].when))}` : 'אפשר להוסיף תלמיד עם יום ושעה קבועים, והשיעורים ייווצרו לבד.'}</div>`}
      </section>

      <section class="section"><div class="section__head"><h2>מי חייב</h2><a href="#/x/report">לדוח</a></div>
        <div class="list">
          ${b.settlement > 0 ? `<a class="item" href="#/x/report"><span class="item__av">${h.icon('map')}</span><span class="item__main"><b>${SETTLEMENT}</b><small>כל השיעורים שהתקיימו ולא שולמו</small></span><span class="item__end"><span class="money ltr">${h.esc(h.money(b.settlement))}</span></span></a>` : ''}
          ${debtors.map(x => `<a class="item" href="#/t/students/${h.esc(x.s.id)}"><span class="item__av">${h.esc((x.s.name || '?')[0])}</span><span class="item__main"><b>${h.esc(x.s.name)}</b><small>${(n => n === 1 ? 'שיעור אחד לא שולם' : `${n} שיעורים לא שולמו`)(Math.max(1, Math.round(x.balance / (priceParts(x.s, PRIVATE, minutes(x.s.duration) || 40).total || x.balance))))}</small></span><span class="item__end"><span class="money ltr">${h.esc(h.money(x.balance))}</span></span></a>`).join('')}
          ${debtors.length ? `<p class="muted" style="font-size:13.5px;margin-top:4px">לחיצה על תלמיד ואז "סיכום" שולחת לו סיכום תשלום בוואטסאפ.</p>` : ''}
          ${!debtors.length && b.settlement <= 0 ? '<div class="empty"><b>אף אחד לא חייב</b>כל השיעורים שולמו.</div>' : ''}
        </div>
      </section>

      ${next.length ? `<section class="section"><div class="section__head"><h2>בימים הקרובים</h2><a href="#/t/lessons">הכל</a></div>
        <div class="list">${next.map(l => h.itemHtml(h.table('lessons'), l)).join('')}</div></section>` : ''}

      <a class="fab" href="#/t/lessons/new">${h.icon('plus')}שיעור חדש</a>`;
  });

  // ---------- 3. דוח חודשי ----------
  const HEB_MONTH = d => d.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
  function monthFromParams(params) {
    const m = String((params && params.get && params.get('m')) || '').match(/^(\d{4})-(\d{2})$/);
    return m ? new Date(+m[1], +m[2] - 1, 1) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  }
  function monthData(month) {
    const key = monthKey(month);
    const held = rows('lessons').filter(l => l.status === HELD && monthKey(new Date(l.when)) === key).sort((a, b) => new Date(a.when) - new Date(b.when));
    const matnas = held.filter(l => kindOf(l) === MATNAS);
    const settlement = held.filter(l => kindOf(l) === SETTLEMENT);
    const privateL = held.filter(l => kindOf(l) === PRIVATE);
    return { key, held, matnas, settlement, privateL };
  }
  function matnasText(month) {
    const d = monthData(month);
    const total = d.matnas.reduce((a, l) => a + lessonMinutes(l), 0);
    const lines = d.matnas.map(l => `${dateOf(l.when)} · ${(student(l.student) || {}).name || ''} · ${lessonMinutes(l)} דק׳`);
    return `דיווח שיעורי תופים · ${HEB_MONTH(month)}\nטל אופנר\n\n${lines.join('\n')}\n\nסה"כ ${d.matnas.length} שיעורים, ${hours(total)} שעות`;
  }
  function byStudent(list) {
    const m = new Map();
    for (const l of list) {
      const e = m.get(l.student) || { s: student(l.student) || { name: '?' }, count: 0, min: 0, sum: 0 };
      e.count++; e.min += lessonMinutes(l); e.sum += priceOf(l);
      m.set(l.student, e);
    }
    return [...m.values()].sort((a, b) => (a.s.name || '').localeCompare(b.s.name || '', 'he'));
  }

  LA.view('report', params => {
    const month = monthFromParams(params);
    const prev = new Date(month); prev.setMonth(prev.getMonth() - 1);
    const next = new Date(month); next.setMonth(next.getMonth() + 1);
    const d = monthData(month);
    const mMin = d.matnas.reduce((a, l) => a + lessonMinutes(l), 0);
    const st = byStudent(d.settlement);
    const stSum = st.reduce((a, e) => a + e.sum, 0);
    const pr = byStudent(d.privateL);
    const b = balances();
    const paidMonth = rows('payments').filter(p => p.date && monthKey(new Date(p.date)) === d.key);
    const stPaidMonth = paidMonth.filter(p => p.payer === SETTLEMENT).reduce((a, p) => a + (+p.amount || 0), 0);
    return `${h.top('דוח חודשי', HEB_MONTH(month))}
      <div class="rep-nav">
        <a class="btn btn--ghost btn--sm" href="#/x/report?m=${monthKey(prev)}">${h.icon('back')}${h.esc(prev.toLocaleDateString('he-IL', { month: 'long' }))}</a>
        <b>${h.esc(HEB_MONTH(month))}</b>
        <a class="btn btn--ghost btn--sm" href="#/x/report?m=${monthKey(next)}">${h.esc(next.toLocaleDateString('he-IL', { month: 'long' }))}</a>
      </div>

      ${(() => {
        const paidL = d.settlement.concat(d.privateL);
        const income = paidL.reduce((a, l) => a + priceOf(l), 0);
        const mat = d.matnas.reduce((a, l) => a + priceOf(l), 0);
        const allMin = d.held.reduce((a, l) => a + lessonMinutes(l), 0);
        const total = income + mat;
        return `<section class="card set"><h3>הכנסות החודש</h3>
          <div class="rep-sum"><div><b class="ltr">${h.esc(h.money(total) || '₪0')}</b><span>${mat ? 'כולל הערכת מתנ"ס' : 'פרטיים וכרמי צור'}</span></div><div><b>${hours(allMin)}</b><span>שעות לימוד</span></div><div><b class="ltr">${h.esc(h.money(perHour(total, allMin)) || '₪0')}</b><span>ממוצע לשעה</span></div></div>
          <p class="muted no-print" style="margin-top:10px;font-size:13.5px"><a href="#/x/pricing" style="text-decoration:underline">לשינוי המחירון</a></p></section>`;
      })()}
      <section class="card set"><h3>מתנ"ס</h3><p class="muted">דיווח שעות: מי, מתי וכמה זמן.</p>
        <div class="rep-sum"><div><b>${d.matnas.length}</b><span>שיעורים</span></div><div><b>${hours(mMin)}</b><span>שעות</span></div>${d.matnas.some(l => priceOf(l)) ? `<div><b class="ltr">${h.esc(h.money(d.matnas.reduce((a, l) => a + priceOf(l), 0)))}</b><span>הערכת משכורת</span></div>` : ''}</div>
        ${d.matnas.length ? `<table class="rep-table"><thead><tr><th>תאריך</th><th>תלמיד</th><th>דקות</th></tr></thead>
          <tbody>${d.matnas.map(l => `<tr><td>${h.esc(dateOf(l.when))}</td><td>${h.esc((student(l.student) || {}).name || '')}</td><td>${lessonMinutes(l)}</td></tr>`).join('')}</tbody>
          <tfoot><tr><td>סה"כ</td><td>${d.matnas.length} שיעורים</td><td>${hours(mMin)} ש׳</td></tr></tfoot></table>
          <div class="btn-row no-print"><a class="btn btn--primary btn--sm" href="#/x/matnas-form?m=${d.key}">${h.icon('file')}טופס למתנ"ס</a><button class="btn btn--ghost btn--sm" data-copy-matnas="${d.key}">${h.icon('file')}העתקת הדיווח</button><button class="btn btn--ghost btn--sm" data-csv-matnas="${d.key}">${h.icon('download')}אקסל</button></div>`
          : '<div class="empty" style="margin-top:12px">עוד לא דווחו שיעורי מתנ"ס בחודש הזה.</div>'}
      </section>

      <section class="card set"><h3>${SETTLEMENT}</h3><p class="muted">מה מגיע מהיישוב על החודש הזה.</p>
        <div class="rep-sum"><div><b class="ltr">${h.esc(h.money(stSum) || '₪0')}</b><span>מגיע על החודש</span></div><div><b class="ltr">${h.esc(h.money(stPaidMonth) || '₪0')}</b><span>התקבל החודש</span></div><div><b class="ltr">${h.esc(h.money(Math.max(0, b.settlement)) || '₪0')}</b><span>יתרה פתוחה</span></div></div>
        ${st.length ? `<table class="rep-table"><thead><tr><th>תלמיד</th><th>שיעורים</th><th>סכום</th></tr></thead>
          <tbody>${st.map(e => `<tr><td>${h.esc(e.s.name)}</td><td>${e.count}</td><td class="ltr">${h.esc(h.money(e.sum))}</td></tr>`).join('')}</tbody></table>
          <div class="btn-row no-print"><a class="btn btn--primary btn--sm" href="#/x/summary?id=settlement&m=${d.key}">${h.icon('chat')}הודעות למזכירה</a><a class="btn btn--ghost btn--sm" href="#/t/payments/new?payer=${encodeURIComponent(SETTLEMENT)}&amount=${stSum}">${h.icon('wallet')}רישום תשלום</a></div>`
          : '<div class="empty" style="margin-top:12px">עוד לא היו שיעורים של כרמי צור בחודש הזה.</div>'}
      </section>

      <section class="card set"><h3>תלמידים פרטיים</h3><p class="muted">כמה שיעורים היו החודש, וכמה כל אחד חייב בסך הכל.</p>
        ${b.privates.length ? `<table class="rep-table"><thead><tr><th>תלמיד</th><th>החודש</th><th>חייב</th><th></th></tr></thead>
          <tbody>${b.privates.map(x => { const e = pr.find(p => p.s.id === x.s.id); return `<tr><td><a href="#/t/students/${h.esc(x.s.id)}">${h.esc(x.s.name)}</a></td><td>${e ? `${e.count} · <span class="ltr">${h.esc(h.money(e.sum))}</span>` : '0'}</td><td class="ltr" style="${x.balance > 0 ? 'color:var(--c-red)' : ''}">${h.esc(h.money(Math.max(0, x.balance)) || '₪0')}</td><td class="no-print"><a class="chip-btn" style="height:34px;padding:0 10px" href="#/x/summary?id=${encodeURIComponent(x.s.id)}&m=${d.key}" aria-label="הודעת חיוב ל${h.esc(x.s.name)}">${h.icon('chat')}חיוב</a></td></tr>`; }).join('')}</tbody></table>` : '<div class="empty">אין עדיין תלמידים פרטיים.</div>'}
      </section>
      <div style="height:20px"></div>`;
  });

  // ---------- 4. אישור תשלום ----------
  LA.actions('payments', p => [`<a class="action" href="#/x/receipt?id=${encodeURIComponent(p.id)}">${h.icon('file')}אישור תשלום</a>`]);

  function receiptText(p) {
    const s = student(p.student);
    const from = s ? s.name : p.payer;
    return `אישור תשלום · טל אופנר, שיעורי תופים\n\nהתקבל מ: ${from}\nסכום: ${h.money(p.amount)}\nתאריך: ${new Date(p.date).toLocaleDateString('he-IL')}\n${p.method ? `אמצעי תשלום: ${p.method}\n` : ''}${p.notes ? `עבור: ${p.notes}\n` : ''}${p.receipt ? `מספר קבלה: ${p.receipt}\n` : ''}\nתודה!`;
  }
  LA.view('receipt', params => {
    const p = rows('payments').find(x => x.id === params.get('id'));
    if (!p) return `${h.top('אישור תשלום', '', '#/t/payments')}<div class="empty"><b>התשלום לא נמצא</b></div>`;
    const s = student(p.student);
    const phone = s && (s.parent_phone || s.phone);
    return `${h.top('אישור תשלום', '', `#/t/payments/${h.esc(p.id)}`)}
      <section class="card receipt">
        <h2>טל אופנר · שיעורי תופים</h2>
        <p class="muted">אישור תשלום</p>
        <p class="big ltr">${h.esc(h.money(p.amount))}</p>
        <dl>
          <div><dt>התקבל מ</dt><dd>${h.esc(s ? s.name : p.payer)}</dd></div>
          <div><dt>תאריך</dt><dd>${h.esc(new Date(p.date).toLocaleDateString('he-IL'))}</dd></div>
          ${p.method ? `<div><dt>אמצעי תשלום</dt><dd>${h.esc(p.method)}</dd></div>` : ''}
          ${p.notes ? `<div><dt>עבור</dt><dd>${h.esc(p.notes)}</dd></div>` : ''}
          ${p.receipt ? `<div><dt>מספר קבלה</dt><dd>${h.esc(p.receipt)}</dd></div>` : ''}
        </dl>
        <p class="muted" style="margin-top:14px;font-size:13px">${p.receipt ? 'הקבלה הרשמית נשלחת בנפרד.' : 'זהו אישור תשלום ולא קבלה לצורכי מס.'}</p>
      </section>
      <div class="btn-row no-print">
        ${phone ? `<a class="btn btn--primary" href="https://wa.me/${intl(phone)}?text=${encodeURIComponent(receiptText(p))}" target="_blank" rel="noopener">${h.icon('chat')}שליחה בוואטסאפ</a>` : `<button class="btn btn--primary" data-copy-receipt="${h.esc(p.id)}">${h.icon('file')}העתקה</button>`}
        <button class="btn btn--ghost" data-print>הדפסה</button>
      </div>`;
  });

  // ---------- 5. הזזת שיעור חד-פעמית ----------
  const toDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toTime = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const phoneOf = s => s && (s.parent_phone || s.phone);
  const waLink = (phone, text) => `https://wa.me/${phone ? intl(phone) : ''}?text=${encodeURIComponent(text)}`;
  const longDay = iso => new Date(iso).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' });

  LA.actions('lessons', l => l.status === PLANNED ? [`<a class="action" href="#/x/move?id=${encodeURIComponent(l.id)}">${h.icon('clock')}הזזה</a>`] : []);

  LA.view('move', params => {
    const l = rows('lessons').find(x => x.id === params.get('id'));
    if (!l) return `${h.top('הזזת שיעור', '', '#/')}<div class="empty"><b>השיעור לא נמצא</b></div>`;
    const s = student(l.student) || {};
    const when = new Date(l.when);
    const moved = params.get('done') === '1';
    if (moved) {
      const msg = `היי${s.parent ? ' ' + s.parent.split(' ')[0] : ''}, השיעור של ${s.name} שהיה ב${longDay(l.moved_from || l.when)} עובר ל${longDay(l.when)} בשעה ${toTime(when)}. נתראה! טל`;
      return `${h.top('השיעור הוזז', '', '#/')}
        <section class="card set"><h3>${h.esc(s.name)}</h3>
          <p>השיעור עבר ל<b>${h.esc(longDay(l.when))}</b> בשעה <b class="ltr">${h.esc(toTime(when))}</b>.</p>
          <p class="muted">רק השיעור הזה זז. השבוע הבא נשאר ביום ובשעה הקבועים.</p>
          <div class="wa-sum">${h.esc(msg)}</div>
          <div class="btn-row"><a class="btn btn--primary" href="${h.esc(waLink(phoneOf(s), msg))}" target="_blank" rel="noopener">${h.icon('chat')}לעדכן בוואטסאפ</a></div>
          <div class="btn-row"><a class="btn btn--ghost" href="#/">חזרה לבית</a></div>
        </section>`;
    }
    const quick = [1, 2, 7].map(n => { const d = new Date(when); d.setDate(d.getDate() + n); return { d, label: n === 7 ? 'שבוע הבא' : n === 1 ? 'יום אחרי' : 'יומיים אחרי' }; });
    return `${h.top('הזזת שיעור', s.name || '', '#/')}
      <form class="card set" data-move="${h.esc(l.id)}">
        <h3>${h.esc(s.name || '')}</h3>
        <p class="muted">עכשיו: ${h.esc(longDay(l.when))} בשעה <span class="ltr">${h.esc(toTime(when))}</span>. רק השיעור הזה יזוז, המערכת הקבועה לא משתנה.</p>
        <div class="move-quick">${quick.map(q => `<button type="button" class="chip-btn" data-move-quick="${toDate(q.d)}">${h.esc(q.label)}</button>`).join('')}</div>
        <div class="move-row" style="margin-top:14px">
          <div class="f"><label for="mv-date">תאריך חדש</label><input id="mv-date" name="date" type="date" value="${toDate(when)}" required></div>
          <div class="f"><label for="mv-time">שעה</label><input id="mv-time" name="time" type="time" value="${toTime(when)}" required></div>
        </div>
        <div class="btn-row"><a class="btn btn--ghost" href="#/">ביטול</a><button class="btn btn--primary" type="submit">${h.icon('check')}הזזה</button></div>
      </form>`;
  });

  document.addEventListener('submit', async e => {
    const form = e.target.closest('[data-move]');
    if (!form) return;
    e.preventDefault();
    const l = rows('lessons').find(x => x.id === form.dataset.move);
    const date = form.querySelector('[name=date]').value, time = form.querySelector('[name=time]').value;
    if (!l || !date || !time) { h.toast('צריך לבחור תאריך ושעה'); return; }
    const [y, m, d] = date.split('-').map(Number), [hh, mm] = time.split(':').map(Number);
    const when = new Date(y, m - 1, d, hh, mm);
    try {
      await h.save('lessons', { ...l, when: when.toISOString(), moved_from: l.moved_from || l.when, auto: false, status: PLANNED });
      location.hash = `#/x/move?id=${encodeURIComponent(l.id)}&done=1`;
    } catch (err) { h.toast(err.message || 'ההזזה נכשלה'); }
  });

  // ---------- 6. סיכום תשלום בוואטסאפ ----------
  // לתלמיד פרטי: השיעורים של החודש, מה שולם ומה נשאר. לכרמי צור: הפירוט לפי תלמיד.
  function studentSummary(s, month) {
    const next = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    const add = (arr, f) => arr.reduce((x, y) => x + f(y), 0);
    const mine = rows('lessons').filter(l => l.student === s.id);
    const held = mine.filter(l => l.status === HELD && new Date(l.when) >= month && new Date(l.when) < next).sort((x, y) => new Date(x.when) - new Date(y.when));
    const open = mine.filter(l => l.status === PLANNED && new Date(l.when) >= month && new Date(l.when) < next).length;
    const monthSum = add(held, priceOf);
    const pays = rows('payments').filter(p => p.student === s.id);
    const before = pays.filter(p => p.date && new Date(p.date) < month);
    // יתרה מלפני החודש (חיובית: חוב, שלילית: זיכוי). תשלומים מתחילת החודש והלאה נספרים, גם אם שולמו אחרי סופו
    const prior = add(mine.filter(l => l.status === HELD && new Date(l.when) < month), priceOf) - add(before, p => +p.amount || 0);
    const paid = add(pays.filter(p => !before.includes(p)), p => +p.amount || 0);
    const due = Math.max(0, prior + monthSum - paid);
    const self = !String(s.parent || '').trim();
    const monthName = month.toLocaleDateString('he-IL', { month: 'long' });
    const dates = held.map(l => dateOf(l.when)).join(', ');
    const lines = [
      held.length ? `${lessonsText(held.length)} (${unitText(held.map(priceOf))}) = ${shekel(monthSum)}` : 'לא היו שיעורים החודש',
      held.length ? `${held.length === 1 ? 'תאריך' : 'תאריכים'}: ${dates}` : '',
      prior > 0 ? `יתרה מחודשים קודמים: ${shekel(prior)}` : prior < 0 ? `זיכוי מחודשים קודמים: ${shekel(-prior)}` : '',
      paid > 0 ? `כבר שולם: ${shekel(paid)}` : ''
    ].filter(Boolean);
    const hi = `שלום ${(self ? s.name : s.parent).trim().split(' ')[0]},`;
    const about = `מצרף את סיכום שיעורי התופים ${self ? 'שלך' : `של ${s.name}`} לחודש ${monthName}:`;
    const end = due > 0
      ? `סה"כ לתשלום: ${shekel(due)}\n\nאפשר לשלם ${payHow()}.\nתודה רבה ויום טוב!\nטל`
      : `הכול שולם, תודה רבה!\nיום טוב,\nטל`;
    return { held, open, monthSum, due, text: `${hi}\n${about}\n\n${lines.join('\n')}\n${end}` };
  }
  const payHow = () => String(h.settings.payHow || '').trim() || 'בביט או בהעברה';
  // "100 ₪", או "2 × 100 ₪ + 1 × 80 ₪" כשהמחירים שונים
  function unitText(prices) {
    const by = new Map();
    prices.forEach(p => by.set(p, (by.get(p) || 0) + 1));
    return by.size === 1 ? shekel(prices[0]) : [...by].sort((x, y) => y[0] - x[0]).map(([p, n]) => `${n} × ${shekel(p)}`).join(' + ');
  }
  // כרמי צור: שתי הודעות למזכירה. א: מה היישוב משלם לטל. ב: מה היישוב גובה מההורים.
  // שורה לכל תלמיד (או לכל "שם בהודעת החיוב", כך שאחים מופיעים יחד כמשפחה), לפי סדר השעות הקבוע
  const shekel = n => `${(+n || 0).toLocaleString('en-US')} ₪`;
  const lessonsText = n => (n === 1 ? 'שיעור אחד' : `${n} שיעורים`);
  function settlementMessages(month) {
    const groups = new Map();
    for (const l of monthData(month).settlement) {
      const s = student(l.student) || {};
      const label = String(s.bill_name || '').trim() || s.name || '?';
      const g = groups.get(label) || { label, time: s.time || '99', pay: [], collect: [] };
      if ((s.time || '99') < g.time) g.time = s.time;
      const pay = priceOf(l);
      g.pay.push(pay);
      g.collect.push(pay + parentsGap(l));
      groups.set(label, g);
    }
    const list = [...groups.values()].sort((x, y) => x.time.padStart(5, '0').localeCompare(y.time.padStart(5, '0')) || x.label.localeCompare(y.label, 'he'));
    const add = arr => arr.reduce((x, y) => x + y, 0);
    const line = (g, k) => `${g.label} – ${lessonsText(g[k].length)} (${unitText(g[k])}) = ${shekel(add(g[k]))}`;
    const count = list.reduce((n, g) => n + g.pay.length, 0);
    const pay = add(list.map(g => add(g.pay))), collect = add(list.map(g => add(g.collect)));
    const who = String(h.settings.settlementContact || '').trim();
    const hi = `שלום${who ? ' ' + who : ''},`, bye = 'תודה רבה ויום טוב!';
    return {
      count, pay, collect,
      payText: `${hi}\nמצרף את פירוט החיובים עבור שיעורי המוזיקה:\n${list.map(g => line(g, 'pay')).join('\n')}\nסה"כ לחיוב: ${shekel(pay)} (${lessonsText(count)} בסך הכל)\n${bye}`,
      collectText: `${hi}\nמצרף את פירוט החיובים שהיישוב גובה מהתלמידים עבור שיעורי המוזיקה:\n${list.map(g => line(g, 'collect')).join('\n')}\nסה"כ לגבייה מהתלמידים: ${shekel(collect)} (הפרש של ${shekel(collect - pay)} על פני ${lessonsText(count)})\n${bye}`
    };
  }
  function settlementView(month, nav) {
    const m = settlementMessages(month);
    const phone = h.settings.settlementPhone;
    const open = rows('lessons').filter(l => l.status === PLANNED && kindOf(l) === SETTLEMENT && monthKey(new Date(l.when)) === monthKey(month)).length;
    const card = (title, about, text) => `<section class="card set"><h3>${title}</h3><p class="muted">${about}</p>
        <div class="wa-sum">${h.esc(text)}</div>
        <div class="btn-row"><a class="btn btn--primary" href="${h.esc(waLink(phone, text))}" target="_blank" rel="noopener">${h.icon('chat')}שליחה בוואטסאפ</a><button class="btn btn--ghost" data-copy-text="${h.esc(text)}">${h.icon('file')}העתקה</button></div>
      </section>`;
    return `${h.top('הודעות למזכירה', SETTLEMENT, '#/x/report')}
      ${nav}
      ${open ? `<section class="card set"><b>שים לב: ${open === 1 ? 'שיעור אחד החודש עדיין "מתוכנן" ולא נספר' : `${open} שיעורים החודש עדיין "מתוכננים" ולא נספרים`} בהודעות.</b><p class="muted">רק שיעורים שסומנו "התקיים" נכנסים. <a href="#/x/day" style="text-decoration:underline">לסימון בלו"ז</a></p></section>` : ''}
      ${m.count ? card('א. תשלום אליי', 'מה היישוב משלם לך על החודש.', m.payText) + card('ב. גבייה מההורים', 'מה היישוב גובה מהתלמידים על החודש.', m.collectText)
        : '<div class="empty"><b>אין מה לשלוח עדיין</b>לא סומנו שיעורים של כרמי צור כ"התקיים" בחודש הזה.</div>'}
      <section class="card set"><h3>למי שולחים</h3><p class="muted">השם מופיע בתחילת ההודעה. אם תשמור גם טלפון, הוואטסאפ ייפתח ישר אצל המזכירה.</p>
        <div class="f"><label for="st-name">שם המזכירה</label><input id="st-name" type="text" data-rerender-setting="settlementContact" value="${h.esc(h.settings.settlementContact || '')}"></div>
        <div class="f"><label for="st-phone">טלפון</label><input id="st-phone" type="tel" dir="ltr" inputmode="tel" data-setting="settlementPhone" value="${h.esc(h.settings.settlementPhone || '')}" placeholder="050-0000000"></div>
        <p class="muted" style="font-size:13.5px">המחירים של שתי ההודעות נמצאים ב<a href="#/x/pricing" style="text-decoration:underline">מחירון</a>. כדי שבהודעה יופיע שם אחר, למשל שם משפחה, ממלאים "שם בהודעת החיוב" בכרטיס התלמיד.</p></section>
      <div style="height:20px"></div>`;
  }
  document.addEventListener('change', async e => {
    const i = e.target.closest('[data-rerender-setting]');
    if (!i) return;
    try { await h.saveSettings({ [i.dataset.rerenderSetting]: i.value.trim() }); h.render(); h.toast('נשמר'); }
    catch (err) { h.toast(err.message || 'השמירה נכשלה'); }
  });

  LA.actions('students', s => [
    `<a class="action" href="#/t/payments/new?payer=${encodeURIComponent('תלמיד פרטי')}&student=${encodeURIComponent(s.id)}">${h.icon('wallet')}תשלום</a>`
  ].concat(s.kind === PRIVATE ? [`<a class="action" href="#/x/summary?id=${encodeURIComponent(s.id)}">${h.icon('chat')}הודעת חיוב</a>`] : []));

  LA.view('summary', params => {
    const month = monthFromParams(params);
    const prev = new Date(month); prev.setMonth(prev.getMonth() - 1);
    const next = new Date(month); next.setMonth(next.getMonth() + 1);
    const isSettlement = params.get('id') === 'settlement';
    const s = isSettlement ? null : student(params.get('id'));
    if (!isSettlement && !s) return `${h.top('סיכום תשלום', '', '#/x/report')}<div class="empty"><b>התלמיד לא נמצא</b></div>`;
    const base = `#/x/summary?id=${encodeURIComponent(params.get('id'))}`;
    const nav = `<div class="rep-nav">
        <a class="btn btn--ghost btn--sm" href="${base}&m=${monthKey(prev)}">${h.icon('back')}${h.esc(prev.toLocaleDateString('he-IL', { month: 'long' }))}</a>
        <b>${h.esc(HEB_MONTH(month))}</b>
        <a class="btn btn--ghost btn--sm" href="${base}&m=${monthKey(next)}">${h.esc(next.toLocaleDateString('he-IL', { month: 'long' }))}</a>
      </div>`;
    if (isSettlement) return settlementView(month, nav);
    const sum = studentSummary(s, month);
    const phone = phoneOf(s);
    return `${h.top('הודעת חיוב', s.name, `#/t/students/${h.esc(s.id)}`)}
      ${nav}
      <div class="rep-sum" style="margin-top:0"><div><b>${sum.held.length}</b><span>שיעורים</span></div><div><b class="ltr">${h.esc(h.money(sum.monthSum) || '₪0')}</b><span>החודש</span></div><div><b class="ltr" style="${sum.due > 0 ? 'color:var(--c-red)' : ''}">${h.esc(h.money(sum.due) || '₪0')}</b><span>נשאר לתשלום</span></div></div>
      ${sum.open ? `<section class="card set" style="margin-top:14px"><b>שים לב: ${sum.open === 1 ? 'שיעור אחד החודש עדיין "מתוכנן" ולא נספר' : `${sum.open} שיעורים החודש עדיין "מתוכננים" ולא נספרים`} בהודעה.</b></section>` : ''}
      <section class="card set" style="margin-top:14px"><h3>ההודעה</h3>
        <p class="muted">${phone ? `תישלח ל<span class="ltr">${h.esc(phone)}</span>${s.parent_phone ? ` (${h.esc(s.parent || 'ההורה')})` : ''}.` : 'אין מספר שמור. בוואטסאפ תבחר למי לשלוח.'}</p>
        <div class="wa-sum">${h.esc(sum.text)}</div>
        <div class="btn-row"><a class="btn btn--primary" href="${h.esc(waLink(phone, sum.text))}" target="_blank" rel="noopener">${h.icon('chat')}שליחה בוואטסאפ</a><button class="btn btn--ghost" data-copy-text="${h.esc(sum.text)}">${h.icon('file')}העתקה</button></div>
      </section>
      <section class="card set"><h3>איך משלמים</h3><p class="muted">מופיע בכל הודעות החיוב, אחרי "אפשר לשלם".</p>
        <div class="f"><label for="pay-how">למשל: בביט למספר 050-0000000</label><input id="pay-how" type="text" data-rerender-setting="payHow" value="${h.esc(payHow())}"></div></section>
      <div style="height:20px"></div>`;
  });

  // ---------- 7. מחירים ודמי הגעה ----------
  LA.settingsTop(() => {
    const v = currentPricing();
    const line = KINDS.filter(k => DURS[k].some(m => +((v.prices || {})[k] || {})[m])).map(k => `${k}: ${DURS[k].filter(m => +((v.prices || {})[k] || {})[m]).map(m => `${m} דק׳ ${h.money(v.prices[k][m])}`).join(', ')}`).join(' · ');
    return `<a class="card set" href="#/x/pricing" style="display:block"><h3>${h.icon('wallet')} מחירון שיעורים</h3>
      <p class="muted">${h.esc(line || 'עוד לא הוגדרו מחירים')}</p>
      <span class="btn btn--primary btn--sm" style="margin-top:12px">לעריכת המחירון</span></a>`;
  });

  LA.view('pricing', () => {
    const v = currentPricing();
    const vs = versions();
    const row = (k, m) => {
      const val = k === PARENTS ? parentsPrice(v, m) : ((v.prices || {})[k] || {})[m];
      return `<div class="price-row f"><span class="price-row__dur">${m} דק׳</span>
        <div class="money-in"><input type="text" inputmode="decimal" dir="ltr" data-price-kind="${h.esc(k)}" data-price-min="${m}" value="${h.esc(val ?? '')}" aria-label="מחיר ל-${m} דקות, ${h.esc(k)}"><b>₪</b></div>
        <span class="price-row__hour" data-hour-for="${h.esc(k)}|${m}">${+val ? `${h.esc(h.money(perHour(+val, m)))} לשעה` : ''}</span></div>`;
    };
    return `${h.top('מחירון שיעורים', 'חל על כל השיעורים', '#/settings')}
      <form data-pricing>
      ${[PRIVATE, SETTLEMENT, PARENTS, MATNAS].map(k => `<section class="card set"><h3>${h.esc(k)}</h3>
        ${k === MATNAS ? '<p class="muted">לא חובה. אם תמלא, הדוח יציג הערכה של המשכורת.</p>' : k === SETTLEMENT ? '<p class="muted">מה היישוב משלם לך על כל שיעור.</p>' : k === PARENTS ? '<p class="muted">מה היישוב גובה מההורים. משמש רק להודעה למזכירה, ולא נספר בהכנסות שלך.</p>' : '<p class="muted">מה תלמיד פרטי משלם על שיעור.</p>'}
        ${DURS[k === PARENTS ? SETTLEMENT : k].map(m => row(k, m)).join('')}</section>`).join('')}
      <section class="card set"><h3>על אילו שיעורים זה חל?</h3>
        <div class="pills" role="radiogroup">
          <label class="st" style="--c:var(--c-green)"><input type="radio" name="scope" value="all" ${vs.length === 1 ? 'checked' : ''}>על כל השיעורים, גם אלה שכבר היו</label>
          <label class="st" style="--c:var(--c-blue)"><input type="radio" name="scope" value="future" ${vs.length > 1 ? 'checked' : ''}>רק מהיום והלאה</label>
        </div>
        <p class="muted" style="margin-top:8px;font-size:13.5px">דמי הגעה מגדירים בכרטיס של כל תלמיד. "רק מהיום והלאה" שומר את המחירים הישנים לשיעורים שכבר היו, כדי שהחובות והדוחות הקודמים לא ישתנו. תלמיד עם "מחיר מיוחד" בכרטיס שלו לא מושפע מהמחירון.</p>
      </section>
      <div style="height:70px"></div>
      <div class="savebar"><a class="btn btn--ghost" href="#/settings">ביטול</a><button class="btn btn--primary" type="submit">${h.icon('check')}שמירה</button></div>
      </form>`;
  });

  document.addEventListener('input', e => {
    const inp = e.target.closest('[data-price-kind]');
    if (!inp) return;
    const out = document.querySelector(`[data-hour-for="${CSS.escape(inp.dataset.priceKind + '|' + inp.dataset.priceMin)}"]`);
    const val = +String(inp.value).replace(/[^\d.]/g, '');
    if (out) out.textContent = val ? `${h.money(perHour(val, +inp.dataset.priceMin))} לשעה` : '';
  });
  document.addEventListener('submit', async e => {
    const form = e.target.closest('[data-pricing]');
    if (!form) return;
    e.preventDefault();
    const num = v => { const n = String(v).replace(/[^\d.]/g, ''); return n === '' ? '' : +n; };
    const prices = {};
    form.querySelectorAll('[data-price-kind]').forEach(i => { (prices[i.dataset.priceKind] = prices[i.dataset.priceKind] || {})[i.dataset.priceMin] = num(i.value); });
    const next = { prices };
    const scope = (form.querySelector('[name=scope]:checked') || {}).value || 'all';
    let list;
    if (scope === 'all') list = [{ from: '2000-01-01', ...next }];
    else {
      const today = dayKey(new Date());
      list = versions().filter(x => x.from < today).concat([{ from: today, ...next }]);
    }
    try {
      await h.saveSettings({ pricing: { versions: list } });
      location.hash = '#/settings';
      setTimeout(() => h.toast(scope === 'all' ? 'המחירון עודכן לכל השיעורים' : 'המחירון עודכן מהיום והלאה'), 30);
    } catch (err) { h.toast(err.message || 'השמירה נכשלה'); }
  });

  // בכרטיס התלמיד: כמה עולה שיעור, ממה זה מורכב, וכמה זה לשעה
  LA.detail('students', s => {
    const mins = minutes(s.duration);
    if (!mins || !s.kind) return '';
    const p = priceParts(s, s.kind, mins);
    if (!p.total) return s.kind === MATNAS ? '' : `<section class="card set"><h3>מחיר לשיעור</h3><p class="muted">עוד לא הוגדר מחיר ל-${mins} דקות. <a href="#/x/pricing" style="text-decoration:underline">למחירון</a></p></section>`;
    return `<section class="card set"><h3>מחיר לשיעור</h3>
      <div class="rep-sum" style="margin-top:8px"><div><b class="ltr">${h.esc(h.money(p.total))}</b><span>לשיעור של ${mins} דק׳</span></div><div><b class="ltr">${h.esc(h.money(perHour(p.total, mins)))}</b><span>לשעה</span></div></div>
      <p class="muted" style="margin-top:10px;font-size:13.5px">${p.special ? 'מחיר מיוחד לתלמיד הזה' : `לפי המחירון (${h.esc(s.kind)})`}: ${h.esc(h.money(p.base))}${p.travel ? ` + דמי הגעה ${h.esc(h.money(p.travel))}` : ''}</p>
    </section>`;
  });

  // ---------- כפתורים של המסכים המיוחדים ----------
  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); h.toast(done); }
    catch { window.prompt('אפשר להעתיק מכאן:', text); }
  }
  function csv(name, head, lines) {
    const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const body = '﻿' + [head, ...lines].map(r => r.map(cell).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv;charset=utf-8' }));
    a.download = name + '.csv';
    a.click();
    URL.revokeObjectURL(a.href);
    h.toast('הקובץ ירד');
  }
  const monthOfKey = k => { const [y, m] = k.split('-'); return new Date(+y, +m - 1, 1); };
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-copy-matnas],[data-csv-matnas],[data-copy-settlement],[data-copy-receipt],[data-copy-text],[data-move-quick],[data-print]');
    if (!el) return;
    const ds = el.dataset;
    if (ds.copyMatnas) copy(matnasText(monthOfKey(ds.copyMatnas)), 'הדיווח הועתק. אפשר להדביק בוואטסאפ או במייל.');
    if (ds.csvMatnas) {
      const month = monthOfKey(ds.csvMatnas);
      const d = monthData(month);
      const total = d.matnas.reduce((a, l) => a + lessonMinutes(l), 0);
      csv(`דיווח מתנס ${ds.csvMatnas}`, ['תאריך', 'תלמיד', 'דקות'],
        d.matnas.map(l => [new Date(l.when).toLocaleDateString('he-IL'), (student(l.student) || {}).name || '', lessonMinutes(l)]).concat([['סה"כ', `${d.matnas.length} שיעורים`, `${hours(total)} שעות`]]));
    }
    if (ds.copySettlement) {
      const month = monthOfKey(ds.copySettlement);
      const st = byStudent(monthData(month).settlement);
      const sum = st.reduce((a, x) => a + x.sum, 0);
      copy(`שיעורי תופים · ${SETTLEMENT} · ${HEB_MONTH(month)}\nטל אופנר\n\n${st.map(x => `${x.s.name}: ${x.count} שיעורים, ${h.money(x.sum)}`).join('\n')}\n\nסה"כ לתשלום: ${h.money(sum)}`, 'הפירוט הועתק.');
    }
    if (ds.copyReceipt) { const p = rows('payments').find(x => x.id === ds.copyReceipt); if (p) copy(receiptText(p), 'האישור הועתק.'); }
    if (ds.copyText) copy(ds.copyText, 'ההודעה הועתקה.');
    if (ds.moveQuick) { const i = document.getElementById('mv-date'); if (i) i.value = ds.moveQuick; }
    if (el.hasAttribute('data-print')) window.print();
  });

  // ---------- הפעלה ----------
  async function sync() { if (await generate()) h.render(); }
  LA.onReady(() => { h.render(); sync(); });
  window.addEventListener('hashchange', sync);
})();
