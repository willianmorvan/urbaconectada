# Passo a passo — máquina do Augusto (Fotos para o App do Cliente · Relacionamento com Cliente)

> Atualizado em 23/11/2026. Substitui a versão de 17/11 (que só dava acesso para ver).
> Decisão do Felipe (17/11): **o e-mail aos engenheiros sai da caixa do Augusto**, sem depender da TI.
> O nome da área é **Relacionamento com Cliente** (não é "Comercial"). A pasta técnica `modulos\comercial\` não muda.

## Como funciona hoje e como vai ficar
- Hoje os fluxos **1 (Rodada)** e **3 (E-mail de teste)** mandam e-mail pela conta do Felipe.
- Para sair do Augusto: o Felipe põe o Augusto como **coproprietário** desses 2 fluxos. Depois, o Augusto troca **só a conexão do Outlook** nas 3 etapas de e-mail de cada fluxo.
- Todo o resto continua com a conta do Felipe: a leitura dos arquivos, o painel e as fotos. Os fluxos 2 e 4 não mandam e-mail e não mudam.

## O que o Felipe compartilha com o Augusto
| O quê | Como | Para quê |
|---|---|---|
| Fluxo "Fotos para o App do Cliente - Rodada (todo dia)" | Coproprietário | trocar o e-mail para o dele |
| Fluxo "Fotos para o App do Cliente - E-mail de teste (botão)" | Coproprietário | trocar o e-mail para o dele |
| Lista "Fotos para o App do Cliente - Painel" | Pode exibir | ver quem respondeu |
| Pasta `Banco de dados › Produção › Relatório Fotográfico › Fotos` | Pode exibir | abrir as fotos |
| PDF da cartilha (`Planejamento e Controle › modulos › comercial › cartilha`) | link "Pessoas na MRV" | já vai no e-mail; não precisa mandar à parte |

**Não precisa:** a tela Relacionamento com Cliente (fica com o Planejamento e Controle), o Forms (é do grupo) e os fluxos 2 e 4.

## Parte 1 — O Felipe (10 minutos)
1. Abrir https://make.powerautomate.com › **Meus fluxos**.
2. Clicar no fluxo **"Fotos para o App do Cliente - Rodada (todo dia)"**.
3. No quadro **Proprietários**, clicar em **Editar** › digitar o nome do Augusto › escolher ele. Se aparecer a pergunta das conexões, só confirmar.
4. Fazer o mesmo no fluxo **"Fotos para o App do Cliente - E-mail de teste (botão)"**.
5. Abrir o painel `https://mrvengenhariasa.sharepoint.com/sites/PlanejamentoeControle-Urba/Lists/RelatorioFotograficoPainel` › **Compartilhar** › Augusto › **Pode exibir** › **Enviar**.
6. No Explorador de Arquivos: `00 - Projeto Urba Conectada › Banco de dados › Produção › Relatório Fotográfico` › botão direito em **Fotos** › **Compartilhar** › Augusto › **Pode exibir** › **Enviar**.
7. Avisar o Augusto que está pronto.

## Parte 2 — O Augusto, no computador dele (10 minutos, Microsoft Edge)
Faça nos **2 fluxos**. Cada um tem **3 etapas de e-mail**:
- Fluxo **Rodada (todo dia)**: etapas **Avisar abertura**, **Lembrar** e **Avisar atraso**.
- Fluxo **E-mail de teste (botão)**: etapas **Enviar aviso**, **Enviar lembrete** e **Enviar atraso**.

1. Abrir https://make.powerautomate.com e entrar com o e-mail da Urba.
2. Ir em **Meus fluxos** › aba **Compartilhados comigo** › clicar no fluxo › **Editar**.
3. As etapas de e-mail ficam dentro de blocos (condições e "aplicar a cada"). Clique nos blocos para abrir até achar cada uma.
4. Em cada etapa de e-mail, embaixo, aparece **"Conectado a araujo.felipe@…"**. Clicar em **Alterar conexão** › escolher a conta do Augusto. Se não aparecer, clicar em **Adicionar nova** e entrar com o e-mail dele.
5. Repetir nas 3 etapas. Não mexer em mais nada.
6. Clicar em **Salvar** (no alto). Não clicar em "Desativar" nem em "Testar".
7. Repetir no outro fluxo.

## Parte 3 — Conferir (Felipe, 2 minutos)
1. Tela **Relacionamento com Cliente** › aba **Situação e modo** › **Enviar e-mail de teste** › **aviso** › **só 1 exemplo**.
2. O e-mail "[TESTE]" deve chegar **vindo do Augusto**. Se vier do Felipe, faltou trocar alguma etapa no fluxo 3.
3. O fluxo 1 só se confere na próxima rodada, lembrete ou atraso. Ele usa as mesmas trocas.

## Cuidados
- Se o Augusto trocar a senha ou sair da empresa, os e-mails param. Para corrigir, outra pessoa troca a conexão de novo, do mesmo jeito.
- Se um fluxo for **reimportado** (Importar › Atualizar), a conexão volta para a do Felipe e o fluxo **desliga**. Depois de reimportar: trocar de novo, salvar pelo editor e ligar (regra do item 1i).
- Os engenheiros só recebem quando o modo mudar para **valendo** (aba Situação e modo › Passar para valendo…), e só com o OK do Felipe.

## Pedido pronto para o Claude do Augusto (colar no Claude dele, com o Claude in Chrome ligado)
```
Preciso trocar a conta que envia e-mail em 2 fluxos do Power Automate que o Felipe Araujo compartilhou comigo (sou coproprietário).
Use o Claude in Chrome, na minha conta da Urba, em https://make.powerautomate.com.

Fluxos e etapas (todas do tipo "Enviar um email (V2)", do Office 365 Outlook):
1. "Fotos para o App do Cliente - Rodada (todo dia)": etapas "Avisar abertura", "Lembrar" e "Avisar atraso".
2. "Fotos para o App do Cliente - E-mail de teste (botão)": etapas "Enviar aviso", "Enviar lembrete" e "Enviar atraso".

O que fazer em cada fluxo: Meus fluxos > Compartilhados comigo > abrir o fluxo > Editar.
Ache cada etapa acima (estão dentro de condições e "aplicar a cada"; abra os blocos).
Em cada uma, troque a conexão ("Alterar conexão") para a MINHA conta do Office 365 Outlook. Se ela não existir, crie e me deixe fazer o login.
Depois, clique em Salvar.

Regras:
- Não mude mais nada: nem texto, nem destinatário, nem outras conexões (SharePoint/OneDrive ficam como estão).
- Não desative, não exclua, não teste e não execute os fluxos. Não envie nenhum e-mail.
- Se pedir senha ou login, pare e me peça para fazer.
- No fim, me diga, por fluxo, quais etapas ficaram com a minha conexão e se salvou sem erro.
```
