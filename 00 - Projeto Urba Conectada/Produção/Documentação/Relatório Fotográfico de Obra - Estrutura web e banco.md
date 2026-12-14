# Relatório Fotográfico de Obra — estrutura web e banco (cópia de teste, 09/12/2026)

Módulo da Produção. Telas em `Produção\modulos\relatorio-fotografico\` (hoje só `index-teste.html`). Não confundir com o app do cliente (`relfoto_*`).
Origem das regras: reunião de 03/12 e backlog RF-01 a RF-14 (Gestão do Projeto).

## Onde os dados ficam (desde 09/12/2026)
Na pasta da equipe, `Banco de dados\Produção\Relatório Fotográfico de Obra\` (com `?teste=1` no endereço: subpasta `_teste`):
- `relatorios\<obra>_<AAAA-MM>.json` — o relatório (tabela 1). Antes de gravar, a tela confere o campo `rev`; se outra pessoa gravou antes, avisa (não grava por cima calada). Cópias de conflito do OneDrive (`...-NOMEPC.json`) são ignoradas e avisadas na Consulta.
- `versoes\<obra>_<AAAA-MM>_R00.json` — a versão enviada (tabela 2), nunca muda.
- `fotos\obra_<obra>\<AAAA-MM>\<id>.<ext>` + `<id>.json` — a foto original e os dados dela com miniatura (tabela 3). Foto tirada de um rascunho só é apagada depois que o relatório salva.
- `parametros.json` — prazo, áreas revisoras, e-mails de revisores e gestores, dispensas (tabela 4). Relido antes de cada gravação.
Limite: o celular não abre a pasta da equipe (só o Edge/Chrome do computador). Celular de verdade só com servidor.

## Tabelas (desenho; nomes no padrão da Regras para página nova)
### 1. `relfotoobra_relatorio` — um relatório por obra e mês
| Coluna | Tipo | Chave | De onde vem hoje |
|---|---|---|---|
| id | texto (`<obra_id>_<AAAA-MM>`) | PK | gerado |
| obra_id | inteiro | FK `comum_obra` | cadastro único |
| competencia | AAAA-MM | | escolha na etapa 1 |
| status | rascunho · em_analise · a_corrigir · aprovado | | fluxo |
| etapa, etapa_max | inteiro | | última etapa salva e a mais avançada |
| chuva | por dia: manhã, tarde, noite (b/m/f/r), mm, justificativa | | etapa 3 |
| disciplinas | lista: nome, % acumulado, sem atividade, não se aplica, justificativas, fotos (id + descrição) | | etapa 4 (catálogo: `relfoto_disciplina`) |
| visao, visao_excecao | fotos com descrição / justificativa | | etapa 5 |
| avulsas, avulsas_ok, sem_avulsas | fotos do acervo e confirmações | | etapa 6 |
| conferido, pdf | quem/quando + assinatura do conteúdo | | etapas 7 e 8 |
| versoes | lista: R00, R01…, enviado_em/por, áreas, aprovações, decisões | | envio e análise |
| devolutiva | observações do revisor (etapa, disciplina, foto, texto, corrigido) | | análise |
| historico | quem fez o quê e quando | | todas |
| prazo_inicial, primeiro_envio, aprovado_em, aprovada, revisao_de, motivo_revisao | datas e revisão | | fluxo |
| criado_em, alterado_em, alterado_por, rev | controle | | gerado |

### 2. `relfotoobra_versao` — foto fixa do relatório no momento do envio (R00, R01…), nunca é alterada.
### 3. `relfotoobra_foto` — metadados (nome, tamanho, data do arquivo, hash SHA-256, miniatura) e o arquivo original (referência `comum_arquivo` quando for para a pasta).
### 4. `relfotoobra_parametro` — dia limite de envio, áreas revisoras que precisam aprovar, dispensas (obra, mês, motivo, quem).

## Dados que a tela só lê (donos em outro lugar)
Obra, cidade/UF, lotes, tipo, áreas, extensão, implantação, marca, links e engenheiro: `comum_obra` e `comum_obra_ficha` (campos `cidade`, `uf`, `lotes`, `tipologia`, `area_total`, `area_util`, `extensao_viaria`, `link_imagem`, `link_logo`, `link_plano_obra`, `link_relatorio_foto`, `engenheiro`). Disciplinas: `relfoto_disciplina.json`.
**Pendente com a conversa "Modelo de dados":** incluir estas tabelas no modelo quando a gravação em pasta existir.
