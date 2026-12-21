# Esteira ON WEB V0.6.38 TESTE — Busca completa do SKU

Base: V0.6.37 TESTE enviada pelo usuário (incluindo Edição Administrativa e filtros De/Até).

## Alterações
- Buscar SKU continua acessível aos usuários autenticados. Retorna todos os trabalhos daquele SKU, inclusive OK/finalizados, separados por ID, número, canal/conta e tipo (NOVO/ATUALIZAÇÃO).
- Preços disponíveis sem precisar abrir os detalhes: Premium e Clássico do Mercado Livre, Shopee ou TikTok Shop. Zero/vazio não é tratado como preço confirmado. Preço Clássico legado, quando disponível, é sinalizado.
- Filtro por plataforma/conta e detalhes individuais: títulos completos, título de ficha técnica ML, descrição, medidas, peso real e cúbico, links, prioridade, prazo, responsável, solicitação de atualização/correção, tipo de código e situação de cada etapa.
- Histórico integral por trabalho, sem atribuir eventos de outro anúncio com o mesmo SKU. FOTO, PROMOÇÃO e ADS mostram a conclusão registrada, pois não existem campos próprios nesses formulários.
- Cadastro geral utilizado apenas como fallback legado para descrição, vídeo e medidas, com identificação visual. Null individual explícito nas medidas não recupera a medida do cadastro compartilhado.
- Novos eventos na tabela historico existente: PREÇOS REGISTRADOS (antes/depois), PREÇOS ALTERADOS (ADMIN) (antes/depois), PREÇOS NO MOMENTO DA CRIAÇÃO (valores salvos quando a etapa CRIAR ANÚNCIO foi concluída). Todos na mesma transação da operação principal. Não alteram a contabilização de ETAPA CONCLUÍDA.
- Busca somente leitura, sem mudança de schema ou dados existentes. Nenhum preço é atualizado no marketplace pelo sistema.

## Limites
Registros antigos só mostram os valores ainda salvos e os eventos já existentes. Não é possível reconstruir um preço antigo sobrescrito que nunca foi registrado. Os novos eventos começam após instalar essa versão. O snapshot da criação indica apenas o valor disponível na esteira, não uma verificação do marketplace. Atualizações podem conter valores herdados de outro trabalho do mesmo canal pelo fluxo anterior; o histórico mostra quais etapas foram realmente concluídas naquele trabalho.

## Testes antes de publicar
1. Extraia a versão em pasta separada. Use uma conexão de banco de TESTE; não inclua o .env.local ou credenciais em Git ou no ZIP.
2. No PowerShell da pasta extraída: npm.cmd install; npm.cmd run dev.
3. Busque um SKU com trabalhos ML e Shopee, em andamento e finalizados. Confira preços, títulos, links, responsável, histórico e filtro por canal.
4. Confira SKU sem preço, produto com medidas antigas e medidas individuais vazias.
5. No banco de teste, conclua PREÇOS, altere o preço via edição administrativa e conclua CRIAR ANÚNCIO. Busque novamente e confirme as três entradas e os valores anteriores/atuais, sem alteração de outro trabalho.
6. Confira Meu Histórico por datas e os totais de produtividade. A edição administrativa continua operando apenas no ID selecionado.
7. Faça backup do banco antes de promover a versão em produção.

Testes automáticos: node --test tests/*.test.mjs; npm.cmd run build.
