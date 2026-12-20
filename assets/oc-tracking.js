/* Oficina de Clientes: envia ao GTM cada clique no WhatsApp (evento whatsapp_click),
   guarda o clique do anuncio (gclid/gbraid/wbraid, fbclid do Meta, utm; 90 dias, no proprio dominio)
   e o repassa ao portal (URL) e ao atendimento (codigo curto na mensagem). */
(function(){
  var equip=['geladeiras','refrigeracao-comercial','camara-fria','maquinas-de-lavar','lava-e-seca','micro-ondas','adegas','bebedouros','ar-condicionado','climatizadores'];
  var segs=location.pathname.split('/');
  var area=segs.indexOf('parceiros')>-1?'parceiros':'home';
  equip.forEach(function(q){if(segs.indexOf(q)>-1)area=q});
  var publico=area==='parceiros'?'tecnico':'cliente';

  /* ---- clique do anuncio ---- */
  var CHAVE='oc_clk',DIAS=90,IDS=['gclid','gbraid','wbraid','fbclid'],GOOGLE=['gclid','gbraid','wbraid'];
  var UTM=['utm_source','utm_medium','utm_campaign','utm_term','utm_content'];
  var REGISTRO='https://portal.oficinadeclientes.com.br/publico/codigo-atendimento';
  var VERSAO='politica-2026-12-05';
  function ler(){
    var v=null;
    try{v=localStorage.getItem(CHAVE)}catch(e){}
    if(!v){var m=document.cookie.match(/(?:^|;\s*)oc_clk=([^;]*)/);if(m)try{v=decodeURIComponent(m[1])}catch(e){}}
    try{v=v?JSON.parse(v):null}catch(e){v=null}
    if(v&&(!v.ate||v.ate<Date.now()))v=null;
    return v;
  }
  function gravar(o){
    var s=JSON.stringify(o);
    try{localStorage.setItem(CHAVE,s)}catch(e){}
    try{document.cookie=CHAVE+'='+encodeURIComponent(s)+';max-age='+(DIAS*86400)+';path=/;SameSite=Lax'+(location.protocol==='https:'?';Secure':'')}catch(e){}
  }
  function temId(o){return !!(o&&(o.gclid||o.gbraid||o.wbraid||o.fbclid))}
  var clk=ler();
  try{
    var q=new URLSearchParams(location.search),novo={},algum=false;
    IDS.concat(UTM).forEach(function(k){var x=q.get(k);if(x){novo[k]=x.slice(0,300);algum=true}});
    /* visita sem identificador nao sobrescreve um clique de anuncio guardado */
    if(algum&&(temId(novo)||!temId(clk))){
      novo.entrada=location.pathname;novo.data=new Date().toISOString();novo.ate=Date.now()+DIAS*86400000;
      gravar(novo);clk=novo;
    }
  }catch(e){}

  function codigo(){
    var A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',c='',r=new Uint8Array(6);
    (window.crypto||window.msCrypto).getRandomValues(r);
    for(var i=0;i<6;i++)c+=A.charAt(r[i]%32);
    return c;
  }
  /* o portal so le o clique do Google; o registro do codigo leva tambem o do Meta (fbclid e os cookies _fbc/_fbp, se o Pixel estiver no site) */
  function ids(o){var r={};GOOGLE.forEach(function(k){if(o&&o[k])r[k]=o[k]});return r}
  function cookie(n){var m=document.cookie.match(new RegExp('(?:^|;\\s*)'+n+'=([^;]*)'));return m?m[1].slice(0,600):''}
  function todosIds(o){var r=ids(o);if(o&&o.fbclid)r.fbclid=o.fbclid;var c=cookie('_fbc'),p=cookie('_fbp');if(c)r.fbc=c;if(p)r.fbp=p;return r}

  function evento(nome,a,extra){
    window.dataLayer=window.dataLayer||[];
    var d={
      event:nome,
      oc_publico:a.getAttribute('data-publico')||publico, /* data-publico no link vence a regra por pagina */
      oc_pagina:location.pathname,
      oc_equipamento:equip.indexOf(area)>-1?area:'geral',
      oc_defeito:a.getAttribute('data-defeito')||'geral',
      oc_posicao:(a.className||'link').toString().split(' ')[0]
    };
    for(var k in extra)d[k]=extra[k];
    window.dataLayer.push(d);
  }

  function sistema(ua){
    ua=String(ua||'');
    if(/Android/i.test(ua))return 'android';
    if(/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&/Mobile/i.test(ua)))return 'ios';
    return 'outro';
  }
  function linksWhatsApp(link){
    var m=/^https:\/\/wa\.me\/(\d{10,15})(?:\?text=([^#]*))?/.exec(String(link||''));
    if(!m)return null;
    var query='phone='+m[1]+(m[2]?'&text='+m[2]:'');
    return {
      web:link,
      android:'intent://send?'+query+'#Intent;scheme=whatsapp;S.browser_fallback_url='+encodeURIComponent(link)+';end',
      ios:'whatsapp://send?'+query
    };
  }
  function abrirDiretoNoApp(link,e){
    var qual=sistema(navigator&&navigator.userAgent);
    var links=linksWhatsApp(link);
    if(!links||qual==='outro'||!e||typeof e.preventDefault!=='function')return false;
    e.preventDefault();
    if(qual==='android'){location.href=links.android;return true;}
    var saiu=false,marcar=function(){if(document.hidden)saiu=true;};
    if(document.addEventListener)document.addEventListener('visibilitychange',marcar);
    location.href=links.ios;
    setTimeout(function(){
      if(document.removeEventListener)document.removeEventListener('visibilitychange',marcar);
      if(!saiu&&!document.hidden)location.href=links.web;
    },1500);
    return true;
  }

  document.addEventListener('click',function(e){
    if(!e.target.closest)return;
    var a=e.target.closest('a[href*="wa.me/"],a[href*="api.whatsapp.com"]');
    if(a){
      var extra={};
      var destino=a.getAttribute('href');
      if(temId(clk)){
        try{
          /* codigo novo a cada clique, sempre sobre o link original */
          var orig=a.getAttribute('data-oc-href')||a.getAttribute('href');
          a.setAttribute('data-oc-href',orig);
          var c=codigo(),u=new URL(orig,location.href);
          var t=(u.searchParams.get('text')||'')+'\n\nCódigo de atendimento: '+c;
          u.search='?text='+encodeURIComponent(t);
          destino=u.toString();
          a.setAttribute('href',destino);
          extra.oc_codigo=c;
          var corpo=todosIds(clk);corpo.codigo=c;corpo.publico=a.getAttribute('data-publico')||publico;corpo.base='politica';corpo.version=VERSAO;
          if(navigator.sendBeacon)navigator.sendBeacon(REGISTRO,JSON.stringify(corpo));
        }catch(x){}
      }
      evento('whatsapp_click',a,extra);
      abrirDiretoNoApp(destino,e);
      return;
    }
    var p=e.target.closest('a[href*="portal.oficinadeclientes.com.br"]');
    if(p){
      /* so o cadastro recebe o clique do anuncio: painel e instalar dao 404 com query string */
      if(temId(clk)&&/\/cadastro\//.test(p.href)){
        try{
          var v=new URL(p.getAttribute('data-oc-href')||p.getAttribute('href'),location.href);
          p.setAttribute('data-oc-href',v.toString());
          var i=ids(clk);for(var k in i)v.searchParams.set(k,i[k]);
          p.setAttribute('href',v.toString());
        }catch(x){}
      }
      evento(/\/cadastro\//.test(p.href)?'cadastro_click':/\/instalar/.test(p.href)?'apk_click':'portal_entrar_click',p,{oc_publico:'tecnico'});
    }
  },true);
})();
