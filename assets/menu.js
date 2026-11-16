(() => {
  const b = document.querySelector('.menu-abre'), m = document.getElementById('menu-links');
  if (!b || !m) return;
  const fecha = () => { m.classList.remove('aberto'); b.setAttribute('aria-expanded', 'false'); };
  b.addEventListener('click', () => { const abre = !m.classList.contains('aberto'); m.classList.toggle('aberto', abre); b.setAttribute('aria-expanded', String(abre)); });
  m.addEventListener('click', e => { if (e.target.closest('a')) fecha(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && m.classList.contains('aberto')) { fecha(); b.focus(); } });
  document.addEventListener('click', e => { if (!e.target.closest('header')) fecha(); });
})();
