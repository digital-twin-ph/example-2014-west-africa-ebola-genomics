# West Africa Ebola Genomic Epidemiology, 2014–2015

A Fieldwork `0.228.0` worked example and interactive **Story Map** examining **1,610 Ebola virus (Makona) genomes** alongside **21,803 cumulative WHO district cases** across **63 administrative units** of Guinea (34 prefectures), Liberia (15 counties), and Sierra Leone (14 districts), derived from Dudas et al. (*Nature* 2017, doi:10.1038/nature22040).

Phase A uses **existing Fieldwork widgets only** (no FASTA parser or tree builder required), showing how to decompose one large genomic-epidemiology question into five smaller, auditable parts — and what viral genomes can and cannot prove without field epidemiology.

![Breaking one big genomic-epi question into five auditable parts](notes/01-mental-model-five-questions.png)

---

## Story Map Structure (`fieldwork-project.json.gz`)

The project targets `story-map` and ships with complete plain-language narrative across all Fieldwork Story Map sections:

- **Cover & Introduction (`role:storySubtitle`, `role:storyIntroduction`):** Introduces the 1,610-genome dataset and lays out the five-part mental model before showing a single map.
- **8 Narrative Chapters (`story.marks`) spanning all 5 workflows:**
  1. **Part 1a · Start with the denominator:** Cumulative WHO cases across 63 districts (`w1 / map_cases`, `2014-03-17` to `2015-11-16`).
  2. **Part 1b · Where surveillance looked — and where it was blind:** District sequencing coverage + local Moran's I (`w1 / map_cov`).
  3. **Part 2a · Did weekly sequencing keep pace with the epidemic curve?** Multi-country weekly genomes chart (`w2 / chart_gen_country`).
  4. **Part 2b · How field platforms changed mid-outbreak:** Harmonised Illumina, Ion Torrent, and 2015 portable MinION timeline (`w2 / chart_plat`).
  5. **Part 3a · Where GP82-V fixed — and where ancestral GP82-A held on:** District GP82-V choropleth focused on the Guinea–Sierra Leone border (`w3 / map_gp82`).
  6. **Part 3b · Separating biology from surveillance:** Quarterly GP82-A vs. GP82-V chart, its bars labelled as the narrative writes them (2014-Q1 ... 2015-Q2), showing why 2015-Q2 was a Guinean MinION surveillance shift, not an evolutionary reversal (`w3 / chart_gp82`).
  7. **Part 4 · What drove sequencing effort and viral introductions?** Poisson sampling and linear introductions regression results (`w4 / tbl_reg_intro`).
  8. **Part 5 · Why 18 independent sequencing teams tell different stories:** Random-effects meta-analysis across all 18 cohorts (`w5 / tbl_pool_gp82`).
  8b. **Part 5b · How far apart the 18 studies are:** The same pooled table drawn as a forest plot -- each study's share with its 95% interval, grouped by country, each country's pooled estimate last (`w5 / chart_pool_gp82`). District completeness has its own (`w5 / chart_pool_loc`).
- **Conclusion (`role:conclusion`):** Synthesizes all five parts and states the four guardrails for reading viral genomics.
- **5 Explore Stops (`story.explore`) with Embedded Diagrams & Targeted Map Views:**
  1. **The Mental Model** — [`notes/01-mental-model-five-questions.png`](notes/01-mental-model-five-questions.png) (All three countries overview)
  2. **The Surveillance Funnel** — [`notes/02-surveillance-funnel.png`](notes/02-surveillance-funnel.png) (Zoomed to Boffa & Telimele, Guinea — zero-genome blind spots)
  3. **Biology vs. Where We Looked (GP82)** — [`notes/03-gp82-sweep-mental-model.png`](notes/03-gp82-sweep-mental-model.png) (Zoomed to Gueckedou–Kailahun–Kenema gateway)
  4. **Under the Hood: Workflow 1 Anatomy** — [`notes/04-workflow-pipeline-anatomy.png`](notes/04-workflow-pipeline-anatomy.png) (Zoomed to Western Area / Freetown)
  5. **Four Guardrails for Genomic Epidemiology** — [`notes/05-four-guardrails-genomic-epi.png`](notes/05-four-guardrails-genomic-epi.png) (Zoomed to Montserrado, Liberia)
- **About the Data & Methods (`role:storyAbout`)** and **Sources & Credits (`role:storyCredits`)**.

---

## Five Workflows Included in `fieldwork-project.json.gz`

| # | Workflow Question | Widgets Used | Key Verified Findings |
| --- | --- | --- | --- |
| **1** | **Where did genomic surveillance look? Genomes vs. WHO cases across 63 districts** | `study_area`, `table_input`, `rate`, `group_table`, `apply_ruleset`, `join_table_to_area`, `spatial_autocorrelation`, `map_output`, `chart_output`, `table_output` | District-placed coverage: Guinea **9.1%** (365/4,006), Sierra Leone **7.1%** (863/12,233), Liberia **2.5%** (140/5,564). **10 outbreak districts** had 0 genomes (incl. Boffa: 52 cases; Telimele: 43 cases). Moran's I across 56 outbreak districts = **−0.067** (*p* = 0.587). |
| **2** | **Did weekly sequencing track the WHO epidemic curve?** | `table_input`, `apply_ruleset`, `case_series`, `chart_output` | Cleans three Ion Torrent spellings in `platform`; compares weekly sequenced genomes (`1,610`) against weekly WHO cases (`21,803` across 99 weeks) by country and highlights portable MinION sequencing in Guinea in spring 2015 (`75` genomes in 2015-Q2). Both charts shade each country's **national surge**, computed by `scripts/build-project.mjs` from `data/who-weekly-cases.csv` as the first to the last week its districts' cases were at or above half its busiest week: Liberia `2014-08-11` to `2014-10-06` (peak `2014-09-15`, 530 cases), Sierra Leone `2014-09-15` to `2014-12-29` (peak `2014-11-24`, 669), Guinea `2014-09-22` to `2014-12-22` (peak `2014-12-15`, 222). |
| **3** | **The GP82 (A82V) sweep across three countries** | `study_area`, `table_input`, `select_rows`, `apply_ruleset`, `case_series`, `two_by_two`, `rate`, `join_table_to_area`, `map_output`, `chart_output`, `table_output` | Derived `GP82-V` reached **99.6%** (1,235/1,240) in Sierra Leone & Liberia vs. **67.7%** (247/365) in Guinea (proportion ratio **1.47**, 95% CI 1.37–1.58, Katz log), while ancestral `GP82-A` persisted in Guinea (`32.3%`, appearing as `20.7%` overall in 2015-Q2 when MinION scaled up in Guinea). The GP82 map carries three context layers, each switched on its own: the **crossing** from Gueckedou into Kailahun and Kenema, drawn between the districts' own centres with an arrowhead each; the **10 outbreak districts with no genomes**, outlined and named with their case counts; and the **three country outlines**, solid, thick and red, from Natural Earth 1:50m. |
| **4** | **What drove sequencing effort and viral introductions across districts?** | `table_input`, `select_rows`, `regression`, `table_output` | Poisson (overdispersed, country-adjusted): **RR = 1.074** genomes per 100 WHO cases (*p* = 3.0 × 10⁻¹⁰). Linear: **+1.47** Dudas et al. inferred introductions per 100 WHO cases (*p* = 8.0 × 10⁻¹¹). |
| **5** | **Across 18 sequencing studies: GP82-V and metadata completeness** | `table_input`, `pool_estimates`, `table_output`, `chart_output` | Logit random-effects (Paule-Mandel + modified Hartung-Knapp): `GP82-V` Guinea **69.2%** vs. Liberia **97.9%** and Sierra Leone **97.6%** (between-country *Q* = 28.41, *p* < 0.0001). District completeness heterogeneity **I² = 73%–81%** within countries (*Q* = 0.86, *p* = 0.65). Each pooled table is drawn as a forest plot: one point per study with its 95% interval, grouped by country, that country's pooled estimate last. |

---

## Epidemiological & Epistemic Guardrails

1. **A blank district on a genome map is not zero cases.** Ten districts with WHO Ebola cases had zero sequenced genomes (`149` cases total), and `224` of `1,610` genomes lacked an admin-2 district (`18` more in Sierra Leone were recorded only as unsplit `WesternArea`).
2. **Sequenced isolates are not a random sample.** Coverage varied 3.6× across countries and from `0%` to `50%` across outbreak districts.
3. **Collection date is not symptom onset date.** Twenty-nine of the 1,610 dates were imputed by sequential sample-ID bracketing (flagged in `date_source`).
4. **Genetic closeness or variant share is not proof of transmission direction.** With 93% of cases unsequenced, genetic similarity reflects shared ancestry rather than direct person-to-person transmission, and the observational `GP82-V` contrast is not a controlled measure of viral fitness.
5. **Upstream phylogeographic outputs stay labelled as upstream.** District `introductions` and `persistence_days_mean` in Workflow 4 come from Dudas et al.'s BEAST analysis, not from Fieldwork.

---

## Licensing & Provenance

- **Data (`data/*.csv`) & Story Map diagrams (`notes/*.png`):** Derived from [`ebov/space-time`](https://github.com/ebov/space-time) pinned at commit `9db59a4cee2c9bbe039fee10776e7a3e6f94d3f4` — **CC BY-SA 4.0** (full text in [`LICENSE`](LICENSE)).
- **Boundaries (`geo/west-africa-63-districts.geojson`):** Combined from geoBoundaries `gbOpen` (`GIN/ADM2`, `LBR/ADM1`, `SLE/ADM2`) — **CC BY 3.0 IGO**. No GADM non-commercial polygons are redistributed.
- **Scripts (`scripts/`):** Apache-2.0.
- Full digests, URLs, and data-quality findings are recorded in [`provenance.json`](provenance.json) and [`NOTICE.txt`](NOTICE.txt).

---

## Reproducing Locally

```bash
# 1. Regenerate data/ and geo/ from the pinned source files
python3 scripts/prepare.py --source-dir /path/to/pinned/raw/files

# 2. Re-render the five plain-language mental-model diagrams in notes/
node scripts/render-diagrams.mjs

# 3. Rebuild and headlessly verify fieldwork-project.json.gz (5 workflows + Story Map + round-trip)
node scripts/build-project.mjs
```
