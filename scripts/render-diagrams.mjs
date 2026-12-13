#!/usr/bin/env node
/**
 * Deterministically renders five plain-language mental-model diagrams to notes/*.png
 * for the West Africa Ebola (2014–2015) genomic epidemiology Story Map.
 *
 * Designed as crisp 580px single-column cards (rendered at 2x HiDPI = 1160px) with
 * generous 14–22px typography so every label is legible BOTH inline in the ~340px
 * Story Map narrative rail AND razor-sharp when enlarged in a modal dialog.
 */
import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '/Users/hermantolentino/workspace/digitaltwin-ph/fieldwork-batch/node_modules/playwright/index.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(__dirname);
const NOTES_DIR = join(REPO, 'notes');
mkdirSync(NOTES_DIR, {recursive: true});

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 580px;
    background: #fafaf7;
    color: #0f172a;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .canvas {
    width: 580px;
    padding: 22px 24px 20px;
    background: #fafaf7;
    border: 1.5px solid #cbd5e1;
  }
  .kicker {
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.09em;
    text-transform: uppercase;
    color: #0f5c52;
    margin-bottom: 5px;
  }
  h1 {
    font-size: 22px;
    line-height: 1.2;
    font-weight: 800;
    color: #0f172a;
    margin-bottom: 8px;
  }
  .lead {
    font-size: 14.5px;
    line-height: 1.45;
    color: #334155;
    margin-bottom: 16px;
  }
  .sec-label {
    font-size: 12px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #475569;
    margin-bottom: 8px;
  }
  .footer-note {
    margin-top: 15px;
    padding-top: 10px;
    border-top: 1px solid #cbd5e1;
    font-size: 12px;
    line-height: 1.38;
    color: #475569;
    display: flex;
    justify-content: space-between;
    gap: 10px;
  }
  .pill {
    display: inline-block;
    padding: 2px 9px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 700;
    white-space: nowrap;
  }
  .pill-teal { background: #ccfbf1; color: #115e59; }
  .pill-amber { background: #fef3c7; color: #92400e; }
  .pill-red { background: #fee2e2; color: #991b1b; }
  .pill-blue { background: #dbeafe; color: #1e40af; }
  .pill-slate { background: #e2e8f0; color: #334155; }
`;

function pageHtml(body, extraCss = '') {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><style>${BASE_CSS}\n${extraCss}</style></head>
<body><div class="canvas" id="root">${body}</div></body>
</html>`;
}

// ---------------------------------------------------------------------------
// DIAGRAM 1: Breaking One Big Question into Five Smaller Parts
// ---------------------------------------------------------------------------
const diagram1 = pageHtml(`
  <div class="kicker">Diagram 1 of 5 · Problem Decomposition</div>
  <h1>Breaking One Big Question into Five Auditable Parts</h1>
  <p class="lead">
    Instead of asking one overloaded map to explain 1,610 Ebola genomes, we feed the same <strong>three shared inputs</strong> into <strong>five focused workflows</strong>.
  </p>

  <div class="sec-label">3 Shared Evidence Inputs</div>
  <div class="inputs-row">
    <div class="in-chip">
      <strong>1,610 Genomes</strong>
      <span>Date, district, lab, platform, GP82</span>
    </div>
    <div class="in-chip">
      <strong>21,803 WHO Cases</strong>
      <span>Weekly &amp; total case denominators</span>
    </div>
    <div class="in-chip">
      <strong>63 Polygons</strong>
      <span>GIN · LBR · SLE (geoBoundaries)</span>
    </div>
  </div>

  <div class="down-arrow">▼ &nbsp; Split into 5 focused workflows &nbsp; ▼</div>

  <div class="parts">
    <div class="part">
      <div class="num">1</div>
      <div class="pbody">
        <div class="phead"><strong>Where did surveillance look?</strong> <span class="pill pill-teal">Rate · Rules · Moran</span></div>
        <div class="pans">GIN 9.1%, SLE 7.1%, LBR 2.5%; <strong>10 outbreak districts had 0 genomes</strong> (Boffa 52, Telimele 43).</div>
      </div>
    </div>

    <div class="part">
      <div class="num">2</div>
      <div class="pbody">
        <div class="phead"><strong>Did sequencing keep pace?</strong> <span class="pill pill-blue">Rules · Case series</span></div>
        <div class="pans">Sequencing lagged the 2014 peak; harmonising Ion Torrent spellings reveals 2015 portable MinION in Guinea.</div>
      </div>
    </div>

    <div class="part">
      <div class="num">3</div>
      <div class="pbody">
        <div class="phead"><strong>Biology or surveillance shift?</strong> <span class="pill pill-amber">2×2 · Series · Map</span></div>
        <div class="pans">GP82-V hit <strong>99.6%</strong> in SLE+LBR vs. <strong>67.7%</strong> in GIN (ratio 1.47); ancestral A held on in Guinea.</div>
      </div>
    </div>

    <div class="part">
      <div class="num">4</div>
      <div class="pbody">
        <div class="phead"><strong>What drove sampling &amp; spread?</strong> <span class="pill pill-teal">Poisson &amp; Linear</span></div>
        <div class="pans">Each +100 WHO cases predicted +7.4% more genomes and <strong>+1.47 viral introductions</strong>.</div>
      </div>
    </div>

    <div class="part">
      <div class="num">5</div>
      <div class="pbody">
        <div class="phead"><strong>Why do 18 teams disagree?</strong> <span class="pill pill-slate">Random-effects</span></div>
        <div class="pans">GP82-V split across borders (Q = 28.41), while district completeness varied within countries (I² = 73%–81%).</div>
      </div>
    </div>
  </div>

  <div class="takeaway">
    <strong>Core mental model:</strong> Check the <em>denominator</em> (cases), <em>timeline</em> (when labs arrived), and <em>study differences</em> before reading viral biology off a map.
  </div>
  <div class="footer-note">
    <span>Dudas et al., Nature 2017 (CC BY-SA 4.0)</span>
    <span>geoBoundaries (CC BY 3.0 IGO)</span>
  </div>
`, `
  .inputs-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .in-chip { background: #ffffff; border: 1.5px solid #94a3b8; border-top: 4px solid #0f5c52; border-radius: 8px; padding: 10px 11px; }
  .in-chip strong { display: block; font-size: 14px; color: #0f172a; margin-bottom: 3px; }
  .in-chip span { display: block; font-size: 12.5px; line-height: 1.32; color: #334155; }
  .down-arrow { text-align: center; font-size: 12.5px; font-weight: 800; color: #0f5c52; padding: 10px 0; letter-spacing: 0.03em; }
  .parts { display: flex; flex-direction: column; gap: 8px; }
  .part { display: flex; align-items: flex-start; gap: 11px; background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; }
  .num { flex: 0 0 28px; height: 28px; border-radius: 50%; background: #0f5c52; color: #ffffff; font-size: 14px; font-weight: 800; display: flex; align-items: center; justify-content: center; margin-top: 1px; }
  .pbody { flex: 1; }
  .phead { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 14.5px; color: #0f172a; margin-bottom: 3px; }
  .pans { font-size: 13.5px; line-height: 1.38; color: #334155; }
  .takeaway { margin-top: 13px; background: #f0fdfa; border: 1.5px solid #5eead4; border-radius: 8px; padding: 11px 13px; font-size: 13.5px; line-height: 1.42; color: #115e59; }
`);

// ---------------------------------------------------------------------------
// DIAGRAM 2: The Genomic Surveillance Funnel & Country Coverage Gap
// ---------------------------------------------------------------------------
const diagram2 = pageHtml(`
  <div class="kicker">Diagram 2 of 5 · Workflow 1 Denominators</div>
  <h1>The Surveillance Funnel: 21,803 Cases to 1,368 Mapped Genomes</h1>
  <p class="lead">
    Every step from reported illness to a district-placed genome drops cases unevenly across countries and districts.
  </p>

  <div class="stage s1">
    <div class="snum">21,803</div>
    <div>
      <div class="stitle">Cumulative WHO Ebola Cases</div>
      <div class="ssub">56 affected districts (7 Guinean prefectures had 0 WHO cases)</div>
    </div>
  </div>
  <div class="drop">↓ &nbsp; <strong>92.6% never sequenced</strong> (20,193 cases)</div>

  <div class="stage s2">
    <div class="snum">1,610</div>
    <div>
      <div class="stitle">Sequenced Makona Genomes</div>
      <div class="ssub">18 teams: SLE 1,031 · GIN 368 · LBR 209 · unknown 2</div>
    </div>
  </div>
  <div class="drop">↓ &nbsp; <strong>242 lack one district</strong> (224 blank + 18 unsplit <em>WesternArea</em>)</div>

  <div class="stage s3">
    <div class="snum">1,368</div>
    <div>
      <div class="stitle">District-Placed Genomes (6.3% of WHO cases)</div>
      <div class="ssub">Mapped to 46 districts — <strong>10 outbreak districts have 0 genomes</strong></div>
    </div>
  </div>

  <div class="blind-box">
    <strong>10 zero-genome outbreak districts (149 WHO cases):</strong>
    Guinea: Boffa (52), Telimele (43), Dabola (15), Yomou (12), Pita (8), Mali (5), Tougue (2), Dinguiraye (1) · Liberia: Maryland (7), Grand Gedeh (4).
  </div>

  <div class="sec-label" style="margin-top: 15px;">District-Placed Coverage by Country</div>
  <div class="bars">
    <div class="brow">
      <div class="blbl"><strong>Guinea</strong> <span>365 / 4,006 cases</span></div>
      <div class="btrack"><div class="bfill teal" style="width:91%">9.1%</div></div>
    </div>
    <div class="brow">
      <div class="blbl"><strong>Sierra Leone</strong> <span>863 / 12,233 cases</span></div>
      <div class="btrack"><div class="bfill blue" style="width:71%">7.1%</div></div>
    </div>
    <div class="brow">
      <div class="blbl"><strong>Liberia</strong> <span>140 / 5,564 cases</span></div>
      <div class="btrack"><div class="bfill amber" style="width:25%">2.5%</div></div>
    </div>
  </div>

  <div class="note-amber">
    <strong>3.6× coverage gap:</strong> Liberia had 39% more WHO cases than Guinea (5,564 vs. 4,006) yet 3.6× lower coverage. Global Moran’s I = <strong>−0.067 (p = 0.587)</strong>: gaps tracked lab access, not smooth geography.
  </div>

  <div class="footer-note">
    <span>data/district-summary.csv &amp; makona-1610-genomes.csv</span>
    <span>Dudas et al., Nature 2017</span>
  </div>
`, `
  .stage { display: flex; align-items: center; gap: 14px; border-radius: 9px; padding: 11px 14px; }
  .s1 { background: #f1f5f9; border: 1.5px solid #94a3b8; width: 100%; }
  .s2 { background: #e0f2fe; border: 1.5px solid #38bdf8; width: 93%; margin: 0 auto; }
  .s3 { background: #ccfbf1; border: 1.5px solid #14b8a6; width: 86%; margin: 0 auto; }
  .snum { font-size: 26px; font-weight: 800; min-width: 92px; text-align: right; color: #0f172a; font-variant-numeric: tabular-nums; }
  .stitle { font-size: 15px; font-weight: 800; color: #0f172a; }
  .ssub { font-size: 13px; line-height: 1.35; color: #334155; margin-top: 2px; }
  .drop { text-align: center; font-size: 13px; color: #92400e; background: #fffbeb; border: 1px dashed #f59e0b; border-radius: 6px; padding: 5px 10px; margin: 7px 14px; }
  .blind-box { margin-top: 12px; background: #fef2f2; border: 1.5px solid #fca5a5; border-radius: 8px; padding: 10px 13px; font-size: 13px; line-height: 1.42; color: #7f1d1d; }
  .bars { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 9px; padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
  .blbl { display: flex; justify-content: space-between; font-size: 14px; margin-bottom: 4px; }
  .blbl span { color: #475569; font-variant-numeric: tabular-nums; }
  .btrack { height: 28px; background: #f1f5f9; border-radius: 6px; overflow: hidden; border: 1px solid #cbd5e1; }
  .bfill { height: 100%; display: flex; align-items: center; justify-content: flex-end; padding: 0 10px; font-size: 13.5px; font-weight: 800; color: #ffffff; }
  .bfill.teal { background: #0f5c52; }
  .bfill.blue { background: #1d4ed8; }
  .bfill.amber { background: #b45309; justify-content: flex-start; }
  .note-amber { margin-top: 12px; background: #fffbeb; border: 1.5px solid #fcd34d; border-radius: 8px; padding: 10px 13px; font-size: 13.5px; line-height: 1.42; color: #78350f; }
`);

// ---------------------------------------------------------------------------
// DIAGRAM 3: Biology vs. Where We Looked — GP82 (A82V)
// ---------------------------------------------------------------------------
const quarters = [
  {q: '14-Q1', a: 92.9, v: 7.1, n: 14},
  {q: '14-Q2', a: 26.2, v: 73.8, n: 145},
  {q: '14-Q3', a: 2.0, v: 98.0, n: 408},
  {q: '14-Q4', a: 4.3, v: 95.7, n: 415},
  {q: '15-Q1', a: 3.1, v: 96.9, n: 389},
  {q: '15-Q2', a: 20.7, v: 79.3, n: 164, hl: true},
  {q: '15-Q3', a: 0.0, v: 100.0, n: 68},
  {q: '15-Q4', a: 25.0, v: 75.0, n: 4},
];
const qCols = quarters.map(d => `
  <div class="qcol ${d.hl ? 'qhl' : ''}">
    <div class="qpct">${d.v.toFixed(0)}%</div>
    <div class="qbar">
      <div class="qa" style="height:${d.a}%"></div>
      <div class="qv" style="height:${d.v}%"></div>
    </div>
    <div class="qlbl">${d.q}</div>
    <div class="qn">n=${d.n}</div>
  </div>
`).join('');

const diagram3 = pageHtml(`
  <div class="kicker">Diagram 3 of 5 · Workflow 3 Time × Country</div>
  <h1>Biology vs. Where We Looked: The GP82 (A82V) Sweep</h1>
  <p class="lead">
    A single combined timeline looks like ancestral <strong>GP82-A</strong> suddenly “rebounded” in 2015-Q2 — until we split by country and field platform.
  </p>

  <div class="panel">
    <div class="phead">
      <strong>Quarterly GP82-V Share (1,607 called genomes)</strong>
      <span class="leg"><i class="sw v"></i> GP82-V &nbsp;<i class="sw a"></i> GP82-A</span>
    </div>
    <div class="qchart">${qCols}</div>
    <div class="callout-amber">
      <strong>Why 2015-Q2 jumped to 20.7% GP82-A (34/164):</strong> Not an evolutionary reversal! Portable <strong>MinION</strong> labs deployed into Guinea in spring 2015 (75 MinION genomes in Q2), uncovering ancestral GP82-A chains already persisting there.
    </div>
  </div>

  <div class="sec-label" style="margin-top: 14px;">The 2×2 Country Split (Workflow 3)</div>
  <div class="split-grid">
    <div class="scard">
      <div class="stop"><strong>Sierra Leone + Liberia</strong> <span class="vtxt">99.6% V</span></div>
      <div class="sbar"><div class="fv" style="width:99.6%"></div></div>
      <div class="sdesc">1,235 V · only 5 A (n = 1,240)<br>Kailahun 101/101 · Kenema 75/75</div>
    </div>
    <div class="scard">
      <div class="stop"><strong>Guinea</strong> <span class="atxt">67.7% V · 32.3% A</span></div>
      <div class="sbar"><div class="fv" style="width:67.7%"></div><div class="fa" style="width:32.3%"></div></div>
      <div class="sdesc">247 V · <strong>118 A</strong> (n = 365; 3 X)<br>Gueckedou held 43 A vs. 15 V</div>
    </div>
  </div>

  <div class="stat-bar">
    <strong>Prevalence Ratio (SLE+LBR vs. GIN):</strong> 1.47 (95% CI 1.37–1.58) &nbsp;·&nbsp; <strong>Diff:</strong> +31.9 pp
  </div>

  <div class="footer-note">
    <span>Workflow 3 · case_series + two_by_two + map</span>
    <span>data/makona-1610-genomes.csv</span>
  </div>
`, `
  .panel { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 14px 15px; }
  .phead { display: flex; justify-content: space-between; align-items: center; font-size: 14px; margin-bottom: 10px; }
  .leg { font-size: 12.5px; font-weight: 700; color: #334155; }
  .sw { display: inline-block; width: 11px; height: 11px; border-radius: 2px; vertical-align: -1px; margin-right: 3px; }
  .sw.v { background: #0f766e; }
  .sw.a { background: #d97706; }
  .qchart { display: grid; grid-template-columns: repeat(8, 1fr); gap: 6px; align-items: start; margin-bottom: 12px; }
  .qcol { display: flex; flex-direction: column; align-items: center; padding: 4px 2px; border-radius: 6px; }
  .qhl { background: #fef3c7; outline: 1.5px solid #f59e0b; }
  .qpct { font-size: 11.5px; font-weight: 800; color: #0f5c52; margin-bottom: 4px; font-variant-numeric: tabular-nums; }
  .qbar { width: 34px; height: 128px; border-radius: 5px; overflow: hidden; display: flex; flex-direction: column; border: 1px solid #94a3b8; }
  .qa { background: #d97706; }
  .qv { background: #0f766e; }
  .qlbl { font-size: 11.5px; font-weight: 800; color: #0f172a; margin-top: 5px; }
  .qn { font-size: 11px; color: #475569; }
  .callout-amber { background: #fffbeb; border: 1.5px solid #fcd34d; border-radius: 8px; padding: 10px 12px; font-size: 13px; line-height: 1.42; color: #78350f; }
  .split-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .scard { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 9px; padding: 11px 12px; }
  .stop { display: flex; justify-content: space-between; align-items: baseline; font-size: 13.5px; margin-bottom: 6px; }
  .vtxt { color: #0f5c52; font-weight: 800; }
  .atxt { color: #92400e; font-weight: 800; font-size: 12.5px; }
  .sbar { height: 12px; border-radius: 999px; overflow: hidden; display: flex; background: #e2e8f0; margin-bottom: 7px; }
  .fv { background: #0f766e; }
  .fa { background: #d97706; }
  .sdesc { font-size: 12.5px; line-height: 1.38; color: #334155; }
  .stat-bar { margin-top: 10px; background: #f0fdfa; border: 1.5px solid #5eead4; border-radius: 8px; padding: 9px 13px; font-size: 13px; color: #115e59; text-align: center; }
`);

// ---------------------------------------------------------------------------
// DIAGRAM 4: Under the Hood — Workflow 1 Pipeline Anatomy
// ---------------------------------------------------------------------------
const diagram4 = pageHtml(`
  <div class="kicker">Diagram 4 of 5 · Under the Hood</div>
  <h1>How Fieldwork Turns Raw CSVs into Auditable Maps &amp; Receipts</h1>
  <p class="lead">
    Every figure on this Story Map comes from small, single-purpose widgets wired in sequence — never hidden spreadsheet edits.
  </p>

  <div class="stage-row">
    <div class="sbadge b1">Stage 1<br>Inputs</div>
    <div class="scontent">
      <div class="chip"><code>table_input</code> <strong>district-summary.csv</strong> — 63 districts × cases, genomes, GP82, pop</div>
      <div class="chip"><code>study_area</code> <strong>63 geoBoundaries polygons</strong> — GIN/ADM2 + LBR/ADM1 + SLE/ADM2</div>
    </div>
  </div>
  <div class="v-arr">↓</div>

  <div class="stage-row">
    <div class="sbadge b2">Stage 2<br>Rules &amp;<br>Rates</div>
    <div class="scontent">
      <div class="chip"><code>rate</code> <strong>Coverage per 100 WHO cases</strong> (guard: min denominator = 1)</div>
      <div class="chip"><code>apply_ruleset</code> <strong>3 EYE logic rules</strong> separate <em>Outbreak with 0 genomes</em> from <em>No WHO cases</em></div>
    </div>
  </div>
  <div class="v-arr">↓</div>

  <div class="stage-row">
    <div class="sbadge b3">Stage 3<br>Space &amp;<br>Stats</div>
    <div class="scontent">
      <div class="chip"><code>join_table_to_area</code> <strong>63-of-63 join</strong> logging 3 spelling fixes (<em>Yamou → Yomou</em>, Western Area)</div>
      <div class="chip"><code>spatial_autocorrelation</code> <strong>Moran’s I</strong> across 56 outbreak districts (999 shuffles; I = −0.067, p = 0.587)</div>
    </div>
  </div>
  <div class="v-arr">↓</div>

  <div class="stage-row">
    <div class="sbadge b4">Stage 4<br>Outputs<br>&amp; Proof</div>
    <div class="scontent">
      <div class="chip"><code>map · chart · table</code> <strong>Interactive maps, country bars &amp; blind-spot table</strong></div>
      <div class="chip rec"><code>N3 receipt</code> <strong>Machine-readable audit trail</strong> — SHA-256 digests, denominator vintage, seed, excluded units</div>
    </div>
  </div>

  <div class="why">
    <strong>Why build it this way?</strong> When a reviewer asks <em>“Why did Moran’s I use 56 districts instead of 63?”</em>, click the widget and read its receipt.
  </div>

  <div class="footer-note">
    <span>5 workflows · 49 widgets · 0 validation errors</span>
    <span>Fieldwork 0.228.0</span>
  </div>
`, `
  .stage-row { display: grid; grid-template-columns: 88px 1fr; gap: 10px; align-items: stretch; }
  .sbadge { border-radius: 8px; color: #ffffff; font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; display: flex; align-items: center; justify-content: center; text-align: center; line-height: 1.25; padding: 8px 6px; }
  .b1 { background: #334155; }
  .b2 { background: #0f5c52; }
  .b3 { background: #1d4ed8; }
  .b4 { background: #b45309; }
  .scontent { display: flex; flex-direction: column; gap: 6px; }
  .chip { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 9px 11px; font-size: 13px; line-height: 1.38; color: #1e293b; }
  .chip.rec { background: #f0fdfa; border-color: #5eead4; color: #115e59; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; font-weight: 700; background: #f1f5f9; color: #0f172a; padding: 1px 5px; border-radius: 4px; margin-right: 4px; }
  .v-arr { text-align: center; font-size: 18px; font-weight: 800; color: #0f5c52; line-height: 1; padding: 5px 0; }
  .why { margin-top: 13px; background: #f8fafc; border: 1.5px solid #cbd5e1; border-left: 4px solid #0f5c52; border-radius: 8px; padding: 10px 13px; font-size: 13.5px; line-height: 1.42; color: #1e293b; }
`);

// ---------------------------------------------------------------------------
// DIAGRAM 5: Four Guardrails for Reading Genomic Epidemiology
// ---------------------------------------------------------------------------
const diagram5 = pageHtml(`
  <div class="kicker">Diagram 5 of 5 · Critical Reading</div>
  <h1>Four Guardrails: What Genomes Can — and Cannot — Prove</h1>
  <p class="lead">
    Keep this four-point checklist beside any viral genomics map, tree, or summary table.
  </p>

  <div class="list">
    <div class="gcard">
      <div class="ghead"><span class="gnum">1</span> <strong>Genome Counts ≠ Disease Incidence</strong></div>
      <div class="grow bad"><span class="pill pill-red">Pitfall</span> Liberia had 140 placed genomes vs. Guinea’s 365 — looking smaller on a genome map.</div>
      <div class="grow good"><span class="pill pill-teal">Reality</span> Liberia had <strong>5,564 WHO cases</strong> vs. Guinea’s 4,006. Always divide by cases and flag zero-genome districts.</div>
    </div>

    <div class="gcard">
      <div class="ghead"><span class="gnum">2</span> <strong>Collection Date ≠ Symptom Onset</strong></div>
      <div class="grow bad"><span class="pill pill-red">Pitfall</span> Reading swab dates as infection dates distorts epidemic timing.</div>
      <div class="grow good"><span class="pill pill-teal">Reality</span> Swabs lag onset by days to weeks, and <strong>29 of 1,610 dates</strong> were midpoint-imputed (flagged in <code>date_source</code>).</div>
    </div>

    <div class="gcard">
      <div class="ghead"><span class="gnum">3</span> <strong>Genetic Closeness ≠ Who Infected Whom</strong></div>
      <div class="grow bad"><span class="pill pill-red">Pitfall</span> Claiming Case A directly infected Case B because their viruses look identical.</div>
      <div class="grow good"><span class="pill pill-teal">Reality</span> With <strong>93% of cases unsequenced</strong>, closeness shows shared ancestry — not direct transmission without field tracing.</div>
    </div>

    <div class="gcard">
      <div class="ghead"><span class="gnum">4</span> <strong>Pooled Average ≠ Uniform Sampling</strong></div>
      <div class="grow bad"><span class="pill pill-red">Pitfall</span> Averaging 18 separate lab cohorts as if every team sampled identically.</div>
      <div class="grow good"><span class="pill pill-teal">Reality</span> District metadata completeness varied sharply <em>within</em> countries (<strong>I² = 73%–81%</strong>), while GP82-V split across borders (<strong>Q = 28.41</strong>).</div>
    </div>
  </div>

  <div class="footer-note">
    <span>Grounded in Workflows 1–5 &amp; widget receipts</span>
    <span>West Africa Ebola Genomic Epi</span>
  </div>
`, `
  .list { display: flex; flex-direction: column; gap: 10px; }
  .gcard { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 9px; padding: 11px 13px; display: flex; flex-direction: column; gap: 6px; }
  .ghead { display: flex; align-items: center; gap: 9px; font-size: 15px; color: #0f172a; }
  .gnum { flex: 0 0 24px; height: 24px; border-radius: 50%; background: #0f5c52; color: #ffffff; font-size: 13px; font-weight: 800; display: flex; align-items: center; justify-content: center; }
  .grow { font-size: 13px; line-height: 1.4; padding: 7px 10px; border-radius: 6px; }
  .grow .pill { margin-right: 6px; }
  .bad { background: #fef2f2; border: 1px solid #fecaca; color: #7f1d1d; }
  .good { background: #f0fdfa; border: 1px solid #99f6e4; color: #134e4a; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; background: rgba(15,92,82,0.1); padding: 1px 4px; border-radius: 3px; }
`);

const specs = [
  ['01-mental-model-five-questions.png', diagram1],
  ['02-surveillance-funnel.png', diagram2],
  ['03-gp82-sweep-mental-model.png', diagram3],
  ['04-workflow-pipeline-anatomy.png', diagram4],
  ['05-four-guardrails-genomic-epi.png', diagram5],
];

const browser = await chromium.launch({headless: true});
try {
  const context = await browser.newContext({viewport: {width: 580, height: 1200}, deviceScaleFactor: 2});
  const page = await context.newPage();
  for (const [name, html] of specs) {
    await page.setContent(html, {waitUntil: 'load'});
    const root = page.locator('#root');
    const outPath = join(NOTES_DIR, name);
    const buf = await root.screenshot({type: 'png'});
    writeFileSync(outPath, buf);
    const box = await root.boundingBox();
    console.log(`Rendered ${name}: ${Math.round(box.width)}×${Math.round(box.height)}px (${buf.length.toLocaleString('en')} bytes)`);
  }
} finally {
  await browser.close();
}
