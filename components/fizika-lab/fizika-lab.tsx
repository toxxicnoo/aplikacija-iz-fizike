"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ArrowLeft, Calculator, ChartLine, Copy, Download, FileText, FlaskConical, FolderOpen, Info, Pencil, Plus, Table2, Trash2, Undo2 } from "lucide-react"
import {
  EXAMPLES, blankExercise, colLabel, compute, cyrName, fileBase, fmtDate, fmtPct, fmtStamp, getAst, labelMap, migrate, prettyAst, prettySym, rating,
  type Computed, type Exercise, type Store,
} from "@/lib/fizika"
import { DetailsView, GraphView, PdfView, ResultView, TableView } from "./views"

// ---------- Kontekst ----------
export type View = "detalji" | "tabela" | "grafik" | "rezultat" | "pdf"
export type ModalSpec = { title: string; body: ReactNode; okLabel?: string; onOk: (vals: Record<string, string>) => boolean | void; extra?: (close: () => void) => ReactNode }
type Lab = {
  ex: Exercise; C: Computed
  /** Izmena vežbe; `key` spaja uzastopne izmene istog polja u jedan korak za opoziv. */
  edit: (fn: (ex: Exercise) => void, key?: string) => void
  go: (v: View) => void; toast: (msg: string) => void; modal: (m: ModalSpec | null) => void
}
const LabCtx = createContext<Lab | null>(null)
export const useLab = () => useContext(LabCtx)!

const KEY = "fizikalab.v1"
const OLD_KEY = "fizikalab.react.v1"

function loadStore(): Store {
  let store: Store | null = null
  try { const s = localStorage.getItem(KEY); if (s) store = JSON.parse(s) } catch { store = null }
  if (!store || !Array.isArray(store.exercises)) {
    store = { exercises: [], profile: { name: "", group: "" } }
    // podaci iz ranije React verzije
    try { const old = localStorage.getItem(OLD_KEY); if (old) { const list = JSON.parse(old); if (Array.isArray(list)) store.exercises = list.map(migrate) } } catch { /* ignoriši */ }
    if (!store.exercises.length) store.exercises.push(EXAMPLES[0].make({ name: "Jelena Nikolić", group: "III-2" }))
  }
  store.exercises = store.exercises.map(migrate)
  store.profile = { name: store.profile?.name || "", group: store.profile?.group || "" }
  return store
}

export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob); a.download = name
  document.body.appendChild(a); a.click()
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000)
}

export function FizikaLab() {
  const [store, setStore] = useState<Store | null>(null)
  const [curId, setCurId] = useState<string | null>(null)
  const [view, setView] = useState<View>("tabela")
  const [toastMsg, setToastMsg] = useState("")
  const [modalSpec, setModalSpec] = useState<ModalSpec | null>(null)
  const [undoCount, setUndoCount] = useState(0)
  const undo = useRef<{ stack: string[]; lastKey?: string }>({ stack: [] })
  const fileRef = useRef<HTMLInputElement>(null)
  const storeRef = useRef<Store | null>(null)
  storeRef.current = store

  useEffect(() => { setStore(loadStore()) }, [])
  useEffect(() => {
    if (!store) return
    const t = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(store)) } catch { setToastMsg("Čuvanje u pregledaču nije uspelo — sačuvaj vežbu kao fajl.") } }, 250)
    return () => clearTimeout(t)
  }, [store])
  useEffect(() => {
    const flush = () => { if (storeRef.current) try { localStorage.setItem(KEY, JSON.stringify(storeRef.current)) } catch { /* */ } }
    window.addEventListener("beforeunload", flush)
    return () => window.removeEventListener("beforeunload", flush)
  }, [])
  useEffect(() => { if (!toastMsg) return; const t = setTimeout(() => setToastMsg(""), 2600); return () => clearTimeout(t) }, [toastMsg])

  const ex = store && curId ? store.exercises.find((e) => e.id === curId) ?? null : null
  const C = useMemo(() => (ex ? compute(ex) : null), [ex])

  const replace = useCallback((next: Exercise) => setStore((s) => s && { ...s, exercises: s.exercises.map((e) => (e.id === next.id ? next : e)) }), [])
  // Poslednje stanje vežbe: izmene u istom trenutku (npr. upis ćelije + novi red na Enter) nadovezuju se jedna na drugu.
  const exRef = useRef<Exercise | null>(null)
  exRef.current = ex
  const edit = useCallback((fn: (ex: Exercise) => void, key?: string) => {
    const base = exRef.current
    if (!base) return
    const u = undo.current
    if (!key || key !== u.lastKey) { u.stack.push(JSON.stringify(base)); if (u.stack.length > 80) u.stack.shift(); setUndoCount(u.stack.length) }
    u.lastKey = key
    const next = structuredClone(base)
    fn(next)
    next.updated = Date.now()
    exRef.current = next
    replace(next)
  }, [replace])
  const doUndo = useCallback(() => {
    const u = undo.current
    const prev = u.stack.pop(); u.lastKey = undefined; setUndoCount(u.stack.length)
    if (!prev) { setToastMsg("Nema izmena za opoziv."); return }
    const restored = JSON.parse(prev); exRef.current = restored
    replace(restored); setToastMsg("Poslednja izmena je opozvana.")
  }, [replace])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "z" || !ex || modalSpec) return
      const t = e.target as HTMLElement
      if (t.matches("input[type=text],input:not([type]),textarea") && undo.current.lastKey) return // nativni opoziv u polju koje se upravo kuca
      e.preventDefault(); doUndo()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [ex, modalSpec, doUndo])

  const openEx = (id: string, v: View = "tabela") => { undo.current = { stack: [] }; setUndoCount(0); setCurId(id); setView(v); window.scrollTo(0, 0) }
  const addEx = (e: Exercise, v: View = "detalji") => { setStore((s) => s && { ...s, exercises: [...s.exercises, e] }); openEx(e.id, v) }

  const saveFile = () => {
    if (!ex) return
    downloadBlob(new Blob([JSON.stringify({ app: "FizikaLab", version: 1, exercise: ex }, null, 2)], { type: "application/json" }), fileBase(ex.title) + ".fizlab.json")
    setToastMsg("Vežba je sačuvana kao fajl.")
  }
  const openFile = async (file?: File) => {
    if (!file || !store) return
    try {
      const data = JSON.parse(await file.text())
      const list = data.exercise ? [data.exercise] : Array.isArray(data.exercises) ? data.exercises : Array.isArray(data) ? data : data.columns ? [data] : []
      if (!list.length) throw new Error()
      const imported: Exercise[] = list.map((raw: unknown) => { const e = migrate(raw); if (store.exercises.some((x) => x.id === e.id)) e.id = crypto.randomUUID(); e.updated = Date.now(); return e })
      setStore((s) => s && { ...s, exercises: [...s.exercises, ...imported] })
      setToastMsg(`Učitano: ${imported.length === 1 ? imported[0].title : imported.length + " vežbi"}`)
      if (imported.length === 1) openEx(imported[0].id)
    } catch { setToastMsg("Fajl nije prepoznat kao FizikaLab vežba.") }
    if (fileRef.current) fileRef.current.value = ""
  }

  if (!store) return <div className="boot">FizikaLab se učitava…</div>

  const common = <>
    <input ref={fileRef} type="file" hidden accept=".json,.fizlab,application/json" onChange={(e) => void openFile(e.target.files?.[0])} />
    {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    {modalSpec && <Modal spec={modalSpec} close={() => setModalSpec(null)} />}
  </>

  if (!ex || !C) return <>
    <Home store={store} setStore={setStore} onOpen={openEx} onAdd={addEx} onOpenFile={() => fileRef.current?.click()} toast={setToastMsg} modal={setModalSpec} />
    {common}
  </>

  const lab: Lab = { ex, C, edit, go: (v) => { setView(v); window.scrollTo(0, 0) }, toast: setToastMsg, modal: setModalSpec }
  return <LabCtx.Provider value={lab}>
    <Shell view={view} undoCount={undoCount} onUndo={doUndo} onHome={() => {
      setStore((s) => s && { ...s, profile: { name: ex.student || s.profile.name, group: ex.group || s.profile.group } })
      setCurId(null)
    }} onSave={saveFile} />
    {common}
  </LabCtx.Provider>
}

// ---------- Ljuska sa tabovima ----------
const TABS: { id: View; label: string; Icon: typeof FileText }[] = [
  { id: "detalji", label: "Detalji", Icon: FileText }, { id: "tabela", label: "Tabela", Icon: Table2 }, { id: "grafik", label: "Grafik", Icon: ChartLine },
  { id: "rezultat", label: "Rezultat", Icon: Calculator }, { id: "pdf", label: "PDF", Icon: FileText },
]
function Shell({ view, undoCount, onUndo, onHome, onSave }: { view: View; undoCount: number; onUndo: () => void; onHome: () => void; onSave: () => void }) {
  const { ex, go } = useLab()
  return <>
    <header className="topbar"><div className="wrap">
      <div className="row g12" style={{ padding: "8px 0", minWidth: 0 }}>
        <button className="btn icon" aria-label="Nazad na početni ekran" title="Nazad na početni ekran" onClick={onHome}><ArrowLeft className="ico" /></button>
        <div style={{ minWidth: 0 }}>
          <div className="row g8" style={{ alignItems: "baseline" }}><h1 className="h-md ellipsis" style={{ maxWidth: 420 }}>{ex.title}</h1><span className="b-sm muted">· Sačuvano</span></div>
          <p className="b-sm muted m0">{ex.student || "Unesi ime u Detaljima"}{ex.student ? ` (${cyrName(ex)})` : ""}{ex.group ? ` · Grupa ${ex.group}` : ""} · {fmtDate(ex.date)}</p>
        </div>
      </div>
      <nav className="tabs" aria-label="Faze vežbe">
        {TABS.map(({ id, label, Icon }) => <button key={id} className={`tab ${view === id ? "on" : ""}`} aria-current={view === id ? "page" : undefined} onClick={() => go(id)}><Icon className="ico s16" /><span className="tl">{label}</span></button>)}
      </nav>
      <div className="row g8" style={{ padding: "8px 0" }}>
        <button className="btn icon" aria-label="Opozovi poslednju izmenu" title="Opozovi (Ctrl+Z)" onClick={onUndo} disabled={!undoCount}><Undo2 className="ico" /></button>
        <button className="btn sec" onClick={onSave}><Download className="ico s16" /> Sačuvaj kao fajl</button>
      </div>
    </div></header>
    {view === "detalji" && <DetailsView />}
    {view === "tabela" && <TableView />}
    {view === "grafik" && <GraphView />}
    {view === "rezultat" && <ResultView />}
    {view === "pdf" && <PdfView />}
  </>
}

// ---------- Početni ekran ----------
function Home({ store, setStore, onOpen, onAdd, onOpenFile, toast, modal }: {
  store: Store; setStore: (fn: (s: Store | null) => Store | null) => void; onOpen: (id: string) => void; onAdd: (e: Exercise) => void
  onOpenFile: () => void; toast: (m: string) => void; modal: (m: ModalSpec | null) => void
}) {
  const list = [...store.exercises].sort((a, b) => b.updated - a.updated)
  const formulaOf = (e: Exercise) => {
    if (e.result.mode === "slope") { const A = getAst(e.result.slopeFormula || "k"); return `${prettySym(e.result.slopeSym)} = ${A.ast ? prettyAst(A.ast, labelMap(e)) : "k"}` }
    const c = e.columns.find((c) => c.sym === e.result.col) || e.columns.find((c) => c.type === "calc")
    const A = c?.type === "calc" ? getAst(c.formula || "") : null
    return c && A?.ast ? `${colLabel(c)} = ${prettyAst(A.ast, labelMap(e))}` : "—"
  }
  const update = (fn: (list: Exercise[]) => Exercise[]) => setStore((s) => s && { ...s, exercises: fn(s.exercises) })
  const n = list.length
  return <>
    <header className="topbar"><div className="wrap">
      <div className="brand"><div className="logo"><FlaskConical className="ico" /></div>
        <div className="row g12" style={{ alignItems: "baseline" }}><h1 className="h-md">FizikaLab</h1><span className="b-sm muted">Obrada laboratorijskih merenja</span></div></div>
      <div className="row g12">
        <span className="saved b-sm muted"><span className="dot" />Sačuvano lokalno u ovom pregledaču</span>
        <button className="btn sec lg" onClick={onOpenFile}><FolderOpen className="ico" /> Otvori fajl</button>
        <button className="btn pri lg" onClick={() => onAdd(blankExercise(store.profile))}><Plus className="ico" /> Nova vežba</button>
      </div>
    </div></header>
    <main className="wrap home">
      <section className="stack g12">
        <div className="row between g12" style={{ alignItems: "baseline" }}>
          <div><h2 className="h-lg">Moje vežbe</h2><p className="b-sm muted m0">Sačuvane vežbe u pregledaču. Za prenos na drugi uređaj koristi „Sačuvaj kao fajl“.</p></div>
          <span className="m-sm muted">{n} {n === 1 ? "vežba" : n > 1 && n < 5 ? "vežbe" : "vežbi"}</span>
        </div>
        <div className="panel" style={{ overflow: "hidden" }}>
          {n ? <div className="scroll"><table className="list"><thead><tr><th>Naziv vežbe</th><th>Formula</th><th>Izmena</th><th>Ocena</th><th>Akcije</th></tr></thead><tbody>
            {list.map((e) => {
              const res = compute(e).result, rt = rating(res.rel)
              return <tr key={e.id}>
                <td><div className="t-sm">{e.title}</div><div className="b-sm muted">{e.student || "Bez imena"}{e.group ? ` · Grupa ${e.group}` : ""} · {e.rows.length} {e.rows.length % 10 === 1 && e.rows.length !== 11 ? "merenje" : "merenja"}</div></td>
                <td className="m-sm" style={{ maxWidth: 260 }}>{formulaOf(e)}</td>
                <td className="m-sm muted">{fmtStamp(e.updated)}</td>
                <td className={`l-sm ${rt.cls}`}>{isFinite(res.rel) ? `${rt.short} · ${fmtPct(res.rel)}` : <span className="muted">—</span>}</td>
                <td><div className="row g4" style={{ justifyContent: "flex-end" }}>
                  <button className="btn pri" onClick={() => onOpen(e.id)}>Otvori</button>
                  <button className="btn icon" title="Kopiraj vežbu" aria-label="Kopiraj vežbu" onClick={() => { const c = structuredClone(e); c.id = crypto.randomUUID(); c.title += " (kopija)"; c.updated = Date.now(); update((l) => [...l, c]); toast("Vežba je kopirana.") }}><Copy className="ico s16" /></button>
                  <button className="btn icon" title="Preimenuj vežbu" aria-label="Preimenuj vežbu" onClick={() => modal({ title: "Preimenuj vežbu", body: <div><label className="lab" htmlFor="m-title">Naziv</label><input id="m-title" className="field" name="t" defaultValue={e.title} /></div>, onOk: (v) => { if (!v.t.trim()) return false; update((l) => l.map((x) => (x.id === e.id ? { ...x, title: v.t.trim(), updated: Date.now() } : x))) } })}><Pencil className="ico s16" /></button>
                  <button className="btn icon danger" title="Obriši vežbu" aria-label="Obriši vežbu" onClick={() => modal({ title: "Obriši vežbu", okLabel: "Obriši", body: <p className="b-md m0">Obrisati „<b>{e.title}</b>“? Ovo se ne može opozvati. Ako želiš da je sačuvaš, prvo je otvori i izaberi „Sačuvaj kao fajl“.</p>, onOk: () => { update((l) => l.filter((x) => x.id !== e.id)); toast("Vežba je obrisana.") } })}><Trash2 className="ico s16" /></button>
                </div></td>
              </tr>
            })}
          </tbody></table></div>
            : <div className="empty"><div className="t-md" style={{ color: "var(--on-surface)" }}>Još nema vežbi</div><p className="b-md">Napravi novu vežbu ili kopiraj jedan od primera desno.</p><button className="btn pri" onClick={() => onAdd(blankExercise(store.profile))}><Plus className="ico s16" /> Nova vežba</button></div>}
        </div>
        <div className="note b-sm muted row g8"><Info className="ico s16" /><span>Tok rada: <b>Detalji</b> → <b>Tabela</b> (merenja i formule) → <b>Grafik</b> (milimetarski papir) → <b>Rezultat</b> → <b>PDF</b> (A4 izveštaj spreman za štampu).</span></div>
      </section>
      <aside className="stack g12">
        <div><h2 className="h-lg">Primeri</h2><p className="b-sm muted m0">Kopiraj gotovu vežbu 2, 3 ili 4 i prilagodi je svojim merenjima.</p></div>
        <div className="panel divy">
          {EXAMPLES.map((E) => { const e = E.make({}); return <div key={E.key} className="pad16 stack g4">
            <div className="row between g8"><span className="t-sm">{e.title.replace(/ \(.*\)$/, "")}</span><span className="b-sm muted">{E.area}</span></div>
            <p className="m-sm muted m0">{formulaOf(e)}</p>
            <div style={{ paddingTop: 4 }}><button className="link" onClick={() => { const c = E.make(store.profile); c.title += " (kopija)"; onAdd(c); toast("Primer je kopiran — prilagodi ga svojim merenjima.") }}><Copy className="ico s14" /> Kopiraj i prilagodi</button></div>
          </div> })}
        </div>
      </aside>
    </main>
  </>
}

// ---------- Dijalog ----------
function Modal({ spec, close }: { spec: ModalSpec; close: () => void }) {
  const formRef = useRef<HTMLFormElement>(null)
  const ok = () => {
    const fd = new FormData(formRef.current!)
    const vals: Record<string, string> = {}
    fd.forEach((v, k) => { vals[k] = String(v) })
    if (spec.onOk(vals) !== false) close()
  }
  useEffect(() => { setTimeout(() => formRef.current?.querySelector<HTMLElement>("input,textarea,select")?.focus(), 30) }, [])
  return <div className="scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) close() }} onKeyDown={(e) => { if (e.key === "Escape") close() }}>
    <div className="modal" role="dialog" aria-modal="true" aria-label={spec.title}>
      <header><h3 className="h-md">{spec.title}</h3></header>
      <form ref={formRef} className="body" onSubmit={(e) => { e.preventDefault(); ok() }}>{spec.body}<button type="submit" hidden /></form>
      <footer>{spec.extra?.(close)}<span className="grow" /><button className="btn" type="button" onClick={close}>Otkaži</button><button className="btn pri" type="button" onClick={ok}>{spec.okLabel || "Sačuvaj"}</button></footer>
    </div>
  </div>
}
