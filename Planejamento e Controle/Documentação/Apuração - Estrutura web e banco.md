# Apuração de Custos — Estrutura web e banco de dados (para a TI publicar no Azure)

> Fase 1 = só documento. Nenhuma linha de código foi mudada. Levantado do código em 04/11/2026
> (`Planejamento e Controle\modulos\apuracao\js\apuracao.js`, `resumo.js`, `excel.js`, `js\comum.js`, `js\carga-inicial.js`).
> O documento geral (arquitetura, índice e tabelas `comum_`) fica com a conversa **Produção Conectada**.

## 0. Resumo em uma página

- **Hoje:** a página é HTML/JS aberta no Edge (`file://`). Ela lê e grava arquivos direto nas pastas do OneDrive pela File System Access API.
  As pastas ficam em `Banco de dados\Planejamento e Controle\Apuração de Custos\`:

  | Pasta | Conteúdo |
  |---|---|
  | `Categorias` | `BD_Categorias.xlsx`, `De_Para_Empreendimentos.xlsx`, `Etiquetas.xlsx`, `tipo_categoria.xlsx` |
  | `Extrações` | relatórios do SAP em `.xlsx` e 3 JSON de apoio |
  | `Apuracoes` | um `Apuracao_<OBRA>.json` por obra, com o trabalho do analista |

- **Na web:** o mesmo visual, com dados vindos de uma API.
  - Tudo o que hoje é arquivo de trabalho vira **tabela** (prefixo `apuracao_`).
  - Os arquivos que a pessoa traz (extração do SAP, planilhas antigas) passam a ser **upload**: o arquivo original vai para o **Azure Blob Storage** e as linhas vão para as tabelas.
- **Coração da apuração:** cada lançamento do SAP (`apuracao_lancamentos`) recebe uma ou mais **classificações** (`apuracao_classificacoes`), com mês, categoria, valor e etiqueta. Mais de uma classificação acontece quando o analista divide a linha.

---

## 1. Telas da Apuração: o que cada uma lê e grava

| # | Tela / janela (id no `index.html`) | Lê | Grava |
|---|---|---|---|
| 1 | **Abertura** (`telaAbertura`) e **Conexão das pastas** (`telaConexao`) | Pastas guardadas no navegador | Lugar das pastas no navegador (IndexedDB `apuracaoObras`, loja `pastas`). **Na web some**: login no lugar de pastas. |
| 2 | **Escolha da obra** (`dlgObra`) | De-Para; lista de extrações e projetos de cada uma; data da última apuração de cada obra; `Projetos_SAP.json` e `Projetos_SAP_ignorados.json` (avisos de projeto novo) | Índice das extrações no navegador (IndexedDB `apuracaoObras/indice`) |
| 3 | **Menu da obra** (`telaMenu`: cartões Apuração / Resumo) | Mesmo da tela 2 | — |
| 4 | **Apuração**, a tabela de trabalho (`#app` em `telaEdicao`) | Apuração salva da obra; extrações da obra; BD_Categorias; tipos; etiquetas; Gerencial da obra (`Gerencial_<OBRA>.json`, só para avisar categoria sem ligação) | Em memória: mês, categoria, tipo da linha, observação, etiqueta, divisão, linha provisória, "alteração conferida". Só grava no **Salvar apuração** (tela 10). |
| 5 | **Dividir lançamento** (`dlgDiv`) | Lançamento | Partes (mês, categoria, valor, observação, etiqueta), em memória |
| 6 | **Linha provisória** (`dlgProv`) e alerta (`dlgAlertaProv`) | — | Linha sem SAP (nome, valor, mês, categoria, observação), em memória |
| 7 | **Alterados no SAP** (`dlgAlt`) | Valor anterior × valor novo | Marca "conferida", em memória |
| 8 | **Categorias e tipos** (`dlgCat`) e **Outro tipo** (`dlgTipo`) | BD_Categorias, `tipo_categoria.xlsx`, `Etiquetas.xlsx` | `BD_Categorias.xlsx` (categoria nova, removida, etiqueta padrão, TIPO), `tipo_categoria.xlsx`, `Etiquetas.xlsx` |
| 9 | **De-Para de obras** (`dlgDP`) | `De_Para_Empreendimentos.xlsx`, `Projetos_SAP.json` | `De_Para_Empreendimentos.xlsx` (liga projeto do SAP a obra), `Projetos_SAP_ignorados.json` |
| 10 | **Salvar apuração** (botão) | — | `Apuracao_<OBRA>.json` (substitui o anterior; o OneDrive guarda as versões). Na 1ª vez aposenta o `.xlsx` antigo como `Backup_…xlsx`. |
| 11 | **+ Nova extração** (menu ⋯) | Arquivo `.xlsx` escolhido | Cópia do arquivo na pasta `Extrações` |
| 12 | **Verificar novidades** (menu ⋯) e **↻ Atualizar** | Pastas Extrações e Categorias (data dos arquivos) | — (relê e junta as linhas novas) |
| 13 | **Resumo** (`#resumo`): árvore Grupo › Tipo › Categoria × meses, painel de insights e notas do mês | Mesmo da tela 4 | Notas do mês (vão junto no Salvar apuração); preferências da tela (localStorage) |
| 14 | **Organizar estrutura do Resumo** (`dlgOrg`) | BD_Categorias (GRUPO, TIPO, ORDEM); opcionalmente o RESUMO de uma planilha antiga | `BD_Categorias.xlsx` (colunas GRUPO, TIPO e ORDEM da obra) |
| 15 | **Exportar Excel** (botão) | Linhas em memória | Só **download** (abas Painel, Dinâmica e Dados), feito no navegador. **Fica igual na web.** |
| 16 | **Importar apuração anterior** (`dlgImpAnt`) e **Gerar BD pelas planilhas dos analistas** | Planilhas antigas dos analistas | BD_Categorias e/ou mês e categoria nas linhas. Carga de uma vez só. |
| 17 | **Carga inicial do BD** (na Central, `js\carga-inicial.js`) | Planilhas de apuração de todas as obras | BD_Categorias e `Apuracao_<OBRA>.json` de todas as obras. Carga de uma vez só (PROVISÓRIO). |

**Quem mais lê os dados da Apuração:**
- **Gerencial** lê o `Apuracao_<OBRA>.json` (soma do mês por categoria), o De-Para e o `Etiquetas.xlsx`.
- O tipo final de uma linha é `TipoLinha` se estiver preenchido; senão, o TIPO da categoria no BD_Categorias.

---

## 2. Arquivos de hoje → tabelas

Convenções de todas as tabelas:
- `id` (chave primária, `bigint identity`) e as colunas de controle `criado_em datetime2`, `alterado_em datetime2` e `alterado_por` (FK `comum_usuario.id`).
- Nomes sem acento, em snake_case.
- `mes` = `date` no dia 1.
- Valores em `decimal(18,2)`, percentuais em `decimal(9,6)`. Quantidade fica em `decimal(18,3)`, porque o SAP traz 3 casas.

Nas tabelas abaixo, as colunas de controle ficam subentendidas.

### 2.1 Mapa arquivo → tabela

| Arquivo hoje (pasta) | Formato | Vira | Observação |
|---|---|---|---|
| `Apuracao_<OBRA>.json` (Apuracoes) | JSON `apuracao-historico-1`: `colunas` + `linhas` + `notas` | `apuracao_lancamentos` + `apuracao_classificacoes` + `apuracao_notas_mes` + `apuracao_salvamentos` | É o arquivo principal. Hoje uma linha por **parte**: lançamento dividido = várias linhas com a mesma `Chave Origem`. |
| `SAP_<OBRA>.xlsx` e outros `.xlsx` de extração (Extrações) | Excel do SAP (CJI3 / ME2L) | Blob + `apuracao_extracoes` + linhas em `apuracao_lancamentos` | Upload. |
| `BD_Categorias.xlsx` (Categorias) | Excel: CATEGORIA FINAL, OBRA, OBRA / OUTROS, TIPO, GRUPO, ORDEM | `apuracao_categorias` | Estrutura da obra. |
| `tipo_categoria.xlsx` (Categorias) | Excel: TIPO, CATEGORIA FINAL, OBRA | `apuracao_tipos` (lista) | Hoje o TIPO do BD_Categorias vale antes deste arquivo; na web fica só a lista de tipos. |
| `Etiquetas.xlsx` (Categorias) | Excel: ETIQUETA, ENTRA NO GERENCIAL | `apuracao_etiquetas` | Sem o arquivo valem OBRA (entra) e OUTROS (não entra). |
| `De_Para_Empreendimentos.xlsx` (Categorias) | Excel: CONEXAO BI, CONEXAO GCP, NomeApresentação | **`comum_obra`** (CONEXAO BI → `nome`, NomeApresentação → `nome_apresentacao`) + **`comum_obra_apelido`** (CONEXAO GCP → `apelido`, `sistema = 'sap_projeto'`) | Tabelas comuns, definidas no documento geral. |
| `Projetos_SAP.json` (Extrações) | JSON: `projetos[]` (nome, linhas_cji3, valor_cji3, linhas_me2l, primeira, ultima, visto_desde, novo) | **`comum_projeto_sap`** (nome, obra_id, primeira_data, ultima_data, visto_desde, cancelado) | Lista de projetos da Urba no SAP. Na web, atualizada a cada upload de extração. As contagens (linhas, valor) saem de consulta em `apuracao_lancamentos`. "Novo" = `visto_desde` recente e sem `obra_id`. |
| `Projetos_SAP_ignorados.json` (Extrações) | JSON: `projetos[]`, `atualizado_em` | `apuracao_projeto_sap_ignorado` (2.10) | "Não incluir" no De-Para vale para todos os analistas. |
| `Coleta_SAP_status.json` (Extrações) | JSON da coleta automática (desligada em 30/10) | — (não migra) | `apuracao_extracoes` guarda o resumo de cada arquivo. |
| `backup_BD_Categorias_*.xlsx`, `Backup_Apuracao_*.xlsx` | cópias | — | Na web o histórico fica no banco (`alterado_em/por`) e em `apuracao_salvamentos`. |
| IndexedDB `apuracaoObras` (`pastas`, `indice`), `apuracaoCache` (`planilhas`) | navegador | — | Só existe por causa das pastas. Some na web. |
| localStorage `apuracaoObras.bases.v1`, `.colunas.v1`, `.resumo.painel.v1`, `.resumo.visao.v1`, densidade da tela | navegador | — | Preferências de tela: continuam no navegador. |

### 2.2 `apuracao_extracoes` — cada arquivo do SAP enviado

| Coluna | Tipo | Chave | De onde vem | Quem grava |
|---|---|---|---|---|
| id | bigint | PK | — | API |
| nome_arquivo | nvarchar(260) | | nome do arquivo enviado | API (upload) |
| arquivo_id | bigint | FK `comum_arquivo` (`modulo = 'apuracao'`, `tipo = 'extracao_sap'`) | arquivo original no Blob (`apuracao/extracoes/aaaa/mm/<id>_<nome>.xlsx`) | API |
| tamanho_bytes | bigint | | arquivo | API |
| data_arquivo | datetime2 | | data do arquivo no computador da pessoa | página (no upload) |
| obra_principal_id | bigint | FK `comum_obra` | obra com mais linhas no arquivo (via De-Para) | API |
| linhas_total | int | | linhas lidas | API |
| linhas_novas | int | | linhas que não existiam | API |
| linhas_alteradas | int | | linhas com valor mudado no SAP | API |
| situacao | varchar(20) | | `lida` · `erro` · `nao_e_extracao` | API |
| erro | nvarchar(1000) | | mensagem, se houver | API |

### 2.3 `apuracao_lancamentos` — uma linha por lançamento do SAP (ou provisório)

Regra de "mesma linha" (função `idLinha`, igual à de hoje):
- CJI3 → `fonte + Nº Doc`.
- ME2L → `fonte + Doc. compras + Item`.
- Se o mesmo id aparece 2 vezes no mesmo arquivo, usa a **chave** (hash dos campos, função `lerExtracao`).

Quando chega extração nova, vale a versão mais recente do lançamento. Se o valor mudou, a linha vira **ALTERADA** (`aplicarAlteracao`).

| Coluna | Tipo | Chave | Campo de hoje (JSON / SAP) | Quem grava |
|---|---|---|---|---|
| id | bigint | PK | — | API |
| obra_id | bigint | FK `comum_obra` | Conexão BI | API (upload) |
| chave | varchar(40) | UNIQUE (obra_id, chave) | `Chave` (hash; provisória = `PROV-…`) | API |
| id_sap | nvarchar(120) | índice (obra_id, id_sap) | calculado: `CJI3\|N\|<NumDoc>` / `ME2L\|P\|<DocCompras>\|<Item>` | API |
| fonte | varchar(10) | | `Fonte` (CJI3 / ME2L) | API |
| classe_custo | nvarchar(20) | → `comum_classe_custo.classe` | `Classe de Custo` | API |
| desc_classe_custo | nvarchar(200) | | `Descrição Classe Custo` | API |
| empresa | nvarchar(20) | | `Empresa` | API |
| centro | nvarchar(20) | (FK `comum_centro_custo`, se a TI quiser) | `Centro` | API |
| projeto_sap | nvarchar(200) | → `comum_projeto_sap.nome` | `Descrição do Projeto` | API |
| pep_superior | nvarchar(200) | | `Descrição do PEP Superior` | API |
| pep | nvarchar(200) | | `Descrição do PEP` | API |
| objeto | nvarchar(200) | | `Denominação de Objeto` | API |
| texto_partida | nvarchar(500) | | `Texto Partida` (provisória: nome do item) | API / analista |
| doc_compras | nvarchar(20) | | `Doc. compras` | API |
| item | nvarchar(10) | | `Item` | API |
| material | nvarchar(40) | | `Material` | API |
| texto_material | nvarchar(200) | | `Texto Breve Material` | API |
| um | nvarchar(10) | | `UM` | API |
| quantidade | decimal(18,3) | | `Qtd. total entrada` (dividida: `Qtd Original`) | API |
| valor | decimal(18,2) | | `Valor` (dividida: `Valor Original`) | API |
| periodo | varchar(4) | | `Período` | API |
| ano | varchar(4) | | `Ano` | API |
| data_doc | date | | `Data doc.` | API |
| num_doc | nvarchar(40) | | `Nº Doc` | API |
| fornecedor | nvarchar(20) | | `Fornecedor` | API |
| desc_fornecedor | nvarchar(200) | | `Desc. Forn` | API |
| provisorio | bit | | `Provisório` = Sim | analista |
| extracao_id | bigint | FK `apuracao_extracoes` | arquivo que trouxe a versão atual | API |
| primeira_extracao_id | bigint | FK `apuracao_extracoes` | arquivo que trouxe a linha pela 1ª vez (marca NOVA) | API |
| alterada_sap | bit | | `Alteração SAP` preenchida | API (upload) / analista (conferir) |
| valor_anterior_sap | decimal(18,2) | | `Valor Anterior SAP` | API |
| nota_alteracao | nvarchar(300) | | `Alteração SAP` (texto "R$ x → R$ y · arquivo · data") | API |
| marca_analista | nvarchar(60) | | `Marca do Analista` (ex.: ANTIGO) | carga / analista |
| linha_origem | int | | ordem na tela (`LinhaOrigem`) | API |

### 2.4 `apuracao_classificacoes` — o trabalho do analista (uma linha por parte)

Lançamento **não dividido** = 1 linha (`parte = 1`, `total_partes = 1`). **Dividido** = N linhas; a soma de `valor` tem de dar o `valor` do lançamento (hoje conferido em `confirmarDivisao`).

| Coluna | Tipo | Chave | Campo de hoje | Quem grava |
|---|---|---|---|---|
| id | bigint | PK | — | API |
| lancamento_id | bigint | FK `apuracao_lancamentos` · UNIQUE (lancamento_id, parte) | `Chave Origem` / `Chave` | analista |
| parte | smallint | | `Parte` "n/N" → n | analista |
| total_partes | smallint | | `Parte` "n/N" → N | analista |
| mes | date (dia 1) | | `Mês Apuração` ("Ago/26" → 2026-08-01) | analista |
| categoria_id | bigint | FK `apuracao_categorias` (nulo = sem categoria) | `Categoria` | analista |
| categoria_texto | nvarchar(200) | | `Categoria` (guarda o nome mesmo se a categoria sair do BD; hoje é assim) | analista |
| valor | decimal(18,2) | | `Valor` da parte | analista |
| quantidade | decimal(18,3) | | proporcional ao valor (calculada como hoje) | API |
| observacao | nvarchar(1000) | | `Observação` | analista |
| etiqueta_id | bigint | FK `apuracao_etiquetas` (nulo = sem etiqueta = OBRA) | `Obra / Outros` | analista |
| tipo_linha | nvarchar(100) | | `Tipo da Linha` (vazio = segue o tipo da categoria) | analista |
| categoria_automatica | bit | | `Categoria Automática` = Sim (selo AUTO) | API / analista |
| aviso_gerencial_visto | bit | | `Aviso Gerencial Visto` = Sim | analista |

### 2.5 `apuracao_categorias` — estrutura de cada obra (BD_Categorias)

| Coluna | Tipo | Chave | Campo de hoje | Quem grava |
|---|---|---|---|---|
| id | bigint | PK | — | API |
| obra_id | bigint | FK `comum_obra` · UNIQUE (obra_id, nome) | `OBRA` | analista (Categorias) / carga |
| nome | nvarchar(200) | | `CATEGORIA FINAL` (maiúsculas) | analista |
| etiqueta_padrao_id | bigint | FK `apuracao_etiquetas` (nulo = OBRA) | `OBRA / OUTROS` | analista |
| tipo_id | bigint | FK `apuracao_tipos` | `TIPO` (ex.: FORA DA APURAÇÃO, ESTOQUE, LIXO, RATEIOS…) | analista / Organizar estrutura |
| grupo | nvarchar(100) | | `GRUPO` (nível 1 do Resumo, ex.: LOTEAMENTO / CONTRAPARTIDA) | Organizar estrutura |
| ordem | int | | `ORDEM` (posição no Resumo) | Organizar estrutura |
| ativa | bit | | removida = 0 (hoje some da planilha) | analista |

Regra que a TI precisa manter: os **tipos FORA DA APURAÇÃO, ESTOQUE e LIXO** e toda linha **ME2L** ficam **fora do total** da apuração (função `naoEntra` no `resumo.js`). Vale o SUBTOTAL do RESUMO do analista.

### 2.6 `apuracao_tipos` (lista de tipos)

| Coluna | Tipo | Chave | Campo de hoje | Quem grava |
|---|---|---|---|---|
| id | bigint | PK | — | API |
| nome | nvarchar(100) | UNIQUE | `TIPO` (`tipo_categoria.xlsx` / coluna TIPO do BD) | analista ("+ tipo") |
| ativo | bit | | removido = 0 | analista |

### 2.7 `apuracao_etiquetas` (OBRA / OUTROS / …)

| Coluna | Tipo | Chave | Campo de hoje | Quem grava |
|---|---|---|---|---|
| id | bigint | PK | — | API |
| nome | nvarchar(60) | UNIQUE | `ETIQUETA` | analista |
| entra_no_gerencial | bit | | `ENTRA NO GERENCIAL` (OBRA sempre 1) | analista |
| ativa | bit | | removida = 0 | analista |

### 2.8 `apuracao_notas_mes` (notas do mês no Resumo)

| Coluna | Tipo | Chave | Campo de hoje | Quem grava |
|---|---|---|---|---|
| id | bigint | PK | — | API |
| obra_id | bigint | FK `comum_obra` · UNIQUE (obra_id, mes) | `obra` do JSON | analista |
| mes | date (dia 1) | | chave de `notas` ("Ago/26") | analista |
| texto | nvarchar(max) | | texto da nota | analista |

### 2.9 `apuracao_salvamentos` — cada "Salvar apuração" (substitui o histórico de versões do OneDrive)

| Coluna | Tipo | Chave | De onde vem | Quem grava |
|---|---|---|---|---|
| id | bigint | PK | — | API |
| obra_id | bigint | FK `comum_obra` | obra aberta | API |
| salvo_em | datetime2 | | `salvoEm` do JSON | API |
| salvo_por | bigint | FK `comum_usuario` | login | API |
| linhas | int | | linhas salvas | API |
| total_valor | decimal(18,2) | | soma do valor salvo | API |
| pendentes | int | | linhas sem mês ou categoria (hoje o aviso antes de salvar) | API |
| arquivo_id | bigint | FK `comum_arquivo` (`tipo = 'apuracao_json'`) | cópia do salvamento no formato JSON de hoje (`apuracao-historico-1`), para auditoria e para quem ainda lê o arquivo durante a troca | API |

### 2.10 `apuracao_projeto_sap_ignorado` — projetos do SAP que a Apuração não quer ver

| Coluna | Tipo | Chave | Campo de hoje | Quem grava |
|---|---|---|---|---|
| id | bigint | PK | — | API |
| projeto_sap_id | bigint | FK `comum_projeto_sap` · UNIQUE | nome em `Projetos_SAP_ignorados.json` | analista ("Não incluir" no De-Para) |

---

## 3. Relacionamentos

```
comum_obra ─┬─< comum_obra_apelido (sistema 'sap_projeto')
             ├─< comum_projeto_sap ─< apuracao_projeto_sap_ignorado
             │      (projeto_sap do lançamento acha a obra pelo apelido / obra_id do projeto)
             ├─< apuracao_lancamentos ─< apuracao_classificacoes >─ apuracao_categorias ─> apuracao_tipos
             │        │                          │                        └─> apuracao_etiquetas (padrão)
             │        └─> apuracao_extracoes     └─> apuracao_etiquetas
             ├─< apuracao_categorias
             ├─< apuracao_notas_mes
             └─< apuracao_salvamentos
comum_usuario ─< (alterado_por de todas) / apuracao_salvamentos.salvo_por
```

- **Obra × projeto do SAP:** um lançamento entra na obra pelo projeto (`Descrição do Projeto`). O De-Para liga cada projeto a uma obra; uma obra pode ter vários projetos (ex.: LOTEAMENTO… e CONTRA PARTIDA…).
- **Categoria × Gerencial:** a categoria da Apuração casa com a **linha do Gerencial** pelo nome. Quando o nome se repete, usa "nome · bloco". O Gerencial também guarda vínculos próprios. As tabelas `gerencial_` serão definidas no documento do Gerencial. A Apuração só **lê** essa ligação, para mostrar o aviso "categoria sem ligação no Gerencial".
- **Gerencial lê da Apuração:** soma por obra, mês e categoria das classificações cuja etiqueta tem `entra_no_gerencial = 1`. Na web isso vira uma consulta (view `apuracao_vw_mes_categoria`) em vez de abrir o JSON.

**Tabelas comuns que a Apuração usa** (já definidas em `Produção Conectada - Estrutura web (para a TI).md`, seção 3; nada novo foi pedido):

| Tabela comum | Para quê na Apuração | Hoje vem de |
|---|---|---|
| `comum_obra` | a obra (nome = Conexão BI; nome_apresentacao) | De_Para (CONEXAO BI, NomeApresentação) |
| `comum_obra_apelido` (`sistema = 'sap_projeto'`) | De-Para: projeto do SAP → obra | De_Para (CONEXAO GCP) |
| `comum_projeto_sap` | lista de projetos do SAP e aviso de projeto novo | Projetos_SAP.json |
| `comum_centro_custo`, `comum_classe_custo` | descrição de centro e classe dos lançamentos (opcional) | colunas Centro e Classe de Custo das extrações |
| `comum_usuario` / `comum_permissao` | quem salvou; quem pode mudar categorias, De-Para e etiquetas | — (hoje não existe usuário) |
| `comum_arquivo` | extrações enviadas, planilhas antigas e cópia JSON de cada salvamento no Blob | arquivos das pastas Extrações e Apuracoes |
| `comum_historico` (opcional) | quem mudou categoria, etiqueta, De-Para | cópias `backup_BD_Categorias_*` |

---

## 4. O que vem de fora e passa a ser upload

| Hoje | Na web | Para onde vai |
|---|---|---|
| Analista baixa a extração do SAP (CJI3/ME2L) e coloca em `Extrações` ou usa **+ Nova extração** | Botão **Enviar extração** (mesmo lugar no menu ⋯) | Arquivo original → Blob `apuracao/extracoes/…`; linhas → `apuracao_extracoes` + `apuracao_lancamentos` (a API junta com o que já existe, com a mesma regra de hoje: nova, alterada ou igual) |
| `SAP_<OBRA>.xlsx` gravados pela coleta antiga | Entram uma vez na carga da migração | Mesmo caminho acima |
| Planilha antiga do analista (**Importar apuração anterior**, **Gerar BD**) | Upload na mesma janela | Arquivo → Blob `apuracao/planilhas-antigas/…`; resultado → `apuracao_classificacoes` e `apuracao_categorias` |
| RESUMO de uma planilha (**Organizar estrutura → copiar da planilha**) | Upload na mesma janela | Arquivo → Blob; resultado → `apuracao_categorias` (grupo, tipo, ordem) |
| Carga inicial do BD (Central) | Feita uma vez pela TI na migração (a página PROVISÓRIO sai) | Todos os `Apuracao_<OBRA>.json` → tabelas; BD_Categorias / Etiquetas / tipo_categoria / De_Para → tabelas |
| **Exportar Excel** | Igual (o navegador monta o Excel) | Download para a pessoa. Nada vai para o servidor. |

**Ler o Excel no servidor ou na página?** Hoje a página já tem um leitor de `.xlsx` rápido e sem biblioteca externa (`js\comum.js` + `abrirXlsx`).
- **Opção A (recomendada para começar):** a página lê o Excel como hoje e manda para a API as linhas já prontas, junto com o arquivo original para o Blob. Muda pouco o código e mantém a mesma regra de leitura.
- **Opção B:** a API lê o Excel no Azure, com o código da regra portado para o servidor.

A decisão é da TI.

---

## 5. O que muda no código na fase 2 (o visual não muda)

Ideia: criar um arquivo `js\api-apuracao.js` com as chamadas à API e trocar **só** as funções que leem e gravam pasta. Desenho da tela, Resumo, Excel e regras ficam como estão.

| Função de hoje (`apuracao.js`, salvo indicação) | O que faz hoje | Na web |
|---|---|---|
| `PASTAS`, `conectarPasta`, `liberarPasta`, `verificarPastas`, `procurarPastas`, `reencontrarPastas`, `usarEco`, telas `telaConexao` | Conectar pastas do OneDrive | Saem. Entra o login (Microsoft Entra ID) |
| `lerBasesDaPasta`, `lerDePara`, `lerCategorias`, `lerTipos`, `lerEtiquetas` | Lê os 4 Excel da pasta Categorias | `GET /api/apuracao/bases` (obras e De-Para, categorias, tipos, etiquetas) |
| `listarObras`, `indexarExtracoes`, `lerColetaSAP`, `projetosNovosSAP` | Varre Extrações e Apurações | `GET /api/apuracao/obras` (obra, nº de extrações, última extração, último salvamento, situação Nova / Extração nova / Em dia) e `GET /api/comum/projetos-sap?novos=1` (sem os ignorados da Apuração) |
| `abrirObra` + `lerExtracao`, `consolidar`, `mesclar`, `aplicarAlteracao`, `idLinha` | Abre a obra e junta apuração salva + extrações | `GET /api/apuracao/obras/{id}/lancamentos` já devolve a junção pronta (NOVA e ALTERADA marcadas). As 5 funções de regra vão para a API **com a mesma lógica** (a chave/hash tem de dar igual para não duplicar linha). |
| `adicionarExtracao` | Copia o .xlsx para a pasta | `POST /api/apuracao/extracoes` (arquivo + linhas) |
| `exportar` + `linhasExportacao`, `historicoJson` | Grava `Apuracao_<OBRA>.json` | `PUT /api/apuracao/obras/{id}/classificacoes` (só o que mudou, com controle de versão: se outra pessoa salvou antes, avisa em vez de sobrescrever) + `PUT …/notas` |
| `salvarCategorias`, `salvarEtiquetas`, `reescreverTabelaXlsx`, `anexarLinhasXlsx` | Reescreve BD_Categorias / tipo_categoria / Etiquetas | `POST/PUT/DELETE /api/apuracao/categorias`, `…/tipos`, `…/etiquetas` |
| `gravarEstruturaBD`, `salvarOrg`, `copiarEstruturaPlanilha` (`resumo.js`) | Grava GRUPO/TIPO/ORDEM | `PUT /api/apuracao/obras/{id}/estrutura` |
| `salvarDePara`, `gravarIgnorados` | Grava De_Para e ignorados | `POST/DELETE /api/comum/obra-apelido` (sistema sap_projeto), `POST /api/apuracao/projetos-sap-ignorados` |
| `lerGerencialObra` | Lê `Gerencial_<OBRA>.json` | `GET /api/gerencial/obras/{id}/itens` (definida pelo Gerencial) |
| `verificarNovidades`, `assinaturaBases`, `atualizarBase` | Compara datas dos arquivos | `GET /api/apuracao/obras/{id}/novidades?desde=<data>` (continua só pelo botão; nada fica conferindo sozinho) |
| Cache IndexedDB (`apuracaoCache`, `apuracaoObras/indice`) e `pre-carregar.js` | Evitar reler Excel | O cache de Excel sai. O `UC.lerComCache` pode guardar a resposta da API (regra "tudo parece instantâneo"). |
| `exportarExcel`, `excel.js` | Gera Excel no navegador | **Não muda.** |
| `js\carga-inicial.js` (Central) | Carga das planilhas | Vira script de migração da TI. A página sai. |

**Cuidados para não mudar resultado:**
1. A chave do lançamento (`hash` de fonte, Nº Doc, Doc. compras, item, data, valor, quantidade, texto e classe) e o `idLinha` têm de ser **idênticos** na API.
2. Divisão: a soma das partes = valor do lançamento. Quando o SAP muda o valor, as partes são ajustadas na proporção (`aplicarAlteracao`).
3. Mês guardado como data (dia 1); a tela continua mostrando "Ago/26".
4. Conferência depois da migração, obra por obra: total da tela, Painel do Excel e Dinâmica iguais aos de hoje.
5. O Gerencial e o Power BI continuam funcionando durante a troca: a API pode gravar também a "foto" no formato JSON de hoje (`apuracao_salvamentos.arquivo_id`).

---

## 6. Pendências e perguntas para a TI

- Ler o Excel na página ou na API (seção 4)?
- `comum_`: este documento usa os nomes do documento geral (`comum_obra`, `comum_obra_apelido`, `comum_projeto_sap`, `comum_usuario`, `comum_arquivo`…), conferidos em 04/11/2026. Se lá mudar, mudar aqui.
- `Projetos_SAP.json` e `Coleta_SAP_status.json` estão na pasta `Extrações`, mas **pararam em 26/10/2026**: vinham da coleta automática, que foi removida. A fonte oficial da ligação projeto do SAP → obra é o `De_Para_Empreendimentos.xlsx` (Conexão GCP → Conexão BI), como no documento geral.
- Os ids das tabelas `comum_` estão como `int` no documento geral e os da Apuração como `bigint` (lançamentos passam de milhões). A FK segue o tipo da tabela de destino.
- Perfis de acesso: quem pode mudar categorias, De-Para e etiquetas (hoje qualquer um com a pasta).
- Volume **medido em 04/11/2026** nos arquivos reais: **11 apurações** (`Apuracao_<OBRA>.json`) com **78.898 linhas**, das quais 1.678 são partes de lançamentos divididos. Os outros 10 arquivos da pasta Apuracoes são `Backup_*.xlsx` (não migram). Extrações: 30 arquivos, 30,3 MB.

  | Obra | Linhas | Partes |
  |---|---|---|
  | PARQUE VITÓRIA | 19.462 | 0 |
  | RESERVA MONTE MOR | 11.665 | 376 |
  | RESERVA VOTORANTIM | 10.685 | 151 |
  | ESMERALDAS | 9.642 | 498 |
  | MANTIQUEIRA | 9.357 | 17 |
  | SMART URBA RIBEIRÃO | 7.641 | 40 |
  | BEM VIVER PRUDENTE | 4.520 | 564 |
  | VISTA DA SERRA | 2.791 | 6 |
  | FIVE FUNADA | 2.504 | 20 |
  | SANTA MARIA | 370 | 6 |
  | SOLAR DAS ACÁCIAS | 261 | 0 |

  Conferência da migração: total por obra × mês × categoria igual antes e depois.
- Fora do escopo deste documento: Gerencial, Rateio, Planejamento e Painel (documentos próprios).
