/* =====================================================================
   PAINEL — VALORES
   Mesmas regras da versão Python (que reproduzem o Power Query):
   null; texto; número; booleano; D = data (número de série do Excel); Erro = erro do Power Query
   ===================================================================== */
class D {                       // data/hora como número de série do Excel (1 = 31/12/1899)
  constructor(n){ this.n = n; }
  valueOf(){ return this.n; }
}
class Erro {
  constructor(cod){ this.cod = cod || "#VALOR!"; }
}
const ERRO = new Erro();
const ehErro = v => v instanceof Erro;
const ehData = v => v instanceof D;
const ehNum = v => typeof v === "number" || v instanceof D;
const numDe = v => v instanceof D ? v.n : v;

/* ---------- datas: número de série <-> partes (sem fuso) ---------- */
const DIA_MS = 86400000, BASE_SERIAL = 25569;       // 25569 = 01/01/1970
const serialParaDate = x => new Date(Math.round((x - BASE_SERIAL) * DIA_MS));
function montarSerial(a, m, d, h, mi, s){
  h = +(h || 0); mi = +(mi || 0); s = +(s || 0);
  if (a < 1 || a > 9999 || m < 1 || m > 12 || d < 1 || h > 23 || mi > 59 || s > 59) return null;
  const t = Date.UTC(a, m - 1, d, h, mi, s);
  const x = new Date(t);
  if (x.getUTCFullYear() !== a || x.getUTCMonth() !== m - 1 || x.getUTCDate() !== d) return null;   // 31/02 etc.
  return t / DIA_MS + BASE_SERIAL;
}
const z2 = n => String(n).padStart(2, "0");
function fmtData(v){
  const x = numDe(v);
  if (x === Math.trunc(x)) { const d = serialParaDate(x); return z2(d.getUTCDate()) + "/" + z2(d.getUTCMonth() + 1) + "/" + String(d.getUTCFullYear()).padStart(4, "0"); }
  const d = serialParaDate(Math.round(x * 86400) / 86400);
  return z2(d.getUTCDate()) + "/" + z2(d.getUTCMonth() + 1) + "/" + String(d.getUTCFullYear()).padStart(4, "0") + " " +
    z2(d.getUTCHours()) + ":" + z2(d.getUTCMinutes()) + ":" + z2(d.getUTCSeconds());
}

/* ---------- conversões (iguais às do Python) ---------- */
const RE_NUM = /^[+-]?(\d+([.,]\d*)*|[.,]\d+)([eE][+-]?\d+)?$/;
// IsNumeric do VBA em pt-BR (ponto = milhar, vírgula = decimal): número ou null
function textoNumerico(s){
  let t = s.trim();
  if (t.startsWith("R$")) t = t.slice(2).trim();
  if (!t || !RE_NUM.test(t)) return null;
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return isNaN(n) ? null : n;
}
// "%.15g" do Python
function g15(x){
  const tira0 = s => s.indexOf(".") >= 0 ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
  let [m, e] = x.toExponential(14).split("e");
  const n = +e;
  if (n < -4 || n >= 15) return tira0(m) + "e" + (n < 0 ? "-" : "+") + String(Math.abs(n)).padStart(2, "0");
  return tira0(x.toFixed(14 - n));
}
// CStr(CDbl(x)) em pt-BR: até 15 algarismos, vírgula decimal
function numTexto(x){
  if (x === 0) return "0";
  if (x === Math.trunc(x) && Math.abs(x) < 1e15) return String(x);
  let s = g15(x);
  if (s.indexOf("e") >= 0) { const [m, e] = s.split("e"); const n = +e; s = m + "E" + (n < 0 ? "-" : "+") + String(Math.abs(n)).padStart(2, "0"); }
  return s.replace(".", ",");
}
function paraTexto(v){
  if (v == null || ehErro(v) || typeof v === "string") return v;
  if (v instanceof D) return fmtData(v);
  if (typeof v === "boolean") return v ? "true" : "false";
  return numTexto(+v);
}
function paraNumeroPQ(v){
  if (v == null || ehErro(v)) return v;
  if (typeof v === "string") {
    const s = v.trim();
    if (s === "") return null;
    const n = textoNumerico(s);
    return n == null ? ERRO : n;
  }
  if (typeof v === "boolean") return v ? 1 : 0;
  return numDe(v);
}
// round() do Python: metade vai para o par
function arredondarPar(n){
  const f = Math.floor(n), r = n - f;
  if (r > 0.5) return f + 1;
  if (r < 0.5) return f;
  return f % 2 === 0 ? f : f + 1;
}
function paraInteiro(v){
  const n = paraNumeroPQ(v);
  if (n == null || ehErro(n)) return n;
  return arredondarPar(n);
}

const MESES = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
const RE_DMY = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/;
const RE_YMD = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/;
const RE_DM = /^(\d{1,2})[\/\-.](\d{1,2})$/;
const RE_DMMMY = /^(\d{1,2})[\/\- ]([a-zç]{3,})\.?[\/\- ](\d{2,4})$/i;
const RE_MMMY = /^([a-zç]{3,})\.?[\/\- ](\d{2,4})$/i;
const RE_HORA = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;
function anoDe(a){ a = +a; if (a < 100) a += a < 50 ? 2000 : 1900; return a; }   // corte do Windows (00-49 = 2000-2049)
// IsDate + CDate do VBA em pt-BR: número de série ou null
function textoParaSerial(s){
  let m = RE_DMY.exec(s);
  if (m) return montarSerial(anoDe(m[3]), +m[2], +m[1], m[4], m[5], m[6]);
  m = RE_YMD.exec(s);
  if (m) return montarSerial(+m[1], +m[2], +m[3], m[4], m[5], m[6]);
  m = RE_DMMMY.exec(s);
  if (m && MESES[m[2].slice(0, 3).toLowerCase()]) return montarSerial(anoDe(m[3]), MESES[m[2].slice(0, 3).toLowerCase()], +m[1]);
  m = RE_MMMY.exec(s);
  if (m && MESES[m[1].slice(0, 3).toLowerCase()]) return montarSerial(anoDe(m[2]), MESES[m[1].slice(0, 3).toLowerCase()], 1);
  m = RE_DM.exec(s);
  if (m) return montarSerial(new Date().getFullYear(), +m[2], +m[1]);
  m = RE_HORA.exec(s);
  if (m) { const h = +m[1], mi = +m[2], se = +(m[3] || 0); if (h < 24 && mi < 60 && se < 60) return (h * 3600 + mi * 60 + se) / 86400; }
  return null;
}
const DIAS_SEMANA = new Set(["dom", "seg", "ter", "qua", "qui", "sex", "sáb", "sab", "domingo", "segunda", "segunda-feira",
  "terça", "terça-feira", "terca", "quarta", "quarta-feira", "quinta", "quinta-feira", "sexta", "sexta-feira", "sábado", "sabado"]);
// tira o dia da semana do MS Project ("Ter 11/07/23"); vale a data mesmo com dia errado ou "Sab"
function semDiaSemana(s){
  const p = s.indexOf(" ");
  if (p > 0 && DIAS_SEMANA.has(s.slice(0, p).replace(/\./g, "").toLowerCase())) return s.slice(p + 1).trim();
  return s;
}
function paraData(v){
  if (v == null || ehErro(v)) return v;
  if (typeof v === "string") {
    let s = v.trim();
    if (s !== "") { const n = textoNumerico(s); if (n != null) return paraData(n); }   // "4": número de data
    let x = textoParaSerial(s);
    if (x == null) { s = semDiaSemana(s); if (s === "") return null; x = textoParaSerial(s); }
    if (x == null) return ERRO;
    return new D(Math.floor(x));
  }
  if (typeof v === "boolean") return ERRO;
  let n = Math.floor(numDe(v));
  if (n < -657434 || n > 2958465) return ERRO;
  if (n >= 1 && n < 61) n -= 1;          // antes de 01/03/1900 o Excel conta um dia a mais que o Power Query
  return new D(n);
}
// str() do Python (número com ".0", True/False)
function pyStr(v){
  if (v == null) return "None";
  if (typeof v === "string") return v;
  if (typeof v === "boolean") return v ? "True" : "False";
  const x = numDe(v);
  if (Number.isInteger(x) && Math.abs(x) < 1e16) return x + ".0";
  return String(x).replace(/e\+?/, m => m === "e+" ? "e+" : "e");
}
const T_BRUTO = 0, T_DATA = 1, T_TEXTO = 2, T_NUMERO = 3, T_INTEIRO = 4;
function converter(v, tipo){
  if (tipo === T_DATA) return paraData(v);
  if (tipo === T_TEXTO) return paraTexto(v);
  if (tipo === T_NUMERO) return paraNumeroPQ(v);
  if (tipo === T_INTEIRO) return paraInteiro(v);
  return v;
}
// igualdade do Power Query (texto com texto, número com número; null só com null)
function mesmoValor(a, b){
  if (ehErro(a) || ehErro(b)) return false;
  if (a == null || b == null) return a == null && b == null;
  if (typeof a === "string" || typeof b === "string") return typeof a === "string" && typeof b === "string" && a === b;
  if (typeof a === "boolean" || typeof b === "boolean") return typeof a === "boolean" && typeof b === "boolean" && a === b;
  return numDe(a) === numDe(b);
}
