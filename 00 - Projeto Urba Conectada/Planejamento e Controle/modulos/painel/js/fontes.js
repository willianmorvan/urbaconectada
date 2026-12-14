/* =====================================================================
   PAINEL — OUTRAS FONTES DA BASE
   dBaseConhecimento (arquivo sincronizado do SharePoint) e as 3 abas do
   Cadastro de Obras (dValoresÁreas, dCRI, dLocalizacaoObras). Mesmas regras do Python.
   ===================================================================== */
const ARQ_CONHECIMENTO = "Base_Conhecimento_Obra.xlsx";
const TIPOS_CONHECIMENTO = { "Nome da Origem": T_TEXTO, ID: T_INTEIRO, "Data Criação": T_DATA, "Data Aprovação": T_DATA };
// mesma regra da consulta dBaseConhecimento: aba BaseConhecimento, cabeçalho promovido, Nome da Origem na frente, ID inteiro, datas
async function lerConhecimento(buffer, nomeArquivo){
  const p = await abrirPasta(buffer);
  const src = await tLerAba(p, "BaseConhecimento", true);
  if (src == null) throw new Error("o arquivo " + nomeArquivo + " não tem a aba BaseConhecimento");
  const t = tExpandir(src, nomeArquivo, src.cols);
  for (const c of t.cols) tConv(t, c, c in TIPOS_CONHECIMENTO ? TIPOS_CONHECIMENTO[c] : T_TEXTO);
  return t;
}
// procura o Base_Conhecimento_Obra.xlsx dentro de uma pasta (até 3 níveis), como o Python faz no OneDrive
async function acharConhecimento(dir, nivel = 0){
  try {
    for await (const e of dir.values()) if (e.kind === "file" && e.name === ARQ_CONHECIMENTO) return e;
    if (nivel >= 3) return null;
    for await (const e of dir.values()) if (e.kind === "directory" && !/^(\.|~|\$)/.test(e.name)) { const a = await acharConhecimento(e, nivel + 1); if (a) return a; }
  } catch (e) {}
  return null;
}

const ABAS_CADASTRO = ["dValoresÁreas", "dCRI", "dLocalizacaoObras"];
const CHAVE_CADASTRO = { "dValoresÁreas": "Obra", dCRI: "Empreendimento", dLocalizacaoObras: "Obra" };
// { aba: T } do Cadastro de Obras
async function lerCadastro(buffer){
  const p = await abrirPasta(buffer), res = {};
  for (const a of ABAS_CADASTRO) {
    const t = await tLerAba(p, a, true);
    if (t == null) throw new Error("O cadastro não tem a aba " + a);
    res[a] = t;
  }
  return res;
}
