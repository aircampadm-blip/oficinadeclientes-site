/* Oficina de Clientes: envia ao GTM cada clique no WhatsApp (evento whatsapp_click). */
(function(){
  var equip=['geladeiras','refrigeracao-comercial','camara-fria','maquinas-de-lavar','lava-e-seca','micro-ondas','adegas','bebedouros','ar-condicionado','climatizadores'];
  var segs=location.pathname.split('/');
  var area=segs.indexOf('parceiros')>-1?'parceiros':'home';
  equip.forEach(function(q){if(segs.indexOf(q)>-1)area=q});
  var publico=area==='parceiros'?'tecnico':'cliente';
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href*="wa.me/"],a[href*="api.whatsapp.com"]');
    if(!a)return;
    window.dataLayer=window.dataLayer||[];
    window.dataLayer.push({
      event:'whatsapp_click',
      oc_publico:a.getAttribute('data-publico')||publico, /* data-publico no link vence a regra por pagina */
      oc_pagina:location.pathname,
      oc_equipamento:equip.indexOf(area)>-1?area:'geral',
      oc_defeito:a.getAttribute('data-defeito')||'geral',
      oc_posicao:(a.className||'link').toString().split(' ')[0]
    });
  },true);
})();
