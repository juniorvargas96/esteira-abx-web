"use client";

import { dataBrasil } from '@/lib/brasil';
import {
  dadosDimensoes, ETAPAS_BUSCA, historicoAnuncio, informado, moeda,
  pesoCubico, precos, situacaoEtapa, type HistoryRow, type Row
} from '@/lib/search-details';
import Shell from '@/components/Shell';
import { useState, type FormEvent, type ReactNode } from 'react';

type Titulo = { anuncio_id: string | number; ordem: number; titulo: string };
type Resultado = { anuncios: Row[]; produto: Row | null; historico: HistoryRow[]; titulos: Titulo[] };
const texto = (v: any) => informado(v) ? String(v) : 'Não informado';
const medida = (v: number | null, unidade: string, casas = 3) =>
  v === null ? 'Não informado' : v.toLocaleString('pt-BR', { maximumFractionDigits: casas }) + ' ' + unidade;
const prazo = (v: any) => {
  if (!informado(v)) return 'Não informado';
  const raw = String(v);
  const d = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return d ? d[3] + '/' + d[2] + '/' + d[1] : raw;
};

function Campo({ label, children }: { label: string; children: ReactNode }) {
  return <div className="skuField"><dt>{label}</dt><dd>{children}</dd></div>;
}
function LinkSalvo({ valor }: { valor: any }) {
  if (!informado(valor)) return <span className="muted">Não informado</span>;
  const s = String(valor);
  try {
    const url = new URL(s);
    if (['https:', 'http:'].includes(url.protocol)) {
      return <a className="skuLink" href={url.href} target="_blank" rel="noopener noreferrer">{s} ↗</a>;
    }
  } catch {}
  return <span>{s}</span>;
}

function Anuncio({ a, data, expandir }: { a: Row; data: Resultado; expandir: boolean }) {
  const tipo = a.tipo_origem || 'NOVO';
  const ts = data.titulos.filter(t => String(t.anuncio_id) === String(a.id));
  const titulos = ts.length ? ts : informado(a.titulo) ? [{ ordem: 1, titulo: String(a.titulo) }] : [];
  const historico = historicoAnuncio(a.id, data.historico);
  const descricaoPropria = informado(a.descricao);
  const descricao = descricaoPropria ? a.descricao : data.produto?.descricao;
  const ps = precos(a);
  const dimensoes = dadosDimensoes(a, data.produto);
  const labels = { altura: 'Altura', largura: 'Largura', comprimento: 'Comprimento', peso: 'Peso real' };
  const ultimoRegistro = historico.find(h => h.acao === 'PREÇOS REGISTRADOS' || h.acao === 'PREÇOS ALTERADOS (ADMIN)');
  const naCriacao = historico.find(h => h.acao === 'PREÇOS NO MOMENTO DA CRIAÇÃO');
  const videoIndividual = informado(a.link_video);
  const video = videoIndividual ? a.link_video : data.produto?.video_padrao;
  const codigoPai = a.codigo_pai === true;
  const temAnterior = historico.some(h => h.acao === 'ETAPA CONCLUÍDA' && h.etapa === 'CRIAR ANÚNCIO');

  return <article className="card skuCard">
    <div className="skuCardHeader">
      <div>
        <div className="skuBadges">
          <span className={'tag ' + (tipo === 'ATUALIZAÇÃO' ? 'type-atualizacao' : 'type-novo')}>{tipo}</span>
          <span className={'tag ' + (a.status === 'OK' ? 'skuDone' : '')}>{a.status === 'OK' ? 'FINALIZADO' : texto(a.status)}</span>
          <span className={'tag priority-' + String(a.prioridade || 'NORMAL').toLowerCase()}>{a.prioridade || 'NORMAL'}</span>
        </div>
        <h3>{a.canal}</h3>
        <div className="muted">SKU {a.sku} · Trabalho nº {a.numero ?? a.id} · ID {a.id}</div>
      </div>
      <div className="skuCurrent"><small>Etapa {a.status === 'OK' ? 'finalizada' : 'atual'}</small><b>{texto(a.etapa)}</b></div>
    </div>
    {titulos.length > 0 && <p className="skuTitlePreview">{titulos[0].titulo}</p>}
    <section className="skuPriceSection">
      <h4>Preços registrados na esteira</h4>
      {tipo === 'ATUALIZAÇÃO' && <p className="skuAuditNote">Os dados podem incluir valores trazidos no cadastro da atualização. Confira as etapas concluídas deste trabalho.</p>}
      {ps.length ? <div className="skuPriceGrid">{ps.map(p => <div key={p.label} className="skuPrice">
        <span>{p.label}</span><strong className={p.value === null ? 'skuPriceMissing' : ''}>{moeda(p.value)}</strong>
        {p.legacy && <small>Campo de preço legado</small>}
      </div>)}</div> : <p className="muted">Nenhum preço informado para este trabalho.</p>}
      {ultimoRegistro && <p className="skuAuditNote">Último registro de preços: {dataBrasil(ultimoRegistro.data_hora)} · {ultimoRegistro.observacao}</p>}
      {naCriacao ? <div className="skuSnapshot"><b>Preços registrados ao concluir Criar Anúncio</b><span>{dataBrasil(naCriacao.data_hora)} · {naCriacao.observacao}</span></div> :
        (temAnterior || informado(a.link_anuncio)) && <p className="skuAuditNote">Este trabalho não possui registro histórico específico dos preços no momento da criação. Os valores acima são os atualmente salvos.</p>}
    </section>
    <details className="skuDetails" open={expandir}>
      <summary>Informações completas do trabalho</summary>
      <dl className="skuFacts">
        <Campo label="Responsável">{texto(a.responsavel)}</Campo>
        <Campo label="Cadastro">{dataBrasil(a.criado_em)}</Campo>
        <Campo label="Última atualização">{dataBrasil(a.atualizado_em)}</Campo>
        <Campo label="Entrada na etapa">{dataBrasil(a.entrada_etapa_em)}</Campo>
        <Campo label="Início da etapa">{dataBrasil(a.inicio_etapa_em)}</Campo>
        <Campo label="Prazo">{prazo(a.prazo)}</Campo>
        <Campo label="Tipo de código">{codigoPai ? 'PAI · ' + texto(a.quantidade_filhos) + ' filhos' : a.codigo_pai === false ? 'Individual' : 'Não informado'}</Campo>
      </dl>
      {tipo === 'ATUALIZAÇÃO' && <div className="notice updateNotice"><b>Solicitação de atualização</b><div className="skuLongText">{texto(a.observacao_atualizacao)}</div></div>}
      {informado(a.correcao_motivo) && <div className="notice"><b>Correção pendente</b><div className="skuLongText">{a.correcao_motivo}</div><div>Origem: {texto(a.correcao_origem)} · Destino: {texto(a.correcao_destino)} · Retorno: {texto(a.correcao_retorno)}</div></div>}
      <section className="skuBlock">
        <h4>BASE — Títulos e descrição</h4>
        {titulos.length ? <ol className="skuTitles">{titulos.map((t,i) => <li key={i}>{t.titulo} <small className="counter">({String(t.titulo || '').length} caracteres)</small></li>)}</ol> : <p className="muted">Nenhum título informado.</p>}
        {String(a.canal || '').startsWith('MERCADO LIVRE') && <div className="skuTextBlock">
          <b>Título da ficha técnica Mercado Livre</b>
          <p>{texto(a.titulo_ficha_tecnica_ml)}</p>
        </div>}
        <div className="skuTextBlock">
          <b>Descrição completa</b>
          {!descricaoPropria && informado(descricao) && <small className="skuSource">Cadastro geral do SKU (legado, não individual)</small>}
          <p className="skuLongText">{texto(descricao)}</p>
          {informado(descricao) && <small className="counter">{String(descricao).length} caracteres</small>}
        </div>
      </section>
      <section className="skuBlock">
        <h4>DIMENSÕES — Medidas e peso</h4>
        <dl className="skuFacts">
          {dimensoes.map(d => <Campo key={d.key} label={labels[d.key]}>{medida(d.value,d.key === 'peso' ? 'kg' : 'cm')}{d.legado && <small className="skuSource">Cadastro geral (legado)</small>}</Campo>)}
          <Campo label="Peso cúbico">{medida(pesoCubico(a,data.produto),'kg')}{dimensoes.slice(0,3).some(d => d.legado) && pesoCubico(a,data.produto) !== null && <small className="skuSource">Inclui medidas do cadastro geral</small>}</Campo>
        </dl>
      </section>
      <section className="skuBlock">
        <h4>Links cadastrados</h4>
        <dl className="skuFacts skuLinks">
          <Campo label="Anúncio publicado"><LinkSalvo valor={a.link_anuncio}/></Campo>
          <Campo label="Vídeo"><LinkSalvo valor={video}/>{!videoIndividual && informado(video) && <small className="skuSource">Vídeo padrão do cadastro geral</small>}</Campo>
        </dl>
      </section>
      <section className="skuBlock">
        <h4>Etapas do trabalho</h4>
        <div className="skuStages">
          {ETAPAS_BUSCA.map(etapa => {
            const s = situacaoEtapa(a,etapa,historico);
            return <div className={'skuStage skuStage-' + s.tone} key={etapa}>
              <b>{etapa}</b><span>{s.label}</span>
              {s.conclusao && <small>{s.tone === 'current' ? 'Conclusão anterior: ' : ''}{dataBrasil(s.conclusao.data_hora)} · {s.conclusao.observacao}</small>}
            </div>;
          })}
        </div>
      </section>
    </details>
    <details className="skuDetails">
      <summary>Histórico completo deste trabalho ({historico.length})</summary>
      {historico.length ? <div className="history skuHistory">{historico.map(h => <div key={h.id}>
        <b>{dataBrasil(h.data_hora)}</b> · {h.etapa} · {h.acao}
        {informado(h.observacao) && <div className="muted skuLongText">{h.observacao}</div>}
      </div>)}</div> : <p className="muted">Nenhum evento registrado.</p>}
    </details>
  </article>;
}

export default function Page() {
  const [sku,setSku] = useState('');
  const [buscado,setBuscado] = useState('');
  const [data,setData] = useState<Resultado | null>(null);
  const [err,setErr] = useState('');
  const [loading,setLoading] = useState(false);
  const [canal,setCanal] = useState('');

  const buscar = async (event: FormEvent) => {
    event.preventDefault();
    if (loading) return;
    const codigo = sku.trim().toUpperCase();
    setErr(''); setData(null); setCanal('');
    if (!codigo) { setErr('Informe o SKU.'); return; }
    setBuscado(codigo); setLoading(true);
    try {
      const r = await fetch('/api/search?sku=' + encodeURIComponent(codigo), { cache: 'no-store' });
      const x = await r.json();
      if (!r.ok) throw new Error(x.error || 'Falha ao buscar SKU.');
      setData(x);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Falha ao buscar SKU.');
    } finally { setLoading(false); }
  };
  const canais = data ? [...new Set(data.anuncios.map(a => String(a.canal)))] : [];
  const visiveis = data?.anuncios.filter(a => !canal || a.canal === canal) || [];
  return <Shell>
    <div className="eyebrow">Consulta</div>
    <h1 className="title">Buscar SKU</h1>
    <p className="muted">Consulte os dados registrados, preços, etapas e histórico dos trabalhos em andamento ou finalizados.</p>
    <form className="card search section skuSearch" onSubmit={buscar}>
      <input aria-label="SKU" placeholder="Digite o SKU" value={sku} onChange={e => setSku(e.target.value.toUpperCase())}/>
      <button className="btn primary" disabled={loading} type="submit">{loading ? 'BUSCANDO...' : 'BUSCAR'}</button>
    </form>
    {err && <p role="alert" className="notice errorText">{err}</p>}
    {loading && <p role="status" className="muted">Consultando os trabalhos...</p>}
    {data && <section className="section">
      {data.anuncios.length === 0 ? <div className="empty">SKU {buscado}: nenhum trabalho encontrado.</div> : <>
        <div className="skuResultsHeader">
          <div><h2>SKU {buscado}</h2><p className="muted">{data.anuncios.length} trabalho(s) · {data.anuncios.filter(a => a.status === 'OK').length} finalizado(s)</p></div>
          {canais.length > 1 && <label className="skuFilter">Filtrar plataforma / conta
            <select value={canal} onChange={e => setCanal(e.target.value)}><option value="">Todas as plataformas</option>{canais.map(c => <option key={c} value={c}>{c}</option>)}</select>
          </label>}
        </div>
        <p className="muted skuExplanation">Cada trabalho mantém seus próprios valores. A consulta mostra o que foi salvo na esteira, não confirma o preço efetivamente aplicado no marketplace.</p>
        <div className="drawerList">{visiveis.map(a => <Anuncio key={a.id} a={a} data={data} expandir={visiveis.length === 1}/>)}</div>
      </>}
    </section>}
  </Shell>;
}
