// תוכן שניתן לעריכה, טופס פניות, וטעינה של אזור הניהול.
// כל טקסט באתר שמסומן ב-data-edit, כל תמונה שמסומנת ב-data-edit-img וכל תגית meta שמסומנת ב-data-edit-meta
// אפשר לשנות מאזור הניהול. התוכן המקורי כתוב בדף עצמו, כך שהאתר עובד גם בלי חיבור.
(function () {
  const CFG = window.SITE_CONFIG || {};
  const LIVE = Boolean(CFG.supabaseUrl && CFG.supabaseKey);
  const STORE = { content: 'emuna-omen-content', leads: 'emuna-omen-leads', seeded: 'emuna-omen-seeded' };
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

  const DRAFT = Boolean(CFG.draft) && !/^(localhost|127\.0\.0\.1|)$/.test(location.hostname);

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
        : el.textContent.trim();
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
  const safeImage = v => v === '' || /^(https:\/\/|data:image\/|assets\/)/.test(v);

  // ---------- טופס ההזמנה: הספרים, האיסוף והסכום נבנים מהתוכן ----------
  const PACKS = ['p1', 'p2', 'p3', 'p4', 'p5'];
  const amount = k => Number((String(current(k) || '').match(/\d+(\.\d+)?/) || [0])[0]);
  const form = () => document.getElementById('lead-form');
  const part = n => form().querySelector(`[name="${n}"]`);
  // דף התשלום של יו-פיי נפתח על הסכום של ההזמנה, בלי שהקונה מקליד סכום.
  // בכתובת אין פרטים של הקונה, רק מספר הזמנה, מה הוזמן והסכום.
  const payLink = (sum, details) => {
    const account = String(current('pay.account') || '').trim();
    if (!account || !(sum > 0)) return '';
    return 'https://app.upay.co.il/API6/clientsecure/redirectpage.php?' + new URLSearchParams({
      email: account, amount: sum, currency: 'NIS', paymentdetails: details,
      maxpayments: 1, commissionreduction: 1, livesystem: 1, refername: 'UPAY', lang: 'HE'
    });
  };

  function fillOrder() {
    if (!form()) return;
    const fill = (select, items) => {
      const keep = select.value;
      select.replaceChildren(...items.map(([v, t]) => new Option(t, v)));
      if (items.some(([v]) => v === keep)) select.value = keep;
    };
    fill(part('pack'), PACKS.filter(p => String(current(p + '.name') || '').trim()).map(p => [p, `${current(p + '.name')}, ${current(p + '.price')}`])
      .concat(String(current('support.name') || '').trim() ? [['support', current('support.name')]] : []));
    const places = String(current('ship.places') || '').split(',').map(s => s.trim()).filter(Boolean);
    fill(part('ship'), [...places.map(p => ['איסוף עצמי: ' + p, 'איסוף עצמי: ' + p]), ['delivery', `משלוח לנקודת איסוף, ${current('ship.price')}`]]);
    updateTotal();
  }

  const quantity = () => Math.min(99, Math.max(1, Math.floor(Number(part('qty').value)) || 1));
  // תמיכה: סכום חופשי, בלי כמות ובלי איסוף או משלוח
  const isSupport = () => part('pack').value === 'support';
  const supportSum = () => Math.min(100000, Math.max(0, Math.floor(Number(part('sum').value)) || 0));
  const total = () => isSupport() ? supportSum() : amount(part('pack').value + '.price') * quantity() + (part('ship').value === 'delivery' ? amount('ship.price') : 0);
  function updateTotal() {
    const s = isSupport();
    form().querySelector('.lead__qty').hidden = s;
    form().querySelector('.lead__qty').parentElement.classList.toggle('lead__row--one', s);
    form().querySelector('[data-sum]').hidden = !s;
    form().querySelector('.lead__submit span').textContent = s ? 'שליחה' : current('form.button');
    form().querySelector('[data-ship]').hidden = s;
    form().querySelector('[data-addr]').hidden = s || part('ship').value !== 'delivery';
    form().querySelector('.lead__total').textContent = s && !total() ? '' : `סך הכול: ${total()} ₪`;
  }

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
          el.textContent = v;
        }
      });
      sel('data-edit-meta', k).forEach(el => el.setAttribute('content', v));
      sel('data-edit-img', k).forEach(el => {
        if (!safeImage(v)) return;
        if (v) { el.src = v; el.hidden = false; } else { el.removeAttribute('src'); el.hidden = true; }
        const logo = el.closest('.logo');
        if (logo && el.classList.contains('logo__img')) logo.classList.toggle('logo--has-img', Boolean(v));
      });
    }
    // חלקים שמופיעים רק כשיש להם תוכן: מחיר, תשלום, וואטסאפ וטלפון
    const filled = k => Boolean(String(current(k) || '').trim());
    document.querySelectorAll('[data-show-if]').forEach(el => { el.hidden = !filled(el.dataset.showIf); });
    document.querySelectorAll('[data-hide-if]').forEach(el => { el.hidden = filled(el.dataset.hideIf); });
    fillOrder();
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
    const res = await fetch(`${CFG.supabaseUrl}/rest/v1/eo_site_content?select=key,value`, { headers: headers(), signal: AbortSignal.timeout(10000) });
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
    const res = await fetch(`${CFG.supabaseUrl}/rest/v1/eo_leads`, {
      method: 'POST',
      headers: { ...headers(), Prefer: 'return=minimal' },
      body: JSON.stringify(lead)
    });
    if (!res.ok) throw new Error('lead ' + res.status);
  }

  // ---------- טופס הפניות ----------
  function setupForm() {
    const form = document.getElementById('lead-form');
    if (!form) return;
    fillOrder();
    form.addEventListener('input', updateTotal);
    document.querySelectorAll('[data-pick]').forEach(a => a.addEventListener('click', () => { part('pack').value = a.dataset.pick === 'support' ? 'support' : 'p' + a.dataset.pick; updateTotal(); }));
    if (DRAFT) {
      form.addEventListener('submit', e => e.preventDefault());
      form.querySelectorAll('input:not([name=qty], [name=sum]), textarea').forEach(el => { el.disabled = true; });
      form.querySelector('.lead__submit').hidden = true;
      form.querySelector('.lead__closed').hidden = false;
      form.querySelector('.lead__privacy').hidden = true;
      return;
    }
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
      const support = isSupport();
      if (support && !total()) { say('באיזה סכום לתמוך?', true); field('sum').focus(); return; }
      const delivery = !support && field('ship').value === 'delivery';
      const email = field('email').value.trim();
      const street = field('street').value.trim();
      const city = field('city').value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('חסרה כתובת מייל תקינה', true); field('email').focus(); return; }
      if (!street) { say('חסרים רחוב ומספר בית', true); field('street').focus(); return; }
      if (!city) { say('חסרה עיר', true); field('city').focus(); return; }
      const number = String(1000 + Math.floor(Math.random() * 9000));
      const item = (support ? String(current('support.name')) : `${quantity()} × ${current(field('pack').value + '.name')}`).slice(0, 60);
      const lead = {
        order_no: number,
        name: name.slice(0, 80),
        phone: phone.slice(0, 20),
        email: email.slice(0, 120),
        street: street.slice(0, 100),
        city: city.slice(0, 60),
        service: item,
        dest: support ? '' : (delivery ? 'משלוח' : field('ship').value.replace('איסוף עצמי: ', '')).slice(0, 60),
        amount: total(),
        message: field('message').value.trim().slice(0, 1000)
      };
      button.disabled = true;
      say('שולח...');
      try {
        await addLead(lead);
        form.querySelectorAll('.lead__row, .lead__field, .lead__hint, .lead__submit, .lead__msg, .lead__privacy').forEach(el => { el.hidden = true; });
        form.querySelector(support ? '.lead__done--support' : '.lead__done').hidden = false;
        const pay = form.querySelector('.lead__pay');
        const link = payLink(total(), `הזמנה ${number}: ${item}${delivery ? ' + משלוח' : ''}`);
        if (link) { pay.href = link; pay.hidden = false; form.querySelector('.lead__payhint').hidden = false; }
      } catch {
        button.disabled = false;
        say('הפרטים לא נשלחו. בדקו את החיבור לאינטרנט ונסו שוב.', true);
      }
    });
  }

  // ---------- טעינה ----------
  async function init() {
    collectDefaults();
    // הטופס מוכן מיד, עוד לפני שהתוכן מגיע מהענן, כדי שהזמנה לא תלך לאיבוד ברשת איטית
    setupForm();
    try { Object.assign(state, await loadContent()); } catch { /* נשארים עם התוכן המקורי */ }
    apply(state);

    // הכניסה לניהול היא רק בקישור האישי, אז הקונים לא צריכים לראות קישור אליה
    if (DRAFT || LIVE) document.querySelectorAll('.admin-link').forEach(el => { el.hidden = true; });
    if (DRAFT) {
      // בטיוטה אפשר להיכנס לניהול רק בקישור האישי, אחרי שיש חיבור לענן
      if (!LIVE) return;
    }
    if (new URLSearchParams(location.search).has('admin')) {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'admin/admin.css?v=14';
      document.head.append(css);
      const js = document.createElement('script');
      js.src = 'admin/admin.js?v=14';
      document.body.append(js);
    }
  }

  window.LazySite = {
    CFG, LIVE, STORE, THEME_VARS, defaults, state, current, apply, preview, intl, digits,
    demo: {
      getContent: () => readJSON(STORE.content, {}),
      setContent: c => writeJSON(STORE.content, c),
      getLeads: () => readJSON(STORE.leads, []),
      setLeads: l => writeJSON(STORE.leads, l),
      isSeeded: () => readJSON(STORE.seeded, false),
      markSeeded: () => writeJSON(STORE.seeded, true)
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
