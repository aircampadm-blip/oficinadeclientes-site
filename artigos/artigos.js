/* Oficina de Clientes — busca, filtros por categoria e paginação em /artigos/ */
(function(){
  const POR_PAGINA = 9;
  const grid = document.getElementById('art-grid');
  if (!grid) return;

  const cards = Array.from(grid.querySelectorAll('.art-card'));
  const destaque = document.getElementById('art-destaque');
  const input = document.getElementById('art-busca');
  const btnLimparBusca = document.getElementById('art-busca-limpar');
  const pilulas = Array.from(document.querySelectorAll('.art-pilula'));
  const vazio = document.getElementById('art-vazio');
  const btnLimparFiltros = document.getElementById('art-limpar-filtros');
  const status = document.getElementById('art-status');
  const paginacao = document.getElementById('art-paginacao');
  const btnAnt = document.getElementById('art-ant');
  const btnProx = document.getElementById('art-prox');
  const pagInfo = document.getElementById('art-pag-info');

  function norm(s){
    return (s || '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  }

  let categoria = 'todos';
  let termo = '';
  let pagina = 1;

  // Suporta /artigos/?categoria=geladeiras vindo do breadcrumb
  try {
    const params = new URLSearchParams(location.search);
    const catParam = norm(params.get('categoria'));
    if (catParam && pilulas.some(p => norm(p.dataset.categoria) === catParam)) {
      categoria = catParam;
    }
  } catch (e) {}

  function sincronizarPilulas(){
    for (const p of pilulas) {
      p.setAttribute('aria-pressed', String(norm(p.dataset.categoria) === categoria));
    }
  }

  function render(){
    const q = norm(termo);
    if (btnLimparBusca) btnLimparBusca.hidden = !q;

    const filtrados = cards.filter(c => {
      if (categoria !== 'todos' && norm(c.dataset.categoria) !== categoria) return false;
      if (q && !norm(c.dataset.busca).includes(q)) return false;
      return true;
    });

    const mostrarDestaque = Boolean(destaque && categoria === 'todos' && !q && pagina === 1);
    if (destaque) destaque.hidden = !mostrarDestaque;

    const total = filtrados.length;
    const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA));
    if (pagina > totalPaginas) pagina = totalPaginas;

    const inicio = (pagina - 1) * POR_PAGINA;
    const fim = inicio + POR_PAGINA;
    const visiveis = new Set(filtrados.slice(inicio, fim));

    for (const c of cards) {
      c.hidden = !visiveis.has(c);
    }

    if (vazio) vazio.hidden = total > 0;
    if (paginacao) paginacao.hidden = total <= POR_PAGINA;
    if (btnAnt) btnAnt.disabled = pagina <= 1;
    if (btnProx) btnProx.disabled = pagina >= totalPaginas;
    if (pagInfo) pagInfo.textContent = `Página ${pagina} de ${totalPaginas}`;

    if (status) {
      if (total === 0) {
        status.textContent = 'Nenhum artigo encontrado para esse filtro.';
      } else if (categoria === 'todos' && !q) {
        status.textContent = `${total} ${total === 1 ? 'artigo publicado' : 'artigos publicados'}.`;
      } else {
        status.textContent = `${total} ${total === 1 ? 'artigo encontrado' : 'artigos encontrados'}.`;
      }
    }
  }

  for (const p of pilulas) {
    p.addEventListener('click', () => {
      categoria = norm(p.dataset.categoria);
      pagina = 1;
      sincronizarPilulas();
      render();
    });
  }

  if (input) {
    input.addEventListener('input', () => {
      termo = input.value;
      pagina = 1;
      render();
    });
  }

  if (btnLimparBusca) {
    btnLimparBusca.addEventListener('click', () => {
      termo = '';
      if (input) { input.value = ''; input.focus(); }
      pagina = 1;
      render();
    });
  }

  if (btnLimparFiltros) {
    btnLimparFiltros.addEventListener('click', () => {
      categoria = 'todos';
      termo = '';
      pagina = 1;
      if (input) input.value = '';
      sincronizarPilulas();
      render();
    });
  }

  if (btnAnt) {
    btnAnt.addEventListener('click', () => {
      if (pagina > 1) { pagina--; render(); grid.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  }
  if (btnProx) {
    btnProx.addEventListener('click', () => {
      pagina++;
      render();
      grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  sincronizarPilulas();
  render();
})();
