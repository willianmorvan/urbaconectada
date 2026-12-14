/* =====================================================================
   ASSISTENTE — BASE DE CONHECIMENTO (Produção Conectada, 07/12/2026)
   Só DADOS. O código fica em assistente.js. Para ensinar algo novo à assistente, mexa só aqui:
   - destinos:   telas que ela sabe abrir, de TODA a Produção Conectada (nome, caminho a partir da pasta do projeto, sinônimos).
                 Qualquer pessoa pode pedir: a assistente não limita por login; o login da própria tela continua valendo.
   - respostas:  perguntas de conhecimento (palavras que ativam, texto da resposta e de onde veio).
   - obras:      siglas das obras (usadas nos nomes de arquivo das apurações e das medições).
   - sugestoes:  comandos sugeridos em cada tela (chave = id do destino).
   - ia:         ponto da IA de verdade (chave de API). DESLIGADO. Nunca colocar chave aqui (ver o documento
                 "Planejamento e Controle\Documentação\Assistente - funções avançadas sugeridas.md").
   Regras do texto: frases curtas, sem termo técnico sem explicar, sempre "Planejamento e Controle" (nunca a sigla).
   Fontes: manuais oficiais de Planejamento e Controle (pasta "Manuais de trabalho - Planejamento e Controle\
   0 - Manuais 2026\7. PUBLICADO", numeração nova de 13/11/2026), a skill "engenheiro-civil" e o que o Felipe confirmou.
   Os manuais são de uso interno: este arquivo fica só dentro da ferramenta.
   ===================================================================== */
window.UCAssistenteConhecimento = {
  versao: "R02 · 09/12/2026",
  nome: "Assistente Urba",

  /* ---------------- TELAS QUE ELA SABE ABRIR ----------------
     caminho: a partir da pasta do projeto (onde fica "Produção Conectada.html").
     modulo / sub: os mesmos data-uc-modulo / data-uc-sub dos cartões (só para avisar que a tela pode pedir o e-mail; não bloqueia).
     reconhecer: pedaço do endereço que indica que a pessoa ESTÁ nesta tela (para as sugestões). */
  destinos: [
    { id: "inicio", nome: "tela inicial da Produção Conectada", caminho: "Produção Conectada.html",
      sinonimos: ["inicio", "tela inicial", "pagina inicial", "home", "producao conectada", "comeco", "principal", "menu principal"],
      reconhecer: "/Produção Conectada.html" },
    { id: "central_pc", nome: "Central de Planejamento e Controle", caminho: "Planejamento e Controle/index.html", modulo: "planejamento_controle",
      sinonimos: ["planejamento e controle", "central de planejamento", "central do planejamento", "central planejamento e controle", "central pc", "pc", "central"],
      reconhecer: "/Planejamento e Controle/index" },
    { id: "apuracao", nome: "Apuração de Custos", caminho: "Planejamento e Controle/modulos/apuracao/index.html?origem=central",
      modulo: "planejamento_controle", sub: "apuracao_custos",
      sinonimos: ["apuracao", "apuracao de custos", "apuracao de obras", "apurar", "cji3", "classificacao de custos", "fechamento da obra", "custos da obra", "apuracoes"],
      reconhecer: "/modulos/apuracao/" },
    { id: "gerencial", nome: "Gerencial", caminho: "Planejamento e Controle/modulos/gerencial/index.html?origem=central",
      modulo: "planejamento_controle", sub: "gerencial",
      sinonimos: ["gerencial", "gerenciais", "fechamento do gerencial", "orcamento gerencial", "tendencia", "forecast"],
      reconhecer: "/modulos/gerencial/" },
    { id: "planejamento", nome: "Planejamento (cronogramas)", caminho: "Planejamento e Controle/modulos/planejamento/index.html?origem=central",
      modulo: "planejamento_controle", sub: "planejamento",
      sinonimos: ["planejamento", "cronograma", "cronogramas", "project", "ms project", "pwa", "macro do project"],
      reconhecer: "/modulos/planejamento/" },
    { id: "rateio", nome: "Rateio Backoffice", caminho: "Planejamento e Controle/modulos/rateio/index.html?origem=central",
      modulo: "planejamento_controle", sub: "rateio_backoffice",
      sinonimos: ["rateio", "rateio backoffice", "rateio back office", "backoffice", "back office", "rateio mop", "resquicios", "centros backoffice"],
      reconhecer: "/modulos/rateio/" },
    { id: "base_dashboard", nome: "Atualização da Base do Dashboard", caminho: "Planejamento e Controle/modulos/painel/index.html?origem=central",
      modulo: "planejamento_controle", sub: "base_dashboard",
      sinonimos: ["base do dashboard", "dashboard", "base dashboard", "power bi", "painel do bi", "painel bi", "base oficial", "bi", "painel"],
      reconhecer: "/modulos/painel/" },
    { id: "comercial", nome: "Relacionamento com Cliente", caminho: "Planejamento e Controle/modulos/comercial/index.html?origem=central",
      modulo: "planejamento_controle", sub: "comercial",
      sinonimos: ["relacionamento com cliente", "relacionamento", "comercial", "fotos para o app", "fotos do app", "app do cliente", "fotos"],
      reconhecer: "/modulos/comercial/" },
    { id: "contratos", nome: "Contratos e Medições", caminho: "Planejamento e Controle/modulos/contratos-medicoes/index.html?origem=central",
      modulo: "planejamento_controle", sub: "contratos_medicoes",
      sinonimos: ["contratos", "contratos e medicoes", "medicoes", "medicao", "boletim de medicao", "boletins", "bm"],
      reconhecer: "/modulos/contratos-medicoes/" },
    { id: "governanca", nome: "Governança (lista única de obras)", caminho: "Planejamento e Controle/modulos/governanca/index.html?origem=central",
      modulo: "planejamento_controle", sub: "governanca",
      sinonimos: ["governanca", "lista de obras", "lista unica de obras", "nomes das obras", "siglas", "de para"],
      reconhecer: "/modulos/governanca/" },
    { id: "gestao_projeto", nome: "Gestão do Projeto", caminho: "Planejamento e Controle/modulos/entregas/gestao-projeto.html",
      modulo: "planejamento_controle", sub: "entregas_modulo",
      sinonimos: ["gestao do projeto", "backlog", "tarefas do projeto", "versoes", "evolucao dos modulos", "entregas", "teste guiado", "testes guiados"],
      reconhecer: "/modulos/entregas/" },
    { id: "acesso", nome: "Governança de acesso (Meu acesso)", caminho: "Planejamento e Controle/modulos/acesso/index.html",
      sinonimos: ["governanca de acesso", "meu acesso", "acessos", "permissoes", "pedir acesso", "login", "senha", "usuarios"],
      reconhecer: "/modulos/acesso/" },
    { id: "producao", nome: "Central da Produção", caminho: "Produção/index.html", modulo: "producao",
      sinonimos: ["producao", "central da producao", "central de producao"], reconhecer: "/Produção/index" },
    { id: "orcamentos", nome: "Central de Orçamentos", caminho: "Orçamentos/index.html", modulo: "orcamentos",
      sinonimos: ["orcamentos", "orcamento", "central de orcamentos", "simulador"], reconhecer: "/Orçamentos/" },
    { id: "complementares", nome: "Projetos Complementares", caminho: "Projetos Complementares/index.html", modulo: "projetos_complementares",
      sinonimos: ["projetos complementares", "complementares", "analise de projeto", "projetos"], reconhecer: "/Projetos Complementares/" },
    { id: "preobra", nome: "Pré-obra", caminho: "Pré-obra/index.html", modulo: "pre_obra",
      sinonimos: ["pre obra", "preobra", "painel da pre obra", "pre-obra", "painel"], reconhecer: "/Pré-obra/" },
    { id: "qualidade", nome: "Qualidade", caminho: "Qualidade/index.html", modulo: "qualidade",
      sinonimos: ["qualidade"], reconhecer: "/Qualidade/" },
    { id: "sst", nome: "SST (Saúde e Segurança do Trabalho)", caminho: "SST/index.html", modulo: "sst",
      sinonimos: ["sst", "seguranca do trabalho", "seguranca", "saude e seguranca"], reconhecer: "/SST/" },
    { id: "meio_ambiente", nome: "Meio Ambiente", caminho: "Meio Ambiente/index.html", modulo: "meio_ambiente",
      sinonimos: ["meio ambiente", "ambiental", "gestao ambiental", "licencas"], reconhecer: "/Meio Ambiente/" },
    { id: "assistencia", nome: "Assistência Técnica", caminho: "Assistência Técnica/index.html", modulo: "assistencia_tecnica",
      sinonimos: ["assistencia tecnica", "assistencia", "chamados de assistencia"], reconhecer: "/Assistência Técnica/" },
    { id: "pos_legal", nome: "Legalização: Pós-legal", caminho: "Pós-legal/index.html", modulo: "pos_legal",
      sinonimos: ["pos legal", "legalizacao", "pos-legal"], reconhecer: "/Pós-legal/" },
    { id: "conexoes", nome: "Conexões entre áreas", caminho: "Conexões entre áreas/index.html", modulo: "conexoes",
      sinonimos: ["conexoes", "conexoes entre areas", "mapa de conexoes"], reconhecer: "/Conexões entre áreas/" }
  ],

  /* ---------------- PERGUNTAS DE CONHECIMENTO ----------------
     chaves: palavras ou frases que ativam (sem acento). Quanto mais chaves batem, mais forte.
     fonte: de onde veio (aparece embaixo da resposta). abrir: id de destino para oferecer o botão "Abrir". */
  respostas: [
    // "seja 3", "ce ji 3": é como o microfone escreve CJI3 (registro de 09/12/2026)
    { id: "cji3", chaves: ["cji3", "cji 3", "seja 3", "seja tres", "ce ji 3", "cj i3", "cj 3"], titulo: "CJI3",
      texto: "A CJI3 é o relatório do SAP com as despesas da obra já lançadas na contabilidade, pagas ou não. É o \"gasto\" (custo incorrido). Todo mês o analista extrai a CJI3 e classifica cada linha na apuração.",
      fonte: "Manual PCP-MAN-004 (extração e análise de custos CJI3/ME2L)", abrir: "apuracao" },
    { id: "me2l", chaves: ["me2l", "me2 l", "comprometido", "pedido sem nota"], titulo: "ME2L",
      texto: "A ME2L é o relatório do SAP com os pedidos de compra que ainda não têm nota fiscal lançada. É o \"comprometido\": o dinheiro já está prometido, mas ainda não virou gasto. Também mostra estoque e saldos.",
      fonte: "Manual PCP-MAN-004", abrir: "apuracao" },
    { id: "gasto_x", chaves: ["diferenca entre gasto", "gasto e medicao", "gasto e pagamento", "comprometido e gasto", "gasto x medicao", "incorrido"], titulo: "Gasto, comprometido, medição e pagamento",
      texto: "São quatro coisas diferentes. Comprometido = pedido feito, sem nota (ME2L). Gasto = nota lançada na contabilidade, paga ou não (CJI3). Medição = serviço executado conferido no boletim de medição. Pagamento = saída do dinheiro, só com ordem de compra aprovada. Comparação: o pedido é a reserva; a nota é a conta; o boletim é a conferência do que foi feito; o pagamento é o Pix.",
      fonte: "Manuais PCP-MAN-003 e 004 · skill engenheiro-civil (conceitos-base)" },
    { id: "apuracao", chaves: ["o que e apuracao", "apuracao de custos", "como funciona a apuracao", "apurar custos", "para que serve a apuracao"], titulo: "Apuração de custos",
      texto: "Apurar é classificar cada despesa da obra que veio do SAP (CJI3): em que categoria ela entra e em que mês. A planilha tem as abas BD (lista de categorias), CJI3, CJI3-ACUMULADO, ME2L, RESUMO (acumulado do mês menos o do mês anterior) e CHECK (conferências). Na Produção Conectada a ferramenta sugere a categoria e o analista confirma.",
      fonte: "Manual PCP-MAN-004 · módulo Apuração de Custos", abrir: "apuracao" },
    { id: "fechar_mes", chaves: ["fechar o mes", "fecho o mes", "fechamento do mes", "fechamento mensal", "como fecho", "passo a passo do mes", "fluxo do mes", "virar o mes"], titulo: "Como o mês é fechado",
      texto: "Ordem do mês: 1) rateio da mão de obra própria e dos centros backoffice; 2) extração da CJI3 e da ME2L e apuração dos custos de cada obra; 3) reclassificações e notas de débito; 4) virada do Gerencial (INCC, forecast, desvios, riscos e cronograma); 5) conferências (CHECK) e publicação no BI; 6) atualização do painel. Na ferramenta, o fechamento de uma obra leva cerca de 4 dias (no manual eram 15).",
      fonte: "Manuais PCP-MAN-004, 005, 006 e 008 · Felipe (4 dias, 30/11/2026)", abrir: "apuracao" },
    { id: "rateio", chaves: ["o que e rateio", "rateio mop", "rateio backoffice", "como funciona o rateio", "mop", "mao de obra propria", "rateio"], titulo: "Rateio",
      texto: "Rateio é dividir entre as obras um custo que nasceu em um centro comum. Exemplo: o salário da equipe própria (MOP = mão de obra própria) e os centros backoffice. O total é dividido pelas obras conforme a regra do mês, e o saldo do centro precisa zerar.",
      fonte: "Manual PCP-MAN-005 (rateio MOP, reclassificação e ND)", abrir: "rateio" },
    { id: "nd", chaves: ["nota de debito", "o que e nd", "nd", "notas de debito"], titulo: "Nota de débito (ND)",
      texto: "A nota de débito (ND) transfere um custo entre divisões diferentes da empresa. Quando a troca é entre obras da mesma divisão, é uma reclassificação (transação KB11N no SAP). Os pedidos são abertos por chamado no Humand.",
      fonte: "Manual PCP-MAN-005", abrir: "rateio" },
    { id: "reclass", chaves: ["reclassificacao", "reclassificar", "kb11n", "de para da controladoria"], titulo: "Reclassificação",
      texto: "Reclassificação corrige um custo lançado na obra errada, entre obras da mesma divisão. No SAP é a transação KB11N; a Controladoria usa a planilha DE-PARA. Entre divisões diferentes, usa-se a nota de débito (ND).",
      fonte: "Manual PCP-MAN-005" },
    { id: "gerencial", chaves: ["o que e o gerencial", "o que e gerencial", "arquivo gerencial", "virada do gerencial", "atualizar o gerencial", "gerencial"], titulo: "Gerencial",
      texto: "O Gerencial é a planilha mensal de cada obra: orçamento gerencial, memória de cálculo (MC), forecast, cronograma, riscos, desvios e conferências. Ele alimenta o Painel Gestão de Obras no Power BI. Todo mês o analista \"vira\" o período: INCC novo, realizado do mês e tendência.",
      fonte: "Manual PCP-MAN-006 (atualização do Gerencial) e PCP-MAN-008 (validação para o BI)", abrir: "gerencial" },
    { id: "tendencia", chaves: ["tendencia", "custo fim de obra", "dif tend", "diferenca de tendencia"], titulo: "Tendência",
      texto: "Tendência é o custo final previsto da obra no mês: acumulado já gasto + saldo que falta. A DIF. TEND. mostra quanto a tendência mudou em relação ao mês anterior. O histórico fica congelado mês a mês.",
      fonte: "Manual PCP-MAN-006 · aba MC do Gerencial", abrir: "gerencial" },
    { id: "forecast", chaves: ["forecast", "previsao mensal", "saldo a realizar"], titulo: "Forecast",
      texto: "Forecast é a distribuição, mês a mês, do saldo que ainda falta gastar na obra. Precisa fechar 100%. Ele afeta a previsão contábil e as metas da engenharia.",
      fonte: "Manuais PCP-MAN-006 e 008", abrir: "gerencial" },
    { id: "amp", chaves: ["amp", "avanco fisico", "avanco medio", "acompanhamento mensal da producao"], titulo: "AMP",
      texto: "AMP é o avanço físico da obra pesado pelo custo: quanto da obra está pronto. Cada disciplina (terraplenagem, drenagem, pavimentação…) tem um peso igual ao seu custo na viabilidade; indiretos e contingência têm peso zero. A apuração do mês vai até o dia 10 do mês seguinte.",
      fonte: "Manual de plano de ataque e kickoff · Gerencial (aba CONTROLE) · skill engenheiro-civil" },
    { id: "poc", chaves: ["poc", "percentual de obra concluida", "amp e poc", "amp x poc"], titulo: "POC",
      texto: "POC é o percentual de obra concluída pelo custo: quanto do custo final já foi gasto (incorrido ÷ tendência). Compare com a AMP: se o POC for maior, gasta-se mais rápido do que se avança (material estocado, adiantamento ou ineficiência). Diferença maior que 3 pontos pede explicação.",
      fonte: "Manual PCP-MAN-008 (validação do Gerencial para o BI) · skill engenheiro-civil" },
    { id: "spi", chaves: ["spi", "idp", "indice de desempenho de prazo"], titulo: "SPI",
      texto: "SPI = valor agregado ÷ valor planejado. Abaixo de 1, a obra produziu menos do que o planejado até agora (medido em dinheiro). Atenção: isoladamente, o SPI não diz que a entrega vai atrasar. Ele não olha o caminho crítico e tende a 1 no fim da obra.",
      fonte: "Engenharia geral (valor agregado) · skill engenheiro-civil" },
    { id: "cpi", chaves: ["cpi", "idc", "indice de desempenho de custo"], titulo: "CPI",
      texto: "CPI = valor agregado ÷ custo real. Abaixo de 1, o que foi feito custou mais do que o orçado para aquilo. Acima de 1, saiu mais barato.",
      fonte: "Engenharia geral (valor agregado) · skill engenheiro-civil" },
    { id: "valor_agregado", chaves: ["valor agregado", "evm", "earned value", "valor planejado", "custo real"], titulo: "Valor agregado",
      texto: "Valor agregado compara três números: o planejado até hoje (quanto deveria estar feito, em dinheiro), o agregado (quanto do orçamento corresponde ao que foi feito de verdade) e o custo real (quanto foi gasto). Dele saem o SPI (prazo) e o CPI (custo).",
      fonte: "Engenharia geral (valor agregado) · skill engenheiro-civil" },
    { id: "bdi", chaves: ["bdi", "beneficios e despesas indiretas"], titulo: "BDI",
      texto: "BDI (Benefícios e Despesas Indiretas) é o percentual somado ao custo direto de um serviço para cobrir administração, impostos, riscos e lucro da empresa que executa. Aparece nos orçamentos e propostas de empreiteiras.",
      fonte: "Engenharia geral (orçamento de obras) · skill engenheiro-civil" },
    { id: "incc", chaves: ["incc", "indice nacional de custo", "reajuste"], titulo: "INCC",
      texto: "O INCC é o índice da FGV que mede a inflação da construção. Ele reajusta o orçamento de viabilidade: orçamento reajustado = viabilidade × INCC acumulado até o mês. O índice usado vem do arquivo Curva das Obras.",
      fonte: "Manuais PCP-MAN-006 e 008 · Curva das Obras" },
    { id: "curva", chaves: ["curva das obras", "curva s", "portfolio"], titulo: "Curva das Obras",
      texto: "A Curva das Obras é o arquivo de portfólio do Planejamento e Controle: dados de cada obra, metas do Business Plan (BP), AMP e o INCC usado no Gerencial.",
      fonte: "Manual PCP-MAN-006 · skill engenheiro-civil (curva-das-obras)" },
    { id: "bm", chaves: ["boletim de medicao", "o que e bm", "medicao", "faturamento direto", "retencao"], titulo: "Boletim de medição (BM)",
      texto: "O boletim de medição é o documento assinado que confere o serviço executado pela empreiteira no período. O valor da requisição de serviço é o valor do BM. Faturamento direto (FD) é material comprado pela Urba e descontado das medições; retenção técnica é a parte guardada como garantia.",
      fonte: "Manual PCP-MAN-003 (requisições) · skill engenheiro-civil (boletins-medicao)", abrir: "contratos" },
    { id: "requisicao", chaves: ["requisicao", "aprovar requisicao", "me55", "me54n", "sld", "alcada", "aprovacao de pedido"], titulo: "Aprovação de requisições",
      texto: "Requisições do SAP são aprovadas na ME55 (várias de uma vez) ou ME54N (uma por uma). Pedidos e contratos específicos passam pela plataforma SLD. As alçadas vão do analista de Planejamento e Controle (N1) até o diretor de Produção (N4). Pagamento só sai com ordem de compra aprovada.",
      fonte: "Manual PCP-MAN-003 (aprovação de requisição SAP e pedidos SLD)" },
    { id: "caderno", chaves: ["caderno de metas", "performance mensal", "recursos proprios"], titulo: "Caderno de Metas",
      texto: "O Caderno de Metas apura a performance mensal das obras de recursos próprios: quantidade × custo unitário da viabilidade, comparado ao realizado. Vai para o report da Diretoria.",
      fonte: "Manual PCP-MAN-007 (apuração de performance mensal)" },
    { id: "painel_bi", chaves: ["painel gestao de obras", "urbengprd007", "atualizar o painel", "atualizacao do bi", "base do dashboard"], titulo: "Painel Gestão de Obras (Power BI)",
      texto: "O Painel Gestão de Obras (código URBENGPRD007) lê a base gerada pelos Gerenciais. Ele se atualiza automaticamente às 00:00 e às 13:00. Na Produção Conectada, a tela Atualização da Base do Dashboard gera a base oficial.",
      fonte: "Manual PCP-MAN-015 (em aprovação) · módulo Base do Dashboard", abrir: "base_dashboard" },
    { id: "pep", chaves: ["pep", "elemento pep", "projeto pep"], titulo: "PEP",
      texto: "PEP é o código do SAP que diz a que projeto (obra ou parte dela) a despesa pertence. Regra do gestor: loteamento, ASC e contrapartida contam como obra; pré-projeto ainda não tem regra.",
      fonte: "Manual PCP-MAN-005 · regra do gestor registrada pelo Felipe" },
    { id: "contrapartida", chaves: ["contrapartida"], titulo: "Contrapartida",
      texto: "Contrapartida é a obra que a prefeitura ou outro órgão exige do loteamento para compensar o impacto (ruas vizinhas, rotatórias, doações). Conta como obra no Planejamento e Controle.",
      fonte: "Manual de plano de ataque · POP de orçamentos · regra do gestor" },
    { id: "tvo", chaves: ["tvo", "termo de verificacao", "termo de vistoria"], titulo: "TVO",
      texto: "TVO é o termo de verificação (ou vistoria) de obra emitido pelo órgão público quando a infraestrutura do loteamento fica pronta. Pode ser provisório ou definitivo (TVO-D).",
      fonte: "Manuais de plano de ataque e mapa estratégico" },
    { id: "disciplinas", chaves: ["disciplinas", "tpl", "drp", "drs", "esg", "saa", "pav", "cpl", "terraplenagem", "drenagem", "pavimentacao"], titulo: "Disciplinas da obra",
      texto: "Siglas das disciplinas de um loteamento: TPL terraplenagem · DRP drenagem profunda · DRS drenagem superficial · ESG esgoto · SAA água · PAV pavimentação · CPL passeios. Também: elétrica e iluminação, sinalização e arborização.",
      fonte: "Manual de plano de ataque · Painel Gestão de Obras" },
    { id: "cronograma", chaves: ["cronograma", "linha de base", "caminho critico", "farol"], titulo: "Cronograma",
      texto: "O cronograma de cada obra fica no MS Project (perfil \"Produção Urba\" no PWA). A linha de base é a versão aprovada; o farol mostra os dias de diferença entre a data prevista e a linha de base. Caminho crítico é a sequência de tarefas sem folga: se uma atrasa, a obra atrasa.",
      fonte: "Manuais de cronograma (impressão A0 e planejamento analítico) · engenharia geral", abrir: "planejamento" },
    { id: "obra_ou_nao", chaves: ["e obra ou nao", "conta como obra", "obra ou nao obra"], titulo: "Obra ou não obra",
      texto: "Regra do gestor pelo projeto/PEP: loteamento + ASC e contrapartida = obra. Pré-projeto ainda não tem regra. Urbanização não tem categoria fixa.",
      fonte: "Regra do gestor, registrada pelo Felipe" },
    { id: "pcp_manuais", chaves: ["manuais", "manual", "procedimento", "onde estao os manuais"], titulo: "Manuais de Planejamento e Controle",
      texto: "Publicados: 001 impressão do cronograma A0 · 002 mapa estratégico · 003 aprovação de requisições · 004 apuração CJI3/ME2L · 005 rateio, reclassificação e ND · 006 atualização do Gerencial · 007 Caderno de Metas · 008 validação do Gerencial para o BI. Em aprovação: 010, 011, 013 e 015. Ficam na pasta \"Manuais de trabalho - Planejamento e Controle\\0 - Manuais 2026\".",
      fonte: "Pasta oficial dos manuais (situação de 13/11/2026)" },
    { id: "produtividade", chaves: ["produtividade", "4 dias", "quanto tempo leva", "ganho da ferramenta"], titulo: "Ganho da ferramenta",
      texto: "Na Produção Conectada, o fechamento da apuração de uma obra leva cerca de 4 dias. No processo manual eram 15 dias.",
      fonte: "Informado pelo Felipe (Business Case, 30/11/2026)" },
    { id: "sobre", chaves: ["producao conectada", "o que e a producao conectada", "o que e essa ferramenta", "urba conectada"], titulo: "Produção Conectada",
      texto: "A Produção Conectada reúne em uma única ferramenta as telas da diretoria de Produção da Urba: Planejamento e Controle, Produção, Pré-obra, Qualidade, SST, Meio Ambiente e outras. Os dados ficam na pasta da equipe no OneDrive.",
      fonte: "Documento VISÃO da Produção Conectada" },

    /* ---- R02 (09/12/2026): vindas dos registros de uso (Banco de dados\_Comum\Assistente\Revisados\2026-12) ---- */
    { id: "conta_mandatorio", chaves: ["mandatorio", "porcentagem do mandatorio", "porcentagens do mandatorio", "conta do mandatorio", "percentual do mandatorio", "como e calculado o mandatorio", "conta das porcentagens", "porcentagem do projeto", "como e calculado o projeto"], titulo: "Como é a conta do % do Mandatório",
      texto: "Na Gestão do Projeto, o % do Mandatório usa só as tarefas marcadas com M. Cada tarefa vale pelo seu status: A fazer 0%, Em andamento 50%, Em teste 75%, Em revisão final 90% e Pronto 100%. O módulo é a média das suas tarefas, a central é a média dos módulos e o número grande é a média das centrais. Por isso não é \"prontos ÷ total\": um módulo pequeno pesa o mesmo que um grande. O selo compara esse % com o tempo que já passou até o prazo do mandatório. O % do \"Projeto como um todo\" faz a mesma conta com todas as tarefas. Para ver a conta com os números de hoje, clique no cartão Mandatório.",
      fonte: "Tela Gestão do Projeto (janela \"Como esse número é calculado\") · pesos dos status em predio_backlog.json (09/12/2026)", abrir: "gestao_projeto" },
    { id: "o_que_foi_feito", chaves: ["o que foi feito", "feito hoje", "feito essa semana", "feito esta semana", "feito na semana", "o que temos pronto", "o que esta pronto", "o que ja esta pronto", "pronto no sistema", "novidades", "o que tem de novo", "o que mudou"], titulo: "O que foi feito e o que está pronto",
      texto: "Tudo o que foi construído, testado, ajustado ou publicado fica na Gestão do Projeto. Na aba Tarefas, cada módulo mostra as tarefas em aberto e o histórico do que já foi feito, com a data e a versão (R00, R01…). O filtro de status mostra só o que está Pronto ou Em teste.",
      fonte: "Tela Gestão do Projeto · regra 10 do projeto (todo trabalho é registrado lá)", abrir: "gestao_projeto" },
    // "microfone" e "falar com a assistente" já estão em assistente-conhecimento-uso.js (uso_assistente_microfone)
    { id: "voz", chaves: ["me ouvir", "consegue me ouvir", "me escuta", "me escutar", "consegue me escutar", "esta me ouvindo", "voce ouve", "falar em voz alta", "comando de voz"], titulo: "Você consegue me ouvir?",
      texto: "Eu não fico ouvindo o tempo todo. Para falar comigo, clique no botão do microfone ao lado da caixa de texto, fale e espere: o que você disse vira texto e eu respondo. Na primeira vez o navegador pede permissão para usar o microfone. Para eu responder em voz alta, ligue o botão do alto-falante. Funciona no Edge e no Chrome.",
      fonte: "Funções da própria assistente (botões de microfone e de voz)" }
  ],

  /* ---------------- SIGLAS DAS OBRAS ---------------- (nome oficial = lista única de obras, Governança) */
  obras: {
    ASF: "Alto São Fernando", BOT: "Botanique Cuiabá", BUONA: "Buona Vita", BUO: "Buona Vita", BNV: "Buona Vita",
    CNA: "Smart Urba Canaã", ELD: "Eldorado", ESM: "Esmeraldas", FIVE: "Five Funada", FLO: "Floratta",
    JDM: "Jardins da Mantiqueira", PQV: "Parque Vitória", RMM: "Reserva Monte Mor", MM: "Reserva Monte Mor",
    SDA: "Solar das Acácias", STM: "Santa Maria", SURIB: "Smart Urba Ribeirão", VISTA: "Vista da Serra",
    VOT: "Reserva Votorantim", DUN: "Smart Urba Dunlop", VAM: "Vila América", ELV: "Elvira", PROG: "Progresso",
    REG: "Regatas", ITA: "Itapeva", IRI: "Santa Iria", IRIA: "Santa Iria", JSR: "Jardim São Roque",
    RM1: "Recanto do Moinho Fase 1", RM2: "Botanique Cuiabá", AAF: "Parque Vista da Serra"
  },
  // Origem: siglas confirmadas pelo Felipe em 11 e 13/11/2026 (RM2 e AAF também). Na tela aparece só a fonte oficial:
  fonteObras: "Lista única de obras (Governança)",
  /* outros nomes da mesma obra (aparecem na resposta da sigla e também acham a obra). Nome = o mesmo de "obras". */
  obrasOutrosNomes: {
    "Botanique Cuiabá": ["Moinho 2", "Exclusive Cuiabá"],
    "Parque Vitória": ["PQ VIT", "PAQ VIT"],
    "Parque Vista da Serra": ["Água Fria"],
    "Smart Urba Dunlop": ["DUN 1", "DUN 2", "Dunlop 2"]
  },

  /* ---------------- ENSINOS: passo a passo na tela ("como faço…") ----------------
     Escritos pelo Claude a partir dos pedidos "como_fazer" gravados em Banco de dados\_Comum\Assistente\Registros
     (ver "Planejamento e Controle\Documentação\Assistente - como o Claude alimenta a base.md").
     A assistente também usa os roteiros do 🧪 das tarefas do backlog. Campos: id, titulo, como, chaves (palavras do pedido),
     caminho (tela, a partir da pasta do projeto), tela (id do destino), passos (mesmo formato do roteiro do 🧪).
     Passo que grava (salvar, gravar, apagar…) é só mostrado: o guia bloqueia o clique. */
  ensinos: [
    { id: "e_central_modulo", titulo: "Como entrar num módulo pela Central de Planejamento e Controle",
      como: "Na Central, cada cartão é um módulo. Clique em “Acessar →” no cartão do módulo que você quer.",
      chaves: ["entrar modulo", "abrir modulo", "acessar modulo", "entrar rateio", "acessar rateio", "usar central", "central planejamento"],
      caminho: "Planejamento e Controle/index.html", tela: "central_pc",
      passos: [
        { tipo: "ver", sel: ".grade-c", dica: "Estes cartões são os módulos do Planejamento e Controle." },
        { tipo: "ver", sel: "a.mod[data-uc-sub=\"rateio_backoffice\"]", alvo: "Rateio Backoffice", dica: "Para entrar no Rateio Backoffice, você clica neste cartão (“Acessar →”)." },
        { tipo: "ver", sel: ".voltar-u", alvo: "PRODUÇÃO CONECTADA", dica: "Para voltar à tela inicial, use este botão no alto." }
      ] },
    /* 10/12/2026, pedido do Felipe para mostrar a assistente numa reunião: apresentação guiada do Rateio Backoffice.
       Só navega entre as partes (Calculadora, Operação, Resultado e as abas). Os botões que gravam só são mostrados. */
    { id: "e_rateio_conhecer", titulo: "Conhecer o Rateio Backoffice, parte por parte",
      como: "Vou passar por cada parte do Rateio Backoffice e explicar o que ela faz. Você clica onde eu acender; nada é gravado.",
      chaves: ["passo a passo do rateio", "passo a passo do modulo", "passo a passo da tela", "mostre o rateio", "mostra o rateio", "mostre o modulo", "mostra o modulo",
        "mostre a tela", "mostra a tela", "conhecer o rateio", "conhecer o modulo", "apresentar o rateio", "apresenta o modulo", "tour", "guia do rateio", "rateio parte por parte",
        "o que cada coisa faz", "o que cada parte faz", "me guie", "me guia", "explicando cada parte", "rateio backoffice", "rateio"],
      caminho: "Planejamento e Controle/modulos/rateio/index.html", tela: "rateio",
      passos: [
        { tipo: "ver", sel: ".secoes", dica: "O Rateio Backoffice tem 3 partes, sempre aqui no alto: Calculadora backoffice (o cálculo do mês), Operação (a nota de débito) e Resultado (o que mudou nos centros de custo)." },
        { tipo: "ver", sel: "#btnImportar", dica: "O mês começa aqui: a extração do SAP traz quanto cada centro de custo do backoffice gastou no mês. Pode trazer várias vezes; vale a mais recente." },
        { tipo: "clique", sel: ".secoes [data-secao=\"calc\"]", alvo: "Calculadora backoffice", dica: "Clique em Calculadora backoffice: é onde o rateio do mês é calculado, no lugar da planilha Calculadora." },
        { tipo: "ver", sel: "#barraMes", dica: "Nesta faixa você troca o mês nas setas e vê se ele está em aberto ou fechado." },
        { tipo: "ver", sel: "#abas", dica: "Cada aba é uma parte do cálculo: Visão do ano, Visão do mês, Operacional, Projetos, AT, SSMA, Pontuais, Diagramas e Análise de resquícios." },
        { tipo: "clique", sel: "#abas [data-aba=\"visao\"]", alvo: "Visão do mês", dica: "Clique em Visão do mês: o resumo do mês, com o custo de cada centro e para onde ele vai." },
        { tipo: "clique", sel: "#abas [data-aba=\"operacional\"]", alvo: "Operacional", dica: "Clique em Operacional: o custo da equipe é dividido entre as obras pela quantidade de lotes de cada uma." },
        { tipo: "clique", sel: "#abas [data-aba=\"pontuais\"]", alvo: "Pontuais", dica: "Clique em Pontuais: são itens de valor fixo com destino escolhido. Nenhum pode ficar sem destino." },
        { tipo: "clique", sel: "#abas [data-aba=\"analise\"]", alvo: "Análise de resquícios", dica: "Clique em Análise de resquícios: mostra o custo que caiu nos centros depois do fechamento do mês." },
        { tipo: "clique", sel: ".secoes [data-secao=\"op\"]", alvo: "Operação", dica: "Clique em Operação: é aqui que sai a nota de débito para a controladoria, no modelo da Planilha ND." },
        { tipo: "clique", sel: "#abas [data-aba=\"nota\"]", alvo: "Nota de débito", dica: "Clique em Nota de débito: o valor de cada centro já dividido pelas obras, conferido centro a centro." },
        { tipo: "clique", sel: "#abas [data-aba=\"conferencia\"]", alvo: "Conferência no SAP", dica: "Clique em Conferência no SAP: depois que a controladoria registra a nota, compara centro a centro se o valor que entrou no SAP é o da nota." },
        { tipo: "clique", sel: ".secoes [data-secao=\"res\"]", alvo: "Resultado", dica: "Clique em Resultado: o que subiu ou desceu em cada centro de custo em relação ao mês anterior." },
        { tipo: "ver", sel: "#conteudo", dica: "Para cada centro, mostra de onde veio a diferença: salário, fornecedor com nota fiscal, rateio da corporação ou valores grandes do mês." },
        { tipo: "ver", sel: ".bt-ajuda", dica: "Ficou alguma dúvida? Este botão explica cada parte. A assistente também responde: é só perguntar, por exemplo, “o que é resquício?”." }
      ] }
  ],
  ensinarEmOutraTela: true,   // ligado na publicação (09/12/2026): as telas oficiais já têm o guia 3.5

  /* ---------------- SUGESTÕES POR TELA ---------------- */
  sugestoes: {
    inicio: ["abrir Planejamento e Controle", "abrir a apuração", "o que é a Produção Conectada?"],
    central_pc: ["abrir a apuração", "abrir rateio backoffice", "quero ver o gerencial", "como fecho o mês?"],
    apuracao: ["o que é CJI3?", "o que é ME2L?", "o que significa SDA?", "abrir o gerencial"],
    gerencial: ["o que é tendência?", "o que é forecast?", "AMP e POC", "abrir a apuração"],
    planejamento: ["o que é caminho crítico?", "o que é SPI?", "abrir o gerencial"],
    rateio: ["o que é rateio?", "o que é nota de débito?", "abrir a apuração"],
    base_dashboard: ["o que é o Painel Gestão de Obras?", "abrir o gerencial"],
    contratos: ["o que é boletim de medição?", "faturamento direto", "abrir a apuração"],
    governanca: ["o que significa STM?", "abrir a apuração"],
    gestao_projeto: ["como é a conta do mandatório?", "o que foi feito esta semana?", "abrir Planejamento e Controle", "perguntas que você não soube"],
    _padrao: ["abrir a apuração", "abrir rateio backoffice", "voltar para o início", "o que você sabe fazer?"]
  },

  /* ---------------- IA DE VERDADE (FUTURO) ----------------
     DESLIGADO. Quando houver um intermediário seguro (serviço da empresa que guarda a chave), só o ENDEREÇO dele entra aqui.
     A chave da API NUNCA entra neste arquivo nem em nenhum HTML: qualquer pessoa que abrir a página veria a chave. */
  ia: { ligada: false, endereco: "" }
};
