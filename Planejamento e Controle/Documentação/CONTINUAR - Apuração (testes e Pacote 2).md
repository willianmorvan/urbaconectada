# CONTINUAR — Apuração de Custos: 100% funcional para testes (25/11/2026)

> Conversa de continuação. Leia também o AVISOS (`01 - Leia primeiro\AVISOS - Mudanças em andamento.md`, entradas de 25/11 "noite") e o `CLAUDE.md` da pasta do projeto.
> Falar sempre em português do Brasil, bem simples, dizer onde salvou, fazer backup em `_backup\<data>_antes_<assunto>\` (backup de .js/.html/.css em .zip), registrar uma linha no quadro de entregas (`Banco de dados\Prédio das conversas\predio_entrega.json`, próximo id E131) e um aviso no AVISOS. **Nada é publicado.**

## Decisões do Felipe (reunião de backlog, planilha `Produção conectada - Backlog.xlsx`)
- **Prioridade:** a Apuração de Custos ficar 100% funcional para testes. **O Gerencial NÃO se conecta com a Apuração por enquanto** (chave `LIGAR_GERENCIAL = false` em `apuracao.js`).
- Nomes na tela: "Tipo" → **Denominação final**, "Categoria" → **Categoria final** (só o texto da tela; nomes dentro dos arquivos não mudam).
- Quer decisão pronta, não lista de perguntas. Linguagem simples. Dizer "Planejamento e Controle", nunca "P&C".

## O que já foi feito (tudo EM TESTE, não publicado; registros E128 a E130)
- Gerencial desligado na Apuração; "Pendente" soma sem mês + sem categoria + AUTO não confirmada.
- Colunas fixas na ordem Mês, Denominação final, Categoria final, Observação.
- "Só ver" (quem só consulta não salva), registro "Salvou a apuração", aviso antes de salvar por cima de outra pessoa.
- Categoria aprendida do histórico da obra (selo AUTO) por `mapaObjetoHistorico()`.
- Layout: barra de seleção numa linha, 3 tamanhos de linha (Compacto, Mínimo, Normal).
- Denominação filtra a lista de Categoria (inclusive linhas AUTO) e opção "+ Nova categoria…" na linha, que grava no BD_Categorias.
- Arquivos: `Planejamento e Controle\modulos\apuracao\` (`index.html`, `js\apuracao.js`, `js\resumo.js`, `js\clean-ui.js`, `css\clean-layout.css`, `css\resumo.css`).
- **Não testado de verdade no Edge** (precisa da pasta da equipe): salvar de verdade, "Só ver" com usuário real, aviso de outra pessoa, gravar nova categoria no `BD_Categorias.xlsx`. Testes feitos no navegador do app com linhas simuladas (servidor só leitura `abrir-na-hora-modulos`, porta 8786; atenção ao cache do navegador: usar `fetch(url,{cache:'reload'})` e recarregar).

## PRÓXIMA TAREFA (já autorizada pelo Felipe: "Nova conversa já executando") — Pacote 2: Resumo da Apuração
Mexer só nos arquivos da Apuração acima. Não publicar. Fazer, nesta ordem:
1. **Resumo em 2 níveis:** primeiro nível **Denominação final**, segundo **Categoria final** (hoje são até 3: Grupo → Tipo → Categoria, em `resumo.js` `montarArvore`/`desenharResumo`). O **Grupo** (LOTEAMENTO / CONTRAPARTIDA, vem de `infoCat(cat).grupo`) vira **botão de filtro** no Resumo (Todos / cada grupo), para não perder a separação (regra do gestor: loteamento + contrapartida = obra). Ajustar os botões de nível "1 2 3" para 1 e 2.
2. **Cabeçalho móvel do Resumo que recolhe** quando a pessoa não está usando (barra de filtros e painel no topo presos, com botão recolher/expandir), para sobrar mais área para a tabela. Ver `ajustarAlturaTabela` em `clean-ui.js` e `#resumo .res-barra` / `#resPainel`.
3. **Painel "Completo" com 4 cartões** (`painelCompleto` em `resumo.js`): manter **O que mudou** (mês × mês anterior, é a conferência do PCP-MAN-004 §3.3), **Pontos de atenção**, **Qualidade da apuração** e **Notas do mês**. **Tirar** Evolução mensal, Composição do período e Orçado × realizado (este depende do Gerencial). Não apagar o código sem necessidade: pode ficar desligado por uma constante.
4. **Textos antigos "Tipo"/"Categoria"** que sobraram na tela: ajuda/manual dentro do `index.html` (seções 16, 17, 20, Resumo) e as janelas "Organizar estrutura" e "Categorias e tipos": trocar por Denominação final / Categoria final onde o usuário lê (sem mudar nomes de campos/arquivos).
5. Testar no navegador do app (`preview_start` com `abrir-na-hora-modulos`, porta 8786) com dados simulados, sem erro no console; conferir `node`-less (não há Node: a checagem de sintaxe é abrir a página). Registrar E131 e o aviso. Dizer o que não pôde ser testado (Edge com pasta da equipe).

## Fora do escopo (não fazer agora)
- Qualquer ligação Apuração → Gerencial; os itens de Gerencial do backlog (filtros, pop-up de colunas, Desvios, Detalhamento indireto, Orçamento vivo); AMP; Central de obra (renomear). A sugestão de categoria por fornecedor/PEP (Teste 2/5 em `CONTINUAR - Apuração.md`) continua não construída.
- Pendência de limpeza: cópia de conflito do OneDrive `modulos\apuracao\index-URB-CP-200047.html` (só apagar com OK do Felipe).
