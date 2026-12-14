# Contratos e Medições — Estrutura web e banco (para a TI)

Criado em 19/11/2026. Página: `Planejamento e Controle\modulos\contratos-medicoes\index.html` (**EM TESTE**, ainda não publicada na Central).
A arquitetura geral e as tabelas `comum_` ficam no documento geral da TI. Aqui estão só as tabelas do Contratos e Medições.

Convenções de todos os módulos: nomes em português, sem acento, `snake_case`; toda tabela tem `id`, `criado_em`, `alterado_em`, `alterado_por`;
mês = `date` no dia 1; valores em `decimal(18,2)`.

---

## 1. O que a ferramenta faz (resumo)

Reúne **todos os boletins de medição** guardados na pasta `Medições` (2023 a 2026, PDF e Excel) numa base só e mostra:

| Tela | O que mostra | Lê |
|---|---|---|
| Resumo | valor medido (bruto, FD, líquido), por mês e por obra; maiores contratos; boletim × SAP | boletim, cruzamento, comum_obra |
| Contratos | um cartão por contrato (obra + contratada + LOF + objeto), % medido do valor do contrato; ao clicar, cada medição com disciplinas, itens e o link do arquivo | boletim, disciplina, item, cruzamento |
| Conferência com o SAP | por obra: boletins achados / não achados no SAP (apurações CJI3) | cruzamento |
| Pontos de atenção | fornecedor que não aparece no SAP da obra, medição antiga com valor diferente depois, medição sem boletim, nº da medição diferente no nome do arquivo | cruzamento, boletim |
| Arquivos lidos | quantos arquivos de cada ano foram lidos e a lista dos que ainda não | boletim |

A página **só lê**; nada é digitado nem gravado por ela. A base é montada pelo Claude (scripts em `Esboços\Boletins - base 2026\`:
`ler_medicoes.py` → `montar_base_boletins.py --gravar` → `cruzar_sap_2026.py`). Próximo passo do módulo: a obra preencher o boletim
numa tela (aí a tabela `medicao_boletim` passa a nascer aqui, e não mais do arquivo).

Obra: a página mostra o nome do **cadastro único** (`comum_obra`), achado pela sigla da pasta em `comum_obra.sigla` ou em `comum_obra_apelido`.
Sigla que não está no cadastro aparece como veio e é listada na aba "Arquivos lidos" (quem liga é a conversa "Modelo de dados").

---

## 2. Tabelas — banco atual: `Banco de dados\Planejamento e Controle\Contratos e Medições\`

### 2.1 `medicao_boletim` — um registro por arquivo de boletim
| Coluna | Tipo | Chave | De onde vem hoje |
|---|---|---|---|
| id | int | PK | sequência da montagem |
| arquivo | nvarchar(400) | | caminho dentro de `Medições` (PDF dentro de .zip: `<zip>|<nome>`) |
| pasta_mes | date | | mês da pasta (`AAAAMM`) |
| obra_sigla | nvarchar(40) | → `comum_obra` (pela sigla/apelido; falta a coluna `obra_id`) | nome da pasta da obra |
| formato | nvarchar(10) | | pdf / xlsx |
| modelo | nvarchar(30) | | pdf_resumo, pdf_bm_simples, xlsx_analitico, xlsx_bm_resumo, nao_lido |
| contratada, lof, objeto, tipologia, vigencia | nvarchar | | cabeçalho do boletim |
| valor_contrato | decimal(18,2) | | cabeçalho do boletim |
| medicao | int | | nº da medição |
| mes_ref | date | | "mês de referência" do boletim |
| bruto, fd, liquido | decimal(18,2) | | resumo do boletim (bruto − FD = líquido) |
| confere_bruto_fd_liquido | bit | | conta conferida na leitura |
| duplicado_de | int | → `medicao_boletim.id` | mesmo boletim em PDF e Excel ou em duas pastas |
| obs | nvarchar(400) | | avisos da leitura |

### 2.2 `medicao_disciplina` — bruto / FD / líquido por disciplina
| Coluna | Tipo | Chave | De onde vem hoje |
|---|---|---|---|
| id | int | PK | |
| boletim_id | int | → `medicao_boletim.id` | |
| disciplina | nvarchar(120) | (→ `comum_disciplina`, a ligar) | resumo do boletim |
| bruto, fd, liquido | decimal(18,2) | | resumo do boletim |

### 2.3 `medicao_item` — itens medidos (por enquanto só dos boletins em Excel)
| Coluna | Tipo | Chave | De onde vem hoje |
|---|---|---|---|
| id | int | PK | |
| boletim_id | int | → `medicao_boletim.id` | |
| disciplina, item, und | nvarchar | | aba BOLETIM ANALÍTICO / BM |
| preco | decimal(18,4) | | preço unitário do contrato |
| q_mes, v_mes | decimal | | quantidade e valor da medição |
| q_ant, v_ant | decimal | | acumulado até a medição anterior |

### 2.4 `medicao_historico` — o "Relatório de medições" que vem dentro de cada boletim
| Coluna | Tipo | Chave | De onde vem hoje |
|---|---|---|---|
| id | int | PK | |
| boletim_id | int | → `medicao_boletim.id` | boletim que traz o relatório |
| medicao | int | | medição antiga listada |
| bruto, fd, liquido | decimal(18,2) | | como esse boletim conta a medição antiga |

### 2.5 `medicao_cruzamento` — conferências
| Coluna | Tipo | Chave | De onde vem hoje |
|---|---|---|---|
| id | int | PK | |
| tipo | nvarchar(40) | | `sap_achado`, `sap_achado_bruto`, `sap_achado_aprox`, `sap_so_previsao`, `sap_nao_achado`, `sap_sem_sap_no_periodo`, `sap_sem_apuracao`, `historico_diferente`, `boletim_nao_achado` |
| boletim_id | int | → `medicao_boletim.id` | |
| outro_boletim_id | int | → `medicao_boletim.id` | (histórico diferente) |
| medicao | int | | |
| valor_boletim, valor_outro, diferenca | decimal(18,2) | | valor do boletim × SAP ou × histórico |
| descricao | nvarchar(600) | | texto da conferência (pedido, data, apuração) |

---

## 3. Pendências para o Modelo de dados
- Trocar `obra_sigla` por `obra_id` (→ `comum_obra`) e cadastrar como apelido (`sistema` = "medicoes") as siglas de pasta que faltam.
- Ligar `disciplina` a `comum_disciplina`.
- Contrato ainda não é tabela: hoje é obra + LOF + contratada + objeto. Tabela `medicao_contrato` quando a obra passar a preencher na tela.
