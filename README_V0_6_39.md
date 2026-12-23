# Esteira ON WEB V0.6.39 TESTE — Produtividade por título na criação de anúncios

Base: V0.6.38 aprovada. A contagem de tarefas, SKUs únicos, códigos filhos e correções permanece como antes. Não modifica a consulta Buscar SKU nem a auditoria de preços.

## Regra de produtividade
- Somente a conclusão da etapa CRIAR ANÚNCIO contabiliza a quantidade de títulos válidos do trabalho (7 títulos = 7 anúncios; 10 = 10; 1 = 1).
- Conta por conclusão e por ID do trabalho/plataforma/conta, atribuído ao executor que finalizou. Se um trabalho for devolvido e realmente concluído novamente, é uma nova conclusão de trabalho. Não é uma verificação independente de anúncios publicados na plataforma.
- Não multiplica pelo número de filhos nem pela modalidade do preço. Linhas vazias não contam. Para cadastros legados sem lista de títulos, conta o título principal quando preenchido.
- Quantidade é calculada no servidor, sob o bloqueio existente do trabalho, e gravada junto ao evento ETAPA CONCLUÍDA na mesma transação. Uma edição posterior dos títulos não muda o registro anterior.
- Meus Trabalhos: cartão de anúncios concluídos hoje, trabalhos concluídos, códigos únicos e produtividade por funcionário. A ficha da criação indica o número a contabilizar. Meu Histórico mostra o número por conclusão.
- Gestão: coluna Anúncios (títulos), somada por executor e período quando o filtro é CRIAR ANÚNCIO ou Todas as esteiras. Outras etapas não acumulam anúncios.

## Recuperação de 23/12/2026
A pedido do usuário, a contagem dos trabalhos de CRIAR ANÚNCIO já concluídos em 23/12/2026 (horário de São Paulo) será recuperada automaticamente quando abrir a etapa naquele dia, ou consultar um relatório/histórico que inclua essa data. A recuperação usa os títulos atualmente disponíveis, registra o valor como estimativa e congela a contagem; não substitui valores já registrados, não duplica ao executar novamente e não altera outras datas/etapas. Quando não há título disponível, a conclusão fica sem contagem registrada. As somas exibem a quantidade recuperada/estimada e assinalam totais parciais quando falta informação. Dados anteriores a 23/12 não são recalculados.

## Banco e teste
A aplicação adiciona automaticamente duas colunas em historico: anuncios_contabilizados INTEGER (nullable) e anuncios_estimados BOOLEAN DEFAULT FALSE. A recuperação pontual preenche somente essas colunas. Se teste e produção utilizarem o mesmo banco, a recuperação e a migração nele ocorrerão ao consultar as telas de teste; faça backup e, se possível, valide em banco separado antes do deploy de produção.

- node --test tests/*.test.mjs: 18 testes aprovados, incluindo os 14 anteriores.
- npm run build: compilação e verificação de tipos concluídas.
- Validação SQL em PostgreSQL local em memória (PGlite, banco sintético): 7 e 10 títulos no mesmo SKU em trabalhos diferentes; agregações diárias e gestão, recuperação da data no fuso brasileiro, repetição idempotente, preservação de outras etapas/datas, contagens exatas não sobrescritas.
- Banco real do usuário não acessado. Na versão TESTE, filtre Gestão de 23/12/2026 a 23/12/2026 na etapa CRIAR ANÚNCIO, confira os totais recuperados por pessoa e teste uma conclusão nova de 7 ou 10 títulos antes de publicar.
