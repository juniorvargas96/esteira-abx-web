import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';
import fs from 'node:fs';
// Transpila apenas o helper para testar com Node 20+ sem depender do Next.
const source = fs.readFileSync(new URL('../lib/search-details.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
const { precos, moeda, resumoPrecos, houveMudancaPrecos, dadosDimensoes, pesoCubico, historicoAnuncio, situacaoEtapa } =
  await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
const ml = { id: 1, sku: '304577', canal: 'MERCADO LIVRE — ABX', preco: '49.9', preco_classico: '49.90', preco_premium: '57.90' };
const sh = { id: 2, sku: '304577', canal: 'SHOPEE — ABX', preco_shopee: '32.50', preco_classico: '99.99' };
test('preços separados por anúncio, plataforma e modalidade', () => {
  assert.deepEqual(precos(ml).map(p => [p.label,p.value]), [['Premium',57.9],['Clássico',49.9]]);
  assert.deepEqual(precos(sh).map(p => [p.label,p.value]), [['Shopee',32.5]]);
  assert.deepEqual(precos({canal:'TIKTOK SHOP — ABX',preco_tiktok:'17.42'}).map(p => [p.label,p.value]), [['TikTok Shop',17.42]]);
  assert.match(moeda(57.9),/57,90/);
});
test('zeros não são preços reais e preço legado é identificado', () => {
  assert.equal(precos({...sh,preco_shopee:0})[0].value,null);
  assert.equal(moeda(null),'Não informado');
  assert.equal(precos({...ml,preco_classico:null})[1].legacy,true);
  assert.equal(precos({...ml,preco_classico:null,preco:null})[1].value,null);
});
test('valores individuais prevalecem e null explícito não retorna ao legado', () => {
  const produto = {altura:10,largura:5,comprimento:20,peso:2};
  const a = {...ml,dados_individuais:{altura:15,peso:null}};
  assert.deepEqual(dadosDimensoes(a,produto).map(d => [d.value,d.legado]), [[15,false],[5,true],[20,true],[null,false]]);
  assert.equal(pesoCubico(a,produto),0.25);
  assert.equal(pesoCubico({...a,dados_individuais:{altura:null}},produto),null);
});
test('histórico por ID não mistura canais nem trabalhos do mesmo SKU', () => {
  const h = [
    {id:3,anuncio_id:'1',etapa:'FOTO',acao:'ETAPA CONCLUÍDA'},
    {id:2,anuncio_id:2,etapa:'PREÇOS',acao:'ETAPA CONCLUÍDA'},
    {id:1,anuncio_id:1,etapa:'BASE',acao:'BASE CONCLUÍDA NO CADASTRO'}
  ];
  assert.deepEqual(historicoAnuncio(1,h).map(e => e.id),[3,1]);
  const a = {...ml,etapa:'PREÇOS',status:'AGUARDANDO'};
  assert.equal(situacaoEtapa(a,'BASE',historicoAnuncio(1,h)).tone,'done');
  assert.equal(situacaoEtapa(a,'FOTO',historicoAnuncio(1,h)).tone,'done');
  assert.equal(situacaoEtapa(a,'PREÇOS',historicoAnuncio(1,h)).tone,'current');
});
test('atualização finalizada não inventa conclusão das outras etapas', () => {
  const a = {...ml,etapa:'ADS',status:'OK',tipo_origem:'ATUALIZAÇÃO'};
  const h = [{etapa:'ADS',acao:'ETAPA CONCLUÍDA'}];
  assert.equal(situacaoEtapa(a,'ADS',h).tone,'done');
  assert.equal(situacaoEtapa(a,'FOTO',h).label,'Não registrada neste trabalho');
  assert.equal(situacaoEtapa(a,'VÍDEO',h).tone,'unknown');
});
test('correção em andamento prevalece sobre conclusão anterior', () => {
  const a = {...ml,etapa:'PREÇOS',status:'CORRIGIR'};
  const h = [{etapa:'PREÇOS',acao:'ETAPA CONCLUÍDA'}];
  assert.equal(situacaoEtapa(a,'PREÇOS',h).label,'Em correção');
});
test('auditoria identifica alteração e mantém ambos os valores', () => {
  assert.equal(houveMudancaPrecos(ml,{...ml,preco_classico:49.9}),false);
  assert.equal(houveMudancaPrecos(ml,{...ml,preco_classico:52.9}),true);
  assert.match(resumoPrecos(ml),/Premium: R\$\s*57,90.*Clássico: R\$\s*49,90/);
  assert.match(resumoPrecos({...ml,preco_classico:52.9}),/52,90/);
});
