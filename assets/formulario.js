/* Oficina de Clientes · formulário de atendimento (F3). Sem dependências. A marcação é gerada por tools/aplicar-formulario.mjs;
   este script só dá o comportamento: CEP e cobertura, taxa, fotos, envio, confirmação pelo WhatsApp (Tela A), pedido recebido
   (Tela B) e fora da área (Tela C). API: /publico/formulario/* do portal (F1). Nenhum dado pessoal vai para o GTM. */
(function () {
  'use strict';

  /* ---------- funções puras (também usadas pelos testes, em tools/formulario.test.mjs) ---------- */
  var U = {};
  U.digitos = function (v) { return String(v == null ? '' : v).replace(/\D/g, ''); };
  U.cepValido = function (v) { return /^\d{8}$/.test(U.digitos(v)); };
  U.formatarCep = function (v) { var d = U.digitos(v).slice(0, 8); return d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; };
  /** Mesma regra da API (normalizarWhatsApp): celular com DDD; fixo (10 dígitos com 2 a 5 depois do DDD) é recusado. */
  U.whatsapp = function (v) {
    var d = U.digitos(v);
    if (d.length >= 12 && d.indexOf('55') === 0) d = d.slice(2);
    if (!/^[1-9][1-9]\d{8,9}$/.test(d) || (d.length === 11 && d[2] !== '9')) return { ok: false, mensagem: 'Informe o WhatsApp com DDD.' };
    if (d.length === 10 && /[2-5]/.test(d[2])) return { ok: false, mensagem: 'Informe um celular com WhatsApp' };
    return { ok: true, valor: '+55' + d };
  };
  // Máscara enquanto digita (auditoria do Testador, 13/12): "(19) 99000-1513". Com o 55 na frente ou mais de 11 dígitos, não mexe.
  // Com o código do país (começa com "+", ou 12-13 dígitos começando por 55): "+55 (19) 99000-1513" (Testador, 13/12 16:0x).
  U.mascaraFone = function (v) {
    var bruto = String(v || ''), d = U.digitos(bruto);
    if (!d) return bruto;
    var local = function (x) {
      if (x.length <= 2) return '(' + x;
      var ddd = x.slice(0, 2), resto = x.slice(2), corte = resto.length > 8 ? 5 : 4;
      return '(' + ddd + ') ' + (resto.length > corte ? resto.slice(0, corte) + '-' + resto.slice(corte) : resto);
    };
    var comPais = /^\s*\+/.test(bruto) || (d.length >= 12 && d.indexOf('55') === 0);
    if (comPais) {
      if (d.indexOf('55') !== 0) return '+' + d;          // outro país: só os dígitos
      if (d.length <= 2) return '+' + d;
      return d.length - 2 > 11 ? '+' + d : '+55 ' + local(d.slice(2));
    }
    return d.length > 11 ? d : local(d);
  };
  U.nomeValido = function (v) { var s = String(v || '').trim(); return s.length >= 2 && s.length <= 40 && /^[\p{L}][\p{L}' .-]*$/u.test(s); };
  U.reais = function (centavos) { return 'R$ ' + (centavos / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  /** Erros que a página mostra para cada resposta da API. */
  U.erroDaApi = function (status, corpo) {
    corpo = corpo || {};
    if (status === 422 || corpo.erro === 'fora_da_area') return { tipo: 'fora', cidade: corpo.cidade, uf: corpo.uf };
    if (status === 409 || corpo.erro === 'taxa_mudou') return { tipo: 'taxa', taxa: corpo.taxa };
    // Item 15 do lote 13/12 (sim do Pablo, 23:06): o limite do dia tem texto próprio; o de pedidos abertos continua o mesmo.
    if (corpo.erro === 'limite_telefone' && corpo.motivo === 'dia') return { tipo: 'campo', campo: 'whatsapp', mensagem: 'Este WhatsApp já fez muitos pedidos hoje. Tente de novo amanhã ou fale com a gente pelo WhatsApp.' };
    if (corpo.erro === 'limite_telefone') return { tipo: 'campo', campo: 'whatsapp', mensagem: 'Este WhatsApp já tem pedidos abertos. Confirme os pedidos que você já fez ou fale com a gente pelo WhatsApp.' };
    if (status === 429) return { tipo: 'geral', mensagem: 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.' };
    if (status === 413) return { tipo: 'campo', campo: 'fotos', mensagem: 'As fotos ficaram grandes demais. Envie uma foto só ou tire outra.' };
    if (corpo.erro === 'cep_nao_encontrado') return { tipo: 'campo', campo: 'cep', mensagem: 'Não encontramos este CEP. Confira os números.' };
    if (corpo.erro === 'cep_indisponivel') return { tipo: 'campo', campo: 'cep', mensagem: 'Não conseguimos consultar o CEP agora. Tente de novo em instantes.' };
    if (corpo.erro === 'campo_invalido' && corpo.campo) {
      var m = { equipamento: 'Escolha o equipamento.', defeitos: 'Marque o que está acontecendo ou conte com suas palavras.', relato: 'Conte o que está acontecendo (até 1.000 letras).',
        marcaModelo: 'Informe a marca e o modelo (ou o que estiver na etiqueta).', cep: 'Confira o CEP.', nome: 'Informe seu primeiro nome.', whatsapp: 'Informe o WhatsApp com DDD.',
        aceite: 'Para continuar, aceite os Termos e a Política.', fotos: 'Não conseguimos usar esta foto. Tente outra (JPG ou PNG).', tipoImovel: 'Escolha o tipo de imóvel de novo.', tipo: 'Escolha o tipo de novo.',
        rua: 'Informe a rua.', numero: 'Informe o número.', complemento: 'Confira o complemento.', quando: 'Escolha quando você precisa.' };
      return { tipo: 'campo', campo: corpo.campo, mensagem: corpo.mensagem || m[corpo.campo] || 'Confira este campo.' };
    }
    return { tipo: 'falha' };
  };
  /** Corpo do POST /publico/formulario/pedido. */
  U.montarPedido = function (s) {
    var p = { equipamento: s.equipamento, defeitos: s.defeitos.slice(0, 12), marcaModelo: String(s.marcaModelo || '').trim(), cep: U.digitos(s.cep),
      nome: String(s.nome || '').trim(), whatsapp: s.whatsapp, aceite: s.aceite === true, taxaVersao: s.taxaVersao };
    var relato = String(s.relato || '').trim();
    if (relato) p.relato = relato.slice(0, 1000);
    // Card completo (13/12): endereço (só sai para o técnico depois da compra) e "Quando você precisa?".
    var rua = String(s.rua || '').trim(), numero = String(s.numero || '').trim(), complemento = String(s.complemento || '').trim();
    if (rua && numero) { p.rua = rua.slice(0, 120); p.numero = numero.slice(0, 12); if (complemento) p.complemento = complemento.slice(0, 80); }
    if (s.quando) p.quando = s.quando;
    if (s.fotos && s.fotos.length) p.fotos = s.fotos.slice(0, 2).map(function (f) { return { base64: f.base64 }; });
    if (s.codigoAtendimento) p.codigoAtendimento = s.codigoAtendimento;
    // Item 45: outro equipamento para ver na mesma visita (opcional); vazio ou curto demais não vai.
    var segundo = String(s.segundoEquipamento || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
    if (segundo.length >= 3) p.segundoEquipamento = segundo.slice(0, 200);
    return p;
  };
  /** Conferência antes de enviar (a API confere de novo). Devolve {campo: mensagem}. */
  U.conferir = function (s) {
    var e = {};
    if (!s.equipamento || s.equipamento === 'outro') e.equipamento = 'Escolha o equipamento.';
    var relato = String(s.relato || '').trim();
    if (!s.defeitos.length && relato.length < 3) e.defeitos = s.home ? 'Conte o que está acontecendo.' : 'Marque o que está acontecendo ou conte com suas palavras.';
    var mm = String(s.marcaModelo || '').trim();
    // Item 3 do lote 13/12: com foto (a etiqueta pode estar nela), marca e modelo ficam opcionais; a API confere o mesmo.
    if ((mm.length || !s.campinas && !(s.fotos && s.fotos.length)) && (mm.length < 2 || mm.length > 80)) e.marcaModelo = 'Informe a marca e o modelo (ou o que estiver na etiqueta).';
    if (!s.cobertura) e.cep = U.cepValido(s.cep) ? 'Aguarde a consulta do CEP.' : 'Informe o CEP do local do equipamento.';
    else {
      var rua = String(s.rua || '').trim(), numero = String(s.numero || '').trim();
      if (rua.length < 2) e.rua = 'Informe a rua.';
      if (!numero) e.numero = 'Informe o número.';
      if (!s.campinas && !s.prazoOpcional && !s.quando) e.quando = 'Escolha quando você precisa.';
    }
    if (!U.nomeValido(s.nome)) e.nome = 'Informe seu primeiro nome.';
    var w = U.whatsapp(s.whatsappBruto);
    if (!w.ok) e.whatsapp = w.mensagem;
    if (s.aceite !== true) e.aceite = 'Para continuar, aceite os Termos e a Política.';
    return e;
  };
  // Botão "Abrir o WhatsApp e enviar" (Coordenador, 13/12 15:08): o wa.me no Android abria a página da web do WhatsApp,
  // que mandava baixar o app. Do link wa.me da API saem os links que abrem o aplicativo direto.
  // Android: intent sem package (abre o WhatsApp ou pergunta entre ele e o Business; sem nenhum, cai no wa.me).
  // iPhone: whatsapp:// (se não abrir, a página volta para o wa.me). Computador: fica o wa.me.
  U.sistema = function (ua) {
    ua = String(ua || '');
    if (/Android/i.test(ua)) return 'android';
    if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && /Mobile/i.test(ua))) return 'ios';
    return 'outro';
  };
  U.confirmacaoOrdem = function (numero, link) {
    var destino = /^https:\/\/wa\.me\/5519995176568(?=\?|$)/.exec(String(link || ''));
    if (!/^\d+$/.test(String(numero)) || !destino) return null;
    var texto = 'Confirmo minha ordem de serviço nº ' + numero;
    return { texto: texto, link: destino[0] + '?text=' + encodeURIComponent(texto) };
  };
  U.linksWhatsApp = function (link) {
    var m = /^https:\/\/wa\.me\/(\d{10,15})(?:\?text=([^#]*))?/.exec(String(link || ''));
    if (!m) return null;
    var query = 'phone=' + m[1] + (m[2] ? '&text=' + m[2] : '');
    return {
      web: link,
      android: 'intent://send?' + query + '#Intent;scheme=whatsapp;S.browser_fallback_url=' + encodeURIComponent(link) + ';end',
      ios: 'whatsapp://send?' + query
    };
  };
  if (typeof window !== 'undefined') window.ocfUtil = U;
  if (typeof document === 'undefined') return;

  var raiz = document.getElementById('formulario');
  if (!raiz || !raiz.classList.contains('ocf')) return;
  var API = raiz.getAttribute('data-api'), HOME = !raiz.hasAttribute('data-equipamento');
  var campinas = raiz.getAttribute('data-campinas');
  var defeitos = campinas && document.getElementById('defeitos');
  var form = raiz.querySelector('.ocf-form');
  var larguraCampinasV2 = raiz.hasAttribute('data-campinas-computador-v2') && window.matchMedia('(min-width:900px)');
  function noComputadorCampinasV2() { return larguraCampinasV2 && larguraCampinasV2.matches; }
  if (larguraCampinasV2) {
    var dicas = Array.from(form.querySelectorAll('[data-placeholder-computador]'), function (campo) {
      return { campo: campo, celular: campo.placeholder };
    });
    function atualizarDicas() {
      dicas.forEach(function (dica) {
        dica.campo.placeholder = noComputadorCampinasV2() ? dica.campo.dataset.placeholderComputador : dica.celular;
      });
    }
    larguraCampinasV2.addEventListener('change', atualizarDicas);
    atualizarDicas();
  }
  var $ = function (sel) { return raiz.querySelector(sel); };
  var todos = function (sel) { return Array.prototype.slice.call(raiz.querySelectorAll(sel)); };
  var CHAVE_PENDENTE = 'ocf_pendente';
  var estado = { equipamento: raiz.getAttribute('data-equipamento') || '', quando: '', cepEndereco: '', defeitos: [], fotos: [], local: null, taxa: null, enviando: false, iniciou: false };

  function evento(nome, extra) {
    window.dataLayer = window.dataLayer || [];
    var d = { event: nome, oc_pagina: location.pathname, oc_equipamento: estado.equipamento || 'geral' };
    for (var k in extra) d[k] = extra[k];
    window.dataLayer.push(d);
  }
  function iniciar() { if (!estado.iniciou) { estado.iniciou = true; evento('formulario_inicio'); } }
  function mostrar(el, sim) { if (el) el.hidden = !sim; }
  function erro(campo, msg) {
    var p = raiz.querySelector('[data-erro="' + campo + '"]');
    if (p) p.textContent = msg || '';
    var input = form.elements[campo];
    if (input && input.setAttribute) { if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
  }
  function limparErros() { todos('[data-erro]').forEach(function (p) { p.textContent = ''; }); todos('[aria-invalid]').forEach(function (i) { i.removeAttribute('aria-invalid'); }); mostrar($('[data-falha]'), false); }
  function falha() { mostrar($('[data-falha]'), true); }
  function pedir(metodo, caminho, corpo) {
    var op = { method: metodo, mode: 'cors', credentials: 'omit', cache: 'no-store' };
    if (corpo) { op.headers = { 'content-type': 'application/json' }; op.body = JSON.stringify(corpo); }
    return fetch(API + caminho, op).then(function (r) {
      return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (x) { j = null; } return { status: r.status, corpo: j }; });
    });
  }

  /* ---------- botões de escolha (chips) ---------- */
  function botoesDeDefeito() {
    var chips = todos('.ocf-chip[data-campo="defeitos"]');
    if (!defeitos) return chips;
    var cartoes = Array.from(defeitos.querySelectorAll('.issue-card[data-campo="defeitos"]'));
    return larguraCampinasV2 ? chips.concat(cartoes) : cartoes;
  }
  function marcarChip(campo, valor, ligar) {
    var botoes = campo === 'defeitos' ? botoesDeDefeito() : todos('.ocf-chip[data-campo="' + campo + '"]');
    botoes.forEach(function (b) {
      var este = b.getAttribute('data-valor') === valor;
      if (campo === 'defeitos') { if (este) b.setAttribute('aria-pressed', String(ligar)); }
      else b.setAttribute('aria-pressed', String(este && ligar));
    });
  }
  function lerChips() {
    // As duas larguras editam a mesma seleção. Um defeito presente nas duas entra uma só vez.
    estado.defeitos = Array.from(new Set(botoesDeDefeito()
      .filter(function (b) { return b.getAttribute('aria-pressed') === 'true'; })
      .map(function (b) { return b.getAttribute('data-valor'); })));
    var um = function (c) { var b = $('.ocf-chip[data-campo="' + c + '"][aria-pressed="true"]'); return b ? b.getAttribute('data-valor') : ''; };
    estado.quando = um('quando');
    if (HOME) estado.equipamento = um('equipamento');
  }
  // D4 do reteste (13/12): o erro de um campo de texto some assim que o cliente digita nele.
  form.addEventListener('input', function (ev) {
    var nome = ev.target && ev.target.name;
    if (!nome || nome === 'cep') return;
    erro(nome === 'relato' ? 'defeitos' : nome, '');
  });
  form.addEventListener('change', function (ev) { if (ev.target && ev.target.name === 'aceite' && ev.target.checked) erro('aceite', ''); });
  raiz.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('.ocf-chip');
    if (!b) return;
    iniciar();
    var campo = b.getAttribute('data-campo'), valor = b.getAttribute('data-valor'), ligado = b.getAttribute('aria-pressed') === 'true';
    // D4 do reteste (13/12): ao escolher, o erro do campo some na hora (defeitos: marcar um também resolve o "conte o que acontece").
    erro(campo, '');
    if (campo === 'equipamento') {
      marcarChip(campo, valor, true);
      var antes = estado.equipamento; lerChips();
      mostrar($('[data-enviar]'), true);
      erro('equipamento', '');
      if (antes !== estado.equipamento && U.cepValido(form.elements.cep.value)) consultarCep();
      return;
    }
    marcarChip(campo, valor, !ligado);
    lerChips();
    if (campo === 'defeitos') erro('defeitos', '');
  });

  if (defeitos) {
    defeitos.addEventListener('click', function (ev) {
      var b = ev.target.closest('.issue-card[data-campo="defeitos"]');
      if (!b) return;
      iniciar();
      marcarChip('defeitos', b.getAttribute('data-valor'), b.getAttribute('aria-pressed') !== 'true');
      lerChips();
      erro('defeitos', '');
    });
    defeitos.addEventListener('keydown', function (ev) {
      var cartao = ev.target.closest('a.issue-card[role="button"]');
      if (!cartao || ev.key !== ' ') return;
      ev.preventDefault();
      if (!ev.repeat) cartao.click();
    });
    document.querySelector('a[href="#cep"]').addEventListener('click', function (ev) {
      ev.preventDefault();
      form.elements.cep.focus({ preventScroll: true });
      form.elements.cep.scrollIntoView({ block: 'center' });
    });
  }
  /* ---------- cartões de defeito da página → formulário ---------- */
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href="#formulario"][data-defeito]');
    if (!a || HOME || (defeitos && defeitos.contains(a))) return;
    iniciar();
    var d = a.getAttribute('data-marcar');
    if (d) { marcarChip('defeitos', d, true); lerChips(); }
    else {
      var t = form.elements.relato, texto = a.getAttribute('data-defeito');
      if (t && texto && t.value.indexOf(texto) < 0) t.value = (t.value ? t.value.trim() + '. ' : '') + texto;
    }
    erro('defeitos', '');
  });

  /* ---------- CEP, cobertura e taxa ---------- */
  var cepEmCurso = 0, cepConsultando = false;
  function reiniciarLocal() {
    cepEmCurso++; cepConsultando = false;
    estado.local = null; estado.taxa = null;
    mostrar($('[data-local]'), false); mostrar($('[data-fora]'), false); mostrar($('[data-dentro]'), false); mostrar($('[data-contato]'), false);
    mostrar($('[data-enviar]'), true); mostrar($('.ocf-nota'), true);
  }
  function aplicarTaxa(taxa) {
    estado.taxa = taxa;
    todos('[data-taxa] [data-valor]').forEach(function (s) { s.textContent = U.reais(taxa.valorCentavos); });
  }
  function consultarCep() {
    var cep = U.digitos(form.elements.cep.value);
    reiniciarLocal(); erro('cep', '');
    if (cep.length !== 8) return;
    if (!estado.equipamento || estado.equipamento === 'outro') { erro('equipamento', 'Escolha o equipamento para conferirmos a sua região.'); return; }
    cepConsultando = true;
    var n = cepEmCurso, caminho = '/publico/formulario/cep/' + cep + '?equipamento=' + encodeURIComponent(estado.equipamento);
    // Item 1 do lote 13/12: a 1ª consulta às vezes falha na rede, sem chegar à API (2 de 3 pedidos); a 2ª passa.
    // Falha de rede tenta de novo uma vez, depois de 1 s, antes de mostrar o aviso.
    pedir('GET', caminho).catch(function () {
      return new Promise(function (ok) { setTimeout(ok, 1000); }).then(function () { if (n !== cepEmCurso) throw Error('outro_cep'); return pedir('GET', caminho); });
    }).then(function (r) {
      if (n !== cepEmCurso) return;
      cepConsultando = false;
      if (r.status !== 200 || !r.corpo) { var e = U.erroDaApi(r.status, r.corpo); if (e.tipo === 'campo') erro(e.campo, e.mensagem); else if (e.tipo === 'geral') erro('cep', e.mensagem); else falha(); return; }
      var l = r.corpo;
      estado.local = l;
      // Itens 2 e 24 do lote 13/12: CEP aceito, saem o aviso de falha e o "Aguarde a consulta do CEP." do toque anterior.
      mostrar($('[data-falha]'), false); erro('cep', '');
      todos('[data-cidade]').forEach(function (s) { s.textContent = l.cidade + '/' + l.uf; });
      evento('formulario_cep', { oc_cobertura: l.cobertura });
      if (l.cobertura !== 'existe' || !l.taxa) {
        mostrar($('[data-fora]'), true); mostrar($('[data-enviar]'), false); mostrar($('.ocf-nota'), false);
        evento('formulario_fora_area');
        return;
      }
      $('[data-lugar]').textContent = campinas ? [l.bairro, l.cidade].filter(Boolean).join(', ') : [l.rua, l.bairro, l.cidade + '/' + l.uf].filter(Boolean).join(', ');
      mostrar($('[data-rua-manual]'), !l.rua || l.rua.trim().length < 2);
      // Trocar de endereço descarta o número e o complemento anteriores. Uma nova
      // consulta do mesmo CEP preserva as correções que o cliente já digitou.
      if (estado.cepEndereco !== cep) {
        form.elements.rua.value = l.rua || '';
        form.elements.numero.value = '';
        form.elements.complemento.value = '';
        estado.cepEndereco = cep;
      } else if (l.rua && l.rua.trim().length >= 2) {
        form.elements.rua.value = l.rua;
      }
      todos('[data-taxa] [data-cidade]').forEach(function (s) { s.textContent = l.cidade; });
      aplicarTaxa(l.taxa);
      mostrar($('[data-local]'), true); mostrar($('[data-dentro]'), true); mostrar($('[data-contato]'), true);
    }).catch(function () { if (n === cepEmCurso) { cepConsultando = false; falha(); } });
  }
  form.elements.cep.addEventListener('input', function () {
    iniciar();
    var v = U.formatarCep(this.value);
    if (v !== this.value) this.value = v;
    if (U.digitos(v).length === 8) consultarCep(); else reiniciarLocal();
  });
  $('[data-trocar-cep]').addEventListener('click', function () { form.elements.cep.value = ''; reiniciarLocal(); form.elements.cep.focus(); });

  /* ---------- fotos: até 2, reduzidas no próprio celular ---------- */
  var MAX_FOTOS = 2, MAX_LADO = 1600, MAX_BYTES = 5 * 1024 * 1024;
  $('[data-foto]').addEventListener('click', function () { iniciar(); $('[data-arquivo]').click(); });
  // "Tirar foto agora" (texto aprovado pelo Pablo, 13/12 15:41): abre a câmera traseira direto. Página antiga em cache não tem o botão.
  if ($('[data-camera]')) $('[data-camera]').addEventListener('click', function () { iniciar(); $('[data-arquivo-camera]').click(); });
  if ($('[data-arquivo-camera]')) $('[data-arquivo-camera]').addEventListener('change', escolheuFotos);
  $('[data-arquivo]').addEventListener('change', escolheuFotos);
  function escolheuFotos() {
    var arquivos = Array.prototype.slice.call(this.files || []).slice(0, MAX_FOTOS - estado.fotos.length);
    this.value = '';
    erro('fotos', '');
    arquivos.reduce(function (p, arq) { return p.then(function () { return reduzir(arq).then(adicionarFoto); }); }, Promise.resolve())
      .catch(function () { erro('fotos', 'Não conseguimos usar esta foto. Tente outra (JPG ou PNG).'); });
  }
  function reduzir(arq) {
    return new Promise(function (ok, nao) {
      if (!/^image\//.test(arq.type)) return nao(Error('tipo'));
      var url = URL.createObjectURL(arq), img = new Image();
      img.onload = function () {
        var esc = Math.min(1, MAX_LADO / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * esc)); c.height = Math.max(1, Math.round(img.naturalHeight * esc));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var dataUrl = c.toDataURL('image/jpeg', 0.82), base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
        if (base64.length * 3 / 4 > MAX_BYTES) return nao(Error('grande'));
        ok({ base64: base64, previa: dataUrl });
      };
      img.onerror = function () { URL.revokeObjectURL(url); nao(Error('imagem')); };
      img.src = url;
    });
  }
  function adicionarFoto(f) {
    if (estado.fotos.length >= MAX_FOTOS) return;
    estado.fotos.push(f);
    desenharFotos();
  }
  function desenharFotos() {
    var lugar = $('[data-fotos]');
    lugar.textContent = '';
    estado.fotos.forEach(function (f, i) {
      var fig = document.createElement('figure'), img = document.createElement('img'), x = document.createElement('button');
      img.src = f.previa; img.alt = 'Foto ' + (i + 1) + ' do equipamento';
      x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Remover a foto ' + (i + 1));
      x.addEventListener('click', function () { estado.fotos.splice(i, 1); desenharFotos(); });
      fig.appendChild(img); fig.appendChild(x); lugar.appendChild(fig);
    });
    mostrar($('[data-foto]'), estado.fotos.length < MAX_FOTOS);
    if ($('[data-camera]')) mostrar($('[data-camera]'), estado.fotos.length < MAX_FOTOS);
  }

  /* ---------- origem do anúncio (o mesmo clique guardado pelo assets/oc-tracking.js); devolve uma promessa do código ---------- */
  function codigoDoAnuncio() {
    var v = null;
    try { v = localStorage.getItem('oc_clk'); } catch (x) { v = null; }
    if (!v) { var m = document.cookie.match(/(?:^|;\s*)oc_clk=([^;]*)/); if (m) try { v = decodeURIComponent(m[1]); } catch (x) { v = null; } }
    try { v = v ? JSON.parse(v) : null; } catch (x) { v = null; }
    if (!v || !v.ate || v.ate < Date.now() || !(v.gclid || v.gbraid || v.wbraid || v.fbclid)) return Promise.resolve('');
    var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', c = '', r = new Uint8Array(6);
    (window.crypto || window.msCrypto).getRandomValues(r);
    for (var i = 0; i < 6; i++) c += A.charAt(r[i] % 32);
    var corpo = { codigo: c, publico: 'cliente', base: 'politica', version: 'politica-2026-12-05' };
    ['gclid', 'gbraid', 'wbraid', 'fbclid'].forEach(function (k) { if (v[k]) corpo[k] = v[k]; });
    // Meta (item 46): os cookies _fbc e _fbp, quando o Pixel está no site.
    ['_fbc', '_fbp'].forEach(function (k) { var m = document.cookie.match(new RegExp('(?:^|;\\s*)' + k + '=([^;]*)')); if (m) corpo[k.slice(1)] = m[1].slice(0, 600); });
    // Registra o código ANTES do pedido (a API só liga o código ao pedido se ele já existir). Até 2,5 s; se falhar, o pedido segue sem ele.
    var espera = new Promise(function (ok) { setTimeout(function () { ok(''); }, 2500); });
    var registro = fetch(API + '/publico/codigo-atendimento', { method: 'POST', mode: 'cors', credentials: 'omit', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) })
      .then(function (r) { return r.status === 204 ? c : ''; }).catch(function () { return ''; });
    return Promise.race([registro, espera]);
  }

  /* ---------- envio ---------- */
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (estado.enviando) return;
    iniciar(); lerChips(); limparErros();
    var s = { campinas: !!campinas && !noComputadorCampinasV2(), home: HOME, equipamento: estado.equipamento, defeitos: estado.defeitos, relato: form.elements.relato.value, marcaModelo: form.elements.marcaModelo.value,
      cep: form.elements.cep.value, cobertura: !!(estado.local && estado.local.cobertura === 'existe' && estado.taxa), nome: form.elements.nome.value,
      rua: form.elements.rua.value, numero: form.elements.numero.value, complemento: form.elements.complemento.value, quando: estado.quando,
      whatsappBruto: form.elements.whatsapp.value, aceite: form.elements.aceite.checked, fotos: estado.fotos,
      prazoOpcional: !!larguraCampinasV2, segundoEquipamento: form.elements.segundoEquipamento ? form.elements.segundoEquipamento.value : '' };
    var problemas = U.conferir(s), campos = Object.keys(problemas);
    // Item 24 do lote 13/12: a consulta do CEP falhou (sem rede) e nada está em curso: tenta de novo no toque, em vez de ficar em "Aguarde".
    if (!s.cobertura && U.cepValido(s.cep) && !cepConsultando) consultarCep();
    campos.forEach(function (c) { erro(c, problemas[c]); });
    if (campos.length) { var p = raiz.querySelector('[data-erro="' + campos[0] + '"]'); if (p && p.scrollIntoView) p.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    s.whatsapp = U.whatsapp(s.whatsappBruto).valor; s.taxaVersao = estado.taxa.versao; s.fotos = estado.fotos;
    var botao = $('[data-enviar]');
    estado.enviando = true; botao.disabled = true; botao.textContent = 'Enviando…';
    codigoDoAnuncio().then(function (c) { s.codigoAtendimento = c; return pedir('POST', '/publico/formulario/pedido', U.montarPedido(s)); }).then(function (r) {
      estado.enviando = false; botao.disabled = false; botao.textContent = 'Solicitar atendimento';
      if (r.status === 201 && r.corpo && r.corpo.codigo) {
        evento('formulario_enviado');
        var pendente = { codigo: r.corpo.codigo, numero: r.corpo.numero, token: r.corpo.token, expiraEm: r.corpo.expiraEm, link: r.corpo.whatsapp, nome: s.nome.trim(), resumo: resumo(s) };
        try { sessionStorage.setItem(CHAVE_PENDENTE, JSON.stringify(pendente)); } catch (x) { /* sem sessionStorage: segue sem guardar */ }
        telaA(pendente);
        return;
      }
      var e = U.erroDaApi(r.status, r.corpo);
      if (e.tipo === 'fora') { reiniciarLocal(); todos('[data-cidade]').forEach(function (x) { x.textContent = (e.cidade || '') + '/' + (e.uf || ''); }); mostrar($('[data-fora]'), true); mostrar($('[data-enviar]'), false); mostrar($('.ocf-nota'), false); return; }
      if (e.tipo === 'taxa' && e.taxa) { aplicarTaxa(e.taxa); form.elements.aceite.checked = false; erro('aceite', 'A taxa de visita mudou para ' + U.reais(e.taxa.valorCentavos) + '. Confira e aceite de novo.'); return; }
      if (e.tipo === 'campo') { erro(e.campo, e.mensagem); return; }
      if (e.tipo === 'geral') { erro('aceite', e.mensagem); return; }
      falha();
    }).catch(function () { estado.enviando = false; botao.disabled = false; botao.textContent = 'Solicitar atendimento'; falha(); });
  });
  function resumo(s) {
    var nomeEq = '';
    var chip = raiz.querySelector('.ocf-chip[data-campo="equipamento"][aria-pressed="true"]');
    if (campinas) nomeEq = campinas; else if (chip) nomeEq = chip.textContent; else { var leg = raiz.querySelector('.ocf-form legend'); nomeEq = leg ? leg.textContent.replace(/^Sobre (a sua|o seu) /, '') : ''; nomeEq = nomeEq.charAt(0).toUpperCase() + nomeEq.slice(1); }
    var o = s.defeitos.length ? s.defeitos.join(', ') : String(s.relato || '').trim().slice(0, 80);
    return { titulo: (nomeEq + ' ' + String(s.marcaModelo || '').trim()).trim(), oque: o, lugar: estado.local ? estado.local.bairro + ', ' + estado.local.cidade + '/' + estado.local.uf : '' };
  }

  /* ---------- Tela A (confirmar pelo WhatsApp) e Tela B (pedido recebido) ---------- */
  var vigia = null;
  // Tela A aprovada (Pablo, 13/12 14:18): ocupa a tela inteira; o resto da página (seções, chamadas, botão flutuante) some.
  // Some por estilo e não por hidden: o botão flutuante tem display próprio, que venceria o hidden.
  var ocultos = [];
  function foco(sim) {
    ocultos.forEach(function (o) { o.el.style.display = o.antes; }); ocultos = [];
    raiz.classList.toggle('ocf-foco', sim);
    if (!sim) return;
    for (var el = raiz; el && el.parentElement && el !== document.body; el = el.parentElement) {
      Array.prototype.forEach.call(el.parentElement.children, function (irmao) {
        if (irmao !== el && !irmao.hidden && !/^(SCRIPT|STYLE|LINK|META|NOSCRIPT)$/.test(irmao.tagName)) { ocultos.push({ el: irmao, antes: irmao.style.display }); irmao.style.display = 'none'; }
      });
    }
    todos('.ocf-intro').forEach(function (intro) { ocultos.push({ el: intro, antes: intro.style.display }); intro.style.display = 'none'; });
  }
  function qrComputador(link) {
    var lugar = $('[data-qr]');
    mostrar(lugar, false);
    if (U.sistema(navigator.userAgent) !== 'outro') return;
    function desenhar() {
      if ($('[data-confirmar]').href !== link) return;
      var q = window.qrcode(0, 'M');
      q.addData(link);
      q.make();
      lugar.innerHTML = q.createSvgTag({ cellSize: 4, margin: 16, scalable: true, alt: 'Confirme a ordem de serviço pelo WhatsApp' });
      mostrar(lugar, true);
    }
    if (window.qrcode) return desenhar();
    var script = document.createElement('script');
    script.src = '/assets/qrcode.js';
    script.onload = desenhar;
    document.head.appendChild(script);
  }
  function telaA(p) {
    var confirmacao = U.confirmacaoOrdem(p.numero, p.link);
    if (!confirmacao) {
      try { sessionStorage.removeItem(CHAVE_PENDENTE); } catch (x) { /* sem sessionStorage */ }
      falha();
      return;
    }
    mostrar(form, false); mostrar($('[data-tela-b]'), false);
    var a = $('[data-tela-a]');
    $('[data-mensagem]').textContent = confirmacao.texto;
    $('[data-confirmar]').href = confirmacao.link;
    var rotulo = $('[data-copiar-rotulo]');
    if (rotulo) rotulo.textContent = 'Copiar';
    var status = $('[data-copia-status]');
    if (status) status.textContent = '';
    mostrar($('[data-vencido]'), false);
    qrComputador(confirmacao.link);
    foco(true);
    mostrar(a, true);
    window.scrollTo(0, 0);
    a.focus({ preventScroll: true });
    acompanhar(p);
  }
  $('[data-copiar]').addEventListener('click', function () {
    var mensagem = $('[data-mensagem]'), rotulo = $('[data-copiar-rotulo]') || this;
    var status = $('[data-copia-status]'), texto = mensagem.textContent;
    function pronto() {
      rotulo.textContent = 'Copiado';
      if (status) status.textContent = 'Mensagem copiada.';
    }
    function copiarAlternativo() {
      var campo = document.createElement('textarea');
      campo.value = texto;
      campo.setAttribute('readonly', '');
      campo.style.position = 'fixed';
      campo.style.opacity = '0';
      document.body.appendChild(campo);
      campo.select();
      var copiou = false;
      try { copiou = document.execCommand('copy'); } catch (e) { /* A seleção manual continua disponível. */ }
      campo.remove();
      if (copiou) pronto();
      else if (status) status.textContent = 'Selecione e copie a mensagem acima.';
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(pronto, copiarAlternativo);
    else copiarAlternativo();
  });
  // WhatsApp: formata enquanto digita (só quando o cursor está no fim, para não pular no meio da correção).
  if (form.elements.whatsapp) form.elements.whatsapp.addEventListener('input', function (ev) {
    var c = this, fim = c.selectionStart === c.value.length;
    if (!fim || (ev.inputType && ev.inputType.indexOf('delete') === 0)) return;
    var novo = U.mascaraFone(c.value); if (novo !== c.value) c.value = novo;
  });
  // Botão flutuante do WhatsApp: some enquanto o formulário está na tela do celular (cobria o "Não sei meu CEP", a foto e a dica).
  var cartao = $('.ocf-cartao');
  if (cartao && window.IntersectionObserver) new IntersectionObserver(function (es) {
    document.documentElement.classList.toggle('ocf-form-na-tela', es[0].isIntersecting);
  }).observe(cartao);
  // Toque no botão do WhatsApp: no celular, abre o aplicativo (veja U.linksWhatsApp); no computador, segue o wa.me.
  $('[data-confirmar]').addEventListener('click', function (ev) {
    var links = U.linksWhatsApp(this.href), qual = U.sistema(navigator.userAgent);
    if (!links || qual === 'outro') return;
    ev.preventDefault();
    if (qual === 'android') { window.location.href = links.android; return; }
    var saiu = false, marcar = function () { if (document.hidden) saiu = true; };
    document.addEventListener('visibilitychange', marcar);
    window.location.href = links.ios;
    setTimeout(function () {
      document.removeEventListener('visibilitychange', marcar);
      if (!saiu && !document.hidden) window.location.href = links.web;
    }, 1500);
  });
  function acompanhar(p) {
    if (vigia) clearInterval(vigia);
    var fim = Date.parse(p.expiraEm) + 60000;
    var olhar = function () {
      if (Date.now() > fim) { pararVigia(); mostrar($('[data-vencido]'), true); return; }
      if (document.hidden) return;
      pedir('GET', '/publico/formulario/pedido/' + encodeURIComponent(p.codigo) + '?t=' + encodeURIComponent(p.token)).then(function (r) {
        if (r.status !== 200 || !r.corpo) return;
        if (r.corpo.estado === 'confirmado') { pararVigia(); telaB(p); }
        else if (r.corpo.estado === 'vencido') { pararVigia(); mostrar($('[data-vencido]'), true); try { sessionStorage.removeItem(CHAVE_PENDENTE); } catch (x) { /* nada */ } }
      }).catch(function () { /* tenta de novo no próximo ciclo */ });
    };
    vigia = setInterval(olhar, 4000);
    document.addEventListener('visibilitychange', olhar);
    olhar();
  }
  function pararVigia() { if (vigia) clearInterval(vigia); vigia = null; }
  function telaB(p) {
    try { sessionStorage.removeItem(CHAVE_PENDENTE); } catch (x) { /* nada */ }
    evento('formulario_confirmado');
    mostrar($('[data-tela-a]'), false); foco(false);
    $('[data-nome]').textContent = p.nome;
    $('[data-numero-ordem]').textContent = p.numero;
    var r = $('[data-resumo]'); r.textContent = '';
    var b = document.createElement('b'); b.textContent = p.resumo.titulo; r.appendChild(b);
    if (p.resumo.oque) r.appendChild(document.createTextNode(' · ' + p.resumo.oque));
    if (p.resumo.lugar) { r.appendChild(document.createElement('br')); r.appendChild(document.createTextNode(p.resumo.lugar)); }
    r.appendChild(document.createElement('br')); r.appendChild(document.createTextNode('Ordem de serviço nº ' + p.numero));
    var t = $('[data-tela-b]'); mostrar(t, true); if (t.scrollIntoView) t.scrollIntoView({ block: 'start' }); t.focus({ preventScroll: true });
  }
  $('[data-recomecar]').addEventListener('click', function () {
    pararVigia();
    try { sessionStorage.removeItem(CHAVE_PENDENTE); } catch (x) { /* nada */ }
    mostrar($('[data-tela-a]'), false); foco(false); mostrar(form, true);
    form.elements.aceite.checked = false;
    form.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });

  /* Pedido ainda esperando confirmação nesta aba (recarregou a página): volta para a Tela A. */
  try {
    var guardado = JSON.parse(sessionStorage.getItem(CHAVE_PENDENTE) || 'null');
    if (guardado && Date.parse(guardado.expiraEm) > Date.now()) telaA(guardado); else if (guardado) sessionStorage.removeItem(CHAVE_PENDENTE);
  } catch (x) { /* sem sessionStorage */ }
})();
