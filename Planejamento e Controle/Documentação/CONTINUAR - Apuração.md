# CONTINUAR — Apuração: primeiro problema

> Conversa da frente "Apuração: primeiro problema". Dona do módulo continua sendo a conversa **"Apuração de Custos"**.
> Esta frente decide o próximo passo e combina com ela. Nenhum código da ferramenta foi mudado até aqui.

## Decisão do Felipe (05/11/2026)
- A apuração já funciona: os analistas organizam cada custo e fazem as divisões. Isso está ok.
- Pergunta dele: **dá para acelerar com automação/agente?** O analista continua sendo o piloto (só confere e decide).
- Caminho escolhido: **sugerir a categoria pelo histórico** (regra simples, sem IA) e, no futuro, apurar por exceção.
  IA de fora só para o que sobrar, e só com OK da TI (dados do SAP sairiam da empresa).

## Teste feito em 05/11/2026 (só leitura, nada gravado nos arquivos da ferramenta)
- **Como:** leu os `Apuracao_<OBRA>.json`. Aprendeu com os meses antigos e tentou adivinhar a categoria
  dos **2 últimos meses do SAP** de cada obra, comparando com o que o analista escolheu (o "gabarito").
  Só linhas CJI3 (as que entram no total), sem as provisórias.
- **Regra:** procura o mesmo "costume" no histórico, do mais específico para o mais geral:
  fornecedor+classe+PEP+objeto → fornecedor+classe+PEP → classe+PEP+objeto → texto da partida+classe → fornecedor+classe → classe+PEP.
  Só sugere quando o costume é firme (≥ 90% das vezes a mesma categoria e pelo menos 2 casos).
- **Script e resultado:** `Esboços\Apuração - teste sugestão\` (`teste_sugestao.py`, `resultado.json`). Só o Claude roda.

### Resultado (2.154 linhas novas de teste, R$ 23,6 milhões)
| | Em dinheiro | Em linhas |
|---|---|---|
| Sugestão certa | **75,0%** | 658 |
| Sugestão errada | 2,6% | 165 |
| Ficou em dúvida (analista decide) | 15,5% | 1.098 |
| Sem histórico (analista decide) | 6,0% | 219 |
| Linha dividida (analista decide) | 1,0% | 14 |

- Quando a regra sugere, acerta **8 de cada 10 linhas**.
- Por obra: muito bom em Bem Viver Prudente (100%), Vista da Serra (97%), Reserva Votorantim (90%).
  Fraco em Mantiqueira (8%) e Solar das Acácias (quase sem histórico).
- **Por que erra:** quase sempre porque o analista **mudou o jeito de classificar** com o tempo
  (ex.: Mantiqueira tinha "JDM OBRA - ATÉ MAIO/26", categoria que valia só até maio; Esmeraldas passou
  "SALÁRIOS INDIRETOS" para "ADMINISTRAÇÃO E DESPESAS"). Dar mais peso aos meses recentes **não melhorou** (testado com 3 e 6 meses).
- **Smart Urba Ribeirão:** 960 linhas no teste, 742 "em dúvida". É a obra que mais ganharia com uma regra melhor. Investigar.
- **Parque Vitória:** o arquivo tem 19.462 linhas, mas **nenhuma com categoria**. Não entrou no teste. Perguntar ao Felipe.
- **Mês:** nos meses recentes o analista põe o mês igual ao do SAP (58%) ou 1 mês antes (42%). Ainda não há regra clara para sugerir o mês.

## Relatório para o gestor (05/11/2026)
- PDF de 3 páginas: `Esboços\Apuração - teste sugestão\Relatório para o gestor - Apuração.pdf` (fonte: `Relatório para o gestor.html`, mesmo lugar).

## Achado Smart Urba Ribeirão (05/11/2026)
- Das 742 linhas "em dúvida", cerca de **660 são créditos de PIS/COFINS** do mês (texto "CONST CRÉD. PIS/COFINS NÃO CUM. <MÊS>"),
  sem fornecedor e espalhados por todos os PEPs. O analista sempre põe em "NÃO CONSIDERAR (PIS)" / "(COFINS)": ficam fora do total.
- A regra errou porque olhava fornecedor/classe/PEP; o que decide aqui é o **texto da partida**.
- Mesmo tipo de linha em Bem Viver ("NÃO CONSIDERAR (ESTORNO)") e Vista da Serra ("TOMADA DE PASSIVO / PIS / COFINS"):
  cada obra usa um nome diferente para a mesma coisa.
- Próximo: incluir no teste uma regra por palavra-chave do texto, aprendida por obra, e rodar de novo.
- Scripts: `Esboços\Apuração - teste sugestão\investigar_obra.py` e `pis_cofins.py`.

## Teste 2 — com a regra pelo texto (05/11/2026)
- Mudança: o texto da partida, sem números e sem nome de mês, passou a ser olhado **primeiro** (texto+PEP), e no fim (só texto).
  Rodar: `TEXTO=1` e `TEXTO_PRIMEIRO=1` no `teste_sugestao.py`. Resultado em `resultado_texto2.json`.
- **Linhas que o analista classifica do zero: 1.331 → 618** (caiu mais da metade).
  Linhas com sugestão: 38% → 71%. Acerto quando sugere: 80% → 87%. Correções: 165 → 204.
- Em dinheiro quase não muda (75% → 76%): as linhas de PIS/COFINS são muitas, mas de valor pequeno.
- Smart Urba: do zero 743 → 51 linhas; sugestão certa em 824 de 960.
- Ainda erra: PIS/COFINS de "SURIB - OUTRAS ÁREAS" (parte resolvida pelo PEP) e **Esmeraldas** (60% do valor testado errado:
  "SALÁRIOS INDIRETOS" virou "ADMINISTRAÇÃO E DESPESAS"; categoria antiga continua sendo sugerida).
- Próximo candidato: não sugerir categoria que o analista deixou de usar (encerrada ou renomeada).

## Teste 3 — não sugerir categoria fora de uso (05/11/2026) → NÃO ADOTAR
- Testado com 2, 3 e 6 meses sem uso (`ATIVA=N`). Não melhorou: valor certo continua 76%; com 2 meses os erros até sobem.
- Motivo, olhando os dados:
  - **Esmeraldas:** não é troca de nome. "SALÁRIOS INDIRETOS" e "ADMINISTRAÇÃO E DESPESAS" são usadas **em paralelo** desde fev/26;
    em set/26 o analista pôs 14 linhas "GB16 SMART URB ESMERALDAS" em ADMINISTRAÇÃO. Só o analista sabe o critério → perguntar.
  - **Mantiqueira:** "JDM OBRA - ATÉ MAIO/26" era um balde geral até mai/26; desde jun-jul/26 o analista detalha
    (MANUTENÇÃO DO CANTEIRO, SSMA...). A troca foi bem no meio do teste. **Se resolve sozinha** com os próximos meses salvos.
  - **Esmeraldas, detalhe (05/11):** as linhas "GB16 SMART URB ESMERALDAS" são a folha da obra (salários, FGTS, INSS, férias),
    ~15 por mês desde mar/25. **Não falta exemplo.** Quase todo mês vão para SALÁRIOS INDIRETOS, mas em **fev/26, mai/26 e set/26**
    foram para ADMINISTRAÇÃO E DESPESAS. **Perguntar ao analista da Esmeraldas o critério** desses meses.
- Conclusão: fica valendo a regra do Teste 2. Erros de "mudança de costume" não se preveem pelo histórico; na tela, o analista corrige e o mês seguinte já aprende.

## Sobre custo e fluxo (resposta ao Felipe, 05/11/2026)
- A regra pelo histórico **não tem custo**: é contagem simples dentro da ferramenta, sem IA de fora, sem licença.
- **Não precisa treinar à mão** nem exportar/importar: cada "Salvar apuração" já vira histórico, e a próxima abertura já usa.
- Ideia para acompanhar: a ferramenta mostrar quantas sugestões foram aceitas e quantas corrigidas (o "placar" da regra).

## Decisão 05/11/2026: não publicar nada por enquanto
- Toda publicação passa pela conversa **"Publicações"** (ver `AVISOS`). Esta frente não tem nada pendente de publicação.
- Pendente com o analista da Esmeraldas: o critério de fev, mai e set/26 (folha em ADMINISTRAÇÃO E DESPESAS).

## Respostas do Felipe (05/11/2026)
- **Parque Vitória:** sem categoria porque a apuração dela ainda está no **modelo antigo** (planilha). Trazer esse histórico
  é assunto para discutir **mais para frente**. Até lá, a Parque Vitória fica sem sugestão.
- **Esmeraldas:** o analista está **de férias**. A pergunta sobre fev, mai e set/26 fica esperando a volta dele.
- **Mês:** **não existe regra fixa**. O analista fala direto com a obra e acompanha o dia a dia, então sabe se o mês do SAP
  está certo. É análise, não regra. **Decisão: não automatizar o mês.** No máximo, um dia, mostrar o mês do SAP já preenchido
  para o analista conferir, mas só se o histórico (SAP x o que eles puseram) mostrar que isso ajuda.

## Teste 4 — sugerir o MÊS (05/11/2026, só leitura)
- Script: `Esboços\Apuração - teste sugestão\teste_mes.py` → `resultado_mes.json`. Mesmo método: 2 últimos períodos do SAP (3.115 linhas).
- **Em dinheiro, "mês = mês do SAP" já acerta 97,5%.** Somando "se o texto da partida tem nome de mês, usa ele": 98,1%.
- **Em linhas, 54% → 76%.** O histórico (fornecedor/PEP/texto) **não ajuda** para mês (só 20%). "Data doc." é sempre o dia 1º do período: não serve.
- **Padrão achado:** cada mês do SAP se divide entre o próprio mês e o anterior. As linhas que caem no SAP nos primeiros dias do mês,
  antes de fechar o mês anterior (notas "VR.REF.NF", créditos PIS/COFINS), o analista puxa para o fechamento que está aberto.
  Ou seja: **mês = o fechamento que estava aberto quando a linha apareceu.** Os arquivos não guardam o dia do lançamento, então isso não dá para testar.
- Ideia para a tela (não testada): linha nova já vem com o mês do fechamento aberto; o analista só troca quando a obra disser outra coisa.
- Exceções vistas: atrasos recuperados (Mantiqueira mar-abr/26 lançadas em mai/26; Votorantim jul/26 em ago/26) e reclassificações de meses antigos (Esmeraldas 2025).

## Teste 5 — melhorias na categoria (05/11/2026, só leitura)
- Script: `Esboços\Apuração - teste sugestão\teste_melhorias.py` → `resultado_melhorias.json` (variantes 0 a 15; `SO=0,14` roda só algumas, `OBRAS=1` mostra por obra).
- **Adotar:**
  - **Aprender mês a mês** (como na tela: o 2º mês já aprende com o 1º salvo). Ganho pequeno, mas é o jeito real.
  - **Família de medição:** categorias numeradas (OBRAGEN PAVIMENTAÇÃO BM11 → BM12, FADINI MEDIÇÃO 05 → 06). A regra reconhece a família e sugere o **próximo número**.
    Era a maior parte do dinheiro "do zero". Só vira família se já teve 2 números diferentes.
- **Resultado (variante 14 x regra atual):** valor certo **76,1% → 78,8%**, valor errado 2,7% → 3,0%; linhas do zero **618 → 545**; certas 1.332 → 1.366.
- **Testado e NÃO adotar:** pedido de compra e material (quase nada: o fornecedor já cobre); votação de palavras (sobe o acerto, mas erra mais do que acerta nas linhas a mais);
  "costume mais recente vale" (piora); exigir 80% (mais erros) ou 95% (dobra as linhas do zero).
- **O que sobra e não se resolve com regra:** Solar das Acácias (obra nova, melhora sozinha em 2-3 meses); Santa Maria (mesmo fornecedor entre ADIANTAMENTO e REDE ÁGUA E ESGOTO - ZANETTE);
  Esmeraldas (critério do analista). Nestes casos o caminho é perguntar o critério ao analista, não mais regra.

## Pedido escrito (05/11/2026)
- `Esboços\Apuração - teste sugestão\Pedido para Apuração de Custos - sugestão pelo histórico.md`: regra da categoria (Teste 2 + família de medição),
  regra do mês, placar, o que não muda e como testar. Aproveita o selo AUTO que já existe (`aplicarCatAuto()` no `apuracao.js`).
- **ENVIADO em 05/11/2026** à conversa "Apuração de Custos", com o esboço visual **aprovado pelo Felipe**. Agora é com ela:
  construir, o Felipe testa na máquina dele, e a publicação passa pela conversa "Publicações".
- **Esboço da tela** (Felipe pediu o melhor visual e ver antes): `Esboços\Apuração - teste sugestão\Esboço da tela - sugestão.html`,
  com o CSS real da Apuração, "Como é hoje" × "Como ficaria". Abrir pelo servidor `proposta-operacao` (porta 8774) ou direto no navegador.
  Aguardando o Felipe aprovar. Descrito na seção 6b do pedido.
- **Regra nova (05/11):** botão "Liberar acesso a todas" em toda página com mais de uma pasta. Registrada no AVISOS, em
  `Regras para página nova.md` e na memória; recado enviado à conversa "Pendências". Incluída no pedido da Apuração.

## Encerramento desta frente (05/11/2026)
- Raciocínio fechado: testes feitos, pedido e esboço aprovados e enviados à "Apuração de Custos". Esta conversa foi arquivada.
- Continua na conversa nova **"Apuração → Gerencial (integração)"**: como a apuração (e a sugestão) se liga ao Gerencial.

## Próximos passos (aguardando o Felipe)
1. Felipe decide se o resultado justifica colocar a sugestão na tela (o selo AUTO de hoje já existe e pode ser ampliado).
2. Investigar Smart Urba Ribeirão e entender a regra do mês.
3. Combinar com a conversa "Apuração de Custos" a mudança no `apuracao.js` (ela é a dona do módulo).
