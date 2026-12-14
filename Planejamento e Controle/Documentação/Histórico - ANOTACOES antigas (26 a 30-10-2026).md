# Anotações: objetivos futuros

> Projeto em `OneDrive - MRV\Planejamento e controle - Planejamento e Controle - Urba\00 - Projeto Urba Conectada`. Toda mudança é feita aqui.

## ORGANIZAÇÃO — Urba Conectada (30/10/2026)
- **URBA CONECTADA** = tela inicial (`Urba Conectada.html`, na raiz). Áreas nesta ordem (hierarquia): **Produção** (em breve) ›
  **Planejamento e Controle** (em desenvolvimento, a única ativa) › **Projetos Complementares** › **Orçamentos** (em breve).
  Faixa verde com ilustrações que passam (clicáveis), quadro Pronto / Em desenvolvimento / Em breve; logo Urba no topo, MRV&CO no rodapé.
- **Planejamento e Controle** = a antiga pasta "Apuração de Custos" (renomeada em 30/10). O `index.html` dela é a
  **Central do Planejamento e Controle**: Apuração de Custos, Gerencial e Planejamento (EM DESENVOLVIMENTO), Rateio Backoffice (EM TESTE),
  Atualização da Base do Dashboard (DISPONÍVEL — o cartão só explica que abre pelo Atualizador Python), Carga inicial do BD (provisório),
  Imobilizados, Base de Conhecimento, Contratos e Medições (em breve). Não criar blocos novos sem o Felipe pedir.
- **Centrais novas (05/11/2026)** na tela inicial, depois das 4 originais: Pré-obra, Qualidade, Legalização: Pós Legal
  (só cartão "Em breve", sem página) e **Assistência Técnica** (página `Assistência Técnica\index.html`, todos os módulos em breve:
  Passagem de Bastão; Gestão de Conservação — PDV, MA, estoque; Gestão de Orçamentos e Custos).
- **Simulador de Orçamentos está "Em breve" (05/11/2026)**: ainda não alinhado com o gestor de Orçamentos. O cartão não abre;
  o módulo continua em `Orçamentos\modulos\simulador\`.
- Visual (30/10): `css\urba-conectada.css` (tela inicial e Central) e `css\faixa-urba.css` (faixa fina no topo dos módulos).
  Páginas de operação ficam leves; só a faixa segue a marca. Esboços aprovados em `Esboços\Urba Conectada\`.
- Pendente: decidir se o cartão da Base do Dashboard passa a abrir o painel em JS quando o porte terminar (gravação + tela).
- **Banco de dados**, uma pasta por área e, dentro, uma por módulo:
  - `Banco de dados\Planejamento e Controle\Apuração de Custos\` → Categorias, Extrações, Apuracoes, ApuracoesAntigas
    (era a Eco_Sistema) e `_Arquivos antigos (estavam soltos no Banco de dados)` (BD_Categorias e tipo_categoria antigos).
  - `Banco de dados\Planejamento e Controle\Gerencial\Gerenciais\`
  - `Banco de dados\Planejamento e Controle\Rateio Backoffice\`
  - `Banco de dados\Cronograma\` → **ainda no lugar antigo**: a macro do Project está configurada nas 4 máquinas com esse
    caminho. Mudar para `Banco de dados\Planejamento e Controle\Cronograma` só junto com a reconfiguração da macro
    (VP_ConfigurarPasta em cada máquina).
  - `Banco de dados\Produção`, `\Orçamentos`, `\Projetos Complementares` → vazias, prontas para cada área.
- Cópias de conflito do OneDrive ficam em `Planejamento e Controle\_Cópias de conflito do OneDrive\`.
- Conversas separadas: esta = página do Planejamento e Controle; Rateio e Apuração em conversas próprias.

## Coleta automática do SAP — REMOVIDA em 30/10/2026
- A pasta `Coleta SAP` (scripts .cmd/.ps1/.py, agendamento e análises) foi para a Lixeira, por causa do alerta da TI.
  Não existe mais nenhum .cmd/.bat/.ps1/.vbs no projeto. Manual da Apuração sem a seção da coleta.
- Os arquivos que ela já tinha gravado (`SAP_<OBRA>.xlsx`, `Coleta_SAP_status.json`, `Projetos_SAP.json` na pasta Extrações)
  continuam e são lidos como extração comum. Extração nova: baixar do SAP e usar ⋯ → + Nova extração.
- Para a conversa da Apuração avaliar: o manual diz que a tela confere a pasta "a cada 1 minuto" (só com a página aberta).

## RATEIO BACKOFFICE — pedidos do Felipe (29/10/2026, depois do 1º teste)
Módulo em `Planejamento e Controle\modulos\rateio\`. Dados em `Banco de dados\Planejamento e Controle\Rateio Backoffice\`.

**Estrutura**
- Clicar em "Rateio Backoffice" na Central abre uma **página própria com dois cartões** (igual à Central):
  **Calculadora backoffice** e **Operação**.
- **Calculadora backoffice** (onde ele começa o mês): Extração do SAP · Visão do mês · Operacional · Projetos · AT · SSMA ·
  Pontuais · **Análise** (veio da Operação). Ordem do mês: carrega a extração → fecha com o gestor o Operacional →
  com o gestor de projetos o que entra em legalização → com o time de AT → com o time de SSMA.
- **Operação** (só execução): montar a nota de débito e exportar.
- Out, Nov e Dez já vêm com a **projeção da Calculadora de setembro** (obras, lotes, marcações).
- Aba "Projetos (O/L)" vira só **"Projetos"** (O = obra, L = legalização fica dentro da aba).
- Projetos, AT e SSMA já vêm com as obras marcadas no Operacional; cada time ajusta.

**Regras e cadastros**
- **Percentual por classificação, não por centro:** QAT segue um padrão, Projetos outro, Operacional outro, SSMA outro.
  Ele configura a regra uma vez e vale para todos os centros da classificação.
  (Hoje o URBABH3091 ficou "sem %" porque a Calculadora não tem linha de % para ele — R$ 24.331 fora da nota.)
- **Incluir centro novo:** botão que lista os centros que vieram na extração do SAP; ele escolhe e classifica
  (QAT, Projetos, Operacional, SSMA, Pontual…).
- **Limite de imobilizados (R$ 110 mil):** editável (já passa todo mês; atualiza com o Tales).
- **Pontuais editáveis:** incluir/editar itens, **etiquetas** (Equipamento, AT, Salário…) que já colocam o item na regra
  automática. Itens de AT (Santa Iria 1 - AT, Reserva Regatas - AT…) vão para os **centros de QAT**; se transbordar,
  mesmo plano dos equipamentos (ordem de transbordo editável).

**Nota de débito**
- Valor negativo: troca DE↔PARA e o valor fica positivo (**confirmado**).
- **Todo grupo 3102 vira a classe 3102010022.** O 311 fica classe a classe.
- **Texto da linha mais claro** (hoje é sempre "Reclassificação Salário X para ----> obra"): dizer o que acontece na linha.
- **Exportar Excel no modelo exato da controladoria** (modelos: Planilha ND 7281441 e 7281445), com as fórmulas/checks
  dela (Check Coletores etc.). Ele só carrega o arquivo na controladoria.
- Conferência por centro: **clicar na diferença e ver as linhas**.
- **Exportação = usar a própria Planilha ND como modelo** (sem mudar formato). Abas da controladoria ficam intactas
  (ex.: **POP Instruções** — não mexer). A ferramenta só preenche as linhas da aba **Planilha ND** (as fórmulas de
  conferência U–Z ficam) e completa a aba **Check Coletores** com os coletores usados.
- **Check Coletores:** A código (diagrama/centro/ordem) · B OP · C Def. projeto · **D Empresa** · E Divisão ·
  **F Empresa de novo (repete a D)**. Motivo: a Planilha ND procura a divisão na coluna E e devolve a empresa da F.
- **Clareza para diretoria:** o diretor bate o olho e entende do que se trata; não pode restar dúvida.

**Resíquios / Análise**
- A tela atual de resíquios não ficou clara ("Sobrou nos centros" em setembro = nota de setembro ainda não está no SAP).
  Refazer dentro da Análise, na Calculadora, com linguagem simples.

**Visual**
- "Está parecendo Excel melhorado." Menos tabela, visual próprio da ferramenta; vai ser apresentado à **diretoria**.

## Versão offline da ferramenta (objetivo final) — anotado em 26/10/2026
- Quando a máquina do Felipe atualizar o SAP, ela gera uma **cópia da ferramenta em HTML com os dados já carregados** e
  **substitui o atalho (mesmo nome)** no local que as pessoas acessam.
- **Rotinas durante o dia** verificam se houve diferença na apuração; se houver, atualizam os dados e refazem o HTML/atalho.
- **Por quê:** abrir mais rápido (sem ler Excel na hora) e **funcionar sem internet** — ex.: o gestor leva para a obra, onde não tem sinal.
- Depende da melhoria de velocidade (histórico em formato leve + dados guardados) e da coleta diária ativada.

## ✅ REVISÃO ENTREGUE em 27/10/2026 (tarde) — todos os itens abaixo foram FEITOS
Backup antes: `_backup\20261027_antes_revisao_resumo\`. Arquivos novos: `modulos\apuracao\js\resumo.js`, `js\excel.js`,
`css\resumo.css`. Alterados: `apuracao.js`, `index.html` (Apuração), `js\comum.js`, `js\carga-inicial.js`.
Extra pedido no fim: **procurar as pastas sozinha** (escolher uma pasta "de cima"; se a Eco_Sistema mudar de lugar
dentro dela, acha de novo ao clicar em Iniciar) + "⋯ → Trocar pastas". Só na Apuração; Central (Carga) e Gerencial
continuam com o botão de conectar pasta. Os scripts Python (coleta SAP, conferência) têm o caminho da Eco_Sistema FIXO.
O que fica para depois: números do Orçado × realizado (sem fonte de dados), versão offline, coleta diária.

## Correções para a próxima revisão (histórico dos pedidos)

### Botão Resumo fica aceso ao trocar de obra — anotado em 27/10/2026
- **O que acontece:** estando no Resumo, ao trocar de obra a tela volta para a Apuração, mas o botão "Resumo"
  continua marcado. Para ir ao Resumo é preciso clicar em "Apuração" e depois em "Resumo".
- **Causa (achada no código, ainda não corrigida):** `modulos\apuracao\js\apuracao.js`, linha ~598 (ao abrir obra) muda a vista
  para "apuracao" mas não atualiza o destaque dos botões `#segVista` (quem faz isso é `abrirVista`, linha ~2638).
- **Decisão do Felipe (27/10):** ao trocar de obra, voltar para a Apuração e acender o botão "Apuração".

### Resumo soma o FORA DA APURAÇÃO no total — anotado em 27/10/2026
- **Hoje:** o Resumo mostra o tipo "FORA DA APURAÇÃO" (e ESTOQUE/LIXO) como um grupo qualquer e **soma no Total**.
  Para bater com a planilha é preciso desmarcar esses tipos à mão em "Tipos e categorias".
- **Regra (Felipe, 26/10):** FORA DA APURAÇÃO, ESTOQUE e LIXO nunca entram na apuração final; ME2L nunca entra.
- **Decisão do Felipe (27/10) — como o Resumo deve abrir:**
  1. Sempre abre com **Fonte = CJI3** (não mais "Projeto todo").
  2. Por padrão **não mostra nem soma** FORA DA APURAÇÃO, ESTOQUE, LIXO e a fonte ME2L.
  3. Um botão liga/desliga para quem quiser ver, por exemplo **"Mostrar o que não entra na apuração"**
     (Lixo, Estoque, Fora da apuração e ME2L). Ligado, aparece em grupo separado, com o valor, e **sem somar no Total**.
  - Nome do grupo sugerido: **"Não entra na apuração"** (Felipe deixou o nome a critério; confirmar na revisão).

- **Prints do Felipe (27/10) confirmam o problema** em Bem Viver, Esmeraldas, Mantiqueira e Vista. Tirando o grupo
  FORA DA APURAÇÃO, os números dos prints batem com a planilha: Bem Viver 24.778.468,16 + 1.971,28 = 24.780.439,44;
  Vista 47.842.227,13 − 38.399.400,32 = 9.442.826,81.

### Resumo com muitos meses (colunas) + botões Abrir/Fechar — anotado em 27/10/2026
- **Pedido do Felipe:** com muitos meses (Esmeraldas: Mai/25 a Ago/26) fica difícil ler; quer minimizar colunas.
  "Abrir tudo / Fechar tudo" são dois botões grosseiros: trocar por algo profissional. A tela vai ser usada para
  apresentar resultado à **diretoria** — caprichar no layout.
- **Proposta:** meses agrupados por ano, com o ano fechado mostrando só o total (ex.: "2025 ▸" vira uma coluna; clicar abre
  os meses). Visões rápidas: Mensal / Trimestral / Anual. Coluna Total sempre fixa à direita e coluna de nomes fixa à esquerda.
  Abrir/fechar grupos: um único controle (seta no cabeçalho "Tipo / categoria" que alterna tudo), sem dois botões.

### Exportar Excel com o Resumo (mini dashboard) — anotado em 27/10/2026
- **Pedido do Felipe:** a exportação traz também o Resumo; se possível tabela dinâmica funcionando, bom layout,
  mini dashboard com filtros e visão em tabela.
- **Proposta:** abas (1) Painel: indicadores + resumo Tipo × mês formatado nas cores Urba; (2) Dinâmica: tabela dinâmica
  pronta (Tipo/categoria × mês) com segmentação (filtro) de Fonte, Tipo e Mês; (3) Dados: as linhas como Tabela do Excel.
- Risco técnico: a ferramenta monta o .xlsx sem biblioteca; tabela dinâmica e segmentação exigem gerar o cache da dinâmica.
  Testar abrindo no Excel do Felipe antes de entregar; se a segmentação não abrir, entregar dinâmica + filtros normais.

- **Visual Urba no Excel (Felipe, 27/10):** cores, fonte e logo/cabeçalho da Urba em todas as abas exportadas.

### Painel de insights no Resumo — anotado em 27/10/2026
- **Pedido do Felipe:** mini sessão com dashboard e notas que ajudem o analista a entender o que mudou de um mês
  para o outro; poder ocultar (máximo de tabela) ou ampliar (mais detalhe).
- **Três tamanhos:** Oculto (só a tabela) · Faixa (4 números numa linha) · Ampliado (gráficos + listas). Lembrar a
  escolha por usuário.
- **Conteúdo proposto** (só com dados que a ferramenta já tem — nada inventado):
  1. Mês × mês anterior: total do mês, variação em R$ e %, e os 5 tipos que mais subiram e mais caíram.
  2. Evolução: colunas por mês + linha do acumulado.
  3. Composição: % de cada tipo no acumulado (barras horizontais).
  4. Pontos de atenção do mês: maiores lançamentos, estornos/valores negativos, valores que o SAP alterou depois
     de apurados ("Valor Anterior SAP"), lançamentos novos desde a última apuração.
  5. Qualidade da apuração: pendentes (sem mês/sem categoria), AUTO a conferir, provisórios em aberto,
     "(sem tipo)" — cada item clicável abre as linhas na Apuração.
  6. Notas do mês: campo de texto do analista por mês, salvo com a apuração da obra e exportado no Excel.
  7. **Orçado × realizado (Felipe, 27/10):** o espaço já aparece no painel, com a etiqueta **"Em desenvolvimento"**,
     para mostrar à equipe o que vem. Sem números: só o título, o formato (barras orçado × realizado por tipo)
     e o texto "disponível quando o orçamento estiver ligado ao Gerencial". Nunca mostrar valor fictício.

### Linhas AUTO entram no Resumo sem conferência — anotado em 27/10/2026
- Correção do que eu disse antes: as 2 linhas da Mantiqueira (R$ 25.312,88) **não** aparecem como pendentes. A
  Denominação delas ("Fat. Dir. - Pavimentação") já é categoria, então a ferramenta pré-seleciona (selo AUTO, borda
  amarela) e elas entram no Resumo em "(sem tipo)", Ago/26. Pode acontecer o mesmo no Monte Mor (Passeios, Guaritas, VOLL).
- **Proposta:** filtro "AUTO a conferir" na Apuração e as linhas AUTO não confirmadas aparecem destacadas no Resumo.

### Copiar valor de uma célula com o botão direito — anotado em 27/10/2026
- **Pedido do Felipe:** clicar com o botão direito em qualquer valor das tabelas (ex.: total de uma categoria no Resumo)
  e copiar **só aquele número**.
- **Como fazer:** menu do botão direito com "Copiar valor"; copia no formato que cola certo no Excel (ex.: `12345,67`,
  sem "R$" e sem ponto de milhar). Vale para o Resumo e para a tabela da Apuração.
- **Atenção:** hoje o clique (esquerdo) na célula do Resumo abre os lançamentos na Apuração — isso continua igual.

### Coluna "Tipo" visível — anotado em 27/10/2026
- **Pedido do Felipe:** não está claro onde se escolhe o "tipo" que aparece na estrutura do Resumo.
- **Hoje:** o tipo fica escondido na janela "Categorias" (BD_Categorias, coluna TIPO).
- **Proposta:** coluna **Tipo** na tabela da Apuração, ao lado de Categoria, preenchida sozinha pela categoria; ao trocar,
  pergunta se vale para a categoria inteira (grava no BD_Categorias).

### Hierarquia do Resumo personalizada por obra — anotado em 27/10/2026
- **Pedido do Felipe:** poder montar a hierarquia do Resumo (Tipo → categoria) do jeito que o analista definir e
  **salvar por obra**.
- **Hoje:** tipos e categorias saem em ordem alfabética; o tipo de cada categoria se define em
  Apuração → botão "Categorias" → janela "Categorias e tipos" → tabela "Categorias cadastradas", coluna Tipo.
- **Proposta:** no Resumo, botão "Organizar": arrastar tipos e categorias para a ordem desejada (e mover categoria de tipo);
  salvo por obra. Opção "Copiar a ordem do RESUMO da planilha do analista" para a primeira vez.
- **3º nível: SIM, precisa (Felipe, 27/10).** Hierarquia = Nível 1 (ex.: LOTEAMENTO / CONTRAPARTIDA, coluna B do
  RESUMO do Votorantim) → Tipo → categoria. Nível 1 opcional por obra (obra sem ele fica com 2 níveis).
  Onde guardar o nível 1: nova coluna no BD_Categorias (ou junto da ordem salva da obra) — decidir na revisão.

### Limpar a tela (menos poluída) — anotado em 27/10/2026
- **Pedido do Felipe:** "já não sei mais usar os topos". Remover botões de carga antigos que a Carga inicial já cobre
  e reorganizar o topo (poucas ações à vista; o resto num menu "Mais").
- Antes de remover, levantar a lista dos botões e mostrar ao Felipe o que sai, o que fica e onde foi parar.

### Esmeraldas — etiqueta ANTIGO na linha — anotado em 27/10/2026
- **Decisão do Felipe:** o total já bate, então não há dúvida de valor. ANTIGO/NOVO é anotação do analista
  (coluna AA do CJI3 - ACUMULADO). Basta uma **etiqueta "ANTIGO"** na linha da Apuração para ele identificar.
- **Como fazer:** a Carga inicial lê a coluna AA e grava a marca; a Apuração mostra a etiqueta (sem mudar valor).

### Votorantim — diferença de 32.215,83 explicada em 27/10/2026
- Apuração final = coluna I, linha 214 "Total" (23.355.701,24). Bloco "DEMAIS CUSTOS" (219+) fica fora — já está assim.
- **Não é setembro** (a ferramenta não tem nada de Set/26 no Votorantim; Mar–Ago somam 23.387.917,09).
- **É a linha 9 do RESUMO, "RATEIO DE 3080 - DUPLICIDADE" (INDIRETO):** o analista zera essa atividade na coluna G
  ("TRANSF. DIEGO" = −E9 = −32.215,83). A coluna I soma E:H, então ela sai do total. A ferramenta ainda conta.
- **Feito em 27/10:** categoria "RATEIO DE 3080 - DUPLICIDADE" do Votorantim marcada como FORA DA APURAÇÃO no
  BD_Categorias (linha 804; backup `backup_BD_Categorias_20261027_140705.xlsx`). Total esperado na ferramenta:
  23.355.701,26 (planilha 23.355.701,24). Planilha do analista está certa — não precisa alertar.
- Conferência refeita em 27/10 depois da marcação: planilha 23.355.701,24 × ferramenta 23.355.701,26. Bate.

### Conferência de 27/10/2026 (com o BD atualizado, tolerância de 1 centavo)
- Total bate em 8 de 9 obras. Mantiqueira: −7.828,24 = só o Fat. Dir. - Pavimentação (aguardando o analista).
- Bem Viver, Five, Ribeirão e Vista: iguais em todos os tipos e atividades, ao centavo.
- Esmeraldas: valores iguais; só o nome do tipo difere (RESUMO tem a CATEGORIA da linha 92 em branco,
  ferramenta usa "REPLAN - AVENIDA"). Sugestão ao analista: escrever "REPLAN - AVENIDA" na linha 92.
- Monte Mor, Santa Maria e Votorantim: diferenças de 0,01 a 0,03 por tipo. Causa: a planilha carrega frações de
  centavo (ex.: 3.326.265,3067…), a ferramenta soma os valores do SAP em centavos exatos. Não é erro de classificação.
- Linhas CJI3 sem mês/categoria no histórico (fora dos dois lados): Mantiqueira 2 (R$ 25.312,88), Monte Mor 4 (R$ 10.661,65).

### Esmeraldas — categoria "x"
- Já está no BD_Categorias como **FORA DA APURAÇÃO** (linha 35). Vai aparecer no grupo "Não entra na apuração".

---

## Pendências do Felipe (fora da ferramenta) — 27/10/2026
1. Ctrl+F5 na Central → Carga inicial (Ler → Gravar).
2. Abrir a Five, Salvar; conferir `Apuracao_FIVE_FUNADA.json` + `Backup_…xlsx` na pasta Apurações; testar "Exportar Excel".
3. Abrir e salvar cada obra uma vez.
4. Mantiqueira: analista vai definir onde entra o **Fat. Dir. - Pavimentação (−7.828,24)** e retornar.
   (CERCAMENTO com espaço: analista já foi alertado — resolvido.)
   (Esmeraldas, linha 92: Felipe informou "REPLAN - AVENIDA" — gravado no BD em 27/10, linhas 40–42,
   backup `backup_BD_Categorias_20261027_140942.xlsx`. Resolvido.)
5. Ativar a coleta diária do SAP quando quiser.
6. (Opcional) Esmeraldas: pedir ao analista para escrever "REPLAN - AVENIDA" na CATEGORIA da linha 92 do RESUMO.
7. Felipe está conferindo a categoria destas linhas (todas Ago/26, com mês e SEM categoria). Ficam como estão:
   a Apuração já as sinaliza como pendentes (borda vermelha, indicador "Sem categoria", filtro "Sem categoria").
   - Mantiqueira (R$ 25.312,88): baixa de estoque de brita, Denominação "Fat. Dir. - Pavimentação" —
     POLIMIX R$ 7.475,50 (Nº Doc A003V6RH00-001) e PEDREIRA SANTA ISABEL R$ 17.837,38 (A003I2TZ00-001).
   - Monte Mor (R$ 10.661,65): EDENA (areia, Passeios) −4.513,12 e −1.671,49; BJM (Guaritas, parte 1/2) 1.785,02;
     VOLL/viagens 15.061,24 (A003WMBG00-001).
