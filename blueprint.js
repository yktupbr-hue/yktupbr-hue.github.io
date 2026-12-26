// מבנה המערכת: שיעורי תופים של טל אופנר.
// השיעורים נוצרים לבד מהמערכת הקבועה של כל תלמיד (custom.js), והדשבורד והדוח החודשי נבנים שם.
(function () {
  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי'];
  // בדוגמה, חלק מהתלמידים קבועים ביום של היום, כדי שהדשבורד ייראה חי
  const wd = new Date().getDay();
  const TODAY = DAYS[wd === 6 ? 0 : wd];
  const TOMORROW = DAYS[(wd + 1) % 7 === 6 ? 0 : (wd + 1) % 7];
  const OTHER = DAYS[(wd + 3) % 6];

  window.BLUEPRINT = {
    id: 'tal-drums',
    name: 'טל אופנר · שיעורי תופים',
    purpose: 'כל התלמידים, השיעורים, התווים והכסף במקום אחד. השיעורים נוצרים לבד מהמערכת הקבועה, ובסוף החודש הדוח למתנ"ס מוכן.',
    owner: 'טל',
    style: 'playful-blocks',
    styleOptions: ['playful-blocks', 'bold-dark', 'clean-pro'],
    brand: { accent: '#ED7473', logo: '' },
    styleAccents: { 'playful-blocks': '#C04A49', 'bold-dark': '#ED7473', 'clean-pro': '#21ADAD' },
    cover: '',

    roles: [{ id: 'owner', label: 'טל', can: 'רואה ועורך הכל. בהמשך אפשר לפתוח גישה לתלמידים' }],

    tables: [
      {
        id: 'lessons', label: 'שיעורים', item: 'שיעור', gender: 'm', icon: 'calendar',
        title: 'student', subtitle: 'homework', status: 'status', date: 'when',
        fields: [
          { id: 'student', label: 'תלמיד', type: 'relation', table: 'students', required: true },
          { id: 'when', label: 'מועד', type: 'datetime', required: true },
          { id: 'duration', label: 'משך', type: 'select', options: ['30 דק׳', '40 דק׳', '45 דק׳'] },
          { id: 'status', label: 'סטטוס', type: 'status', options: [
            { v: 'מתוכנן', color: 'yellow' },
            { v: 'התקיים', color: 'green', done: true },
            { v: 'בוטל', color: 'gray', done: true }
          ] },
          { id: 'did', label: 'מה עשינו', type: 'longtext' },
          { id: 'homework', label: 'תרגיל לבית', type: 'longtext' },
          { id: 'sheet', label: 'תווים', type: 'relation', table: 'sheets' }
        ]
      },
      {
        id: 'students', label: 'תלמידים', item: 'תלמיד', gender: 'm', icon: 'users',
        title: 'name', subtitle: 'day', status: 'kind',
        fields: [
          { id: 'name', label: 'שם', type: 'text', required: true },
          { id: 'kind', label: 'סוג', type: 'status', required: true, options: [
            { v: 'מתנ"ס', color: 'blue', done: false },
            { v: 'פרטי', color: 'purple', done: false },
            { v: 'כרמי צור', color: 'teal', done: false }
          ] },
          { id: 'phone', label: 'טלפון', type: 'phone' },
          { id: 'parent', label: 'הורה', type: 'text' },
          { id: 'parent_phone', label: 'טלפון של ההורה', type: 'phone' },
          { id: 'level', label: 'רמה', type: 'select', options: ['מתחיל', 'ביניים', 'מתקדם'] },
          { id: 'day', label: 'יום קבוע', type: 'select', options: DAYS },
          { id: 'time', label: 'שעה קבועה (למשל 16:30)', type: 'text' },
          { id: 'duration', label: 'משך שיעור', type: 'select', options: ['30 דק׳', '40 דק׳', '45 דק׳'] },
          { id: 'price', label: 'מחיר מיוחד לשיעור (ריק = לפי המחירון)', type: 'money' },
          { id: 'travel', label: 'דמי הגעה לשיעור (ריק = בלי)', type: 'money' },
          { id: 'bill_name', label: 'שם בהודעת החיוב (ריק = שם התלמיד)', type: 'text' },
          { id: 'stopped', label: 'הפסיק ללמוד (השיעורים לא ייווצרו יותר)', type: 'checkbox' },
          { id: 'notes', label: 'הערות', type: 'longtext' }
        ]
      },
      {
        id: 'payments', label: 'תשלומים', item: 'תשלום', gender: 'm', icon: 'wallet',
        title: 'student', titleFallback: 'payer', subtitle: 'method', date: 'date', money: 'amount',
        fields: [
          { id: 'payer', label: 'ממי', type: 'select', required: true, options: ['תלמיד פרטי', 'כרמי צור'] },
          { id: 'student', label: 'תלמיד', type: 'relation', table: 'students' },
          { id: 'amount', label: 'סכום', type: 'money', required: true },
          { id: 'date', label: 'תאריך', type: 'date', required: true },
          { id: 'method', label: 'אמצעי תשלום', type: 'select', options: ['מזומן', 'ביט', 'פייבוקס', 'העברה', 'צ׳ק'] },
          { id: 'receipt', label: 'מספר קבלה', type: 'text' },
          { id: 'notes', label: 'עבור', type: 'text' }
        ]
      },
      {
        id: 'progress', label: 'התקדמות', item: 'יעד', gender: 'm', icon: 'star',
        title: 'name', subtitle: 'student', status: 'status', board: true,
        fields: [
          { id: 'student', label: 'תלמיד', type: 'relation', table: 'students', required: true },
          { id: 'item', label: 'מתוכנית הלימודים', type: 'relation', table: 'curriculum' },
          { id: 'what', label: 'מה', type: 'select', options: ['ריתמיקה', 'מקצב', 'טכניקה', 'פיל', 'שיר', 'קריאת תווים'] },
          { id: 'name', label: 'שם', type: 'text', required: true },
          { id: 'status', label: 'סטטוס', type: 'status', options: [
            { v: 'התחלנו', color: 'blue' },
            { v: 'בעבודה', color: 'yellow' },
            { v: 'שולט', color: 'green', done: true }
          ] },
          { id: 'sheet', label: 'תווים', type: 'relation', table: 'sheets' },
          { id: 'notes', label: 'הערות', type: 'longtext' }
        ]
      },
      {
        id: 'curriculum', label: 'תוכנית לימודים', item: 'נושא', gender: 'm', icon: 'list', listView: 'curriculum',
        title: 'name', subtitle: 'track',
        fields: [
          { id: 'track', label: 'תחום', type: 'select', required: true, options: ['ריתמיקה', 'טכניקה', 'מקצבים', 'פילים'] },
          { id: 'order', label: 'מספר בסדר', type: 'number' },
          { id: 'name', label: 'שם', type: 'text', required: true },
          { id: 'level', label: 'רמה', type: 'select', options: ['מתחיל', 'ביניים', 'מתקדם'] },
          { id: 'goal', label: 'מה התלמיד צריך לדעת בסוף', type: 'longtext' },
          { id: 'sheet', label: 'תווים', type: 'relation', table: 'sheets' }
        ]
      },
      {
        id: 'sheets', label: 'תווים', item: 'דף תווים', gender: 'm', icon: 'file',
        listTop: '<a class="btn btn--primary" style="display:flex;justify-content:center;width:100%;margin:4px 0 12px;font-size:17px;padding:14px" href="#/x/write?id=new">✏️ כתיבת תווים חדשים</a>',
        title: 'name', subtitle: 'style',
        fields: [
          { id: 'name', label: 'שם', type: 'text', required: true },
          { id: 'style', label: 'סגנון', type: 'select', options: ['רוק', 'פופ', 'פאנק', 'ג׳אז', 'מזרחית', 'תרגיל טכני'] },
          { id: 'level', label: 'רמה', type: 'select', options: ['מתחיל', 'ביניים', 'מתקדם'] },
          { id: 'link', label: 'קישור לקובץ (דרייב, דרופבוקס)', type: 'text' },
          { id: 'photo', label: 'צילום של הדף', type: 'photo' },
          { id: 'notes', label: 'הערות', type: 'longtext' }
        ]
      }
    ],

    // המחירון ההתחלתי. טל משנה אותו במסך "מחירים ודמי הגעה" שבהגדרות
    pricing: {
      prices: { 'פרטי': { 30: 140, 40: 160 }, 'כרמי צור': { 30: 140, 40: 160 }, 'מתנ"ס': { 30: '', 45: '' } }
    },

    navOrder: ['day', 'students', 'report'],
    extraNav: [{ view: 'day', label: 'לו"ז', icon: 'clock', about: 'כל יום לימודים לפי שעות, עם הפסקות ומעבר בין ימים' }, { view: 'report', label: 'דוח', icon: 'chart', about: 'מתנ"ס: מי, מתי וכמה שעות, עם העתקה ואקסל · כרמי צור: כמה מגיע · פרטיים: מי חייב' }],

    dashboard: {
      kpis: [
        { label: 'שיעורים היום', table: 'lessons', count: true, period: 'today' },
        { label: 'התקיימו החודש', table: 'lessons', count: { status: 'התקיים' }, period: 'month' },
        { label: 'שעות מתנ"ס החודש', table: 'lessons', count: { status: 'התקיים' }, period: 'month' },
        { label: 'מגיע לך', table: 'payments', sum: 'amount' }
      ],
      focus: { table: 'lessons', where: { status: 'מתוכנן' }, label: 'מחכים לדיווח' },
      upcoming: { table: 'lessons', field: 'when', days: 7 }
    },

    automations: [
      { label: 'השיעורים נוצרים לבד לשבועיים קדימה, לפי היום והשעה הקבועים של כל תלמיד', status: 'פעיל' },
      { label: 'שינית לתלמיד יום או שעה? השיעורים הבאים שלו מתעדכנים לבד', status: 'פעיל' },
      { label: 'ליד כל שיעור של היום: מה עשינו בפעם הקודמת ומה התרגיל לבית', status: 'פעיל' },
      { label: 'דוח חודשי למתנ"ס: מי, מתי וכמה שעות, מוכן להעתקה ולאקסל', status: 'פעיל' },
      { label: 'חישוב לבד של מי חייב: כל תלמיד פרטי, וכמה מגיע מכרמי צור', status: 'פעיל' },
      { label: 'מחירון אחד לכל סוגי השיעורים, עם מחיר לשעה. שינוי במחירון חל לבד על כל השיעורים', status: 'פעיל' },
      { label: 'דמי הגעה ומחיר מיוחד לכל תלמיד בנפרד', status: 'פעיל' },
      { label: 'תוכנית לימודים מסודרת (ריתמיקה, טכניקה, מקצבים, פילים) שאפשר לערוך ולסדר', status: 'פעיל' },
      { label: 'מערך שיעור: המערכת מציעה את הנושא הבא בתור לכל תלמיד, ואחרי השיעור מסמנים מה למדנו', status: 'פעיל' },
      { label: 'כתיבת תווים לתופים: מסמנים על רשת, והאפליקציה מציירת תווים, מנגנת ושולחת כתמונה', status: 'פעיל' },
      { label: 'אישור תשלום מסודר לשליחה בוואטסאפ', status: 'פעיל' },
      { label: 'קבלה רשמית בלחיצה, דרך חיבור למורנינג או iCount', status: 'בהמשך' },
      { label: 'תזכורת וואטסאפ לתלמיד יום לפני השיעור', status: 'בהמשך' },
      { label: 'גישה לתלמידים: התרגיל לבית והתווים שלהם', status: 'בהמשך' }
    ],

    publicForms: [],

    samples: {
      students: [
        { id: 's1', name: 'נועם כהן', kind: 'פרטי', phone: '050-6123456', parent: 'מיכל כהן', parent_phone: '052-3456781', level: 'ביניים', day: TODAY, time: '16:00', duration: '40 דק׳', travel: 25 },
        { id: 's2', name: 'יואב לוי', kind: 'מתנ"ס', parent: 'דנה לוי', parent_phone: '054-7788123', level: 'מתחיל', day: TODAY, time: '17:00', duration: '45 דק׳' },
        { id: 's3', name: 'אורי שגיא', kind: 'כרמי צור', phone: '053-9012345', parent: 'רונית שגיא', parent_phone: '050-1112233', level: 'מתקדם', day: TODAY, time: '18:00', duration: '30 דק׳' },
        { id: 's4', name: 'מאיה רוזן', kind: 'מתנ"ס', parent: 'אלון רוזן', parent_phone: '052-8899001', level: 'מתחיל', day: TOMORROW, time: '15:30', duration: '30 דק׳' },
        { id: 's5', name: 'איתי ברק', kind: 'מתנ"ס', parent: 'שירן ברק', parent_phone: '054-2233445', level: 'ביניים', day: TOMORROW, time: '16:15', duration: '45 דק׳' },
        { id: 's6', name: 'עמית גולן', kind: 'כרמי צור', parent: 'יעל גולן', parent_phone: '050-5566778', level: 'מתחיל', day: TOMORROW, time: '17:30', duration: '30 דק׳' },
        { id: 's7', name: 'רון אביטל', kind: 'פרטי', phone: '058-4455667', level: 'מתקדם', day: OTHER, time: '19:00', duration: '40 דק׳', price: 180, notes: 'מתופף בלהקת בית ספר, רוצה להתכונן להופעה' },
        { id: 's8', name: 'שירה נחום', kind: 'פרטי', phone: '052-6677889', parent: 'גלית נחום', parent_phone: '052-6677880', level: 'מתחיל', day: OTHER, time: '18:00', duration: '30 דק׳' }
      ],
      lessons: [
        { id: 'l1', student: 's1', when: '-7d 16:00', duration: '40 דק׳', status: 'התקיים', did: 'גרוב רוק בסיסי עם פיל על הטום. עבדנו על ספירה בקול', homework: 'גרוב רוק 10 דקות ביום, במטרונום 80', sheet: 'n1', kind: 'פרטי' },
        { id: 'l2', student: 's2', when: '-7d 17:00', duration: '45 דק׳', status: 'התקיים', did: 'החזקת מקלות נכונה, רבעים ושמיניות על הסנר', homework: 'שמיניות על כרית תרגול, 5 דקות ביום', kind: 'מתנ"ס' },
        { id: 'l3', student: 's3', when: '-7d 18:00', duration: '30 דק׳', status: 'התקיים', did: 'שאפל בהי-האט, התחלנו את "Rosanna"', homework: 'שאפל איטי במטרונום 70, רק ידיים', sheet: 'n3', kind: 'כרמי צור' },
        { id: 'l4', student: 's4', when: '-6d 15:30', duration: '30 דק׳', status: 'התקיים', did: 'הכרת התופים, רבעים על הבס', homework: 'לשמוע את "We Will Rock You" ולמחוא כפיים בקצב', kind: 'מתנ"ס' },
        { id: 'l5', student: 's5', when: '-6d 16:15', duration: '45 דק׳', status: 'התקיים', did: 'מקצב פופ, פיל ראשון', homework: 'לחבר מקצב ופיל, 4 תיבות', sheet: 'n2', kind: 'מתנ"ס' },
        { id: 'l6', student: 's6', when: '-6d 17:30', duration: '30 דק׳', status: 'בוטל', did: '', homework: '', kind: 'כרמי צור' },
        { id: 'l7', student: 's7', when: '-4d 19:00', duration: '40 דק׳', status: 'התקיים', did: 'סט להופעה: מעברים בין שירים, דינמיקה', homework: 'לנגן את כל הסט עם הקלטות', kind: 'פרטי' },
        { id: 'l8', student: 's8', when: '-4d 18:00', duration: '30 דק׳', status: 'התקיים', did: 'קריאת תווים: רבעים ושמיניות', homework: 'דף תרגול 1 בתווים', sheet: 'n4', kind: 'פרטי' },
        { id: 'l9', student: 's2', when: '-14d 17:00', duration: '45 דק׳', status: 'התקיים', did: 'שיעור ראשון, הכרות', homework: '', kind: 'מתנ"ס' },
        { id: 'l10', student: 's4', when: '-1d 15:30', duration: '30 דק׳', status: 'מתוכנן', did: '', homework: '', kind: 'מתנ"ס' }
      ],
      payments: [
        { id: 'p1', payer: 'תלמיד פרטי', student: 's1', amount: 185, date: '-7d', method: 'ביט', receipt: '1042', notes: 'שיעור אחד' },
        { id: 'p2', payer: 'תלמיד פרטי', student: 's7', amount: 180, date: '-4d', method: 'מזומן', notes: 'שיעור אחד' },
      ],
      progress: [
        { id: 'g1', student: 's1', what: 'מקצב', name: 'גרוב רוק בסיסי', status: 'שולט' },
        { id: 'g2', student: 's1', what: 'שיר', name: 'Seven Nation Army', status: 'בעבודה', sheet: 'n1' },
        { id: 'g3', student: 's3', what: 'מקצב', name: 'שאפל חצי-טיים', status: 'בעבודה', sheet: 'n3' },
        { id: 'g4', student: 's7', what: 'טכניקה', name: 'פיל עם טריולות', status: 'התחלנו' },
        { id: 'g5', student: 's8', what: 'קריאת תווים', name: 'רבעים ושמיניות', status: 'בעבודה', sheet: 'n4' },
        { id: 'g6', student: 's5', what: 'מקצב', name: 'פופ בשמיניות', status: 'שולט', sheet: 'n2' },
        { id: 'g7', student: 's2', what: 'טכניקה', name: 'החזקת מקלות', status: 'בעבודה' }
      ],
      sheets: [
        { id: 'n1', name: 'Seven Nation Army', style: 'רוק', level: 'מתחיל', link: 'https://drive.google.com/' },
        { id: 'n2', name: 'מקצבי פופ 1-10', style: 'פופ', level: 'מתחיל', notation: { tempo: 92, bars: 2, grid: {
          hh: 'x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-X-', sd: '----x-------x-------x-------x---', bd: 'x-------x-x-----x--x--x-x-------' } } },
        { id: 'n3', name: 'Rosanna Shuffle', style: 'רוק', level: 'מתקדם' },
        { id: 'n4', name: 'דף תרגול קריאה 1', style: 'תרגיל טכני', level: 'מתחיל' },
        { id: 'n5', name: 'Back in Black', style: 'רוק', level: 'ביניים' },
        { id: 'n6', name: 'גרוב פאנק בסיסי', style: 'פאנק', level: 'ביניים', notation: { tempo: 96, bars: 2, grid: {
          cr: '--------------------------------', hh: 'xxxxxxxxxxxxxxxxxxxxxxxx--------', sd: '----x--x-x--x-------x--x----xxxx', t1: '------------------------xx------', t2: '--------------------------xx----',
          bd: 'x-x----x--x-----x-x----x--------' } } }
      ]
    }
  };
})();
