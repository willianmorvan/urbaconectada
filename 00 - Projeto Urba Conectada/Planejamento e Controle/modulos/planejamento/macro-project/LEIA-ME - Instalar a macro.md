# Visão do Planejamento: instalar a macro no MS Project

Isto é feito **uma vez em cada máquina** que tem o MS Project (são 4 analistas) e leva uns 5 minutos.
Depois, toda vez que o analista apertar **Salvar** em um cronograma, o Project publica a visão na pasta da equipe. Ele não precisa fazer mais nada.

## Onde fica cada coisa (pasta da equipe)
- **Arquivos da macro** (o que vai ser importado):
  `Planejamento e controle - Planejamento e Controle - Urba\00 - Projeto Urba Conectada\Planejamento e Controle\modulos\planejamento\macro-project`
- **Destino das publicações** (onde a macro grava):
  `Planejamento e controle - Planejamento e Controle - Urba\00 - Projeto Urba Conectada\Banco de dados\Cronograma`

Na máquina do analista, as duas pastas começam com `C:\Users\<usuário dele>\OneDrive - MRV\`. Para isso, a biblioteca **"Planejamento e controle - Planejamento e Controle - Urba"** precisa estar **sincronizada** no OneDrive dele.

## Arquivos da pasta macro-project
| Arquivo | Para quê |
|---|---|
| `Publicador.bas` | a macro que monta e grava o arquivo da obra |
| `EventosApp.cls` | "escuta" o botão Salvar de qualquer cronograma |
| `ThisProject - colar no ProjectGlobal.txt` | 3 linhas que ligam a macro quando o Project abre |

## Passo a passo
1. Abra o **MS Project**. Pode ser com um cronograma aberto ou sem nenhum.
2. Aperte **Alt + F11** para abrir o editor do VBA.
3. No painel da esquerda (**Projeto – VBAProject**), clique em **ProjectGlobal (Global.MPT)**. Se o painel não aparecer, aperte **Ctrl + R**.
4. Menu **Arquivo → Importar arquivo…** (ou **Ctrl + M**) → vá até a pasta **macro-project** → escolha `Publicador.bas` → **Abrir**.
5. Repita o passo 4 com `EventosApp.cls`.
6. Ainda no ProjectGlobal, abra **Microsoft Project Objetos → ThisProject** com um duplo clique. Abra o arquivo `ThisProject - colar no ProjectGlobal.txt` no Bloco de Notas, copie as 3 linhas que começam em `Private Sub` e cole na janela branca do ThisProject.
7. Aperte **Ctrl + S** e feche o editor do VBA.
8. **Feche o Project.** Se ele perguntar se quer salvar o **Global**, responda **Sim**.
9. Abra o Project de novo e abra um cronograma.
10. Vá em **Exibir → Macros → Macros…**, escolha **VP_ConfigurarPasta** → **Executar** e cole o caminho da pasta **Banco de dados\Cronograma** dessa máquina. Para copiar o caminho, abra a pasta no Explorador, clique na barra de endereço e use Ctrl + C.

Pronto. Para conferir, rode a macro **VP_Situacao**: ela deve mostrar **LIGADA** e o caminho da pasta.

## Teste (o primeiro salvamento)
1. No cronograma, confira a **data de status**: **Projeto → Informações do Projeto → Data de status**.
2. Aperte **Salvar**.
3. A barra de status do Project (embaixo, à esquerda) deve mostrar: *"Visão do Planejamento: <Obra> publicado (data de status dd/mm/aaaa) às hh:mm"*.
4. Em **Banco de dados\Cronograma** deve aparecer `<Obra>\<aaaa-mm-dd>.json`. O arquivo `_log_publicacao.txt` registra cada publicação: data, usuário, obra e resultado.
5. Em qualquer máquina, mesmo sem Project: abra a ferramenta → **Planejamento** → conecte a pasta **Banco de dados\Cronograma** → **↻ Atualizar**.

## Regras importantes
- **Sem data de status, o cronograma não é publicado.** O analista vê um aviso uma vez e o cronograma é salvo normalmente.
- **Cada data de status é uma publicação separada.** Salvar de novo com a mesma data substitui a publicação; com outra data, cria uma nova. Assim dá para estar no cronograma de setembro e ainda corrigir o de agosto.
- **O nome da obra vem do nome do arquivo:** "Cronograma de obra - Eldorado" vira **Eldorado**.
- Só são publicados arquivos com **"cronograma"** no nome. Arquivos pessoais e de teste ficam de fora.
- **As colunas da tabela completa são as que estão na tela do analista** no momento do salvamento.
- A macro **nunca impede o salvamento**. Se der erro (por exemplo, pasta fora do ar), o cronograma é salvo normalmente e o erro aparece na barra de status e no log.

## Macros disponíveis (Exibir → Macros)
| Macro | O que faz |
|---|---|
| `VP_ConfigurarPasta` | escolhe ou troca a pasta de publicação desta máquina |
| `VP_PublicarAgora` | publica o cronograma aberto sem precisar salvar |
| `VP_Situacao` | mostra se está ligada, a pasta e a versão |
| `VP_Ligar` / `VP_Desligar` | liga ou desliga até fechar o Project |

A configuração de cada máquina fica em `%APPDATA%\VisaoPlanejamento\config.txt` (linhas `PASTA=` e `FILTRO_NOME=`).

## Se não funcionar
- **Nada aparece na barra de status ao salvar:** rode `VP_Situacao`. Se estiver DESLIGADA, rode `VP_Ligar` e avise o Felipe, porque o passo 6 (ThisProject) pode não ter sido salvo.
- **O Project bloqueou as macros:** não altere a segurança por conta própria. Fale com a TI.
- **Erro ao importar** (texto estranho ou acentos quebrados): avise o Felipe e não edite o arquivo.
