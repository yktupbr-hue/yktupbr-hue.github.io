// הופעה עדינה של מקטעים בגלילה, פעם אחת בלבד.
// המחלקה js נוספת כבר בראש העמוד. בלי JavaScript, הכל מוצג כרגיל.
document.addEventListener('DOMContentLoaded', () => {
  const items = document.querySelectorAll('.rv');
  if (!('IntersectionObserver' in window)) {
    items.forEach(el => el.classList.add('in'));
    return;
  }
  const io = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  items.forEach(el => io.observe(el));
});

// קישור לסדר המאמרים פותח את הרשימה, שסגורה כברירת מחדל
document.addEventListener('DOMContentLoaded', () => {
  const toc = document.getElementById('toc');
  if (!toc) return;
  const open = () => { toc.open = true; toc.closest('.rv')?.classList.add('in'); };
  document.querySelectorAll('a[href="#toc"]').forEach(a => a.addEventListener('click', open));
  if (location.hash === '#toc') open();
});

// הסרטון: כפתור הפעלה גדול, וצבעי הסרטון ממלאים את הצדדים במסך רחב
document.addEventListener('DOMContentLoaded', () => {
  const video = document.querySelector('.film__video');
  const play = document.querySelector('.film__play');
  const glow = document.querySelector('.film__glow');
  if (!video || !play || !glow) return;
  const ctx = glow.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  const paint = (src, w, h) => {
    const cut = h * .62; // רק הגוונים, בלי צורות
    try { ctx.drawImage(src, 0, 0, w, cut, 0, 0, glow.width, glow.height); } catch { /* הסרטון עוד לא נטען */ }
  };
  const poster = new Image();
  poster.onload = () => { if (video.paused) paint(poster, poster.naturalWidth, poster.naturalHeight); };
  poster.src = video.poster;
  video.controls = false;
  play.hidden = false;
  play.addEventListener('click', () => { video.controls = true; video.play().catch(() => {}); video.focus(); });
  // מתחילים להכין את הסרטון כשמתקרבים אליו, כדי שיתחיל מהר בלחיצה
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { video.preload = 'metadata'; near.disconnect(); }
    }, { rootMargin: '900px 0px' });
    near.observe(video);
  }
  let timer = 0;
  video.addEventListener('play', () => {
    play.hidden = true;
    video.controls = true;
    clearInterval(timer);
    timer = setInterval(() => { if (video.readyState > 1) paint(video, video.videoWidth, video.videoHeight); }, 120);
  });
  ['pause', 'ended'].forEach(name => video.addEventListener(name, () => clearInterval(timer)));
});
