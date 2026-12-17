// FizikaLab — računska logika: parser formula, propagacija greške (metod maksimalne greške),
// majoriranje, grafik (razmera, prava kroz A i B, nagib), konačan rezultat i postupak računa.

// ---------- Tipovi ----------
export type Cell = { v: number | null; e: number | null; bad?: string }
export type Constant = { sym: string; val: number; err: number; unit: string }
export type Column = { sym: string; unit: string; type: "input" | "calc"; err?: number; formula?: string; label?: string }
export type Row = { inc: boolean; v: Record<string, Cell> }
export type Point2 = { x: number; y: number }
export type ResultMode = "mean" | "slope" | "rows"
export type MeanMethod = "max" | "maxdev" | "meanerr"
export type PdfParts = { header: boolean; task: boolean; table: boolean; calc: boolean; graph: boolean; result: boolean; conclusion: boolean }
export type Exercise = {
  id: string; title: string; student: string; studentCyr: string; group: string; date: string; updated: number
  task: string; equipment: string; theory: string; conclusion: string; angleUnit: "deg" | "rad"
  constants: Constant[]; columns: Column[]; rows: Row[]
  errDisplay: "together" | "separate"; twoDigits: boolean
  result: { mode: ResultMode; col: string; meanMethod: MeanMethod; slopeSym: string; slopeUnit: string; slopeFormula: string; known: string }
  graph: { x: string; y: string; fromZero: boolean; manual: boolean; A: Point2 | null; B: Point2 | null }
  pdf: PdfParts
}
export type Profile = { name: string; group: string }
export type Store = { exercises: Exercise[]; profile: Profile }

// ---------- Pomoćne ----------
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻", ".": "·" }
export const SUB: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" }
export const sup = (n: number | string) => String(n).split("").map((c) => SUP[c] ?? c).join("")
export const subRow = (i: number) => String(i + 1).split("").map((c) => SUB[c]).join("")
/** Lokalni današnji datum (ne UTC). */
export function todayISO() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` }
export function fmtDate(iso: string) { if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || ""; const [y, m, d] = iso.split("-"); return `${d}.${m}.${y}.` }
export function fmtStamp(ms: number) { const d = new Date(ms); return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${d.getFullYear()}.` }

export const GREEK: Record<string, string> = { alpha: "α", beta: "β", gamma: "γ", delta: "δ", Delta: "Δ", epsilon: "ε", zeta: "ζ", eta: "η", theta: "θ", kappa: "κ", lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ", chi: "χ", psi: "ψ", omega: "ω", Omega: "Ω", Phi: "Φ" }
export function prettySym(s: string) {
  if (!s) return ""
  const [first, ...rest] = s.split("_")
  const base = GREEK[first] ?? first
  const sub = rest.join("")
  return base + (sub ? sub.split("").map((c) => SUB[c] ?? c).join("") : "")
}

/** Latinica → ćirilica (srpski, sa digrafima); rimski brojevi (III-2) ostaju. */
export function lat2cyr(input: string): string {
  const di: Record<string, string> = { Lj: "Љ", LJ: "Љ", lj: "љ", Nj: "Њ", NJ: "Њ", nj: "њ", Dž: "Џ", DŽ: "Џ", dž: "џ" }
  const m: Record<string, string> = { A: "А", B: "Б", V: "В", G: "Г", D: "Д", Đ: "Ђ", E: "Е", Ž: "Ж", Z: "З", I: "И", J: "Ј", K: "К", L: "Л", M: "М", N: "Н", O: "О", P: "П", R: "Р", S: "С", T: "Т", Ć: "Ћ", U: "У", F: "Ф", H: "Х", C: "Ц", Č: "Ч", Š: "Ш",
    a: "а", b: "б", v: "в", g: "г", d: "д", đ: "ђ", e: "е", ž: "ж", z: "з", i: "и", j: "ј", k: "к", l: "л", m: "м", n: "н", o: "о", p: "п", r: "р", s: "с", t: "т", ć: "ћ", u: "у", f: "ф", h: "х", c: "ц", č: "ч", š: "ш" }
  const part = (s: string) => { let out = ""; for (let i = 0; i < s.length; i++) { const two = s.substr(i, 2); if (di[two]) { out += di[two]; i++; continue } out += m[s[i]] ?? s[i] } return out }
  return String(input ?? "").split(/(\b[IVXLCDM]{2,}\b(?:-\d+)?)/).map((p, k) => (k % 2 ? p : part(p))).join("")
}

// ---------- Brojevi ----------
export function parseNum(str: unknown): number | null {
  if (str == null) return null
  let s = String(str).trim().replace(/\s+/g, "").replace(/−/g, "-").replace(",", ".")
  s = s.replace(/[·x×]10\^?([-+]?\d+)/, "e$1")
  if (s === "") return null
  if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s)) return NaN
  return parseFloat(s)
}
/** "59 ± 1", "59+-1", "59 +/- 1", "59,5 ± 0,5", "59" */
export function parsePM(str: string): Cell {
  const s = String(str ?? "").trim()
  if (!s) return { v: null, e: null }
  const parts = s.split(/±|\+\/-|\+-/)
  const v = parseNum(parts[0])
  const e = parts.length > 1 ? parseNum(parts[1]) : null
  if (Number.isNaN(v) || Number.isNaN(e) || parts.length > 2 || v === null) return { v: null, e: null, bad: s }
  return { v, e: e === null ? null : Math.abs(e) }
}
export function fmtNum(v: number | null | undefined, dec: number) {
  if (v == null || !isFinite(v)) return "—"
  dec = Math.max(0, Math.min(12, dec))
  let s = (Math.abs(v) < 1e-14 ? 0 : v).toFixed(dec)
  if (/^-0(\.0+)?$/.test(s)) s = s.slice(1)
  return s.replace("-", "−").replace(".", ",")
}
export function fmtRaw(v: number | null | undefined) {
  if (v == null || !isFinite(v)) return ""
  const s = String(+v.toPrecision(12))
  if (/e/.test(s)) { const [mm, e] = s.split("e"); return mm.replace(".", ",") + "·10" + sup(parseInt(e)) }
  return s.replace(".", ",")
}
export function fmtSig(v: number | null | undefined, sig = 4) {
  if (v == null || !isFinite(v)) return "—"
  if (v === 0) return "0"
  const ex = Math.floor(Math.log10(Math.abs(v)))
  if (ex < -3 || ex >= 6) return fmtNum(v / Math.pow(10, ex), sig - 1).replace(/,?0+$/, "") + "·10" + sup(ex)
  let s = fmtNum(v, Math.max(0, sig - 1 - ex))
  if (s.includes(",")) s = s.replace(/0+$/, "").replace(/,$/, "")
  return s
}
function decimalsOf(v: number) { if (!isFinite(v)) return 0; const s = String(+v.toPrecision(12)); if (/e-/.test(s)) return 13; const i = s.indexOf("."); return i < 0 ? 0 : s.length - i - 1 }
/** Vrednost ± greška sa istim brojem decimala (0,0100 ± 0,0001). */
export function fmtPair(v: number | null, e: number | null | undefined) {
  if (v == null) return ""
  if (!(e && e > 0)) return fmtRaw(v)
  const d = Math.max(decimalsOf(v), decimalsOf(e))
  if (d > 8 || Math.abs(v) >= 1e6) return fmtRaw(v) + " ± " + fmtRaw(e)
  return fmtNum(v, d).replace("−", "-") + " ± " + fmtNum(e, d)
}
export type Rounded = { ok: boolean; v: number; e: number; txtV: string; txtE: string; n: number; dec: number; text: string }
/** Majoriranje: greška se zaokružuje NAVIŠE na 1 značajnu cifru (2 ako počinje sa 1), vrednost na isto mesto. */
export function roundPM(v: number | null | undefined, e: number | null | undefined, twoDigits = true): Rounded {
  if (v == null || !isFinite(v)) return { ok: false, v: NaN, e: NaN, txtV: "—", txtE: "—", n: 0, dec: 0, text: "—" }
  if (!(e && e > 0) || !isFinite(e)) { const t = fmtSig(v, 4); return { ok: true, v, e: 0, text: t, txtV: t, txtE: "0", n: 0, dec: 0 } }
  const big = Math.max(Math.abs(v), e)
  let n = 0
  if (big >= 1e5 || Math.floor(Math.log10(e)) <= -5) n = Math.floor(Math.log10(big))
  const sc = Math.pow(10, n), vs = v / sc, es = e / sc
  const ex = Math.floor(Math.log10(es))
  const digits = twoDigits && es / Math.pow(10, ex) < 2 ? 2 : 1
  const q = ex - digits + 1, p = Math.pow(10, q)
  const eR = Math.ceil(es / p - 1e-7) * p
  const vR = Math.round(vs / p) * p
  const dec = Math.max(0, -q)
  const txtV = fmtNum(vR, dec), txtE = fmtNum(eR, dec)
  return { ok: true, v: vR * sc, e: eR * sc, txtV, txtE, n, dec, text: n ? `(${txtV} ± ${txtE})·10${sup(n)}` : `${txtV} ± ${txtE}` }
}
export const pmText = (r: Rounded) => (r.e > 0 && !r.n ? `(${r.text})` : r.text)
export function fmtPct(r: number) { if (!isFinite(r)) return "—"; const p = r * 100; return fmtNum(p, p < 10 ? 1 : 0) + "%" }
export type Rating = { cls: string; label: string; short: string; tone: "" | "ok" | "warn" | "err" }
export function rating(rel: number | null | undefined): Rating {
  if (rel == null || !isFinite(rel)) return { cls: "muted", label: "Nema rezultata", short: "—", tone: "" }
  if (rel <= 0.05) return { cls: "c-success", label: "Precizno", short: "Precizno", tone: "ok" }
  if (rel <= 0.1) return { cls: "c-warning", label: "Prihvatljivo", short: "Prihvatljivo", tone: "warn" }
  return { cls: "c-error", label: "Neprecizno — ponoviti", short: "Ponoviti", tone: "err" }
}

// ---------- Parser formula ----------
export type Ast = { t: "num"; v: number } | { t: "var"; n: string } | { t: "neg"; a: Ast } | { t: "fn"; n: string; a: Ast } | { t: "bin"; op: string; a: Ast; b: Ast }
export const FNS = ["sin", "cos", "tan", "tg", "ctg", "asin", "acos", "atan", "arcsin", "arccos", "arctg", "sqrt", "ln", "log", "exp", "abs"]
type Tok = { k: string; v?: string | number }
function tokenize(src: string): Tok[] {
  const t: Tok[] = []
  const s = src.replace(/·|×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/√/g, "sqrt").replace(/²/g, "^2").replace(/³/g, "^3")
  let i = 0
  while (i < s.length) {
    const c = s[i]
    if (/\s/.test(c)) { i++; continue }
    const num = /^(\d+[.,]?\d*|[.,]\d+)(e[-+]?\d+)?/i.exec(s.slice(i))
    if (num) { t.push({ k: "n", v: parseFloat(num[0].replace(",", ".")) }); i += num[0].length; continue }
    const id = /^[A-Za-z_\u0370-\u03FF][A-Za-z0-9_\u0370-\u03FF]*/.exec(s.slice(i))
    if (id) { t.push({ k: "id", v: id[0] }); i += id[0].length; continue }
    if ("+-*/^()".includes(c)) { t.push({ k: c }); i++; continue }
    throw new Error(`Nepoznat znak „${c}“`)
  }
  return t
}
export function parseFormula(src: string): Ast {
  const toks = tokenize(src)
  let p = 0
  const peek = () => toks[p], next = () => toks[p++]
  const expect = (k: string) => { if (!toks[p] || toks[p].k !== k) throw new Error(k === ")" ? "Nedostaje „)“" : `Očekivano „${k}“`); p++ }
  const expr = (): Ast => { let a = term(); while (peek() && (peek().k === "+" || peek().k === "-")) { const op = next().k; a = { t: "bin", op, a, b: term() } } return a }
  const term = (): Ast => { let a = unary(); while (peek() && (peek().k === "*" || peek().k === "/")) { const op = next().k; a = { t: "bin", op, a, b: unary() } } return a }
  const unary = (): Ast => { if (peek() && peek().k === "-") { next(); return { t: "neg", a: unary() } } if (peek() && peek().k === "+") { next(); return unary() } return power() }
  const power = (): Ast => { const a = atom(); if (peek() && peek().k === "^") { next(); return { t: "bin", op: "^", a, b: unary() } } return a }
  const atom = (): Ast => {
    const tk = next()
    if (!tk) throw new Error("Formula je nepotpuna")
    if (tk.k === "n") return { t: "num", v: tk.v as number }
    if (tk.k === "id") {
      let name = tk.v as string
      if (FNS.includes(name) && peek() && peek().k === "(") { next(); const a = expr(); expect(")"); return { t: "fn", n: name, a } }
      if (name === "π") name = "pi"
      for (const [k, v] of Object.entries(GREEK)) if (v === name) name = k
      return { t: "var", n: name }
    }
    if (tk.k === "(") { const a = expr(); expect(")"); return a }
    throw new Error(`Neočekivano „${tk.k}“`)
  }
  if (!toks.length) throw new Error("Formula je prazna")
  const ast = expr()
  if (p < toks.length) throw new Error(`Višak u formuli kod „${toks[p].v ?? toks[p].k}“`)
  return ast
}
const astCache = new Map<string, { ast?: Ast; err?: string }>()
export function getAst(f: string) {
  if (!astCache.has(f)) { try { astCache.set(f, { ast: parseFormula(f) }) } catch (e) { astCache.set(f, { err: (e as Error).message }) } }
  return astCache.get(f)!
}
export function varsOf(ast: Ast, set = new Set<string>()): Set<string> {
  if (ast.t === "var" && ast.n !== "pi") set.add(ast.n)
  if ("a" in ast) varsOf(ast.a, set)
  if (ast.t === "bin") varsOf(ast.b, set)
  return set
}
export class MathErr extends Error {}
export function evalAst(ast: Ast, env: Record<string, number>, deg: boolean): number {
  const k = deg ? Math.PI / 180 : 1
  const ev = (n: Ast): number => {
    switch (n.t) {
      case "num": return n.v
      case "var": if (n.n === "pi") return Math.PI; if (!(n.n in env)) throw new MathErr(`Nepoznat simbol „${n.n}“`); return env[n.n]
      case "neg": return -ev(n.a)
      case "bin": {
        const a = ev(n.a), b = ev(n.b)
        if (n.op === "+") return a + b
        if (n.op === "-") return a - b
        if (n.op === "*") return a * b
        if (n.op === "/") { if (b === 0) throw new MathErr("Deljenje nulom"); return a / b }
        const r = Math.pow(a, b); if (!isFinite(r)) throw new MathErr("Van domena (stepen)"); return r
      }
      case "fn": {
        const a = ev(n.a)
        const dom = (c: boolean) => { if (!c) throw new MathErr(`Van domena funkcije ${n.n}`) }
        switch (n.n) {
          case "sin": return Math.sin(a * k)
          case "cos": return Math.cos(a * k)
          case "tan": case "tg": return Math.tan(a * k)
          case "ctg": { const t = Math.tan(a * k); if (t === 0) throw new MathErr("Deljenje nulom"); return 1 / t }
          case "asin": case "arcsin": dom(Math.abs(a) <= 1); return Math.asin(a) / k
          case "acos": case "arccos": dom(Math.abs(a) <= 1); return Math.acos(a) / k
          case "atan": case "arctg": return Math.atan(a) / k
          case "sqrt": dom(a >= 0); return Math.sqrt(a)
          case "ln": dom(a > 0); return Math.log(a)
          case "log": dom(a > 0); return Math.log10(a)
          case "exp": return Math.exp(a)
          case "abs": return Math.abs(a)
        }
      }
    }
    throw new MathErr("Neispravna formula")
  }
  return ev(ast)
}
/** Monom koef·Πxᵢ^pᵢ — za prikaz relativne greške (Δf/f = Σ|pᵢ|·Δxᵢ/xᵢ). */
export function monomial(ast: Ast): { c: number; p: Record<string, number> } | null {
  switch (ast.t) {
    case "num": return { c: ast.v, p: {} }
    case "var": return ast.n === "pi" ? { c: Math.PI, p: {} } : { c: 1, p: { [ast.n]: 1 } }
    case "neg": { const m = monomial(ast.a); return m && { c: -m.c, p: m.p } }
    case "fn": {
      if (ast.n !== "sqrt") return null
      const m = monomial(ast.a); if (!m) return null
      const p: Record<string, number> = {}; for (const k in m.p) p[k] = m.p[k] / 2
      return { c: Math.sqrt(Math.abs(m.c)), p }
    }
    case "bin": {
      if (ast.op === "^") {
        const ex = ast.b.t === "num" ? ast.b.v : ast.b.t === "neg" && ast.b.a.t === "num" ? -ast.b.a.v : null
        if (ex == null) return null
        const m = monomial(ast.a); if (!m) return null
        const p: Record<string, number> = {}; for (const k in m.p) p[k] = m.p[k] * ex
        return { c: Math.pow(m.c, ex), p }
      }
      if (ast.op === "*" || ast.op === "/") {
        const a = monomial(ast.a), b = monomial(ast.b); if (!a || !b) return null
        const s = ast.op === "*" ? 1 : -1, p = { ...a.p }
        for (const k in b.p) p[k] = (p[k] || 0) + s * b.p[k]
        return { c: ast.op === "*" ? a.c * b.c : a.c / b.c, p }
      }
      return null
    }
  }
}
const PREC: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2, "^": 3 }
/** Lep prikaz formule; sa `subst` umesto simbola ispisuje uvrštene brojeve. */
export function prettyAst(ast: Ast, labels: Record<string, string> = {}, subst: Record<string, string> | null = null): string {
  const name = (n: string) => (n === "pi" ? "π" : labels[n] ?? prettySym(n))
  const pr = (n: Ast, parent = 0, strict = false): string => {
    let s = "", my = 9
    switch (n.t) {
      case "num": s = fmtSig(n.v, 6); my = n.v < 0 ? 0 : 9; break
      case "var": { const sb = !!subst && n.n !== "pi" && n.n in subst; s = sb ? subst![n.n] : name(n.n); my = sb && (s.startsWith("−") || s.includes("·10")) ? 2.5 : 9; break }
      case "neg": s = "−" + pr(n.a, 2.6); my = 2.6; break
      case "fn": { const fn = ({ tg: "tan", arctg: "atan", arcsin: "asin", arccos: "acos" } as Record<string, string>)[n.n] ?? n.n; s = fn === "sqrt" ? `√(${pr(n.a)})` : fn === "abs" ? `|${pr(n.a)}|` : `${fn}(${pr(n.a)})`; my = 9; break }
      case "bin": {
        my = PREC[n.op]
        if (n.op === "^") { const base = pr(n.a, 3.5); s = n.b.t === "num" && Number.isInteger(n.b.v) && n.b.v >= 0 && n.b.v < 10 ? base + sup(n.b.v) : base + "^(" + pr(n.b) + ")"; my = 3.5; break }
        const op = ({ "+": " + ", "-": " − ", "*": " · ", "/": " / " } as Record<string, string>)[n.op]
        s = pr(n.a, my) + op + pr(n.b, my, n.op === "-" || n.op === "/")
      }
    }
    return my < parent || (strict && my === parent) ? `(${s})` : s
  }
  return pr(ast)
}

// ---------- Model ----------
export const DEFAULT_PDF: PdfParts = { header: true, task: true, table: true, calc: true, graph: true, result: true, conclusion: true }
export function colLabel(c?: Column) { return c ? c.label || prettySym(c.sym) : "?" }
export function labelMap(ex: Exercise) { const m: Record<string, string> = {}; for (const c of ex.columns) m[c.sym] = colLabel(c); for (const k of ex.constants) m[k.sym] = prettySym(k.sym); return m }
export function unitOf(ex: Exercise, sym: string) { const c = ex.columns.find((c) => c.sym === sym); if (c) return c.unit; const k = ex.constants.find((k) => k.sym === sym); return k ? k.unit : "" }
export const cyrName = (ex: Exercise) => ex.studentCyr || lat2cyr(ex.student || "")
export const validSym = (s: string) => /^[A-Za-z\u0370-\u03FF][A-Za-z0-9_\u0370-\u03FF]*$/.test(s) && !FNS.includes(s) && s !== "pi" && s !== "e"

export function blankExercise(profile: Partial<Profile> = {}): Exercise {
  return {
    id: uid(), title: "Nova vežba", student: profile.name || "", studentCyr: "", group: profile.group || "", date: todayISO(), updated: Date.now(),
    task: "", equipment: "", theory: "", conclusion: "", angleUnit: "deg", constants: [],
    columns: [{ sym: "x", unit: "", type: "input", err: 0 }, { sym: "y", unit: "", type: "input", err: 0 }],
    rows: [{ inc: true, v: {} }, { inc: true, v: {} }, { inc: true, v: {} }],
    errDisplay: "together", twoDigits: true,
    result: { mode: "mean", col: "y", meanMethod: "max", slopeSym: "k", slopeUnit: "", slopeFormula: "k", known: "" },
    graph: { x: "x", y: "y", fromZero: true, manual: false, A: null, B: null },
    pdf: { ...DEFAULT_PDF },
  }
}
function rowsFrom(cols: string[], data: number[][], off: number[] = []): Row[] {
  return data.map((r, i) => ({ inc: !off.includes(i), v: Object.fromEntries(cols.map((c, j) => [c, { v: r[j], e: null }])) }))
}
export type Example = { key: string; area: string; make: (p: Partial<Profile>) => Exercise }
export const EXAMPLES: Example[] = [
  { key: "resetka", area: "Optika", make: (p) => ({
    ...blankExercise(p), title: "Vežba 2: Difrakciona rešetka (Natrijum)", angleUnit: "rad",
    task: "Odrediti talasnu dužinu monohromatske svetlosti natrijumove lampe pomoću optičke difrakcione rešetke.",
    equipment: "Natrijumova lampa, optička klupa, difrakciona rešetka (N = 100 mm⁻¹), zaklon sa milimetarskom skalom, metarska traka.",
    theory: "Uslov za maksimum n-tog reda je d·sin θ = n·λ. Za male uglove važi sin θ ≈ tg θ = z/L, pa je λ = d·z / (n·L), gde je z rastojanje maksimuma od centralnog, a L rastojanje rešetke od zaklona.",
    constants: [{ sym: "d", val: 0.01, err: 0.0001, unit: "mm" }],
    columns: [
      { sym: "n", unit: "", type: "input", err: 0 },
      { sym: "z", unit: "mm", type: "input", err: 1 },
      { sym: "L", unit: "mm", type: "input", err: 2 },
      { sym: "lambda", unit: "nm", type: "calc", formula: "d*z/(n*L)*1e6" },
    ],
    rows: rowsFrom(["n", "z", "L"], [[1, 59, 1000], [2, 118, 1000], [3, 176, 1000], [4, 251, 1000], [5, 294, 1000]], [3]),
    result: { mode: "mean", col: "lambda", meanMethod: "max", slopeSym: "k", slopeUnit: "mm", slopeFormula: "k", known: "589,3" },
    graph: { x: "n", y: "z", fromZero: true, manual: false, A: null, B: null },
  }) },
  { key: "torziono", area: "Mehanika", make: (p) => ({
    ...blankExercise(p), title: "Vežba 3: Torziono klatno", angleUnit: "rad",
    task: "Odrediti torzionu konstantu žice D merenjem perioda torzionog klatna za različita rastojanja tegova od ose.",
    equipment: "Torziono klatno sa dva tega mase m, štoperica, lenjir.",
    theory: "Period klatna je T = 2π·√(I/D), gde je I = I₀ + 2m·r². Odatle je T² = 4π²I₀/D + (8π²m/D)·r², pa se iz nagiba k grafika T²(r²) dobija D = 8π²m / k. Vreme t meri se za 10 oscilacija.",
    constants: [{ sym: "m", val: 0.05, err: 0.0005, unit: "kg" }],
    columns: [
      { sym: "r", unit: "m", type: "input", err: 0.001 },
      { sym: "t", unit: "s", type: "input", err: 0.2, label: "t₁₀" },
      { sym: "T", unit: "s", type: "calc", formula: "t/10" },
      { sym: "r2", unit: "m²", type: "calc", formula: "r^2", label: "r²" },
      { sym: "T2", unit: "s²", type: "calc", formula: "T^2", label: "T²" },
    ],
    rows: rowsFrom(["r", "t"], [[0.05, 21.0], [0.08, 28.9], [0.11, 37.2], [0.14, 46.3], [0.17, 55.1], [0.2, 64.5]]),
    result: { mode: "slope", col: "T2", meanMethod: "max", slopeSym: "D", slopeUnit: "N·m/rad", slopeFormula: "8*pi^2*m/k", known: "" },
    graph: { x: "r2", y: "T2", fromZero: true, manual: false, A: null, B: null },
  }) },
  { key: "prelamanje", area: "Optika", make: (p) => ({
    ...blankExercise(p), title: "Vežba 4: Indeks prelamanja stakla", angleUnit: "deg",
    task: "Odrediti indeks prelamanja stakla merenjem upadnog i prelomnog ugla svetlosnog zraka na planparalelnoj ploči.",
    equipment: "Planparalelna staklena ploča, svetlosni izvor sa prorezom, kružni uglomer.",
    theory: "Prema Snelijusovom zakonu, n = sin α / sin β, gde je α upadni, a β prelomni ugao. Iz grafika sin α u zavisnosti od sin β, nagib prave je indeks prelamanja n.",
    columns: [
      { sym: "alpha", unit: "°", type: "input", err: 0.5 },
      { sym: "beta", unit: "°", type: "input", err: 0.5 },
      { sym: "n", unit: "", type: "calc", formula: "sin(alpha)/sin(beta)" },
      { sym: "sb", unit: "", type: "calc", formula: "sin(beta)", label: "sin β" },
      { sym: "sa", unit: "", type: "calc", formula: "sin(alpha)", label: "sin α" },
    ],
    rows: rowsFrom(["alpha", "beta"], [[20, 13.0], [30, 19.5], [40, 25.5], [50, 30.5], [60, 35.5]]),
    result: { mode: "mean", col: "n", meanMethod: "max", slopeSym: "n", slopeUnit: "", slopeFormula: "k", known: "1,50" },
    graph: { x: "sb", y: "sa", fromZero: true, manual: false, A: null, B: null },
  }) },
]

/** Dopunjuje stare/nepotpune vežbe; prevodi i format ranije React verzije (kind/error/values). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function migrate(raw: any): Exercise {
  const base = blankExercise()
  const ex = { ...base, ...raw }
  if (Array.isArray(raw.columns) && raw.columns.some((c: { kind?: string }) => c.kind)) {
    ex.columns = raw.columns.map((c: { sym: string; label?: string; unit?: string; kind: string; error?: number; formula?: string }) => ({ sym: c.sym, unit: c.unit || "", type: c.kind === "calc" ? "calc" : "input", err: c.error || 0, formula: c.formula, label: c.label && c.label !== c.sym ? c.label : undefined }))
    ex.rows = (raw.rows || []).map((r: { include?: boolean; values?: Record<string, string> }) => ({ inc: r.include !== false, v: Object.fromEntries(Object.entries(r.values || {}).map(([k, s]) => [k, parsePM(s)])) }))
    ex.angleUnit = raw.angle === "rad" ? "rad" : "deg"
    ex.graph = { ...base.graph, x: raw.x || "x", y: raw.y || "y" }
    ex.result = { ...base.result, col: raw.resultColumn || "", known: raw.known || "" }
    ex.studentCyr = ""
  }
  ex.pdf = { ...DEFAULT_PDF, ...(raw.pdf || {}) }
  ex.result = { ...base.result, ...(ex.result || {}) }
  ex.graph = { ...base.graph, ...(ex.graph || {}) }
  ex.constants = ex.constants || []
  ex.rows = (ex.rows || []).map((r: Row) => ({ inc: r.inc !== false, v: r.v || {} }))
  if (!ex.id) ex.id = uid()
  if (!ex.updated) ex.updated = Date.now()
  return ex as Exercise
}

// ---------- Računanje ----------
export type CCell = { v?: number; e?: number; err?: string; empty?: boolean; parts?: Part[]; vals?: Record<string, number>; errs?: Record<string, number> }
export type Part = { v: string; d: number; dx: number; term: number }
export type CRow = { inc: boolean; cells: Record<string, CCell> }
export type GraphData = {
  pts: { i: number; x: number; y: number; ex: number; ey: number; out?: boolean }[]; ok: boolean; why?: string
  fit?: { k: number; b: number }
  screen?: { X: Scale; Y: Scale }; paper?: { X: Scale; Y: Scale }
  A?: Point2; B?: Point2; manual?: boolean; k?: number; b?: number; dk?: number; db?: number; dX?: number; dY?: number; rk?: { rx: number; ry: number }
}
export type Scale = { start: number; unit: number; cm: number }
export type Result = {
  mode: ResultMode; empty?: string; sym?: string; label?: string; unit?: string; v?: number; e?: number
  parts?: Part[]; ast?: Ast; vals?: Record<string, number>; errs?: Record<string, number>
  items?: { i: number; v: number; e: number; r: Rounded }[]; mean?: number; maxdev?: number; meanerr?: number; n?: number
  r?: Rounded; rel: number; known?: { v: number; dev: number; agree: boolean; k: number }
}
export type Computed = { rows: CRow[]; colErr: Record<string, string>; cv: Record<string, number>; ce: Record<string, number>; graph: GraphData; result: Result }

/** Δf = Σ |∂f/∂xᵢ|·Δxᵢ  (numerički izvodi) */
export function propagate(ast: Ast, vals: Record<string, number>, errs: Record<string, number>, deg: boolean) {
  const f = evalAst(ast, vals, deg)
  const parts: Part[] = []
  for (const v of varsOf(ast)) {
    const dx = errs[v] || 0
    if (!(dx > 0)) continue
    const x = vals[v], h = Math.max(Math.abs(x) * 1e-6, 1e-12)
    let d: number
    try { d = (evalAst(ast, { ...vals, [v]: x + h }, deg) - evalAst(ast, { ...vals, [v]: x - h }, deg)) / (2 * h) }
    catch { try { d = (evalAst(ast, { ...vals, [v]: x + h }, deg) - f) / h } catch { d = (f - evalAst(ast, { ...vals, [v]: x - h }, deg)) / h } }
    parts.push({ v, d, dx, term: Math.abs(d) * dx })
  }
  return { f, e: parts.reduce((s, p) => s + p.term, 0), parts }
}

export function compute(ex: Exercise): Computed {
  const deg = ex.angleUnit === "deg"
  const cv: Record<string, number> = {}, ce: Record<string, number> = {}
  for (const k of ex.constants) { cv[k.sym] = k.val; ce[k.sym] = k.err || 0 }
  const colErr: Record<string, string> = {}
  const known = new Set(Object.keys(cv))
  for (const c of ex.columns) {
    if (c.type === "calc") {
      const A = getAst(c.formula || "")
      if (A.err) colErr[c.sym] = A.err
      else {
        const miss = [...varsOf(A.ast!)].filter((v) => !known.has(v))
        if (miss.length) colErr[c.sym] = `Nepoznat simbol „${miss.join(", ")}“` + (ex.columns.some((x) => miss.includes(x.sym)) ? " (kolona mora biti levo)" : "")
      }
    }
    known.add(c.sym)
  }
  const lm = labelMap(ex)
  const rows: CRow[] = ex.rows.map((row) => {
    const vals: Record<string, number> = { ...cv }, errs: Record<string, number> = { ...ce }, cells: Record<string, CCell> = {}
    for (const c of ex.columns) {
      if (c.type === "input") {
        const cell = row.v[c.sym]
        if (cell?.bad != null) { cells[c.sym] = { err: "Neispravan unos" }; continue }
        if (!cell || cell.v == null) { cells[c.sym] = { empty: true }; continue }
        const e = cell.e != null ? cell.e : c.err || 0
        vals[c.sym] = cell.v; errs[c.sym] = e
        cells[c.sym] = { v: cell.v, e }
        continue
      }
      if (colErr[c.sym]) { cells[c.sym] = { err: "Greška u formuli" }; continue }
      const ast = getAst(c.formula!).ast!
      const deps = [...varsOf(ast)]
      const depBad = deps.find((d) => cells[d]?.err)
      if (depBad) { cells[c.sym] = { err: `Proveri ${lm[depBad]}` }; continue }
      if (deps.some((d) => !(d in vals))) { cells[c.sym] = { empty: true }; continue }
      try {
        const r = propagate(ast, vals, errs, deg)
        if (!isFinite(r.f)) throw new MathErr("Rezultat nije konačan")
        vals[c.sym] = r.f; errs[c.sym] = r.e
        cells[c.sym] = { v: r.f, e: r.e, parts: r.parts, vals: { ...vals }, errs: { ...errs } }
      } catch (e) { cells[c.sym] = { err: e instanceof MathErr ? e.message : "Greška" } }
    }
    return { inc: row.inc, cells }
  })
  const partial = { rows, colErr, cv, ce } as Computed
  partial.graph = computeGraph(ex, rows)
  partial.result = computeResult(ex, partial)
  return partial
}

// ---------- Grafik ----------
function niceUp(x: number) { if (!(x > 0)) return 1; const e = Math.floor(Math.log10(x)), b = x / Math.pow(10, e); return [1, 2, 2.5, 5, 10].find((k) => k >= b - 1e-9)! * Math.pow(10, e) }
function axisScale(min: number, max: number, cm: number, fromZero: boolean): Scale {
  if (fromZero) { min = Math.min(0, min); max = Math.max(0, max) }
  if (!(max > min)) { const d = Math.abs(max) * 0.1 || 1; min -= d; max += d }
  let unit = niceUp((max - min) / cm)
  for (let i = 0; i < 40; i++) {
    let start = Math.floor(min / unit + 1e-9) * unit
    if (fromZero && min >= 0) start = 0
    if (start + cm * unit >= max - 1e-12) return { start, unit, cm }
    unit = niceUp(unit * 1.0001 + 1e-15)
  }
  return { start: min, unit: (max - min) / cm, cm }
}
export const decFor = (step: number) => Math.max(0, Math.min(8, -Math.floor(Math.log10(step) + 1e-9)))
export function slopeUnit(yu: string, xu: string) { if (!yu && !xu) return ""; if (!xu) return yu; if (yu === xu) return ""; return `${yu || "1"}/${xu}` }

function computeGraph(ex: Exercise, rows: CRow[]): GraphData {
  const gx = ex.graph.x, gy = ex.graph.y
  const pts: GraphData["pts"] = []
  rows.forEach((r, i) => {
    const a = r.cells[gx], b = r.cells[gy]
    if (!r.inc || !a || !b || a.v == null || b.v == null || a.err || b.err) return
    pts.push({ i, x: a.v, y: b.v, ex: a.e || 0, ey: b.e || 0 })
  })
  const g: GraphData = { pts, ok: pts.length >= 2 }
  if (!g.ok) return g
  const n = pts.length, mx = pts.reduce((s, p) => s + p.x, 0) / n, my = pts.reduce((s, p) => s + p.y, 0) / n
  let sxx = 0, sxy = 0
  for (const p of pts) { sxx += (p.x - mx) ** 2; sxy += (p.x - mx) * (p.y - my) }
  if (sxx === 0) return { ...g, ok: false, why: "Sve tačke imaju istu x vrednost." }
  const kFit = sxy / sxx, bFit = my - kFit * mx
  g.fit = { k: kFit, b: bFit }
  const xs = pts.flatMap((p) => [p.x - p.ex, p.x + p.ex]), ys = pts.flatMap((p) => [p.y - p.ey, p.y + p.ey])
  const fz = ex.graph.fromZero
  const [xmin, xmax, ymin, ymax] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  g.screen = { X: axisScale(xmin, xmax, 24, fz), Y: axisScale(ymin, ymax, 14, fz) }
  g.paper = { X: axisScale(xmin, xmax, 16, fz), Y: axisScale(ymin, ymax, 21, fz) }
  const { A, B } = ex.graph
  if (ex.graph.manual && A && B && A.x !== B.x) { g.A = A; g.B = B; g.manual = true }
  else {
    const sx = g.paper.X.unit / 10
    const px = pts.map((p) => p.x), lo = Math.min(...px), hi = Math.max(...px), dx = hi - lo
    let xa = Math.round((lo + 0.15 * dx) / sx) * sx, xb = Math.round((hi - 0.15 * dx) / sx) * sx
    if (xb <= xa) { xa = lo; xb = hi }
    g.A = { x: xa, y: kFit * xa + bFit }; g.B = { x: xb, y: kFit * xb + bFit }; g.manual = false
  }
  const k = (g.B.y - g.A.y) / (g.B.x - g.A.x), b = g.A.y - k * g.A.x
  g.k = k; g.b = b
  // Δk = (Δy/|yB−yA| + Δx/|xB−xA|)·|k|
  const dY = pts.reduce((s, p) => s + p.ey, 0) / n, dX = pts.reduce((s, p) => s + p.ex, 0) / n
  const ry = Math.abs(g.B.y - g.A.y) > 0 ? dY / Math.abs(g.B.y - g.A.y) : 0, rx = dX / Math.abs(g.B.x - g.A.x)
  Object.assign(g, { dY, dX, rk: { ry, rx }, dk: (ry + rx) * Math.abs(k) })
  g.db = dY + Math.abs(g.A.x) * g.dk!
  for (const p of pts) {
    const y1 = k * (p.x - p.ex) + b, y2 = k * (p.x + p.ex) + b
    const tol = Math.max(p.ey, 1e-12 * Math.abs(p.y))
    p.out = p.y + tol < Math.min(y1, y2) || p.y - tol > Math.max(y1, y2)
  }
  return g
}

// ---------- Konačan rezultat ----------
function computeResult(ex: Exercise, C: Computed): Result {
  const R = ex.result, two = ex.twoDigits
  const res: Result = { mode: R.mode, rel: NaN }
  if (R.mode === "slope") {
    const g = C.graph
    if (!g.ok) return { ...res, empty: "Za račun sa grafika potrebne su bar dve tačke." }
    res.sym = R.slopeSym || "k"; res.unit = R.slopeUnit || ""
    const A = getAst((R.slopeFormula || "k").trim() || "k")
    if (A.err) return { ...res, empty: "Formula iz nagiba: " + A.err }
    const vals = { ...C.cv, k: g.k!, b: g.b! }, errs = { ...C.ce, k: g.dk!, b: g.db! }
    const miss = [...varsOf(A.ast!)].filter((v) => !(v in vals))
    if (miss.length) return { ...res, empty: `Formula iz nagiba koristi nepoznat simbol „${miss.join(", ")}“ (dozvoljeno: k, b i konstante).` }
    try { const r = propagate(A.ast!, vals, errs, ex.angleUnit === "deg"); Object.assign(res, { v: r.f, e: r.e, parts: r.parts, ast: A.ast, vals, errs }) }
    catch (e) { return { ...res, empty: (e as Error).message } }
  } else {
    const col = ex.columns.find((c) => c.sym === R.col) || ex.columns.find((c) => c.type === "calc") || ex.columns[0]
    if (!col) return { ...res, empty: "Tabela nema kolona." }
    res.sym = col.sym; res.label = colLabel(col); res.unit = col.unit
    const items = C.rows.map((r, i) => ({ i, inc: r.inc, c: r.cells[col.sym] })).filter((o) => o.inc && o.c && o.c.v != null && !o.c.err)
    res.items = items.map((o) => ({ i: o.i, v: o.c.v!, e: o.c.e || 0, r: roundPM(o.c.v, o.c.e, two) }))
    if (!items.length) return { ...res, empty: "Nema uključenih redova sa izračunatom vrednošću." }
    const n = items.length, mean = items.reduce((s, o) => s + o.c.v!, 0) / n
    const maxdev = Math.max(...items.map((o) => Math.abs(o.c.v! - mean)))
    const meanerr = items.reduce((s, o) => s + (o.c.e || 0), 0) / n
    Object.assign(res, { mean, maxdev, meanerr, n, v: mean, e: R.meanMethod === "maxdev" ? maxdev : R.meanMethod === "meanerr" ? meanerr : Math.max(maxdev, meanerr), parts: items[0].c.parts })
  }
  res.r = roundPM(res.v, res.e, two)
  res.rel = res.r.ok && res.r.v !== 0 ? res.r.e / Math.abs(res.r.v) : NaN
  if (R.mode === "rows" && res.items) { const rels = res.items.map((o) => o.r.e / Math.abs(o.r.v)).filter(isFinite); if (rels.length) res.rel = Math.max(...rels) }
  const kv = parseNum(R.known)
  if (kv != null && !Number.isNaN(kv) && res.r.ok) {
    const dev = Math.abs(res.r.v - kv)
    res.known = { v: kv, dev, agree: dev <= res.r.e + 1e-12 * Math.abs(kv), k: res.r.e > 0 ? dev / res.r.e : Infinity }
  }
  return res
}
export function resultText(res: Result, withSym = true) {
  if (!res.r || !res.r.ok) return "—"
  const sym = res.label || prettySym(res.sym || "")
  return (withSym ? sym + " = " : "") + pmText(res.r) + (res.unit ? " " + res.unit : "")
}

// ---------- Formula greške i postupak računa ----------
function hasErr(v: string, ex: Exercise, C: Computed) {
  if (C.ce[v] > 0) return true
  const col = ex.columns.find((c) => c.sym === v)
  if (!col) return false
  if (col.type === "input") return (col.err || 0) > 0 || ex.rows.some((r) => (r.v[v]?.e || 0) > 0)
  return C.rows.some((r) => (r.cells[v]?.e || 0) > 0)
}
export function errorFormulaText(ast: Ast, L: string, lm: Record<string, string>, ex: Exercise, C: Computed) {
  const errVars = [...varsOf(ast)].filter((v) => hasErr(v, ex, C))
  if (!errVars.length) return `Δ${L} = 0 (ulazi su bez greške)`
  const nm = (v: string) => lm[v] || prettySym(v)
  const m = monomial(ast)
  if (m) return `Δ${L} = (${errVars.filter((v) => m.p[v]).map((v) => { const p = Math.abs(m.p[v]); return (p === 1 ? "" : fmtSig(p, 3) + "·") + `Δ${nm(v)}/${nm(v)}` }).join(" + ")}) · ${L}`
  return `Δ${L} = ` + errVars.map((v) => `|∂${L}/∂${nm(v)}|·Δ${nm(v)}`).join(" + ")
}
export type Step = { cap: string; lines: string[] }
export function calcSteps(ex: Exercise, C: Computed): Step[] {
  const lm = labelMap(ex), res = C.result, two = ex.twoDigits
  const out: Step[] = []
  const first = C.rows.findIndex((r) => r.inc && ex.columns.some((c) => c.type === "calc" && r.cells[c.sym]?.v != null))
  for (const c of ex.columns.filter((c) => c.type === "calc")) {
    const A = getAst(c.formula || "")
    if (A.err || C.colErr[c.sym]) continue
    const L = colLabel(c), u = c.unit ? " " + c.unit : ""
    const cell = first >= 0 ? C.rows[first].cells[c.sym] : null
    const lines = [`${L} = ${prettyAst(A.ast!, lm)}`]
    if (cell && cell.v != null && cell.vals) {
      const subst: Record<string, string> = {}
      for (const v of varsOf(A.ast!)) subst[v] = fmtSig(cell.vals[v], 5)
      const ri = subRow(first)
      lines.push(`${L}${ri} = ${prettyAst(A.ast!, lm, subst)} = ${fmtSig(cell.v, 5)}${u}`)
      if ((cell.e || 0) > 0) {
        lines.push(errorFormulaText(A.ast!, L, lm, ex, C))
        const m = monomial(A.ast!)
        const parts = (cell.parts || []).filter((p) => p.term > 0)
        if (m && parts.every((p) => m.p[p.v])) {
          const terms = parts.map((p) => { const pw = Math.abs(m.p[p.v]); return (pw === 1 ? "" : fmtSig(pw, 3) + "·") + `${fmtSig(p.dx, 3)}/${fmtSig(Math.abs(cell.vals![p.v]), 5)}` })
          const rels = parts.map((p) => fmtSig((Math.abs(m.p[p.v]) * p.dx) / Math.abs(cell.vals![p.v]), 2))
          const f = fmtSig(Math.abs(cell.v), 5)
          lines.push(`Δ${L}${ri} = (${terms.join(" + ")}) · ${f} = (${rels.join(" + ")}) · ${f} = ${fmtSig(cell.e, 4)}${u}`)
        } else lines.push(`Δ${L}${ri} = ${parts.map((p) => fmtSig(p.term, 3)).join(" + ")} = ${fmtSig(cell.e, 4)}${u}`)
        lines.push(`${L}${ri} = ${pmText(roundPM(cell.v, cell.e, two))}${u}`)
      }
    }
    out.push({ cap: `Kolona ${L}${first >= 0 ? ` (primer za red ${first + 1})` : ""}`, lines })
  }
  if (!res.empty && res.r?.ok) {
    const L = res.label || prettySym(res.sym || ""), u = res.unit ? " " + res.unit : ""
    if (res.mode === "mean" && res.items) {
      out.push({ cap: `Srednja vrednost (${res.n} ${res.n === 1 ? "merenje" : "merenja"})`, lines: [
        `⟨${L}⟩ = (${res.items.map((o) => fmtSig(o.v, 5)).join(" + ")}) / ${res.n} = ${fmtSig(res.mean, 5)}${u}`,
        `Najveće odstupanje: |${L}ᵢ − ⟨${L}⟩|max = ${fmtSig(res.maxdev, 3)}${u};  srednja greška: ⟨Δ${L}ᵢ⟩ = ${fmtSig(res.meanerr, 3)}${u}`,
        `Δ${L} = ${fmtSig(res.e, 3)}${u} → ${L} = ${resultText(res, false)},  δ${L} = ${fmtPct(res.rel)}`,
      ] })
    } else if (res.mode === "slope") {
      const g = C.graph, dX = decFor(g.paper!.X.unit / 10), dY = decFor(g.paper!.Y.unit / 10)
      const lines = [
        `A(${fmtNum(g.A!.x, dX)}; ${fmtNum(g.A!.y, dY)}),  B(${fmtNum(g.B!.x, dX)}; ${fmtNum(g.B!.y, dY)})`,
        `k = (yʙ − yᴀ)/(xʙ − xᴀ) = (${fmtNum(g.B!.y, dY)} − ${fmtNum(g.A!.y, dY)}) / (${fmtNum(g.B!.x, dX)} − ${fmtNum(g.A!.x, dX)}) = ${fmtSig(g.k, 4)}`,
        `Δk = (${fmtSig(g.dY, 2)}/${fmtSig(Math.abs(g.B!.y - g.A!.y), 3)} + ${fmtSig(g.dX, 2)}/${fmtSig(Math.abs(g.B!.x - g.A!.x), 3)}) · ${fmtSig(Math.abs(g.k!), 4)} = ${fmtSig(g.dk, 3)}`,
      ]
      if (res.ast && !(res.ast.t === "var" && res.ast.n === "k")) {
        const subst: Record<string, string> = {}
        for (const v of varsOf(res.ast)) subst[v] = fmtSig(res.vals![v], 5)
        lines.push(`${L} = ${prettyAst(res.ast, lm)} = ${prettyAst(res.ast, lm, subst)} = ${fmtSig(res.v, 5)}${u}`)
        lines.push(errorFormulaText(res.ast, L, { ...lm, k: "k", b: "b" }, ex, { ...C, ce: { ...C.ce, k: g.dk!, b: g.db! } }) + ` = ${fmtSig(res.e, 3)}${u}`)
      }
      lines.push(`${L} = ${resultText(res, false)},  δ${L} = ${fmtPct(res.rel)}`)
      out.push({ cap: "Račun iz nagiba grafika", lines })
    }
  }
  return out
}

export function fileBase(title: string) {
  return title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "dj").replace(/Đ/g, "Dj").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "vezba"
}
/** Preimenuje simbol u formulama, redovima i podešavanjima. */
export function renameSym(ex: Exercise, a: string, b: string) {
  const re = new RegExp(`(^|[^A-Za-z0-9_\\u0370-\\u03FF])${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9_\\u0370-\\u03FF])`, "g")
  for (const c of ex.columns) if (c.type === "calc" && c.formula) c.formula = c.formula.replace(re, `$1${b}`)
  ex.result.slopeFormula = (ex.result.slopeFormula || "").replace(re, `$1${b}`)
  for (const r of ex.rows) if (r.v[a]) { r.v[b] = r.v[a]; delete r.v[a] }
  if (ex.result.col === a) ex.result.col = b
  if (ex.graph.x === a) ex.graph.x = b
  if (ex.graph.y === a) ex.graph.y = b
}
