# Rateio Backoffice — Documentação completa

> Módulo da Central **Produção Conectada** (cartão "Rateio Backoffice"). Substitui o caminho em Excel
> **Extração SAP → Calculadora Backoffice → Reclassificação → Planilha ND**.
> Situação em **30/10/2026**: tudo construído; as rodadas 14 a 38 ainda **não foram testadas no Edge**.
> Histórico detalhado, rodada a rodada: `CONTINUAR - Rateio Backoffice.md` (mesma pasta).

---

## 1. Para que serve

Todo mês, o custo dos **centros de custo do backoffice** (analistas, manutenção, SSMA, projetos, controle etc.) precisa
ser repassado para as **obras** por meio de uma **nota de débito (ND)** lançada no SAP. A ferramenta:

1. Lê a extração do SAP (custo de cada centro no mês).
2. Faz o papel da **Calculadora**: define o % de cada obra em cada centro (Operacional por lotes, Projetos, AT, SSMA e
   itens Pontuais de valor fixo).
3. Monta a **nota de débito** já no formato da Planilha ND (modelos 7281441 / 7281445), pronta para a controladoria.
4. Monta a **nota de resquícios** (o que ficou nos centros nos meses anteriores).
5. **Confere no SAP** se a nota caiu certo e **explica** cada saldo que sobrou.
6. Exporta resumos para analistas, Projetos e AT/SSMA.

---

## 2. Onde fica

| O quê | Caminho (dentro de `00 - Projeto Urba Conectada`) |
|---|---|
| Ferramenta (HTML/JS puro) | `Planejamento e Controle\modulos\rateio\` |
| Banco de dados | `Banco de dados\Planejamento e Controle\Rateio Backoffice\` |
| Histórico das rodadas | `CONTINUAR - Rateio Backoffice.md` |
| Este documento | `Rateio Backoffice - Documentação.md` |
| Backups antigos | `Planejamento e Controle\_backup\2026xxxx_rateio_*` |

Arquivos da ferramenta:

| Arquivo | Papel |
|---|---|
| `index.html` | Telas, diálogos (dlgCad, dlgPont), botões do topo (Importar / ⇩ Exportar extração do SAP) |
| `css/rateio.css` | Visual (usa também `../planejamento/css/planejamento.css`) |
| `js/leitura.js` | Lê Calculadora (por rótulos), extração do SAP, Reclassificação (fDadosSAP_GUI + Diagramas0) |
| `js/banco.js` | Leitura e gravação do banco (pasta conectada pelo navegador) |
| `js/motor.js` | Meses em aberto, recálculo, pontuais (herança/destinos), fechar e reabrir o mês |
| `js/rateio.js` | Telas da Calculadora (Visão do ano, Visão do mês, Operacional, Projetos, AT, SSMA), ligações de botões |
| `js/cadastro.js` | Diagramas, itens pontuais (pop-up, importar tabela, dividir valor), apelidos |
| `js/nd.js` | Montagem da nota de débito (`montarNd`), centro ponte, tela da Operação |
| `js/sap.js` | Análise de resquícios, nota de resquícios, Conferência no SAP, Mapa centro × mês |
| `js/exportar.js` | Todos os Excel (ND no modelo, resumos, extração, centros, tabela dinâmica), botão ✉ E-mail |

---

## 3. Ordem do mês (como operar)

1. **Importar a extração do SAP** (botão no topo). Pode importar várias vezes; a mais recente vira `sap\atual.json`.
2. **Calculadora** — conferir e editar o mês em aberto: Visão do mês, Operacional, Projetos, AT, SSMA e Pontuais.
   Não pode ficar pontual "sem destino".
3. **Operação**:
   - Exportar a **Nota de débito** (fica guardada no banco).
   - Exportar a **Nota de resquícios** (fica guardada no banco).
   - Exportar os **resumos** (faixa verde no topo: Analistas, Projetos, AT e SSMA).
4. **Fechar o mês** — o botão aparece **só na Operação**. Exige:
   - Extração do SAP com lançamentos do mês.
   - Nenhum pontual sem destino.
   - Nota de débito já exportada (`notas\aaaa-mm.json` com a nota da ferramenta).
   Ao fechar, a extração do momento vira a **extração do fechamento** (`sap\aaaa-mm.json`).

**Reabrir**: só para meses fechados na ferramenta (jan–set vieram da Calculadora e não reabrem). Pergunta se apaga as
notas exportadas guardadas.

**Quando as notas caem no SAP**: a ND do mês é feita no **1º dia útil do mês seguinte**, mas é lançada no **período do
mês fechado**. A nota de resquícios é feita junto e cai no mesmo período.

---

## 4. Regras de negócio

### 4.1 Classes que entram na nota
- Só entram os grupos marcados em **Operação → Classes que entram na nota** (`cadastro.gruposNd`).
  Padrão: **3102 e 311**. O grupo é calculado pelos **3 primeiros dígitos** da classe (`grupoClasse`).
- **Todo o 3102 vai numa classe só: 3102010022.**
- Classes normalmente fora: 3109 (assessoria), 3121 (trade), 3126 (multas), 3999 (Apropriação / "Fechamento Despesa").
- Marcar ou desmarcar classe **recalcula os meses em aberto** (a Calculadora acompanha). Meses fechados não mudam.
- ⚠ Em 30/10 estavam marcados **310 e 312** além de 311 (decisão em aberto do Felipe — ver item 10).
- O que fica fora aparece na faixa **"Fora do rateio: N lançamentos · R$ X — Ver o que é ›"** (Visão do mês e Operação),
  com pop-up por classe e o texto do SAP traduzido.

### 4.2 Como a nota é montada (`montarNd`)
- Para cada centro, cada classe × **% de cada obra** do mês.
- Centro sem % próprio usa o % da **regra da sua classificação** (QAT, SSMA, PROJETOS CPL, OPERACIONAL).
- DE = centro (empresa/divisão do centro); PARA = diagrama + operação da obra (ou a **ordem**, quando é obra de AT).
- **Nunca valor negativo**: quando dá negativo, DE e PARA trocam de lado e o valor vai positivo ("Estorno rateio …").
- Texto da linha: `Rateio out/26 CENTRO p/ OBRA (x,xx%)`.
- Opção **"Excluir linhas abaixo de R$ 10"**: linhas pequenas saem da nota (decisão: **não redistribuir**).

### 4.3 Centro ponte (substitui a nota de reclassificação)
- Linha com a **mesma divisão no DE e no PARA** (coluna W = VERDADEIRO na Planilha ND) não pode ir em nota de débito.
- Solução: essas linhas passam a sair de um **centro ponte** (URBARP3467 ou URBACP3467 — lista editável; usa o 1º com
  divisão diferente) e entra uma linha por classe **centro original → ponte** com a soma.
- Resultado: **uma nota só**, sem linha VERDADEIRO. O bloco "Centro ponte" mostra o que foi desviado e o que ficou gravado.

### 4.4 Diagramas
- Fonte: aba **Diagramas0** da Reclassificação (lida pelo cabeçalho). Editável na ferramenta.
- **Não pode haver nome repetido** na base; se houver, vale a 1ª linha (como o PROCX) e a editada na ferramenta vale sobre ela.
- Aviso de mesmo diagrama/ordem com empresa/divisão diferentes.
- **Apelidos** (`cadastro.aliasDiagramas`): nome escrito errado na base → diagrama certo (ex.: "Botanic" → "Botanique").
  Em "Sem diagrama cadastrado", o chip "+ Nome" permite **Ligar** a um diagrama existente (lista dos mais parecidos)
  ou **Cadastrar novo**.

### 4.5 Itens pontuais
- **Valor fixo** no mês; o resto do centro segue a regra.
- Etiquetas: **Salário**, **Máquina**, **AT**.
- Destinos (de onde sai o valor): centros **fixos** da etiqueta + **transbordo** editável:
  - Máquina: URBABH3037 / URBARP3037 / URBACP3037
  - Salário: URBACP3467
  - AT: centros de QAT, do maior custo para o menor
  - O item vai ao 1º destino com saldo e transborda; o que sobra fica "sem destino" e **bloqueia o fechamento**.
- **Herança entre meses**: mês em aberto sem pontuais próprios copia o mês anterior (out → nov → dez). Salvar marca o mês
  como "próprio". Botão "Copiar pontuais de <mês anterior>".
- Pop-up de pontuais: filtros por etiqueta, edição no cartão (rascunho até **Salvar**), **÷ Dividir um valor**
  (ex.: 15 mil de um analista entre diagramas), **⇪ Importar tabela** (colar do Excel ou .xlsx; colunas Descrição/Valor
  e opcionais Diagrama, Operação, Empresa, Divisão, Etiqueta, Classe; apelidos em `cadastro.aliasPontuais`).
- Na **nota de resquícios os pontuais não recebem**: a parte deles volta, na mesma proporção, para as obras da regra.

### 4.6 Como a ferramenta reconhece as linhas da ND no SAP
```js
const ehLinhaDaNota = l => /RECLASSIFICA|^(ESTORNO )?(RATEIO|RESIQUIO|RESQUICIO) |^[A-Z]{2,6} ?-> ?[A-Z0-9]{3,5} ?-> ?[A-Z]{1,2}\d/.test(normalizar(l.texto));
const ehDaNota = l => ehLinhaDaNota(l) || l.usuario === USUARIO_ND; // MS0069749
```
- Texto da controladoria: `ADM->EMPDE->EMPPARA->CLASSE->CENTRO`, com contrapartida de **obra** (E685, AG66, Z016…).
- `ADM->UB08->0001->…` (empresa **0001**, positivo) = **rateio da corporação** entrando no centro → é **CUSTO**, não nota.
- Usuários: ND lançada por MS0069749 (e MS0002753, MS0079889…); login do Felipe = MS0067130.

### 4.7 Resquícios
- **Resquício** = saldo que ficou nos centros nos meses anteriores ao mês em construção (custo − notas), olhando a extração
  mais recente. Normalmente é o que entrou no SAP **depois** da extração usada no fechamento.
- A **única nota de resquícios de 2026 foi a de setembro** (`notas\2026-09.json`, "Planilha ND - 7281445 - Setembro -
  Felipe - Resquicios.xlsx"), que corrigiu janeiro a agosto. **Outubro é o primeiro mês com resquício novo.**
- Nota de resquícios já feita (no mês ou depois) **não deixa montar outra** para aqueles meses.
- Usa o % do mês aberto, mesmas regras (3102, ponte, sem negativo), sem pontuais.

---

## 5. Telas

### Calculadora backoffice
| Aba | O que mostra / faz |
|---|---|
| **Visão do ano** | Cartões do ano + 5º cartão do mês da barra; barra empilhada por mês (analistas, imobilizados, projetos, obras concluídas, rateio); rateio × meta; mês sem extração = "—"; Exportar o ano |
| **Visão do mês** | Quadro do mês, meta e limite de imobilizados (editável, inclusive em meses fechados para simulação), centros do mês (mudar classificação, incluir centro), faixa "Fora do rateio", Exportar |
| **Operacional** | Obras por lotes em cartões/barras; obras fora recolhidas; Planejamento do ano (bolinhas obra × mês, lotes, R$ por lote; "Ler os X de uma Calculadora") |
| **Projetos / AT / SSMA** | Centros da classificação e % por obra, agrupados pela etiqueta do diagrama; Planejamento do ano com pesos |
| **Pontuais** | Cartões por centro; botão "Editar pontuais" (pop-up descrito em 4.5); destinos e transbordo |
| **Diagramas** | Lista com busca e etiquetas; editar, incluir, excluir; avisos de repetidos; Atualizar pela Reclassificação |
| **Análise de resquícios** | Chave **Por centro de custo / Mapa centro × mês** (detalhe no item 6) |

### Operação
| Aba | O que mostra / faz |
|---|---|
| **Nota de débito** | 4 cartões (linhas, custo no SAP, transferido, conferência por centro) → **faixa verde "Exportar resumos"** → alerta "Sem diagrama" (Ligar/Cadastrar) → Centro ponte → Classes que entram na nota → centros em cartões (Confere / Diferença / Sem %) → "Obras que mais recebem" → Exportar Excel da nota |
| **Nota de resquícios** | Mesma estrutura; bloqueada se já feita; chip "Apagar do banco (era teste)" |
| **Conferência no SAP** | Por centro: o que a nota tira × o que entrou no SAP depois do fechamento; 3º cartão "Ficou de resquício em <mês>" |
| Barra do mês | **Fechar o mês / Reabrir** |

---

## 6. Análise de resquícios — como ler

**Por centro de custo** — 4 cartões no topo:
1. **Resquício hoje** — soma dos saldos.
2. **Entrou no SAP depois do fechamento de <mês>** — linhas novas em relação à extração do fechamento (rateio da
   corporação, seguros, Caixa Vida, estornos…).
3. **Classe que nunca entrou na nota** — custo em classes (4 primeiros dígitos) que nenhuma nota do ano tinha
   (ex.: 3109, 3121, 3126 depois de marcar 310/312).
4. **Diferença na nota** — custo que a nota de débito não zerou.

Etiquetas dos centros (**clicáveis, com ⓘ**, abrem a explicação e a composição do saldo):
| Etiqueta | Cor | Significado |
|---|---|---|
| **Resquício** | amarelo | Saldo com motivo conhecido (entrou depois / classe nova / linha abaixo de R$ 10). Vai na próxima nota de resquícios. Não é erro. |
| **Conferir** | vermelho | Sobrou ≥ R$ 10 que a nota não zerou — aí sim olhar o mês a mês |
| **Zerado** | verde | Custo e notas se anulam |
| **Tratado** | verde | Já zerado pela nota de resquícios |

Regra do Felipe: **nada na ferramenta pode aparecer como "sem explicação"** — cada valor mostra o que é.

Clique no centro → linhas que entraram depois, linhas da classe nova e conta mês a mês (custo · nota · sobrou);
clique no mês → custo e nota lado a lado.

**Mapa centro × mês** — células com o saldo de cada centro em cada período (laranja / azul / verde), mês da nota de
resquícios marcado ▼, clique na célula → linhas; Exportar + ✉ E-mail.

---

## 7. Exportações (todas com "✉ E-mail" ao lado)

| Onde | Arquivo | Conteúdo |
|---|---|---|
| Topo · ⇩ Exportar extração do SAP (escolhe o mês) | `Extração SAP - <mês>.xlsx` | Extração como veio (todas as classes) + coluna "Entra no rateio" + Tabela dinâmica |
| Visão do mês · Centros do mês | `Centros de custo - <mês>.xlsx` | Centros como na tela + Tabela dinâmica + Lançamentos do rateio + Fora do rateio ("O que é") |
| Visão do ano | `Centros de custo - ano 2026.xlsx` | Centros × meses + resumo mês a mês |
| Diagramas | `Diagramas - Rateio backoffice.xlsx` | Base de diagramas |
| Operação · Nota de débito | Planilha ND no **modelo** | Linhas da nota na aba Planilha ND (fórmulas U–Z da linha-modelo), **Check Coletores corrigido** (D/E/F de todas as linhas dos códigos usados + novos), POP intacto. Grava a nota no banco |
| Operação · Nota de resquícios | Planilha ND no modelo | Idem, grava `notas\aaaa-mm-resiquios.json` |
| Operação · **Exportar resumos** (Analistas / Projetos / AT e SSMA) | `Resumo do rateio - <mês>.xlsx`, `Resumo Projetos - …`, `Resumo AT e SSMA - …` | Abas abaixo |
| Análise de resquícios · Mapa | Mapa centro x mês | Mapa + Lançamentos |

**Abas dos resumos** (mesmos valores da nota da tela; centro ponte fora, porque é só passagem):
1. **Centros** — custo no centro, foi para as obras, ficou no centro, obras que receberam.
2. **Obras** — diagrama/ordem, operação, empresa, divisão, uma coluna por grupo (Operacional, Projetos, AT, SSMA, Pontuais), total.
3. **Centro x obra** — % do centro e valor.
4. **Tabela dinâmica** — soma por obra.
5. **Por empresa e divisão** — para conferir com a contabilidade.
6. **Acumulado do ano** — obra × mês. ⚠ Meses anteriores **recalculados** com cadastro/%/classes de hoje
   (as notas antigas só guardam o total por centro).
7. **Comparação <mês anterior> x <mês>** — diferença, %, subiu/desceu/entrou/saiu.
8. **Pontuais** — item, tipo, valor fixo, centro, diagrama, valor recebido.
9. **Resquícios** — o que cada obra recebe na nota de resquícios do mês (ou aviso de que já foi feita).

Observações:
- O Excel baixado abre em **Modo de Exibição Protegido** (o Windows marca arquivo vindo do navegador). Clicar em
  **Habilitar edição** para as fórmulas calcularem. A ferramenta não consegue evitar.
- O Excel é montado editando o XML (sem biblioteca externa). A tabela dinâmica é real
  (`pivotCacheDefinition saveData="0" refreshOnLoad="1"` + `pivotTable`).

---

## 8. Banco de dados (`Banco de dados\Planejamento e Controle\Rateio Backoffice\`)

| Arquivo | Conteúdo |
|---|---|
| `meses\aaaa-mm.json` | Mês: centros, classificação, percentuais, pontuais (itens, blocos, `propria`), resumo, meta, situação aberto/fechado |
| `sap\aaaa-mm.json` | Extração do **fechamento** do mês (foto) |
| `sap\atual.json` | Extração mais recente importada (inclui `outrosCentros`) |
| `notas\aaaa-mm.json` | `{ mes, notas: { arquivo: { porCentro, linhas, tipo, valores?, pontes?, em } } }` — notas reais carregadas (jan–set) e a "Exportada pela ferramenta" |
| `notas\aaaa-mm-resiquios.json` | Nota de resquícios exportada pela ferramenta |
| `cadastro.json` | diagramas, centros (descrição/empresa/divisão), pontuais, transbordo, aliasPontuais, aliasDiagramas, gruposNd, pontes |
| `plano-2026.json` | Planejamento do ano (obras × meses, lotes, pesos) |
| `modelo-nd.xlsx` | Modelo da Planilha ND escolhido pelo Felipe |

Só a pasta **Banco de dados** fica conectada no dia a dia (permissão do navegador).

---

## 9. Análises feitas com os dados reais (conclusões)

- **URBACP3089 (set)**: ND previa −40.224,79 (mês −835,91 + resquícios −39.388,88) e o SAP bate. Sobra R$ 9.010,28 =
  rateio da corporação de setembro (ADM->UB08->0001) com entrada em 01/10, depois da extração do fechamento.
- **Resquício para outubro = R$ 16.167,26**: rateio da corporação 14.315,96 (3089: 9.010,28 · 3153: 4.106,64 ·
  3098: 1.786,04 · 3091: 1.719,83 · RP3467: 258,92 · BH3091: 211 · 3080: 93,65 · CP3467: −2.870,40 estorno de
  gratificação) + Caixa Vida ~150 + seguro de equipamentos URBABH3037 1.690,08. Sobram R$ 11.
  **Conclusão: a ND e a nota de resquícios de setembro bateram — não houve erro do Felipe nem do SAP.**
- **Extração de setembro** soma 537.209,20 × tela 524.706,53: diferença 12.502,67 = 3 linhas fora do rateio
  (3091 assessoria 11.250,00 · 3091 multas 172,17 · 3153 trade 1.080,50).
- **URBABH3153 R$ 6,97**: linha da Floratta Green (2,74% × 253,96 = 6,96) ficou abaixo de R$ 10 e saiu da nota de
  junho; a contabilidade lançou −6,97 na 3999. Felipe decidiu **não** redistribuir linhas pequenas.
- **Projetos p/ lançamento** no Excel = 50% do custo PROJETOS CPL (ex.: 111.920,18 → 55.960,09); a ferramenta usa o
  fator do mês-base.
- **Solar das Acácias** (100000700553): o certo é **AG66 / GN65** (op 0100 = Rateio 3080, op 0110 = Salários indiretos).
  O modelo-nd.xlsx tinha uma linha errada no Check Coletores (E683/AG66/E683) — agora corrigida a cada exportação.
- **Vila América** (ordem 7002129): o certo é **E619 / E619**.

---

## 10. Decisões do Felipe

- Uma nota só (centro ponte), sem nota de reclassificação.
- Linhas abaixo de R$ 10 **não** são redistribuídas.
- Pontuais não recebem na nota de resquícios.
- Fechar o mês só na Operação, depois da nota exportada.
- Notas de teste podem ser apagadas do banco ("Apagar do banco (era teste)").
- Nada "sem explicação" na tela; "Conferir" só para erro de fato; etiquetas clicáveis.
- Resumos à vista no topo da Operação.
- **Em aberto**: manter ou não os grupos **310 e 312** marcados. Se ficarem, a nota de resquícios de outubro vai
  reclassificar jan–set de assessoria, trade e multas.

---

## 11. Histórico resumido das rodadas (29–30/10/2026)

| Rodada | Entrega |
|---|---|
| 1–2 | Estrutura: leitura da Calculadora/SAP/Reclassificação, banco, carga inicial jan–set, nota no modelo |
| 3–6 | Diagramas, Projetos/AT/SSMA, Conferência no SAP, visual sem tabelão, pop-up de pontuais |
| 7–8 | Diagramas pelo cabeçalho, ✉ E-mail em todo exportar, Visão do ano, nota guardada ao exportar |
| 9 | Centro ponte, meses em aberto, edição, meta/limite, fechar mês, nota de resquícios, PDF |
| 10–13 | Planejamento do ano (bolinhas), correções de diagramas, coluna X do Excel |
| 14 | Pontuais: filtros, edição no cartão, dividir valor, herança entre meses |
| 15–20 | "Resquício" (nome certo), reconhecimento da ND da controladoria, análise por centro, rateio da corporação |
| 21–22 | Importar tabela de pontuais; destinos fixos + transbordo |
| 23–25 | Rodapé dos pontuais, Visão do ano com mês da barra, apagar nota de teste |
| 26–31 | Ordem do mês, exportações (centros, ano, extração, tabela dinâmica), Fora do rateio, classes recalculam |
| 32 | Nota de resquícios já feita, Mapa centro × mês |
| 33 | Abaixo do mínimo (R$ 10) |
| 34 | Check Coletores corrigido, apelido de diagrama, modo protegido explicado |
| 35 | Etiquetas Resquício/Conferir clicáveis, "Classe que nunca entrou na nota" |
| 36–38 | Exportar resumos (Analistas, Projetos, AT e SSMA) com 9 abas, faixa no topo da Operação |
| 39 (03/11) | Pop-up Fora do rateio: visão "Como na extração do SAP" + Exportar/✉ E-mail (linhas + tabela dinâmica por classe) |
| 40 (03/11) | AT e SSMA seguem as obras do Operacional (% pelos lotes); Projetos = parte do Operacional pelos lotes + obras de projeto com peso; pontuais aparecem nas abas Projetos/AT/SSMA e o valor das obras é depois deles |
| 41 (03/11) | Nota de resquícios: centros PONTUAL sem % passam a usar a regra da classificação real (Operacional); regra vem de centro sem pontual |
| 42 (03/11) | Conferência no SAP: cartão "Resquício de jan a <mês>" acumulado (antes só o mês, negativo em setembro) + explicação da nota de resquícios |

---

## 12. Pendências

- **Testar no Edge (Ctrl+F5)** tudo das rodadas 14 a 38.
- Abrir os Excel com **tabela dinâmica** e ver se o Excel pede reparo.
- Comparar a ferramenta com o **Excel de outubro** quando refeito (pista: projetos p/ lançamento = 50% PROJETOS CPL).
- Decidir os grupos 310/312.
- Corrigir também na Diagramas0 da planilha o que foi corrigido na ferramenta (senão volta ao atualizar).
- Revisão geral do visual para diretoria.

---

## 13. Regras de trabalho do projeto

- Sempre em português do Brasil, simples; Sim/Não primeiro; dizer o que foi feito e o que não foi, testado e não testado.
- **Nada que dispare alerta da TI**: sem .bat/.cmd, sem PowerShell/Python rodados pela ferramenta, sem processo oculto,
  sem tarefa agendada. Análises só pelo navegador.
- Sem arquivos `_v2`: substituir o mesmo arquivo.
- Editar só na pasta da rede (`00 - Projeto Urba Conectada`).
- "Sem cara de Excel": compacto, bonito e funcional.
- Todo botão Exportar tem **✉ E-mail** ao lado.
- Registrar cada rodada no `CONTINUAR - Rateio Backoffice.md`.
- **Tudo parece instantâneo** (regra de todas as páginas, ver topo do `AVISOS - Mudanças em andamento.md`): a página inclui `js\pre-carregar.js`; o banco abre lendo os meses em paralelo e já adiantando as extrações do SAP (`lerSap` evita ler o mesmo arquivo duas vezes); a pasta achada fica guardada (`dirBanco`/`subdir`); com a tela pronta, as extrações dos outros meses são pré-carregadas.
