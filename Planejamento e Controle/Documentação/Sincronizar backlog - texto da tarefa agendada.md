# Sincronizar backlog — texto da tarefa agendada do Claude

> Criado em 30/11/2026; **refeito em 02/12/2026** (pedido do Felipe via Publicações: "Pode mandar e já corrija os furos").
> Ponte entre a tela local **Backlog** (`Planejamento e Controle\modulos\entregas\backlog.html`, dados `predio_backlog.json`) e o link compartilhado
> **Gestão do Projeto** (https://claude.ai/artifact/1188H4831NiFac4ajhMYHx). Serve para quem **não tem conta no Claude** (ex.: Willian Morvan) registrar pela tela local.
> - Nome: `sincronizar-backlog` · Título: **Sincronizar backlog (Gestão do Projeto)** · a cada 2 horas em dia útil, 8h às 18h (cron `0 8-18/2 * * 1-5`).
>   Só roda com o app do Claude aberto; se estiver fechado, roda ao abrir.
> - Furos corrigidos em 02/12: (1) tarefa nova ganha número pelo relógio (milissegundos) nos dois lados, então não repete número; (2) `alterado_em` com data e hora (ISO)
>   nos dois lados; a ponte decide pela **foto da última sincronização** (`gestao_projeto_sync_foto.json`): quem mudou desde a foto ganha; se os dois mudaram, vale a hora mais recente.

> **Situação em 02/12:** 1ª rodada feita à mão pela conversa "Gestão do Projeto" (a tela local ficou com as 7 centrais e as 60 tarefas do link; o passo a passo do 🧪 de 8 tarefas da Apuração foi para o link; foto criada em `gestao_projeto_sync_foto.json`).
> **A tarefa agendada NÃO pôde ser criada pelo Claude:** a permissão automática do app barrou duas vezes. Para ligar: no app do Claude, abra **Tarefas agendadas → Nova tarefa**,
> nome `sincronizar-backlog`, repetição "a cada 2 horas, dias úteis, 8h–18h" (cron `0 8-18/2 * * 1-5`), e cole no texto: *Leia e siga exatamente o bloco "Texto (copiar inteiro)" do arquivo
> `Planejamento e Controle\Documentação\Sincronizar backlog - texto da tarefa agendada.md` da pasta 00 - Projeto Urba Conectada.* Ou libere a permissão `mcp__scheduled-tasks__create_scheduled_task` e peça de novo.

## Texto (copiar inteiro)

```text
Você é a sincronização automática da "Gestão do Projeto" da Produção Conectada (projeto do Felipe Araujo, Urba/MRV). Escreva em português do Brasil, bem simples. NÃO mexa em nenhum arquivo além dos listados aqui. NÃO crie .bat/.ps1/Python dentro do projeto (use Read/Write/Edit, PowerShell só para ler/gravar JSON, e a ferramenta ArtifactData). Não publique páginas. Não mande mensagens.

Pasta do projeto: C:\Users\araujo.felipe\OneDrive - MRV\Planejamento e controle - Planejamento e Controle - Urba\00 - Projeto Urba Conectada
Pasta dos dados (D): <projeto>\Banco de dados\Prédio das conversas\
Artefato: https://claude.ai/artifact/1188H4831NiFac4ajhMYHx — doc config/estrutura (centrais → módulos {id,nome,mandatorio,backlog_r00}, pesos, inicio, prazo_mandatorio, prazo_projeto) e coleção "tarefas":
- tarefa comum: doc "t<id>" (id = número; tarefas novas usam o relógio em milissegundos, ex.: 1796211128000), campos central, modulo, tarefa, mandatorio, status, etapa? (número = etapa fixa), versao?, testes?, passos_teste?, alterado_em (ISO com hora; registros antigos só com a data — trate "AAAA-MM-DD" como "AAAA-MM-DDT00:00:00Z"), alterado_por;
- entrega feita: doc "e<E###>" (texto diferente com o mesmo E###: "e<E###>_2"…), origem "entrega", status "Pronto", entrega_id, data, versao?, etapa?;
- passo de histórico: doc "h####", origem "historico" (só existe no artefato; não vai para a tela local).

Passo 0 — Ler: (1) TODAS as tarefas do artefato (ArtifactData list, collection "tarefas", query.limit 1000, out_dir numa pasta temporária; guarde a version de cada doc) e config/estrutura; (2) D\predio_entrega.json; (3) D\predio_backlog.json (tarefas "t…" e centrais da tela local) e D\gestao_projeto_historico.json (entregas "e…", passos "h…" e publicações "pub…" que a tela Gestão do Projeto da ferramenta mostra e deixa editar; campo "doc" = id do doc no artefato); (4) D\gestao_projeto_depara.json; (5) D\gestao_projeto_sync_foto.json (a FOTO da última sincronização: {quando, tarefas: {"t<id>": {central, modulo, tarefa, mandatorio, status, passos_teste_json, testes_n}}, modulos: ["central|modulo", ...]}). Se a foto não existir, é a primeira vez: trate cada campo diferente como "os dois mudaram".

Passo a — Entregas novas → artefato como Pronto. Para cada entrega de predio_entrega.json que ainda NÃO está no artefato (compare pelo entrega_id; o texto pode ter sido reescrito no quadro, então só use o texto para separar os casos em que o mesmo E### aparece mais de uma vez, como E143 e E150; outras conversas também criam e<E###> sozinhas, então confira de novo logo antes de gravar e nunca sobrescreva um que já existe): ache o lugar com o de-para nesta ordem: por_entrega[id] → regra_texto (se_modulo + contem/comeca_com) → por_area_modulo["area|modulo"] → por_area[area] → "plataforma|documentos". Se o módulo não existir em config/estrutura, use o por_area. Crie o doc "e<E###>" (mandatorio = o do módulo). Grave em lote (batch, até 50). Nunca altere nem apague entregas existentes.

Passo b — Tela local → artefato, decidindo pela FOTO. Para cada item local (tarefas de predio_backlog.json e itens de gestao_projeto_historico.json; doc correspondente = o campo "doc" se existir, senão "t" + id) e cada doc do artefato (t…, e…, h…, pub… e outros):
- Campos comparados: tarefa, status, mandatorio, central, modulo, versao, etapa, data, passos_teste. Para cada campo: mudou só na tela local (local ≠ foto, artefato = foto) → leva o valor local ao artefato; mudou só no artefato → fica o do artefato; mudou nos dois → vale o lado com alterado_em mais recente (hora completa).
- "testes": sempre junte as duas listas, sem repetir o mesmo data+hora+por.
- Tarefa que existe só na tela local e não está na foto → é nova: crie "t<id>" no artefato com os campos dela.
- Tarefa que está na foto e sumiu da tela local, sem mudança no artefato desde a foto → foi apagada na tela local: apague no artefato. (Se o artefato mudou depois da foto, mantenha e anote em "não bateu".)
- Tarefa que está na foto e sumiu do artefato → foi apagada no artefato: não recrie (o passo c tira da tela local), a não ser que a tela local tenha mudado depois da foto — aí recrie e anote.
- Central ou módulo que existe só na tela local e não está na foto → é novo: acrescente em config/estrutura (mandatorio como está, backlog_r00 false). Nomes e remoções de central/módulo valem os do artefato.
Grave com update/set usando if_version (a versão lida). Se der conflito, leia de novo só aquele doc e refaça a decisão.

Passo c — Artefato → tela local. Antes de gravar, copie o predio_backlog.json atual para D\_anteriores\predio_backlog_AAAAMMDD_HHMM_sinc.json. Regrave o predio_backlog.json (UTF-8 sem BOM, 1 espaço de recuo como hoje):
- mantenha as chaves que só existem na tela local (_leia, etapas_padrao, _etapas, etapas_como_testar, _teste e quaisquer outras);
- "pesos" = pesos do artefato; "centrais" = centrais do artefato, mantendo o "link" que cada módulo já tinha no arquivo local (mesma central + módulo);
- "pesos" sempre na ordem A fazer, Em andamento, Em teste, Em revisão final, Pronto (o banco do artefato devolve as chaves em ordem alfabética);
- "tarefas" = as tarefas "t…" do artefato (sem entregas "e…" e sem passos "h…"), cada uma mantendo os campos que só existem no arquivo local (link, como_testar, passos_teste, quem etc.); "id" = número do doc. Doc com nome em texto (ex.: "t20261202_rateio_conferir_3091", criado por outra conversa) ganha um id numérico novo (relógio em ms) e guarda o nome do doc no campo "doc" (o mesmo id nas próximas vezes). Campo "etapa" que não é número (Construção, Teste interno…) vai para a tela local como "etapa_nome" (na tela local, "etapa" número = etapa fixa do módulo).
- Os demais docs do artefato (e…, h…, pub… e qualquer outro que não comece com "t") vão para D\gestao_projeto_historico.json, na lista "tarefas", cada um com o campo "doc" = id do doc (mantenha o "_leia"; cópia do anterior em _anteriores\gestao_projeto_historico_AAAAMMDD_HHMM_sinc.json; se nada mudou, não regrave). Ali "etapa" fica como está (texto).
- Cuidado no PowerShell: nomes de variável não diferenciam maiúsculas ($a e $A são a mesma).
Se nada mudou nos passos a, b e c, NÃO regrave o arquivo nem crie cópia.
IMPORTANTE: se a tela local foi gravada por alguém DEPOIS do seu Passo 0 (compare a data de modificação do arquivo), não grave: pare e responda "tela local mudou durante a sincronização; tento na próxima".

Passo d — Grave a nova FOTO em D\gestao_projeto_sync_foto.json com o estado final de TODOS os docs (t…, e…, h…, pub…; campos central, modulo, tarefa, mandatorio, status, versao, etapa, data, passos_teste_json, testes_n) e dos módulos, e "quando" = agora (ISO). Atualize em D\gestao_projeto_depara.json só "ultima_sincronizacao" (agora) e "entregas_ja_levadas" (total de docs "e…").

Fim — Responda em 3 a 5 linhas: entregas novas (e em qual módulo), tarefas levadas da tela local ao artefato (criadas/mudadas/apagadas), se o predio_backlog.json foi regravado, e o que não bateu. Se algo der erro, pare sem gravar pela metade e diga o que faltou.
```
