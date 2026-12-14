# Relatório Fotográfico — Estrutura web e banco

Área: Comercial / Planejamento e Controle · Módulo: Relatório Fotográfico (bloco Comercial) · Tela: `Planejamento e Controle\modulos\comercial\` · Dados: `Banco de dados\Produção\Relatório Fotográfico\` · Situação: tela publicada (16/11/2026); Forms, painel no SharePoint e 2 fluxos do Power Automate funcionando em modo teste.

> Não é da Produção (decisão do Felipe, 16/11/2026). A pasta de dados mantém "Produção" no nome só porque os fluxos do Power Automate leem de lá: **não mudar nome de pasta, arquivo nem coluna.**
> Quem grava: a tela do Comercial (só com "Conferir e salvar"; versão anterior em `_anteriores\`). Quem lê: a tela e os 2 fluxos (Rodada e Resposta recebida).

## 1. Tabelas

### 1.1 `relfoto_responsavel` — pessoas que enviam as fotos (engenheiros e coordenadores de obra)
| Coluna | Tipo | Chave | De onde vem hoje |
|---|---|---|---|
| id | inteiro | PK | gerado |
| nome | texto | | lista enviada pelo Tales (16/11) |
| email | texto | | a preencher (corporativo) |
| papel | texto (engenheiro / coordenador) | | a preencher |
| ativo | sim/não | | |
| observacao | texto | | |
| criado_em, alterado_em, alterado_por | data / texto | | |

> Quando existir `comum_usuario`, esta tabela passa a apontar para ela (pedido à conversa "Modelo de dados").

### 1.2 `relfoto_obra_responsavel` — qual pessoa responde por qual obra
| Coluna | Tipo | Chave | De onde vem hoje |
|---|---|---|---|
| id | inteiro | PK | gerado |
| obra_id | inteiro | FK → `comum_obra.id` | lista única de obras |
| obra_nome | texto | | cópia do `comum_obra.nome` (só para leitura fácil) |
| nome_forms | texto | | nome da obra como aparece na pergunta "Obra" do Forms (o Fluxo 2 liga a resposta à obra por este nome) |
| responsavel_id | inteiro | FK → `relfoto_responsavel.id` | |
| ativo | sim/não | | |
| observacao | texto | | nome como veio na lista original |
| criado_em, alterado_em, alterado_por | data / texto | | |

### 1.3 `relfoto_disciplina` — disciplinas que recebem fotos
| Coluna | Tipo | Chave | De onde vem hoje |
|---|---|---|---|
| id | inteiro | PK | gerado |
| disciplina | texto | → `comum_disciplina` (a criar) | nome padrão da BaseDashboard_v2 › DEPARA Riscos |
| ordem | inteiro | | ordem no forms |
| minimo_fotos | inteiro | | a definir (vazio = usa `minimo_fotos_padrao`) |
| ativa | sim/não | | |
| observacao, criado_em, alterado_em, alterado_por | | | |

### 1.4 `relfoto_parametro` — regras personalizáveis do módulo
| Coluna | Tipo | Chave | De onde vem hoje |
|---|---|---|---|
| id | inteiro | PK | gerado |
| chave | texto | única | ver a lista de chaves abaixo |
| valor | texto / número / sim/não | | |
| descricao, observacao, criado_em, alterado_em, alterado_por | texto / data | | |

Chaves (14):
| id | chave | Tipo do valor | Para que serve |
|---|---|---|---|
| 1 | periodicidade_meses | int | de quantos em quantos meses a rodada abre |
| 2 | prazo_dias | int | dias para responder, contados da abertura |
| 3 | minimo_fotos_padrao | int | mínimo de fotos por disciplina sem mínimo próprio |
| 4 | link_cartilha | texto | link da cartilha (vai no e-mail de aviso) |
| 5 | instrucoes | texto | instruções do e-mail de aviso |
| 6 | lembrete_automatico | sim/não | manda lembrete sozinho a quem não respondeu |
| 7 | data_primeira_rodada | data | dia da 1ª rodada; as próximas no mesmo dia do mês |
| 8 | lembrete_dias_antes | int | quantos dias antes do prazo sai o lembrete |
| 9 | link_forms | texto | link único do Microsoft Forms |
| 10 | copia_atraso | texto (e-mail) | quem recebe cópia do aviso de atraso (vazio = ninguém) |
| 11 | gestor_painel | texto (e-mail) | quem acompanha o painel |
| 12 | modo | texto (`teste` / `valendo`) | teste = todo e-mail vai só para `email_teste` |
| 13 | email_teste | texto (e-mail) | quem recebe os e-mails no modo teste |
| 14 | link_painel | texto | link do painel (lista do SharePoint); só a tela usa |
| 15 | horario_envio | texto (HH:MM) | hora de Brasília em que saem aviso, lembrete e atraso (08:01) |

> `email_teste` (id 13) pode ter vários e-mails separados por ";". `lembrete_dias_antes` conta **dias úteis**.

### 1.6 `comum_feriado` (lista comum, em `Banco de dados\_Comum\comum_feriado.json`) — dias que não contam como dia útil
Editada na aba Feriados da tela Comercial; o Fluxo 1 lê (abertura, prazo, lembrete e atraso só em dia útil).
| Coluna | Tipo | Chave | De onde vem hoje |
|---|---|---|---|
| id | int | PK | gerado |
| data | data | única | feriados nacionais 2026–2028 (Claude, 16/11) |
| nome | texto | | |
| abrangencia | texto (`nacional` / `municipal`) | | |
| ativo | sim/não | | não = deixa de contar |
| observacao | texto | | |
| criado_em, alterado_em, alterado_por | data / texto | | |

### 1.5 `relfoto_forms_pendente` — ajustes que o Forms (e às vezes o Fluxo 2) ainda precisa
Criada pela tela do Comercial quando entra obra nova, muda o nome no Forms, obra sai ou volta, ou muda disciplina. O arquivo só passa a existir no 1º ajuste. **Os fluxos não leem.**
| Coluna | Tipo | Chave | De onde vem hoje |
|---|---|---|---|
| id | int | PK | gerado pela tela |
| pedido | texto | | texto do ajuste, pronto para o Claude fazer pelo Chrome |
| mexe_fluxo | sim/não | | sim = também precisa reimportar o Fluxo 2 (disciplina) |
| situacao | texto (`pendente` / `feito`) | | |
| criado_em | data | | tela |
| criado_por | texto | | tela |
| feito_em | data | | quem fez o ajuste (tela ou Claude) |
| feito_por | texto | | quem fez o ajuste (tela ou Claude) |

### 1.7 `relfoto_painel` — cópia do painel (rodada atual), para a aba Painel da tela (17/11/2026)
Gravada **só pelo Fluxo 4** "Relatório Fotográfico - Painel para a Central", sempre que uma linha da lista do SharePoint "Relatório Fotográfico - Painel" muda.
A **origem é a lista do SharePoint** (o Fluxo 1 cria as linhas; o Fluxo 2 marca "Respondeu"; o Fluxo 1 marca "Atrasada"). A tela só lê. Só linhas com `RodadaAtual` = sim.
| Coluna | Tipo | Chave | De onde vem |
|---|---|---|---|
| id | int | PK | ID da linha na lista do SharePoint |
| obra | texto | | coluna Obra (= `obra_nome`) |
| nome_forms | texto | | Nome no Forms |
| obra_id | número | FK → `comum_obra.id` | Id da obra |
| engenheiro, email | texto | | gravados pelo Fluxo 1 ao abrir a rodada |
| rodada | texto `AAAA-MM` | | |
| situacao | texto (`Pendente` / `Respondeu` / `Atrasada`) | | |
| prazo | data | | |
| data_resposta | data e hora (UTC) | | Fluxo 2 |
| respondido_por | texto | | Fluxo 2 (e-mail de quem respondeu); `SIMULAÇÃO` = linha de demonstração |
| disciplinas_com_fotos, total_fotos | número | | Fluxo 2 |
| fotos | texto | | resumo por disciplina |
| pasta_fotos | link | | pasta das fotos |
| atualizado_em | data e hora (Brasília) | | quando o Fluxo 4 gravou |

### 1.9 `relfoto_email` — texto dos 3 e-mails automáticos (17/11/2026)
Gravada pela tela Comercial (aba E-mails). Lida pelos Fluxos 1 (rodada) e 3 (botão de teste), que trocam os campos {engenheiro}, {obras}, {rodada}, {prazo}, {instrucoes}, {cartilha}.
| Coluna | Tipo | Chave | De onde vem |
|---|---|---|---|
| id | int | PK | |
| tipo | texto (`aviso` / `lembrete` / `atraso`) | único | fixo (um por e-mail) |
| nome | texto | | nome que aparece na tela |
| assunto | texto | | tela (o fluxo põe "[TESTE] " na frente no modo teste) |
| titulo, subtitulo | texto | | tela (faixa colorida do e-mail; subtítulo opcional) |
| texto | texto (várias linhas) | | tela; precisa ter {obras} |
| botao | texto | | tela (o link é sempre o `link_forms`) |
| rodape | texto (várias linhas) | | tela, opcional |
| criado_em, alterado_em, alterado_por | data / texto | | tela |

### 1.8 Pasta `_teste_envio\` — pedidos do botão "Enviar e-mail de teste" (17/11/2026). Não é dado de negócio.
- `pedido_<AAAA-MM-DD_HHMMSS>.json` (gravado pela tela): `tipo` (aviso / lembrete / atraso / todos), `quantidade` (um / todos), `pedido_por`, `pedido_em`.
- `pedido_<…>_feito.json` (gravado pelo Fluxo 3): `pedido`, `tipo`, `quantidade`, `situacao` (ok / erro), `emails_enviados`, `para`, `engenheiros`, `rodada`, `feito_em`.
- O Fluxo 3 manda **sempre só para `email_teste`**, em qualquer modo, e não mexe no painel.

## 2. Tabelas previstas (ainda não criadas)
- `relfoto_rodada` — cada envio do forms: id, mês de referência, data de abertura, prazo, situação (aberta/fechada).
- `relfoto_envio` — cada resposta: id, rodada_id, obra_id, responsavel_id, disciplina_id, data da resposta, quantidade de fotos, pasta das fotos (`comum_arquivo`).
  Vem das respostas do forms (Power Automate grava, a página só lê).
