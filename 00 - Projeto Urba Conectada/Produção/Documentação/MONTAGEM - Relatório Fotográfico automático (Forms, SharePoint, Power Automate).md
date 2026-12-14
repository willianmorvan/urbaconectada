# Relatório Fotográfico automático — montagem (feita UMA vez)

> 16/11/2026. Substitui o "PASSO A PASSO - Forms e painel do Augusto" (planilha de Excel), que foi para `Fora de uso\`.
> Pedido do Felipe: **um link só**, **aviso sozinho** na data certa, fotos no **SharePoint**, **painel do Augusto que se atualiza sozinho**, **botão de e-mail por obra**. **Nenhuma ação do Felipe** depois de montado.

## Como fica
```
Produção Conectada (lista oficial, JSON no SharePoint)
        │  o fluxo lê os JSON todo dia
        ▼
Fluxo 1 (todo dia 07:00) ── no dia da rodada ──► cria as linhas do Painel (Pendente) + e-mail com o LINK ÚNICO a cada engenheiro
        │                ── N dias antes do prazo ─► lembrete para quem está Pendente
        │                ── dia seguinte ao prazo ─► marca Atrasada + e-mail (cópia para quem estiver em copia_atraso)
        ▼
Engenheiro responde o Microsoft Forms (sempre o mesmo link)
        ▼
Fluxo 2 (a cada resposta) ─► copia as fotos para Fotos\<rodada>\<obra>\<disciplina> e marca a obra "Respondeu" no Painel
        ▼
Augusto e equipe: lista do SharePoint "Relatório Fotográfico - Painel" (atualiza sozinha), com botão ✉ E-mail em cada obra
```
**Quem muda o quê depois:**
- Engenheiro, obra, prazo, periodicidade e textos: só os JSON de `Banco de dados\Produção\Relatório Fotográfico\`. Hoje pelo Claude; depois pela tela de cadastro da Produção Conectada. Os fluxos leem sozinhos.
- **Única exceção:** obra nova ou nome trocado também precisa entrar na pergunta **Obra** do Forms. O Forms não lê lista de fora.

**Tempo da montagem:** cerca de 1 h a 1 h 30, uma vez só. A primeira rodada está marcada para **17/11** (`data_primeira_rodada`). Se a montagem não terminar hoje, mude essa data.

> **Situação em 16/11/2026 (fim do dia):** Partes 1, 2, 3, 4 e 5 **FEITAS** pelo Claude no Chrome, com os ajustes abaixo. Falta a Parte 6 e o compartilhamento com o Augusto.
> - As colunas da lista têm **nome visível com acento** (Situação, E-mail, Data da resposta, Pasta das fotos…); os nomes internos são os desta página.
> - Os fluxos foram criados por **Importar › Pacote (legado)**, a partir das definições em `Relatório Fotográfico - arquivos de montagem\5 - …json` (Fluxo 1) e `6 - …json` (Fluxo 2).
>   Essas definições são a versão certa; os passos das Partes 4 e 5 abaixo ficam como explicação.
> - **Modo teste:** os fluxos leem `modo` e `email_teste` do `relfoto_parametro.json`. Se `modo` não for "valendo", todo e-mail vai só para o `email_teste`,
>   com "[TESTE] … (iria para …)" no assunto e sem cópia. Na tela de gestão futura: chave "Modo teste / Valendo" + campo "e-mail de teste".
> - O Forms grava as fotos em `Aplicativos\Microsoft Forms\Relatório Fotográfico das Obras\Pergunta\` (não numa pasta por disciplina). O Fluxo 2 usa o `link` de cada foto.
> - A coluna "Pasta das fotos" aceita no máximo 255 caracteres: o link vai sem %20; se passar, aponta para a pasta da rodada.

---

## Parte 1 — Pasta das fotos (2 min)
1. No Explorador: `00 - Projeto Urba Conectada\Banco de dados\Produção\Relatório Fotográfico\`. Crie a pasta **`Fotos`**.
2. Botão direito › **Exibir online**. Copie o endereço do navegador até `.../Fotos` e guarde: é a **URL da pasta Fotos**, usada no Fluxo 2.
   Copie também o **endereço do site** (ex.: `https://xxx.sharepoint.com/sites/PlanejamentoeControle`).
3. **Compartilhar** a pasta `Fotos` › Augusto e a equipe › **Pode exibir**.

## Parte 2 — Lista do Painel (15 min)
No site do SharePoint da equipe (o mesmo da pasta): **+ Novo › Lista › Lista em branco**. Nome: **`Relatório Fotográfico - Painel`**.

Crie as colunas **com estes nomes exatos** (sem acento, porque é o nome interno que os fluxos usam; depois dá para trocar só o nome que aparece):

| Coluna | Tipo | Observação |
|---|---|---|
| Title (já existe) | — | Renomeie para **Obra** (só o nome que aparece) |
| NomeForms | Uma linha de texto | nome da obra como aparece no Forms |
| ObraId | Número | |
| Engenheiro | Uma linha de texto | |
| Email | Uma linha de texto | vira o botão ✉ |
| Rodada | Uma linha de texto | ex.: 2026-11 |
| RodadaAtual | Sim/Não | padrão: Não |
| Situacao | Escolha: `Pendente`, `Respondeu`, `Atrasada` | |
| Prazo | Data (sem hora) | |
| DataResposta | Data **e hora** | |
| RespondidoPor | Uma linha de texto | |
| DisciplinasComFotos | Número | |
| TotalFotos | Número | |
| Fotos | Várias linhas de texto (texto simples) | ex.: TERRAPLENAGEM: 3 · DRENAGEM PROFUNDA: 2 |
| PastaFotos | Hiperlink | link da pasta das fotos da obra |

**Formatação** (clique na coluna › Configurações da coluna › Formatar esta coluna › Modo avançado, cole e salve):
- **Situacao:** conteúdo de `Relatório Fotográfico - arquivos de montagem\1 - formatacao coluna Situacao.json`. Fica verde, laranja ou vermelho.
- **Email:** conteúdo de `2 - formatacao coluna Email (botao).json`. A coluna vira o botão **✉ E-mail**, que abre o Outlook com o e-mail do engenheiro e o assunto "Relatório Fotográfico - <obra> (rodada …)".

**Modo de exibição "Painel do Augusto"** (Exibir › Salvar como):
- **Filtro:** RodadaAtual = Sim.
- **Ordenar:** Situacao, crescente (fica Atrasada › Pendente › Respondeu).
- **Colunas, nesta ordem:** Obra, Engenheiro, Situacao, DataResposta, DisciplinasComFotos, TotalFotos, Fotos, PastaFotos, Email.
- Torne esse modo **o padrão**. Crie também um modo **"Histórico"**, sem filtro e agrupado por Rodada.

**Acesso:** Configurações da lista › Permissões, ou **Compartilhar** a lista › Augusto e equipe › **Pode exibir**.
O Augusto não precisa editar: quem escreve é o fluxo. Mande ao Augusto o link do modo "Painel do Augusto" uma vez só. Ele vale para sempre.

## Parte 3 — Microsoft Forms de grupo (15 min)
Precisa ser um forms **de grupo**, do mesmo grupo/equipe do site. Assim, as fotos caem no SharePoint da equipe, e não no seu OneDrive.
1. forms.office.com › **Formulários de grupo** (ou "Meus grupos") › escolha a equipe do site › **Novo formulário**.
   Título: **`Relatório Fotográfico das Obras`** (o Fluxo 2 usa esse nome no caminho das fotos).
2. **Descrição:** "Faça uma resposta para cada obra. Envie fotos só das disciplinas que tiveram serviço." (O prazo vai no e-mail, então o forms nunca precisa mudar.)
3. **Pergunta "Obra"**: tipo Escolha, obrigatória, **Lista suspensa**. As opções são o `nome_forms` do `relfoto_obra_responsavel.json`, uma por linha:
   Alto São Fernando · Botanique Cuiabá · Parque Vitória · Buona Vita · Jardins Da Mantiqueira · Eldorado (Urba Uberaba Estilo/Smart) · Smart Urba Reserva ·
   Smart Urba Esmeraldas · Reserva Monte Mor · Smart Urba Ribeirão · Reserva Floratta · Estilo Urba Prudente · Essência Urba Prudente · Vista da Serra ·
   Santa Maria (Cond Unique Club One/Two) · Solar das Acácias · Smart Urba Canaã
4. **11 perguntas do tipo "Carregar arquivo"**, com títulos **exatos**: TERRAPLENAGEM · DRENAGEM PROFUNDA · ESGOTO SANITÁRIO · ABASTECIMENTO DE ÁGUA ·
   PAVIMENTAÇÃO · REDE ELÉTRICA · OBRAS COMPLEMENTARES · PRAÇAS · ARBORIZAÇÃO URBANA · SINALIZAÇÃO · ÁREAS EDIFICÁVEIS.
   Em cada uma: não obrigatória, até 10 arquivos, 100 MB, tipo Imagem.
5. **Configurações:** só pessoas da organização, registrar nome, **várias respostas por pessoa** (desligar "uma resposta por pessoa").
6. **Coletar respostas › copiar o link.** Esse é o **link único**. Peça ao Claude para gravar em `link_forms` (`relfoto_parametro.json`).
7. Responda **uma vez de teste**, com 1 foto em 1 disciplina. Depois abra o site › Documentos › **Apps › Microsoft Forms › Relatório Fotográfico das Obras**.
   Confira o caminho exato da pasta (aparece no endereço, ex.: `/Shared Documents/Apps/Microsoft Forms/Relatório Fotográfico das Obras/TERRAPLENAGEM`).
   Esse é o **caminho das fotos do Forms**, usado no Fluxo 2.

## Parte 4 — Fluxo 2: "Relatório Fotográfico - Resposta recebida" (25 min)
make.powerautomate.com › **Criar › Fluxo de nuvem automatizado**.
1. **Gatilho:** Microsoft Forms › *Quando uma nova resposta é enviada*. Forms de grupo nem sempre aparece na lista: escolha "Inserir valor personalizado" e cole o **id** do forms (o trecho `id=...` do link de edição).
2. **Microsoft Forms › Obter detalhes da resposta** (mesmo forms, *Id da resposta* = conteúdo dinâmico do gatilho).
3. **SharePoint › Obter itens**, renomeie para **`Linha do painel`**. Site: o da equipe. Lista: Relatório Fotográfico - Painel.
   Consulta de filtro: `RodadaAtual eq 1 and NomeForms eq '<Obra>'`, onde `<Obra>` é a expressão `replace(<resposta Obra>,'''','''''')`.
   Contagem superior: 1.
4. **Inicializar variável** `Arquivos`, tipo **Matriz**, valor `[]`.
   **Inicializar variável** `Total`, tipo Inteiro, 0. **Inicializar variável** `ComFotos`, tipo Inteiro, 0. **Inicializar variável** `Resumo`, tipo Cadeia de caracteres, vazio.
5. **11 vezes Acrescentar à variável de matriz** (Arquivos), uma por disciplina. Valor = expressão (troque o nome e a resposta de cada disciplina):
   ```
   json(concat('{"d":"TERRAPLENAGEM","a":', if(empty(<resposta TERRAPLENAGEM>),'[]',<resposta TERRAPLENAGEM>), '}'))
   ```
   Dica: faça a primeira, use "Copiar para a área de transferência" e cole as outras 10, trocando só o nome e a resposta.
6. **Compor**, renomeie para **`Pasta`**:
   `concat('/<caminho da pasta Fotos dentro da biblioteca>/', first(body('Linha_do_painel')?['value'])?['Rodada'], '/', replace(first(body('Linha_do_painel')?['value'])?['Title'],'/','-'))`
   Se a obra não estiver no painel, use a resposta Obra no lugar do Title.
7. **Aplicar a cada** `variables('Arquivos')`, renomeie para **`Disciplina`**. Dentro dele:
   - **Incrementar variável** Total, com `length(items('Disciplina')?['a'])`.
   - **Condição** `length(items('Disciplina')?['a'])` maior que 0 › Sim: **Incrementar** ComFotos em 1.
     Ainda no Sim: **Acrescentar à variável de cadeia** Resumo, com `concat(items('Disciplina')?['d'],': ',length(items('Disciplina')?['a']),' · ')`.
   - **Aplicar a cada** `items('Disciplina')?['a']`, renomeie para **`Foto`**:
     - SharePoint › **Obter conteúdo do arquivo usando caminho**: site da equipe. Caminho:
       `concat('<caminho das fotos do Forms>/', items('Disciplina')?['d'], '/', items('Foto')?['name'])`
     - SharePoint › **Criar arquivo**: site da equipe. Pasta: `concat(outputs('Pasta'),'/',items('Disciplina')?['d'])` (cria as pastas sozinho).
       Nome: `items('Foto')?['name']`. Conteúdo: o corpo da ação anterior.
8. **Condição** `length(body('Linha_do_painel')?['value'])` igual a 1.
   - **Sim** › SharePoint › **Atualizar item**, Id = `first(body('Linha_do_painel')?['value'])?['ID']`. Preencha:
     - Obra = o Title atual;
     - Situacao = Respondeu;
     - DataResposta = *Hora de envio* da resposta;
     - RespondidoPor = *Email do respondente*;
     - TotalFotos = `add(int(coalesce(first(body('Linha_do_painel')?['value'])?['TotalFotos'],0)), variables('Total'))` (soma, se a obra for respondida 2 vezes);
     - DisciplinasComFotos = `max(int(coalesce(first(body('Linha_do_painel')?['value'])?['DisciplinasComFotos'],0)), variables('ComFotos'))`;
     - Fotos = `concat(coalesce(first(body('Linha_do_painel')?['value'])?['Fotos'],''), variables('Resumo'))`;
     - PastaFotos = `concat('<URL da pasta Fotos>/', first(body('Linha_do_painel')?['value'])?['Rodada'], '/', encodeUriComponent(replace(first(body('Linha_do_painel')?['value'])?['Title'],'/','-')))`.
   - **Não** (obra fora da lista ou fora de rodada) › **Criar item** com:
     - Obra = resposta Obra;
     - Situacao = Respondeu;
     - RodadaAtual = Sim;
     - Fotos = "Fora da lista: " + Resumo;
     - demais campos iguais ao Sim.
9. Salve. Teste com a resposta de teste da Parte 3.

## Parte 5 — Fluxo 1: "Relatório Fotográfico - Rodada (todo dia)" (35 min)
**Criar › Fluxo de nuvem agendado**: repetir a cada **1 dia**, às **07:00**, fuso **(UTC-03:00) Brasília**.

**Ler a lista oficial** (3 vezes SharePoint › *Obter conteúdo do arquivo usando caminho*, site da equipe):
`.../Banco de dados/Produção/Relatório Fotográfico/relfoto_parametro.json`, `relfoto_obra_responsavel.json` e `relfoto_responsavel.json`.
Depois de cada uma, uma ação **Compor** (`PAR`, `OBR`, `PES`) com a expressão (troque o nome da ação):
```
json(if(contains(string(body('Obter_parametros')),'$content'), base64ToString(body('Obter_parametros')?['$content']), string(body('Obter_parametros'))))
```
**Compor `PX`** (deixa ler os parâmetros pelo nome): `xml(json(concat('{"r":{"i":', string(outputs('PAR')), '}}')))`
Cada parâmetro vira uma expressão como esta (troque `prazo_dias` pelo parâmetro):
`xpath(outputs('PX'),'string(//i[chave="prazo_dias"]/valor)')`

**Compor (uma ação para cada):**
- `Hoje` = `convertTimeZone(utcNow(),'UTC','E. South America Standard Time','yyyy-MM-dd')`
- `Primeira` = parâmetro `data_primeira_rodada`. `Periodo` = `int(<parâmetro periodicidade_meses>)`. `PrazoDias` = `int(<parâmetro prazo_dias>)`.
- `MesesDesde` = `sub(add(mul(int(substring(outputs('Hoje'),0,4)),12),int(substring(outputs('Hoje'),5,2))), add(mul(int(substring(outputs('Primeira'),0,4)),12),int(substring(outputs('Primeira'),5,2))))`
- `AbreHoje` = `and(equals(substring(outputs('Hoje'),8,2),substring(outputs('Primeira'),8,2)), greaterOrEquals(outputs('MesesDesde'),0), equals(mod(outputs('MesesDesde'),outputs('Periodo')),0))`
  A data da 1ª rodada deve cair entre os dias 1 e 28, para valer em todos os meses.

### A) Abrir a rodada — Condição `outputs('AbreHoje')` é igual a `true`
1. **Obter itens** do Painel com filtro `RodadaAtual eq 1`. **Aplicar a cada** um deles: **Atualizar item** com RodadaAtual = Não. (Obra = Title, que é obrigatório.)
2. **Aplicar a cada** `outputs('OBR')`, renomeie para **`Obra`**. Dentro, **Condição** `items('Obra')?['ativo']` igual a true. No Sim:
   - **Filtrar matriz** `outputs('PES')` onde `item()?['id']` igual a `items('Obra')?['responsavel_id']`. Renomeie para **`Pessoa`**.
   - **Office 365 Users › Pesquisar usuários (V2)**, termo `first(body('Pessoa'))?['nome']`, contagem 1.
     O fluxo acha sozinho o e-mail pelo nome quando o JSON está sem e-mail.
   - **Compor `EmailFinal`** = `if(empty(first(body('Pessoa'))?['email']), first(body('Pesquisar_usuários_(V2)')?['value'])?['Mail'], first(body('Pessoa'))?['email'])`
   - **Criar item** no Painel:
     - Obra = `items('Obra')?['obra_nome']`;
     - NomeForms = `items('Obra')?['nome_forms']`;
     - ObraId = `items('Obra')?['obra_id']`;
     - Engenheiro = `first(body('Pessoa'))?['nome']`;
     - Email = EmailFinal;
     - Rodada = `substring(outputs('Hoje'),0,7)`;
     - RodadaAtual = Sim;
     - Situacao = Pendente;
     - Prazo = `formatDateTime(addDays(outputs('Hoje'),outputs('PrazoDias')),'yyyy-MM-dd')`;
     - TotalFotos = 0 e DisciplinasComFotos = 0.
3. **Avisar cada engenheiro uma vez só, com todas as obras dele:**
   - **Obter itens** do Painel com filtro `RodadaAtual eq 1`. Renomeie para **`Rodada`**.
   - **Selecionar** a partir de `body('Rodada')?['value']`, em **modo texto** (ícone ao lado do Mapear), com `item()?['Email']`. Renomeie para **`Emails`**.
   - **Aplicar a cada** `union(body('Emails'),body('Emails'))` (lista sem repetição), renomeie para **`Eng`**:
     - **Filtrar matriz** `body('Rodada')?['value']` onde `item()?['Email']` igual a `items('Eng')`. Renomeie para **`DoEng`**.
     - **Selecionar** (modo texto) a partir de `body('DoEng')`, com `item()?['Title']`. Renomeie para **`ObrasEng`**.
     - **Office 365 Outlook › Enviar um email (V2)**:
       - Para: `items('Eng')`;
       - Assunto: `concat('Relatório Fotográfico — enviar até ', formatDateTime(first(body('DoEng'))?['Prazo'],'dd/MM/yyyy'))`;
       - Corpo: modo código `</>`, cole `3 - email de aviso (abertura).html` e troque:
         - {{Nome do engenheiro}} = `first(body('DoEng'))?['Engenheiro']`;
         - {{Lista das obras}} = `join(body('ObrasEng'),'<br>')`;
         - {{Rodada}}, {{Prazo}};
         - {{Link do Forms}} = parâmetro `link_forms`;
         - {{Instruções}} = parâmetro `instrucoes`;
         - {{Link da cartilha}} = parâmetro `link_cartilha`.

### B) Lembrete — depois da Condição A (fora dela)
1. **Obter itens** do Painel com filtro `RodadaAtual eq 1 and Situacao eq 'Pendente'`. Renomeie para **`Pendentes`**.
2. **Condição:**
   `and(greater(length(body('Pendentes')?['value']),0), equals(<parâmetro lembrete_automatico>,'true'), equals(outputs('Hoje'), formatDateTime(addDays(first(body('Pendentes')?['value'])?['Prazo'], mul(-1,int(<parâmetro lembrete_dias_antes>))),'yyyy-MM-dd')))`
   No Sim: repita o bloco **A.3** (sem repetição de engenheiro), usando `body('Pendentes')?['value']` no lugar de `body('Rodada')?['value']`.
   O corpo é `4 - email de lembrete.html`, com título "Lembrete".

### C) Atraso — depois de B
**Condição:** `and(greater(length(body('Pendentes')?['value']),0), equals(outputs('Hoje'), formatDateTime(addDays(first(body('Pendentes')?['value'])?['Prazo'],1),'yyyy-MM-dd')))`
No Sim:
- **Aplicar a cada** pendente: **Atualizar item** com Situacao = Atrasada.
- Repita o bloco A.3 com o e-mail de lembrete e o título "Prazo vencido". Cc = parâmetro `copia_atraso` (vazio = sem cópia).

Salve. **Para testar sem esperar o dia:** troque por um momento a `data_primeira_rodada` para hoje e rode o fluxo em "Testar › Manualmente". Depois volte a data.

## Parte 6 — Segurança do processo (5 min)
- Nos dois fluxos: **Compartilhar › adicionar coproprietário** (alguém da equipe). Assim, se você sair de férias ou de cargo, o processo não para.
- Os e-mails saem da sua caixa. Se preferir, troque a ação por *Enviar um email de uma caixa de correio compartilhada*.
- Os fluxos só **leem** os JSON. Quem grava a lista oficial é a Produção Conectada (ou o Claude), nunca o fluxo.

## Depois de montado — o que acontece sem você fazer nada
- No dia da rodada, às 07:00, cada engenheiro recebe **um e-mail com as obras dele e o link único**.
- Cada resposta vira **Respondeu** no painel, com data, quem respondeu e quantas fotos por disciplina. As fotos ficam em **Fotos › rodada › obra › disciplina**.
- N dias antes do prazo: **lembrete** para quem não respondeu. No dia seguinte ao prazo: **Atrasada** e e-mail.
- O Augusto abre o link do **Painel do Augusto** quando quiser. O botão **✉ E-mail** fala direto com o engenheiro da obra.
- Na próxima rodada (a cada `periodicidade_meses`), tudo se repete sozinho, com o mesmo link.
