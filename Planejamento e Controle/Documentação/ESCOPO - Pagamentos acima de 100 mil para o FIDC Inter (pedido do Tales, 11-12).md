# ESCOPO — Pagamentos acima de R$ 100 mil (processo FIDC / Inter)

**Pedido do Tales na chamada de 11/12/2026.** Fonte: transcrição `Chamada com Tales Vitor Santos Freitas.vtt` (Downloads).
**Situação:** a fazer. **Montar, mas NÃO publicar** até sabermos de quais dados a Ana precisa de verdade.

## Para que serve
No processo FIDC, o fornecedor é pago pelo fundo do Inter e a Urba paga o fundo 6 meses depois. Na MRV, esse trabalho é manual e diário: extraem do SAP, montam planilha, fazem PROCX e mandam um e-mail para cada bloqueio.
Na Urba, o volume é pequeno: **de 10 a 20 pedidos por mês acima de R$ 100 mil**. Os dados já existem no **dashboard de acompanhamento da CJI3**, atualizado toda madrugada. Falta só uma página que mostre esses pedidos.

## Como a Ana vai usar (rotina semanal)
1. Toda segunda-feira, abre a página e vê o que **apareceu de novo** acima de R$ 100 mil.
2. Pega o número do pedido e **consulta no MRV Pague** se já foi pago. Se já foi pago, não serve mais.
3. Se ainda não foi pago, bloqueia o pagamento, manda o documento ao fornecedor, recebe a assinatura e manda o e-mail para a equipe que faz o processo com o Inter. *Esses detalhes estão na gravação do treinamento, que o Tales ainda vai assistir.*

## O que construir (1ª etapa)
Uma **página nova no dashboard de acompanhamento da CJI3** com:
- **Tabela por pedido de compra**, mostrando só os pedidos com **valor acima de R$ 100 mil**. A soma é por pedido, não por fornecedor.
- **Sem fornecedor vazio.** Assim saem salários e lançamentos parecidos; por exemplo, o salário do Eldorado dá 170 mil e não pode aparecer.
- **Filtro de mês**, abrindo no **último mês**, com opção de ver os meses anteriores ou o acumulado **ordenado pelo mês** (e não pelo valor).
- **Colunas sugeridas pelo Tales**, ainda a confirmar com a Ana: empresa, obra, código do fornecedor, nome do fornecedor, pedido e valor.

## Próximas etapas (depois, sem compromisso agora)
- Uma forma de a Ana marcar **o que já tratou e o que falta**, como um formulário simples, igual ao do Augusto, alimentando um painel.
- Ver se dá para **consultar o MRV Pague automaticamente** (um robô) em vez de pedido por pedido. O Felipe precisa entender com a Ana como ela faz essa consulta.

## O que depende de outras pessoas
- O **Tales vai assistir à gravação do treinamento** e decidir o que fazer este mês: juntar a informação e mandar à Protonet, ou deixar a MRV pagar do jeito normal e não fazer o FIDC em dezembro.
- A **Ana entrou de férias** em 11/12, então o uso começa só quando ela voltar.
- O acesso ao painel e à transação do SAP da MRV está **parado com o Mateus**. Esse painel não tem os dados da Urba, por isso **não vamos depender dele**.

## Onde fica
O dashboard de acompanhamento da CJI3 é o Power BI de Planejamento e Controle. A página nova entra nele e **não é um módulo da tela da Produção Conectada**.
