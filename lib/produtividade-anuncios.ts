// Um título válido equivale a um anúncio na etapa CRIAR ANÚNCIO.
// O título principal legado só é usado quando não há títulos válidos na lista.
export function contarTitulos(titulos: readonly unknown[], tituloLegado?: unknown): number {
  const n = titulos.filter(t => typeof t === 'string' && t.trim().length > 0).length;
  return n || (typeof tituloLegado === 'string' && tituloLegado.trim().length > 0 ? 1 : 0);
}

export function totalAnunciosExibido(total: number | null | undefined, semContagem: number | null | undefined): string {
  const n = Number(total ?? 0);
  return Number(semContagem ?? 0) > 0 && n === 0 ? '—' : String(n);
}

export function notaSemContagem(n: number | null | undefined): string {
  const count = Number(n ?? 0);
  return count > 0 ? count + (count === 1 ? ' trabalho anterior sem contagem registrada' : ' trabalhos anteriores sem contagem registrada') : '';
}

export function notaEstimados(n: number | null | undefined): string {
  const count = Number(n ?? 0);
  return count > 0 ? count + (count === 1 ? ' anúncio recuperado (estimado)' : ' anúncios recuperados (estimados)') : '';
}
