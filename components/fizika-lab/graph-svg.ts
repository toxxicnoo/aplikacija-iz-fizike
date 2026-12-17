import { decFor, fmtNum, labelMap, unitOf, type Exercise, type GraphData } from "@/lib/fizika"

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

/** Margine grafika u mm (zajedničke za crtanje i prevlačenje tačaka). */
export const MARGIN = { screen: { L: 17, T: 6, R: 6, B: 14 }, paper: { L: 16, T: 6, R: 6, B: 14 } }

/**
 * Milimetarski grafik kao SVG (jedinice = mm).
 * kind "screen": 24×14 cm, sa ručkama za A i B; kind "paper": 16×21 cm u pravoj veličini za A4.
 */
export function graphSVG(ex: Exercise, g: GraphData, kind: "screen" | "paper") {
  const S = kind === "paper" ? g.paper! : g.screen!
  const M = MARGIN[kind]
  const W = S.X.cm * 10, H = S.Y.cm * 10
  const VW = M.L + W + M.R, VH = M.T + H + M.B
  const X = (x: number) => M.L + ((x - S.X.start) / S.X.unit) * 10
  const Y = (y: number) => M.T + H - ((y - S.Y.start) / S.Y.unit) * 10
  const lm = labelMap(ex)
  const xL = lm[ex.graph.x], yL = lm[ex.graph.y], xu = unitOf(ex, ex.graph.x), yu = unitOf(ex, ex.graph.y)
  const fs = kind === "paper" ? 3 : 3.4
  const decX = decFor(S.X.unit * 2), decY = decFor(S.Y.unit * 2)
  const mono = 'font-family="Source Code Pro, monospace"', sans = 'font-family="PT Sans, sans-serif"'

  let grid = ""
  const gl = (i: number) => (i % 10 === 0 ? ["#9FB0BA", 0.28] : i % 5 === 0 ? ["#BFC8CC", 0.16] : ["#D5DEE6", 0.07])
  for (let i = 0; i <= W; i++) { const [c, w] = gl(i); grid += `<line x1="${M.L + i}" y1="${M.T}" x2="${M.L + i}" y2="${M.T + H}" stroke="${c}" stroke-width="${w}"/>` }
  for (let i = 0; i <= H; i++) { const [c, w] = gl(i); grid += `<line x1="${M.L}" y1="${M.T + H - i}" x2="${M.L + W}" y2="${M.T + H - i}" stroke="${c}" stroke-width="${w}"/>` }

  let ticks = ""
  for (let c = 0; c <= S.X.cm; c += 2) ticks += `<text x="${M.L + c * 10}" y="${M.T + H + 5}" font-size="${fs}" text-anchor="middle" fill="#40484B" ${mono}>${fmtNum(S.X.start + c * S.X.unit, decX)}</text>`
  for (let c = 0; c <= S.Y.cm; c += 2) ticks += `<text x="${M.L - 1.5}" y="${M.T + H - c * 10 + fs * 0.35}" font-size="${fs}" text-anchor="end" fill="#40484B" ${mono}>${fmtNum(S.Y.start + c * S.Y.unit, decY)}</text>`

  const axX = S.Y.start <= 0 && S.Y.start + S.Y.cm * S.Y.unit >= 0 ? Y(0) : M.T + H
  const axY = S.X.start <= 0 && S.X.start + S.X.cm * S.X.unit >= 0 ? X(0) : M.L
  const axes = `<line x1="${M.L}" y1="${axX}" x2="${M.L + W + 3}" y2="${axX}" stroke="#0B1C30" stroke-width="0.45"/><path d="M${M.L + W + 4} ${axX} l-2.2 -1 v2z" fill="#0B1C30"/>
    <line x1="${axY}" y1="${M.T + H}" x2="${axY}" y2="${M.T - 3}" stroke="#0B1C30" stroke-width="0.45"/><path d="M${axY} ${M.T - 4} l-1 2.2 h2z" fill="#0B1C30"/>
    <text x="${M.L + W}" y="${M.T + H + 10.5}" font-size="${fs + 0.6}" font-weight="700" text-anchor="end" fill="#0B1C30" ${sans}>${esc(xL)}${xu ? ` (${esc(xu)})` : ""}</text>
    <text x="${M.L + 2}" y="${M.T + 1}" font-size="${fs + 0.6}" font-weight="700" fill="#0B1C30" ${sans} dominant-baseline="hanging">${esc(yL)}${yu ? ` (${esc(yu)})` : ""}</text>`

  // prava kroz A i B, odsečena na oblast grafika
  const k = g.k!, b = g.b!
  const xa = S.X.start, xb = S.X.start + S.X.cm * S.X.unit, ya = S.Y.start, yb = S.Y.start + S.Y.cm * S.Y.unit
  const segs: [number, number][] = []
  for (const x of [xa, xb]) { const y = k * x + b; if (y >= ya - 1e-12 && y <= yb + 1e-12) segs.push([x, y]) }
  if (k !== 0) for (const y of [ya, yb]) { const x = (y - b) / k; if (x >= xa - 1e-12 && x <= xb + 1e-12) segs.push([x, y]) }
  segs.sort((p, q) => p[0] - q[0])
  const line = segs.length >= 2 ? `<line x1="${X(segs[0][0])}" y1="${Y(segs[0][1])}" x2="${X(segs[segs.length - 1][0])}" y2="${Y(segs[segs.length - 1][1])}" stroke="#004352" stroke-width="0.6"/>` : ""

  const pts = g.pts.map((p) => {
    const cx = X(p.x), cy = Y(p.y), col = p.out ? "#BA1A1A" : "#0B1C30"
    const dy = (p.ey / S.Y.unit) * 10, dx = (p.ex / S.X.unit) * 10
    let s = ""
    if (dy > 0.3) s += `<line x1="${cx}" y1="${cy - dy}" x2="${cx}" y2="${cy + dy}" stroke="${col}" stroke-width="0.3"/><line x1="${cx - 1.2}" y1="${cy - dy}" x2="${cx + 1.2}" y2="${cy - dy}" stroke="${col}" stroke-width="0.3"/><line x1="${cx - 1.2}" y1="${cy + dy}" x2="${cx + 1.2}" y2="${cy + dy}" stroke="${col}" stroke-width="0.3"/>`
    if (dx > 0.3) s += `<line x1="${cx - dx}" y1="${cy}" x2="${cx + dx}" y2="${cy}" stroke="${col}" stroke-width="0.3"/><line x1="${cx - dx}" y1="${cy - 1.2}" x2="${cx - dx}" y2="${cy + 1.2}" stroke="${col}" stroke-width="0.3"/><line x1="${cx + dx}" y1="${cy - 1.2}" x2="${cx + dx}" y2="${cy + 1.2}" stroke="${col}" stroke-width="0.3"/>`
    s += p.out
      ? `<circle cx="${cx}" cy="${cy}" r="1.25" fill="#FFDAD5" stroke="#BA1A1A" stroke-width="0.5"><title>Red ${p.i + 1}: van prave</title></circle>`
      : `<circle cx="${cx}" cy="${cy}" r="1.1" fill="#fff" stroke="#004352" stroke-width="0.5"><title>Red ${p.i + 1}</title></circle>`
    return s
  }).join("")

  const dX = decFor(g.paper!.X.unit / 10), dY = decFor(g.paper!.Y.unit / 10)
  const ab = (["A", "B"] as const).map((n) => {
    const P = g[n]!, cx = X(P.x), cy = Y(P.y)
    const tx = fmtNum(P.x, dX), ty = fmtNum(P.y, dY), right = n === "A"
    return `<g>
      <line x1="${cx}" y1="${cy}" x2="${cx}" y2="${axX}" stroke="#855300" stroke-width="0.35" stroke-dasharray="1.6 1.2"/>
      <line x1="${axY}" y1="${cy}" x2="${cx}" y2="${cy}" stroke="#855300" stroke-width="0.35" stroke-dasharray="1.6 1.2"/>
      <rect x="${cx - tx.length * fs * 0.32 - 0.8}" y="${axX - fs - 1.6}" width="${tx.length * fs * 0.64 + 1.6}" height="${fs + 1}" fill="#fff" opacity=".92"/>
      <text x="${cx}" y="${axX - 1.5}" font-size="${fs * 0.9}" font-weight="700" text-anchor="middle" fill="#855300" ${mono}>${tx}</text>
      <rect x="${axY + 0.8}" y="${cy - fs - 0.6}" width="${ty.length * fs * 0.62 + 1.6}" height="${fs + 1}" fill="#fff" opacity=".92"/>
      <text x="${axY + 1.6}" y="${cy - 1}" font-size="${fs * 0.9}" font-weight="700" fill="#855300" ${mono}>${ty}</text>
      <path d="M${cx} ${cy - 2} l2 2 -2 2 -2 -2z" fill="#855300" stroke="#fff" stroke-width="0.45"/>
      <text x="${right ? cx + 2.8 : cx - 2.8}" y="${right ? cy + 5 : cy - 3}" text-anchor="${right ? "start" : "end"}" font-size="${fs + 0.2}" font-weight="700" fill="#855300" ${sans}>${n}(${tx}; ${ty})</text>
      ${kind === "screen" ? `<circle class="handle" data-h="${n}" cx="${cx}" cy="${cy}" r="3.2" fill="transparent"><title>Prevuci tačku ${n}</title></circle>` : ""}</g>`
  }).join("")

  return {
    viewBox: `0 0 ${VW} ${VH}`, width: VW, height: VH,
    inner: `<rect x="0" y="0" width="${VW}" height="${VH}" fill="#fff"/><g>${grid}</g><rect x="${M.L}" y="${M.T}" width="${W}" height="${H}" fill="none" stroke="#70787C" stroke-width="0.3"/>${ticks}${axes}${line}<g>${pts}</g>${ab}`,
    label: `Milimetarski grafik ${yL}(${xL}) sa intervalima greške i tačkama A i B`,
  }
}
