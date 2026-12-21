// Helpers compartilhados pela consulta e pelo registro de preços.
// Nenhum dado de outro anúncio é usado para completar os preços.
export type Row = Record<string, any>;
export type HistoryRow = {
  id: string | number;
  anuncio_id: string | number;
  data_hora: string;
  canal: string;
  etapa: string;
  acao: string;
  observacao?: string | null;
};
export const ETAPAS_BUSCA = ['BASE', 'FOTO', 'DIMENSÕES', 'PREÇOS', 'CRIAR ANÚNCIO', 'PROMOÇÃO', 'ADS', 'VÍDEO'];
export const informado = (v: any) => v !== null && v !== undefined && String(v).trim() !== '';
export function positivo(value: any): number | null {
  if (!informado(value)) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}
export function moeda(value: any): string {
  const n = positivo(value);
  return n === null ? 'Não informado' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
export function precos(a: Row): { label: string; value: number | null; legacy?: boolean }[] {
  const canal = String(a.canal || '');
  if (canal.startsWith('MERCADO LIVRE')) {
    const classico = positivo(a.preco_classico);
    const antigo = classico === null ? positivo(a.preco) : null;
    return [
      { label: 'Premium', value: positivo(a.preco_premium) },
      { label: 'Clássico', value: classico ?? antigo, legacy: antigo !== null }
    ];
  }
  if (canal.startsWith('SHOPEE')) return [{ label: 'Shopee', value: positivo(a.preco_shopee) }];
  if (canal.startsWith('TIKTOK')) return [{ label: 'TikTok Shop', value: positivo(a.preco_tiktok) }];
  return [
    { label: 'Premium', value: positivo(a.preco_premium) },
    { label: 'Clássico', value: positivo(a.preco_classico) },
    { label: 'Shopee', value: positivo(a.preco_shopee) },
    { label: 'TikTok Shop', value: positivo(a.preco_tiktok) },
    { label: 'Preço legado', value: positivo(a.preco) }
  ].filter(p => p.value !== null);
}
export function resumoPrecos(a: Row): string {
  const ps = precos(a);
  return ps.length ? ps.map(p => p.label + ': ' + moeda(p.value) + (p.legacy ? ' (legado)' : '')).join(' | ') : 'Sem preço informado';
}
export function houveMudancaPrecos(a: Row, b: Row): boolean {
  const keys = ['preco', 'preco_premium', 'preco_classico', 'preco_shopee', 'preco_tiktok'];
  return keys.some(k => positivo(a[k]) !== positivo(b[k]));
}
export function dadosDimensoes(a: Row, produto: Row | null) {
  const individual = a.dados_individuais && typeof a.dados_individuais === 'object' ? a.dados_individuais : {};
  const campos = ['altura', 'largura', 'comprimento', 'peso'] as const;
  return campos.map(key => {
    const proprio = Object.prototype.hasOwnProperty.call(individual, key);
    const value = positivo(proprio ? individual[key] : produto?.[key]);
    return { key, value, legado: !proprio && value !== null };
  });
}
export function pesoCubico(a: Row, produto: Row | null): number | null {
  const [altura, largura, comprimento] = dadosDimensoes(a, produto).map(x => x.value);
  return altura !== null && largura !== null && comprimento !== null ? altura * largura * comprimento / 6000 : null;
}
export function historicoAnuncio(id: string | number, historico: HistoryRow[]): HistoryRow[] {
  return historico.filter(h => String(h.anuncio_id) === String(id));
}
export function situacaoEtapa(a: Row, etapa: string, historico: HistoryRow[]) {
  // Histórico vem em ordem decrescente de ID. Atualização não completa outras etapas.
  const eventos = historico.filter(h => h.etapa === etapa);
  const conclusao = eventos.find(h => h.acao === 'ETAPA CONCLUÍDA' || (etapa === 'BASE' && h.acao === 'BASE CONCLUÍDA NO CADASTRO'));
  if (a.etapa === etapa && a.status !== 'OK') {
    return { label: a.status === 'CORRIGIR' ? 'Em correção' : a.status === 'EM ANDAMENTO' ? 'Em andamento' : 'Aguardando', tone: 'current', conclusao };
  }
  if (conclusao) return { label: 'Concluída', tone: 'done', conclusao };
  if (a.etapa === etapa && a.status === 'OK') return { label: 'Finalizada (status)', tone: 'done', conclusao: undefined };
  return {
    label: a.tipo_origem === 'ATUALIZAÇÃO' ? 'Não registrada neste trabalho' : ETAPAS_BUSCA.indexOf(etapa) > ETAPAS_BUSCA.indexOf(a.etapa) && a.status !== 'OK' && !eventos.length ? 'Aguardando etapa anterior' : 'Sem registro de conclusão',
    tone: 'unknown',
    conclusao: undefined
  };
}
