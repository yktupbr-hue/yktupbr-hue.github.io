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
