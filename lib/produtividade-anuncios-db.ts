// Recuperação pontual a pedido da operação: somente as conclusões de 23/12/2026.
// A contagem recuperada é uma estimativa, congelada na primeira recuperação.
// Não altera códigos, tarefas, executor, data ou qualquer registro de outra etapa.
export const DATA_RECUPERACAO_ANUNCIOS = '2026-12-23';
type Queryable = {query: (sql: string, params?: any[]) => Promise<any>};

export async function prepararContagemAnuncios(q: Queryable) {
  await q.query(`ALTER TABLE historico ADD COLUMN IF NOT EXISTS anuncios_contabilizados INTEGER,
    ADD COLUMN IF NOT EXISTS anuncios_estimados BOOLEAN NOT NULL DEFAULT FALSE`);
}

export async function recuperarAnunciosDoDia(q: Queryable) {
  await q.query(`WITH pendentes AS (
    SELECT h.id,h.anuncio_id,a.titulo
    FROM historico h JOIN anuncios a ON a.id=h.anuncio_id
    WHERE h.acao='ETAPA CONCLUÍDA' AND h.etapa='CRIAR ANÚNCIO'
      AND h.anuncios_contabilizados IS NULL
      AND (h.data_hora::timestamp AT TIME ZONE 'UTC' AT TIME ZONE 'America/Sao_Paulo')::date=$1::date
  ), quantidades AS (
    SELECT p.id,CASE
      WHEN COUNT(t.titulo) FILTER (WHERE NULLIF(BTRIM(t.titulo),'') IS NOT NULL)>0
      THEN COUNT(t.titulo) FILTER (WHERE NULLIF(BTRIM(t.titulo),'') IS NOT NULL)::int
      WHEN NULLIF(BTRIM(p.titulo),'') IS NOT NULL THEN 1
      ELSE 0 END AS n
    FROM pendentes p LEFT JOIN anuncio_titulos t ON t.anuncio_id=p.anuncio_id
    GROUP BY p.id,p.titulo
  )
  UPDATE historico h SET anuncios_contabilizados=q.n,anuncios_estimados=TRUE
  FROM quantidades q WHERE h.id=q.id AND h.anuncios_contabilizados IS NULL AND q.n>0`,[DATA_RECUPERACAO_ANUNCIOS]);
}
