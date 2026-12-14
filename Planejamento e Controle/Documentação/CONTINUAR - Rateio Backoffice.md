# CONTINUAR — Rateio Backoffice (passagem de conversa, 29/10/2026)

> Para começar uma conversa nova, cole:
> "Leia `00 - Projeto Urba Conectada\CONTINUAR - Rateio Backoffice.md` e a seção RATEIO BACKOFFICE de
> `ANOTACOES - Objetivos futuros.md`. Vamos continuar o Rateio Backoffice de onde parou."

## Como trabalhar com o Felipe (regras fixas)
- Responder **sempre em português do Brasil, claro e simples**: frases curtas, palavras do dia a dia dele, um assunto por vez.
- Sim/Não primeiro; dizer o que foi feito e o que **não** foi; separar testado de não testado.
- **Nada que gere alerta da TI**: nada rodando em segundo plano, nada vigiando pasta, sem .bat/.cmd/PowerShell/Python
  disparados pela ferramenta, sem tarefa agendada. Análises: **só pelo navegador** (não usar Python/PowerShell/pip).
- Não criar versões novas de arquivos (_v2): substituir o mesmo arquivo.
- Tudo do projeto fica na rede: `OneDrive - MRV\Planejamento e controle - Planejamento e Controle - Urba\00 - Projeto Urba Conectada`.
- O navegador do app abre HTML como cópia estática (sem scripts separados, sem pastas): **quem testa é o Felipe no Edge**
  (Ctrl+F5) e manda print.
- Telas para **diretoria**: o diretor tem que entender batendo o olho. Menos cara de Excel, visual próprio.
- Ele está economizando limite: trazer a ferramenta pronta, sem telas de teste.

## O processo (como é hoje no Excel)
1. Extração do SAP (EXPORT_*.xlsx, aba Data) → custo de cada centro backoffice no mês.
2. **Calculadora** (um arquivo por mês em `OneDrive - MRV\Pública\Planejamento e Controle\Calculadora Backoffice`;
   maio = "5.NEWWWW…"): critérios K:O, obras e lotes com X por mês (Operacional), Projetos (O obra / L legalização),
   QAT/AT, SSMA, Pontuais (AJ:AZ, 4 blocos com centro + itens marcados) → aba `dResumoPorcentagens` (% por obra × centro).
3. **Reclassificação** (`Área de Trabalho\Reclassificação\2026\<n - Mês>\Reclassificacao Backoffice<Mês>.xlsx`;
   janeiro = "…Jan - Bruna"): `fDadosSAP_GUI` = extração usada no fechamento; `Diagramas0` = obra/centro → diagrama, OP,
   empresa, divisão; abas Resumo‹centro› = valor da classe × % da obra; `Geral` junta; PainelControle confere.
4. **Planilha ND** (modelos 7281441 e 7281445) = cópia da Geral → controladoria.
- Classes que entram na nota: grupos **3102** e **311** (3999 e outras ficam fora, mas a tela deixa escolher).
- **Todo 3102 vai na classe 3102010022.** Valor negativo: troca DE↔PARA e o valor fica positivo.
- NDs no SAP são lançadas por outra pessoa (usuário MS0069749); login do Felipe = MS0067130.
- Resíquio = o que entra no SAP depois do fechamento (período antigo, data de entrada depois). Em set/26 ele fez a
  nota de resíquios (7281445) com o saldo jan–ago usando os % de setembro. Resíquio usa o % do mês atual e só quando ele pedir.

## Onde está a ferramenta
`Planejamento e Controle\modulos\rateio\` (cartão "Rateio Backoffice · EM TESTE" na Central):
- `index.html` — telas: Entrada · Carga inicial · Página (duas seções: **Calculadora backoffice** e **Operação**).
- `css/rateio.css` (usa também `../planejamento/css/planejamento.css`).
- `js/leitura.js` — lê Calculadora (por rótulos), extração do SAP e Reclassificação (fDadosSAP_GUI + Diagramas0); conferência por mês.
- `js/banco.js` — `Banco de dados\Planejamento e Controle\Rateio Backoffice\`: `meses\aaaa-mm.json`, `sap\aaaa-mm.json` (extração do fechamento),
  `sap\atual.json` (última importada), `cadastro.json` (diagramas, descrições dos centros, classes da nota), `modelo-nd.xlsx`.
  Carga inicial, importar extração (botão, sem pasta conectada).
- `js/nd.js` — monta a nota: por centro, cada classe × % de cada obra; % pela **regra da classificação** quando o centro
  não tem % próprio; texto "Rateio set/26 CENTRO p/ OBRA (x%)" / "Estorno rateio …"; conferência por centro clicável.
- `js/exportar.js` — gera o Excel a partir do **modelo** (sua Planilha ND): troca só as linhas da aba Planilha ND
  (fórmulas U–Z copiadas da linha 4), completa Check Coletores (A código, B OP, D empresa, E divisão, **F empresa repetida**),
  não mexe em POP Instruções; Excel recalcula ao abrir.
- `js/sap.js` — Extração do SAP e **Análise de resíquios** (Calculadora).
- `js/cadastro.js` — aba **Diagramas** (Operação) e **cadastro de itens pontuais** (Calculadora → Pontuais).
- Só a pasta **Banco de dados** fica conectada no dia a dia.

## Rodada de 29/10/2026 (noite, 2ª conversa) — FEITO e NÃO testado
Backup antes: `Planejamento e Controle\_backup\20261029_rateio_antes_cartoes\`.
- Ao entrar no Rateio abre a **página inicial com dois cartões** (Calculadora backoffice / Operação), com atalhos para
  cada aba. Os dois botões do topo continuam para pular de uma seção para a outra; clicar em "Rateio Backoffice" (topo) volta aos cartões.
- Abas: Calculadora = Extração do SAP · Visão do mês · Operacional · Projetos · AT · SSMA · Pontuais · Análise de resíquios.
  Operação = Nota de débito · **Diagramas**.
- **Diagramas**: lista (busca), editar, incluir, excluir; botão "Atualizar pela Reclassificação (aba Diagramas0)" lê só essa
  aba do arquivo escolhido (ex.: Reclassificacao BackofficeSet.xlsx) e mantém os incluídos à mão. A lista atual já veio da
  Diagramas0 de setembro na carga inicial. Obras da nota sem diagrama aparecem como botões para cadastrar (também na Nota).
- **Novo item pontual** (Pontuais → Cadastro de itens pontuais): nome, etiqueta (Salário/Máquina/AT), classe, valor mensal,
  diagrama, operação, empresa, divisão. Grava em `cadastro.json` (pontuais) e já cadastra o diagrama (a nota usa).
  A marcação do item nos meses ainda NÃO existe (etapa 5).
- **Análise de resíquios** refeita: por mês — extração do fechamento, custo no fechamento, nota de débito no SAP, resíquio,
  situação; clique no mês → centros → lançamentos. Linhas da nota (texto "Reclassificação…", "Rateio…", "Estorno rateio…")
  ficam fora do resíquio. Se a extração mais recente for a do próprio fechamento (caso de setembro), mostra
  "Aguardando extração mais nova" em vez de valor.
- Textos formais: "tudo bate" → "Sem diferenças"; "Tirar linhas" → "Excluir linhas"; "Sobra p/ regra" → "Restante pela regra".

## Situação em 29/10/2026 (noite)
- Testado pelo Felipe: carga inicial gravou jan–set; nota de setembro com 3.134 linhas; SAP 524.706,53; antes da regra por
  classificação faltava o URBABH3091 (24.331,41).
- **Feito e NÃO testado** (última rodada): % pela regra da classificação, 3102→3102010022 fixo, texto novo, clique no centro,
  exportar Excel no modelo (botões "Escolher modelo da Planilha ND" e "Exportar Excel da nota").
- Felipe deve testar: Operação → Nota de débito → Setembro → escolher modelo (7281441) → Exportar → abrir no Excel e conferir
  se abre sem reparo, se as colunas U–Z calculam e se o total bate com a nota real (524.706,53 menos o que a regra mudar).

## Rodada 3 (29/10, após prints) — FEITO e NÃO testado
- Diagramas foi para a **Calculadora**; Operação = Nota de débito · **Nota de resíquios** (em construção).
- Diagramas em cartões (sem Tipo/Centro de lucro/Origem), filtro por **etiqueta**; botão "Atualizar pela Reclassificação"
  removido (Felipe já recarregou). Etiquetas automáticas (`etiquetaDiagrama` em cadastro.js): Salário indireto, Rateio 3080,
  Projetos, QAT, AT, Máquinas (itens MAQUINA da Calculadora), Centro de custo, Outros; editável no formulário.
- Páginas **Projetos, AT e SSMA** (só leitura): centros da classificação + % de cada obra do mês.
- **Análise de resíquios ESTÁ ERRADA**: a nota só é reconhecida pelo texto; nos meses em que não achou, o crédito da nota
  entrou como "resíquio" (valores negativos grandes). Jan −5.626,52 = poucas linhas da nota achadas pelo texto.
  → CORRIGIDO (rodada 4, não testado): botão "Carregar notas de débito" (vários arquivos; mês pelo nome). Lê a aba
  Planilha ND: centro no CC1 (J) = −valor, no CC2 (P) = +valor. Grava `notas\aaaa-mm.json`. Resíquio por centro =
  lançado depois − notas. Notas ficam em `Área de Trabalho\Reclassificação\2026\<n - Mês>\` (Planilha ND + Nota Reclassificação).
  Nota de Reclassificação (aba RECLASS ND, cabeçalho linha 3): PARA = MONTANTE1/CENTROCUSTO1 (B–L), DE = CENTROCUSTO2 (M–V);
  lida pelo cabeçalho no mesmo botão. Felipe quer, no futuro, uma coisa só (uma nota que resolva os dois casos).
  Pendente: Felipe vai explicar a lógica nova da coluna W (VERDADEIRO = reclassificação) dentro da própria ND.

## Rodada 5 (30/10) — pedidos do Felipe após prints (FAZER NA PRÓXIMA CONVERSA)
**REGRA FIXA: nada com cara de Excel / tabelão.** Visual bonito, compacto, funcional; página não pode ficar gigante.
Feito: centro de custo aparece como "Centro de custo X" (não "Diagrama"); nome do centro sem lançamento usa a
denominação da Calculadora.
A fazer:
1. **Operacional**: trocar a tabela de obras por visual (ex.: cartões/barras compactas, obras fora recolhidas).
2. **Projetos / AT / SSMA**: lista de 40 obras fica gigante — agrupar (ex.: Rateio 3080 x PROJETOS), mostrar top + "ver todas",
   barras mais compactas. Centros: sempre nome do SAP (URBARP3098 e URBARP3154 apareciam sem nome).
   Pergunta dele: não dá para escolher obras porque setembro está fechado? Resposta: a edição ainda NÃO existe em nenhum
   mês; outubro também não existe ainda (vem da projeção de setembro — etapa 3). Fazer edição + criar Out–Dez.
3. **Pontuais**: tirar tabelão e o cadastro do fim da página → **botão no topo "Editar pontuais"** que abre **pop-up** com a
   lista de itens e "+ Novo item pontual".
4. **Análise de resíquios — REFEITA (não testada)** do jeito dele: resíquio = saldo que ficou nos centros nos meses
   ANTERIORES ao mês em construção, na extração mais recente ("peguei a extração, tirei setembro; o que não zerava era
   resíquio"). Tela `desenharResiquiosMes` (sap.js): total → barras por mês de origem → cartões de centros (nome SAP) →
   lançamentos depois do fechamento. Botão "Montar nota de resíquios" leva à Operação (nota ainda em construção).
   A versão antiga (`desenharAnalise`, notas carregadas) ficou sem uso: apagar. Notas carregadas ficam em notas\ (servem
   para marcar resíquio "já resolvido em qual nota", se ele quiser).

## Rodada 6 (30/10) — FEITO e NÃO testado (itens 1–4 da Rodada 5 + conferência da nota no SAP)
Backup antes: `Planejamento e Controle\_backup\20261030_rateio_antes_rodada5\`.
- **Conferência no SAP** (Operação, aba nova; `desenharConferenciaNota` em sap.js): por centro, o que a nota tira
  (nota enviada carregada pelo botão "Carregar nota enviada"; sem ela, a nota montada pela ferramenta) x o que entrou no
  SAP depois da extração do fechamento (extração mais recente). Situação: Lançada certo (diferença < R$ 1 ou centro
  zerado no mês) · Nota não lançada (nada entrou) · Com diferença · Aguardando extração (a mais recente = a do fechamento).
  Filtro por situação; clique no centro mostra os lançamentos (marca "nota" pelo texto ou usuário MS0069749).
- **Operacional**: cartões + barras compactas por lotes; obras fora recolhidas em "Obras fora do rateio".
- **Projetos/AT/SSMA**: obras agrupadas pela etiqueta do diagrama (Rateio 3080, Projetos…), 8 maiores por grupo + "Ver todas";
  barras compactas; nome do centro procurado em todos os meses, senão "sem nome no SAP".
- **Pontuais**: sem tabelões; botão "Editar pontuais" abre pop-up (`dlgPont`) com cartões, busca e "+ Novo item pontual";
  itens marcados ficam recolhidos dentro de cada cartão de centro.
- Análise antiga (`analisarMes`/`desenharAnalise`) apagada; notas carregadas continuam em `notas\` (usadas na Conferência).

## Rodada 7 (30/10, após prints) — FEITO e NÃO testado
- **Diagramas errados na nota** (ex.: Solar das Acácias - Rateio 3080 saía AG66/GN65 em vez de E683/AG66): a leitura
  da Diagramas0 era por posição fixa de coluna. Agora acha as colunas pelo cabeçalho (leitura.js `linhasDiagramas`) e
  confere se a coluna Diagrama tem números; se não achar, mostra o cabeçalho lido. **Os diagramas guardados continuam
  errados até o Felipe clicar em Calculadora → Diagramas → "Atualizar pela Reclassificação"** (Reclassificacao BackofficeSet.xlsx).
- Excel da ND: diagrama/ordem com formato "0" (não sai mais 1,00001E+11).
- **Regra nova: todo botão de exportar tem "✉ E-mail" ao lado** (`botoesExportar` + `entregar` em exportar.js: janela
  Compartilhar do Windows com o arquivo; se não der, baixa e abre e-mail novo para anexar). Feito em: nota de débito,
  diagramas, extração do fechamento, extração mais recente.
- Aba "Extração do SAP" e botão "Carga inicial" saíram. A extração usada (e a mais recente) aparece no topo da Visão do mês,
  com Exportar/E-mail.
- **Visão do ano** (aba nova): cartões do ano, barra empilhada por mês (analistas, imobilizados, projetos, obras concluídas,
  rateio), rateio x meta por mês; clique no mês abre a Visão do mês.
- **Nota de débito sem tabelão**: centros em cartões (confere/diferença/sem %), centros zerados recolhidos; abaixo,
  "Obras que mais recebem na nota" (ou do centro clicado): uma linha por obra com diagrama, empresa e valor. Linhas
  completas só no Excel.
- **Conferência no SAP refeita**: separa o que entrou depois do fechamento em "nota lançada" (texto da nota ou usuário
  MS0069749) e "outros lançamentos" (resíquio, não é erro da nota); frase-resumo no topo. Botão "Carregar/Trocar nota
  enviada" removido; ao exportar a nota, ela fica guardada como a nota do mês (`notas\aaaa-mm.json`, nome
  "Exportada pela ferramenta"; mês com nota real já carregada não é mexido).
- Nomes longos numa linha só com "…" e o nome completo ao passar o mouse.
- Notas antigas carregadas: o banco guarda só o total por centro, não as linhas → não dá para exportá-las de volta.
  Para exportar a nota de um mês antigo, usar Nota de débito → mês → Exportar (nota montada pela ferramenta).

## Rodada 8 (30/10) — feito e NÃO testado; resto AGUARDANDO explicação do Felipe
- Aba Visão do ano vem antes da Visão do mês.
- Exportar a nota grava no banco a nota inteira (todas as linhas, `notas\aaaa-mm.json` → "Exportada pela ferramenta");
  exportar de novo substitui. Nota real carregada (jan–set) vale sobre a exportada na conferência (não soma as duas).
  A nota de resíquios deve fazer o mesmo quando existir.
- Felipe autorizou fazer TODOS os pendentes (lista em "Próximos passos"), com limite de imobilizados editável
  **também nos meses passados** (para simular com o gestor). ANTES ele vai explicar a lógica para **não precisar da
  nota de reclassificação** (uma nota só) — esperar essa explicação e fazer tudo de uma vez.

## Lógica para não precisar de nota de reclassificação (explicada pelo Felipe em 30/10 — CONFIRMAR antes de fazer)
- Coluna W da Planilha ND = VERDADEIRO quando a **divisão do DE = divisão do PARA**: essa linha não pode ir em nota de débito.
- O "gato" que ele faz: usa um **centro ponte** com muito movimento (URBARP3467 ou URBACP3467). Para o centro X que tem
  linhas VERDADEIRO: (1) passa o custo dessas linhas de X para o centro ponte (divisões diferentes); (2) do centro ponte,
  manda para as obras que davam VERDADEIRO. Resultado: uma nota só, sem linha VERDADEIRO.
- Proposta (aguardando o sim dele): X → ponte = uma linha por classe com a soma das linhas VERDADEIRO; as linhas
  VERDADEIRO passam a sair do ponte; ponte escolhido de uma lista editável, o primeiro cuja divisão ≠ a de X e ≠ a da obra.
- Excel: células vazias do DE/PARA agora saem com a cor da coluna (estilo da linha-modelo).

## Rodada 9 (30/10) — TODOS os pendentes FEITOS e NÃO testados
Backup antes: `Planejamento e Controle\_backup\20261030_rateio_antes_rodada9\`. Arquivo novo: `js/motor.js`.
- **Centro ponte confirmado pelo Felipe**: vai para o ponte só a soma das linhas VERDADEIRO (o resto do centro vai direto);
  lista de pontes editável (padrão URBARP3467, URBACP3467; usa o 1º com divisão diferente); estorno troca os lados;
  **nota nunca tem valor negativo**. `aplicarPonte` em nd.js. Bloco "Centro ponte" na Nota de débito mostra o que foi
  desviado (centro → ponte, obras) e o que ficou gravado na nota exportada (`pontes` no json) — registro para consulta futura.
- **Meses em aberto** (motor.js): Visão do ano → "Criar meses até dezembro (projeção)" copia o último mês fechado
  (obras/lotes, regras Projetos/QAT/SSMA tiradas do % do mês, itens pontuais marcados). Custo = lançamentos do mês na
  extração mais recente (sem lançamento ainda = custo projetado). Recalcula ao mudar qualquer coisa e grava `meses\aaaa-mm.json`.
  Quadro: analistas/imobilizados/obras concluídas = pontuais por etiqueta; projetos p/ lançamento = custo dos centros de
  Projetos × fator do mês-base; rateio = resto; R$/lote = rateio ÷ lotes.
- Edição (só mês em aberto): Operacional (clique na obra: lotes, entra/sai, + Obra); Projetos/AT/SSMA ("Editar obras e %",
  pesos, "Usar as obras do Operacional"); Centros do mês na Visão do mês (clique muda classificação; "+ Incluir centro" com
  a lista de centros da última extração fora do rateio — a importação agora guarda `outrosCentros`); Pontuais ("Marcar e
  editar pontuais": marca o item no mês com valor; "Destinos e ordem" por etiqueta Máquina/Salário/AT).
  Distribuição: item vai ao 1º destino com saldo, transborda; sobra = "sem destino" e bloqueia o fechamento.
- **Meta e limite de imobilizados editáveis em qualquer mês**, inclusive fechados (simulação; guarda a meta original e tem
  "Voltar à meta original"; limite pode valer para os meses seguintes). Clique no cartão Meta da Visão do mês.
- **Fechar o mês** (barra do mês): exige extração com lançamentos do mês e nenhum pontual sem destino; grava a extração
  como a do fechamento (`sap\aaaa-mm.json`). "Reabrir" só para meses fechados na ferramenta (jan–set da Calculadora não).
- **Nota de resíquios** (Operação): saldo dos meses anteriores na extração mais recente × % do mês aberto, mesmas regras
  (3102, ponte, sem negativo); exportar grava `notas\aaaa-mm-resiquios.json`.
- **PDF** da Análise de resíquios: botão PDF → impressão (Salvar como PDF), só o conteúdo.
- Pendente: revisão geral do visual para diretoria (Visão do mês ainda tem o quadro em tabela).

## Rodada 10 (30/10) — PLANEJAMENTO DO ANO no lugar da projeção — FEITO e NÃO testado
Felipe não gostou da projeção (copiava setembro). Agora:
- **Planejamento do ano** (`Banco de dados\Planejamento e Controle\Rateio Backoffice\plano-2026.json`): grade obras × meses com bolinhas (o "X" da
  Calculadora) nas abas Operacional, Projetos, AT e SSMA — botão "Planejamento do ano" ao lado do mês no topo da aba.
  Operacional: obra + lotes + meses; Projetos/AT/SSMA: obra + peso + meses (% do mês = peso ÷ soma das marcadas).
  Clique na bolinha liga/desliga (só meses em aberto; fechados em cinza mostram o que foi para a nota); clique no nome:
  lotes/peso, "entra de … até …", tirar. "+ Obra". Operacional: "Ler os X de uma Calculadora" (lê lista, lotes e X de
  todos os meses, ex.: a de setembro).
- Plano inicial (sem arquivo): obras/lotes do Operacional de setembro e obras/pesos de Projetos/QAT/SSMA tirados dos % de
  setembro, marcados em out–dez. **Pendente perguntar ao Felipe**: na Calculadora, Projetos tinha O/L e AT/SSMA tinham
  grade própria — como ele marcava e de onde vinha o % (para ler da Calculadora também).
- Meses até dezembro existem a partir do plano (só na memória até mexer); **sem extração do mês, custo = 0 e o mês
  aparece como "planejado · aguardando extração"** na Visão do ano (totais do ano só somam meses com custo).
  Botão "Criar meses até dezembro" e editores por mês (editarObraOp/editarRegra) foram removidos.
- Ao abrir, a ferramenta entra no primeiro mês em aberto.

## Rodada 11 (30/10, após teste do Felipe) — FEITO e NÃO testado
- Visão do ano: meses sem extração (planejados) não aparecem mais.
- Planejamento do ano (Operacional): linhas "Lotes no mês" (mês fechado = QUANT. UNIDADE da Calculadora) e "R$ por lote".
- **Empresa/divisão errada na nota** (Solar das Acácias 100000700553 saía AG66/GN65, certo E683/AG66; ordem 7002129
  Vila América saía E619/E619, certo E641/AE40). Felipe: a fonte TEM que ser a Diagramas0 (não a Check Coletores).
  Leitor do Excel conferido (respeita a posição das células). Causa provável: a mesma obra em mais de uma linha da
  Diagramas0; o PROCX da Reclassificação pega a 1ª e a ferramenta pegava a ÚLTIMA. Agora: 1ª linha (incluída/editada
  na ferramenta vale sobre ela) — `indiceDiagramas` (nd.js) e `indiceDiagramaPorNome` (cadastro.js). Aba Diagramas avisa
  obras repetidas e marca "usada na nota" / "repetida, não usada". SE AINDA SAIR ERRADO: pedir print dos cartões da obra
  na aba Diagramas (busca pelo nome).
- (DESFEITO na rodada 12) **URBACP3091 (PONTUAL 4) com pesos diferentes** (~R$ 15–16 mil): hipótese — a Calculadora dá a cada item pontual o
  VALOR FIXO do item e só o restante vai pelo %; a ferramenta aplicava o % sobre o custo do SAP (base diferente).
  Agora: centro com itens marcados → item = R$ fixo (proporcional por classe), restante pelo % das outras obras
  renormalizado. Felipe precisa conferir se bateu com a nota dele.

## Rodada 12 (30/10) — correção depois do Felipe
- Felipe se confundiu na comparação: **AG66/GN65 está CERTO** para Solar das Acácias (diagrama 100000700553;
  op 0100 = Rateio 3080, op 0110 = Salários indiretos). A tabela de "problemas" (Vila América, URBACP3091) não vale.
- **Desfeito** o "valor fixo do pontual" (URBACP3091): a Reclassificação faz classe × % da Calculadora, como a ferramenta já fazia.
- **Regra: a base de diagramas não pode ter nome repetido.** Aba Diagramas mostra alerta vermelho com os nomes repetidos;
  "+ Novo/Editar diagrama" não deixa gravar nome que já existe; "Atualizar pela Reclassificação" avisa repetidos da Diagramas0.
  Se houver repetido, a nota usa a 1ª linha (incluída/editada na ferramenta vale sobre ela).

## Rodada 13 (30/10) — FEITO e NÃO testado
- Planejamento do ano de Projetos/AT/SSMA: rodapé com Obras, Lotes (lotes da obra no Operacional, casando pelo nome
  antes do " - ") e R$ por lote (custo dos centros da classificação ÷ lotes).
- Excel da ND: coluna X ("Check diagrama de URBANIZAÇÃO") saía em branco. Agora a linha-modelo lê também fórmula
  compartilhada (t="shared", texto na célula-mestre) e valor fixo; sem nada, a célula sai vazia com o formato da coluna.
- Vila América: o certo é **E619/E619** (ordem 7002129); a base tinha 2 linhas da ordem e uma errada (E641/AE40).
  Aba Diagramas agora avisa "mesmo diagrama ou ordem com empresa/divisão diferentes" com botões para corrigir/excluir.
  Felipe deve corrigir também na Diagramas0 da planilha, senão volta ao atualizar.

## Rodada 14 (30/10) — FEITO e NÃO testado
- Pop-up "Itens pontuais": botões de filtro (Marcados no mês · Todos · Salário · Máquina · AT, com contagem) + busca.
- Mês em aberto: cada cartão tem caixinha "entra no mês" e o valor editável direto; ✎ abre o cadastro do item.
  Tudo fica em rascunho até **Salvar** (um recálculo só); fechar sem salvar pergunta se quer salvar.
- **÷ Dividir um valor**: digita o total (ex.: 15.000), clica nos itens (ou "Escolher os visíveis"), Aplicar →
  divide igualmente (centavos: a sobra vai no último item), marca os itens e depois é só Salvar.
- Novembro/dezembro: antes nasciam com os pontuais de **setembro**. Agora o mês novo herda os pontuais do mês anterior
  (out → nov → dez) enquanto não foi mexido; ao salvar outubro, nov/dez ainda não mexidos acompanham na hora.
  Mês seguinte já gravado (nov/dez já estão no banco desde o plano): ao Salvar, pergunta "usar estes mesmos pontuais
  também em Novembro e Dezembro?" — OK substitui, Cancelar deixa como está. Mês fechado nunca muda.
- **Ajuste (conversa paralela, 30/10):** a herança agora é por marca `pontuais.propria` (motor.js: `mesAnterior`,
  `marcacaoDe`, `herdarPontuais`, chamada no início de `recalcularMes`). Mês em aberto **sem** `propria` copia sempre o
  mês anterior em aberto — vale também para nov/dez já gravados. Salvar a lista (ou o form `editarMarcacao`) põe
  `propria = true`. `alterarMes` recalcula os meses seguintes em aberto. Ao salvar, a pergunta só aparece para meses
  seguintes que têm pontuais **próprios** (OK = substitui e eles voltam a seguir).
- Faixa no topo da lista (mês em aberto): "Segue os pontuais de Outubro…" ou "Pontuais próprios de …" + botão
  **Copiar pontuais de <mês anterior>** (grava na hora; se o anterior está em aberto, o mês volta a segui-lo).

## Rodada 15 (30/10) — FEITO e NÃO testado
- Nome certo é **resquício(s)** (não "resíquio"): trocado em tudo o que aparece na tela e no nome do Excel.
  Nomes internos (funções, arquivo notas\aaaa-mm-resiquios.json) ficaram como estavam.
- Nota de resquícios e Análise de resquícios em mês sem extração própria (nov/dez hoje): mostra R$ 0,00 e a explicação.
- Conferência no SAP (set): a ND lançada pela controladoria tem texto "ADM->E024->E685->CLASSE->CENTRO" (usuários
  MS0002753, MS0079889…) e não era reconhecida → caía em "outros" (os R$ -609 mil). Agora o texto "XXX->EMPR->" conta
  como nota. Terceiro card virou "Ficou de resquício em <mês>" = saldo do mês nos centros, a mesma conta da Análise.

## Rodada 16 (30/10) — FEITO e NÃO testado
- Análise de resquícios ganhou a chave **Por centro de custo | Por mês** (abre em "Por centro").
- Por centro: cartões com o saldo final do centro (soma jan até o mês anterior; o certo é zero). Topo: quantos centros
  zeram, custo novo, nota lançada diferente da prevista. Saldo = custo novo (entrou depois das notas) + (nota lançada −
  nota prevista no banco, notas\aaaa-mm.json e -resiquios.json; arquivo com "Resquicios" no nome = nota de resquícios).
- Clique no centro → conta mês a mês (custo · notas no SAP · previstas · sobrou) + frase "a nota de resquícios de <mês>
  previa tirar R$ X; os meses antes somam hoje R$ Y".
- Clique no mês → lado a lado: linhas de custo que entraram × linhas da ND que tiraram do centro (texto ADM->DE->PARA->…),
  somadas por texto, e "custo + nota = sobrou".
- Premissa confirmada por Felipe: a ND do mês (e a de resquícios) é feita no 1º dia útil do mês seguinte, mas cai no
  período do mês fechado.

## Rodada 17 (30/10) — análise do URBACP3089 (set) + correção
- Linhas "ADM->UB08->0001->CLASSE->CENTRO" (positivas, ex. MS0079889) = **rateio da corporação (0001) entrando no centro**
  = custo, não é a nossa ND. A regra da rodada 15 contava como nota → tabela "Por centro" mostrava "notas" positivas.
  Agora só conta como nota quando a contrapartida é empresa de obra (letra+número: E685, AG66, Z016).
- Conta do URBACP3089: ND de set previa -40.224,79 (mês -835,91 + resquícios -39.388,88) e o SAP tem as linhas
  ADM->UB08->E***/AG**/Z016 batendo. Sobra R$ 9.010 = rateio da corporação de setembro (ADM->UB08->0001: 26,93 +
  2.899,14 + 336,84 + 117 + 182,11 + 5.448,26 = 9.010,28) com entrada em 01/10 e lançamento em 29/09, depois da extração
  do fechamento. Mesma coisa em jan–ago (2.300, 2.779, 1.725…) = os 39.388,88 da nota de resquícios.
  Conclusão: a operação e o processamento da ND estão certos; o resquício recorrente é o rateio da corporação que entra
  no período do mês depois da extração usada no fechamento.

## Rodada 18 (30/10) — análise de TODOS os centros (resquício de R$ 16.167,26 para a nota de outubro)
Linhas do período 9 (grupos 3102/311) com entrada em outubro, fora a nossa ND (lidas no sap\atual.json):
| Centro | Rateio corporação 0001 | Outros | Total |
|---|---|---|---|
| URBACP3089 | 9.010,28 | — | 9.010,28 |
| URBACP3153 | 4.106,64 | — | 4.106,64 |
| URBACP3098 | 1.786,04 | Caixa Vida 32,76 | 1.818,80 |
| URBACP3091 | 1.719,83 | Caixa Vida 40,95 | 1.760,78 |
| URBABH3037 | — | Seguro Equip. Urba 1.690,08 (entrada 05/10) | 1.690,08 |
| URBARP3467 | 258,92 | — | 258,92 |
| URBABH3091 | 211,00 | Caixa Vida 19,18 | 230,18 |
| URBACP3080 | 93,65 | Caixa Vida 8,19 | 101,84 |
| URBACP3465 / 3466 | — | Caixa Vida 8,19 cada | 16,38 |
| URBACP3467 | -2.870,40 (estorno gratificação -3.129,32) | Caixa Vida 32,76 | -2.837,64 |
| **Total** | **14.315,96** | **1.840,30** | **16.156,26** |
Resquício na ferramenta 16.167,26 → sobra R$ 11,00 sem explicação (arredondamento/linha pequena). Ou seja, a ND de set e a
de resquícios bateram no total; o resquício é custo lançado em out com data de set. "Fechamento Despesa 3102…" (classe
3999010001, 15/10) é de fora dos grupos da nota e não entra.

## Rodada 19 (30/10) — FEITO e NÃO testado
- Nota de resquícios: **diagramas dos itens pontuais não recebem custo**. montarNd com opção `semPontuais` tira os %
  dos pontuais (status "pontual" ou nome de item pontual) e reparte a parte deles entre as obras da regra do centro,
  na mesma proporção (o centro continua zerando 100%). Centro só com pontuais usa a regra da classificação.
  A nota do mês não muda (pontuais continuam recebendo o valor fixo).

## Rodada 20 (30/10) — FEITO e NÃO testado
- "Por centro" confundia: "custo novo -306 mil" e "nota diferente 322 mil" vinham da comparação nota prevista (banco) ×
  lançada mês a mês, que não fecha nos meses antigos. O saldo final de cada centro estava certo.
- Trocado por: Resquício hoje · **Entrou no SAP depois do fechamento de <último mês fechado>** (linhas novas em relação
  à extração do fechamento, fora a ND) · **Sem explicação** (saldo − entrou depois). Etiquetas: Zerado / Entrou depois /
  Conferir. Detalhe do centro: lista do que entrou depois (agrupado por texto, com período e data) + conta mês a mês
  (custo · nota de débito · sobrou), sem a coluna de notas previstas.

## Rodada 21 (30/10) — FEITO e NÃO testado
- Pop-up Pontuais (mês em aberto): botão **⇪ Importar tabela**. Cola do Excel (Ctrl+V) ou escolhe .xlsx (1ª aba).
  Colunas pelo cabeçalho: Descrição/Nome/Item + Valor; opcionais Diagrama, Operação, Empresa, Divisão, Etiqueta, Classe.
  "R$ -" = 0 (desmarca). Opção "desmarcar os itens que não estão na tabela" (desligada por padrão).
- Liga pelo nome sem acento/pontuação. Linha sem item + com diagrama → item novo (etiqueta: coluna Etiqueta, ou "- AT" =
  AT, "Salári" = Salário, senão Máquina). Item existente com diagrama diferente → atualiza o diagrama.
  Linha sem item e sem diagrama → lista "sem item" com seleção "Ligar a um item…"; o apelido fica em
  cadastro.aliasPontuais e liga sozinho nas próximas importações.
- Tudo vai para o rascunho; o **Salvar** grava o cadastro (itens novos, diagramas, apelidos) e depois o mês.
- Função comum `guardarDiagramaPontual` (usada também pelo formulário do item).

## Rodada 22 (30/10) — FEITO e NÃO testado
- "Destinos e ordem" dos pontuais: centros da etiqueta ficam **fixos** (Máquina = URBABH3037/RP3037/CP3037;
  Salário = URBACP3467; AT = centros de QAT do maior custo para o menor) e só o **transbordo** é editável:
  chips numerados (clique tira) + lista "+ adicionar centro" com os centros do mês.
- Gravado em cadastro.transbordo {Máquina, Salário, AT}. O cadastro antigo (cadastro.destinos) é lido como transbordo
  = o que não é centro da etiqueta (ex.: Máquina → CP3467, RP3467; Salário → RP3467) e some ao salvar.
- motor.js: principaisDe, transbordoDe, destinosDe = principais + transbordo.

## Rodada 23 (30/10) — FEITO e NÃO testado
- Rodapé do pop-up Pontuais com filtro de etiqueta: "Máquina: N marcados · R$ X · mês todo: 46 marcados · R$ …".
- Comparação Visão do ano × Excel: o Excel do print era de SETEMBRO, não vale para outubro. Os pontuais de out (cópia
  de set) somam 208.668,13 = analistas 41.157 + imobilizados 146.200,15 + obras concluídas 21.310,98 do Excel de set.
  Pendente: comparar com o Excel de OUTUBRO quando o Felipe refizer. Pista: projetos p/ lançamento no Excel =
  50% do custo dos centros PROJETOS CPL (colunas L/M da Calculadora Oficial); a ferramenta usa o fator de setembro.

## Rodada 24 (30/10) — FEITO e NÃO testado
- Visão do ano: os 5 cartões de baixo (Analistas, Imobilizados, Projetos p/ lançamento, Obras concluídas, Rateio) mostram o
  **mês escolhido na barra** (com centavos, % do mês) e o total do ano embaixo; mês sem extração mostra o ano.
  Linha do mês escolhido fica destacada. Setembro na ferramenta: total 524.707 e rateio 186.634 = Calculadora.

## Rodada 25 (30/10) — FEITO e NÃO testado
- Visão do ano: 5º cartão no topo (1º da fila) = mês da barra (custo e rateio, ou "ainda sem extração do SAP").
  Cartões de baixo sempre do mês da barra; mês sem extração mostra "—" + "sem extração do SAP · ano R$ …"
  (antes nov/dez repetiam o ano e pareciam iguais). Topo da barra: "Planejado · aguardando a extração do SAP de <mês>"
  no lugar de "Projeção de Setembro".
- Nota de teste fora do histórico: botão "Apagar do banco (era teste)" no registro da nota gravada (Nota de débito e
  Nota de resquícios) → apagarNotaGuardada(k, "mes"|"res") tira só a nota da ferramenta (notas reais jan–set ficam).
  Reabrir o mês pergunta se apaga as notas exportadas guardadas.

## Rodada 26 (30/10) — FEITO e NÃO testado
- Ordem do mês: extração → Calculadora (conferir/editar) → Operação: exportar nota de débito e de resquícios → Fechar o mês.
- Botão Fechar o mês / Reabrir aparece só na seção **Operação**. Fechar exige a nota de débito exportada (guardada no banco).

## Rodada 27 (30/10) — FEITO e NÃO testado
- Visão do mês → bloco "Centros do mês": Exportar + ✉ E-mail → "Centros de custo - <mês>.xlsx" (Centro, Descrição,
  Classificação, Custo do mês, Itens pontuais, Pela regra + Total).
- Visão do ano → "Exportar o ano" + ✉ E-mail → "Centros de custo - ano 2026.xlsx": centros × meses com custo (mês aberto
  marcado), Total do ano, linha Total e, embaixo, o resumo mês a mês (Analistas, Imobilizados, Projetos p/ lançamento,
  Obras concluídas, Rateio).

## Rodada 28 (30/10) — FEITO e NÃO testado
- Extração de set (410 linhas) somava 537.209,20 × tela 524.706,53: diferença 12.502,67 = 3 linhas de classes fora do
  rateio (só grupos 3102 e 311 entram): URBACP3091 3109010000 assessoria QSMS 11.250,00; URBACP3091 3126010001 multas
  172,17; URBACP3153 3121010015 trade 1.080,50.
- Exportar extração agora: aba "Extração" = só as linhas do rateio (= tela); aba "Resumo por centro" (= tabela dinâmica
  e chips da tela, com Total); aba "Fora do rateio" com as outras classes. xlsxSimples aceita abas extras (xlsxAbas).
- Faixa da extração na tela: "N lançamentos no rateio · R$ total · X de classes fora do rateio".

## Rodada 29 (30/10) — FEITO e NÃO testado
- Topo fixo: botão **⇩ Exportar extração do SAP** (ao lado de Importar). Pede só o **mês** (meses com extração) →
  Exportar ou ✉ E-mail → "Extração SAP - <mês>.xlsx" (sapParaNota: fechado = extração do fechamento; aberto = mais
  recente, linhas do período), só centros do mês e classes do rateio (= tela) + abas Resumo por centro e Fora do rateio.
- Saiu a faixa com nomes de arquivo da Visão do mês. Textos de origem do custo sem nome de arquivo
  ("extração do SAP de <mês>").

## Rodada 30 (30/10) — FEITO e NÃO testado (tabela dinâmica: testar se o Excel abre sem pedir reparo)
- Dois botões, papéis diferentes:
  - **Topo ⇩ Exportar extração do SAP** (escolhe o mês): extração como veio (todas as classes, centros do backoffice),
    coluna "Entra no rateio" Sim/Não + aba **Tabela dinâmica** real (Centro × Soma de Valor).
  - **Visão do mês → Centros do mês → Exportar**: aba 1 = centros como na tela (Total = custo do mês); "Tabela dinâmica"
    (sobre "Lançamentos do rateio" = só classes 3102/311, soma = tela); "Fora do rateio" com coluna "O que é".
- Tabela dinâmica: xlsxAbas gera pivotCacheDefinition (saveData=0, refreshOnLoad=1) + pivotTable; a aba já vem preenchida.
- Visão do mês: faixa "Fora do rateio: N lançamentos · R$ X — Ver o que é ›" abre pop-up por classe com explicação
  (GRUPO_CLASSE) e o texto do SAP traduzido (traduzirTexto: NF/fornecedor, rateio corporação, ND, depreciação…).
- Prints do Felipe eram da versão antiga (faixa da extração ainda aparecia): Resumo 456.928,88 = extração mais
  recente inteira (ano todo). Pedir Ctrl+F5.

## Rodada 31 (30/10) — FEITO e NÃO testado
- Marcar/desmarcar classe da nota (Operação → "Classes que entram na nota") agora recalcula os meses em aberto: o custo
  dos centros na Calculadora acompanha (ex.: out com 3102+311+310+312 = 453.904,00). Meses fechados não mudam.
  A faixa/pop-up "Fora do rateio" e as exportações usam as mesmas classes (S.gruposNd).

## Rodada 32 (30/10) — os 4 itens anotados abaixo FEITOS e NÃO testados
- (1) Faixa "Fora do rateio" também em Operação → Nota de débito (função comum barraForaRateio, mesmo pop-up).
- (2)(3) notaResquiciosFeita(k): 1ª nota de resquícios em m ≥ k (notas\m.json com "Resqu" no nome ou
  notas\m-resiquios.json). Análise de resquícios: faixa verde "Resquícios tratados", cartões "Tratado R$ X · nota de
  resquícios de Setembro", centros com etiqueta "Tratado"; botão "Montar nota de resquícios" vira "✓ Nota de resquícios
  feita em Setembro · R$ X". Operação → Nota de resquícios: "Nota de resquícios já feita", sem montar/exportar; se for
  do próprio mês e exportada pela ferramenta, chip "Apagar do banco (era teste)". Outubro segue normal (resquício novo).
- (4) "Por mês" (barras) substituído por **Mapa centro × mês** (Felipe escolheu a opção 2): células com saldo do mês
  (custo − notas) em formato curto, cor laranja/azul/verde com intensidade, coluna Saldo, linha Total, mês da nota de
  resquícios marcado ▼; "Mostrar os centros zerados"; clique na célula → custo × nota lado a lado; Exportar + ✉ E-mail
  (aba "Mapa centro x mês" + "Lançamentos").

## Rodada 33 (30/10) — FEITO e NÃO testado
- URBABH3153 R$ 6,97 "sem explicação": jun custo 3115 (cartórios) 253,96; ND de jun tirou 246,99 (11 linhas, menor
  11,02). Faltou Floratta Green (E685) 2,74% × 253,96 = 6,96 → linha abaixo de R$ 10, excluída pela opção "Excluir
  linhas abaixo de R$ 10". A nota de resquícios de set também não pegou (linhas ainda menores). Contabilidade lançou
  "Fechamento Despesa 3115010000" −6,97 na 3999 (fora do rateio) em 14/07.
- Análise "Por centro": sobra sem explicação < R$ 10 vira etiqueta cinza **"Abaixo do mínimo"** (não "Conferir").
- Ideia de **redistribuir** linhas < R$ 10 entre as outras obras: **Felipe decidiu NÃO fazer (30/10)** — fica como está
  (opção "Excluir linhas abaixo de R$ 10"; a sobra aparece como "Abaixo do mínimo").

## Rodada 34 (30/10) — FEITO e NÃO testado
- Excel da ND, aba **Check Coletores** (vem do modelo-nd.xlsx): antes só acrescentava os coletores que faltavam; linhas
  antigas erradas ficavam (ex.: Solar das Acácias 100000700553 op 100 repetido com E683 | AG66 | E683; certo AG66/GN65).
  Agora, para cada centro/ordem/diagrama que a nota usa, corrige D (empresa), E (divisão) e F (empresa) de TODAS as linhas
  daquele código com os valores da nota (mantém o formato da célula). Mensagem diz quantas linhas corrigiu.
  Obs.: o modelo-nd.xlsx guardado no banco continua com a linha errada (a correção é feita a cada exportação).

- Item 1 da lista abaixo FEITO (não testado): chip "+ Nome" de "Sem diagrama cadastrado" abre "Sem diagrama: <nome>"
  com a lista "Diagrama certo" (mais parecidos primeiro; pré-escolhe se ≥ 60% parecido) + botão **Ligar**, ou
  "Cadastrar novo". Apelido em cadastro.aliasDiagramas {nome errado normalizado: nome certo}; indiceDiagramas e
  indiceDiagramaPorNome usam o apelido.
- Modo de exibição protegido do Excel exportado: é o Windows marcando arquivo baixado pelo navegador ("veio da
  internet"); a ferramenta não consegue tirar. Fórmulas só calculam depois de "Habilitar edição".

## Rodada 35 (30/10) — FEITO e NÃO testado
- Outubro mostrava "Conferir" vermelho em URBACP3080/3091/3153 com "R$ x sem explicação". Causa: Felipe marcou os
  grupos **310 e 312** na Operação (cadastro.gruposNd = 311, 310, 3102, 312) → entraram 3109 (assessoria), 3121 (trade),
  3126 (multas), que nenhuma nota do ano tinha. Felipe: "não pode ter nada na ferramenta escrito sem explicação".
- Análise "Por centro" (sap.js blocoResqCentro): nova parte **"Classe que nunca entrou na nota"** = custo em classes
  (4 primeiros dígitos) sem nenhuma linha de nota no ano, fora o que já é "entrou depois". 4 cartões: Resquício hoje /
  Entrou depois / Classe que nunca entrou na nota / Diferença na nota.
- Etiquetas: **Resquício** (amarelo) para tudo que tem motivo (entrou depois, classe nova, linha < R$ 10); **Conferir**
  só se sobrar ≥ R$ 10 que a nota não zerou ("R$ x a nota não zerou"); Zerado / Tratado. O texto "sem explicação" saiu.
- Etiqueta clicável (ⓘ, data-etq → S.resEtq, pop-up no dlgCad): explica o que é + composição do saldo do centro.
- Detalhe do centro mostra também as linhas da classe nova.
- Rodada 36 (30/10, FEITO e NÃO testado): Operação → bloco **"Resumos para enviar"** com 3 exportações (+ ✉ E-mail),
  exportar.js exportarResumo(k, nd, qual): Analistas (todos), Projetos (PROJETOS CPL), AT e SSMA (QAT + SSMA).
  Abas: Centros (custo no centro / foi para as obras / ficou) · Obras (diagrama/ordem, operação, empresa, divisão,
  coluna por grupo, total) · Centro x obra (% do centro e valor) · Tabela dinâmica (obra × valor). Mesmos valores da
  nota da tela (montarNd + S.optNd); linhas do centro ponte fora.
- Rodada 37 (30/10, FEITO e NÃO testado): Felipe aprovou "Todas" as ideias. Abas novas nos 3 resumos: **Por empresa e
  divisão** · **Acumulado do ano** (obra × mês; meses anteriores RECALCULADOS com cadastro/%/classes de hoje — notas
  antigas só guardam porCentro; aviso no rodapé da aba) · **Comparação <mês ant> x <mês>** (diferença, %, subiu/desceu/
  entrou/saiu) · **Pontuais** (item, tipo, valor fixo, centro, diagrama, valor recebido) · **Resquícios** (o que cada
  obra recebe na nota de resquícios do mês, sem pontuais; se já feita, só o aviso). Função centroObra(nd, entra).
- Rodada 38 (30/10): "ficou muito escondido" → resumos saíram do fim da Operação e viraram a faixa verde
  "Exportar resumos de <mês>" logo abaixo dos 4 cartões do topo (.resumos-faixa). NÃO testado.
- Ainda é decisão do Felipe: manter 310/312 marcadas (aí a nota de resquícios de out reclassifica jan–set dessas
  classes) ou desmarcar.
- Rodada 39 (03/11, TESTADO no navegador do app com o banco real, só leitura): pop-up **Fora do rateio** (Visão do mês e
  Nota de débito) ganhou a chave **Explicado por classe | Como na extração do SAP** (linhas com as colunas da extração,
  CAB_EXT, total no rodapé; janela larga só nessa visão) e **Exportar + ✉ E-mail** → "Fora do rateio - <mês>.xlsx"
  (aba com as linhas + "O que é" e tabela dinâmica por classe). Out/26: 19 lançamentos, R$ 13.485,84 = tela = dinâmica.
  Não testado: abrir o Excel de verdade (mesmo gerador de dinâmica das rodadas 30/36).
- Felipe (03/11): considera a ferramenta pronta. Pergunta sobre Projetos/AT/SSMA da Calculadora = descartada (o plano
  continua vindo dos % de setembro e é editado na ferramenta).
- Rodada 40 (03/11, TESTADO no navegador do app com o banco real, só leitura; pedido do Felipe):
  • **AT e SSMA seguem o Operacional**: mesmas obras do mês e % pelos lotes (motor.js `regraPlano`); o Planejamento
    do ano dessas abas virou só consulta (bolinhas espelhadas, sem + Obra). Botão do mês: "Ver no planejamento do ano".
  • **Projetos**: obras do Operacional levam `plano.pesoOpProjetos` (50, igual aos % de setembro) dividido pelos lotes;
    as 28 obras "- PROJETOS" ficam em `plano.classes.projetos` com peso próprio (editáveis). Botão "Parte do Operacional".
    Incluir em Projetos uma obra que já é do Operacional é recusado. `separarPlano` converte o plano antigo ao abrir
    (só grava no próximo ajuste do planejamento). % de outubro iguais aos de antes (16,96% AT etc.).
  • Conferido: tirar Buona Vita do Operacional em nov → sai de QAT, SSMA e Projetos (12→11, 40→39); voltar → volta.
  • **Pontuais nas abas Projetos/AT/SSMA**: cartão mostra "R$ X vai para pontuais · R$ Y para as obras"; valor de cada
    obra = (custo − pontuais) × %; centro com pontuais mostra "N itens pontuais − R$ … / vai para as obras R$ …".
    Out/26 AT: R$ 29.816, R$ 20.294 pontuais (URBABH3091), R$ 9.522 obras; Smart Urba Reserva R$ 1.615 = percentuais da nota.
- Rodada 41 (03/11, TESTADO, só leitura): nota de resquícios mostrava **"Sem %"** em URBABH3037 (PONTUAL 2) e URBACP3467
  (PONTUAL 1). Causa (nd.js `montarNd`): sem os pontuais o centro fica sem %, e a regra de reserva (a) não olhava a
  classificação real do centro PONTUAL e (b) pegava o % de URBARP3037, que só tem pontuais. Agora usa `regraDoCentro`
  (PONTUAL → Operacional) e a regra vem do primeiro centro sem item pontual. Out/26 resquícios: 20 centros, todos
  Confere (BH3037 73 linhas, CP3467 36 linhas); nota de débito normal sem mudança (15 Confere).
- Rodada 42 (03/11, TESTADO, só leitura): Conferência no SAP, 3º cartão era "Ficou de resquício em <mês>" = só o
  período do mês → set/26 dava −R$ 82.545,02 (a nota de resquícios de R$ 111.204,37 foi lançada no período 09 e tirou a
  sobra de jan–ago). Agora `saldoAteMes` = **"Resquício de jan a <mês>"** acumulado (set/26 R$ 46.736,75 = Análise de
  resquícios de out). Texto embaixo: no mês da nota de resquícios explica o negativo; nos meses anteriores (ago) diz que
  o saldo já foi tratado por ela (cartão sem amarelo).
- 04/11: TI pediu estrutura web + banco no Azure. Fase 1 feita: `Rateio Backoffice - Estrutura web e banco.md`
  (tabelas rateio_*, usa comum_diagrama/comum_centro_custo do documento geral da conversa "Urba Conectada").
  Fase 2 (banco.js → API) só depois do OK da TI. Ver AVISOS de 04/11.
- Incluir centro novo: Visão do mês → bloco "Centros do mês" → **+ Incluir centro** (só em mês em aberto).

## ANOTADO (nova lista, 30/10) — fazer quando o Felipe pedir
1. **Operação → "Sem diagrama cadastrado"**: hoje o chip "+ Nome" só abre o cadastro de diagrama novo (código, op,
   empresa, divisão). Permitir também **ligar a um diagrama que já existe**: quando o nome veio escrito errado da base
   (ex.: "Botanic" × "Botanique" — mesmo diagrama), escolher o certo numa lista (busca pelos nomes cadastrados,
   sugerindo os parecidos) e guardar como apelido (nome errado → nome certo), igual aos apelidos da importação de
   pontuais (cadastro.aliasPontuais). A nota passa a achar o diagrama pelo apelido (indiceDiagramas/acharDiagrama).

## ANOTADO PARA FAZER DE UMA VEZ (Felipe pediu para não fazer agora) — FEITO na Rodada 32
1. Colocar a notificação "Fora do rateio: N lançamentos · R$ X em classes que não entram na nota — Ver o que é ›"
   (hoje só na Visão do mês, telaVisao + abrirForaRateio) também na **Operação** (Nota de débito), abrindo o mesmo pop-up.
2. **Análise de resquícios: reconhecer nota de resquícios já feita.** Hoje, olhando um mês passado (ex.: julho), todos
   os centros aparecem "Conferir" (saldo jan–jun 243.917,71), mas esse saldo já foi zerado pela nota de resquícios de
   **setembro** (banco: notas\2026-09.json, arquivo "…Setembro - Felipe - Resquicios.xlsx"; é a única de resquícios
   guardada; também contar notas\aaaa-mm-resiquios.json). A ND de resquícios cai no período do mês em que foi feita.
   Regra: no mês k, se existe nota de resquícios num mês m ≥ k−1 (cobre os períodos < m, que incluem os < k), os
   resquícios estão **tratados**: etiqueta "Tratado na nota de resquícios de <m> (R$ X)" no lugar de "Conferir",
   cartões do topo dizendo isso, e o resquício "de verdade" só aparece no mês corrente (depois da última nota).
3. **Não deixar montar nota de resquícios já feita.** Botão "Montar nota de resquícios" (Análise) e a tela
   Operação → Nota de resquícios: se o mês já tem nota de resquícios (no banco) ou já foi coberto por uma posterior,
   mostrar "Já feita em <mês> · R$ X · data" e não deixar exportar de novo (para refazer: "Apagar do banco (era teste)").
   **Confirmado pelo Felipe (30/10):** a ÚNICA nota de resquícios do ano foi a de **setembro**, feita para corrigir
   todo o resto do ano (jan–ago). Então: meses jan–set = "tratado na nota de resquícios de setembro"; outubro é o
   primeiro mês com resquício novo (o que entrou depois do fechamento de setembro, ~R$ 16 mil).
4. **Mapa de resquícios por centro × mês** (o que o Felipe fazia na tabela dinâmica: Soma de Valor, linhas = centro,
   colunas = período 1..8, Total Geral; em set o total era R$ 111.214,80 = o que a nota de resquícios de set zerou).
   Não pode ser tabelão nem visual complexo: simples e dinâmico. Proposta:
   - Grade compacta tipo "mapa de calor": uma linha por centro, uma bolinha/célula por mês com o saldo do mês
     (custo − notas) em formato curto (2,3 mil); cor: verde ≈ zero, laranja = sobrou custo, azul = saiu a mais.
   - Coluna final "Saldo" do centro em destaque; linha final com o total de cada mês.
   - Chaves: "Só centros com saldo" · "Antes da nota de resquícios de set / Hoje" (mostra o que a nota zerou e o que
     sobrou depois). Clique na célula → linhas do SAP daquele centro/mês (custo × nota lado a lado, já existe:
     linhasDoMesCentro). Exportar + ✉ E-mail (mesma grade, com tabela dinâmica).
   - Lugar: Análise de resquícios, como 3ª visão da chave (Por centro | Por mês | **Mapa**), ou substituindo "Por mês".

## Próximos passos (ordem combinada)
1. Conferir o teste acima (exportar Excel) e o da rodada nova (cartões, Diagramas, item pontual, Análise) e corrigir o que der.
2. ~~Página própria com dois cartões~~ — feita em 29/10 (falta teste).
3. Calculadora: Extração (começa por ela) · Visão do mês · Operacional (editável) · Projetos (O/L dentro) · AT · SSMA ·
   Pontuais · Análise. Out–Dez vêm com a projeção da Calculadora de setembro. Projetos/AT/SSMA já vêm com as obras do
   Operacional e cada time ajusta. Botão **fechar o mês** (grava, não muda mais).
4. Regras por classificação editáveis (QAT, Projetos, Operacional, SSMA) + **incluir centro** (lista do SAP, ele classifica)
   + limite de imobilizados editável (hoje fixo 110 mil, `LIMITE_IMOBILIZADOS` em rateio.js).
5. Pontuais editáveis com **etiquetas** (Equipamento → centros 3037 BH/CP/RP; AT → centros de QAT; Salário → CP3467),
   divisão de item permitida, transbordo com ordem editável, incluir item novo. "Sem destino" impede fechar.
6. Análise de resíquios (na Calculadora): por mês — entrou depois, sobrou, resolvido (em qual nota), pendente; clique até
   as linhas; botão PDF. Nota de resíquios.
7. Visual próprio para diretoria em todas as telas.


---
## 01/12/2026 — Aba "Rateio Produção (Power BI)" + base do Power BI (rodada 40) — EM TESTE, não publicado
**Pedido do Felipe:** (1) responder ao grupo o R$/Unid de outubro; (2) a calculadora antiga gerava a tabela que alimenta a página "Rateio Produção" do Power BI (Painel Gestão de Obras): gerar essa base na versão nova e montar essa página dentro do Rateio com visual Urba.

**Respostas/decisões:**
- Outubro/26 = **R$ 22,84 por unidade** (rateio R$ 213.185,35 ÷ 9.335 unidades; mês fechado em 03/11; sem resquícios, que são nota separada). Setembro = R$ 19,99. Existe um rascunho antigo de outubro na pasta Portfólio (25/11) com R$ 27,86, inconsistente (data de setembro, projetos e concluídas de setembro): não usado.
- Setembro aparece com R$ 39,99 / 18.670 unidades no Power BI porque a pasta Pública tem 2 arquivos de setembro (o normal e o "- Resquicios") e o Power BI soma os dois. **Decisão do Felipe: somar os dois está certo.** A ferramenta não alerta nem bloqueia por isso (a tela "Conferir pasta do Power BI" só mostra quantos arquivos cada mês tem). Obs. registrada ao Felipe: na Pública os dois arquivos têm números idênticos.
- Decisão do Felipe: **ao exportar a nota de débito, a base do mês já vai para a pasta** (feito em `exportar.js`: 1 linha após `guardarNotaExportada`, só para a nota normal, não para a de resquícios).

**O que o Power BI lê (conferido na página do Power BI e nas calculadoras de 2026):** 3 abas de cada arquivo da pasta `OneDrive - MRV\Pública\Planejamento e Controle\Calculadora Backoffice`:
- `dDadosBI` (sem cabeçalho: data | rótulo | valor; 7 linhas por mês) → blocos Resumo e Custo Rateado.
- `BaseCentros` (24 centros; só as linhas com FiltroBI = mês do arquivo contam) → bloco "Custo Incorrido nos Centros".
- `dResumoPorcentagens` (% por obra × centro) → não aparece na página Rateio Produção; precisa existir no arquivo.
- `fDadosResumo` é oculta com #REF!: não gerada.
- O modelo semântico é da equipe D&A (PBI.EquipeCCBI); o Felipe só vê o relatório. **Pendente:** perguntar à D&A se a `dResumoPorcentagens` é usada em algum lugar e se o refresh de outubro entra sem erro.

**Arquivos criados/alterados** (todos em `Planejamento e Controle\modulos\rateio\`):
- `js\painel-bi.js` (NOVO): aba, gráficos SVG, `rpValores`, `rpAbas`, `rpXlsxBI` (3 abas), `rpGerarBase(k, auto)`, `rpConferirPasta`, `rpBaixarAno`. Constante `RP_CENTROS_FORA_DA_BASE` (URBABH3089, URBABA3091, URBABH3153, URBARP3153: só entram se tiverem custo; o Felipe deve confirmar essa lista).
- `js\rateio.js` (aba "producao" na lista ABAS.calc + 3 linhas), `js\exportar.js` (1 linha, SEM backup do original), `css\rateio.css` (estilos `.rp-*` no fim), `index.html` (script painel-bi.js).
- Quadro de entregas: E158 em `Banco de dados\Prédio das conversas\predio_entrega.json`; Gestão do Projeto: doc `eE158` (status Em teste). AVISOS atualizado (01/12).
- **Outubro gerado** (3 abas, aberto no Excel sem erro): `Pública\Planejamento e Controle\Calculadora Backoffice\10.Calculadora de rateio backoffice 2026 - Rev0 - Out - 2026.xlsx` (R$ 22,84; 9.335). Grava na pasta só arquivos pequenos nossos; nunca troca a Calculadora antiga completa.
- Backups: `_backup\20261201_antes_rateio_producao_bi\` (index.html, rateio.js, rateio.css, painel-bi_v1.js, predio_entrega.json, AVISOS, este CONTINUAR).

**Conferido:** contra Set/26 original, dDadosBI idêntico; BaseCentros idêntico nos 24 centros; dResumoPorcentagens com a mesma soma de % por centro (o original também tem linhas com 0%, não geradas). Página testada no navegador do app com os dados reais e pasta simulada.

**Não testado / pendente:**
- Gravação real na Pública pelo Edge (Pasta Pública precisa estar liberada em tela inicial › Pastas) e o envio automático ao exportar a nota (só testado com pasta simulada).
- Atualização do Power BI com o arquivo de outubro; confirmação com a D&A sobre a `dResumoPorcentagens`.
- Aba ainda não passou pela conversa "Publicações" (mas já aparece no Rateio, que está com etiqueta EM TESTE).
- Decidir se a nota de resquícios deve gerar arquivo "- Resquicios" (como setembro) e com quais valores.

## Rodada de 02/12/2026 — Análise de resquícios: mensagens simples e origem das linhas (EM TESTE, não publicado)
**Feito (registros E164 e E165, backlog `eE164`, `eE165`, `t20261202_*`; AVISOS atualizado; backup em `_backup\20261202_antes_rateio_mensagens_conferir\`):**
- `js\sap.js` (função `blocoResqCentro`) e `css\rateio.css`: etiquetas **"Vai na próxima nota"** (sua nota está certa; custo entrou depois da extração) e **"Linha de fora da nota"** (o SAP recebeu uma linha que não saiu da nota gerada pela ferramenta). O cartão diz a classe, o valor, e que o saldo inteiro vai na nota de resquícios do mês. A ferramenta compara o que ela gerou (nota do mês + nota de resquícios, gravadas em `notas\`) com o que o SAP recebeu no mês fechado (`causaFrase`, `plan`/`CL` dentro da função).
- **Achado de outubro (resquício total R$ 37.907,52):**
  - R$ 15.238,31 "fora da nota" = 100% da Nota de Débito do **Willian 7320939** (aba Planilha ND, linhas 5 e 8): viagens reclassificadas da **obra E637 (Smart Urba Eldorado) para os centros** — URBACP3091 R$ 12.329,56 ("viagens treinamento tec. seg. a Campinas") e URBACP3467 R$ 2.908,75 ("viagens Tales a Uberaba"). O custo está no centro; na nota de resquícios será dividido pelos % do mês.
  - R$ 22.669,31 "entrou depois" da extração (76 linhas): ADM->…->0001 (texto de rateio da corporação) R$ 17.293,01; Provisão Unimed R$ 3.452,48; seguro de equipamentos R$ 1.690,08; reembolso R$ 233,74. **Nenhuma está em nota de analista** (3 coincidências de valor eram de outro centro/mês).
- Conferência feita lendo as planilhas `.xlsx` por PowerShell só para consulta (roteiros na pasta temporária da conversa; não ficaram na ferramenta).

**Regras do Felipe (valem daqui para frente):**
- Ele **não é responsável por notas lançadas por outros** e não confere com quem lança. Nunca escrever "confirmar com quem lançou". Telas e respostas só com alertas **da operação dele** (o que é, quanto, o que muda na nota de resquícios).
- O **usuário do SAP não é o analista**: o analista abre chamado, a controladoria lança. Para achar o analista de origem: ligar a linha do SAP às planilhas da pasta `OneDrive - MRV\Planejamento e controle - Planejamento e Controle - Urba\Reclassificações e NDs\2026\<aaaamm>\` por **valor + centro + classe** e ler o nome do analista **no nome do arquivo**. Ignorar as duas notas dele (`Planilha ND - Rateio backoffice…` e `Planilha ND - Resquícios…`). Cuidado: valor + classe iguais em outro centro é coincidência (ex.: Unimed do centro E636CB3080).

**Sobre a pasta `Reclassificações e NDs\2026\202610`:** tem Anexo_B (reclassificações, ex.: `Anexo_B - Reclassificações - Willian - 2000833292.xlsx`) e Anexo_D (notas de débito de Bruna, Laura, Thais, Willian), mais um `RITM…xlsx` (chamado). Layout da aba **Planilha ND**: valor na coluna 2; classe col. 7; empresa/divisão DE col. 8–9; centro DE (CC1) col. 10; diagrama/OP DE col. 12–13; empresa/divisão PARA col. 14–15; centro PARA (CC2) col. 16; texto col. 20. Ignorar as abas `Check Coletores` (~9.780 linhas), `POP Instruções` e `APORTE-…`.

**Limites que a nova conversa precisa saber:** a extração do fechamento (`sap\aaaa-mm.json`) só guarda o período do mês; a extração atual (`sap\atual.json`) só tem centros de backoffice (o lado da obra E637 não existe nela); `sap\2026-10.json` foi a base da nota de outubro. Teste no navegador do app: servidor `abrir-na-hora` (porta 8785, em `.claude\launch.json`) e injetar `S.meses`, `S.cadastro` e funções de leitura com dados reais (a pasta de verdade só abre no Edge, conectada).

### PRÓXIMA TAREFA (autorizada pelo Felipe em 02/12/2026): só a PRÉVIA e o desenho da conexão
1. **Prévia da mensagem** do cartão de resquício trazendo a **origem** de cada linha: número da nota, analista (pelo nome do arquivo), texto da linha, obra de origem → centro, valor. Mostrar para 3 casos: URBACP3091 (Willian, R$ 12.329,56), URBACP3467 (Willian, R$ 2.908,75) e uma "sobra normal" sem nota de analista (ex.: URBACP3089, R$ 11.645,90 de rateio da corporação). Texto simples, só o que muda na operação dele. Pode ser em widget no chat ou HTML temporário na pasta temporária; **não alterar a ferramenta**.
2. **Desenho da conexão de leitura** com a pasta `Reclassificações e NDs`: como a ferramenta leria os `.xlsx` (ver como o projeto já lê xlsx em `modulos\rateio\js\leitura.js` e como as pastas são conectadas uma vez na tela inicial › Pastas, `acesso-pastas.js`), sem .bat/.ps1/Python dentro da ferramenta, só leitura, e o que aparece quando a pasta do mês não está conectada.
**NÃO autorizado:** mexer em `sap.js`/`index.html`/cadastro, conectar pasta de verdade, publicar. Depois da prévia e do desenho, esperar o OK do Felipe. Registrar tudo no backlog (módulo `rateio`, tarefa `t20261202_rateio_previa_origem`).

## Rodada de 02/12/2026 (parte 2) — Origem das linhas CONSTRUÍDA (EM TESTE, não publicado)
- Felipe aprovou a prévia ("pode construir") e pediu também o ponto dos R$ 62,68. Feito: `modulos\rateio\js\origem-nd.js` (novo, lê as Notas de Débito da pasta `Reclassificações e NDs\<ano>\<aaaamm>` pela pasta da equipe já conectada, sem mexer no `acesso-pastas.js`), `sap.js` (`blocoResqCentro`), `rateio.css`, `index.html`. Detalhes e limites no AVISOS de 02/12 e no documento `Rateio - Prévia da origem das linhas e conexão com Reclassificações e NDs.md`. Registros E167/E168; tarefa `t20261202_rateio_previa_origem` = Em teste.
- Os R$ 62,68: não é erro. SAP soma +2.908,75 (nota do Willian) − 62,68 (linhas pequenas da nota da ferramenta) = +2.846,07; o cartão agora escreve a conta.
- **Falta:** testar no Edge com a pasta da equipe de verdade (outubro); ver se o Felipe quer ler também meses anteriores e o Anexo_B; depois pedir à conversa "Publicações".

## Rodada de 02/12/2026 (parte 3) — Textos "Planejamento e Controle" e cartão mais simples (EM TESTE, não publicado) — E170 / R09
- **Pedido do Felipe:** (1) nunca escrever "você/sua nota" para ele: usar **Planejamento e Controle**; (2) os cartões "Linha de fora da nota" davam a entender que ele não fez a nota certa — não é isso; (3) aprovou a mudança de mostrar o resumo e esconder o mês a mês do ano.
- **Feito em `js\sap.js` (`blocoResqCentro`) e `js\rateio.js`:** todos os "sua nota / você / sua extração" da Análise de resquícios viraram "a nota do Planejamento e Controle". Quando a linha veio de nota de outro analista (achada na pasta Reclassificações e NDs e soma = valor de "fora da nota", diferença < R$ 1) o cartão diz **"A nota do Planejamento e Controle está certa. R$ X vieram da nota 7320939 (Willian)"**, mais "R$ Y entraram no SAP depois da extração de outubro" e quanto vai na nota de resquícios. Sem nota achada: "R$ X deste saldo não saíram da nota do Planejamento e Controle" (sem dizer que está certa). Painel do centro abre com resumo (Saldo / Entrou depois / De outra nota) e o **mês a mês fica atrás do botão "Ver o mês a mês"** (`S.resMeses`; abre direto quando não há extração do fechamento).
- **Não mexido:** "você/sua" de outras telas do Rateio (banco.js, cadastro.js, exportar.js, motor.js, nd.js, rateio.js) — só a Análise de resquícios foi ajustada.
- **Testado** no navegador do app com os dados reais (sap/atual.json, sap/2026-01…10, notas) e a nota do Willian injetada: URBACP3091 e URBACP3467 mostram o cartão novo; URBACP3089 "Vai na próxima nota"; botão abre/fecha o mês a mês; caso "nota não achada" cai no texto neutro. No teste os centavos ficaram 2 centavos diferentes do que o Felipe viu no Edge (ex.: 14.361,87 × 14.361,85) — conferir no Edge. **Não testado no Edge** com a pasta da equipe.
- Backup: `_backup\20261202_antes_rateio_texto_planejamento_e_controle\` (sap.js, rateio.js, rateio.css).

## Rodada de 02/12/2026 (parte 4) — Etiqueta única, janela no clique e nota de resquícios sem depreciação (EM TESTE) — E171 / E172
- **Análise de resquícios (E171):** todos os centros com saldo = etiqueta **Resquício** (Zerado/Tratado ficam). Clicar no cartão abre a janela do ⓘ (painel que expandia embaixo e o mês a mês saíram da tela). Cartão sem apontar culpa: "Os R$ X vão na nota de resquícios… R$ Y de reclassificação (nota N) · R$ Z entraram depois da extração". Os analistas das notas de reclassificação também são do Planejamento e Controle.
- **"você/sua" trocado** em todas as telas do Rateio (cadastro, exportar, rateio, nd, index).
- **Nota de resquícios sem depreciação (E172):** detalhes no AVISOS de 02/12. Regra do Felipe: SAP zerado por centro **e por classe**; formato da Planilha ND não muda. Novembro: R$ 2,64 mi → R$ 37.982,85 (364 linhas).
- **Falta:** Felipe testar no Edge (Ctrl+F5) a Análise de resquícios e a nota de resquícios de novembro; depois "Publicações".

## 02/12/2026 — Nota de resquícios gera o arquivo do Power BI "- Resquicios" (rodada 41) — EM TESTE
**Pedido do Felipe:** (1) saber se o Power BI usa só as abas dDadosBI, BaseCentros e dResumoPorcentagens ou qualquer aba com coluna Mês preenchida; (2) decisão: a nota de resquícios gera arquivo "- Resquicios" — **sim**.
- **Abas (resposta, conferida em Set/26):** só 3 abas têm coluna de mês preenchida em todas as linhas: dDadosBI (data na coluna A), BaseCentros (MÊS REF; FiltroBI só no mês do arquivo) e dResumoPorcentagens (Mês + Mês Relatório). A fDadosResumo (oculta) tem Mês "Nov" mas é #REF!; a Calculadora Oficial só tem MÊS REF em 1 célula. Como o modelo é da D&A, a regra exata (por nome ou por coluna Mês) continua para eles confirmarem.
- **Feito:** xportar.js (mesma linha da nota de débito, agora também para a nota de resquícios, valor = centroObra(nd).soma) e painel-bi.js (pGerarBase(k, auto, resq), pAbas com esq, tela de conferência reconhece normal + resquícios como certo). Arquivo: …Out - 2026 - Resquicios.xlsx.
- **Valores (CONFIRMADOS pelo Felipe em 02/12/2026):** R$/UNIDADE = resquício ÷ unidades; QUANT. UNIDADE e atributos = 0; RATEIO BACKOFFICE = resquício; BaseCentros e dResumoPorcentagens só cabeçalho. Assim o Power BI soma sem dobrar. Outubro: resquício ≈ R$ 46.932,80 → +R$ 5,03 → R$ 27,87/unid.
- **Testado:** geração do arquivo na tela (3 abas, 7 linhas, sem erro no console). **Não testado:** exportar a nota de resquícios de verdade (grava na Pública), atualizar o Power BI. Backup: _backup\20261202_antes_rateio_resquicios_bi\. Registro E169 / E169 (R08).
