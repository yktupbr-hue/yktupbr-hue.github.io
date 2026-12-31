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
  const BOOKS = ['p1', 'p4', 'p5']; // שמות, בראשית, המלחמה ופורים
  // מה נבחר כשלוחצים על כפתור ליד מחיר: כמות מכל ספר
  const PICKS = { 1: [1, 0, 0], 2: [1, 1, 0], 3: [1, 1, 1], 4: [0, 1, 0], 5: [0, 0, 1] };
  const amount = k => Number((String(current(k) || '').match(/\d+(\.\d+)?/) || [0])[0]);
  const form = () => document.getElementById('lead-form');
  const part = n => form().querySelector(`[name="${n}"]`);
  // דף התשלום של יו-פיי נפתח על הסכום של ההזמנה, בלי שהקונה מקליד סכום.
  // בכתובת אין פרטים של הקונה, רק מספר הזמנה, מה הוזמן והסכום.
  // t הוא מזהה סודי של ההזמנה: לפיו יו-פיי מדווח לענן שהתשלום עבר (ipnurl), ולפיו הקונה שחוזר רואה אישור (returnurl).
  const payLink = (sum, details, t) => {
    const account = String(current('pay.account') || '').trim();
    if (!account || !(sum > 0)) return '';
    return 'https://app.upay.co.il/API6/clientsecure/redirectpage.php?' + new URLSearchParams({
      email: account, amount: sum, currency: 'NIS', paymentdetails: details,
      maxpayments: 1, commissionreduction: 1, livesystem: 1, refername: 'UPAY', lang: 'HE',
      ...(LIVE && t ? { returnurl: `${location.origin}${location.pathname}?order=${t}`, ipnurl: `${CFG.supabaseUrl}/functions/v1/emuna-pay?t=${t}` } : {})
    });
  };

  function fillOrder() {
    if (!form()) return;
    const fill = (select, items) => {
      const keep = select.value;
      select.replaceChildren(...items.map(([v, t]) => new Option(t, v)));
      if (items.some(([v]) => v === keep)) select.value = keep;
    };
    const box = form().querySelector('.lead__books');
    if (!box.querySelector('.lead__book')) {
      BOOKS.forEach((p, i) => {
        const row = document.createElement('div');
        row.className = 'lead__book';
        row.innerHTML = `<span></span><button type="button" data-step="-1">−</button><input type="number" inputmode="numeric" min="0" max="99" value="${i ? 0 : 1}" data-book="${p}"><button type="button" data-step="1">+</button>`;
        row.addEventListener('click', e => {
          const step = Number(e.target.dataset.step);
          if (step) { setCount(p, count(p) + step); updateTotal(); }
        });
        box.append(row);
      });
    }
    box.querySelectorAll('.lead__book').forEach((row, i) => {
      const name = String(current(BOOKS[i] + '.name') || '').trim();
      row.hidden = !name;
      row.firstChild.textContent = `${name}: ${current(BOOKS[i] + '.price')}` + (i === 0 && amount('p1.full') > amount('p1.price') ? `, במקום ${amount('p1.full')} ₪` : '');
      row.querySelector('input').setAttribute('aria-label', `כמות, ${name}`);
      row.querySelector('[data-step="1"]').setAttribute('aria-label', `עוד אחד, ${name}`);
      row.querySelector('[data-step="-1"]').setAttribute('aria-label', `אחד פחות, ${name}`);
    });
    form().querySelector('[data-support-kind]').parentElement.hidden = !String(current('support.name') || '').trim();
    const places = String(current('ship.places') || '').split(',').map(s => s.trim()).filter(Boolean);
    fill(part('ship'), [...places.map(p => ['איסוף עצמי: ' + p, 'איסוף עצמי: ' + p]), ['delivery', `משלוח של צ'יטה: תוספת ${current('ship.price')}`]]);
    updateTotal();
  }

  const bookInput = p => form().querySelector(`[data-book="${p}"]`);
  const count = p => Math.min(99, Math.max(0, Math.floor(Number(bookInput(p).value)) || 0));
  const setCount = (p, n) => { bookInput(p).value = Math.min(99, Math.max(0, n)); };
  // המחיר הזול ביותר לכמויות שנבחרו: שלישיות, זוגות של שמות ובראשית, והשאר בודדים
  function booksPrice() {
    const [s, b, w] = BOOKS.map(count);
    const [ps, pb, pw] = BOOKS.map(p => amount(p + '.price'));
    // full: המחיר הרגיל, לפני המבצע
    const full = s * Math.max(ps, amount('p1.full')) + b * pb + w * pw;
    let best = s * ps + b * pb + w * pw;
    for (let three = 0; three <= Math.min(s, b, w); three++) {
      for (const two of [0, Math.min(s, b) - three]) {
        best = Math.min(best, three * amount('p3.price') + two * amount('p2.price') + (s - three - two) * ps + (b - three - two) * pb + (w - three) * pw);
      }
    }
    return { full, best };
  }
  // תמיכה: סכום חופשי, בלי ספרים ובלי איסוף או משלוח
  const isSupport = () => form().querySelector('[name="kind"]:checked').value === 'support';
  const isDelivery = () => !isSupport() && part('ship').value === 'delivery';
  const supportSum = () => Math.min(100000, Math.max(0, Math.floor(Number(part('sum').value)) || 0));
  const bookCount = () => BOOKS.reduce((n, p) => n + count(p), 0);
  const total = () => isSupport() ? supportSum() : bookCount() ? booksPrice().best + (isDelivery() ? amount('ship.price') : 0) : 0;
  const itemText = () => isSupport() ? String(current('support.name'))
    : BOOKS.filter(count).map(p => `${count(p)} × ${String(current(p + '.name')).replace(/^ספר /, '')}`).join(', ');
  function updateTotal() {
    const s = isSupport();
    const show = (q, on) => form().querySelectorAll(q).forEach(el => { el.hidden = !on; });
    show('.lead__books', !s);
    show('[data-ship]', !s);
    show('[data-sum], [data-id]', s);
    show('[data-point]', isDelivery());
    form().querySelector('.lead__submit span').textContent = s ? 'שליחה' : current('form.button');
    form().querySelector('.lead__total').textContent = total() ? `סך הכול: ${total()} ₪` : '';
    const { full, best } = booksPrice();
    form().querySelector('.lead__detail').textContent = s || !bookCount() ? '' : [
      full > best && `במבצע, במקום ${full} ₪`,
      isDelivery() ? `כולל משלוח, ${amount('ship.price')} ₪` : 'באיסוף עצמי, בלי משלוח'
    ].filter(Boolean).join(' · ');
  }
  // ספרת הביקורת של תעודת זהות
  const validId = v => /^\d{5,9}$/.test(v) && [...v.padStart(9, '0')].reduce((n, d, i) => { const x = d * (i % 2 + 1); return n + (x > 9 ? x - 9 : x); }, 0) % 10 === 0;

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

  const newToken = () => {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + x.toString(16).padStart(2, '0')).join('');
  };

  // ---------- חזרה מדף התשלום ----------
  async function showPaid() {
    const token = new URLSearchParams(location.search).get('order');
    const box = document.getElementById('paid');
    if (!box || !LIVE || !CFG.payReport || !/^[0-9a-f-]{36}$/i.test(token || '')) return;
    const show = name => box.querySelectorAll('[data-paid-state]').forEach(el => { el.hidden = el.dataset.paidState !== name; });
    show('wait');
    box.hidden = false;
    box.querySelector('button').addEventListener('click', () => { box.hidden = true; });
    history.replaceState(null, '', location.pathname);
    // ההודעה מיו-פיי יכולה להגיע כמה שניות אחרי הקונה
    for (let i = 0; i < 8; i++) {
      try {
        const res = await fetch(`${CFG.supabaseUrl}/rest/v1/rpc/eo_pay_status`, { method: 'POST', headers: headers(), body: JSON.stringify({ p_token: token }), signal: AbortSignal.timeout(8000) });
        const row = res.ok && (await res.json())[0];
        if (row) box.querySelector('.paid__no').textContent = `הזמנה ${row.order_no}`;
        if (row && row.paid) { show('yes'); return; }
      } catch { /* מנסים שוב */ }
      await new Promise(r => setTimeout(r, 2500));
    }
    show('unsure');
  }

  // ---------- טופס הפניות ----------
  function setupForm() {
    const form = document.getElementById('lead-form');
    if (!form) return;
    fillOrder();
    form.addEventListener('input', updateTotal);
    document.querySelectorAll('[data-pick]').forEach(a => a.addEventListener('click', () => {
      const books = PICKS[a.dataset.pick];
      form.querySelector(`[name="kind"][value="${books ? 'books' : 'support'}"]`).checked = true;
      if (books) BOOKS.forEach((p, i) => setCount(p, books[i]));
      updateTotal();
    }));
    if (DRAFT) {
      form.addEventListener('submit', e => e.preventDefault());
      form.querySelectorAll('.lead__field input:not([name=sum]), textarea').forEach(el => { el.disabled = true; });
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
      if (!support && !bookCount()) { say('בחרו לפחות ספר אחד', true); bookInput(BOOKS[0]).focus(); return; }
      const delivery = isDelivery();
      const email = field('email').value.trim();
      const street = field('street').value.trim();
      const city = field('city').value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('חסרה כתובת מייל תקינה', true); field('email').focus(); return; }
      if (!street) { say('חסרים רחוב ומספר בית', true); field('street').focus(); return; }
      if (!city) { say('חסרה עיר', true); field('city').focus(); return; }
      const number = String(1000 + Math.floor(Math.random() * 9000));
      const point = field('point').value.trim();
      if (delivery && !point) { say('חסרה נקודת איסוף. אפשר לכתוב גם שכונה או יישוב.', true); field('point').focus(); return; }
      const idno = field('idno').value.replace(/[\s-]/g, '');
      if (support && idno && !validId(idno)) { say('מספר תעודת הזהות לא תקין', true); field('idno').focus(); return; }
      const item = itemText().slice(0, 200);
      const token = LIVE && CFG.payReport ? newToken() : '';
      const lead = {
        ...(token ? { pay_token: token } : {}),
        order_no: number,
        name: name.slice(0, 80),
        phone: phone.slice(0, 20),
        email: email.slice(0, 120),
        street: street.slice(0, 100),
        city: city.slice(0, 60),
        service: item,
        dest: support ? '' : (delivery ? 'משלוח' : field('ship').value.replace('איסוף עצמי: ', '')).slice(0, 60),
        point: delivery ? point.slice(0, 100) : '',
        id_no: support ? idno : '',
        amount: total(),
        message: field('message').value.trim().slice(0, 1000)
      };
      button.disabled = true;
      say('שולח...');
      try {
        await addLead(lead);
        const keep = '.lead__title, .lead__total, .lead__detail';
        [...form.children].forEach(el => { if (!el.matches(keep)) el.hidden = true; });
        form.querySelector(support ? '.lead__done--support' : '.lead__done').hidden = false;
        const pay = form.querySelector('.lead__pay');
        const link = payLink(total(), support ? `${item}, הזמנה ${number}` : `תשלום עבור ספרים, הזמנה ${number}: ${item}${delivery ? ' + משלוח' : ''}`, token);
        form.querySelector('.lead__phone').hidden = !String(current('contact.phone') || '').trim();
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
    showPaid();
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
      css.href = 'admin/admin.css?v=28';
      document.head.append(css);
      const js = document.createElement('script');
      js.src = 'admin/admin.js?v=28';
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
