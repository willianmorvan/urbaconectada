# Lista única de obras (de-para geral de empreendimentos)

Criada em 12/11/2026 pela conversa "Modelo de dados", por pedido do Felipe. **É aqui que todo nome de obra se liga ao nome oficial.**

## Regra
- **Nome oficial** = `OneDrive - MRV\Pública\Planejamento e Controle\BaseDashboard_v2.xlsx` › aba `dLocalizacaoObras` › coluna **`NomeFiltroObra`**.
- Qualquer outro nome (SAP, pasta do Cronograma, Gerencial, Meio Ambiente, Forms, planilha de outra área, nome do dia a dia) é um **apelido**
  e aponta para a obra pelo `obra_id`. Nunca vira obra nova sem o OK do Felipe.
- Nome que não está aqui = **nome novo**: avisar o Felipe e perguntar a qual obra ele se liga (a skill `de-para-obras` faz isso).

## Arquivos
| Arquivo | O que tem |
|---|---|
| `comum_obra.json` | Uma linha por obra: `id`, `nome` (oficial), `nome_curto` (coluna Obra da dLocalizacaoObras), `sigla` (ASF, BOT…), `municipio`, `uf`, `latitude`, `longitude`, `lotes`, `ativa`, `situacao`, `observacao` + `criado_em`, `alterado_em`, `alterado_por` |
| `comum_obra_campo.json` | (30/11/2026) Os campos do cadastro da obra: `id` (nunca muda), `grupo`, `rotulo`, `tipo`, `unidade`, `dono`, `pedir_a`, `ordem`, `ativo`, `de_onde_veio` + datas. Muda na aba Campos da Governança |
| `comum_obra_ficha.json` | (30/11/2026) O cadastro: um valor por obra e campo: `id`, `obra_id`, `campo`, `valor`, `fonte`, `situacao` (`ok` / `a conferir`), `valor_outro`, `fonte_outro` + datas. Regra de onde nasce cada dado: `PROPOSTA - Cadastro da obra (onde nasce cada dado).md` (aprovada) |
| `comum_obra_apelido.json` | Uma linha por nome alternativo: `id`, `obra_id` (vazio = ainda sem obra), `apelido`, `sistema` (de onde vem), `de_onde_vem`, `ignorar` (23/11/2026: `true` = "não é obra, não avisar"; ex.: modelo de EAP) + datas |

Sistemas usados em `sistema`: `sap_projeto` (De-Para › Conexão GCP), `de_para_apuracao` (De-Para › Conexão BI / NomeApresentação),
`power_bi_obra`, `power_bi_fisico`, `comercial`, `comercial_projeto` (colunas da dLocalizacaoObras), `cronograma` (pasta do Project),
`gerencial` (arquivo `Gerencial_<OBRA>.json`), `projetos` (Análise de Projeto), `meio_ambiente`, `uso_interno` (nome do dia a dia confirmado pelo Felipe),
`apuracao_cji3` (nome curto no nome do arquivo de apuração, `03 Custos CJI3 ME2L\...\<data> - CJI3 - <nome>.xlsx`; 13/11/2026).

## Situação da obra (`situacao`, 13/11/2026)
- Regra do Felipe: **o que está nas apurações de custo é obra, mas não necessariamente em execução.**
- Valores: `em execução`, `fora de execução`, `não virou obra`. **Vazio = a confirmar.**
- Hoje: Ibra, Monte Carlo e Amparo (Portal das Águas, encerrada) = fora de execução; as outras 49 = a confirmar.

## Resolvido em 16/11/2026
- **MM2** = Reserva Monte Mor (14). **AMP** = Amparo Portal das Águas (37), obra já encerrada.

## Juntadas em 30/11/2026
- **Amparo (37) → Portal das Águas (51)** (Felipe: "Sim, juntar"). A 37 saiu da lista; os nomes AMP e "Amparo Portal das Águas" passaram para a 51,
  e "Amparo" virou outro nome (id 333). A 51 ficou "fora de execução". Os 9 dados da 37 na ficha eram linha de teste da dLocalizacaoObras e foram tirados.
  Backup: `_backup\20261130_antes_juntar_amparo_portal\`.

## Ainda a confirmar com o Felipe
- **Santa Iria II**: `03 Custos CJI3 ME2L\2024 - CJI3\202402 - Fevereiro\20240214 - CJI3 - PP Santa Iria II.xlsx`.
  O Felipe acha que é cópia da apuração do Santa Iria 1 (do Santa Iria II ainda não há nada). Não ligado a nenhuma obra até ele conferir.

## Onde o Felipe vai cuidar desta lista
- No cartão **"Governança"** da Central de Planejamento e Controle (escolha do Felipe em 13/11/2026).
- **23/11/2026: tela construída e testada (EM TESTE, não publicada):** `Planejamento e Controle\modulos\governanca\index.html`.
  Abas: Obras (nome oficial, nome curto, sigla, situação, ativa, observação; obra nova), Outros nomes (ligar, mudar, apagar, "não é obra"),
  Nomes sem obra (o alerta, com sugestão de obra) e Como funciona. Grava só com "Conferir e salvar"; versão anterior em `_Comum\_anteriores\`;
  registra no Registro de edições (submódulo `planejamento_controle.governanca`). O cartão da Central ainda está "Em breve": quem liga é a "Publicações".
- **Santa Iria II** entrou como nome sem obra (`PP Santa Iria II`, id 332) para o Felipe resolver na tela. O nome `EAP Macro Urba_004-URB-RP-200265` (id 296) está com `ignorar = true`.
- Regra do Felipe: **a ferramenta funciona sem mexer no código.** Lista e decisões ficam em dados (estes JSON) e a tela muda os dados.

## Mapa de conexões entre áreas (12/11/2026)
| Arquivo | O que tem |
|---|---|
| `comum_dado.json` | Cada dado da Produção Conectada: a área **dona** (onde ele nasce), onde fica e a situação (`ligado`, `a_ligar`, `sem_dona`) |
| `comum_dado_uso.json` | Quem usa cada dado, para quê e como lê hoje (`le`, `digita`, `copia`, `futuro`) |
Página visual: `Conexões entre áreas\index.html` (publicada em 13/11/2026; o esboço antigo em `Esboços\` é só cópia). O arquivo `dados-conexoes.js` dela é gerado destes dois JSON.

## Feriados (16/11/2026)
| Arquivo | O que tem |
|---|---|
| `comum_feriado.json` | Dias que não contam como dia útil: `id`, `data` (única), `nome`, `abrangencia` (`nacional` / `municipal`), `ativo`, `observacao` + datas. Hoje: feriados nacionais de 2026 a 2028 |
Quem muda: a aba **Feriados** da tela Comercial (Planejamento e Controle). Quem lê: o Fluxo 1 do Relatório Fotográfico (só manda e-mail em dia útil).
Qualquer área que precise contar dias úteis lê daqui, sem criar outra lista. A regra "só a conversa Modelo de dados altera" (abaixo) vale para obras e apelidos, não para os feriados.

## Cuidados
- **Os `id` não mudam.** Obra juntada some da lista e os apelidos dela passam para a que ficou.
- Alguns nomes valem para **mais de uma obra** (nomes de grupo, como "Urba Uberaba (Est./Smart)" e "Urba Prudente (Est./Ess.)"): nesses, perguntar sempre.
- Quem altera esta lista: o Felipe (ou quem tiver "Pode trabalhar" na Governança) pela tela Governança; conversas do Claude só com o OK do Felipe (backup em `_backup\` antes).
- O modelo para a TI (`Banco de dados\_Modelo de dados\`) é gerado a partir daqui.
