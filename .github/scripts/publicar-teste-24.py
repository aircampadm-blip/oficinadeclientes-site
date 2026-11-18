import os,json,time,urllib.request,urllib.parse,urllib.error,subprocess
from pathlib import Path

base='https://graph.facebook.com/v27.0/'; account='17841475352672752'; token=os.environ['META_ACCESS_TOKEN']
root=Path('midia/instagram/teste-24').resolve(); prefix='https://www.oficinadeclientes.com.br/midia/instagram/teste-24/'
styles=['fotografico','ilustrado','editorial','cinematografico','demonstrativo','institucional']
post=[
 'Quando o telefone para de tocar, depender apenas de indicações pode deixar sua agenda imprevisível. Estruture sua presença digital para ampliar os caminhos de contato.',
 'Como o cliente encontra você? A jornada pode começar por uma busca, seguir pela comparação e terminar em uma conversa. Facilite esse caminho.',
 'Site bonito não basta. A mensagem precisa ser clara e o contato deve estar acessível, especialmente no celular.',
 'E se as indicações pararem? Construa novos caminhos para que as pessoas encontrem seus serviços.',
 'Site ou landing page? O site apresenta sua empresa; a landing page concentra uma oferta e uma ação. Escolha conforme seu objetivo.',
 'Da busca ao contato. Sites e marketing para serviços ajudam a conectar visibilidade, confiança e oportunidades de conversa.'
]
car=[
 'Seu dia está cheio. E o mês que vem? Indicações ajudam, mas não garantem regularidade. Deslize para pensar em novos canais de captação.',
 'O caminho de um novo cliente passa por busca, comparação e confiança. Deslize e veja como facilitar o contato.',
 'Três erros que afastam clientes do seu site: texto confuso, contato escondido e página lenta. Revise esses pontos no seu site.',
 'Você não precisa esperar passivamente pelo próximo cliente. Deslize para refletir sobre estar presente quando alguém procurar seu serviço.',
 'O que uma landing page precisa ter? Oferta clara, uma ação principal e elementos de confiança. Confira os três pontos.',
 'Presença digital funciona melhor em conjunto: ser encontrado, apresentar seu serviço e facilitar a conversa. Deslize para conhecer essa jornada.'
]
reel=[
 'Agenda cheia hoje não garante a agenda do próximo mês. Conheça formas de construir outros caminhos de entrada de clientes.',
 'Da primeira busca ao contato: facilite cada etapa da jornada do seu cliente.',
 'Seu site está afastando oportunidades? Veja três pontos que merecem atenção.',
 'Alguém pode estar buscando seu serviço agora. Esteja presente quando isso acontecer.',
 'Uma landing page precisa deixar claro o que você oferece e como entrar em contato.',
 'Conecte sua presença digital: visibilidade, apresentação e contato.'
]
story=[
 'Seus clientes sabem onde encontrar você? Faça o teste: pesquise pelo seu próprio serviço.',
 'Onde começa a próxima venda? Na busca de quem precisa do seu serviço.',
 'Estar ocupado não é o mesmo que crescer. Planeje sua presença digital.',
 'A próxima oportunidade pode estar a uma busca de distância.',
 'Seu botão de contato está fácil de encontrar? Abra seu site no celular e confira.',
 'Seja encontrado. Gere oportunidades. Marketing para serviços.'
]
# Deliberately interleave formats and styles; none of the 24 repeats.
order=[('post',1),('reel',4),('car',2),('story',5),('post',3),('reel',6),('car',4),('story',1),('post',5),('reel',2),('car',6),('story',3),('post',2),('reel',5),('car',1),('story',4),('post',6),('reel',3),('car',5),('story',2),('post',4),('reel',1),('car',3),('story',6)]
assert len(set(order))==24
texts={'post':post,'car':car,'reel':reel,'story':story}
def api(path,params,post=False):
    data=urllib.parse.urlencode(params).encode(); url=base+path
    req=urllib.request.Request(url if post else url+'?'+data.decode(),data=data if post else None,headers={'Authorization':'Bearer '+token},method='POST' if post else 'GET')
    try:
        with urllib.request.urlopen(req,timeout=60) as response:return json.load(response)
    except urllib.error.HTTPError as e:
        try: err=json.load(e).get('error',{})
        except Exception: err={}
        raise RuntimeError(f'Meta HTTP {e.code}, código {err.get("code")}, subcódigo {err.get("error_subcode")}') from None
def wait_ready(cid):
    for _ in range(60):
        status=api(cid,{'fields':'status_code'}).get('status_code')
        if status=='FINISHED':return
        if status in ('ERROR','EXPIRED','PUBLISHED'):raise RuntimeError(f'Container {status}')
        time.sleep(5)
    raise RuntimeError('Tempo de processamento excedido')
def file_url(name):return prefix+name
def caption(kind,i):return texts[kind][i-1]+'\n\nConheça a Oficina de Clientes pelo link da bio.\n\n#OficinaDeClientes #MarketingDigital #MarketingParaServicos #PresencaDigital'
def upload_video(name,cap):
    path=root/name; data=path.read_bytes(); assert data[4:8]==b'ftyp'
    created=api(account+'/media',{'media_type':'REELS','upload_type':'resumable','caption':cap,'share_to_feed':'true'},True)
    parent=created['id']; uri=created.get('uri') or 'https://rupload.facebook.com/ig-api-upload/v27.0/'+parent
    parsed=urllib.parse.urlparse(uri); assert parsed.scheme=='https' and parsed.netloc=='rupload.facebook.com'
    req=urllib.request.Request(uri,data=data,headers={'Authorization':'OAuth '+token,'offset':'0','file_size':str(len(data)),'Content-Type':'application/octet-stream'},method='POST')
    try:
        with urllib.request.urlopen(req,timeout=180) as response: result=json.load(response)
    except urllib.error.HTTPError as e:raise RuntimeError(f'Upload vídeo HTTP {e.code}') from None
    if not result.get('success'):raise RuntimeError('Upload não confirmado')
    return parent
def persist(report):
    (root/'resultado-24.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
    print(json.dumps(report[-1],ensure_ascii=False),flush=True)
profile=api(account,{'fields':'id,username,media_count'})
if profile.get('username')!='oficinadeclientes':raise RuntimeError('Conta inesperada')
print('Conta verificada',profile['username'],flush=True)
# Preflight quota, all images and all local video files before any publishing.
limit=api(account+'/content_publishing_limit',{'fields':'quota_usage,config'}).get('data',[])
if limit:
    quota=limit[0]; maxq=quota.get('config',{}).get('quota_total'); used=quota.get('quota_usage')
    if maxq is not None and used is not None and maxq-used<24:raise RuntimeError(f'Cota insuficiente: {maxq-used} vagas')
for name in [f'post-{i:02}.jpg' for i in range(1,7)]+[f'car-{i:02}-{j:02}.jpg' for i in range(1,7) for j in range(1,4)]:
    for attempt in range(60):
        try:
            with urllib.request.urlopen(urllib.request.Request(file_url(name),headers={'User-Agent':'Mozilla/5.0','Accept':'image/jpeg'}),timeout=15) as r:
                if r.status==200 and r.read(3)==b'\xff\xd8\xff':break
        except Exception:pass
        time.sleep(5)
    else:raise RuntimeError('Imagem indisponível: '+name)
for name in [f'{k}-{i:02}.mp4' for k in ('reel','story') for i in range(1,7)]:
    assert (root/name).is_file() and (root/name).stat().st_size>10000,name
recent=api(account+'/media',{'fields':'id,caption,permalink,media_type,media_product_type','limit':100}).get('data',[])
report=[]
for pos,(kind,i) in enumerate(order,1):
    cap=caption(kind,i); row={'ordem':pos,'formato':kind,'estilo':styles[i-1],'status':'falha'}
    try:
        dup=next((m for m in recent if m.get('caption')==cap),None)
        if dup:
            row.update(status='ja_publicado',id=dup['id'],url=dup.get('permalink'));report.append(row);persist(report);continue
        if kind=='post':parent=api(account+'/media',{'image_url':file_url(f'post-{i:02}.jpg'),'caption':cap},True)['id']
        elif kind=='car':
            children=[]
            for j in range(1,4):
                child=api(account+'/media',{'image_url':file_url(f'car-{i:02}-{j:02}.jpg'),'is_carousel_item':'true'},True)['id'];wait_ready(child);children.append(child)
            parent=api(account+'/media',{'media_type':'CAROUSEL','children':','.join(children),'caption':cap},True)['id']
        else:parent=upload_video(f'{kind}-{i:02}.mp4',cap)
        wait_ready(parent)
        media=api(account+'/media_publish',{'creation_id':parent},True)['id']
        row.update(id=media,status='publicado_nao_verificado')
        verified=api(media,{'fields':'id,permalink,caption,media_type,media_product_type,children.limit(10){id}'})
        expected='IMAGE' if kind=='post' else 'CAROUSEL_ALBUM' if kind=='car' else 'VIDEO'
        assert verified.get('caption')==cap and verified.get('media_type')==expected
        if kind=='car':assert len(verified.get('children',{}).get('data',[]))==3
        if kind in ('reel','story'):assert verified.get('media_product_type')=='REELS'
        row.update(status='verificado',url=verified.get('permalink'));recent.append(verified)
        report.append(row);persist(report);time.sleep(3)
    except Exception as e:
        row.update(erro=str(e));report.append(row);persist(report)
        # Stop rather than disordering the feed or duplicate uncertain posts.
        raise
print('24 publicações verificadas ou já existentes',flush=True)
