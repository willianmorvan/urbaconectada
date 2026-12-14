# ESCOPO — Rateio de Lançamentos 2027 (dentro do Rateio Backoffice)

**Pedido do Tales na chamada de 11/12/2026.** Fonte: transcrição `Chamada com Tales Vitor Santos Freitas.vtt` (Downloads).
**Situação:** a fazer. Começa na semana de 14/12/2026.

## Em uma frase
A partir de 2027 o Rateio Backoffice passa a ter **duas divisões independentes**. A divisão normal continua igual. Entra uma nova, que reparte o custo da equipe de lançamento **somente entre as obras lançadas em 2027**.

## 1. Rateio normal da produção (continua como está)
- Valor simulado pelo Tales: cerca de **R$ 250 mil por mês**. Esse valor cobre planejamento, assistência técnica, meio ambiente, projetos, segurança do trabalho, qualidade e gestão.
- Vai para **todas as obras em execução** no mês, pela tabela de "quais obras recebem em quais meses".
- O Tales já montou a **tabela de 2027**. Algumas obras foram tiradas por estarem só na fase final, e por isso não recebem mais.
- O indicador de R$/m² e de disponibilidade **continua só neste rateio**.

## 2. Rateio de Lançamentos 2027 (NOVO)
- **Centros de custo:** os da equipe que conduz os lançamentos (Gabriel, Gustavo e Letícia), com final **3082** e **3096**. *Confirmar o código completo de cada centro com o Tales.*
- **Valor de exemplo:** cerca de **R$ 95 mil por mês**, que é toda a despesa que cai nesses centros.
- **Quem recebe:** só as obras **lançadas em 2027** e apenas nos meses em que a equipe está atuando nelas. Exemplo: em março há 2 obras e as duas dividem os 95 mil; em maio entra a 3ª obra; até dezembro chegam a 7.
- **Data de início de cada obra:** é quando a equipe **começa a atuar**, não a data do lançamento. Exemplo: obra lançada em março pode receber desde janeiro.
- **Data de saída:** quando a equipe entrega a obra ao engenheiro, previsto para o fim de 2027.
- A tabela de meses dessas obras **já está pronta**, numa aba separada da planilha do Tales, com as linhas a partir de "Lançamentos 27".
- **A mesma obra recebe as duas divisões:** a normal (porque está em execução) e a de lançamento. Isso já acontece hoje com Assistência Técnica e Projetos.
- **Sem indicador de R$/m² nesta divisão.** Nas palavras do Tales, "347 reais por metro quadrado não significa nada" aqui. No lugar dele, mostrar o **acumulado: quanto já foi enviado para cada obra** até o mês.

## 3. O que construir
1. Na tela do Rateio Backoffice, criar uma **seção de "grupos de rateio"**. O grupo "Lançamentos 2027" é o primeiro.
2. Cada grupo tem: **nome**, **centros de custo de origem**, **obras que recebem e em quais meses**, e **forma de dividir** (por enquanto, igual entre as obras ativas no mês).
3. Novos grupos e centros podem ser criados **pela tela, sem mexer no código** (ideia do Felipe, que o Tales aceitou).
4. O custo dos centros de um grupo **não entra** no rateio normal, para não ser cobrado duas vezes.
5. Mostrar uma visão por obra com o **valor do mês** e o **acumulado** do grupo.

## 4. O que NÃO entra agora
- Indicador de R$/m² e de disponibilidade para lançamentos.
- Qualquer mudança na conta do rateio normal.

## 5. O que falta receber
- A **planilha do Tales** com as duas tabelas de 2027 (normal e lançamentos).
- O código completo dos centros 3082 e 3096 e quem fica em cada um.

## 6. Pendência ligada (com o Luiz)
- Na reunião da semana que vem, que o Tales já avisou ao Luiz, revisar **quais obras recebem o rateio de Assistência Técnica em 2027**: incluir as obras que serão entregues e tirar as que já deixam de receber.

## Agenda
- **Terça, 15/12/2026, das 10h45 ao meio-dia:** reunião com o Tales, que fica fora do escritório na semana (Uberaba e Brasília).
