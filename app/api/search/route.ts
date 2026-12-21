import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
  const sku = new URL(req.url).searchParams.get('sku')?.trim().toUpperCase();
  if (!sku) return NextResponse.json({ error: 'Informe o SKU.' }, { status: 400 });
  try {
    // Uma mesma fotografia do banco para dados, títulos e histórico.
    // Não cria colunas nem modifica registros ao consultar.
    const c = await db().connect();
    try {
      await c.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      const a = await c.query('SELECT * FROM anuncios WHERE sku=$1 ORDER BY numero,id', [sku]);
      const p = await c.query('SELECT * FROM produtos WHERE sku=$1', [sku]);
      const h = await c.query(`SELECT h.id,h.anuncio_id,h.data_hora,a.canal,h.etapa,h.acao,h.observacao
        FROM historico h JOIN anuncios a ON a.id=h.anuncio_id
        WHERE a.sku=$1 ORDER BY h.id DESC`, [sku]);
      const t = await c.query(`SELECT t.anuncio_id,t.ordem,t.titulo
        FROM anuncio_titulos t JOIN anuncios a ON a.id=t.anuncio_id
        WHERE a.sku=$1 ORDER BY t.anuncio_id,t.ordem`, [sku]);
      await c.query('COMMIT');
      return NextResponse.json({ anuncios: a.rows, produto: p.rows[0] || null, historico: h.rows, titulos: t.rows }, {
        headers: { 'Cache-Control': 'private, no-store' }
      });
    } catch (e) {
      await c.query('ROLLBACK');
      throw e;
    } finally {
      c.release();
    }
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Falha ao buscar SKU.' }, { status: 500 });
  }
}
