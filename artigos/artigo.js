/* Oficina de Clientes — destaque da seção ativa no sumário sticky dos artigos */
(function(){
  const links = Array.from(document.querySelectorAll('.art-sumario-desk a[href^="#"]'));
  if (!links.length || !('IntersectionObserver' in window)) return;

  const mapa = new Map();
  const secoes = [];
  for (const a of links) {
    const id = a.getAttribute('href').slice(1);
    const el = document.getElementById(id);
    if (el) { mapa.set(el, a); secoes.push(el); }
  }
  if (!secoes.length) return;

  function marcar(ativo){
    for (const a of links) a.classList.toggle('is-active', a === ativo);
  }
  marcar(links[0]);

  const obs = new IntersectionObserver((entradas) => {
    const visiveis = entradas.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
    if (visiveis.length) marcar(mapa.get(visiveis[0].target));
  }, { rootMargin: '-96px 0px -65% 0px', threshold: 0 });

  for (const s of secoes) obs.observe(s);

  // Fecha o acordeão móvel ao clicar em uma âncora
  const det = document.querySelector('.art-sumario-mobile');
  if (det) {
    det.querySelectorAll('a').forEach(a => a.addEventListener('click', () => det.removeAttribute('open')));
  }
})();
