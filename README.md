# Relatórios fotográficos da demonstração

Este ramo recebe os envios e as decisões da demonstração de Produção Conectada. Use dados fictícios. Cada envio, devolução ou aprovação atualiza o índice e o registro da obra na mesma gravação.

## Onde consultar

Em **Produção → Relatório Fotográfico → Consultar relatórios**, selecione a obra e a competência. O login de exemplo permite consultar o histórico em outro computador. A consulta é atualizada periodicamente com a página ativa. O botão **Atualizar** busca as últimas alterações na lista.

Os rascunhos ainda em preenchimento e as correções ainda não reenviadas ficam no navegador. Para compartilhar um teste antigo, abra **Consultar relatórios → Enviar ao GitHub** no computador e perfil do navegador onde o teste foi feito. Se já houver uma versão compartilhada para a mesma obra e competência, ela permanece protegida contra substituição. Para consultar a cópia anterior do navegador, use o parâmetro de endereço `somenteLocal=1` na página do módulo.

## Organização

Em **Banco de dados → Relatório Fotográfico**, o arquivo `indice.json` identifica as revisões disponíveis. A pasta de cada obra é dividida pelo ano e mês de referência do relatório.

- `relatorio.json` mantém o estado, o histórico e os apontamentos de cada revisão.
- **Revisões** contém as versões enviadas e os originais necessários para abrir cada uma. A aplicação reutiliza fotos iguais e mantém as anteriores para consulta.
- **Aprovados** recebe o PDF, as fotos avulsas, as imagens do relatório e o registro de aprovação de cada versão aprovada.

## Gravação

O login de demonstração permanece o mesmo. Cada pessoa que grava precisa de acesso de escrita no projeto pelo GitHub. O responsável pelo repositório pode usar um token pessoal de curta duração, restrito a este repositório, com a permissão de conteúdo de leitura e escrita. Insira a autorização apenas na janela de gravação da aplicação, na sua própria sessão. Nunca compartilhe o token com outras pessoas. A página mantém a autorização em memória até desconectar ou sair da página.

Aguarde a confirmação antes de fechar. Em caso de conflito, volte à lista e atualize. A aprovação só é confirmada quando a pasta dos arquivos e o registro de aprovação foram gravados juntos.
