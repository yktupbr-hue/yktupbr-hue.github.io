// חיבור ל-Supabase.
// כל עוד השדות ריקים, האתר עובד ב"מצב הדגמה": הפניות והשינויים נשמרים רק בדפדפן הזה.
// אחרי שמחברים פרויקט Supabase, ממלאים כאן את כתובת הפרויקט ואת המפתח הציבורי (publishable / anon).
// המפתח הציבורי מיועד להיות גלוי באתר. אף פעם לא שמים כאן את המפתח הסודי (service_role / secret).
window.SITE_CONFIG = {
  // טיוטה: באינטרנט הטופס סגור ואין כניסת מנהל. במחשב המקומי הכול פתוח. לפני פתיחת ההזמנות משנים ל-false.
  draft: false,
  // true: אזור הניהול נפתח על הזמנות ששולמו בלבד. מדליקים רק אחרי שתשלום אמיתי הוכיח שהאישור מיו-פיי מגיע.
  paidFirst: false,
  // true: אישור תשלום אוטומטי מיו-פיי. מדליקים רק אחרי שהריצו supabase/payments.sql ופרסו את emuna-pay. קודם לזה הזמנות ייכשלו.
  payReport: false,
  supabaseUrl: 'https://xyhfhlzusjlppwyqkpos.supabase.co',
  supabaseKey: 'sb_publishable_yP7LBBPItzcOHzyuQLTTnw_ZDUQewBx'
};
