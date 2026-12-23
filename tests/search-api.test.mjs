import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
function load(path, overrides = {}) {
  const src = fs.readFileSync(new URL('../' + path, import.meta.url),'utf8');
  const code = ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  const m = {exports:{}};
  new Function('require','module','exports',code)(id => id in overrides ? overrides[id] : require(id),m,m.exports);
  return m.exports;
}
const helpers = load('lib/search-details.ts');
const brasil = load('lib/brasil.ts');
const produtividade = load('lib/produtividade-anuncios.ts');
const produtividadeDb = load('lib/produtividade-anuncios-db.ts');
const response = {json: (body,options) => ({body,status:options?.status || 200,headers:options?.headers})};
const user = {id:1,nome:'Operador teste',perfil:'ADMINISTRADOR'};
const a = {id:123,sku:'304577',numero:1,etapa:'PREÇOS',canal:'MERCADO LIVRE — ABX',status:'EM ANDAMENTO',atualizado_em:'2026-12-20T10:00:00',preco_classico:49.9,preco:49.9,preco_premium:59.9,tipo_origem:'NOVO',codigo_pai:false};
function mockRoute(path, row=a, {logged=true,failAudit=false,locked,titulos=[]}={}) {
  const calls=[];
  const c={async query(sql,params=[]){
    calls.push({sql,params,tx:true});
    if(sql.includes('FOR UPDATE'))return {rows:[locked || row]};
    if(sql.startsWith('SELECT titulo FROM anuncio_titulos'))return {rows:titulos.map(titulo=>({titulo}))};
    if(sql.startsWith('SELECT * FROM anuncios WHERE sku'))return {rows:[row,{...row,id:124,canal:'SHOPEE — ABX',status:'OK'}]};
    if(sql.includes('FROM historico h JOIN anuncios'))return {rows:[{id:1,anuncio_id:123}]};
    if(failAudit&&params[3]==='PREÇOS REGISTRADOS')throw new Error('Simulação de falha de auditoria');
    return {rows:[]};
  },release(){calls.push({sql:'RELEASE',params:[],tx:true});}};
  const q={connect:async()=>c,query:async(sql,params=[])=>{calls.push({sql,params,tx:false});return {rows:[row]};}};
  const route=load(path,{
    'next/server':{NextResponse:response}, '@/lib/auth':{currentUser:async()=>logged?user:null,canManage:()=>true},
    '@/lib/db':{db:()=>q}, '@/lib/search-details':helpers, '@/lib/brasil':brasil,'@/lib/produtividade-anuncios':produtividade,'@/lib/produtividade-anuncios-db':produtividadeDb
  });
  return {route,calls};
}
test('busca consulta SKU normalizado com transação somente leitura, sem excluir OK',async()=>{
  const {route,calls}=mockRoute('app/api/search/route.ts');
  const r=await route.GET(new Request('http://localhost/api/search?sku=%20304577%20'));
  assert.equal(r.status,200);
  assert.equal(r.body.anuncios.length,2);
  assert.equal(r.body.anuncios[1].status,'OK');
  assert.equal(r.body.historico[0].anuncio_id,123);
  assert.equal(calls[0].sql,'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  assert.equal(calls[1].params[0],'304577');
  assert.equal(calls.at(-2).sql,'COMMIT');
  assert.equal(calls.at(-1).sql,'RELEASE');
  assert.ok(calls.every(x=>!/^\s*(UPDATE|INSERT|DELETE|ALTER)/i.test(x.sql)));
});
test('busca sem login retorna 401 sem consultar registros',async()=>{
  const {route,calls}=mockRoute('app/api/search/route.ts',a,{logged:false});
  const r=await route.GET(new Request('http://localhost/api/search?sku=304577'));
  assert.equal(r.status,401);assert.equal(calls.length,0);
});
const post=b=>new Request('http://localhost/api/trabalhos',{method:'POST',body:JSON.stringify(b)});
const payload={action:'finalize',id:123,precoPremium:64.9,precoClassico:54.9};
test('conclusão de preços registra antes e depois na mesma transação e mantém produtividade',async()=>{
  const {route,calls}=mockRoute('app/api/trabalhos/route.ts');
  const r=await route.POST(post(payload));
  assert.equal(r.status,200);
  const evento=calls.find(x=>x.params[3]==='PREÇOS REGISTRADOS');
  assert.ok(evento.tx);assert.match(evento.params[4],/49,90/);assert.match(evento.params[4],/54,90/);
  const conclusao=calls.find(x=>x.params[3]==='ETAPA CONCLUÍDA');
  assert.equal(conclusao.params[4],user.nome);assert.equal(conclusao.params[5],1);
  assert.ok(calls.some(x=>x.sql==='COMMIT'));
});
test('falha ao registrar preços causa rollback e não conclui etapa',async()=>{
  const {route,calls}=mockRoute('app/api/trabalhos/route.ts',a,{failAudit:true});
  const r=await route.POST(post(payload));
  assert.equal(r.status,500);assert.ok(calls.some(x=>x.sql==='ROLLBACK'));
  assert.ok(!calls.some(x=>x.params[3]==='ETAPA CONCLUÍDA'||x.sql==='COMMIT'));
});
test('criação registra os preços disponíveis naquele momento',async()=>{
  const {route,calls}=mockRoute('app/api/trabalhos/route.ts',{...a,etapa:'CRIAR ANÚNCIO'});
  const r=await route.POST(post({action:'finalize',id:123,link_anuncio:'https://example.com/123'}));
  assert.equal(r.status,200);
  const evento=calls.find(x=>x.params[3]==='PREÇOS NO MOMENTO DA CRIAÇÃO');
  assert.match(evento.params[4],/49,90/);assert.match(evento.params[4],/59,90/);
});
test('edição administrativa preserva evento anterior e registra mudança de preços',async()=>{
  const {route,calls}=mockRoute('app/api/trabalhos/route.ts');
  const r=await route.POST(post({action:'adminEdit',id:123,etapa:a.etapa,versao:a.atualizado_em,sku:a.sku,descricao:'teste',titulos:['teste'],ficha:'teste',preco_classico:54.9,preco_premium:64.9}));
  assert.equal(r.status,200);
  const evento=calls.find(x=>x.params[3]==='PREÇOS ALTERADOS (ADMIN)');
  assert.match(evento.params[4],/49,90/);assert.match(evento.params[4],/54,90/);
  assert.ok(calls.some(x=>x.params[3]==='EDIÇÃO ADMINISTRATIVA'));
  assert.ok(!calls.some(x=>x.params[3]==='ETAPA CONCLUÍDA'));
});
test('renderização dos resultados mostra preços específicos e dados completos, inclusive trabalho OK',()=>{
  const React=require('react');
  const {renderToStaticMarkup}=require('react-dom/server');
  const result={anuncios:[{...a,descricao:'Descrição exclusiva ML',titulo_ficha_tecnica_ml:'Ficha ML',link_anuncio:'https://example.com/123'},{...a,id:124,numero:2,canal:'SHOPEE — ABX',status:'OK',preco_shopee:33.25,descricao:'Descrição exclusiva Shopee'}],produto:null,historico:[{id:3,anuncio_id:123,etapa:'PREÇOS',acao:'PREÇOS REGISTRADOS',observacao:'Preço registrado de teste',data_hora:'2026-12-20T11:00:00'}],titulos:[{anuncio_id:123,ordem:1,titulo:'Título exclusivo ML'},{anuncio_id:124,ordem:1,titulo:'Título exclusivo Shopee'}]};
  const values=['304577','304577',result,'',false,''];
  const page=load('app/buscar/page.tsx',{
    'react':{...React,useState:()=>[values.shift(),()=>{}]},
    '@/components/Shell':{default:({children})=>React.createElement('main',null,children)},
    '@/lib/brasil':brasil,'@/lib/search-details':helpers
  });
  const html=renderToStaticMarkup(React.createElement(page.default));
  assert.match(html,/59,90/);assert.match(html,/49,90/);assert.match(html,/33,25/);
  assert.match(html,/FINALIZADO/);assert.match(html,/Descrição exclusiva ML/);
  assert.match(html,/Descrição exclusiva Shopee/);assert.match(html,/Ficha ML/);
  assert.match(html,/Preço registrado de teste/);assert.match(html,/https:\/\/example\.com\/123/);
});
test('CRIAR ANÚNCIO contabiliza 7 e 10 títulos válidos por trabalho, sem multiplicar filhos',async()=>{
  for(const n of [7,10,1]){
    const titulos=Array.from({length:n},(_,i)=>'Título '+(i+1));
    const {route,calls}=mockRoute('app/api/trabalhos/route.ts',{...a,etapa:'CRIAR ANÚNCIO',codigo_pai:true,quantidade_filhos:5},{titulos});
    const r=await route.POST(post({action:'finalize',id:123,link_anuncio:'https://example.com/123',anuncios_contabilizados:999}));
    assert.equal(r.status,200);
    const evento=calls.find(x=>x.params[3]==='ETAPA CONCLUÍDA');
    assert.equal(evento.params[4],user.nome);
    assert.equal(evento.params[5],5); // regra de códigos de filhos continua igual
    assert.equal(evento.params[7],n); // valor obtido dos títulos salvos, não do navegador
    assert.ok(calls.some(x=>x.sql.startsWith('SELECT titulo FROM anuncio_titulos')&&x.tx&&x.params[0]===123));
  }
});
test('outras etapas não contabilizam anúncios, mantendo os códigos originais',async()=>{
  const {route,calls}=mockRoute('app/api/trabalhos/route.ts',{...a,etapa:'FOTO',codigo_pai:true,quantidade_filhos:4},{titulos:['A','B']});
  const r=await route.POST(post({action:'finalize',id:123}));
  assert.equal(r.status,200);
  const evento=calls.find(x=>x.params[3]==='ETAPA CONCLUÍDA');
  assert.equal(evento.params[5],4);
  assert.equal(evento.params[7],null);
  assert.ok(!calls.some(x=>x.sql.startsWith('SELECT titulo FROM anuncio_titulos')));
});
test('reenvio concorrente não contabiliza novamente a conclusão de criação',async()=>{
  const row={...a,etapa:'CRIAR ANÚNCIO'};
  const {route,calls}=mockRoute('app/api/trabalhos/route.ts',row,{locked:{...row,etapa:'PROMOÇÃO'},titulos:['A','B']});
  const r=await route.POST(post({action:'finalize',id:123,link_anuncio:'https://example.com/123'}));
  assert.equal(r.status,400);
  assert.ok(calls.some(x=>x.sql==='ROLLBACK'));
  assert.ok(!calls.some(x=>x.params[3]==='ETAPA CONCLUÍDA'));
});
test('títulos vazios não contam, título principal legado vale 1, sem título vale 0',()=>{
  assert.equal(produtividade.contarTitulos(['A','B',' ','',null],'Principal'),2);
  assert.equal(produtividade.contarTitulos([],'Principal'),1);
  assert.equal(produtividade.contarTitulos([' ',''],null),0);
  assert.equal(produtividade.totalAnunciosExibido(0,5),'—');
  assert.equal(produtividade.totalAnunciosExibido(17,5),'17');
  assert.match(produtividade.notaSemContagem(5),/5 trabalhos anteriores/);
});
