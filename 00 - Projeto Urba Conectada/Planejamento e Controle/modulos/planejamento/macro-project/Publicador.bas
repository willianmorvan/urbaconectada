Attribute VB_Name = "Publicador"
' =====================================================================
'  VISÃO DO PLANEJAMENTO - publicação automática do cronograma (v1.0)
'  Fica no ProjectGlobal (Global.MPT) de cada analista.
'  Ao salvar QUALQUER cronograma, grava um retrato em JSON na pasta
'  Banco de dados\Cronograma:  <pasta>\<Obra>\<aaaa-mm-dd>.json
'  aaaa-mm-dd = DATA DE STATUS do cronograma. Salvar de novo com a mesma
'  data de status substitui o retrato; outra data de status gera outro.
'  Não abre nenhum outro programa e não roda nada fora do Project.
'  Macros para usar pelo menu Exibir > Macros:
'    VP_ConfigurarPasta  - escolhe a pasta de publicação desta máquina
'    VP_PublicarAgora    - publica o cronograma aberto, sem salvar
'    VP_Situacao         - mostra se está ligado e para onde publica
'    VP_Ligar / VP_Desligar
' =====================================================================
Option Explicit

Private Const VERSAO As String = "1.0"
Private Const TITULO As String = "Visão do Planejamento"
Private oEventos As EventosApp
Private jaPerguntouPasta As Boolean
Private avisadosSemStatus As String
Private buf() As String
Private bufN As Long

' ---------------------------------------------------------------------
'  LIGAR / DESLIGAR
' ---------------------------------------------------------------------
' chamada pelo ThisProject do ProjectGlobal quando o Project abre
Public Sub Iniciar_Publicador()
    If oEventos Is Nothing Then
        Set oEventos = New EventosApp
        Set oEventos.App = Application
    End If
End Sub

Public Sub Auto_Open()
    Iniciar_Publicador
End Sub

Public Sub VP_Ligar()
    Iniciar_Publicador
    MsgBox "Publicação automática LIGADA." & vbCrLf & vbCrLf & _
           "Pasta: " & IIf(PastaDestino() = "", "(ainda não configurada)", PastaDestino()), vbInformation, TITULO
End Sub

Public Sub VP_Desligar()
    Set oEventos = Nothing
    MsgBox "Publicação automática DESLIGADA até fechar e abrir o Project.", vbInformation, TITULO
End Sub

Public Sub VP_Situacao()
    MsgBox "Publicação automática: " & IIf(oEventos Is Nothing, "DESLIGADA", "LIGADA") & vbCrLf & _
           "Pasta de publicação: " & IIf(PastaDestino() = "", "(não configurada)", PastaDestino()) & vbCrLf & _
           "Publica arquivos cujo nome contém: """ & FiltroNome() & """" & vbCrLf & _
           "Configuração desta máquina: " & ArquivoConfig() & vbCrLf & _
           "Versão da macro: " & VERSAO, vbInformation, TITULO
End Sub

' ---------------------------------------------------------------------
'  CONFIGURAÇÃO (um arquivo de texto por usuário, em %APPDATA%)
' ---------------------------------------------------------------------
Private Function ArquivoConfig() As String
    ArquivoConfig = Environ$("APPDATA") & "\VisaoPlanejamento\config.txt"
End Function

Private Function LerConfig(ByVal chave As String, Optional ByVal padrao As String = "") As String
    Dim f As Integer, linha As String, p As Long
    LerConfig = padrao
    On Error GoTo fim
    If Len(Dir$(ArquivoConfig())) = 0 Then Exit Function
    f = FreeFile
    Open ArquivoConfig() For Input As #f
    Do While Not EOF(f)
        Line Input #f, linha
        p = InStr(linha, "=")
        If p > 0 Then
            If UCase$(Trim$(Left$(linha, p - 1))) = UCase$(chave) Then LerConfig = Trim$(Mid$(linha, p + 1))
        End If
    Loop
    Close #f
fim:
End Function

Private Sub GravarConfig(ByVal pasta As String, ByVal filtro As String)
    Dim d As String, f As Integer
    d = Environ$("APPDATA") & "\VisaoPlanejamento"
    If Not PastaExiste(d) Then MkDir d
    f = FreeFile
    Open ArquivoConfig() For Output As #f
    Print #f, "PASTA=" & pasta
    Print #f, "FILTRO_NOME=" & filtro
    Close #f
End Sub

Private Function PastaDestino() As String
    Dim p As String
    p = LerConfig("PASTA")
    Do While Right$(p, 1) = "\"
        p = Left$(p, Len(p) - 1)
    Loop
    PastaDestino = p
End Function

' só publica arquivos com este texto no nome ("*" = todos)
Private Function FiltroNome() As String
    FiltroNome = LerConfig("FILTRO_NOME", "cronograma")
    If FiltroNome = "" Then FiltroNome = "cronograma"
End Function

Public Sub VP_ConfigurarPasta()
    Dim nova As String
    nova = InputBox("Cole o caminho da pasta Cronograma (Banco de dados da ferramenta, na pasta da equipe)." & vbCrLf & vbCrLf & _
                    "Dica: no Explorador de Arquivos, abra a pasta, clique na barra de endereço e copie (Ctrl+C)." & vbCrLf & vbCrLf & _
                    "Exemplo:" & vbCrLf & "C:\Users\seu.usuario\OneDrive - MRV\Planejamento e controle - Planejamento e Controle - Urba\00 - Projeto Urba Conectada\Banco de dados\Cronograma", _
                    TITULO & " - pasta de publicação", PastaDestino())
    nova = Trim$(Replace(nova, """", ""))
    If nova = "" Then Exit Sub
    Do While Right$(nova, 1) = "\"
        nova = Left$(nova, Len(nova) - 1)
    Loop
    If Not PastaExiste(nova) Then
        If MsgBox("A pasta não existe:" & vbCrLf & nova & vbCrLf & vbCrLf & "Criar agora?", vbYesNo + vbQuestion, TITULO) <> vbYes Then Exit Sub
        On Error GoTo naoCriou
        CriarPastas nova
        On Error GoTo 0
    End If
    GravarConfig nova, FiltroNome()
    Iniciar_Publicador
    MsgBox "Pronto. Ao salvar um cronograma, ele será publicado em:" & vbCrLf & nova, vbInformation, TITULO
    Exit Sub
naoCriou:
    MsgBox "Não consegui criar a pasta: " & Err.Description, vbExclamation, TITULO
End Sub

' ---------------------------------------------------------------------
'  PUBLICAR
' ---------------------------------------------------------------------
' chamada pelo evento de salvar (EventosApp). Nunca impede o salvamento.
Public Sub PublicarAoSalvar(ByVal pj As Project)
    Dim pasta As String
    On Error GoTo falhou
    If Not DeveriaPublicar(pj) Then Exit Sub
    pasta = PastaDestino()
    If pasta = "" Then
        If jaPerguntouPasta Then Exit Sub
        jaPerguntouPasta = True
        If MsgBox("A Visão do Planejamento ainda não sabe em que pasta publicar os cronogramas desta máquina." & vbCrLf & vbCrLf & _
                  "Configurar agora?", vbYesNo + vbQuestion, TITULO) <> vbYes Then Exit Sub
        VP_ConfigurarPasta
        pasta = PastaDestino()
        If pasta = "" Then Exit Sub
    End If
    BarraStatus Publicar(pj, pasta, True)
    Exit Sub
falhou:
    BarraStatus TITULO & ": não publicou (" & Err.Description & ")"
    RegistrarLog pasta, "", "", "ERRO: " & Err.Description
End Sub

Public Sub VP_PublicarAgora()
    Dim pasta As String
    If Application.Projects.Count = 0 Then MsgBox "Abra um cronograma primeiro.", vbExclamation, TITULO: Exit Sub
    pasta = PastaDestino()
    If pasta = "" Then VP_ConfigurarPasta: pasta = PastaDestino()
    If pasta = "" Then Exit Sub
    On Error GoTo falhou
    MsgBox Publicar(ActiveProject, pasta, False), vbInformation, TITULO
    Exit Sub
falhou:
    MsgBox "Não publicou: " & Err.Description, vbExclamation, TITULO
End Sub

Private Function DeveriaPublicar(ByVal pj As Project) As Boolean
    Dim filtro As String
    On Error GoTo nao
    If pj Is Nothing Then Exit Function
    If InStr(1, pj.Name, "global", vbTextCompare) > 0 Then Exit Function
    If pj.Tasks.Count = 0 Then Exit Function
    filtro = FiltroNome()
    If filtro <> "*" Then
        If InStr(1, pj.Name, filtro, vbTextCompare) = 0 Then Exit Function
    End If
    DeveriaPublicar = True
nao:
End Function

Private Function Publicar(ByVal pj As Project, ByVal pasta As String, ByVal aoSalvar As Boolean) As String
    Dim sd As Variant, obra As String, pastaObra As String, arq As String, t0 As Single
    t0 = Timer
    sd = pj.StatusDate
    obra = NomeObra(pj)
    If Not IsDate(sd) Then
        If aoSalvar And InStr(avisadosSemStatus, "|" & pj.Name & "|") = 0 Then
            avisadosSemStatus = avisadosSemStatus & "|" & pj.Name & "|"
            MsgBox "O cronograma foi salvo normalmente, mas NÃO foi publicado na Visão do Planejamento porque está sem DATA DE STATUS." & vbCrLf & vbCrLf & _
                   "Defina em: Projeto > Informações do Projeto > Data de status. Depois salve de novo." & vbCrLf & vbCrLf & _
                   "(Este aviso aparece uma vez por cronograma enquanto o Project estiver aberto.)", vbExclamation, TITULO
        End If
        Publicar = TITULO & ": " & obra & " sem data de status - não publicado"
        RegistrarLog pasta, obra, "", "SEM DATA DE STATUS"
        Exit Function
    End If
    pastaObra = pasta & "\" & NomeArquivo(obra)
    If Not PastaExiste(pastaObra) Then CriarPastas pastaObra
    arq = pastaObra & "\" & Format$(sd, "yyyy-mm-dd") & ".json"
    GravarTexto arq, MontarJson(pj, obra, sd)
    RegistrarLog pasta, obra, Format$(sd, "yyyy-mm-dd"), "OK (" & Format$(Timer - t0, "0.0") & " s)"
    Publicar = TITULO & ": " & obra & " publicado (data de status " & Format$(sd, "dd/mm/yyyy") & ") às " & Format$(Now, "hh:nn")
End Function

' "Cronograma de obra - Eldorado" -> "Eldorado"; "20231116 - Cronograma - Residencial Elvira" -> "Residencial Elvira"
Public Function NomeObra(ByVal pj As Project) As String
    Dim n As String, p As Long
    n = pj.Name
    If LCase$(Right$(n, 4)) = ".mpp" Then n = Left$(n, Len(n) - 4)
    p = InStr(1, n, "cronograma", vbTextCompare)
    If p > 0 Then
        n = TirarSeparadores(Mid$(n, p + Len("cronograma")))
        If LCase$(Left$(n, 7)) = "de obra" Then n = TirarSeparadores(Mid$(n, 8))
    End If
    If n = "" Then n = pj.Name
    NomeObra = n
End Function

Private Function TirarSeparadores(ByVal s As String) As String
    s = Trim$(s)
    Do While Len(s) > 0 And InStr(" -_." & ChrW(8211) & ChrW(8212), Left$(s, 1)) > 0
        s = Mid$(s, 2)
    Loop
    TirarSeparadores = Trim$(s)
End Function

Private Function NomeArquivo(ByVal s As String) As String
    Dim c As Variant
    For Each c In Array("\", "/", ":", "*", "?", """", "<", ">", "|")
        s = Replace(s, c, "_")
    Next
    s = Trim$(s)
    Do While Right$(s, 1) = "."
        s = Left$(s, Len(s) - 1)
    Loop
    If s = "" Then s = "SEM NOME"
    NomeArquivo = s
End Function

' ---------------------------------------------------------------------
'  MONTAR O JSON
' ---------------------------------------------------------------------
Private Function MontarJson(ByVal pj As Project, ByVal obra As String, ByVal sd As Variant) As String
    Dim tb As Table, tf As TableField, campos() As Long, nCampos As Long, i As Long
    Dim tk As Task, minDia As Double, primeiro As Boolean, comentario As String

    bufN = 0
    ReDim buf(1 To 4096)
    minDia = 480
    On Error Resume Next
    minDia = pj.HoursPerDay * 60
    If minDia <= 0 Then minDia = 480
    comentario = pj.ProjectSummaryTask.Notes
    If Trim$(comentario) = "" Then comentario = pj.BuiltinDocumentProperties("Comments").Value
    On Error GoTo 0

    Add "{""formato"":""visao-planejamento-1"",""versaoMacro"":" & JStr(VERSAO)
    Add ",""obra"":" & JStr(obra)
    Add ",""arquivoProject"":" & JStr(pj.Name)
    Add ",""dataStatus"":" & JData(sd)
    Add ",""publicadoEm"":" & JStr(Format$(Now, "yyyy-mm-dd") & "T" & Format$(Now, "hh:nn:ss"))
    Add ",""publicadoPor"":" & JStr(Environ$("USERNAME"))
    Add ",""nomeAnalista"":" & JStr(Application.UserName)
    Add ",""tabelaTela"":" & JStr(ValorSeguro(pj, "CurrentTable"))
    Add ",""filtroTela"":" & JStr(ValorSeguro(pj, "CurrentFilter"))
    With pj.ProjectSummaryTask
        Add ",""projeto"":{""inicio"":" & JData(.Start) & ",""termino"":" & JData(.Finish) & _
            ",""inicioLB"":" & JData(.BaselineStart) & ",""terminoLB"":" & JData(.BaselineFinish) & _
            ",""pct"":" & JNum(.PercentComplete) & ",""comentario"":" & JStr(comentario) & "}"
    End With

    ' colunas que estão na tela do analista
    Set tb = TabelaDaTela(pj)
    ReDim campos(1 To 1)
    Add ",""colunasTela"":["
    primeiro = True
    If Not tb Is Nothing Then
        If tb.TableFields.Count > 0 Then ReDim campos(1 To tb.TableFields.Count)
        For Each tf In tb.TableFields
            If UsarCampo(tf) Then
                nCampos = nCampos + 1
                campos(nCampos) = tf.Field
                Add IIf(primeiro, "", ",") & "{""titulo"":" & JStr(TituloColuna(tf)) & ",""campo"":" & JStr(NomeInterno(tf.Field)) & "}"
                primeiro = False
            End If
        Next
    End If
    Add "]"

    ' tarefas: pacote fixo + valores da tela (como aparecem no Project)
    Add ",""tarefas"":["
    primeiro = True
    For Each tk In pj.Tasks
        If Not tk Is Nothing Then
            Add IIf(primeiro, "", ",") & vbLf & "{""id"":" & tk.ID & ",""uid"":" & tk.UniqueID & _
                ",""nivel"":" & tk.OutlineLevel & ",""pai"":" & IdPai(tk) & ",""edt"":" & JStr(tk.WBS) & _
                ",""nome"":" & JStr(tk.Name) & ",""resumo"":" & JBool(tk.Summary) & ",""marco"":" & JBool(tk.Milestone) & _
                ",""critica"":" & JBool(tk.Critical) & ",""ativa"":" & JBool(Ativa(tk)) & _
                ",""inicio"":" & JData(tk.Start) & ",""termino"":" & JData(tk.Finish) & _
                ",""inicioLB"":" & JData(tk.BaselineStart) & ",""terminoLB"":" & JData(tk.BaselineFinish) & _
                ",""inicioReal"":" & JData(tk.ActualStart) & ",""terminoReal"":" & JData(tk.ActualFinish) & _
                ",""pct"":" & JNum(tk.PercentComplete) & ",""duracaoDias"":" & JNum(Minutos(tk, "Duration") / minDia) & _
                ",""folgaDias"":" & JNum(Minutos(tk, "TotalSlack") / minDia) & ",""notas"":" & JStr(tk.Notes) & ",""tela"":["
            For i = 1 To nCampos
                Add IIf(i = 1, "", ",") & JStr(CampoTexto(tk, campos(i)))
            Next
            Add "]}"
            primeiro = False
        End If
    Next
    Add "]}"
    MontarJson = Join(buf, "")
    Erase buf
End Function

' a tabela aplicada no modo de exibição; se estiver numa exibição de recursos, a "Entrada"
Private Function TabelaDaTela(ByVal pj As Project) As Table
    Dim nome As String
    On Error Resume Next
    nome = pj.CurrentTable
    Set TabelaDaTela = pj.TaskTables(nome)
    If TabelaDaTela Is Nothing Then Set TabelaDaTela = pj.TaskTables("Entrada")
    If TabelaDaTela Is Nothing Then Set TabelaDaTela = pj.TaskTables("Entry")
    If TabelaDaTela Is Nothing Then Set TabelaDaTela = pj.TaskTables(1)
End Function

Private Function UsarCampo(ByVal tf As TableField) As Boolean
    Dim n As String
    On Error GoTo nao
    If tf.Field <= 0 Then Exit Function
    n = LCase$(NomeInterno(tf.Field))
    If n = "indicators" Or n = "indicadores" Then Exit Function
    UsarCampo = True
nao:
End Function

Private Function TituloColuna(ByVal tf As TableField) As String
    Dim t As String
    On Error Resume Next
    t = tf.Title
    If t = "" Then t = CustomFieldGetName(tf.Field)
    If t = "" Then t = NomeInterno(tf.Field)
    TituloColuna = t
End Function

Private Function NomeInterno(ByVal campo As Long) As String
    On Error Resume Next
    NomeInterno = FieldConstantToFieldName(campo)
End Function

Private Function CampoTexto(ByVal tk As Task, ByVal campo As Long) As String
    On Error Resume Next
    CampoTexto = tk.GetField(campo)
End Function

Private Function IdPai(ByVal tk As Task) As Long
    On Error Resume Next
    IdPai = tk.OutlineParent.ID
End Function

Private Function Ativa(ByVal tk As Task) As Boolean
    Ativa = True
    On Error Resume Next
    Ativa = tk.Active
End Function

Private Function Minutos(ByVal tk As Task, ByVal qual As String) As Double
    On Error Resume Next
    If qual = "Duration" Then Minutos = tk.Duration Else Minutos = tk.TotalSlack
End Function

Private Function ValorSeguro(ByVal pj As Project, ByVal qual As String) As String
    On Error Resume Next
    If qual = "CurrentTable" Then ValorSeguro = pj.CurrentTable Else ValorSeguro = pj.CurrentFilter
End Function

' ---------------------------------------------------------------------
'  JSON (o arquivo sai só com caracteres ASCII: acentos viram \uXXXX)
' ---------------------------------------------------------------------
Private Sub Add(ByVal s As String)
    bufN = bufN + 1
    If bufN > UBound(buf) Then ReDim Preserve buf(1 To UBound(buf) * 2)
    buf(bufN) = s
End Sub

Private Function JStr(ByVal v As Variant) As String
    Dim s As String, i As Long, c As Long, r() As String
    If IsNull(v) Or IsEmpty(v) Then JStr = "null": Exit Function
    s = CStr(v)
    If Len(s) = 0 Then JStr = """""": Exit Function
    ReDim r(1 To Len(s))
    For i = 1 To Len(s)
        c = AscW(Mid$(s, i, 1))
        If c < 0 Then c = c + 65536
        Select Case c
            Case 34: r(i) = "\"""
            Case 92: r(i) = "\\"
            Case 10: r(i) = "\n"
            Case 13: r(i) = "\r"
            Case 9: r(i) = "\t"
            Case 32 To 126: r(i) = ChrW$(c)
            Case Else: r(i) = "\u" & Right$("000" & Hex$(c), 4)
        End Select
    Next
    JStr = """" & Join(r, "") & """"
End Function

Private Function JData(ByVal v As Variant) As String
    If IsDate(v) Then JData = """" & Format$(v, "yyyy-mm-dd") & """" Else JData = "null"
End Function

Private Function JNum(ByVal v As Variant) As String
    Dim s As String
    If Not IsNumeric(v) Then JNum = "null": Exit Function
    s = Trim$(Str$(Round(CDbl(v), 2)))     ' Str$ usa ponto decimal, mas escreve ".5" no lugar de "0.5"
    If Left$(s, 1) = "." Then s = "0" & s
    If Left$(s, 2) = "-." Then s = "-0" & Mid$(s, 2)
    JNum = s
End Function

Private Function JBool(ByVal v As Variant) As String
    JBool = IIf(CBool(v), "true", "false")
End Function

' ---------------------------------------------------------------------
'  ARQUIVOS
' ---------------------------------------------------------------------
' grava num .tmp e troca o nome no fim: a página nunca lê um arquivo pela metade
Private Sub GravarTexto(ByVal arq As String, ByVal s As String)
    Dim tmp As String, f As Integer
    tmp = arq & ".tmp"
    f = FreeFile
    Open tmp For Output As #f
    Print #f, s;
    Close #f
    If Len(Dir$(arq)) > 0 Then Kill arq
    Name tmp As arq
End Sub

Private Sub RegistrarLog(ByVal pasta As String, ByVal obra As String, ByVal dataStatus As String, ByVal resultado As String)
    Dim f As Integer
    On Error Resume Next
    If pasta = "" Then Exit Sub
    f = FreeFile
    Open pasta & "\_log_publicacao.txt" For Append As #f
    Print #f, Format$(Now, "yyyy-mm-dd hh:nn:ss") & vbTab & Environ$("USERNAME") & vbTab & obra & vbTab & dataStatus & vbTab & resultado
    Close #f
End Sub

Private Function PastaExiste(ByVal p As String) As Boolean
    On Error Resume Next
    PastaExiste = (GetAttr(p) And vbDirectory) = vbDirectory
End Function

Private Sub CriarPastas(ByVal p As String)
    Dim partes() As String, i As Long, atual As String, inicio As Long
    partes = Split(p, "\")
    If Left$(p, 2) = "\\" Then
        atual = "\\" & partes(2) & "\" & partes(3)
        inicio = 4
    Else
        atual = partes(0)
        inicio = 1
    End If
    For i = inicio To UBound(partes)
        If partes(i) <> "" Then
            atual = atual & "\" & partes(i)
            If Not PastaExiste(atual) Then MkDir atual
        End If
    Next
End Sub

Private Sub BarraStatus(ByVal s As String)
    On Error Resume Next
    Application.StatusBar = s
End Sub
