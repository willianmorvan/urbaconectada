VERSION 1.0 CLASS
BEGIN
  MultiUse = -1  'True
END
Attribute VB_Name = "EventosApp"
Attribute VB_GlobalNameSpace = False
Attribute VB_Creatable = False
Attribute VB_PredeclaredId = False
Attribute VB_Exposed = False
' =====================================================================
'  VISÃO DO PLANEJAMENTO - escuta o "Salvar" de QUALQUER cronograma
'  aberto no Project e chama o Publicador. Nunca cancela o salvamento.
' =====================================================================
Option Explicit

Public WithEvents App As MSProject.Application

Private Sub App_ProjectBeforeSave(ByVal pj As MSProject.Project, ByVal SaveAsUi As Boolean, Cancel As Boolean)
    On Error Resume Next
    PublicarAoSalvar pj
End Sub
