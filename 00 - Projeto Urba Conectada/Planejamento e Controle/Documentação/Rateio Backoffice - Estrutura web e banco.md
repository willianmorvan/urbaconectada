# Rateio Backoffice — Estrutura web e banco (para a TI)

Proposta de 04/11/2026. **Fase 1: só documento.** O código da ferramenta ainda não foi alterado.
A arquitetura geral (front-end, API, Azure SQL, Blob Storage e login MRV) e as tabelas `comum_` ficam no
documento geral **"Produção Conectada - Estrutura web (para a TI).md"**. Aqui estão só as tabelas do Rateio.

Convenções usadas em todos os módulos:
- nomes em português, sem acento, em snake_case;
- toda tabela tem `id` como chave primária e as colunas `criado_em`, `alterado_em` e `alterado_por`;
- `mes` é do tipo `date` e usa o dia 1 do mês;
- valores em `decimal(18,2)`;
- percentuais em `decimal(9,6)`.

---

## 1. O que a ferramenta faz (resumo)

Todo mês o custo dos centros de custo do backoffice (extração do SAP) é distribuído para as obras (diagramas).
A distribuição segue esta ordem:

1. **Itens pontuais** saem primeiro. Exemplos: máquinas, salários de obra e AT de obras concluídas.
2. **Operacional:** o que sobra é dividido pelos lotes das obras ativas.
3. **Projetos, AT e SSMA:** cada classificação usa um % próprio, que segue as obras do Operacional.
4. A ferramenta gera a **Nota de Débito**, uma planilha no layout do SAP.
5. Depois do lançamento, a ferramenta confere a nota no SAP e calcula os **resquícios**.

Telas e o que cada uma lê e grava:

| Tela | Lê | Grava |
|---|---|---|
| Visão do ano / Visão do mês | meses, extrações do SAP | centros do mês (classificação), meta/limite |
| Operacional, Projetos, AT, SSMA (+ Planejamento do ano) | plano do ano, meses | plano do ano |
| Pontuais | catálogo de pontuais, mês | marcação do mês, catálogo |
| Diagramas | cadastro de diagramas | diagramas, apelidos |
| Análise de resquícios | extrações do SAP, notas | — |
| Operação → Nota de débito / Nota de resquícios | mês, cadastro, extração | nota exportada (linhas, pontes) |
| Operação → Conferência no SAP | notas, extração atual | — |
| Botões Importar extração / Fechar o mês | arquivo Excel do SAP | extração; mês fechado (fica imutável) |

---

## 2. De onde vem cada tabela (banco atual → Azure SQL)

Banco atual: `Banco de dados\Planejamento e Controle\Rateio Backoffice\`

| Arquivo atual | Vira |
|---|---|
| `cadastro.json` → `diagramas` | **comum_diagrama** (definida no documento geral) |
| `cadastro.json` → `centros` | **comum_centro_custo** (definida no documento geral) |
| `cadastro.json` → `centros[].empresa/divisao`, `diagramas[].empresa/divisao` | **comum_empresa** (empresa + divisão) |
| `cadastro.json` → `aliasDiagramas` | **comum_obra_apelido** (sistema = rateio) |
| `cadastro.json` → `gruposNd`, `transbordo`, `pontes`, `limiteImob` | rateio_config, rateio_transbordo, rateio_centro_ponte |
| arquivos originais (extrações, Planilhas ND, modelo-nd.xlsx) | **comum_arquivo** (Blob) |
| `cadastro.json` → `pontuais` | rateio_pontual_item |
| `plano-AAAA.json` | rateio_plano, rateio_plano_obra, rateio_plano_obra_mes |
| `meses\AAAA-MM.json` | rateio_mes, rateio_mes_centro, rateio_mes_obra_operacional, rateio_mes_percentual, rateio_mes_pontual, rateio_mes_pontual_destino, rateio_mes_criterio |
| `sap\AAAA-MM.json` e `sap\atual.json` | rateio_extracao_sap + rateio_extracao_sap_linha (o Excel original vai para o Blob) |
| `notas\AAAA-MM.json` e `notas\AAAA-MM-resiquios.json` | rateio_nota, rateio_nota_centro, rateio_nota_linha, rateio_nota_ponte, rateio_nota_ponte_obra |
| `modelo-nd.xlsx` | comum_arquivo (modelo da planilha ND, no Blob) |

---

## 3. Tabelas do Rateio

Além das colunas abaixo, toda tabela tem `id`, `criado_em`, `alterado_em` e `alterado_por`.
FK = chave estrangeira, ou seja, uma coluna que aponta para outra tabela.

### Configuração

**rateio_config** — parâmetros gerais (uma linha por chave)
| coluna | tipo | obs. |
|---|---|---|
| chave | varchar(60) único | `grupos_nd` (ex.: 3102, 311), `limite_imobilizados`, `classe_3102_unica`… |
| valor | nvarchar(max) | texto/JSON simples |

**rateio_transbordo** — ordem dos centros que recebem o pontual que não coube nos centros da etiqueta
| coluna | tipo | obs. |
|---|---|---|
| tipo_pontual | varchar(20) | Máquina, Salário, AT |
| ordem | int | |
| centro_id | FK comum_centro_custo | |

**rateio_centro_ponte** — centros ponte (troca de divisão na ND): `centro_id` FK, `ordem` int.

Nome de obra escrito errado na base (ex.: "Botanic" → "Botanique"): usa **comum_obra_apelido** com sistema `rateio`.
O diagrama é encontrado por `comum_diagrama.obra_id`.

### Planejamento do ano

**rateio_plano** — `ano` int único, `mes_base` date, `peso_op_projetos` decimal(9,4) (parte de Projetos que vai para as obras do Operacional).

**rateio_plano_obra** — obras do planejamento
| coluna | tipo | obs. |
|---|---|---|
| plano_id | FK rateio_plano | |
| aba | varchar(20) | `operacional` ou `projetos` (AT e SSMA seguem o Operacional) |
| diagrama_id | FK comum_diagrama | a obra = diagrama que recebe |
| lotes | int | só Operacional |
| peso | decimal(9,4) | só obras de projeto |

**rateio_plano_obra_mes** — o "X" da Calculadora: `plano_obra_id` FK, `mes_numero` int (1–12). Uma linha = obra entra no mês.

### Mês

**rateio_mes** — um registro por mês
| coluna | tipo | obs. |
|---|---|---|
| mes | date único | |
| situacao | varchar(10) | `aberto` / `fechado` |
| fechado_em | datetime2 | |
| origem | nvarchar(200) | Calculadora (jan–set/26) ou "Planejamento 2026" |
| extracao_id | FK rateio_extracao_sap | extração usada no fechamento |
| custo_total, analistas, imobilizados, projetos_lanc, obras_concluidas, rateio_obras | decimal(18,2) | quadro "Para onde vai o custo" |
| fator_proj_lanc | decimal(9,6) | parte dos projetos que é de lançamento |
| meta, limite_imobilizados | decimal(18,2) | editáveis (simulação) |
| meta_obs | nvarchar(200) | |
| lotes_total | int | |
| rs_por_lote | decimal(18,6) | |

**rateio_mes_centro** — centros do mês e a classificação deles
| coluna | tipo | obs. |
|---|---|---|
| mes_id | FK rateio_mes | |
| centro_id | FK comum_centro_custo | |
| classificacao | varchar(30) | OPERACIONAL, PROJETOS CPL, QAT, SSMA, PONTUAL n, DESCONSIDERAR |
| classificacao_real | varchar(30) | regra do restante de um centro PONTUAL |
| responsavel | nvarchar(100) | |
| custo | decimal(18,2) | soma das classes da nota na extração |

**rateio_mes_obra_operacional** — `mes_id`, `diagrama_id`, `lotes` int, `entra` bit.

**rateio_mes_percentual** — o resultado do rateio (o que vai para a nota)
| coluna | tipo | obs. |
|---|---|---|
| mes_id | FK rateio_mes | |
| centro_id | FK comum_centro_custo | |
| diagrama_id | FK comum_diagrama | obra que recebe |
| porcentual | decimal(9,6) | |
| tipo | varchar(10) | `regra` ou `pontual` |

**rateio_mes_criterio** — critérios lidos das Calculadoras antigas (jan–set/26): `mes_id`, `nome`, `execucao`, `lancamentos`, `concluidas`, `diga`, `valor`.

### Pontuais

**rateio_pontual_item** — catálogo de itens pontuais
| coluna | tipo | obs. |
|---|---|---|
| nome | nvarchar(200) único | ex.: "Motoniveladora - Botanique" |
| tipo | varchar(20) | Máquina, Salário, AT |
| classe | varchar(20) | |
| diagrama_id | FK comum_diagrama | quem recebe |
| valor_padrao | decimal(18,2) | |

**rateio_mes_pontual** — itens marcados no mês: `mes_id`, `item_id`, `valor`.

**rateio_mes_pontual_destino** — de qual centro o item saiu (a distribuição): `mes_id`, `item_id`, `centro_id`, `valor`.
Item que não coube em nenhum centro = "sem destino" e impede fechar o mês. Ele não é gravado: é calculado na hora.

### Extrações do SAP

**rateio_extracao_sap** — cada Excel importado
| coluna | tipo | obs. |
|---|---|---|
| tipo | varchar(15) | `fechamento` (a do mês) ou `atual` (a mais recente) |
| mes | date | quando é de fechamento |
| arquivo | nvarchar(200) | nome do EXPORT_… |
| data_extracao | datetime2 | tirada do nome do arquivo |
| importado_em | datetime2 | |
| arquivo_id | FK comum_arquivo | arquivo original no Blob |

**rateio_extracao_sap_linha** — linhas da extração (dezenas de milhares por arquivo; índice em `extracao_id, centro, periodo`)
| coluna | tipo |
|---|---|
| extracao_id | FK |
| centro | varchar(20) |
| classe | varchar(20) |
| desc_classe | nvarchar(100) |
| valor | decimal(18,2) |
| periodo | tinyint |
| exercicio | smallint |
| documento | varchar(20) |
| texto | nvarchar(200) |
| usuario | varchar(20) |
| data_entrada | date |
| data_lancamento | date |

> Se a Apuração também usar a extração do SAP, estas duas tabelas podem virar `comum_`. Quem decide é o documento geral.

### Notas de débito

**rateio_nota** — cada nota (lida da pasta ou exportada pela ferramenta)
| coluna | tipo | obs. |
|---|---|---|
| mes_id | FK rateio_mes | |
| tipo | varchar(15) | `debito` ou `resquicios` |
| origem | varchar(15) | `carregada` (Planilha ND lançada) ou `ferramenta` |
| arquivo | nvarchar(200) | ex.: "Planilha ND - 7281441 - Setembro - Felipe.xlsx" |
| qtd_linhas | int | |
| arquivo_id | FK comum_arquivo | Excel da nota no Blob |

**rateio_nota_centro** — efeito da nota em cada centro (usado na Conferência): `nota_id`, `centro_id`, `valor`.

**rateio_nota_linha** — linhas da planilha ND (layout do SAP), só das notas exportadas pela ferramenta
| coluna | tipo |
|---|---|
| nota_id | FK |
| ordem | int |
| valor | decimal(18,2) |
| classe | varchar(20) |
| de_empresa, de_divisao, de_centro, de_ordem, de_diagrama, de_op | varchar(20) |
| para_empresa, para_divisao, para_centro, para_ordem, para_diagrama, para_op | varchar(20) |
| texto | nvarchar(200) |

**rateio_nota_ponte** — troca pelo centro ponte: `nota_id`, `centro_id`, `ponte_centro_id`, `divisao`, `valor`.
**rateio_nota_ponte_obra** — `nota_ponte_id`, `diagrama_id`, `valor`.

---

## 4. Relacionamentos

```mermaid
erDiagram
  comum_centro_custo ||--o{ rateio_mes_centro : ""
  comum_diagrama ||--o{ rateio_mes_percentual : "recebe"
  comum_diagrama ||--o{ rateio_plano_obra : ""
  comum_diagrama ||--o{ rateio_pontual_item : "recebe"
  rateio_plano ||--o{ rateio_plano_obra : ""
  rateio_plano_obra ||--o{ rateio_plano_obra_mes : "X do mes"
  rateio_mes ||--o{ rateio_mes_centro : ""
  rateio_mes ||--o{ rateio_mes_percentual : ""
  rateio_mes ||--o{ rateio_mes_obra_operacional : ""
  rateio_mes ||--o{ rateio_mes_pontual : ""
  rateio_pontual_item ||--o{ rateio_mes_pontual : ""
  rateio_mes ||--o{ rateio_mes_pontual_destino : ""
  rateio_extracao_sap ||--o{ rateio_extracao_sap_linha : ""
  rateio_extracao_sap ||--o| rateio_mes : "fechamento"
  rateio_mes ||--o{ rateio_nota : ""
  rateio_nota ||--o{ rateio_nota_centro : ""
  rateio_nota ||--o{ rateio_nota_linha : ""
  rateio_nota ||--o{ rateio_nota_ponte : ""
  rateio_nota_ponte ||--o{ rateio_nota_ponte_obra : ""
```

Regra importante: **mês fechado não muda mais.** A API deve recusar qualquer gravação nas tabelas `rateio_mes_*` de
um mês com `situacao = fechado`. Só a ação "Reabrir" volta o mês para aberto, e ela deve ficar registrada.

---

## 5. Arquivos que viram upload (Azure Blob Storage)

| Arquivo | Quando | O que a ferramenta faz |
|---|---|---|
| Extração do SAP (EXPORT_….xlsx) | todo mês e quando quiser conferir | lê no navegador, grava as linhas em rateio_extracao_sap_linha e guarda o arquivo |
| Planilha ND lançada (Planilha ND - … .xlsx) | depois do lançamento | grava rateio_nota + rateio_nota_centro |
| Planilha de diagramas / Reclassificação | quando atualizar | atualiza comum_diagrama |
| Calculadoras antigas (jan–set/26) | só uma vez, na migração | carga histórica dos meses fechados |
| Nota exportada (.xlsx) | ao exportar | o Excel continua sendo gerado no navegador; uma cópia vai para o Blob |

---

## 6. O que muda no código (fase 2, depois do OK da TI)

- Toda leitura e gravação passa hoje por poucas funções em `modulos\rateio\js\banco.js`:
  `dirBanco`, `subdir`, `lerJson`, `gravarJson`, `sapDoMes`, `sapAtual`, `salvarCadastro` e `importarExtracao`.
  Na fase 2, elas passam a chamar a API (`GET/POST /api/rateio/...`) em vez das pastas. O resto da
  ferramenta (cálculo, telas e exportação do Excel) continua igual.
- A escolha de pasta (File System Access API) sai, e o login passa a ser a conta MRV.
- A leitura dos Excel (SAP, ND) continua no navegador. Só o resultado vai para a API.
- Migração: um script de carga lê os JSON atuais e preenche as tabelas uma única vez. A TI escolhe onde rodar.
- Sem processo em segundo plano: tudo acontece quando o usuário clica.

---

## 7. Volume aproximado (out/2026)

- Diagramas: 230.
- Centros do backoffice: cerca de 28.
- Meses: 12 por ano.
- Percentuais: cerca de 500 por mês.
- Extração do SAP "atual": cerca de 12.800 linhas. As de fechamento guardam só as linhas dos centros do rateio (setembro/26 tem 410).
- Notas: de 900 a 2.000 linhas cada.
