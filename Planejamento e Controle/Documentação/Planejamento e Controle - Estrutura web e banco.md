# Planejamento e Controle — Estrutura web e banco de dados (para a TI publicar no Azure)

> Fase 1 = só documento. Nenhuma linha de código foi mudada. Levantado do código em 04/11/2026.
> Este documento cobre a **Central do Planejamento e Controle** e os blocos **sem conversa própria**: **Gerencial** (`gerencial_`) e
> **Planejamento / cronograma** (`planejamento_`).
> Têm documento próprio: **Apuração de Custos** (`Apuração - Estrutura web e banco.md`), **Rateio Backoffice**
> (`Rateio Backoffice - Estrutura web e banco.md`) e **Base do Dashboard / painel** (conversa "Atualizador da Base do Dashboard").
> Arquitetura e tabelas `comum_`: `Produção Conectada - Estrutura web (para a TI).md`.

## 0. Resumo

| Bloco | Hoje | Na web |
|---|---|---|
| Central (`Planejamento e Controle\index.html`) | Página só de navegação + "Carga inicial do BD" (provisória) | Página estática. A carga inicial vira **script de migração da TI** (grava as tabelas da Apuração). |
| Gerencial (`modulos\gerencial`) | Um `Gerencial_<OBRA>.json` por obra na pasta `Banco de dados\Planejamento e Controle\Gerencial\Gerenciais` | 9 tabelas `gerencial_` |
| Planejamento (`modulos\planejamento`) | A macro do MS Project de cada analista grava `Banco de dados\Cronograma\<Obra>\<aaaa-mm-dd>.json`; a página só lê | 4 tabelas `planejamento_` + a macro passa a **enviar para a API** |
| Imobilizados, Base de Conhecimento, Contratos e Medições, Acompanhamento Mensal da Produção | "Em breve" (sem dados) | Nada a migrar. Quando forem feitos, seguem as convenções. |

**Convenções** (iguais em todos os módulos):
- Toda tabela tem `id` (PK) e `criado_em`, `alterado_em` e `alterado_por` (FK `comum_usuario`). Essas colunas não são repetidas abaixo.
- Nomes em português, sem acento, snake_case.
- `mes` em `date` (dia 1). Valores em `decimal(18,2)`, percentuais em `decimal(9,6)` (41% = `0.410000`), quantidades em `decimal(18,3)`.

---

## 1. Telas

### 1.1 Central do Planejamento e Controle
| Tela | Lê | Grava |
|---|---|---|
| Cartões dos módulos | — | — |
| **Carga inicial do BD** (`dlgCarga`, `js\carga-inicial.js`, PROVISÓRIO) | Planilhas de apuração dos analistas (uma por obra) e as pastas Categorias/Apurações | `BD_Categorias.xlsx` e `Apuracao_<OBRA>.json` de todas as obras: são as tabelas `apuracao_` (ver documento da Apuração). Na web, roda **uma vez na migração**. |

### 1.2 Gerencial
| Tela / janela | Lê | Grava |
|---|---|---|
| Conexão das pastas (`telaConexao`) | Pastas guardadas no navegador (IndexedDB `apuracaoObras/pastas`, as mesmas da Apuração) | Lugar das pastas. **Some na web** (login). |
| Escolha da obra (`telaObras`) | Todos os `Gerencial_<OBRA>.json` (obra, mês de referência, nº de itens) | — |
| **Importar Gerencial (Excel)** (`dlgImp`, 3 passos) | Planilha Gerencial da obra (aba `GERENCIAL`; mês de referência na aba `OPR`, célula A1); De-Para (lista de obras) | `Gerencial_<OBRA>.json` novo. Se já existir, **mantém** ligações, apurações e histórico. |
| **Página da obra**: árvore Obra › blocos › itens × Previsto / Realizado acum. / Saldo / meses | `Gerencial_<OBRA>.json` | Em memória: quantidade do mês, item novo/editado/excluído. Só grava no **Salvar Gerencial**. |
| Item (`dlgItem`) | — | Nome, bloco, fornecedor, unidade, quantidade e custo unitário previstos |
| Forecast do item (`dlgFc`) | Saldo do item | % do saldo em cada mês futuro (soma = 100%) |
| **Trazer apuração do mês** (`dlgApu`, 3 passos: escolher, ligar, conferir) | `Apuracao_<OBRA>.json` da Apuração (só CJI3; etiquetas que entram); `Etiquetas.xlsx`; De-Para | Ligações categoria → linha (1 linha, linha do mês, distribuir, não entra); valores do mês nas linhas; mês "em aberto"; **rascunho** (sem lançar) |
| Distribuir (`dlgDist`) | Total da categoria | Valor por linha |
| ✔ Finalizar mês | Linhas com valor sem quantidade | Mês "final" |
| Salvar Gerencial | — | `Gerencial_<OBRA>.json` (substitui) |

### 1.3 Planejamento (cronograma)
| Tela | Lê | Grava |
|---|---|---|
| Conexão da pasta (`telaConexao`) | Pasta `Banco de dados\Cronograma` | Lugar da pasta no navegador. **Some na web.** |
| ▦ Todas as obras | Último retrato de cada obra: término, LB, % físico, marcos, farol, idade da publicação | — |
| Obra + data de status | Retrato escolhido: marcos, próximos 15/30/60 dias, aprovações, atrasos, cronograma completo | — |
| ⎙ Gerar PDF | Tela | Só a impressão do Edge |
| **Macro do MS Project** (`macro-project\Publicador.bas`, em 4 máquinas) | Cronograma aberto no Project | Ao salvar: `Cronograma\<Obra>\<data de status>.json` + linha em `_log_publicacao.txt` |

---

## 2. Arquivos de hoje → tabelas

### 2.1 Mapa
| Arquivo hoje | Vira |
|---|---|
| `Gerenciais\Gerencial_<OBRA>.json` (`versao`, `obra`, `arquivoOrigem`, `importadoEm`, `ref`, `meses`, `nos[]`, `vinculos{}`, `apuracoes{}`, `rascunhos{}`, `log[]`) | `gerencial_cabecalho`, `gerencial_no`, `gerencial_valor_mes`, `gerencial_forecast`, `gerencial_vinculo`, `gerencial_vinculo_linha`, `gerencial_apuracao_mes`, `gerencial_apuracao_categoria`, `gerencial_rascunho` + `comum_historico` (log) |
| Planilha Gerencial em Excel (importada) | Arquivo → Blob (`comum_arquivo`, tipo `gerencial_excel`); linhas → tabelas acima |
| `Cronograma\<Obra>\<aaaa-mm-dd>.json` (`formato` `visao-planejamento-1`) | `planejamento_publicacao`, `planejamento_coluna_tela`, `planejamento_tarefa` + JSON original no Blob |
| `Cronograma\_log_publicacao.txt` (data, usuário, obra, data de status, resultado) | `planejamento_log_publicacao` |
| De-Para, Etiquetas, Apuracao_<OBRA>.json (só leitura pelo Gerencial) | Tabelas `comum_` e `apuracao_` (outros documentos) |
| IndexedDB `apuracaoObras` (pastas), cache `pre-carregar.js` | Some (pastas) / cache de tela continua no navegador |

### 2.2 Gerencial

**`gerencial_cabecalho`**: um Gerencial por obra.
| Coluna | Tipo | Chave | Campo de hoje | Quem grava |
|---|---|---|---|---|
| obra_id | int | FK `comum_obra` · UNIQUE | `obra` (Conexão BI) | importação |
| mes_referencia | date | | `ref` ("2026-09" → 2026-09-01; vem de `OPR!A1` e avança quando um mês é lançado) | importação / lançamento |
| arquivo_origem_id | int | FK `comum_arquivo` | `arquivoOrigem` (Excel importado) | importação |
| importado_em | datetime2 | | `importadoEm` | importação |
| versao | smallint | | `versao` (1) | API |

**`gerencial_no`**: a árvore (obra › blocos › itens). O item é a "linha do Gerencial" que recebe custo.
| Coluna | Tipo | Chave | Campo de hoje | Quem grava |
|---|---|---|---|---|
| cabecalho_id | int | FK `gerencial_cabecalho` | — | API |
| codigo | varchar(12) | UNIQUE (cabecalho_id, codigo) | `id` ("L<linha do Excel>" ou "N<n>" para item criado na tela) | API |
| pai_id | int | FK `gerencial_no` (nulo = raiz/obra) | `pai` | importação / analista |
| tipo | varchar(5) | | `tipo` (`bloco` / `item`) | importação |
| nome | nvarchar(200) | | `nome` (maiúsculas) | importação / analista |
| fornecedor | nvarchar(200) | | `forn` | importação / analista |
| unidade | nvarchar(20) | | `und` | importação / analista |
| previsto_quantidade | decimal(18,3) | | `prevQ` | importação / analista |
| previsto_custo_unitario | decimal(18,4) | | `prevCU` (4 casas: o custo unitário do Excel tem mais de 2) | importação / analista |
| previsto_total_digitado | decimal(18,2) | | `prevPT` (só quando o P. TOTAL do Excel ≠ quant. × C. unit.) | importação |
| linha_excel | int | | `linhaExcel` | importação |
| sem_nome | bit | | `semNome` | importação |
| ordem | int | | posição na lista `nos` | API |

**`gerencial_valor_mes`**: realizado do item no mês (até o mês de referência).
| Coluna | Tipo | Chave | Campo de hoje | Quem grava |
|---|---|---|---|---|
| no_id | int | FK `gerencial_no` · UNIQUE (no_id, mes) | — | API |
| mes | date | | chave de `mes{}` ("2026-08") | API |
| quantidade | decimal(18,3) | | `q` (nulo = ainda não digitada) | analista |
| valor | decimal(18,2) | | `v` | importação / lançamento da apuração |
| origem | varchar(10) | | `src` (`excel`, `apuracao`, `manual`) | API |

**`gerencial_forecast`**: previsão dos meses futuros do item.
| Coluna | Tipo | Chave | Campo de hoje | Quem grava |
|---|---|---|---|---|
| no_id | int | FK `gerencial_no` · UNIQUE (no_id, mes) | — | API |
| mes | date | | chave de `fc{}` | analista |
| fracao_saldo | decimal(9,6) | | `fr` (fração do saldo; 50% = 0.5) | analista (`dlgFc`) / importação (fórmula =$T/2) |
| quantidade | decimal(18,3) | | `q` (quando é valor fixo do Excel) | importação |
| valor | decimal(18,2) | | `v` (quando é valor fixo do Excel) | importação |

**`gerencial_vinculo`**: como cada **categoria da Apuração** cai no Gerencial (vale para os próximos meses).
| Coluna | Tipo | Chave | Campo de hoje | Quem grava |
|---|---|---|---|---|
| cabecalho_id | int | FK · UNIQUE (cabecalho_id, categoria_chave) | — | API |
| categoria_chave | nvarchar(200) | | chave de `vinculos{}` (nome da categoria normalizado) | lançamento |
| categoria_rotulo | nvarchar(200) | | `rotulo` | lançamento |
| categoria_id | bigint | FK `apuracao_categorias` (opcional) | — (hoje a ligação é pelo nome) | API |
| tipo | varchar(5) | | `tipo` (`linha`, `mes`, `dist`, `fora`) | analista |
| no_id | int | FK `gerencial_no` | `id` (tipo `linha`) | analista |
| prefixo | nvarchar(200) | | `prefixo` (tipo `mes`: linha "NOME - MÊS/AA") | analista |

**`gerencial_vinculo_linha`**: linhas de um vínculo do tipo `dist` (distribuir).
| Coluna | Tipo | Chave | Campo de hoje |
|---|---|---|---|
| vinculo_id | int | FK `gerencial_vinculo` · UNIQUE (vinculo_id, no_id) | — |
| no_id | int | FK `gerencial_no` | `ids[]` |

**`gerencial_apuracao_mes`**: cada mês trazido da Apuração.
| Coluna | Tipo | Chave | Campo de hoje | Quem grava |
|---|---|---|---|---|
| cabecalho_id | int | FK · UNIQUE (cabecalho_id, mes) | — | API |
| mes | date | | chave de `apuracoes{}` | lançamento |
| arquivo_apuracao | nvarchar(260) | | `arquivo` (na web: `apuracao_salvamentos.id` usado) | lançamento |
| salvamento_apuracao_id | bigint | FK `apuracao_salvamentos` | — (novo: qual versão da apuração entrou) | API |
| lancado_em | datetime2 | | `data` | API |
| situacao | varchar(10) | | `status` (`aberto` / `final`) | analista (✔ Finalizar) |
| finalizado_em | datetime2 | | `finalizado` | API |
| fora_me2l | decimal(18,2) | | `foraMe2l` | API |

**`gerencial_apuracao_categoria`**: total de cada categoria no mês e para onde foi.
| Coluna | Tipo | Chave | Campo de hoje |
|---|---|---|---|
| apuracao_mes_id | int | FK · UNIQUE (apuracao_mes_id, categoria) | — |
| categoria | nvarchar(200) | | chave de `categorias{}` |
| valor | decimal(18,2) | | valor de `categorias{}` |
| destino_tipo | varchar(5) | | `destinos[cat].tipo` (`linha`, `dist`, `fora`) |
| destino_no_id | int | FK `gerencial_no` | `destinos[cat].id` |
| distribuicao | nvarchar(max) | | `destinos[cat].valores` (JSON {no: valor}) · ou tabela filha, se a TI preferir |

**`gerencial_rascunho`**: mês ligado e não lançado.
| Coluna | Tipo | Chave | Campo de hoje |
|---|---|---|---|
| cabecalho_id | int | FK · UNIQUE (cabecalho_id, mes) | — |
| mes | date | | chave de `rascunhos{}` |
| arquivo_apuracao | nvarchar(260) | | `arquivo` |
| salvo_em | datetime2 | | `data` |
| conteudo | nvarchar(max) | | `tipo`, `mesDados`, `fora`, `v`, `dist` (JSON: é estado de tela; não precisa virar colunas) |

**Histórico (`log[]`):** "Importado do Excel…", "Item novo…", "Apuração de Ago/26 lançada…", "…finalizada". Vai para `comum_historico` (tabela `gerencial_cabecalho`, ação e texto); confirmado pela conversa "Produção Conectada" em 04/11, sem tabela própria.

**Regras que a API tem de manter (iguais ao Excel):**
- Previsto = `previsto_total_digitado` ou quantidade × custo unitário.
- Realizado acumulado = soma dos meses até a referência.
- Saldo = (quant. prevista − quant. realizada) × custo unitário.
- Forecast = fração × saldo.
- Totais de bloco somados pela árvore.
- Só CJI3 entra; ME2L, provisórias e etiquetas que não entram ficam de fora.

### 2.3 Planejamento

**`planejamento_publicacao`**: um "retrato" do cronograma (obra + data de status).
| Coluna | Tipo | Chave | Campo de hoje | Quem grava |
|---|---|---|---|---|
| obra_id | int | FK `comum_obra` · UNIQUE (obra_id, data_status) | `obra` ("Eldorado", nome tirado do arquivo do Project) → `comum_obra_apelido` (`sistema = 'cronograma'`) | macro |
| data_status | date | | `dataStatus` | macro |
| formato | varchar(30) | | `formato` (`visao-planejamento-1`) | macro |
| versao_macro | varchar(10) | | `versaoMacro` | macro |
| arquivo_project | nvarchar(260) | | `arquivoProject` | macro |
| publicado_em | datetime2 | | `publicadoEm` | macro |
| publicado_por | int | FK `comum_usuario` | `publicadoPor` (login Windows, ex.: tales.freitas) | macro / API |
| nome_analista | nvarchar(120) | | `nomeAnalista` | macro |
| tabela_tela / filtro_tela | nvarchar(100) | | `tabelaTela`, `filtroTela` | macro |
| inicio / termino | date | | `projeto.inicio`, `projeto.termino` | macro |
| inicio_lb / termino_lb | date | | `projeto.inicioLB`, `projeto.terminoLB` | macro |
| percentual_fisico | decimal(9,6) | | `projeto.pct` (41 → 0.410000) | macro |
| comentario | nvarchar(max) | | `projeto.comentario` | macro |
| arquivo_id | int | FK `comum_arquivo` | JSON original (auditoria) | API |

**`planejamento_coluna_tela`**: colunas da tela do analista (ordem do cronograma completo).
| Coluna | Tipo | Chave | Campo de hoje |
|---|---|---|---|
| publicacao_id | int | FK · UNIQUE (publicacao_id, ordem) | — |
| ordem | smallint | | posição em `colunasTela[]` |
| titulo | nvarchar(100) | | `titulo` |
| campo | nvarchar(60) | | `campo` |

**`planejamento_tarefa`**: tarefas do retrato.
| Coluna | Tipo | Chave | Campo de hoje |
|---|---|---|---|
| publicacao_id | int | FK · UNIQUE (publicacao_id, uid) | — |
| uid | int | | `uid` (UniqueID do Project) |
| id_project | int | | `id` |
| nivel | smallint | | `nivel` |
| pai_uid | int | | `pai` |
| edt | nvarchar(40) | | `edt` |
| nome | nvarchar(400) | | `nome` |
| resumo / marco / critica / ativa | bit | | `resumo`, `marco`, `critica`, `ativa` |
| inicio / termino | date | | `inicio`, `termino` |
| inicio_lb / termino_lb | date | | `inicioLB`, `terminoLB` |
| inicio_real / termino_real | date | | `inicioReal`, `terminoReal` |
| percentual_fisico | decimal(9,6) | | `pct` (0–100 → fração) |
| duracao_dias | decimal(9,2) | | `duracaoDias` |
| folga_dias | decimal(9,2) | | `folgaDias` |
| notas | nvarchar(max) | | `notas` |
| valores_tela | nvarchar(max) | | `tela[]` (texto de cada coluna da tela, na ordem de `planejamento_coluna_tela`; JSON) |

**`planejamento_log_publicacao`**: cada vez que a macro tenta publicar.
| Coluna | Tipo | Campo de hoje (`_log_publicacao.txt`, separado por TAB) |
|---|---|---|
| em | datetime2 | 1ª coluna |
| usuario | nvarchar(60) | 2ª (login) |
| obra_texto | nvarchar(120) | 3ª |
| data_status | date | 4ª |
| resultado | nvarchar(200) | 5ª ("OK (1,5 s)", "SEM DATA DE STATUS", "ERRO: …") |

> O `_log_publicacao.txt` está gravado em Windows-1252 (acentos), não em UTF-8: na migração, ler com essa codificação.

---

## 3. Relacionamentos

```
comum_obra ─┬─ gerencial_cabecalho ─┬─< gerencial_no (árvore: pai_id) ─┬─< gerencial_valor_mes
            │                       │                                  └─< gerencial_forecast
            │                       ├─< gerencial_vinculo ─< gerencial_vinculo_linha >─ gerencial_no
            │                       │        └─> apuracao_categorias (opcional; hoje pelo nome)
            │                       ├─< gerencial_apuracao_mes ─< gerencial_apuracao_categoria
            │                       │        └─> apuracao_salvamentos
            │                       └─< gerencial_rascunho
            ├─< comum_obra_apelido (sistema 'cronograma' = nome usado no Project)
            └─< planejamento_publicacao ─┬─< planejamento_tarefa
                                         └─< planejamento_coluna_tela
comum_usuario ─< alterado_por (todas) · planejamento_publicacao.publicado_por
comum_arquivo ─< gerencial_cabecalho.arquivo_origem_id · planejamento_publicacao.arquivo_id
```

- **Gerencial × Apuração:** o Gerencial lê, por obra e mês, a soma das classificações da Apuração por categoria. Entram só CJI3, sem provisórias, e só as etiquetas com `entra_no_gerencial = 1`. Na web vira a view `apuracao_vw_mes_categoria` (definida no documento da Apuração). A Apuração, por sua vez, lê `gerencial_no` e `gerencial_vinculo` para avisar "categoria sem ligação no Gerencial".
- **Base do Dashboard (painel):** hoje lê os **gerenciais em Excel** da pasta da equipe, não o `Gerencial_<OBRA>.json`. A troca está no documento do painel.
- **Planejamento × Painel / Curva das Obras:** hoje não se ligam. Na web, `planejamento_publicacao` dá o % físico e as datas por obra e mês de status, se o Painel quiser usar.

**Tabelas comuns usadas** (todas já estão no documento geral; nada novo pedido): `comum_obra`, `comum_obra_apelido` (`sistema = 'cronograma'` para o nome do Project; o Gerencial usa o nome da obra = Conexão BI), `comum_usuario`, `comum_permissao`, `comum_arquivo`, `comum_historico`.

---

## 4. O que vira upload

| Hoje | Na web | Para onde vai |
|---|---|---|
| **Importar Gerencial (Excel)**: o analista escolhe o arquivo | Mesmo botão, com upload | Excel → Blob (`gerencial/importacoes/<obra>/…`, `comum_arquivo` tipo `gerencial_excel`); árvore, valores e forecast → tabelas `gerencial_`. A conferência da tela (Excel × ferramenta) continua igual. |
| **Trazer apuração do mês**: escolher o `Apuracao_<OBRA>.json` ou uma planilha antiga | Sem arquivo: a página pede à API a apuração da obra/mês. Planilha **antiga** (.xlsx) continua como upload, para meses de antes da ferramenta. | Planilha antiga → Blob (tipo `apuracao_antiga`) |
| **Macro do MS Project** grava JSON na pasta do OneDrive | Opção A: a macro envia o mesmo JSON para `POST /api/planejamento/publicacoes` (HTTPS, com token). Opção B: a macro continua gravando o JSON e a página tem "Enviar cronograma". | JSON original → Blob (`planejamento/<obra>/<data>.json`); conteúdo → tabelas `planejamento_` |
| Gerar PDF | Igual (impressão do navegador) | — |

> Macro (opção A): o VBA consegue chamar a API com `MSXML2.ServerXMLHTTP`. É um programa conversando com a internet a partir do Project, então **precisa do OK da TI** (regra de não gerar alerta). Até lá, a opção B é a mais segura.

---

## 5. O que muda no código na fase 2 (o visual não muda)

Criar `js\api.js` comum (chamadas à API com o login) e trocar só as funções de pasta e arquivo.

### Gerencial (`modulos\gerencial\js\gerencial.js`)
| Função de hoje | Na web |
|---|---|
| `PASTAS`, `conectarPasta`, `liberarPasta`, `verificarPastas`, `statusPastas`, `telaConexao` | Saem (login) |
| `lerDePara`, `lerEtiquetas` | `GET /api/comum/obras` e `GET /api/apuracao/etiquetas` |
| `listarObras` | `GET /api/gerencial/obras` (obra, referência, nº de itens) |
| `abrirObra`, `lerJson` | `GET /api/gerencial/obras/{id}` (árvore + valores + forecast + vínculos + apurações + rascunhos), no mesmo formato de `S.dados` que a tela já usa, para não mexer no desenho |
| `salvar` | `PUT /api/gerencial/obras/{id}` (com controle de versão: se outra pessoa salvou antes, avisa) |
| `lerGerencialExcel` + `gravarImportacao` | Leitura do Excel **fica na página** (regra igual, já conferida com o Excel); grava com `POST /api/gerencial/importacoes` (arquivo + resultado) |
| `lerApuracao`, `carregarApu`, `apuDaPasta` | `GET /api/apuracao/obras/{id}/mes-categoria?mes=aaaa-mm` (mesmo formato `{ meses, fora }`). Planilha antiga: continua lida na página. |
| `salvarRascunho`, `lancar`, `finalizarMes` | Continuam iguais na tela; gravam no `salvar` |
| Cálculos (`calcItem`, `valorFc`, `valorMes`, `totaisBloco`) | **Não mudam** (a API pode repetir só para relatórios) |

### Planejamento (`modulos\planejamento\js\planejamento.js` + macro)
| Função de hoje | Na web |
|---|---|
| `conectarPasta`, `liberarPasta`, `statusPasta`, `telaConexao` | Saem |
| `lerIndice` (varre `<Obra>\<data>.json`) | `GET /api/planejamento/publicacoes` (obra, datas, última) |
| `lerRetrato`, `lerTudo` | `GET /api/planejamento/publicacoes/{id}` devolvendo **o mesmo JSON `visao-planejamento-1`** (a tela e o `preparar` não mudam) |
| Desenho, marcos, aprovações, farol, PDF | Não mudam |
| `Publicador.bas` (macro) | Opção A: trocar a gravação de arquivo por envio HTTPS (depois do OK da TI). Opção B: não muda. |

### Central (`Planejamento e Controle\index.html`, `js\carga-inicial.js`)
| Hoje | Na web |
|---|---|
| Cartões | Iguais |
| Carga inicial do BD | Sai da página; a lógica (`carga-inicial.js`) vira script de migração da TI |

---

## 6. Pendências e perguntas para a TI
- Macro do Project enviando direto para a API (opção A) ou upload pela página (opção B)?
- `gerencial_apuracao_categoria.distribuicao` e `gerencial_rascunho.conteudo` em JSON (simples) ou em tabelas filhas?
- Perfis: quem pode importar/editar o Gerencial e finalizar o mês (hoje qualquer um com a pasta).
- Ligação categoria × linha do Gerencial: hoje é **pelo nome**. Na web, guardar também o `apuracao_categorias.id` para não quebrar quando o nome mudar.
- Migração: em 04/11 havia 12 obras com cronograma publicado (14 retratos em `Banco de dados\Cronograma`). A pasta `Gerenciais` hoje está vazia (nenhum Gerencial salvo pela página ainda), então nada a migrar do Gerencial por enquanto.
