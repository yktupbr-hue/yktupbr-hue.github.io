// הצומת הכלכלית: השאלון, התוצאה, כרטיסי השותפים וחלון "שיחזרו אליי".
// התוכן של השאלונים נמצא ב-data.js. שמות וקישורים של שותפים נערכים מאזור הניהול.
(function () {
  const T = window.TZOMET;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICON = {
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    arrow: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    wa: '<path d="M4 12a8 8 0 1 1 3.3 6.5L4 20l1.3-3.5A7.9 7.9 0 0 1 4 12z"/>',
    out: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    redo: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5"/>',
    phone: '<path d="M5 4h3l1.5 4.5-2 1.2a11 11 0 0 0 6.8 6.8l1.2-2L20 16v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>'
  };
  const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;
  const S = () => window.LazySite;
  const fill = s => (S() ? S().fillFacts(s) : T.fill(s, k => (T.FACTS.find(f => f.key === k) || {}).value));

  // ---------- שותפים: ערכים מאזור הניהול, עם ברירת מחדל מ-data.js ----------
  function partner(id) {
    const base = T.PARTNERS.find(p => p.id === id);
    const get = f => { const v = S() && S().current(`partner.${id}.${f}`); return v === undefined || v === null ? '' : String(v).trim(); };
    const mode = get('mode') || base.mode;
    const url = get('url');
    return {
      id,
      role: get('role') || base.role,
      name: get('name'),
      desc: get('desc') || base.why,
      url: /^https:\/\//.test(url) ? url : '',
      mode,
      cta: get('cta'),
      off: get('hidden') === 'כן'
    };
  }

  // ---------- הופעה בגלילה ----------
  function reveal(root = document) {
    const items = root.querySelectorAll('.rv:not(.in)');
    if (!('IntersectionObserver' in window)) { items.forEach(el => el.classList.add('in')); return; }
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
    items.forEach(el => io.observe(el));
  }

  // ---------- השאלון ----------
  function setupQuiz() {
    const box = document.querySelector('.quiz[data-topic]');
    if (!box) return;
    const topicId = box.dataset.topic;
    const topic = T.TOPICS[topicId];
    const qs = topic.questions;
    const answers = {};
    let i = 0;
    let result = null;

    const labelOf = (q, v) => (q.options.find(o => o.v === v) || {}).t || v;

    function drawQuestion() {
      result = null;
      const q = qs[i];
      const chosen = answers[q.id];
      box.innerHTML = `
        <div class="quiz__step">
          <div class="quiz__top">
            <span>שאלה ${i + 1} מתוך ${qs.length}</span>
            ${i > 0 ? `<button class="quiz__back" type="button" data-back>${icon('arrow')}חזרה</button>` : ''}
          </div>
          <div class="quiz__bar" role="progressbar" aria-valuemin="0" aria-valuemax="${qs.length}" aria-valuenow="${i}"><i style="width:${(i / qs.length) * 100}%"></i></div>
          <h2 class="quiz__q" tabindex="-1">${esc(fill(q.q))}</h2>
          ${q.hint ? `<p class="quiz__hint">${esc(fill(q.hint))}</p>` : ''}
          <div class="quiz__opts" role="group" aria-label="${esc(fill(q.q))}">
            ${q.options.map(o => {
              const on = q.multi ? (chosen || []).includes(o.v) : chosen === o.v;
              return `<button class="opt ${q.multi ? 'opt--multi' : ''}" type="button" data-v="${esc(o.v)}" aria-pressed="${on}"><span class="opt__mark">${icon('check')}</span>${esc(fill(o.t))}</button>`;
            }).join('')}
          </div>
          ${q.multi ? `<button class="btn btn--gold btn--lg quiz__next" type="button" data-next ${(chosen || []).length ? '' : 'disabled'}>המשך${icon('arrow')}</button>` : ''}
        </div>`;
    }

    function next() {
      if (i < qs.length - 1) { i++; drawQuestion(); focusQ(); }
      else drawResult();
    }
    const focusQ = () => {
      const h = box.querySelector('.quiz__q');
      if (h) h.focus({ preventScroll: true });
      const top = box.getBoundingClientRect().top;
      if (top < 70 || top > innerHeight * .6) box.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    };

    function summaryText() {
      return qs.map(q => {
        const a = answers[q.id];
        const val = Array.isArray(a) ? a.map(v => labelOf(q, v)).join(', ') : labelOf(q, a);
        return `${fill(q.q)} ${fill(val)}`;
      }).join('\n');
    }

    function drawResult() {
      result = topic.build(answers);
      const steps = result.steps;
      const list = [...new Set(result.partners)].map(partner).filter(p => !p.off);
      box.innerHTML = `
        <div class="quiz__step res">
          <span class="res__badge">${icon('check')}התוכנית שלך מוכנה</span>
          <h2 class="res__title" tabindex="-1">מה עושים עכשיו</h2>
          <p class="res__sum">${esc(fill(result.summary))}</p>
          <ol class="res__steps">
            ${steps.map(s => `<li class="res__step"><div><h4>${esc(fill(s.t))}</h4><p>${esc(fill(s.d))}</p></div></li>`).join('')}
          </ol>
          ${list.length ? `
          <h3 class="res__h">למי לפנות</h3>
          <p class="res__hsub">רק אם צריך. בחר, ונחבר אותך.</p>
          <div class="partners">${list.map(partnerCard).join('')}</div>` : ''}
          <div class="res__actions">
            <a class="btn btn--wa" data-save href="#" target="_blank" rel="noopener">${icon('wa')}שמרו לי את הצעדים בוואטסאפ</a>
            <button class="btn btn--outline" type="button" data-restart>${icon('redo')}להתחיל מחדש</button>
          </div>
          <p class="res__note">מידע כללי שמבוסס על התשובות שלך בלבד, ולא ייעוץ אישי. המספרים מתעדכנים מדי תקופה, וכדאי לוודא אותם לפני החלטה.</p>
        </div>`;
      // הצעדים נשלחים אלינו בוואטסאפ, כך שהם נשמרים אצלך בשיחה ואנחנו יכולים לשלוח תזכורות
      const stepsText = steps.map((s, n) => `${n + 1}. ${fill(s.t)}: ${fill(s.d)}`).join('\n');
      box.querySelector('[data-save]').href = S()
        ? S().waLink(`היי, אשמח לשמור את הצעדים שקיבלתי באתר (${topic.name}), ולקבל תזכורות כשמשהו משתנה:\n\n${stepsText}`)
        : '#';
      const h = box.querySelector('.res__title');
      h.focus({ preventScroll: true });
      box.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      if (S()) S().addEvent('quiz', topicId, null);
    }

    function partnerCard(p) {
      const named = Boolean(p.name);
      const isLink = p.mode === 'link' && p.url;
      const btn = isLink
        ? `<a class="btn btn--gold" href="${esc(p.url)}" target="_blank" rel="sponsored noopener" data-click="${p.id}">${esc(p.cta || 'למעבר לאתר')}${icon('out')}</a>`
        : `<button class="btn btn--ink" type="button" data-ask="${p.id}">${icon('phone')}${esc(p.cta || 'אני רוצה שיחזרו אליי')}</button>`;
      return `<article class="partner">
        <span class="partner__role">${esc(p.role)}</span>
        <span class="partner__name ${named ? '' : 'partner__name--soon'}">${esc(named ? p.name : 'שותף מומלץ, בקרוב')}</span>
        <p class="partner__desc">${esc(fill(p.desc))}</p>
        <div class="partner__foot">${btn}${named ? '<span class="partner__ad">שותף · ייתכן שנקבל עמלה</span>' : ''}</div>
      </article>`;
    }

    box.addEventListener('click', e => {
      const opt = e.target.closest('.opt');
      if (opt) {
        const q = qs[i];
        if (q.multi) {
          let cur = answers[q.id] || [];
          const v = opt.dataset.v;
          if (v === 'none') cur = cur.includes('none') ? [] : ['none'];
          else { cur = cur.filter(x => x !== 'none'); cur = cur.includes(v) ? cur.filter(x => x !== v) : [...cur, v]; }
          answers[q.id] = cur;
          drawQuestion();
          box.querySelector(`.opt[data-v="${CSS.escape(v)}"]`)?.focus();
        } else {
          answers[q.id] = opt.dataset.v;
          box.querySelectorAll('.opt').forEach(b => b.setAttribute('aria-pressed', String(b === opt)));
          setTimeout(next, 180);
        }
        return;
      }
      if (e.target.closest('[data-next]')) { next(); return; }
      if (e.target.closest('[data-back]')) { i = Math.max(0, i - 1); drawQuestion(); focusQ(); return; }
      if (e.target.closest('[data-restart]')) { for (const k in answers) delete answers[k]; i = 0; drawQuestion(); focusQ(); return; }
      const click = e.target.closest('[data-click]');
      if (click && S()) { S().addEvent('click', topicId, click.dataset.click); return; }
      const ask = e.target.closest('[data-ask]');
      if (ask) openAsk(partner(ask.dataset.ask), topic, summaryText());
    });

    // שינוי באזור הניהול (שותף או מספר) מצייר מחדש
    document.addEventListener('lazy:change', () => { if (result) drawResult(); else drawQuestion(); });
    drawQuestion();
  }

  // ---------- חלון "שיחזרו אליי" ----------
  let askCtx = null;
  function openAsk(p, topic, summary) {
    const dlg = document.getElementById('ask');
    if (!dlg) return;
    askCtx = { p, topic, summary };
    const form = dlg.querySelector('form');
    form.hidden = false;
    form.reset();
    form.querySelector('.lead__msg').textContent = '';
    form.querySelector('.ask__submit').disabled = false;
    dlg.querySelector('.ask__done').hidden = true;
    dlg.querySelector('[data-ask-role]').textContent = p.name ? `${p.role} · ${p.name}` : p.role;
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
    setTimeout(() => form.querySelector('[name="name"]').focus(), 30);
  }

  function setupAsk() {
    const dlg = document.getElementById('ask');
    if (!dlg) return;
    const form = dlg.querySelector('form');
    const msg = form.querySelector('.lead__msg');
    const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('lead__msg--bad', Boolean(bad)); };
    const close = () => { if (dlg.open) dlg.close(); };
    dlg.addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target === dlg) close(); });

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!askCtx || !S()) return;
      if (form.company.value) return; // מלכודת לרובוטים
      const name = form.name.value.trim();
      const phone = form.phone.value.trim();
      if (!name) { say('איך קוראים לך?', true); form.name.focus(); return; }
      if (S().digits(phone).length < 9) { say('חסר מספר טלפון תקין', true); form.phone.focus(); return; }
      if (!form.consent.checked) { say('צריך לסמן את האישור', true); form.consent.focus(); return; }
      const { p, topic, summary } = askCtx;
      const note = form.note.value.trim();
      const lead = {
        name: name.slice(0, 80),
        phone: phone.slice(0, 20),
        service: `${p.role} · ${topic.name}`.slice(0, 60),
        message: (summary + (note ? `\nהערה: ${note}` : '')).slice(0, 1000)
      };
      const waText = `היי, אשמח שיחזרו אליי מהצומת הכלכלית\nצריך: ${p.role}${p.name ? ' (' + p.name + ')' : ''}\nשם: ${name}\nטלפון: ${phone}\n\nהתשובות שלי:\n${lead.message}`;
      form.querySelector('.ask__submit').disabled = true;
      say('שולח...');
      const saved = await S().sendLead(lead, waText);
      S().addEvent('lead', Object.keys(T.TOPICS).find(k => T.TOPICS[k] === topic), p.id);
      form.hidden = true;
      const done = dlg.querySelector('.ask__done');
      done.hidden = false;
      // אם הפנייה נשמרה בענן, וואטסאפ הוא רק תוספת. אם לא, הוואטסאפ כבר נפתח
      const extra = done.querySelector('[data-ask-wa]');
      extra.hidden = false;
      extra.href = S().waLink(waText);
      extra.lastChild.textContent = saved ? 'רוצה לזרז? שלחו גם בוואטסאפ' : 'שלחו את הפנייה בוואטסאפ';
      done.querySelector('h3').textContent = saved ? 'קיבלנו!' : 'עוד צעד אחד';
      done.querySelector('p').textContent = saved ? 'נחזור אליך בקרוב.' : 'לחץ על הכפתור, ואז "שליחה" בוואטסאפ. ההודעה כבר מוכנה עם כל הפרטים.';
    });
  }

  // ---------- תפריט: מסמן את העמוד הנוכחי ----------
  function markNav() {
    const file = location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.nav__links a').forEach(a => { if (a.getAttribute('href') === file) a.setAttribute('aria-current', 'page'); });
  }

  // ---------- עצירת האנימציה למי שביקש פחות תנועה ----------
  function calm() {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('svg.hero__art').forEach(svg => { try { svg.pauseAnimations(); } catch { /* */ } });
  }

  function start() {
    reveal();
    markNav();
    calm();
    setupAsk();
    if (S() && S().ready) setupQuiz();
    else document.addEventListener('lazy:ready', setupQuiz, { once: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
