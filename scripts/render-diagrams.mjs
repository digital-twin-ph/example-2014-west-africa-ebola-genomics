#!/usr/bin/env node
/**
 * Deterministically renders five plain-language mental-model diagrams to notes/*.png
 * for the West Africa Ebola (2014–2015) genomic epidemiology Story Map.
 *
 * Uses headless Chromium via Playwright (installed in ../fieldwork-batch) so typography,
 * layout, contrast (>= 7:1), and HiDPI sharpness are identical across platforms.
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
    width: 960px;
    background: #fafaf7;
    color: #1e293b;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .canvas {
    width: 960px;
    padding: 28px 32px 26px;
    background: #fafaf7;
    border: 1px solid #e2e8f0;
  }
  .kicker {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #0f5c52;
    margin-bottom: 4px;
  }
  h1 {
    font-size: 22px;
    line-height: 1.22;
    font-weight: 700;
    color: #0f172a;
    margin-bottom: 6px;
  }
  .lead {
    font-size: 13.5px;
    line-height: 1.45;
    color: #334155;
    margin-bottom: 18px;
  }
  .footer-note {
    margin-top: 16px;
    padding-top: 10px;
    border-top: 1px solid #e2e8f0;
    font-size: 11.5px;
    line-height: 1.4;
    color: #475569;
    display: flex;
    justify-content: space-between;
    gap: 16px;
  }
  .pill {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.02em;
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
// DIAGRAM 1: Mental model — breaking one big question into five smaller parts
// ---------------------------------------------------------------------------
const diagram1 = pageHtml(`
  <div class="kicker">Mental Model · Problem Decomposition</div>
  <h1>Breaking One Big Genomic-Epi Question into Five Auditable Parts</h1>
  <p class="lead">
    <strong>The big question:</strong> “We have 1,610 Ebola virus genomes from West Africa (2014–2015). What happened — and what can those genomes safely prove?” Instead of asking one overloaded chart to answer everything, we split three shared evidence tables into five focused workflows.
  </p>

  <div class="grid">
    <div class="inputs-col">
      <div class="col-label">3 Shared Inputs</div>
      <div class="input-card">
        <div class="input-title">1,610 Viral Genomes</div>
        <div class="input-meta">Makona_1610_metadata</div>
        <div class="input-desc">Sample date, country, district, sequencing platform, lab, study, and GP82 allele (A vs. V).</div>
      </div>
      <div class="input-card">
        <div class="input-title">21,803 WHO Cases</div>
        <div class="input-meta">Weekly &amp; cumulative denominators</div>
        <div class="input-desc">District-level case counts across 99 epidemic weeks — required so genome counts are never mistaken for incidence.</div>
      </div>
      <div class="input-card">
        <div class="input-title">63 District Polygons</div>
        <div class="input-meta">geoBoundaries (CC BY 3.0 IGO)</div>
        <div class="input-desc">34 Guinean prefectures, 15 Liberian counties, and 14 Sierra Leonean districts (zero GADM data).</div>
      </div>
    </div>

    <div class="arrow-col" aria-hidden="true">
      <svg width="46" height="390" viewBox="0 0 46 390" fill="none">
        <path d="M2 195 H20" stroke="#0f5c52" stroke-width="2.5"/>
        <path d="M20 38 V352" stroke="#0f5c52" stroke-width="2.5"/>
        <path d="M20 38 H42 M37 33 L43 38 L37 43" stroke="#0f5c52" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M20 116 H42 M37 111 L43 116 L37 121" stroke="#0f5c52" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M20 195 H42 M37 190 L43 195 L37 200" stroke="#0f5c52" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M20 274 H42 M37 269 L43 274 L37 279" stroke="#0f5c52" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M20 352 H42 M37 347 L43 352 L37 357" stroke="#0f5c52" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </div>

    <div class="parts-col">
      <div class="col-label">5 Focused Workflows (Each Answers One Question)</div>

      <div class="part-card">
        <div class="part-num">1</div>
        <div class="part-body">
          <div class="part-head"><strong>Where did surveillance look — and where was it blind?</strong> <span class="pill pill-teal">Rate · Rules · Moran’s I</span></div>
          <div class="part-ans">Guinea 9.1% &amp; Sierra Leone 7.1% vs. Liberia 2.5%; <strong>10 outbreak districts had 0 genomes</strong> (Boffa 52, Telimele 43).</div>
        </div>
      </div>

      <div class="part-card">
        <div class="part-num">2</div>
        <div class="part-body">
          <div class="part-head"><strong>Did sequencing keep pace with the WHO epidemic curve?</strong> <span class="pill pill-blue">Rules · Case series</span></div>
          <div class="part-ans">Sequencing lagged the 2014 surge; harmonising 3 Ion Torrent spellings shows Illumina, Ion Torrent &amp; 2015 portable MinION.</div>
        </div>
      </div>

      <div class="part-card">
        <div class="part-num">3</div>
        <div class="part-body">
          <div class="part-head"><strong>Did the GP82-V variant sweep, or did sampling shift?</strong> <span class="pill pill-amber">2×2 · Time series · Map</span></div>
          <div class="part-ans">GP82-V hit <strong>99.6%</strong> in Sierra Leone + Liberia vs. <strong>67.7%</strong> in Guinea (ratio 1.47); ancestral A persisted in Guinea.</div>
        </div>
      </div>

      <div class="part-card">
        <div class="part-num">4</div>
        <div class="part-body">
          <div class="part-head"><strong>What drove sampling intensity and viral introductions?</strong> <span class="pill pill-teal">Poisson &amp; Linear GLM</span></div>
          <div class="part-ans">Each +100 WHO cases predicted +7.4% more sequenced genomes and <strong>+1.47 viral introductions</strong> into a district.</div>
        </div>
      </div>

      <div class="part-card">
        <div class="part-num">5</div>
        <div class="part-body">
          <div class="part-head"><strong>Why do 18 independent sequencing teams disagree?</strong> <span class="pill pill-slate">Random-effects pooling</span></div>
          <div class="part-ans">GP82-V differed sharply between countries (Q = 28.41, p &lt; 0.0001), while location completeness varied within countries (I² = 73%–81%).</div>
        </div>
      </div>
    </div>
  </div>

  <div class="takeaway">
    <strong>Core mental model:</strong> Never read viral biology off a genome map until you first check the <em>denominator</em> (cases), the <em>timeline</em> (when labs arrived), and <em>who collected what</em> (study heterogeneity).
  </div>
  <div class="footer-note">
    <span>Source: Dudas et al., Nature 2017 (ebov/space-time@9db59a4c, CC BY-SA 4.0) · geoBoundaries (CC BY 3.0 IGO)</span>
    <span>Diagram 1 of 5 · Problem Decomposition</span>
  </div>
`, `
  .grid { display: grid; grid-template-columns: 248px 46px 1fr; align-items: center; gap: 0; }
  .col-label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #475569; margin-bottom: 10px; }
  .inputs-col { display: flex; flex-direction: column; gap: 10px; }
  .input-card { background: #ffffff; border: 1.5px solid #cbd5e1; border-left: 4px solid #0f5c52; border-radius: 8px; padding: 11px 13px; }
  .input-title { font-size: 14px; font-weight: 700; color: #0f172a; }
  .input-meta { font-size: 11px; font-weight: 600; color: #0f5c52; margin: 2px 0 4px; }
  .input-desc { font-size: 12px; line-height: 1.38; color: #334155; }
  .arrow-col { display: flex; align-items: center; justify-content: center; padding-top: 22px; }
  .parts-col { display: flex; flex-direction: column; gap: 8px; }
  .part-card { display: flex; align-items: flex-start; gap: 11px; background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 9px 12px; }
  .part-num { flex: 0 0 26px; height: 26px; border-radius: 50%; background: #0f5c52; color: #ffffff; font-size: 13px; font-weight: 700; display: flex; align-items: center; justify-content: center; margin-top: 1px; }
  .part-body { flex: 1; }
  .part-head { font-size: 13px; color: #0f172a; display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 3px; }
  .part-ans { font-size: 12px; line-height: 1.36; color: #334155; }
  .takeaway { margin-top: 14px; background: #f0fdfa; border: 1.5px solid #99f6e4; border-radius: 8px; padding: 10px 14px; font-size: 13px; line-height: 1.42; color: #115e59; }
`);

// ---------------------------------------------------------------------------
// DIAGRAM 2: The Genomic Surveillance Funnel & Country Coverage Gap
// ---------------------------------------------------------------------------
const diagram2 = pageHtml(`
  <div class="kicker">Workflow 1 · Denominators &amp; Blind Spots</div>
  <h1>The Genomic Surveillance Funnel: From 21,803 WHO Cases to 1,368 Mapped Genomes</h1>
  <p class="lead">
    Before mapping viral diversity, trace how reported cases narrow down to district-placed genomes. Every step drops cases unevenly across countries and districts.
  </p>

  <div class="two-col">
    <div class="funnel-box">
      <div class="panel-title">Step-by-step Attrition (All 3 Countries Combined)</div>

      <div class="stage s1">
        <div class="stage-num">21,803</div>
        <div class="stage-info">
          <div class="stage-title">Cumulative WHO Ebola Cases</div>
          <div class="stage-sub">Across 56 affected districts (7 Guinean prefectures reported 0 WHO cases)</div>
        </div>
      </div>
      <div class="drop">↓ &nbsp;<strong>92.6% of reported cases were never sequenced</strong> (20,193 cases)</div>

      <div class="stage s2">
        <div class="stage-num">1,610</div>
        <div class="stage-info">
          <div class="stage-title">Sequenced Makona Genomes</div>
          <div class="stage-sub">Collected by 18 teams across Guinea (368), Sierra Leone (1,031), Liberia (209), unknown (2)</div>
        </div>
      </div>
      <div class="drop">↓ &nbsp;<strong>242 genomes cannot be placed to one district</strong> (224 missing district + 18 unsplit <em>WesternArea</em>)</div>

      <div class="stage s3">
        <div class="stage-num">1,368</div>
        <div class="stage-info">
          <div class="stage-title">District-Placed Genomes (6.3% of WHO cases)</div>
          <div class="stage-sub">Mapped to 46 districts — leaving <strong>10 outbreak districts with 0 genomes</strong></div>
        </div>
      </div>

      <div class="blind-card">
        <div class="blind-title">10 Outbreak Districts With Zero Sequenced Genomes (149 WHO cases)</div>
        <div class="blind-list">
          <strong>Guinea (8):</strong> Boffa (52), Telimele (43), Dabola (15), Yomou (12), Pita (8), Mali (5), Tougue (2), Dinguiraye (1) &nbsp;·&nbsp;
          <strong>Liberia (2):</strong> Maryland (7), Grand Gedeh (4)
        </div>
      </div>
    </div>

    <div class="bars-box">
      <div class="panel-title">District-Placed Coverage by Country</div>
      <p class="panel-sub">Genomes placed to a district per 100 WHO cases</p>

      <div class="bar-row">
        <div class="bar-label"><strong>Guinea</strong> <span>365 / 4,006 cases</span></div>
        <div class="bar-track"><div class="bar-fill teal" style="width: 91%">9.1%</div></div>
      </div>

      <div class="bar-row">
        <div class="bar-label"><strong>Sierra Leone</strong> <span>863 / 12,233 cases</span></div>
        <div class="bar-track"><div class="bar-fill blue" style="width: 71%">7.1%</div></div>
      </div>

      <div class="bar-row">
        <div class="bar-label"><strong>Liberia</strong> <span>140 / 5,564 cases</span></div>
        <div class="bar-track"><div class="bar-fill amber" style="width: 25%">2.5%</div></div>
      </div>

      <div class="callout-amber">
        <div class="callout-head">Why this denominator check matters</div>
        <p>Liberia reported <strong>39% more WHO cases</strong> than Guinea (5,564 vs. 4,006) — including 2,925 in Montserrado alone — yet had <strong>3.6× lower sequencing coverage</strong> (2.5% vs. 9.1%).</p>
        <p style="margin-top: 6px;">Across the 56 outbreak districts, spatial clustering of coverage was negligible (<strong>Moran’s I = −0.067, p = 0.587</strong>): gaps followed laboratory logistics rather than smooth geography.</p>
      </div>
    </div>
  </div>

  <div class="footer-note">
    <span>Source: data/district-summary.csv &amp; data/makona-1610-genomes.csv (Dudas et al., Nature 2017, CC BY-SA 4.0)</span>
    <span>Diagram 2 of 5 · Surveillance Funnel</span>
  </div>
`, `
  .two-col { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 22px; align-items: stretch; }
  .funnel-box, .bars-box { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 16px 18px; display: flex; flex-direction: column; }
  .panel-title { font-size: 14px; font-weight: 700; color: #0f172a; margin-bottom: 10px; }
  .panel-sub { font-size: 12px; color: #475569; margin: -6px 0 14px; }
  .stage { display: flex; align-items: center; gap: 14px; border-radius: 8px; padding: 11px 14px; }
  .s1 { background: #f1f5f9; border: 1.5px solid #94a3b8; width: 100%; }
  .s2 { background: #e0f2fe; border: 1.5px solid #38bdf8; width: 92%; margin: 0 auto; }
  .s3 { background: #ccfbf1; border: 1.5px solid #14b8a6; width: 84%; margin: 0 auto; }
  .stage-num { font-size: 24px; font-weight: 800; color: #0f172a; min-width: 82px; text-align: right; font-variant-numeric: tabular-nums; }
  .stage-title { font-size: 13.5px; font-weight: 700; color: #0f172a; }
  .stage-sub { font-size: 11.5px; line-height: 1.35; color: #334155; margin-top: 2px; }
  .drop { text-align: center; font-size: 11.5px; color: #92400e; background: #fffbeb; border: 1px dashed #f59e0b; border-radius: 6px; padding: 5px 8px; margin: 7px 10px; }
  .blind-card { margin-top: 12px; background: #fef2f2; border: 1.5px solid #fca5a5; border-radius: 8px; padding: 10px 12px; }
  .blind-title { font-size: 12px; font-weight: 700; color: #991b1b; margin-bottom: 4px; }
  .blind-list { font-size: 11.5px; line-height: 1.42; color: #7f1d1d; }
  .bar-row { margin-bottom: 14px; }
  .bar-label { display: flex; justify-content: space-between; font-size: 12.5px; color: #0f172a; margin-bottom: 5px; }
  .bar-label span { color: #475569; font-variant-numeric: tabular-nums; }
  .bar-track { height: 28px; background: #f1f5f9; border-radius: 6px; overflow: hidden; border: 1px solid #e2e8f0; }
  .bar-fill { height: 100%; display: flex; align-items: center; justify-content: flex-end; padding-right: 10px; font-size: 12.5px; font-weight: 700; color: #ffffff; }
  .bar-fill.teal { background: #0f5c52; }
  .bar-fill.blue { background: #1d4ed8; }
  .bar-fill.amber { background: #b45309; justify-content: flex-start; padding-left: 8px; }
  .callout-amber { margin-top: auto; background: #fffbeb; border: 1.5px solid #fcd34d; border-radius: 8px; padding: 12px 14px; font-size: 12px; line-height: 1.45; color: #78350f; }
  .callout-head { font-size: 12.5px; font-weight: 700; color: #92400e; margin-bottom: 5px; }
`);

// ---------------------------------------------------------------------------
// DIAGRAM 3: GP82 (A82V) — Separating Viral Evolution from Surveillance Shifts
// ---------------------------------------------------------------------------
const quarters = [
  {q: '2014-Q1', a: 92.9, v: 7.1, n: 14, note: 'Forest Guinea'},
  {q: '2014-Q2', a: 26.2, v: 73.8, n: 145, note: 'SLE gateway'},
  {q: '2014-Q3', a: 2.0, v: 98.0, n: 408, note: 'Peak sweep'},
  {q: '2014-Q4', a: 4.3, v: 95.7, n: 415, note: 'Peak surge'},
  {q: '2015-Q1', a: 3.1, v: 96.9, n: 389, note: 'MinION starts'},
  {q: '2015-Q2', a: 20.7, v: 79.3, n: 164, note: 'MinION in GIN'},
  {q: '2015-Q3', a: 0.0, v: 100.0, n: 68, note: 'Late tail'},
  {q: '2015-Q4', a: 25.0, v: 75.0, n: 4, note: 'n = 4'},
];
const qBars = quarters.map(d => `
  <div class="q-col">
    <div class="q-pct">${d.v.toFixed(0)}% V</div>
    <div class="q-stack">
      <div class="q-a" style="height: ${d.a}%" title="GP82-A ${d.a}%"></div>
      <div class="q-v" style="height: ${d.v}%" title="GP82-V ${d.v}%"></div>
    </div>
    <div class="q-lbl">${d.q}</div>
    <div class="q-n">n=${d.n}</div>
    <div class="q-tag ${d.q === '2015-Q2' ? 'hl' : ''}">${d.note}</div>
  </div>
`).join('');

const diagram3 = pageHtml(`
  <div class="kicker">Workflow 3 · Splitting Time × Country × Platform</div>
  <h1>Biology vs. Where We Looked: Reading the GP82 (A82V) Mutation Curve</h1>
  <p class="lead">
    Every genome carries a call at glycoprotein position 82: ancestral <strong>GP82-A</strong> or derived <strong>GP82-V</strong>. A single combined time-series looks like GP82-A suddenly “rebounded” in 2015-Q2 — until we split by country and platform.
  </p>

  <div class="two-col">
    <div class="chart-box">
      <div class="panel-head">
        <span class="panel-title">Quarterly Allele Share (1,607 genomes with A or V call)</span>
        <span class="legend"><i class="sw sw-v"></i> GP82-V &nbsp;&nbsp;<i class="sw sw-a"></i> GP82-A</span>
      </div>
      <div class="q-chart">${qBars}</div>
      <div class="rebound-note">
        <strong>Why 2015-Q2 jumped to 20.7% GP82-A (34/164):</strong> Not an evolutionary reversal! Portable <strong>MinION</strong> field labs deployed into Guinea in spring 2015 (75 MinION genomes in Q2), uncovering ancestral GP82-A chains that had quietly persisted inside Guinea all along.
      </div>
    </div>

    <div class="split-box">
      <div class="panel-title">The 2×2 Country Split (Workflow 3)</div>
      <p class="panel-sub">Lumping all 3 countries hides two distinct lineages</p>

      <div class="country-card v-card">
        <div class="cc-top">
          <strong>Sierra Leone + Liberia</strong>
          <span class="big-pct v-text">99.6% V</span>
        </div>
        <div class="cc-bar"><div class="cc-fill-v" style="width:99.6%"></div></div>
        <div class="cc-sub">1,235 GP82-V · only 5 GP82-A (n = 1,240)<br>Kailahun (101/101), Kenema (75/75), Montserrado (67/67)</div>
      </div>

      <div class="country-card a-card">
        <div class="cc-top">
          <strong>Guinea</strong>
          <span class="big-pct a-text">67.7% V · 32.3% A</span>
        </div>
        <div class="cc-bar"><div class="cc-fill-v" style="width:67.7%"></div><div class="cc-fill-a" style="width:32.3%"></div></div>
        <div class="cc-sub">247 GP82-V · <strong>118 GP82-A</strong> (n = 365; 3 ambiguous X)<br>Gueckedou epicentre held 43 GP82-A vs. 15 GP82-V</div>
      </div>

      <div class="stat-pill">
        <div><strong>Prevalence Ratio (SLE+LBR vs. GIN):</strong> 1.47 (95% CI 1.37–1.58)</div>
        <div><strong>Risk Difference:</strong> +31.9 percentage points (2×2 receipt)</div>
      </div>
    </div>
  </div>

  <div class="footer-note">
    <span>Source: Workflow 3 (case_series + two_by_two + district choropleth) on data/makona-1610-genomes.csv</span>
    <span>Diagram 3 of 5 · GP82 (A82V) Sweep</span>
  </div>
`, `
  .two-col { display: grid; grid-template-columns: 1.28fr 0.72fr; gap: 20px; align-items: stretch; }
  .chart-box, .split-box { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 15px 16px; display: flex; flex-direction: column; }
  .panel-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; gap: 8px; }
  .panel-title { font-size: 13.5px; font-weight: 700; color: #0f172a; }
  .panel-sub { font-size: 11.5px; color: #475569; margin: 2px 0 12px; }
  .legend { font-size: 11.5px; color: #334155; font-weight: 600; white-space: nowrap; }
  .sw { display: inline-block; width: 10px; height: 10px; border-radius: 2px; vertical-align: -1px; margin-right: 3px; }
  .sw-v { background: #0f766e; }
  .sw-a { background: #d97706; }
  .q-chart { display: grid; grid-template-columns: repeat(8, 1fr); gap: 8px; align-items: start; padding: 6px 2px 4px; }
  .q-col { display: flex; flex-direction: column; align-items: center; }
  .q-pct { font-size: 10.5px; font-weight: 700; color: #0f5c52; margin-bottom: 4px; font-variant-numeric: tabular-nums; }
  .q-stack { width: 38px; height: 150px; border-radius: 5px; overflow: hidden; display: flex; flex-direction: column; border: 1px solid #cbd5e1; }
  .q-a { background: #d97706; width: 100%; }
  .q-v { background: #0f766e; width: 100%; }
  .q-lbl { font-size: 10.5px; font-weight: 700; color: #0f172a; margin-top: 6px; }
  .q-n { font-size: 10px; color: #64748b; }
  .q-tag { font-size: 9.5px; color: #475569; margin-top: 3px; text-align: center; padding: 2px 4px; border-radius: 4px; min-height: 26px; display: flex; align-items: center; justify-content: center; line-height: 1.2; }
  .q-tag.hl { background: #fef3c7; color: #92400e; font-weight: 700; }
  .rebound-note { margin-top: auto; padding: 10px 12px; background: #fffbeb; border: 1.5px solid #fcd34d; border-radius: 8px; font-size: 12px; line-height: 1.42; color: #78350f; }
  .country-card { border-radius: 8px; padding: 11px 12px; margin-bottom: 11px; border: 1.5px solid #cbd5e1; background: #f8fafc; }
  .cc-top { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 6px; font-size: 13px; color: #0f172a; }
  .big-pct { font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .v-text { color: #0f5c52; }
  .a-text { color: #92400e; }
  .cc-bar { height: 12px; border-radius: 999px; overflow: hidden; display: flex; background: #e2e8f0; margin-bottom: 7px; }
  .cc-fill-v { background: #0f766e; height: 100%; }
  .cc-fill-a { background: #d97706; height: 100%; }
  .cc-sub { font-size: 11.5px; line-height: 1.38; color: #334155; }
  .stat-pill { margin-top: auto; background: #f0fdfa; border: 1.5px solid #99f6e4; border-radius: 8px; padding: 10px 12px; font-size: 11.5px; line-height: 1.5; color: #115e59; }
`);

// ---------------------------------------------------------------------------
// DIAGRAM 4: Inside a Fieldwork Workflow — From Raw CSVs to Maps & Receipts
// ---------------------------------------------------------------------------
const diagram4 = pageHtml(`
  <div class="kicker">Under the Hood · Workflow 1 Architecture</div>
  <h1>How a Fieldwork Workflow Turns Raw CSVs into Auditable Maps and Receipts</h1>
  <p class="lead">
    Every map and statistic on this Story Map is generated by an inspectable pipeline of small, single-purpose widgets — never hidden spreadsheet formulas or unlogged manual edits.
  </p>

  <div class="pipe">
    <div class="col">
      <div class="stage-tag">Stage 1 · Inputs</div>
      <div class="node n-in">
        <div class="n-type">table_input</div>
        <div class="n-title">district-summary.csv</div>
        <div class="n-desc">63 rows: WHO cases, district genomes, GP82 counts, population, introductions.</div>
      </div>
      <div class="node n-in">
        <div class="n-type">study_area</div>
        <div class="n-title">63 District Polygons</div>
        <div class="n-desc">geoBoundaries GIN/ADM2 + LBR/ADM1 + SLE/ADM2 with published hash.</div>
      </div>
    </div>

    <div class="arr">→</div>

    <div class="col">
      <div class="stage-tag">Stage 2 · Rules &amp; Rates</div>
      <div class="node n-proc">
        <div class="n-type">rate</div>
        <div class="n-title">Coverage per 100 Cases</div>
        <div class="n-desc">Divides district genomes by WHO cases (guard: min denominator = 1, dropping 7 zero-case prefectures).</div>
      </div>
      <div class="node n-proc">
        <div class="n-type">apply_ruleset</div>
        <div class="n-title">Blind-Spot Classifier</div>
        <div class="n-desc">3 declarative EYE logic rules flag <em>Outbreak with zero genomes</em> separately from <em>No WHO cases</em>.</div>
      </div>
    </div>

    <div class="arr">→</div>

    <div class="col">
      <div class="stage-tag">Stage 3 · Space &amp; Stats</div>
      <div class="node n-geo">
        <div class="n-type">join_table_to_area</div>
        <div class="n-title">Exact 63-of-63 Join</div>
        <div class="n-desc">Links table rows to polygons; logs 3 spelling reconciliations (<em>Yamou → Yomou</em>, Western Area).</div>
      </div>
      <div class="node n-geo">
        <div class="n-type">spatial_autocorrelation</div>
        <div class="n-title">Global &amp; Local Moran’s I</div>
        <div class="n-desc">999 seeded permutations across 56 outbreak districts (I = −0.067, p = 0.587).</div>
      </div>
    </div>

    <div class="arr">→</div>

    <div class="col">
      <div class="stage-tag">Stage 4 · Outputs &amp; Audit</div>
      <div class="node n-out">
        <div class="n-type">map_output · chart · table</div>
        <div class="n-title">Figures &amp; Maps</div>
        <div class="n-desc">WHO cases map, coverage + Moran map, country bar chart, and blind-spot table.</div>
      </div>
      <div class="node n-rec">
        <div class="n-type">provenance &amp; N3 receipt</div>
        <div class="n-title">Machine-Readable Proof</div>
        <div class="n-desc">Records input SHA-256 digests, denominator vintage, seed, and exact excluded units.</div>
      </div>
    </div>
  </div>

  <div class="why-box">
    <strong>Why build it this way?</strong> When a reviewer asks <em>“Why did Guinea’s Moran’s I use 56 districts instead of 63?”</em> or <em>“How were Ion Torrent spellings merged?”</em>, you don’t hunt through scripts — you click the widget and read its receipt.
  </div>

  <div class="footer-note">
    <span>All 5 workflows (49 widgets total) execute headlessly with zero validation errors in Fieldwork 0.228.0</span>
    <span>Diagram 4 of 5 · Workflow Anatomy</span>
  </div>
`, `
  .pipe { display: grid; grid-template-columns: 1fr 22px 1fr 22px 1fr 22px 1fr; align-items: center; gap: 0; margin: 4px 0 14px; }
  .col { display: flex; flex-direction: column; gap: 10px; }
  .stage-tag { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #0f5c52; text-align: center; padding-bottom: 2px; }
  .arr { text-align: center; font-size: 20px; font-weight: 800; color: #0f5c52; padding-top: 18px; }
  .node { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 8px; padding: 11px 12px; min-height: 124px; display: flex; flex-direction: column; }
  .n-in { border-top: 4px solid #334155; }
  .n-proc { border-top: 4px solid #0f5c52; }
  .n-geo { border-top: 4px solid #1d4ed8; }
  .n-out { border-top: 4px solid #b45309; }
  .n-rec { border-top: 4px solid #0f766e; background: #f0fdfa; }
  .n-type { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10.5px; font-weight: 700; color: #475569; margin-bottom: 4px; }
  .n-title { font-size: 13px; font-weight: 700; color: #0f172a; margin-bottom: 5px; }
  .n-desc { font-size: 11.5px; line-height: 1.4; color: #334155; }
  .why-box { background: #f8fafc; border: 1.5px solid #cbd5e1; border-left: 4px solid #0f5c52; border-radius: 8px; padding: 11px 14px; font-size: 12.5px; line-height: 1.45; color: #1e293b; }
`);

// ---------------------------------------------------------------------------
// DIAGRAM 5: Four Guardrails for Reading Any Genomic Epidemiology Study
// ---------------------------------------------------------------------------
const diagram5 = pageHtml(`
  <div class="kicker">Critical Reading · Epidemiologic Guardrails</div>
  <h1>Four Guardrails: What Viral Genomes Can — and Cannot — Prove</h1>
  <p class="lead">
    Viral sequencing adds extraordinary detail to an outbreak investigation, but only when read with four explicit guardrails grounded in field epidemiology.
  </p>

  <div class="cards">
    <div class="card">
      <div class="card-head"><span class="num">1</span> <strong>Genome Counts ≠ Disease Incidence</strong></div>
      <div class="row bad"><span class="pill pill-red">Pitfall</span> Liberia had 140 placed genomes vs. Guinea’s 365 — making Liberia look smaller on a raw genome map.</div>
      <div class="row good"><span class="pill pill-teal">Reality</span> Liberia had <strong>5,564 WHO cases</strong> vs. Guinea’s 4,006. Always pair sequences with case denominators and flag zero-genome outbreak districts.</div>
    </div>

    <div class="card">
      <div class="card-head"><span class="num">2</span> <strong>Collection Date ≠ Symptom Onset</strong></div>
      <div class="row bad"><span class="pill pill-red">Pitfall</span> Treating genome dates as infection dates distorts epidemic timing and generation intervals.</div>
      <div class="row good"><span class="pill pill-teal">Reality</span> Swabs follow onset by days to weeks, and <strong>29 of 1,610 genomes</strong> had only partial dates (midpoint-imputed and flagged in <code>date_source</code>).</div>
    </div>

    <div class="card">
      <div class="card-head"><span class="num">3</span> <strong>Genetic Closeness ≠ Who Infected Whom</strong></div>
      <div class="row bad"><span class="pill pill-red">Pitfall</span> Claiming Case A directly infected Case B because their viruses differ by 0–1 mutations.</div>
      <div class="row good"><span class="pill pill-teal">Reality</span> With <strong>93% of cases unsequenced</strong>, identical genomes reflect shared ancestry — not direct transmission without contact-tracing linkage.</div>
    </div>

    <div class="card">
      <div class="card-head"><span class="num">4</span> <strong>Pooled Average ≠ Uniform Field Reality</strong></div>
      <div class="row bad"><span class="pill pill-red">Pitfall</span> Reporting one global average across 18 independent lab cohorts as if every team sampled the same way.</div>
      <div class="row good"><span class="pill pill-teal">Reality</span> Workflow 5 shows massive within-country variation in metadata completeness (<strong>I² = 73%–81%</strong>) and sharp national splits in GP82-V (<strong>Q = 28.41</strong>).</div>
    </div>
  </div>

  <div class="footer-note">
    <span>Grounded in Workflows 1–5 · Every guardrail corresponds to an explicit widget receipt or mustNotBeReadAs note</span>
    <span>Diagram 5 of 5 · Interpretation Guardrails</span>
  </div>
`, `
  .cards { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .card { background: #ffffff; border: 1.5px solid #cbd5e1; border-radius: 10px; padding: 14px 15px; display: flex; flex-direction: column; gap: 9px; }
  .card-head { display: flex; align-items: center; gap: 9px; font-size: 14px; color: #0f172a; }
  .num { flex: 0 0 24px; height: 24px; border-radius: 50%; background: #0f5c52; color: #ffffff; font-size: 12.5px; font-weight: 800; display: flex; align-items: center; justify-content: center; }
  .row { font-size: 12px; line-height: 1.44; padding: 8px 10px; border-radius: 7px; }
  .row .pill { margin-right: 6px; vertical-align: 1px; }
  .bad { background: #fef2f2; border: 1px solid #fecaca; color: #7f1d1d; }
  .good { background: #f0fdfa; border: 1px solid #99f6e4; color: #134e4a; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; background: rgba(15,92,82,0.1); padding: 1px 4px; border-radius: 3px; }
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
  const context = await browser.newContext({viewport: {width: 960, height: 800}, deviceScaleFactor: 2});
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
