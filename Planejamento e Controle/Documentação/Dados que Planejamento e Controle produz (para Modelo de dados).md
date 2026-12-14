# Dados que Planejamento e Controle produz — e onde fica cada um

> Pedido da conversa "Pendências" (12/11/2026), regra "tudo se conecta": P&C é a **dona** destes dados; as outras áreas leem daqui.
> Destino: conversa "Modelo de dados" (mapa "quem é dono × quem usa"). Nenhuma página foi mudada.
> Caminhos relativos a `00 - Projeto Urba Conectada\` (salvo quando dito "pasta da equipe" = `Planejamento e controle - Planejamento e Controle - Urba\`).
> Detalhe das colunas/tabelas: `Planejamento e Controle\Documentação\Planejamento e Controle - Estrutura web e banco.md`,
> `Apuração - Estrutura web e banco.md` e `Rateio Backoffice - Estrutura web e banco.md`.

## 1. Produzidos dentro da ferramenta (Produção Conectada)

| Dado | Quem grava (página) | Onde fica hoje | Quem mais pode ler |
|---|---|---|---|
| **Custo realizado por obra e mês** (apuração: linha do SAP → categoria, mês, obra/outros, tipo da linha) | Apuração de Custos | `Banco de dados\Planejamento e Controle\Apuração de Custos\Apuracoes\Apuracao_<OBRA>.json` (antigas em `ApuracoesAntigas\`) | Gerencial, Painel; Orçamentos (custo real × orçado) |
| **Categorias de custo** (lista + tipo) | Apuração de Custos | `...\Apuração de Custos\Categorias\BD_Categorias.xlsx` | Gerencial, Rateio |
| **De-Para de empreendimentos** (nome do projeto SAP → obra) | Apuração de Custos | `...\Apuração de Custos\Categorias\De_Para_Empreendimentos.xlsx` | Todas as páginas que juntam SAP por obra. **Deve virar apelido do nome oficial** (`NomeFiltroObra`). |
| **Etiquetas** (obra / outros: o que entra no Gerencial) | Apuração de Custos | `...\Apuração de Custos\Categorias\Etiquetas.xlsx` (citado no manual do Gerencial) | Gerencial |
| **Extrações do SAP** (CJI3 / ME2L) | Apuração de Custos (coleta parada desde 26/10/2026) | `...\Apuração de Custos\Extrações\` | Apuração |
| **Gerencial por obra**: serviços do orçamento, previsto (qtd × c. unit.), realizado por mês, saldo, forecast, ligações categoria → linha | Gerencial | `Banco de dados\Planejamento e Controle\Gerencial\Gerenciais\Gerencial_<OBRA>.json` (10 obras hoje) | **Orçamentos (preços/custos unitários por serviço)**, Painel, Produção |
| **Rateio do backoffice** (ND por obra e mês, plano, notas, cadastro) | Rateio Backoffice | `Banco de dados\Planejamento e Controle\Rateio Backoffice\` (`meses\aaaa-mm.json`, `notas\`, `sap\`, `cadastro.json`, `plano-2026.json`, `modelo-nd.xlsx`) | Apuração (categoria RATEIO 3080), Gerencial |
| **Base do painel Gestão de Obras** (viabilidade, tendência, desvio, AMP, portfólio, TVO × contrato) | Base do Dashboard (painel) | `Banco de dados\Planejamento e Controle\Base do Dashboard\BaseDashboard_v2 (gerada pela página).xlsx` + cópias; o Power BI lê a cópia da pasta 3 | Power BI; **`dLocalizacaoObras.NomeFiltroObra` = nome oficial da obra para todas as áreas** |
| **Cronograma publicado** (retrato por data de status: tarefas, marcos, TVO, habite-se, término, % físico, farol) | Macro do MS Project (`Publicador.bas`) → página Planejamento só lê | `Banco de dados\Cronograma\<Obra>\<aaaa-mm-dd>.json` + `_log_publicacao.txt` | **Meio Ambiente (fim de obra / TVO)**, Produção, Painel |
| **Boletins de medição em dados** (boletim, item, disciplina, histórico, cruzamento) | Contratos e Medições / Base de boletins (em construção) | `Banco de dados\Planejamento e Controle\Contratos e Medições\medicao_*.json` | Gerencial (divisão por serviço e quantidade), Produção |

## 2. Produzidos fora da ferramenta (Excel/PDF na pasta da equipe) — P&C é dona, a ferramenta só lê

| Dado | Onde fica hoje | Quem lê |
|---|---|---|
| **Gerencial em Excel do analista** (abas GERENCIAL, MC, OPR, CONTROLE, RISCOS, DESVIOS, CRONOGRAMA…) | pasta da equipe `Dashboard Gestão de Obras\Gerenciais\<ano>\<aaaamm> - GERENCIAL <OBRA> (BI).xlsx` | Importar Gerencial; Painel |
| **Tabela de INCC** (índice mensal usado para reajustar viabilidade) | Hoje só dentro de cada Gerencial em Excel (aba **INCC**). **Não existe ainda um lugar único na ferramenta.** | Gerencial (OPR), Painel; talvez Orçamentos |
| **Curva das Obras** (datas de fim de obra/TVO, física × financeira) | Arquivo da pasta da equipe lido pela Base do Dashboard (ver tela de conexão do painel) | Painel; Meio Ambiente (fim de obra) — **preferir o Cronograma publicado** como fonte única |
| **Boletins de medição (PDF/Excel assinados)** | pasta da equipe `Medições\<aaaamm>\<aaaamm> - MEDIÇÕES - <SIGLA>\` | Gerencial (montagem por serviço), Contratos e Medições |
| **Apuração do analista em Excel (CJI3)** | pasta da equipe `03 Custos CJI3 ME2L\<ano> - CJI3\<aaaamm> - <Mês>\` (a pasta do mês fecha o mês anterior) | Carga inicial / Apuração |

## 3. Pontos para o mapa "dono × usa"
1. **Fim de obra para o Meio Ambiente:** a fonte certa é o Cronograma publicado (marco "Entrega de obra para cliente - TVO"/habite-se, último retrato da obra), não a Curva das Obras.
2. **Preços para Orçamentos:** vêm de `Gerencial_<OBRA>.json` (custo unitário previsto e realizado por serviço). Atenção: o analista às vezes muda o previsto no mês (ex.: Santa Maria, Água U2, set/26).
3. **INCC:** precisa de um dono e um lugar único (hoje está copiado em cada Excel). Sugestão: tabela própria de P&C, lida por Gerencial, Painel e Orçamentos.
4. **Nome da obra:** os nomes nos arquivos (`Gerencial_SANTA_MARIA`, `Apuracao_<OBRA>`, pastas do Cronograma, siglas STM/VISTA…) viram apelidos de `NomeFiltroObra`.

## 4. Dados "a ligar" (repasse da Pendências, 12/11/2026, com OK do Felipe; mapa em `Esboços\Conexões entre áreas\index.html`)
- **Orçamento da área (primeiro previsto):** hoje P&C copia. **Dona: Orçamentos.** Quando o Simulador gravar no Banco de dados, P&C passa a ler de lá.
- **INCC:** hoje P&C copia. Sugestão: P&C dona, com tabela única que Orçamentos também lê. **O Felipe ainda vai decidir.**
- **P&C é dona** de Cronograma/fim de obra (lido pelo Meio Ambiente) e de Gerenciais/preço por serviço (lido por Orçamentos):
  **manter os caminhos estáveis**; se algum mudar, avisar no AVISOS.
- Ao ligar qualquer dado: avisar a "Pendências" e a "Modelo de dados". Nada é publicado fora da "Publicações".
