// תוכן שניתן לעריכה, טופס פניות, וטעינה של אזור הניהול.
// כל טקסט באתר שמסומן ב-data-edit, כל תמונה שמסומנת ב-data-edit-img וכל תגית meta שמסומנת ב-data-edit-meta
// אפשר לשנות מאזור הניהול. התוכן המקורי כתוב בדף עצמו, כך שהאתר עובד גם בלי חיבור.
(function () {
  const CFG = window.SITE_CONFIG || {};
  const LIVE = Boolean(CFG.supabaseUrl && CFG.supabaseKey);
  const STORE = { content: 'tzomet-content', leads: 'tzomet-leads', seeded: 'tzomet-seeded', events: 'tzomet-events' };
  const THEME_VARS = { 'theme.ink': '--ink', 'theme.blue': '--blue', 'theme.yellow': '--yellow', 'theme.teal': '--teal' };

  const readJSON = (key, fallback) => {
    try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; }
  };
  const writeJSON = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  };

  // טלפונים: "050-123-4567" הופך ל-972501234567
  const digits = s => String(s || '').replace(/\D/g, '');
  const intl = s => {
    let d = digits(s);
    if (d.startsWith('972')) return d;
    if (d.startsWith('0')) d = d.slice(1);
    return '972' + d;
  };

  const defaults = {};
  const state = {};
  const sel = (attr, key) => document.querySelectorAll(`[${attr}="${CSS.escape(key)}"]`);
  const inAdmin = el => Boolean(el.closest('.adm'));

  // שומרים את התוכן המקורי של הדף, לפני כל שינוי
  function collectDefaults() {
    document.querySelectorAll('[data-edit]').forEach(el => {
      const k = el.dataset.edit;
      if (k in defaults || inAdmin(el)) return;
      defaults[k] = el.dataset.type === 'list'
        ? [...el.children].map(li => li.textContent.trim()).join(', ')
        : (el.dataset.tpl ?? el.textContent.trim());
    });
    document.querySelectorAll('[data-edit-meta]').forEach(el => {
      defaults[el.dataset.editMeta] = el.getAttribute('content') || '';
    });
    document.querySelectorAll('[data-edit-img]').forEach(el => {
      const k = el.dataset.editImg;
      if (!(k in defaults)) defaults[k] = el.getAttribute('src') || '';
    });
    const css = getComputedStyle(document.documentElement);
    for (const [k, v] of Object.entries(THEME_VARS)) defaults[k] = css.getPropertyValue(v).trim();
  }

  const current = k => (k in state ? state[k] : defaults[k]);

  // מספרים מתעדכנים (לשונית "מספרים" באזור הניהול). {{patur}} הופך לערך העדכני
  const T = window.TZOMET || { FACTS: [], fill: s => s };
  const factDefaults = Object.fromEntries(T.FACTS.map(f => [f.key, f.value]));
  const fact = k => { const v = current('fact.' + k); return v !== undefined && v !== '' ? v : factDefaults[k]; };
  const fillFacts = s => T.fill(s, fact);
  // אחרי שינוי מספר, מרעננים כל טקסט שמשתמש בו
  function refreshTemplates() {
    document.querySelectorAll('[data-tpl]').forEach(el => {
      if (inAdmin(el)) return;
      el.textContent = fillFacts(current(el.dataset.edit) ?? el.dataset.tpl);
    });
    document.dispatchEvent(new CustomEvent('lazy:change'));
  }
  const safeImage = v => v === '' || /^(https:\/\/|data:image\/|assets\/)/.test(v);

  // מחילים שינויים על הדף
  function apply(map) {
    for (const [k, raw] of Object.entries(map || {})) {
      const v = raw ?? defaults[k] ?? '';
      if (k in THEME_VARS) {
        if (/^#[0-9a-f]{3,8}$/i.test(v)) document.documentElement.style.setProperty(THEME_VARS[k], v);
        continue;
      }
      sel('data-edit', k).forEach(el => {
        if (inAdmin(el)) return;
        if (el.dataset.type === 'list') {
          el.replaceChildren(...String(v).split(',').map(s => s.trim()).filter(Boolean).map(t => {
            const li = document.createElement('li');
            li.textContent = t;
            return li;
          }));
        } else {
          el.textContent = el.dataset.tpl !== undefined ? fillFacts(v) : v;
        }
      });
      sel('data-edit-meta', k).forEach(el => el.setAttribute('content', v));
      sel('data-edit-img', k).forEach(el => {
        if (!safeImage(v)) return;
        if (v) { el.src = v; el.hidden = false; } else { el.removeAttribute('src'); el.hidden = el.classList.contains('logo__img'); }
        const logo = el.closest('.logo');
        if (logo && el.classList.contains('logo__img')) logo.classList.toggle('logo--has-img', Boolean(v));
      });
    }
    if (Object.keys(map || {}).some(k => k.startsWith('fact.') || k.startsWith('partner.'))) refreshTemplates();
    // קישורי טלפון ווואטסאפ נבנים מהמספרים שבתוכן
    const phone = current('contact.phone');
    const wa = current('contact.whatsapp') || phone;
    const msg = current('contact.wa_message');
    document.querySelectorAll('[data-edit-tel]').forEach(a => { a.href = 'tel:+' + intl(phone); });
    document.querySelectorAll('[data-edit-wa]').forEach(a => {
      a.href = 'https://wa.me/' + intl(wa) + (msg ? '?text=' + encodeURIComponent(msg) : '');
    });
  }

  // שינוי זמני לתצוגה (מאזור הניהול), לפני שמירה
  function preview(key, value) {
    if (value === null) delete state[key]; else state[key] = value;
    apply({ [key]: value });
  }

  // ---------- שמירה: Supabase או מצב הדגמה ----------
  const headers = () => ({ apikey: CFG.supabaseKey, 'Content-Type': 'application/json' });

  async function loadContent() {
    if (!LIVE) return readJSON(STORE.content, {});
    const res = await fetch(`${CFG.supabaseUrl}/rest/v1/tz_site_content?select=key,value`, { headers: headers(), signal: AbortSignal.timeout(10000) });
    if (!res.ok) throw new Error('content ' + res.status);
    const rows = await res.json();
    return Object.fromEntries(rows.map(r => [r.key, r.value]));
  }

  async function addLead(lead) {
    if (!LIVE) {
      const leads = readJSON(STORE.leads, []);
      leads.unshift({ id: String(Date.now()), created_at: new Date().toISOString(), status: 'חדש', ...lead });
      if (!writeJSON(STORE.leads, leads)) throw new Error('storage');
      return;
    }
    const res = await fetch(`${CFG.supabaseUrl}/rest/v1/tz_leads`, {
      method: 'POST',
      headers: { ...headers(), Prefer: 'return=minimal' },
      body: JSON.stringify(lead)
    });
    if (!res.ok) throw new Error('lead ' + res.status);
  }

  // ---------- ספירה: שאלונים שהושלמו, לחיצות על שותפים, פניות ----------
  async function addEvent(kind, topic, partner) {
    const ev = { kind, topic: topic || null, partner: partner || null };
    try {
      if (!LIVE) {
        const list = readJSON(STORE.events, []);
        list.push({ ...ev, created_at: new Date().toISOString() });
        writeJSON(STORE.events, list.slice(-5000));
        return;
      }
      await fetch(`${CFG.supabaseUrl}/rest/v1/tz_events`, {
        method: 'POST', keepalive: true,
        headers: { ...headers(), Prefer: 'return=minimal' },
        body: JSON.stringify(ev)
      });
    } catch { /* ספירה לא עוצרת את האתר */ }
  }

  // שליחת פנייה: בענן נשמרת באזור הניהול. בלי ענן (או אם נכשל) נפתח וואטסאפ אליך עם כל הפרטים
  function waLink(text) {
    const wa = current('contact.whatsapp') || current('contact.phone') || '';
    return 'https://wa.me/' + intl(wa) + '?text=' + encodeURIComponent(text);
  }
  async function sendLead(lead, waText) {
    let saved = false;
    try { await addLead(lead); saved = LIVE; } catch { saved = false; }
    return saved;
  }

  // ---------- טופס הפניות ----------
  function setupForm() {
    const form = document.getElementById('lead-form');
    if (!form) return;
    const field = n => form.querySelector(`[name="${n}"]`);
    const msg = form.querySelector('.lead__msg');
    const button = form.querySelector('.lead__submit');
    const say = (text, bad) => { msg.textContent = text; msg.classList.toggle('lead__msg--bad', Boolean(bad)); };

    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (field('company').value) return; // מלכודת לרובוטים
      const name = field('name').value.trim();
      const phone = field('phone').value.trim();
      if (!name) { say('איך קוראים לך?', true); field('name').focus(); return; }
      if (digits(phone).length < 9) { say('חסר מספר טלפון תקין', true); field('phone').focus(); return; }
      if (field('consent') && !field('consent').checked) { say('צריך לסמן את האישור', true); field('consent').focus(); return; }
      const lead = {
        name: name.slice(0, 80),
        phone: phone.slice(0, 20),
        service: field('service').value.slice(0, 60) || null,
        message: field('message').value.trim().slice(0, 1000) || null
      };
      button.disabled = true;
      say('שולח...');
      try {
        const waText = `היי, השארתי פרטים באתר הצומת הכלכלית\nשם: ${lead.name}\nטלפון: ${lead.phone}\nנושא: ${lead.service || ''}${lead.message ? '\n' + lead.message : ''}`;
        const saved = await sendLead(lead, waText);
        addEvent('lead', 'general', null);
        form.querySelectorAll('.lead__field, .lead__consent, .lead__submit, .lead__msg').forEach(el => { el.hidden = true; });
        const done = form.querySelector('.lead__done');
        done.hidden = false;
        if (!saved) {
          // בלי ענן: הפנייה נשלחת בוואטסאפ, בלחיצה של המבקר
          done.textContent = 'עוד צעד אחד: ';
          const a = document.createElement('a');
          a.className = 'btn btn--wa';
          a.href = waLink(waText);
          a.target = '_blank';
          a.rel = 'noopener';
          a.textContent = 'שלחו את הפנייה בוואטסאפ';
          done.append(a);
        }
      } catch {
        button.disabled = false;
        say('משהו השתבש. אפשר להתקשר או לשלוח וואטסאפ, ונחזור אליכם.', true);
      }
    });
  }

  // ---------- טעינה ----------
  async function init() {
    collectDefaults();
    // באתר מחובר: האתר מוצג מיד עם התוכן המקורי, והשינויים מהענן מוחלים כשהם מגיעים
    const loading = loadContent().then(map => { Object.assign(state, map); apply(state); refreshTemplates(); }).catch(() => { /* נשארים עם התוכן המקורי */ });
    if (!LIVE) await loading;
    apply(state);
    refreshTemplates();
    setupForm();
    window.LazySite.ready = true;
    document.dispatchEvent(new CustomEvent('lazy:ready'));
    if (LIVE) await loading;

    if (new URLSearchParams(location.search).has('admin')) {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'admin/admin.css?v=' + Date.now().toString(36).slice(0, 5);
      document.head.append(css);
      const js = document.createElement('script');
      js.src = 'admin/admin.js?v=' + Date.now().toString(36).slice(0, 5);
      document.body.append(js);
    }
  }

  window.LazySite = {
    CFG, LIVE, STORE, THEME_VARS, defaults, state, current, apply, preview, intl, digits,
    fact, fillFacts, addEvent, sendLead, waLink, ready: false,
    demo: {
      getContent: () => readJSON(STORE.content, {}),
      setContent: c => writeJSON(STORE.content, c),
      getLeads: () => readJSON(STORE.leads, []),
      setLeads: l => writeJSON(STORE.leads, l),
      isSeeded: () => readJSON(STORE.seeded, false),
      markSeeded: () => writeJSON(STORE.seeded, true),
      getEvents: () => readJSON(STORE.events, []),
      setEvents: e => writeJSON(STORE.events, e)
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
