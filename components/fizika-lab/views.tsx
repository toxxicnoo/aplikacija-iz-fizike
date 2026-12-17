"use client"

import { Fragment, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as RKeyboardEvent, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { AlertTriangle, CheckCircle2, CircleAlert, ClipboardPaste, Columns3, FileText, ImageDown, Pencil, Plus, Table2, Trash2, Wand2, X } from "lucide-react"
import {
  calcSteps, colLabel, cyrName, decFor, errorFormulaText, fileBase, fmtDate, fmtNum, fmtPair, fmtPct, fmtRaw, fmtSig, getAst, lat2cyr, labelMap,
  parseNum, parsePM, pmText, prettyAst, prettySym, rating, renameSym, resultText, roundPM, slopeUnit, sup, unitOf, validSym,
  type Ast, type Column, type Constant, type Exercise, type PdfParts, type Step,
} from "@/lib/fizika"
import { useLab, downloadBlob } from "./fizika-lab"
import { MARGIN, graphSVG } from "./graph-svg"

/** Polje koje čuva tekst dok kucaš i upisuje vrednost tek na Enter/izlaz iz polja. */
function CommitInput({ value, onCommit, onKeyDown, ...rest }: { value: string; onCommit: (s: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [text, setText] = useState(value)
  const focused = useRef(false), last = useRef(value)
  useEffect(() => { if (!focused.current) { setText(value); last.current = value } }, [value])
  const commit = () => { if (text !== last.current) { last.current = text; onCommit(text) } }
  return <input {...rest} value={text} onChange={(e) => setText(e.target.value)}
    onFocus={() => { focused.current = true }} onBlur={() => { focused.current = false; commit() }}
    onKeyDown={(e) => { if (e.key === "Enter") commit(); onKeyDown?.(e) }} />
}
const focusKey = (k: string, select = true) => setTimeout(() => { const el = document.querySelector<HTMLInputElement>(`[data-k="${CSS.escape(k)}"]`); if (el) { el.focus(); if (select) el.select() } }, 30)

// ===================== Detalji =====================
export function DetailsView() {
  const { ex, edit, go } = useLab()
  const set = (k: keyof Exercise) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { const v = e.target.value; edit((x) => { (x as Record<string, unknown>)[k] = v }, "f-" + k) }
  const F = ({ k, label, ph = "", type = "text" }: { k: keyof Exercise; label: string; ph?: string; type?: string }) =>
    <div><label className="lab" htmlFor={`f-${k}`}>{label}</label><input className="field" id={`f-${k}`} type={type} value={String(ex[k] ?? "")} placeholder={ph} onChange={set(k)} /></div>
  const T = ({ k, label, ph = "", rows = 3 }: { k: keyof Exercise; label: string; ph?: string; rows?: number }) =>
    <div><label className="lab" htmlFor={`f-${k}`}>{label}</label><textarea className="field" id={`f-${k}`} rows={rows} value={String(ex[k] ?? "")} placeholder={ph} onChange={set(k)} /></div>
  const auto = lat2cyr(ex.student || "")
  return <main className="page"><div className="split">
    <section className="pad stack g16 col7 sidepane">
      <div><h2 className="h-md">Podaci o vežbi</h2><p className="b-sm muted m0">Ovi podaci idu u zaglavlje i uvod PDF izveštaja.</p></div>
      {F({ k: "title", label: "Naziv vežbe", ph: "npr. Vežba 2: Difrakciona rešetka" })}
      <div className="grid3">
        {F({ k: "student", label: "Ime i prezime (latinica)", ph: "npr. Jelena Nikolić" })}
        {F({ k: "group", label: "Grupa", ph: "npr. III-2" })}
        {F({ k: "date", label: "Datum", type: "date" })}
      </div>
      <div><label className="lab" htmlFor="f-studentCyr">Ime na ćirilici (za zaglavlje PDF-a)</label>
        <input className="field" id="f-studentCyr" value={ex.studentCyr} placeholder={auto || "Automatski iz latinice"} onChange={set("studentCyr")} />
        <p className="b-sm muted" style={{ margin: "4px 0 0" }}>Ostavi prazno za automatsku transliteraciju: <b>{auto || "—"}</b></p></div>
      {T({ k: "task", label: "Zadatak", ph: "Šta se određuje u vežbi?", rows: 2 })}
      {T({ k: "equipment", label: "Pribor", ph: "Spisak pribora", rows: 2 })}
      {T({ k: "theory", label: "Teorijski uvod", ph: "Kratko objašnjenje i izvođenje formule", rows: 4 })}
      {T({ k: "conclusion", label: "Zaključak (opciono)", ph: "Ako ostane prazno, u PDF-u će biti prazne linije za rukopis", rows: 3 })}
    </section>
    <aside className="stack divy col5" style={{ background: "var(--low)" }}>
      <div className="pad stack g12">
        <h3 className="t-md">Podešavanja računa</h3>
        <div><span className="lab">Uglovi u funkcijama sin, cos, tan</span>
          <div className="seg c2">
            <button className={ex.angleUnit === "deg" ? "on" : ""} onClick={() => edit((x) => { x.angleUnit = "deg" })}>Stepeni (°)</button>
            <button className={ex.angleUnit === "rad" ? "on" : ""} onClick={() => edit((x) => { x.angleUnit = "rad" })}>Radijani (rad)</button></div></div>
        <div><span className="lab">Zaokruživanje greške (majoriranje)</span>
          <div className="seg c2">
            <button className={!ex.twoDigits ? "on" : ""} onClick={() => edit((x) => { x.twoDigits = false })}>Uvek 1 cifra</button>
            <button className={ex.twoDigits ? "on" : ""} onClick={() => edit((x) => { x.twoDigits = true })}>2 cifre kad počinje sa 1</button></div>
          <p className="b-sm muted" style={{ margin: "6px 0 0" }}>Greška se zaokružuje <b>naviše</b>, a vrednost na isto decimalno mesto. Npr. Δλ = 11,98 → 12 nm, λ = 589,67 → 590 nm.</p></div>
      </div>
      <div className="pad stack g8">
        <h3 className="t-md">Kako se računa greška</h3>
        <p className="b-sm muted m0">Za svaku izračunatu kolonu koristi se metod maksimalne greške:</p>
        <div className="calcbox">Δf = |∂f/∂x₁|·Δx₁ + |∂f/∂x₂|·Δx₂ + …</div>
        <p className="b-sm muted m0">Za proizvode i količnike (npr. λ = d·z/(n·L)) to je zbir relativnih grešaka: Δλ/λ = Δd/d + Δz/z + ΔL/L. Ocena: do 5% <b className="c-success">precizno</b>, do 10% <b className="c-warning">prihvatljivo</b>, preko 10% <b className="c-error">ponoviti</b>.</p>
      </div>
      <div className="pad"><button className="btn pri lg" onClick={() => go("tabela")}><Table2 className="ico s16" /> Dalje: Tabela</button></div>
    </aside>
  </div></main>
}

// ===================== Tabela =====================
function FormulaPreview({ ast, lm }: { ast: Ast; lm: Record<string, string> }) {
  if (ast.t === "bin" && ast.op === "/") return <span className="frac"><span>{prettyAst(ast.a, lm)}</span><span>{prettyAst(ast.b, lm)}</span></span>
  if (ast.t === "bin" && ast.op === "*" && ast.a.t === "bin" && ast.a.op === "/") return <><span className="frac"><span>{prettyAst(ast.a.a, lm)}</span><span>{prettyAst(ast.a.b, lm)}</span></span> · {prettyAst(ast.b, lm)}</>
  return <>{prettyAst(ast, lm)}</>
}

export function TableView() {
  const { ex, C, edit, go, modal, toast } = useLab()
  const [selCol, setSelCol] = useState<string>(() => (ex.columns.find((c) => c.type === "calc") || ex.columns[0])?.sym ?? "")
  const [selCell, setSelCell] = useState<{ r: number; sym: string } | null>(null)
  const formulaRef = useRef<HTMLInputElement>(null)
  const cols = ex.columns
  const sel = cols.find((c) => c.sym === selCol) || cols[0]
  const lm = labelMap(ex)
  const sep = ex.errDisplay === "separate"

  const symTaken = (s: string, except?: unknown) => cols.some((c) => c.sym === s && c !== except) || ex.constants.some((k) => k.sym === s && k !== except) || (["k", "b"].includes(s) && ex.result.mode === "slope")

  const constDialog = (i: number | null) => {
    const k: Constant = i != null ? ex.constants[i] : { sym: "", val: NaN, err: 0, unit: "" }
    modal({
      title: i != null ? "Izmeni konstantu" : "Nova konstanta",
      body: <>
        <div className="grid2"><div><label className="lab">Simbol</label><input className="field mono" name="sym" defaultValue={k.sym} placeholder="npr. d ili lambda_0" /></div>
          <div><label className="lab">Jedinica</label><input className="field" name="unit" defaultValue={k.unit} placeholder="npr. mm" /></div></div>
        <div className="grid2"><div><label className="lab">Vrednost</label><input className="field mono" name="val" defaultValue={fmtRaw(k.val)} placeholder="0,0100" /></div>
          <div><label className="lab">Greška (Δ)</label><input className="field mono" name="err" defaultValue={fmtRaw(k.err) || "0"} /></div></div>
        <p className="b-sm muted m0">Grčka slova se pišu imenom: lambda → λ, theta → θ, alpha → α. Indeks: d_0 → d₀.</p></>,
      onOk: (v) => {
        const sym = v.sym.trim(), val = parseNum(v.val), err = parseNum(v.err) || 0
        if (!validSym(sym)) { toast("Simbol mora početi slovom (bez razmaka)."); return false }
        if (symTaken(sym, i != null ? k : undefined)) { toast(`Simbol „${sym}“ je već zauzet.`); return false }
        if (val == null || Number.isNaN(val)) { toast("Unesi ispravnu vrednost."); return false }
        edit((x) => { const nk = { sym, val, err: Math.abs(err), unit: v.unit.trim() }; if (i != null) { if (k.sym !== sym) renameSym(x, k.sym, sym); x.constants[i] = nk } else x.constants.push(nk) })
      },
      extra: i != null ? (close) => <button className="btn danger" type="button" onClick={() => { edit((x) => { x.constants.splice(i, 1) }); close() }}><Trash2 className="ico s16" /> Obriši</button> : undefined,
    })
  }
  const colDialog = (c0: Column | null) => {
    const isNew = !c0
    const c: Column = c0 || { sym: "", unit: "", type: "input", err: 0, formula: "", label: "" }
    modal({
      title: isNew ? "Nova kolona" : `Kolona ${colLabel(c)}`, okLabel: isNew ? "Dodaj kolonu" : "Sačuvaj",
      body: <>
        <div><span className="lab">Tip kolone</span><div className="row g16">
          <label className="check"><input type="radio" name="type" value="input" defaultChecked={c.type === "input"} /><span className="b-md">Merenje (unos)</span></label>
          <label className="check"><input type="radio" name="type" value="calc" defaultChecked={c.type === "calc"} /><span className="b-md">Izračunato (formula)</span></label></div></div>
        <div className="grid3"><div><label className="lab">Simbol</label><input className="field mono" name="sym" defaultValue={c.sym} placeholder="npr. T" /></div>
          <div><label className="lab">Jedinica</label><input className="field" name="unit" defaultValue={c.unit} placeholder="npr. s" /></div>
          <div><label className="lab">Oznaka (opciono)</label><input className="field" name="label" defaultValue={c.label || ""} placeholder="npr. T²" /></div></div>
        <div className="grid2"><div><label className="lab">Formula (za izračunato)</label><input className="field mono" name="formula" defaultValue={c.formula || ""} placeholder="npr. t/10" /></div>
          <div><label className="lab">Podrazumevana greška (za unos)</label><input className="field mono" name="err" defaultValue={fmtRaw(c.err) || "0"} /></div></div>
        <p className="b-sm muted m0">Formula može koristiti kolone levo od nje i konstante. Operacije: + − * / ^, funkcije sin, cos, tan, sqrt, ln, log, exp, abs, broj pi.</p></>,
      onOk: (v) => {
        const s = v.sym.trim()
        if (!validSym(s)) { toast("Simbol mora početi slovom (bez razmaka)."); return false }
        if (symTaken(s, isNew ? undefined : c0)) { toast(`Simbol „${s}“ je već zauzet.`); return false }
        edit((x) => {
          const nc: Column = { sym: s, unit: v.unit.trim(), type: v.type === "calc" ? "calc" : "input", label: v.label.trim() || undefined }
          if (nc.type === "calc") nc.formula = v.formula.trim() || "0"; else nc.err = Math.abs(parseNum(v.err) || 0)
          if (isNew) x.columns.push(nc)
          else { const i = x.columns.findIndex((q) => q.sym === c.sym); if (c.sym !== s) renameSym(x, c.sym, s); x.columns[i] = nc }
        })
        setSelCol(s)
      },
      extra: isNew ? undefined : (close) => <>
        <button className="btn danger" type="button" onClick={() => { edit((x) => { x.columns = x.columns.filter((q) => q.sym !== c.sym); x.rows.forEach((r) => delete r.v[c.sym]) }); close() }}><Trash2 className="ico s16" /> Obriši kolonu</button>
        {[-1, 1].map((d) => <button key={d} className="btn icon" type="button" title={d < 0 ? "Pomeri levo" : "Pomeri desno"} onClick={() => {
          edit((x) => { const i = x.columns.findIndex((q) => q.sym === c.sym), j = i + d; if (j < 0 || j >= x.columns.length) return; const [m] = x.columns.splice(i, 1); x.columns.splice(j, 0, m) }); close()
        }}>{d < 0 ? "←" : "→"}</button>)}</>,
    })
  }
  const pasteDialog = () => {
    const inputs = cols.filter((c) => c.type === "input")
    if (!inputs.length) { toast("Prvo dodaj bar jednu kolonu za unos."); return }
    modal({
      title: "Nalepi iz Excela", okLabel: "Nalepi",
      body: <>
        <p className="b-sm muted m0">Kopiraj ćelije iz Excela ili Google tabele i nalepi ih ovde. Kolone se popunjavaju redom: <b className="m-sm">{inputs.map(colLabel).join(", ")}</b>. Ćelija može biti „59“ ili „59 ± 1“.</p>
        <textarea className="field mono" name="data" rows={8} placeholder={"59\t1000\n118\t1000"} />
        <label className="check"><input type="checkbox" name="replace" value="1" /><span className="b-md">Zameni postojeće redove</span></label></>,
      onOk: (v) => {
        const lines = v.data.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
        if (!lines.length) { toast("Nema podataka."); return false }
        const rows = lines.map((l) => {
          const cells = l.includes("\t") ? l.split("\t") : l.split(/;|\s{2,}/)
          return { inc: true, v: Object.fromEntries(inputs.flatMap((c, j) => (cells[j] != null ? [[c.sym, parsePM(cells[j])]] : []))) }
        })
        edit((x) => { x.rows = v.replace ? rows : x.rows.filter((r) => Object.values(r.v).some((c) => c && (c.v != null || c.bad != null))).concat(rows) })
        toast(`Dodato ${rows.length} ${rows.length === 1 ? "red" : rows.length < 5 ? "reda" : "redova"}.`)
      },
    })
  }

  const commitCell = (ri: number, sym: string, part: "pm" | "v" | "e", text: string, addRowAfter = false) => edit((x) => {
    const row = x.rows[ri]; if (!row) return
    const col = x.columns.find((c) => c.sym === sym)
    const cell = row.v[sym] || (row.v[sym] = { v: null, e: null })
    if (part === "pm") {
      const p = parsePM(text)
      if (p.bad == null && p.e != null && col && Math.abs(p.e - (col.err || 0)) < 1e-15) p.e = null
      row.v[sym] = p
    } else if (part === "v") {
      const v = parseNum(text)
      if (Number.isNaN(v)) row.v[sym] = { v: null, e: cell.e, bad: text }
      else row.v[sym] = { v, e: cell.e }
    } else { const v = parseNum(text); cell.e = v == null || Number.isNaN(v) ? null : Math.abs(v) }
    if (addRowAfter) x.rows.push({ inc: true, v: {} })
  })
  const cellKey = (e: RKeyboardEvent<HTMLInputElement>, ri: number, sym: string, part: string) => {
    if (e.key !== "Enter" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return
    e.preventDefault()
    const to = ri + (e.key === "ArrowUp" ? -1 : 1)
    if (to < 0) return
    if (to >= ex.rows.length) { if (e.key !== "Enter") return; edit((x) => { x.rows.push({ inc: true, v: {} }) }) }
    focusKey(`c-${to}-${sym}${part === "e" ? "-e" : ""}`)
  }
  const insert = (t: string) => {
    const inp = formulaRef.current; if (!inp || !sel || sel.type !== "calc") return
    const s = inp.selectionStart ?? inp.value.length, en = inp.selectionEnd ?? s
    const before = inp.value.slice(0, s), after = inp.value.slice(en)
    let ins = t
    if (/^[A-Za-z]/.test(t) && !t.endsWith("(") && /[A-Za-z0-9_)]$/.test(before)) ins = "*" + t
    if (t.endsWith("(")) ins = t + inp.value.slice(s, en) + ")"
    const pos = before.length + ins.length - (t.endsWith("(") && s === en ? 1 : 0)
    edit((x) => { x.columns.find((c) => c.sym === sel.sym)!.formula = before + ins + after })
    setTimeout(() => { const el = formulaRef.current; if (el) { el.focus(); el.setSelectionRange(pos, pos) } }, 20)
  }

  // traka sa formulom
  let editor: ReactNode = <span className="b-sm muted" style={{ gridColumn: "span 12" }}>Dodaj kolonu da bi počeo.</span>
  if (sel?.type === "calc") {
    const A = getAst(sel.formula || ""), err = C.colErr[sel.sym]
    const errF = err ? "" : errorFormulaText(A.ast!, colLabel(sel), lm, ex, C)
    editor = <>
      <div className="row g8 col7">
        <span className="fx">fx</span>
        <span className="m-md nowrap">{colLabel(sel)} =</span>
        <input ref={formulaRef} className={`field mono grow ${err ? "invalid" : ""}`} value={sel.formula || ""} spellCheck={false} aria-label={`Formula za kolonu ${colLabel(sel)}`}
          onChange={(e) => { const v = e.target.value; edit((x) => { x.columns.find((c) => c.sym === sel.sym)!.formula = v }, "formula-" + sel.sym) }} />
        <div className={`preview m-sm ${err ? "bad" : ""}`}>{err ? <><CircleAlert className="ico s16" /> <span className="l-sm">{err}</span></> : <>{colLabel(sel)} = <FormulaPreview ast={A.ast!} lm={lm} /></>}</div>
      </div>
      <div className="row between g8 col5 errline">
        <div className="row g4 m-sm" style={{ minWidth: 0, overflow: "hidden" }}><span className="b-sm muted">Greška:</span><span className="ellipsis" title={errF}>{errF || "—"}</span></div>
        <button className="link" onClick={() => colDialog(sel)}>Kolona…</button>
      </div></>
  } else if (sel) {
    editor = <>
      <div className="row g8 col7"><span className="fx">x</span>
        <span className="b-md">Ulazna kolona <b className="m-md">{colLabel(sel)}</b>{sel.unit ? ` (${sel.unit})` : ""} — merene vrednosti se unose u bela polja.</span></div>
      <div className="row between g8 col5 errline">
        <label className="row g8 b-sm muted nowrap">Podrazumevana greška Δ{colLabel(sel)} =
          <CommitInput className="field mono" style={{ width: 110, padding: "3px 8px" }} value={fmtRaw(sel.err) || "0"}
            onCommit={(s) => { const v = parseNum(s); if (v == null || Number.isNaN(v)) { toast("Neispravna greška."); return } edit((x) => { x.columns.find((c) => c.sym === sel.sym)!.err = Math.abs(v) }) }} /> {sel.unit}</label>
        <button className="link" onClick={() => colDialog(sel)}>Kolona…</button>
      </div></>
  }
  const idx = sel ? cols.indexOf(sel) : -1
  const chips = sel?.type === "calc" ? <>
    <span className="b-sm muted" style={{ marginRight: 4 }}>Umetni:</span>
    {cols.slice(0, idx).map((c) => <button key={c.sym} className="chip col" title={`Kolona ${c.sym}`} onClick={() => insert(c.sym)}>{colLabel(c)}</button>)}
    {ex.constants.map((k) => <button key={k.sym} className="chip const" onClick={() => insert(k.sym)}>{prettySym(k.sym)} (konst.)</button>)}
    <span className="muted" style={{ margin: "0 4px" }}>|</span>
    {([["a/b", "/"], ["·", "*"], ["√", "sqrt("], ["x²", "^2"], ["sin", "sin("], ["cos", "cos("], ["tan", "tan("], ["ln", "ln("], ["π", "pi"], ["10ⁿ", "*1e"]] as const).map(([l, t]) => <button key={l} className="chip fn" onClick={() => insert(t)}>{l}</button>)}
  </> : <span className="b-sm muted">Klikni na zaglavlje kolone da je izabereš. Siva kolona ima formulu.</span>

  // zaokruživanje izabrane ćelije
  let sc = selCell ? C.rows[selCell.r]?.cells[selCell.sym] : undefined, scAt = selCell
  if (!sc || sc.v == null) {
    const calc = cols.find((c) => c.sym === ex.result.col) || cols.find((c) => c.type === "calc")
    const ri = calc ? C.rows.findIndex((r) => r.inc && r.cells[calc.sym]?.v != null) : -1
    if (calc && ri >= 0) { sc = C.rows[ri].cells[calc.sym]; scAt = { r: ri, sym: calc.sym } } else sc = undefined
  }
  let roundBar: ReactNode = <span className="b-sm muted">Unesi merenja da bi se prikazalo zaokruživanje.</span>
  if (sc && sc.v != null && scAt) {
    const r = roundPM(sc.v, sc.e, ex.twoDigits), u = unitOf(ex, scAt.sym), L = lm[scAt.sym], ex10 = r.n ? "·10" + sup(r.n) : ""
    roundBar = <div className="m-sm muted"><b className="b-sm" style={{ color: "var(--on-surface)", fontWeight: 700 }}>Zaokruživanje (red {scAt.r + 1}, {L}):</b>{" "}
      {fmtSig(sc.v, 6)} → <b className="c-primary">{r.txtV}{ex10} {u}</b> · Δ{L} = {fmtSig(sc.e, 5)} → <b className="c-primary">{r.txtE}{ex10} {u}</b> · δ = {fmtPct(r.e / Math.abs(r.v))}</div>
  }

  return <>
    <section className="fbar"><div className="wrap">
      <div className="r1">
        <div className="row wrapx g8"><span className="l-sm muted">Konstante:</span>
          {ex.constants.length ? ex.constants.map((k, i) => <button key={k.sym} className="chip" title="Izmeni konstantu" onClick={() => constDialog(i)}>{prettySym(k.sym)} = {fmtPair(k.val, k.err)}{k.unit ? " " + k.unit : ""} <Pencil className="ico s14" /></button>) : <span className="b-sm muted">nema</span>}
          <button className="link" onClick={() => constDialog(null)}>+ Dodaj konstantu</button></div>
        <div className="row g12 b-sm"><span className="muted">Prikaz greške:</span>
          <label className="check"><input type="radio" name="errdisp" checked={!sep} onChange={() => edit((x) => { x.errDisplay = "together" })} /><span className="l-sm">x ± Δx zajedno</span></label>
          <label className="check"><input type="radio" name="errdisp" checked={sep} onChange={() => edit((x) => { x.errDisplay = "separate" })} /><span className="l-sm">Odvojene kolone</span></label></div>
      </div>
      <div className="g12grid">{editor}</div>
      <div className="row wrapx between g8">
        <div className="row wrapx g4">{chips}</div>
        <div className="row g12 b-sm muted"><span>Uglovi: <b style={{ color: "var(--on-surface)" }}>{ex.angleUnit === "deg" ? "stepeni (°)" : "rad"}</b></span><button className="link" onClick={() => go("detalji")}>promeni</button></div>
      </div>
    </div></section>
    <main className="wrap stack g12" style={{ paddingTop: 16, paddingBottom: 32 }}>
      <div className="row wrapx between g12">
        <div className="legend b-sm muted">
          <span><span className="sw" style={{ background: "var(--lowest)" }} />Bela: unos</span>
          <span><span className="sw" style={{ background: "var(--container)" }} />Siva: izračunato</span>
          <span><span className="sw" style={{ background: "var(--error-container)", borderColor: "var(--error)" }} />Crvena: proveriti</span>
          <span>· Unos: <span className="m-sm">59 ± 1</span>, <span className="m-sm">59,5</span> · Enter = red niže</span>
        </div>
        <div className="row g8">
          <button className="btn" onClick={pasteDialog}><ClipboardPaste className="ico s16" /> Nalepi iz Excela</button>
          <button className="btn" onClick={() => colDialog(null)}><Columns3 className="ico s16" /> + Nova kolona</button>
          <button className="btn pri" onClick={() => { edit((x) => { x.rows.push({ inc: true, v: {} }) }); const c = cols.find((c) => c.type === "input"); if (c) focusKey(`c-${ex.rows.length}-${c.sym}`) }}><Plus className="ico s16" /> Dodaj red</button>
        </div>
      </div>
      <div className="panel scroll" style={{ borderRadius: 4 }}>
        <table className="sheet"><thead><tr>
          <th className="l-sm muted nosel" style={{ textAlign: "center", width: 44 }}>#</th>
          {cols.map((c) => {
            const L = colLabel(c), unit = c.unit ? ` (${c.unit})` : ""
            const sub = c.type === "calc" ? "Izračunato" : c.err ? `Δ${L} = ${fmtRaw(c.err)}${c.unit ? " " + c.unit : ""}` : "bez greške"
            return <th key={c.sym} className={`${c.type === "calc" ? "calc" : ""} ${c.sym === sel?.sym ? "sel" : ""}`} colSpan={sep && c.type === "input" ? 2 : 1} onClick={() => setSelCol(c.sym)}>
              <div className="hd"><span className="l-sm">{L}{!sep && (c.err || c.type === "calc") ? ` ± Δ${L}` : ""}{unit}</span><span className="b-sm muted">{sub}</span></div></th>
          })}
          <th className="calc l-sm muted nosel" style={{ textAlign: "center" }}>Uključi</th><th className="calc nosel" />
        </tr></thead>
          <tbody>{ex.rows.map((row, ri) => <tr key={ri} className={row.inc ? "" : "off"}>
            <td className="idx">{ri + 1}</td>
            {cols.map((c) => {
              const cc = C.rows[ri]?.cells[c.sym] || {}
              if (c.type === "input") {
                const cell = row.v[c.sym], bad = cell?.bad != null
                if (sep) return <Fragment key={c.sym}>
                  <td className={`inp ${bad ? "bad" : ""}`}><CommitInput data-k={`c-${ri}-${c.sym}`} aria-label={`${c.sym}, red ${ri + 1}`} value={bad ? cell!.bad! : fmtRaw(cell?.v)} onCommit={(t) => commitCell(ri, c.sym, "v", t)} onKeyDown={(e) => cellKey(e, ri, c.sym, "v")} /></td>
                  <td className="inp e"><CommitInput data-k={`c-${ri}-${c.sym}-e`} aria-label={`Greška ${c.sym}, red ${ri + 1}`} value={cell?.e != null ? fmtRaw(cell.e) : ""} placeholder={`± ${fmtRaw(c.err) || 0}`} onCommit={(t) => commitCell(ri, c.sym, "e", t)} onKeyDown={(e) => cellKey(e, ri, c.sym, "e")} /></td>
                </Fragment>
                const shown = bad ? cell!.bad! : cell?.v == null ? "" : fmtPair(cell.v, cell.e != null ? cell.e : c.err)
                return <td key={c.sym} className={`inp ${bad ? "bad" : ""}`}><CommitInput data-k={`c-${ri}-${c.sym}`} aria-label={`${c.sym}, red ${ri + 1}`} inputMode="decimal" value={shown} onCommit={(t) => commitCell(ri, c.sym, "pm", t)} onKeyDown={(e) => cellKey(e, ri, c.sym, "pm")} /></td>
              }
              const isSel = selCell?.r === ri && selCell.sym === c.sym
              const pick = () => { setSelCell({ r: ri, sym: c.sym }); setSelCol(c.sym) }
              if (cc.err) return <td key={c.sym} className="calc bad msg" onClick={pick}><span className="row g4"><CircleAlert className="ico s16" /><span>{cc.err}{cc.err === "Deljenje nulom" ? ` u redu ${ri + 1}` : ""}</span></span></td>
              if (cc.empty || cc.v == null) return <td key={c.sym} className="calc muted" onClick={pick}>—</td>
              const r = roundPM(cc.v, cc.e, ex.twoDigits)
              return <td key={c.sym} className={`calc ${isSel ? "sel" : ""}`} title="Klikni za prikaz zaokruživanja" onClick={pick}>{isSel ? <span className="c-primary selval">{r.text}</span> : r.text}</td>
            })}
            <td className="ctl"><input type="checkbox" checked={row.inc} aria-label={`Uključi red ${ri + 1}`} onChange={(e) => { const v = e.target.checked; edit((x) => { x.rows[ri].inc = v }) }} /></td>
            <td className="del"><button className="xbtn" title={`Obriši red ${ri + 1}`} aria-label={`Obriši red ${ri + 1}`} onClick={() => { edit((x) => { x.rows.splice(ri, 1) }); setSelCell(null) }}><X className="ico s14" /></button></td>
          </tr>)}</tbody></table>
        {!ex.rows.length && <div className="empty">Tabela je prazna — klikni „Dodaj red“ ili „Nalepi iz Excela“.</div>}
      </div>
      <div className="panel row wrapx between g12" style={{ padding: "8px 16px", borderRadius: 4 }}>
        {roundBar}
        <div className="row g12 b-sm"><span className="muted">Kada greška počinje sa 1:</span>
          <label className="check"><input type="radio" name="maj" checked={!ex.twoDigits} onChange={() => edit((x) => { x.twoDigits = false })} /><span>1 cifra</span></label>
          <label className="check"><input type="radio" name="maj" checked={ex.twoDigits} onChange={() => edit((x) => { x.twoDigits = true })} /><span className={ex.twoDigits ? "t-sm" : ""}>2 cifre</span></label></div>
      </div>
    </main>
  </>
}

// ===================== Grafik =====================
function GraphSvgView({ interactive }: { interactive?: boolean }) {
  const { ex, C, edit } = useLab()
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ h: "A" | "B"; id: number } | null>(null)
  const dragN = useRef(0)
  const g = C.graph
  const s = graphSVG(ex, g, "screen")
  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const h = (e.target as Element).closest("[data-h]") as HTMLElement | null
    if (!h || !interactive) return
    e.preventDefault()
    drag.current = { h: h.dataset.h as "A" | "B", id: ++dragN.current }
    svgRef.current!.setPointerCapture(e.pointerId)
  }
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = drag.current, svg = svgRef.current
    if (!d || !svg) return
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse())
    const S = g.screen!, M = MARGIN.screen, H = S.Y.cm * 10, W = S.X.cm * 10
    const mx = Math.max(M.L, Math.min(M.L + W, p.x)), my = Math.max(M.T, Math.min(M.T + H, p.y))
    const sx = g.paper!.X.unit / 10, sy = g.paper!.Y.unit / 10
    const x = Math.round((S.X.start + ((mx - M.L) / 10) * S.X.unit) / sx) * sx
    const y = Math.round((S.Y.start + ((M.T + H - my) / 10) * S.Y.unit) / sy) * sy
    const other = d.h === "A" ? g.B! : g.A!
    if (Math.abs(x - other.x) < sx / 2) return
    edit((xx) => { xx.graph.manual = true; xx.graph.A = d.h === "A" ? { x, y } : { ...g.A! }; xx.graph.B = d.h === "B" ? { x, y } : { ...g.B! } }, "drag-" + d.id) // jedno prevlačenje = jedan korak za opoziv
  }
  const onUp = () => { drag.current = null }
  return <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox={s.viewBox} role="img" aria-label={s.label}
    onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} dangerouslySetInnerHTML={{ __html: s.inner }} />
}

export function GraphView() {
  const { ex, C, edit, go, toast } = useLab()
  const g = C.graph, lm = labelMap(ex)
  const xL = lm[ex.graph.x] || "?", yL = lm[ex.graph.y] || "?", xu = unitOf(ex, ex.graph.x), yu = unitOf(ex, ex.graph.y)
  const sel = (id: string, val: string, axis: "x" | "y") => <select className="field" id={id} value={val} onChange={(e) => { const v = e.target.value; edit((x) => { x.graph[axis] = v; x.graph.manual = false }) }}>
    {ex.columns.map((c) => <option key={c.sym} value={c.sym}>{lm[c.sym]}{c.unit ? ` (${c.unit})` : ""}</option>)}</select>
  const saveImage = () => {
    const s = graphSVG(ex, g, "screen"), scale = 8
    const xml = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${s.viewBox}" width="${s.width * scale}" height="${s.height * scale}">${s.inner}</svg>`
    const img = new Image()
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = s.width * scale; c.height = s.height * scale
      const ctx = c.getContext("2d")!; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height)
      c.toBlob((b) => b && downloadBlob(b, fileBase(ex.title) + "-grafik.png"))
    }
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml)
  }

  let inspector: ReactNode
  if (g.ok) {
    const decX = decFor(g.paper!.X.unit / 10), decY = decFor(g.paper!.Y.unit / 10)
    const kr = roundPM(g.k, g.dk, ex.twoDigits), br = roundPM(g.b, g.db, ex.twoDigits)
    const rel = kr.ok && kr.v ? kr.e / Math.abs(kr.v) : NaN, rt = rating(rel)
    const main = g.rk!.ry >= g.rk!.rx ? `greška ose y (Δ${yL} ≈ ${fmtSig(g.dY, 2)} ${yu})` : `greška ose x (Δ${xL} ≈ ${fmtSig(g.dX, 2)} ${xu})`
    const nOut = g.pts.filter((p) => p.out).length
    inspector = <>
      {rt.tone === "err" ? <div className="alert err"><div className="row g8"><AlertTriangle className="ico" /><h3 className="t-sm">Nagib je neprecizan (δk = {fmtPct(rel)})</h3></div><p className="b-sm m0">Relativna greška je iznad 10%. Glavni uzrok je {main}. Udalji tačke A i B ili proširi opseg merenja.</p></div>
        : rt.tone === "warn" ? <div className="alert warn"><div className="row g8"><AlertTriangle className="ico" /><h3 className="t-sm">Prihvatljiva greška nagiba (δk = {fmtPct(rel)})</h3></div><p className="b-sm m0">Glavni uzrok je {main}.</p></div>
        : <div className="alert ok"><div className="row g8"><CheckCircle2 className="ico" /><h3 className="t-sm">Nagib je precizan (δk = {fmtPct(rel)})</h3></div></div>}
      {nOut > 0 && <div className="alert err" style={{ padding: "12px 16px" }}><p className="b-sm m0"><b>{nOut} {nOut === 1 ? "tačka" : "tačke"} van prave</b> (crveno): interval greške ne dodiruje pravu. Proveri merenje ili isključi red u tabeli.</p></div>}
      <div className="pad16 stack g12">
        <div className="row between"><h3 className="t-md">Račun nagiba sa grafika</h3><span className="l-sm c-secondary">{g.manual ? "Ručno · " : ""}Tačke A i B</span></div>
        <div className="calcbox white">
          <div>A({fmtNum(g.A!.x, decX)}; {fmtNum(g.A!.y, decY)}) i B({fmtNum(g.B!.x, decX)}; {fmtNum(g.B!.y, decY)})</div>
          <div>k = ({fmtNum(g.B!.y, decY)} − {fmtNum(g.A!.y, decY)}) / ({fmtNum(g.B!.x, decX)} − {fmtNum(g.A!.x, decX)}) = {fmtSig(g.k, 4)}</div>
          <div>Δk = (Δ{yL}/|y<sub>B</sub>−y<sub>A</sub>| + Δ{xL}/|x<sub>B</sub>−x<sub>A</sub>|)·k</div>
          <div>{"\u00a0\u00a0\u00a0"}= ({fmtSig(g.dY, 2)}/{fmtSig(Math.abs(g.B!.y - g.A!.y), 3)} + {fmtSig(g.dX, 2)}/{fmtSig(Math.abs(g.B!.x - g.A!.x), 3)})·{fmtSig(Math.abs(g.k!), 4)} = {fmtSig(g.dk, 3)}</div>
        </div>
        <div className="stack g4">
          <div className="kv"><span className="l-sm muted">Nagib k:</span><span className="m-md c-primary" style={{ fontWeight: 700 }}>{pmText(kr)} {slopeUnit(yu, xu)}</span></div>
          <div className="kv"><span className="l-sm muted">Odsečak b:</span><span className="m-md">{pmText(br)} {yu}</span></div>
          <div className="kv"><span className="l-sm muted">Prava (najmanji kvadrati):</span><span className="m-sm muted">k = {fmtSig(g.fit!.k, 4)}</span></div>
        </div>
        {ex.result.mode !== "slope"
          ? <button className="link" onClick={() => { edit((x) => { x.result.mode = "slope" }); go("rezultat") }}>Koristi nagib za konačan rezultat →</button>
          : <span className="b-sm muted">Konačan rezultat se računa iz nagiba (tab Rezultat).</span>}
      </div></>
  } else inspector = <div className="pad16"><div className="alert warn" style={{ borderRadius: 4 }}><p className="b-sm m0">{g.why || "Za grafik su potrebne bar dve uključene tačke sa vrednostima na obe ose."}</p></div></div>

  let helper: ReactNode = null
  if (g.ok) {
    const P = g.paper!
    helper = <div className="note b-sm muted stack g4">
      <div><b style={{ color: "var(--on-surface)" }}>Za ručno crtanje na milimetarskom papiru:</b> početak u ({fmtSig(P.X.start, 3)}; {fmtSig(P.Y.start, 3)}), x: 1 cm = {fmtSig(P.X.unit, 3)} {xu}, y: 1 cm = {fmtSig(P.Y.unit, 3)} {yu}</div>
      <div className="row wrapx" style={{ gap: "4px 16px" }}>{g.pts.map((p, j) => { const ey = (p.ey / P.Y.unit) * 10; return <span key={j} className="nowrap">T{j + 1}: <b>{fmtNum((p.x - P.X.start) / P.X.unit, 1)} cm</b> desno, <b>{fmtNum((p.y - P.Y.start) / P.Y.unit, 1)} cm</b> gore{ey >= 0.5 ? ` (±${fmtNum(ey, 1)} mm)` : ""}</span> })}</div>
    </div>
  }
  return <main className="page"><div className="split" style={{ background: "var(--lowest)" }}>
    <section className="pad stack g12 col8 sidepane">
      <div className="row wrapx between g8">
        <div><h2 className="h-md">Zavisnost {yL} od {xL}</h2><p className="b-sm muted m0">Prevuci tačke A i B da ručno pomeriš pravu ili koristi automatsku pravu · A i B su uvek na pravoj</p></div>
        <div className="row g4">
          <button className="btn" disabled={!g.manual} onClick={() => { edit((x) => { x.graph.manual = false; x.graph.A = x.graph.B = null }); toast("Prava je postavljena metodom najmanjih kvadrata.") }}><Wand2 className="ico s16" /> Automatska prava</button>
          <button className="btn sec" disabled={!g.ok} onClick={saveImage}><ImageDown className="ico s16" /> Sačuvaj sliku</button>
        </div>
      </div>
      <div className="graphbox">{g.ok ? <GraphSvgView interactive /> : <div className="empty">Nema dovoljno podataka za grafik.</div>}</div>
      {helper}
    </section>
    <aside className="stack divy col4" style={{ background: "var(--low)" }}>
      <div className="stack divy">{inspector}</div>
      <div className="pad16 stack g12">
        <h3 className="t-md">Podešavanje osa</h3>
        <div className="grid2"><div><label className="lab" htmlFor="gx">X-osa</label>{sel("gx", ex.graph.x, "x")}</div><div><label className="lab" htmlFor="gy">Y-osa</label>{sel("gy", ex.graph.y, "y")}</div></div>
        <label className="check"><input type="checkbox" checked={ex.graph.fromZero} onChange={(e) => { const v = e.target.checked; edit((x) => { x.graph.fromZero = v }) }} /><span className="b-md">Početak osa od nule</span></label>
        {g.ok && <p className="b-sm muted m0">Razmera za milimetarski papir (A4): <span className="m-sm">x: 1 cm = {fmtSig(g.paper!.X.unit, 3)}{xu ? " " + xu : ""}</span>; <span className="m-sm">y: 1 cm = {fmtSig(g.paper!.Y.unit, 3)}{yu ? " " + yu : ""}</span></p>}
      </div>
    </aside>
  </div></main>
}

// ===================== Rezultat =====================
function Steps({ steps, doc }: { steps: Step[]; doc?: boolean }) {
  if (!steps.length) return doc ? null : <div className="empty">Nema izračunatih kolona.</div>
  if (doc) return <div className="dcalc">{steps.map((b, i) => <Fragment key={i}><div className="cap">{b.cap}</div>{b.lines.map((l, j) => <div key={j}>{l}</div>)}</Fragment>)}</div>
  return <>{steps.map((b, i) => <div key={i} className="panel" style={{ padding: "12px 16px", borderRadius: 4 }}><div className="l-sm muted" style={{ marginBottom: 6 }}>{b.cap}</div><div className="calcbox">{b.lines.map((l, j) => <div key={j}>{l}</div>)}</div></div>)}</>
}

export function ResultView() {
  const { ex, C, edit, go } = useLab()
  const R = ex.result, res = C.result, lm = labelMap(ex), rt = rating(res.rel), g = C.graph
  const setR = (k: keyof typeof R, key?: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { const v = e.target.value; edit((x) => { (x.result as Record<string, unknown>)[k] = v }, key) }
  let main: ReactNode
  if (res.empty) main = <div className="alert warn" style={{ borderRadius: 4 }}><p className="b-sm m0">{res.empty}</p></div>
  else if (R.mode === "rows") main = <div className="note stack g4">{res.items!.map((o) => <div key={o.i} className="kv"><span className="l-sm muted">Red {o.i + 1}</span><span className="m-md">{res.label} = {pmText(o.r)} {res.unit} <span className="muted m-sm">δ = {fmtPct(o.r.e / Math.abs(o.r.v))}</span></span></div>)}</div>
  else main = <div className="note stack g4" style={{ padding: 12 }}>
    <div className="bigres">{resultText(res)}</div>
    <div className="b-sm muted">Relativna greška: δ{res.label || prettySym(res.sym || "")} = {fmtPct(res.rel)} · {R.mode === "slope" ? "iz nagiba prave kroz A i B" : { max: "veća od najvećeg odstupanja i srednje greške", maxdev: "najveće odstupanje od srednje vrednosti", meanerr: "srednja greška merenja" }[R.meanMethod]}</div></div>

  // doprinosi grešci
  let budget: ReactNode = null
  const parts = res.parts || [], tot = parts.reduce((s, p) => s + p.term, 0)
  if (parts.length && tot > 0) {
    const colors = ["#004352", "#855300", "#0F5C6E", "#5C3305", "#70787C", "#904D00"]
    const sorted = [...parts].sort((a, b) => b.term - a.term)
    const nm = (v: string) => (v === "k" ? "nagib k" : v === "b" ? "odsečak b" : lm[v] || prettySym(v))
    budget = <div className="pad stack g8">
      <div className="row between"><h3 className="t-md">Doprinosi grešci</h3><span className="b-sm muted">{res.mode === "slope" ? "" : "prvi uključen red"}</span></div>
      <div className="budget">{sorted.map((p, i) => <span key={p.v} style={{ width: `${(p.term / tot) * 100}%`, background: colors[i % colors.length] }} title={nm(p.v)} />)}</div>
      <div className="row wrapx b-sm" style={{ gap: "4px 16px" }}>{sorted.map((p, i) => <span key={p.v}><span className="sw" style={{ background: colors[i % colors.length], border: 0 }} />Δ{nm(p.v)} — <b>{fmtNum((p.term / tot) * 100, 0)}%</b></span>)}</div>
      <p className="b-sm muted m0">Najveći uzrok greške je <b>Δ{nm(sorted[0].v)}</b>. {sorted[0].v === "k" ? "Udalji tačke A i B na grafiku ili proširi opseg merenja." : "Preciznije merenje te veličine najviše smanjuje grešku."}</p>
    </div>
  }
  return <main className="page"><div className="split">
    <section className="stack divy col5 sidepane">
      <div className="pad stack g12">
        <div className="row between g8" style={{ alignItems: "baseline" }}><h2 className="h-md">Konačan rezultat</h2><span className={`l-sm ${rt.cls}`}>{isFinite(res.rel) ? `${rt.label} · δ = ${fmtPct(res.rel)}` : ""}</span></div>
        <div role="tablist" aria-label="Izvor rezultata" className="seg c3">
          {([["mean", "Srednja vrednost"], ["slope", "Grafik (nagib)"], ["rows", "Svaki red"]] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={R.mode === k} className={R.mode === k ? "on" : ""} onClick={() => edit((x) => { x.result.mode = k })}>{l}</button>)}
        </div>
        {R.mode === "slope" ? <>
          <div className="grid3">
            <div><label className="lab" htmlFor="rs-sym">Veličina</label><input className="field mono" id="rs-sym" value={R.slopeSym} onChange={setR("slopeSym", "rs-sym")} /></div>
            <div style={{ gridColumn: "span 2" }}><label className="lab" htmlFor="rs-f">Formula iz nagiba k (i odsečka b)</label><input className="field mono" id="rs-f" value={R.slopeFormula} spellCheck={false} onChange={setR("slopeFormula", "rs-f")} /></div>
          </div>
          <div className="grid3"><div><label className="lab" htmlFor="rs-u">Jedinica</label><input className="field" id="rs-u" value={R.slopeUnit} onChange={setR("slopeUnit", "rs-u")} /></div>
            <div style={{ gridColumn: "span 2" }} className="b-sm muted">{g.ok ? <>Nagib sa grafika {lm[ex.graph.y]}({lm[ex.graph.x]}): <span className="m-sm">k = {fmtSig(g.k, 4)} ± {fmtSig(g.dk, 2)}</span>. Konstante: {ex.constants.map((k) => prettySym(k.sym)).join(", ") || "nema"}.</> : "Nema dovoljno tačaka za grafik."}</div></div>
        </> : <div className="grid2">
          <div><label className="lab" htmlFor="r-col">Kolona rezultata</label><select className="field" id="r-col" value={res.sym || ""} onChange={setR("col")}>{ex.columns.map((c) => <option key={c.sym} value={c.sym}>{colLabel(c)}{c.unit ? ` (${c.unit})` : ""}</option>)}</select></div>
          {R.mode === "mean" ? <div><label className="lab" htmlFor="r-m">Greška srednje vrednosti</label><select className="field" id="r-m" value={R.meanMethod} onChange={setR("meanMethod")}>
            <option value="max">Veća od: odstupanje / srednja greška</option><option value="maxdev">Najveće odstupanje od srednje vrednosti</option><option value="meanerr">Srednja greška pojedinačnih merenja</option></select></div>
            : <div className="b-sm muted" style={{ alignSelf: "end" }}>Rezultat svakog uključenog reda posebno.</div>}
        </div>}
        {main}
        <div className="stack g4" style={{ paddingTop: 4 }}>
          <label className="lab" htmlFor="known">Poređenje sa poznatom (tabličnom) vrednošću:</label>
          <div className="row g8 wrapx"><input className="field mono" style={{ width: 130 }} id="known" value={R.known} placeholder="npr. 589,3" onChange={setR("known", "known")} /><span className="b-sm muted">{res.unit}</span>
            {res.known && <span className={`l-sm ${res.known.agree ? "c-success" : "c-error"}`}>· {res.known.agree ? "Slaže se u granicama greške" : `Ne slaže se (odstupanje ${fmtSig(res.known.dev, 2)} = ${fmtNum(res.known.k, 1)}·Δ)`}</span>}</div>
        </div>
      </div>
      {budget}
      <div className="pad"><button className="btn pri lg" onClick={() => go("pdf")}><FileText className="ico s16" /> Dalje: PDF izveštaj</button></div>
    </section>
    <section className="pad stack g16 col7" style={{ background: "var(--low)" }}>
      <div><h2 className="h-md">Postupak računa</h2><p className="b-sm muted m0">Formule i račun sa uvrštenim brojevima — isto ide u PDF.</p></div>
      <Steps steps={calcSteps(ex, C)} />
    </section>
  </div></main>
}

// ===================== PDF =====================
const PDF_PARTS: [keyof PdfParts, string][] = [["header", "Zaglavlje sa imenom na ćirilici"], ["task", "Zadatak, pribor i teorija"], ["table", "Tabela merenja"], ["calc", "Formule i račun sa uvrštenim brojevima"], ["graph", "Grafik preko cele strane (milimetarski)"], ["result", "Konačan rezultat"], ["conclusion", "Zaključak (prazne linije za rukopis)"]]

function DocPages({ preview }: { preview?: boolean }) {
  const { ex, C } = useLab()
  const res = C.result, lm = labelMap(ex), P = ex.pdf, sep = ex.errDisplay === "separate"
  let sec = 0
  const hasE = (c: Column) => c.type === "calc" || (c.err || 0) > 0 || ex.rows.some((r) => (r.v[c.sym]?.e || 0) > 0)
  const off = C.rows.filter((r) => !r.inc).length
  const steps = P.calc ? calcSteps(ex, C) : []
  const g = C.graph
  const page1 = <div className="a4 doc" data-page="1">
    {P.header && <header className="dhead">
      <div><div className="dsub">Лабораторијска вежба из физике</div><h3>{lat2cyr(ex.title)}</h3></div>
      <div className="dname"><div><b>{cyrName(ex)}</b></div><div>{ex.group ? `Група: ${ex.group} · ` : ""}Датум: {fmtDate(ex.date)}</div></div></header>}
    {P.task && (ex.task || ex.equipment || ex.theory || ex.constants.length > 0) && <div className="dsec"><h4>{++sec}. Zadatak, pribor i teorija</h4>
      {ex.task && <p><b>Zadatak:</b> {ex.task}</p>}
      {ex.equipment && <p><b>Pribor:</b> {ex.equipment}</p>}
      {ex.theory && <p>{ex.theory}</p>}
      {ex.constants.length > 0 && <p><b>Konstante:</b> <span className="dmono">{ex.constants.map((k) => `${prettySym(k.sym)} = ${k.err ? "(" + fmtPair(k.val, k.err) + ")" : fmtRaw(k.val)}${k.unit ? " " + k.unit : ""}`).join(";  ")}</span></p>}
    </div>}
    {P.table && <div className="dsec"><h4>{++sec}. Tabela merenja</h4>
      <table className="dt"><thead><tr><th>#</th>{ex.columns.map((c) => { const L = colLabel(c), u = c.unit ? ` (${c.unit})` : ""; return sep && hasE(c) ? <Fragment key={c.sym}><th>{L}{u}</th><th>Δ{L}{u}</th></Fragment> : <th key={c.sym}>{L}{hasE(c) ? ` ± Δ${L}` : ""}{u}</th> })}</tr></thead>
        <tbody>{C.rows.map((r, i) => r.inc && <tr key={i}><td>{i + 1}</td>{ex.columns.map((c) => {
          const cc = r.cells[c.sym] || {}
          let v = "—", e = ""
          if (cc.err) v = "!"
          else if (cc.v != null) {
            if (c.type === "calc") { const rr = roundPM(cc.v, cc.e, ex.twoDigits); if (rr.n) return <td key={c.sym} colSpan={sep && hasE(c) ? 2 : 1}>{rr.text}</td>; v = rr.txtV; e = rr.e > 0 ? rr.txtE : "" }
            else { const pp = fmtPair(cc.v, cc.e ?? null).split(" ± "); v = pp[0]; e = pp[1] || "" }
          }
          return sep && hasE(c) ? <Fragment key={c.sym}><td>{v}</td><td>{e}</td></Fragment> : <td key={c.sym}>{v}{e && hasE(c) ? " ± " + e : ""}</td>
        })}</tr>)}</tbody></table>
      {off > 0 && <div className="dnote">Izostavljeno {off} {off === 1 ? "merenje" : "merenja"} (grube greške).</div>}
    </div>}
    {steps.length > 0 && <div className="dsec"><h4>{++sec}. Formule i račun</h4><Steps steps={steps} doc /></div>}
    {P.result && !res.empty && <div className="dsec"><h4>{++sec}. Konačan rezultat</h4><div className="dres">
      <div className="dresval">{res.mode === "rows" ? res.items!.map((o) => <div key={o.i}>red {o.i + 1}: {res.label} = {pmText(o.r)} {res.unit}</div>) : `${resultText(res)}, δ${res.label || prettySym(res.sym || "")} = ${fmtPct(res.rel)}`}</div>
      {res.known && <div className={`dagree ${res.known.agree ? "c-success" : "c-error"}`}>{res.known.agree ? "Slaže se sa" : "Odstupa od"} {lm[res.sym || ""] || prettySym(res.sym || "")}₀ = {fmtRaw(res.known.v)} {res.unit}</div>}
    </div></div>}
    {P.conclusion && <div className="dsec"><h4>{++sec}. Zaključak</h4>{ex.conclusion && <div className="hand">{ex.conclusion}</div>}<div className="lines">{Array.from({ length: ex.conclusion ? 2 : 5 }, (_, i) => <div key={i} />)}</div></div>}
    {!Object.values(P).some(Boolean) && <p className="muted">Izaberi bar jedan deo izveštaja.</p>}
  </div>
  let page2: ReactNode = null
  if (P.graph && g.ok) {
    const s = graphSVG(ex, g, "paper"), xu = unitOf(ex, ex.graph.x), yu = unitOf(ex, ex.graph.y)
    const dX = decFor(g.paper!.X.unit / 10), dY = decFor(g.paper!.Y.unit / 10)
    page2 = <div className="a4 doc" data-page="2">
      <div className="dgraphhead"><h4>Grafik: zavisnost {lm[ex.graph.y]} od {lm[ex.graph.x]}</h4><span>{P.header ? cyrName(ex) + " · " : ""}{ex.title}</span></div>
      <div className="dgraph"><svg xmlns="http://www.w3.org/2000/svg" viewBox={s.viewBox} width={`${s.width}mm`} height={`${s.height}mm`} role="img" aria-label={s.label} dangerouslySetInnerHTML={{ __html: s.inner }} /></div>
      <div className="dcalc" style={{ marginTop: 8 }}>
        <div>Razmera: x: 1 cm = {fmtSig(g.paper!.X.unit, 3)}{xu ? " " + xu : ""};  y: 1 cm = {fmtSig(g.paper!.Y.unit, 3)}{yu ? " " + yu : ""}</div>
        <div>A({fmtNum(g.A!.x, dX)}; {fmtNum(g.A!.y, dY)}),  B({fmtNum(g.B!.x, dX)}; {fmtNum(g.B!.y, dY)})  →  k = {pmText(roundPM(g.k, g.dk, ex.twoDigits))} {slopeUnit(yu, xu)}</div>
      </div></div>
  }
  return <>
    {preview && <span className="pagelabel" id="pl-1">Strana 1</span>}
    {page1}
    {page2 && <>{preview && <span className="pagelabel" id="pl-2" style={{ marginTop: 12 }}>Strana 2</span>}{page2}</>}
  </>
}

export function PdfView() {
  const { ex, C, edit, go } = useLab()
  const res = C.result, rt = rating(res.rel)
  const previewRef = useRef<HTMLDivElement>(null)
  const [printRoot, setPrintRoot] = useState<HTMLElement | null>(null)
  const pages = 1 + (ex.pdf.graph && C.graph.ok ? 1 : 0)
  useEffect(() => {
    const el = document.createElement("div"); el.id = "print-root"; document.body.appendChild(el); setPrintRoot(el)
    return () => { el.remove() }
  }, [])
  useLayoutEffect(() => {
    const pv = previewRef.current; if (!pv) return
    const fit = () => { const z = Math.min(1, (pv.clientWidth - 4) / 796); pv.querySelectorAll<HTMLElement>(".a4").forEach((a) => { a.style.zoom = String(z) }) }
    fit()
    const ro = new ResizeObserver(fit); ro.observe(pv)
    return () => ro.disconnect()
  })
  const print = () => {
    const old = document.title
    document.title = fileBase(ex.title)
    setTimeout(() => { window.print(); document.title = old }, 50)
  }
  return <main className="page"><div className="split">
    <section className="stack divy col4 sidepane">
      <div className="pad stack g8">
        <div className="row between g8" style={{ alignItems: "baseline" }}><h2 className="h-md">Konačan rezultat</h2><span className={`l-sm ${rt.cls}`}>{isFinite(res.rel) ? `${rt.label} · ${fmtPct(res.rel)}` : ""}</span></div>
        <div className="note"><div className="m-md c-primary" style={{ fontWeight: 700 }}>{res.empty ? "—" : res.mode === "rows" ? "Rezultat po redovima" : resultText(res)}</div>
          {res.known && <div className={`b-sm ${res.known.agree ? "c-success" : "c-error"}`} style={{ fontWeight: 700 }}>{res.known.agree ? "Slaže se" : "Ne slaže se"} sa poznatom vrednošću {fmtRaw(res.known.v)} {res.unit}</div>}</div>
        <button className="link" onClick={() => go("rezultat")}>Promeni izvor rezultata →</button>
      </div>
      <div className="pad stack g12">
        <div><h2 className="h-md">Delovi za PDF (A4)</h2><p className="b-sm muted m0">Zaglavlje sa imenom je na ćirilici, a tabela, formule i oznake na latinici.</p></div>
        <div className="stack g8">{PDF_PARTS.map(([k, l], i) => <label key={k} className="check"><input type="checkbox" checked={ex.pdf[k]} onChange={(e) => { const v = e.target.checked; edit((x) => { x.pdf[k] = v }) }} /><span className="b-md">{i + 1}. {l}{k === "header" ? ` (${cyrName(ex) || "—"})` : ""}</span></label>)}</div>
        <div className="stack g8" style={{ paddingTop: 8 }}>
          <button className="btn pri lg" style={{ width: "100%" }} onClick={print}><FileText className="ico" /> Preuzmi PDF (A4)</button>
          <p className="b-sm muted m0">Otvara se prozor za štampu: kao odredište izaberi <b>„Sačuvaj kao PDF“</b> (Save as PDF), papir A4, podrazumevane margine.</p>
        </div>
      </div>
    </section>
    <section className="desk col8">
      <div className="row between" style={{ width: "100%" }}><span className="l-sm muted">Pregled A4 dokumenta ({pages} {pages === 1 ? "strana" : "strane"})</span>
        {pages > 1 && <div className="row g4"><button className="btn" onClick={() => document.getElementById("pl-1")?.scrollIntoView({ behavior: "smooth" })}>Strana 1</button><button className="btn" onClick={() => document.getElementById("pl-2")?.scrollIntoView({ behavior: "smooth" })}>Strana 2 (Grafik)</button></div>}</div>
      <div className="sheetwrap" ref={previewRef}><DocPages preview /></div>
    </section>
    {printRoot && createPortal(<DocPages />, printRoot)}
  </div></main>
}
