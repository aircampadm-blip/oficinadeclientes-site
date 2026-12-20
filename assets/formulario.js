/* Oficina de Clientes · Chat Conversacional Rápido da Clara no Site (#formulario).
   Sem dependências. Conduz o cliente em 3 passos rápidos (Equipamento -> Problema -> CEP ou Bairro/Cidade)
   e entrega o resumo pronto no WhatsApp (19) 99517-6568, compatível com assets/oc-tracking.js. */
(function () {
  'use strict';

  var WHATSAPP_PADRAO = '5519995176568';

  var DEFEITOS_POR_EQUIPAMENTO = {
    'geladeira': ['Não gela o refrigerador', 'Não congela o freezer', 'Ambos não funcionam', 'Não liga', 'Gela pouco'],
    'maquina-de-lavar': ['Não liga', 'Não centrifuga', 'Não puxa água', 'Não solta a água', 'Vaza água'],
    'lava-e-seca': ['Não liga', 'Não seca', 'Não centrifuga', 'Vaza água', 'Mostra código de erro'],
    'ar-condicionado': ['Não gela', 'Não liga', 'Pinga água', 'Faz barulho', 'Mostra código de erro'],
    'micro-ondas': ['Não esquenta', 'Não liga', 'Prato não gira', 'Faísca dentro'],
    'refrigeracao-comercial': ['Não gela', 'Não liga', 'Gela pouco', 'Acumula gelo'],
    'camara-fria': ['Não atinge a temperatura', 'Não liga', 'Acumula gelo', 'Vaza água'],
    'adegas-climatizadas': ['Não gela', 'Não liga', 'Gela pouco', 'Faz barulho'],
    'bebedouros': ['Não gela a água', 'Não liga', 'Vaza água'],
    'climatizadores-de-ar': ['Não liga', 'Não sai vento', 'Não umidifica', 'Vaza água'],
  };

  /* ---------- funções puras (também testadas em tools/formulario.test.mjs) ---------- */
  var U = {};
  U.digitos = function (v) { return String(v == null ? '' : v).replace(/\D/g, ''); };
  U.cepValido = function (v) { return /^\d{8}$/.test(U.digitos(v)); };
  U.formatarCep = function (v) { var d = U.digitos(v).slice(0, 8); return d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; };
  U.reais = function (centavos) { return 'R$ ' + (centavos / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };

  U.extrairCepDoLocal = function (texto) {
    var limpo = String(texto || '').trim();
    var m = limpo.match(/\b(\d{5})-?(\d{3})\b/);
    if (m) return m[1] + m[2];
    var d = U.digitos(limpo);
    return d.length === 8 && /^[\d\s-]+$/.test(limpo) ? d : '';
  };

  U.montarProblema = function (defeitos, relato) {
    var partes = [];
    if (Array.isArray(defeitos) && defeitos.length) partes.push(defeitos.join(', '));
    var r = String(relato || '').trim();
    if (r) partes.push(r);
    return partes.join(' — ');
  };

  U.montarResumoClara = function (dados) {
    var equip = String(dados && dados.equipamentoNome || 'Equipamento').trim();
    var prob = String(dados && dados.problema || '').trim();
    var endereco = String(dados && (dados.endereco || dados.local) || '').trim();
    return [
      'Olá, Clara! Quero solicitar atendimento:',
      '• Equipamento: ' + equip,
      '• Problema: ' + prob,
      '• Endereço: ' + endereco,
    ].join('\n');
  };

  U.linkClaraWhatsApp = function (dados, numero) {
    var wa = U.digitos(numero || WHATSAPP_PADRAO) || WHATSAPP_PADRAO;
    return 'https://wa.me/' + wa + '?text=' + encodeURIComponent(U.montarResumoClara(dados));
  };

  U.DEFEITOS_POR_EQUIPAMENTO = DEFEITOS_POR_EQUIPAMENTO;

  if (typeof window !== 'undefined') window.ocfUtil = U;
  if (typeof document === 'undefined') return;

  function iniciar(secao) {
    var api = (secao.getAttribute('data-api') || '').replace(/\/+$/, '');
    var waNum = secao.getAttribute('data-whatsapp') || WHATSAPP_PADRAO;
    var equipInicialId = secao.getAttribute('data-equipamento') || '';
    var equipInicialNome = secao.getAttribute('data-equipamento-nome') || '';
    var form = secao.querySelector('.ocf-form');
    if (!form) return;

    var elPasso = secao.querySelector('[data-occ-passo]');
    var elPergDefeito = secao.querySelector('[data-occ-perg-defeito]');
    var elChips = secao.querySelector('[data-occ-chips]');
    var inputRelato = form.querySelector('input[name="relato"]');
    var inputLocal = form.querySelector('input[name="local"]');
    var elTaxa = secao.querySelector('[data-occ-taxa]');
    var elTaxaPadrao = secao.querySelector('[data-occ-taxa-padrao]');
    var elResumoTaxa = secao.querySelector('[data-occ-resumo-taxa]');
    var linkWa = secao.querySelector('[data-clara-wa]');
    var btnCopiar = secao.querySelector('[data-occ-copiar]');
    var elCopiaStatus = secao.querySelector('[data-occ-copia-status]');

    var estado = {
      etapa: equipInicialId ? 2 : 1,
      equipamentoId: equipInicialId,
      equipamentoNome: equipInicialNome,
      defeitos: [],
      relato: '',
      localTexto: '',
      localResolvido: '',
      cepConsultado: '',
      taxaTexto: '',
    };

    function erro(campo, msg) {
      var el = secao.querySelector('[data-erro="' + campo + '"]');
      if (el) el.textContent = msg || '';
    }

    function textoLocalFinal() {
      return estado.localResolvido || estado.localTexto.trim();
    }

    function textoTaxaFinal() {
      return estado.taxaTexto || 'A visita técnica só é cobrada se o orçamento não for aprovado. A Clara confirma o valor da sua região no WhatsApp.';
    }

    function renderChipsEquipamento(id) {
      if (!elChips) return;
      var lista = DEFEITOS_POR_EQUIPAMENTO[id] || ['Parou de funcionar', 'Não gela / não esquenta', 'Vaza água', 'Faz barulho'];
      elChips.innerHTML = '';
      lista.forEach(function (nome) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'ocf-chip occ-defeito-chip';
        b.setAttribute('data-campo', 'defeitos');
        b.setAttribute('data-valor', nome);
        b.setAttribute('aria-pressed', estado.defeitos.indexOf(nome) !== -1 ? 'true' : 'false');
        b.textContent = nome;
        elChips.appendChild(b);
      });
    }

    function atualizarResumo() {
      var prob = U.montarProblema(estado.defeitos, estado.relato);
      var local = textoLocalFinal();
      var rEq = secao.querySelector('[data-occ-resumo="equipamento"]');
      var rPr = secao.querySelector('[data-occ-resumo="problema"]');
      var rLo = secao.querySelector('[data-occ-resumo="local"]');
      if (rEq) rEq.textContent = estado.equipamentoNome || 'Equipamento';
      if (rPr) rPr.textContent = prob;
      if (rLo) rLo.textContent = local;
      if (elResumoTaxa) elResumoTaxa.textContent = textoTaxaFinal();

      if (linkWa) {
        // Remove data-oc-href para que assets/oc-tracking.js anexe o código de atendimento atualizado ao clicar.
        linkWa.removeAttribute('data-oc-href');
        linkWa.setAttribute('href', U.linkClaraWhatsApp({
          equipamentoNome: estado.equipamentoNome,
          problema: prob,
          local: local,
        }, waNum));
        if (prob) linkWa.setAttribute('data-defeito', prob.slice(0, 80));
      }
    }

    function mostrarEtapa(n) {
      estado.etapa = n;
      if (elPasso) elPasso.textContent = n <= 3 ? ('Passo ' + n + ' de 3') : 'Pronto para enviar';

      secao.querySelectorAll('[data-occ-etapa]').forEach(function (box) {
        box.hidden = Number(box.getAttribute('data-occ-etapa')) !== n;
      });

      var resp1 = secao.querySelector('[data-occ-resp="1"]');
      var resp2 = secao.querySelector('[data-occ-resp="2"]');
      var resp3 = secao.querySelector('[data-occ-resp="3"]');
      var t1 = secao.querySelector('[data-occ-resp-texto="1"]');
      var t2 = secao.querySelector('[data-occ-resp-texto="2"]');
      var t3 = secao.querySelector('[data-occ-resp-texto="3"]');

      if (t1) t1.textContent = estado.equipamentoNome;
      if (t2) t2.textContent = U.montarProblema(estado.defeitos, estado.relato);
      if (t3) t3.textContent = textoLocalFinal();

      if (resp1) resp1.hidden = !(n > 1 && n < 4 && estado.equipamentoNome);
      if (resp2) resp2.hidden = !(n > 2 && n < 4 && U.montarProblema(estado.defeitos, estado.relato));
      if (resp3) resp3.hidden = true;

      if (n === 4) atualizarResumo();
    }

    var consultaSeq = 0;
    function consultarCepOpcional(cep) {
      if (!api || !U.cepValido(cep) || estado.cepConsultado === cep) return;
      estado.cepConsultado = cep;
      var seq = ++consultaSeq;
      var q = '?cep=' + encodeURIComponent(cep) + (estado.equipamentoId ? '&equipamento=' + encodeURIComponent(estado.equipamentoId) : '');
      fetch(api + '/publico/formulario/cep' + q, { method: 'GET', credentials: 'omit' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (seq !== consultaSeq || !d || !d.cidade) return;
          var partes = [];
          if (d.rua) partes.push(d.rua);
          if (d.bairro) partes.push(d.bairro);
          partes.push(d.cidade + (d.uf ? '/' + d.uf : ''));
          // Só substitui o texto pelo endereço da API se o cliente digitou apenas o CEP; se já escreveu rua/número, preserva o que digitou.
          var soCep = /^[\d\s-]+$/.test(estado.localTexto.trim());
          if (soCep) {
            estado.localResolvido = partes.join(', ') + ' (CEP ' + U.formatarCep(cep) + ')';
          }
          if (d.taxa && typeof d.taxa.centavos === 'number' && d.taxa.centavos > 0) {
            estado.taxaTexto = d.cidade + (d.uf ? '/' + d.uf : '') + ' · Taxa de visita: ' + U.reais(d.taxa.centavos) + ' — cobrada só se você não aprovar o orçamento.';
          } else {
            estado.taxaTexto = partes.join(', ') + ' · A visita técnica só é cobrada se o orçamento não for aprovado.';
          }
          if (elTaxa) {
            elTaxa.textContent = estado.taxaTexto;
            elTaxa.hidden = false;
          }
          if (elTaxaPadrao) elTaxaPadrao.hidden = true;
          if (estado.etapa === 4) atualizarResumo();
        })
        .catch(function () {
          // Nunca travar o visitante se a API de CEP oscilar.
        });
    }

    // Delegação de cliques dentro do chat
    secao.addEventListener('click', function (ev) {
      var btnEq = ev.target.closest('button[data-campo="equipamento"]');
      if (btnEq) {
        var id = btnEq.getAttribute('data-valor') || '';
        var nome = btnEq.textContent.trim();
        secao.querySelectorAll('button[data-campo="equipamento"]').forEach(function (b) {
          b.setAttribute('aria-pressed', b === btnEq ? 'true' : 'false');
        });
        var mudou = estado.equipamentoId !== id;
        estado.equipamentoId = id;
        estado.equipamentoNome = nome;
        if (mudou) {
          estado.defeitos = [];
          estado.cepConsultado = '';
          renderChipsEquipamento(id);
        }
        if (elPergDefeito) elPergDefeito.textContent = 'Entendi! O que está acontecendo com ' + nome.toLowerCase() + '?';
        erro('equipamento', '');
        mostrarEtapa(2);
        return;
      }

      var btnDef = ev.target.closest('button[data-campo="defeitos"]');
      if (btnDef) {
        var val = btnDef.getAttribute('data-valor') || '';
        var ativo = btnDef.getAttribute('aria-pressed') === 'true';
        btnDef.setAttribute('aria-pressed', ativo ? 'false' : 'true');
        if (ativo) {
          estado.defeitos = estado.defeitos.filter(function (x) { return x !== val; });
        } else if (estado.defeitos.indexOf(val) === -1) {
          estado.defeitos.push(val);
        }
        erro('defeitos', '');
        return;
      }

      var btnAv = ev.target.closest('[data-occ-avancar]');
      if (btnAv) {
        var passo = Number(btnAv.getAttribute('data-occ-avancar'));
        if (passo === 2) {
          estado.relato = inputRelato ? inputRelato.value.trim() : '';
          if (!estado.defeitos.length && estado.relato.length < 3) {
            erro('defeitos', 'Escolha uma opção acima ou conte rapidinho o que está acontecendo.');
            if (inputRelato) inputRelato.focus();
            return;
          }
          erro('defeitos', '');
          mostrarEtapa(3);
          if (inputLocal) inputLocal.focus();
          return;
        }
        if (passo === 3) {
          estado.localTexto = inputLocal ? inputLocal.value.trim() : '';
          if (estado.localTexto.length < 3) {
            erro('local', 'Informe o endereço completo para o atendimento.');
            if (inputLocal) inputLocal.focus();
            return;
          }
          erro('local', '');
          var cep = U.extrairCepDoLocal(estado.localTexto);
          if (cep) consultarCepOpcional(cep);
          mostrarEtapa(4);
          return;
        }
      }

      var btnIr = ev.target.closest('[data-occ-ir]');
      if (btnIr) {
        var destino = Number(btnIr.getAttribute('data-occ-ir'));
        if (destino >= 1 && destino <= 3) mostrarEtapa(destino);
        return;
      }

      if (btnCopiar && ev.target.closest('[data-occ-copiar]')) {
        var resumo = U.montarResumoClara({
          equipamentoNome: estado.equipamentoNome,
          problema: U.montarProblema(estado.defeitos, estado.relato),
          local: textoLocalFinal(),
        });
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(resumo).then(function () {
            if (elCopiaStatus) elCopiaStatus.textContent = 'Resumo copiado!';
          }).catch(function () {
            if (elCopiaStatus) elCopiaStatus.textContent = 'Selecione e copie o resumo acima.';
          });
        }
      }
    });

    if (inputRelato) {
      inputRelato.addEventListener('input', function () {
        estado.relato = inputRelato.value;
        erro('defeitos', '');
      });
      inputRelato.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          var b = secao.querySelector('[data-occ-avancar="2"]');
          if (b) b.click();
        }
      });
    }

    if (inputLocal) {
      inputLocal.addEventListener('input', function () {
        estado.localTexto = inputLocal.value;
        estado.localResolvido = '';
        estado.taxaTexto = '';
        if (elTaxa) elTaxa.hidden = true;
        if (elTaxaPadrao) elTaxaPadrao.hidden = false;
        erro('local', '');
        var cep = U.extrairCepDoLocal(estado.localTexto);
        if (cep) consultarCepOpcional(cep);
      });
      inputLocal.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          var b = secao.querySelector('[data-occ-avancar="3"]');
          if (b) b.click();
        }
      });
    }

    form.addEventListener('submit', function (ev) { ev.preventDefault(); });

    // Cartões de defeito da página pré-selecionam o defeito no Passo 2 do chat.
    document.addEventListener('click', function (ev) {
      var card = ev.target.closest('a[href="#formulario"][data-defeito]');
      if (!card) return;
      var marcar = card.getAttribute('data-marcar') || '';
      var texto = card.getAttribute('data-defeito') || '';
      if (estado.equipamentoId) {
        if (marcar) {
          var btn = secao.querySelector('button[data-campo="defeitos"][data-valor="' + marcar.replace(/"/g, '\\"') + '"]');
          if (btn && btn.getAttribute('aria-pressed') !== 'true') btn.click();
        } else if (texto && inputRelato && !inputRelato.value.trim()) {
          inputRelato.value = texto;
          estado.relato = texto;
        }
        mostrarEtapa(2);
      }
    });

    // Oculta o botão flutuante do WhatsApp no celular enquanto o chat da Clara estiver na tela.
    if (typeof IntersectionObserver === 'function') {
      new IntersectionObserver(function (entries) {
        document.documentElement.classList.toggle('ocf-form-na-tela', entries[0].isIntersecting);
      }, { threshold: 0.15 }).observe(secao);
    }
  }

  function boot() {
    document.querySelectorAll('section#formulario.ocf').forEach(iniciar);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
