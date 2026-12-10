// תוכנית לימודים ומערכי שיעור:
// 1. תוכנית לימודים מסודרת לפי תחומים (ריתמיקה, טכניקה, מקצבים, פילים), שאפשר לערוך ולסדר
// 2. מפת התקדמות לכל תלמיד: מה למד, על מה עובד, ומה הבא בתור
// 3. מערך שיעור: המערכת מציעה את הנושאים הבאים, ואחרי השיעור מסמנים מה למדנו
(function () {
  'use strict';
  const LA = window.LazyApp;
  if (!LA) return;
  const h = LA.helpers;

  const TRACKS = ['ריתמיקה', 'טכניקה', 'מקצבים', 'פילים'];
  const TRACK_WHAT = { 'ריתמיקה': 'ריתמיקה', 'טכניקה': 'טכניקה', 'מקצבים': 'מקצב', 'פילים': 'פיל' };
  const ST = { none: '', work: 'בעבודה', start: 'התחלנו', done: 'שולט' };

  // תוכנית התחלתית. נוצרת פעם אחת, וטל עורך אותה כרצונו
  const SEED = {
    'ריתמיקה': [
      ['דופק וספירה בקול: רבעים', 'מתחיל'], ['שלמים וחצאים', 'מתחיל'], ['שמיניות: 1 ו 2 ו', 'מתחיל'],
      ['מנוחות: רבע ושמינית', 'מתחיל'], ['שש-עשריות: 1 e + a', 'מתחיל'], ['צירופי שמינית ושתי שש-עשריות', 'ביניים'],
      ['שמינית מנוקדת ושש-עשרית', 'ביניים'], ['סינקופות בשמיניות', 'ביניים'], ['טריולות בשמיניות', 'ביניים'],
      ['שאפל וסווינג', 'ביניים'], ['משקלים 3/4 ו-6/8', 'מתקדם'], ['טריולות שש-עשריות וסקסטולות', 'מתקדם']
    ],
    'טכניקה': [
      ['אחיזת מקלות ותנוחה ליד הערכה', 'מתחיל'], ['מכות בודדות במטרונום', 'מתחיל'], ['מכות כפולות', 'מתחיל'],
      ['הדגשות (אקסנטים) ומכות רפאות', 'ביניים'], ['פארדידל', 'ביניים'], ['פלאם ודראג', 'ביניים'],
      ['שליטה ברגל: בס והי-האט', 'ביניים'], ['גוסט נוטס בסנר', 'מתקדם'], ['רול כפול מהיר', 'מתקדם']
    ],
    'מקצבים': [
      ['רוק בסיסי בשמיניות', 'מתחיל'], ['רוק עם וריאציות בבס', 'מתחיל'], ['רוק עם הי-האט בשש-עשריות', 'מתחיל'],
      ['פופ ודיסקו: הי-האט פתוח באוף-ביט', 'ביניים'], ['האלף-טיים', 'ביניים'], ['פאנק עם גוסט נוטס', 'ביניים'],
      ['שאפל', 'ביניים'], ['בלוז 12/8', 'ביניים'], ['רגאיי: וואן דרופ', 'מתקדם'], ['בוסה נובה', 'מתקדם'],
      ['סמבה בסיסית', 'מתקדם'], ['ג׳אז: סווינג על הרייד', 'מתקדם'], ['מקצבים מזרחיים: מקסום ובלאדי', 'מתקדם']
    ],
    'פילים': [
      ['פיל ברבעים על הטומים', 'מתחיל'], ['פיל בשמיניות', 'מתחיל'], ['פיל בשש-עשריות מסביב לערכה', 'ביניים'],
      ['סיום פיל עם קראש ובס', 'ביניים'], ['פילים בטריולות', 'מתקדם'], ['פילים עם בס (ידיים ורגליים)', 'מתקדם']
    ]
  };

  const rows = id => h.rows[id] || [];
  const byId = (t, id) => rows(t).find(r => r.id === id);
  const items = track => rows('curriculum').filter(r => r.track === track).sort((a, b) => (+a.order || 0) - (+b.order || 0) || String(a.created_at).localeCompare(String(b.created_at)));
  const progressOf = (sid, iid) => rows('progress').find(p => p.student === sid && p.item === iid);
  const statusOf = (sid, iid) => (progressOf(sid, iid) || {}).status || '';
  const nextUp = (sid, track, n = 1) => items(track).filter(i => statusOf(sid, i.id) !== ST.done).slice(0, n);

  // ---------- זריעה ראשונה ----------
  let seeding = false;
  async function seed() {
    // טל בונה את התוכנית בעצמו: לא ממלאים נושאים אוטומטית
    if (true || seeding || h.settings.curriculumSeeded || rows('curriculum').length) return false;
    seeding = true;
    try {
      for (const track of TRACKS) {
        let o = 1;
        for (const [name, level] of SEED[track]) await h.save('curriculum', { track, order: o++, name, level, goal: '', sheet: '' });
      }
      await h.saveSettings({ curriculumSeeded: true });
      // בנתוני הדוגמה: מחברים כמה יעדים של תלמידים לתוכנית, כדי שהמפה תיראה חיה
      const find = (track, n) => items(track)[n];
      const demo = [['s1', 'מקצבים', 0, ST.done], ['s1', 'מקצבים', 1, ST.work], ['s1', 'ריתמיקה', 0, ST.done], ['s1', 'ריתמיקה', 1, ST.done], ['s1', 'ריתמיקה', 2, ST.work], ['s1', 'טכניקה', 0, ST.done], ['s1', 'טכניקה', 1, ST.work],
        ['s3', 'מקצבים', 0, ST.done], ['s3', 'מקצבים', 1, ST.done], ['s3', 'מקצבים', 2, ST.done], ['s3', 'מקצבים', 6, ST.work], ['s3', 'ריתמיקה', 9, ST.work]];
      for (const [sid, track, idx, status] of demo) {
        const st = byId('students', sid), it = find(track, idx);
        if (st && st._sample && it) await h.save('progress', { student: sid, item: it.id, what: TRACK_WHAT[track], name: it.name, status, sheet: '', notes: '', _sample: true });
      }
    } finally { seeding = false; }
    return true;
  }

  // ---------- עיצוב ----------
  const css = document.createElement('style');
  css.textContent = `
    .tracks { display: flex; gap: 8px; overflow-x: auto; margin: 4px -16px 12px; padding: 2px 16px 4px; scrollbar-width: none; }
    .tracks::-webkit-scrollbar { display: none; }
    .cur { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: var(--radius); background: var(--surface); border: 1px solid var(--line); margin-bottom: 8px; }
    .cur__n { flex: none; display: grid; place-items: center; width: 32px; height: 32px; border-radius: 50%; font-weight: 800; font-size: 14px; background: var(--surface-2); }
    .cur__main { flex: 1; min-width: 0; }
    .cur__main b { display: block; font-size: 15.5px; line-height: 1.35; }
    .cur__main small { color: var(--muted); font-size: 12.5px; }
    .cur__mv { display: flex; flex-direction: column; gap: 2px; }
    .cur__mv button { width: 40px; height: 24px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); cursor: pointer; font-size: 12px; line-height: 1; }
    .cur__mv button:disabled { opacity: .3; cursor: default; }
    .cur.is-done .cur__n { background: var(--c-green); color: #fff; }
    .cur.is-work .cur__n { background: var(--c-yellow); color: #fff; }
    .cur.is-next { border: 2px solid var(--accent); }
    .cur__st { flex: none; min-width: 78px; height: 40px; padding: 0 10px; border-radius: 999px; border: 1.5px solid var(--line); background: var(--surface); font-weight: 800; font-size: 13px; cursor: pointer; }
    .cur__st.done { background: color-mix(in srgb, var(--c-green) 18%, transparent); border-color: transparent; color: color-mix(in srgb, var(--c-green) 75%, var(--text)); }
    .cur__st.work { background: color-mix(in srgb, var(--c-yellow) 22%, transparent); border-color: transparent; color: color-mix(in srgb, var(--c-yellow) 60%, var(--text)); }
    .cur__next { font-size: 11.5px; font-weight: 800; color: var(--accent); }
    .bar { height: 8px; border-radius: 99px; background: var(--surface-2); overflow: hidden; margin-top: 8px; }
    .bar i { display: block; height: 100%; background: var(--c-green); border-radius: 99px; }
    .plan-pick { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
    .plan-pick .chip-btn { height: auto; min-height: 40px; white-space: normal; text-align: start; padding: 8px 12px; }
    .plan-pick .chip-btn small { display: block; font-size: 11.5px; opacity: .7; font-weight: 700; }
    .plan-list { margin-top: 6px; }
    .lesson__plan { margin-top: 10px; padding: 10px 14px; border-radius: 16px; border: 1.5px dashed var(--line); font-size: 14px; }
    .lesson__plan b { display: block; font-size: 12.5px; color: var(--muted); }
  `;
  document.head.append(css);

  const trackChips = (active, base) => `<div class="tracks">${TRACKS.map(t => `<a class="chip-btn ${t === active ? 'on' : ''}" href="${base}${base.includes('?') ? '&' : '?'}track=${encodeURIComponent(t)}">${h.esc(t)} <em>${items(t).length}</em></a>`).join('')}</div>`;
  const pickTrack = params => (TRACKS.includes(params.get('track')) ? params.get('track') : TRACKS[0]);

  // ---------- 1. עריכת התוכנית ----------
  LA.view('curriculum', params => {
    const track = pickTrack(params);
    const list = items(track);
    return `${h.top('תוכנית לימודים', 'הסדר שבו לומדים')}
      ${trackChips(track, '#/t/curriculum')}
      <p class="muted" style="font-size:13.5px;margin-bottom:10px">החצים משנים את הסדר. לחיצה על נושא פותחת אותו לעריכה: שם, רמה, מה צריך לדעת בסוף, ותווים מצורפים.</p>
      ${list.length ? list.map((it, i) => `<div class="cur">
          <span class="cur__n">${i + 1}</span>
          <a class="cur__main" href="#/t/curriculum/${h.esc(it.id)}"><b>${h.esc(it.name)}</b><small>${h.esc(it.level || '')}${it.sheet ? ' · יש תווים' : ''}</small></a>
          <span class="cur__mv"><button type="button" data-cur-move="-1" data-id="${h.esc(it.id)}" ${i === 0 ? 'disabled' : ''} aria-label="למעלה">▲</button><button type="button" data-cur-move="1" data-id="${h.esc(it.id)}" ${i === list.length - 1 ? 'disabled' : ''} aria-label="למטה">▼</button></span>
        </div>`).join('') : `<div class="empty"><b>אין עדיין נושאים ב${h.esc(track)}</b>מוסיפים את הנושא הראשון.</div>`}
      <form class="card set" data-cur-add="${h.esc(track)}" style="margin-top:14px">
        <h3>נושא חדש ב${h.esc(track)}</h3>
        <div class="w-row"><div class="f"><label for="cur-new">שם הנושא</label><input id="cur-new" name="name" placeholder="למשל: מקצב שאפל עם גוסטים" required></div></div>
        <div class="btn-row"><button class="btn btn--primary btn--sm" type="submit">${h.icon('plus')}הוספה לסוף הרשימה</button></div>
      </form>
      <div style="height:20px"></div>`;
  });

  async function renumber(track, list) {
    for (let i = 0; i < list.length; i++) if (+list[i].order !== i + 1) await h.save('curriculum', { ...list[i], order: i + 1 });
  }

  // ---------- 2. מפת התקדמות לתלמיד ----------
  LA.view('plan', params => {
    const s = byId('students', params.get('student'));
    if (!s) return `${h.top('תוכנית לימודים', '', '#/t/students')}<div class="empty"><b>התלמיד לא נמצא</b></div>`;
    const track = pickTrack(params);
    const list = items(track);
    const doneN = list.filter(i => statusOf(s.id, i.id) === ST.done).length;
    const next = nextUp(s.id, track)[0];
    return `${h.top('התקדמות', s.name, `#/t/students/${h.esc(s.id)}`)}
      <section class="card set"><h3>${h.esc(s.name)}</h3>
        ${TRACKS.map(t => { const l = items(t); const d = l.filter(i => statusOf(s.id, i.id) === ST.done).length; const nx = nextUp(s.id, t)[0]; return `<div style="margin-top:10px"><div style="display:flex;justify-content:space-between;font-size:14px;font-weight:800"><span>${h.esc(t)}</span><span class="muted">${d} מתוך ${l.length}</span></div><div class="bar"><i style="width:${l.length ? Math.round(d / l.length * 100) : 0}%"></i></div>${nx ? `<small class="muted">הבא: ${h.esc(nx.name)}</small>` : ''}</div>`; }).join('')}
      </section>
      ${trackChips(track, `#/x/plan?student=${encodeURIComponent(s.id)}`)}
      <p class="muted" style="font-size:13.5px;margin-bottom:10px">לחיצה על הכפתור משנה מצב: התחלנו, בעבודה, שולט. ${doneN} מתוך ${list.length} בשליטה.</p>
      ${list.map((it, i) => { const st = statusOf(s.id, it.id); const cls = st === ST.done ? 'is-done' : st ? 'is-work' : ''; return `<div class="cur ${cls} ${next && next.id === it.id ? 'is-next' : ''}">
          <span class="cur__n">${st === ST.done ? '✓' : i + 1}</span>
          <span class="cur__main"><b>${h.esc(it.name)}</b><small>${next && next.id === it.id ? '<span class="cur__next">הבא בתור · </span>' : ''}${h.esc(it.level || '')}</small></span>
          <button type="button" class="cur__st ${st === ST.done ? 'done' : st ? 'work' : ''}" data-prog="${h.esc(it.id)}" data-student="${h.esc(s.id)}">${h.esc(st || 'עוד לא')}</button>
        </div>`; }).join('')}
      <div style="height:20px"></div>`;
  });
  const CYCLE = ['', ST.start, ST.work, ST.done];
  async function setStatus(sid, iid, status) {
    const it = byId('curriculum', iid); const p = progressOf(sid, iid);
    if (!status && p) return h.remove('progress', p.id);
    if (!status) return;
    return h.save('progress', { ...(p || { student: sid, item: iid, what: TRACK_WHAT[it.track] || '', name: it.name, sheet: it.sheet || '', notes: '' }), status });
  }

  // ---------- 3. מערך שיעור ----------
  LA.view('lessonplan', params => {
    const l = byId('lessons', params.get('id'));
    if (!l) return `${h.top('מערך שיעור', '', '#/')}<div class="empty"><b>השיעור לא נמצא</b></div>`;
    const s = byId('students', l.student) || {};
    const plan = Array.isArray(l.plan) ? l.plan : [];
    const learned = l.learned || {};
    const when = new Date(l.when);
    const held = l.status === 'התקיים';
    return `${h.top('מערך שיעור', `${s.name || ''} · ${when.toLocaleDateString('he-IL', { weekday: 'short', day: 'numeric', month: 'numeric' })}`, '#/')}
      <section class="card set"><h3>מה עושים בשיעור</h3>
        ${plan.length ? `<div class="plan-list">${plan.map((iid, i) => { const it = byId('curriculum', iid); if (!it) return ''; const st = learned[iid] || ''; return `<div class="cur ${st === ST.done ? 'is-done' : st ? 'is-work' : ''}">
            <span class="cur__n">${i + 1}</span>
            <span class="cur__main"><b>${h.esc(it.name)}</b><small>${h.esc(it.track)}${statusOf(s.id, iid) ? ' · עד עכשיו: ' + h.esc(statusOf(s.id, iid)) : ''}</small></span>
            <button type="button" class="cur__st ${st === ST.done ? 'done' : st ? 'work' : ''}" data-learn="${h.esc(iid)}" data-lesson="${h.esc(l.id)}">${h.esc(st ? (st === ST.done ? 'שולט' : 'למדנו') : 'סמן')}</button>
            <button type="button" class="cur__st" style="min-width:40px" data-unplan="${h.esc(iid)}" data-lesson="${h.esc(l.id)}" aria-label="הסרה מהמערך">✕</button>
          </div>`; }).join('')}</div>
          <p class="muted" style="font-size:13px;margin-top:6px">אחרי השיעור: "סמן" פעם אחת = למדנו, פעמיים = התלמיד שולט.</p>`
          : '<p class="muted">עוד לא נבחרו נושאים. בוחרים מההצעות למטה.</p>'}
        <div class="f" style="margin-top:12px"><label for="lp-note">חימום והערות</label><textarea id="lp-note" rows="2" data-lp-note="${h.esc(l.id)}">${h.esc(l.plan_note || '')}</textarea></div>
        <div class="f"><label for="lp-hw">תרגיל לבית</label><textarea id="lp-hw" rows="2" data-lp-hw="${h.esc(l.id)}">${h.esc(l.homework || '')}</textarea></div>
      </section>
      <section class="card set"><h3>הבא בתור ל${h.esc(s.name || 'תלמיד')}</h3>
        <p class="muted" style="font-size:13.5px">לפי התוכנית, מה שעוד לא בשליטה. לחיצה מוסיפה למערך.</p>
        ${TRACKS.map(t => { const nx = nextUp(s.id, t, 3).filter(i => !plan.includes(i.id)); return nx.length ? `<div style="margin-top:12px"><b style="font-size:14px">${h.esc(t)}</b><div class="plan-pick">${nx.map(i => `<button type="button" class="chip-btn" data-plan-add="${h.esc(i.id)}" data-lesson="${h.esc(l.id)}">${h.icon('plus')}<span>${h.esc(i.name)}${statusOf(s.id, i.id) ? `<small>${h.esc(statusOf(s.id, i.id))}</small>` : ''}</span></button>`).join('')}</div></div>` : ''; }).join('')}
        <p style="margin-top:12px"><a href="#/x/plan?student=${encodeURIComponent(s.id || '')}" style="text-decoration:underline;font-weight:700">כל התוכנית של ${h.esc(s.name || '')}</a></p>
      </section>
      <div class="w-play"><button type="button" class="btn btn--primary" data-lp-finish="${h.esc(l.id)}">${h.icon('check')}${held ? 'עדכון סיכום השיעור' : 'סיום שיעור: התקיים'}</button></div>
      <div style="height:90px"></div>`;
  });

  const rerender = () => { const y = window.scrollY; h.render(); window.scrollTo(0, y); };
  const saveLesson = patch => { const l = byId('lessons', patch.id); return h.save('lessons', { ...l, ...patch }); };

  document.addEventListener('click', async e => {
    const el = e.target.closest('[data-cur-move],[data-prog],[data-plan-add],[data-unplan],[data-learn],[data-lp-finish]');
    if (!el) return;
    const ds = el.dataset;
    try {
      if (ds.curMove) {
        const it = byId('curriculum', ds.id); const list = items(it.track); const i = list.findIndex(x => x.id === it.id); const j = i + +ds.curMove;
        if (j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        await renumber(it.track, list); rerender(); return;
      }
      if (ds.prog) {
        const cur = statusOf(ds.student, ds.prog);
        await setStatus(ds.student, ds.prog, CYCLE[(CYCLE.indexOf(cur) + 1) % CYCLE.length]); rerender(); return;
      }
      const l = ds.lesson ? byId('lessons', ds.lesson) : null;
      if (ds.planAdd && l) { await saveLesson({ id: l.id, plan: (l.plan || []).concat([ds.planAdd]) }); rerender(); return; }
      if (ds.unplan && l) { const lr = { ...(l.learned || {}) }; delete lr[ds.unplan]; await saveLesson({ id: l.id, plan: (l.plan || []).filter(x => x !== ds.unplan), learned: lr }); rerender(); return; }
      if (ds.learn && l) {
        const lr = { ...(l.learned || {}) }; const cur = lr[ds.learn] || '';
        const nx = cur === '' ? ST.work : cur === ST.work ? ST.done : '';
        if (nx) lr[ds.learn] = nx; else delete lr[ds.learn];
        await saveLesson({ id: l.id, learned: lr }); rerender(); return;
      }
      if (ds.lpFinish) {
        const lsn = byId('lessons', ds.lpFinish);
        const note = document.querySelector('[data-lp-note]')?.value.trim() ?? lsn.plan_note;
        const hw = document.querySelector('[data-lp-hw]')?.value.trim() ?? lsn.homework;
        const lr = lsn.learned || {};
        const names = Object.keys(lr).map(id => byId('curriculum', id)).filter(Boolean);
        for (const it of names) {
          const before = statusOf(lsn.student, it.id);
          const nextSt = lr[it.id] === ST.done ? ST.done : (before === ST.done ? ST.done : ST.work);
          await setStatus(lsn.student, it.id, nextSt);
        }
        const did = names.length ? `למדנו: ${names.map(i => i.name + (lr[i.id] === ST.done ? ' (שולט)' : '')).join(', ')}${note ? '. ' + note : ''}` : (lsn.did || note);
        await saveLesson({ id: lsn.id, status: 'התקיים', did, homework: hw, plan_note: note });
        location.hash = '#/';
        setTimeout(() => h.toast('השיעור נשמר, וההתקדמות עודכנה'), 30);
      }
    } catch (err) { h.toast(err.message || 'השמירה נכשלה'); }
  });
  document.addEventListener('change', async e => {
    const n = e.target.closest('[data-lp-note]'), hw = e.target.closest('[data-lp-hw]');
    try {
      if (n) await saveLesson({ id: n.dataset.lpNote, plan_note: n.value.trim() });
      if (hw) await saveLesson({ id: hw.dataset.lpHw, homework: hw.value.trim() });
    } catch (err) { h.toast(err.message || 'השמירה נכשלה'); }
  });
  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-cur-add]');
    if (!f) return;
    e.preventDefault();
    const name = f.querySelector('[name=name]').value.trim();
    if (!name) return;
    const track = f.dataset.curAdd;
    await h.save('curriculum', { track, order: items(track).length + 1, name, level: '', goal: '', sheet: '' });
    rerender(); h.toast('הנושא נוסף');
  });

  // ---------- חיבורים: כרטיס תלמיד, כרטיס שיעור, דשבורד ----------
  LA.detail('lessons', l => {
    const plan = (l.plan || []).map(id => byId('curriculum', id)).filter(Boolean);
    return `<section class="card set"><h3>מערך שיעור</h3>
      ${plan.length ? `<p>${plan.map(i => h.esc(i.name)).join(' · ')}</p>` : '<p class="muted">עוד לא נבנה מערך לשיעור הזה.</p>'}
      <div class="btn-row"><a class="btn btn--primary btn--sm" href="#/x/lessonplan?id=${encodeURIComponent(l.id)}">${h.icon('list')}${plan.length ? 'פתיחת המערך' : 'בניית מערך שיעור'}</a></div></section>`;
  });
  LA.detail('students', s => {
    const parts = TRACKS.map(t => { const l = items(t); const d = l.filter(i => statusOf(s.id, i.id) === ST.done).length; const nx = nextUp(s.id, t)[0]; return `<div style="margin-top:8px;font-size:14px"><b>${h.esc(t)}</b> <span class="muted">${d}/${l.length}</span>${nx ? ` · הבא: ${h.esc(nx.name)}` : ''}</div>`; }).join('');
    return `<section class="card set"><h3>תוכנית לימודים</h3>${parts}<div class="btn-row"><a class="btn btn--ghost btn--sm" href="#/x/plan?student=${encodeURIComponent(s.id)}">${h.icon('star')}כל ההתקדמות</a></div></section>`;
  });
  LA.actions('students', s => [`<a class="action" href="#/x/plan?student=${encodeURIComponent(s.id)}">${h.icon('star')}התקדמות</a>`]);

  window.Curriculum = { items, nextUp, statusOf, TRACKS };

  async function sync() { if (await seed()) h.render(); }
  LA.onReady(() => { sync(); });
})();
