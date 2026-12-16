#!/usr/bin/env node
/** Build and headlessly verify fieldwork-project.json.gz for the West Africa Ebola (2013-2016)
 *  genomic epidemiology worked example against Fieldwork 0.228.0.
 *
 *  Uses Fieldwork's own dataTable, wideDataTable, unitsFromFile, validateWorkflow,
 *  executeWorkflow, tidyLayout, crossings, and projectDocument so every node, edge,
 *  and payload conforms to the application's contract by construction.
 */
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {gunzipSync, gzipSync} from 'node:zlib';
import {join} from 'node:path';
import {runInThisContext} from 'node:vm';

const REPO = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const FW = process.env.FIELDWORK || '/Users/hermantolentino/workspace/digitaltwin-ph/fieldwork-spike-genomic-b1';

const {executeWorkflow, validateWorkflow} = await import(join(FW, 'build/core.js'));
const {parseAuspiceJson} = await import(join(FW, 'build/phylo-tree.js'));
const {dataTable, wideDataTable, declaredUnits} = await import(join(FW, 'build/data-table.js'));
const {unitsFromFile} = await import(join(FW, 'build/boundary-source.js'));
const {tidyLayout, crossings} = await import(join(FW, 'build/layout.js'));
const {projectDocument, readProjectDocument, workflowOfProject} = await import(join(FW, 'build/project-document.js'));
const {assignPayloadRefs, validateProject} = await import(join(FW, 'build/project.js'));
const {readNotes} = await import(join(FW, 'build/notes.js'));
const {readNoteImage, readNoteImagePayload, noteImageDigest} = await import(join(FW, 'build/note-image.js'));
const {WRITTEN_IN_WORKFLOW} = await import(join(FW, 'build/rulesets.js'));
const {defaultSpatialReference} = await import(join(FW, 'build/spatial-reference.js'));
const {boundaryFingerprint} = await import(join(FW, 'build/study-area.js'));
const {readStory} = await import(join(FW, 'build/story-map.js'));

globalThis.self = globalThis;
runInThisContext(readFileSync(join(FW, 'vendor/eye-21.1.24.js'), 'utf8'), {filename: 'eye.js'});
const reason = async input => (await eyereasoner.n3reasoner(input, undefined, {outputType: 'quads'}))
  .map(q => ({subject: q.subject.value, predicate: q.predicate.value, object: q.object.value}));

const sha256 = buf => createHash('sha256').update(buf).digest('hex');

/** Minimal RFC-4180 CSV parser (handles quoted fields and commas). */
function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell); cell = '';
    } else if (ch === '\r') {
      continue;
    } else if (ch === '\n') {
      row.push(cell); rows.push(row); row = []; cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  const headers = rows[0];
  return {headers, rows: rows.slice(1).filter(r => r.some(v => v !== ''))};
}

function loadCsv(rel) {
  const full = join(REPO, rel);
  const raw = readFileSync(full);
  const {headers, rows} = parseCsv(raw.toString('utf8'));
  return {filename: rel.split('/').pop(), bytes: raw.length, sha256: sha256(raw), headers, rows};
}

function makeLongTableNode(id, label, file, {keys, valueField, unit, numericKeys}) {
  let table = dataTable({headers: file.headers, rows: file.rows}, {keys, valueField, unit});
  if (numericKeys) {
    table = declaredUnits(table, Object.fromEntries(Object.entries(numericKeys).map(([k, u]) => [k, {unit: u, confirmed: true}]))).table;
  }
  return {
    id, type: 'table_input', x: 0, y: 0,
    params: {
      label, keys: table.keys, valueField: table.valueField, unit,
      ...(numericKeys ? {numericKeys} : {}),
      source: {filename: file.filename, bytes: file.bytes, sha256: file.sha256, rows: file.rows.length},
      data: table,
    },
  };
}

function makeWideTableNode(id, label, file, {subjectKeys, valueColumns, unit, measureKey = 'measure'}) {
  const base = wideDataTable({headers: file.headers, rows: file.rows}, {
    keys: subjectKeys, valueFields: valueColumns, measureKey, valueField: 'value', unit,
  });
  const table = {...base, wide: {measureKey, subjectKeys}};
  return {
    id, type: 'table_input', x: 0, y: 0,
    params: {
      label, keys: table.keys, valueField: table.valueField, unit,
      source: {filename: file.filename, bytes: file.bytes, sha256: file.sha256, rows: file.rows.length},
      data: table,
    },
  };
}

// Load data files & 63-unit geoBoundaries GeoJSON
const genomesCsv = loadCsv('data/makona-1610-genomes.csv');
const studiesCsv = loadCsv('data/makona-1610-studies.csv');
const districtsCsv = loadCsv('data/district-summary.csv');
const weeklyCsv = loadCsv('data/who-weekly-cases.csv');

/** THE THREE COUNTRIES' OUTLINES, as the study area carries them for context (0.216): one geometry whose parts follow
 *  the first country's, and one provenance for each country, because a licence is the country's own and not the
 *  region's to inherit. Natural Earth 1:50m draws all three, so the borders they share are drawn once. */
const countryOutlineRaw = JSON.parse(readFileSync(join(REPO, 'geo/west-africa-3-countries-adm0.geojson'), 'utf8'));
const countryOutlineGeometry = {
  type: 'MultiPolygon',
  coordinates: countryOutlineRaw.features.flatMap(f =>
    f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates),
};
const countryOutlineProvenance = countryOutlineRaw.features.map(f => {
  const parts = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const vertices = parts.reduce((n, poly) => n + poly.reduce((m, ring) => m + ring.length, 0), 0);
  return {
    boundaryID: `${f.properties.shapeISO}-ADM0-NE50M`,
    unitID: f.properties.shapeISO,
    unitName: f.properties.shapeName,
    source: f.properties.source,
    licence: f.properties.licence,
    licenceSource: 'https://www.naturalearthdata.com/about/terms-of-use/',
    yearRepresented: '2022',
    canonical: 'country',
    retrievedFrom: 'geo/west-africa-3-countries-adm0.geojson',
    retrievedAt: '2026-12-16T00:00:00.000Z',
    vertices,
    publishedHash: boundaryFingerprint({type: f.geometry.type, coordinates: f.geometry.coordinates}),
    cartographic: {scale: '1:50,000,000'},
  };
});

/** THE DISTRICT CENTRES THE CROSSING IS DRAWN BETWEEN, area-weighted from the example's own 63 polygons rather than
 *  typed in, so a line always ends inside the district it names. */
function districtCentre(name) {
  const feature = geoJson.features.find(f => f.properties.shapeName === name);
  if (!feature) throw new Error(`No district named ${name} in the 63-district file`);
  const polys = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
  let ax = 0, ay = 0, total = 0;
  for (const poly of polys) {
    const ring = poly[0];
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < ring.length; i++) {
      const [x0, y0] = ring[i], [x1, y1] = ring[(i + 1) % ring.length];
      const cross = x0 * y1 - x1 * y0;
      a += cross; cx += (x0 + x1) * cross; cy += (y0 + y1) * cross;
    }
    if (a === 0) continue;
    a *= 0.5;
    ax += (cx / (6 * a)) * Math.abs(a); ay += (cy / (6 * a)) * Math.abs(a); total += Math.abs(a);
  }
  return [Number((ax / total).toFixed(6)), Number((ay / total).toFixed(6))];
}

/** THE OUTLINES OF THE OUTBREAK DISTRICTS WITH NO GENOMES, as lines: each district in the summary with WHO cases and
 *  no sequenced genomes, named with its case count, so switching the layer on says what the shading cannot. */
function blindSpotOutlines() {
  const at = (name) => districtsCsv.headers.indexOf(name);
  const district = at('district'), country = at('country'), cases = at('who_cases'), genomes = at('sequenced_genomes');
  const blind = districtsCsv.rows
    .filter(r => Number(r[cases] || 0) > 0 && Number(r[genomes] || 0) === 0)
    .map(r => ({name: r[district], country: r[country], cases: Number(r[cases])}));
  return blind.map(({name, country: where, cases: n}) => {
    const feature = geoJson.features.find(f => f.properties.shapeName === name);
    if (!feature) throw new Error(`No district named ${name} in the 63-district file`);
    const polys = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
    return {
      type: 'Feature', id: `no-genomes-${feature.properties.shapeID}`,
      properties: {name: `${name}, ${where}: ${n.toLocaleString('en')} WHO cases, no genomes`, who_cases: n},
      geometry: {type: 'MultiLineString', coordinates: polys.flatMap(poly => poly)},
    };
  });
}

/** EACH COUNTRY'S NATIONAL SURGE, computed from the WHO weekly file rather than read off a published
 *  narrative: its districts' cases summed by week, then the first and last week at or above half that
 *  country's busiest week. The weeks between them are inside the window whether or not each one clears
 *  the half, because a surge is a period and not a set of weeks. Half the peak is stated in the charts'
 *  subtitles, so a reader can recompute the shading from the same column. */
function surgeWindows(file, {share = 0.5} = {}) {
  const at = (name) => file.headers.indexOf(name);
  const country = at('country'), week = at('week_start'), cases = at('who_cases');
  const weekly = new Map();
  for (const row of file.rows) {
    const by = weekly.get(row[country]) ?? new Map();
    by.set(row[week], (by.get(row[week]) ?? 0) + Number(row[cases] || 0));
    weekly.set(row[country], by);
  }
  return [...weekly].map(([name, by]) => {
    const weeks = [...by].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);
    const peak = Math.max(...weeks.map(([, n]) => n));
    const surging = weeks.filter(([, n]) => n >= peak * share);
    return {from: surging[0][0], to: surging.at(-1)[0], label: `${name} surge`,
      peakWeek: weeks.find(([, n]) => n === peak)[0], peak};
  }).sort((a, b) => a.from < b.from ? -1 : a.from > b.from ? 1 : 0);
}
const surges = surgeWindows(weeklyCsv);
const surgePeriods = surges.map(({from, to, label}) => ({from, to, label}));
const surgeSaid = surges.map(s => `${s.label} ${s.from} to ${s.to}, peak week ${s.peakWeek} (${s.peak} cases)`).join('; ');

const geoPath = join(REPO, 'geo/west-africa-63-districts.geojson');
const geoRaw = readFileSync(geoPath);
const geoJson = JSON.parse(geoRaw.toString('utf8'));
const unitList = geoJson.features.map(f => ({
  id: f.properties.shapeID, name: f.properties.shapeName, geometry: f.geometry,
}));

function makeStudyAreaNode(id, label = 'Guinea, Liberia and Sierra Leone (63 units)') {
  const allRings = [];
  const unitParts = [];
  for (const u of unitList) {
    const geom = u.geometry;
    const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
    for (const poly of polys) {
      allRings.push(poly);
      unitParts.push({id: u.id, name: u.name});
    }
  }
  const geometry = {type: 'MultiPolygon', coordinates: allRings};
  const vertexCount = allRings.reduce((n, poly) => n + poly.reduce((m, r) => m + r.length, 0), 0);
  return {
    id, type: 'study_area', x: 0, y: 0,
    params: {
      source: 'drawn',
      label,
      selectionMode: 'polygon',
      spatialReference: defaultSpatialReference(),
      geometry,
      // THE THREE COUNTRIES' OUTLINES, for context only (the practitioner, 2026-12-16: *"The country borders are not
      // visible so hard to differentiate Guinea from Liberia and Sierra Leone"*). Natural Earth 1:50m for all three,
      // not geoBoundaries, because one source draws the borders they share once: geoBoundaries has no Guinea ADM0
      // outside its share-alike set, and mixing sources leaves slivers along the Guinea-Sierra Leone border the map
      // would draw as real. Drawn, never measured against.
      countryOutline: {
        geometry: countryOutlineGeometry,
        provenance: countryOutlineProvenance[0],
        others: countryOutlineProvenance.slice(1),
      },
      boundary: {
        boundaryID: 'GIN-ADM2+LBR-ADM1+SLE-ADM2',
        unitID: unitList.map(u => u.id).join(' '),
        unitName: unitList.map(u => u.name).join(', '),
        source: 'WFP, UNMIL, Government of Sierra Leone, and OCHA ROWCA via geoBoundaries gbOpen',
        licence: 'Creative Commons Attribution 3.0 Intergovernmental Organisations (CC BY 3.0 IGO)',
        licenceSource: 'https://www.geoboundaries.org/api/current/gbOpen/',
        yearRepresented: '2017–2021',
        canonical: 'prefecture / county / district',
        retrievedFrom: 'geo/west-africa-63-districts.geojson',
        retrievedAt: '2026-12-13T11:30:00.000Z',
        units: unitParts,
        vertices: vertexCount,
        publishedHash: boundaryFingerprint(geometry),
      },
    },
  };
}

const writtenPin = (kind = 'table') => ({
  id: WRITTEN_IN_WORKFLOW, version: '1.0.0',
  title: 'Rules written in this workflow',
  inputs: [['subjects', kind]], output: kind,
});

function layoutWorkflow(wf) {
  const pos = tidyLayout(wf);
  for (const n of wf.nodes) {
    const p = pos.get(n.id);
    if (p) { n.x = p.x; n.y = p.y; }
  }
  return wf;
}

const edge = (id, from, to, port) => ({id, from, to, port});
const U_COUNT = 'http://qudt.org/vocab/unit/NUM';

// =========================================================================
// WORKFLOW 1: Genomes vs. WHO Cases — Where Did Surveillance Look?
// =========================================================================
const wf1 = layoutWorkflow({
  schema: 'fieldwork/workflow/1',
  name: 'Where did genomic surveillance look across 63 districts?',
  nodes: [
    makeStudyAreaNode('area'),
    makeWideTableNode('districts_wide', 'District genomes and WHO cases', districtsCsv, {
      subjectKeys: ['country', 'district'],
      valueColumns: ['who_cases', 'sequenced_genomes', 'pop_size'],
      unit: 'cases or genomes',
    }),
    makeLongTableNode('districts_long', 'District counts for blind-spot rules', districtsCsv, {
      keys: ['country', 'district', 'who_cases'],
      valueField: 'sequenced_genomes',
      unit: 'genomes',
      numericKeys: {who_cases: 'cases'},
    }),
    {
      id: 'cov_rate', type: 'rate', x: 0, y: 0,
      params: {
        label: 'Sequencing coverage (% of WHO cases)',
        source: 'table', tableForm: 'long', measureKey: 'measure',
        numeratorField: 'sequenced_genomes', denominatorField: 'who_cases',
        groupBy: 'district', denominatorUnit: 'people', rateKind: 'proportion',
        multiplier: 100, minimumDenominator: 1,
        numeratorPeriod: 'March 2014 to October 2015 (1,368 district-placed Makona genomes)',
        denominatorVintage: 'WHO cumulative district cases 2014–2015 via Dudas et al. (2017)',
      },
    },
    {
      id: 'country_totals', type: 'group_table', x: 0, y: 0,
      params: {label: 'Country totals (WHO cases and genomes)', by: ['country', 'measure']},
    },
    {
      id: 'country_rate', type: 'rate', x: 0, y: 0,
      params: {
        label: 'Country sequencing coverage (%)',
        source: 'table', tableForm: 'long', measureKey: 'measure',
        numeratorField: 'sequenced_genomes', denominatorField: 'who_cases',
        groupBy: 'country', denominatorUnit: 'people', rateKind: 'proportion',
        multiplier: 100, minimumDenominator: 1,
        numeratorPeriod: 'March 2014 to October 2015 (district-placed genomes)',
        denominatorVintage: 'WHO cumulative cases 2014–2015 via Dudas et al. (2017)',
      },
    },
    {
      id: 'blind_spots', type: 'apply_ruleset', x: 0, y: 0,
      params: {
        label: 'Classify surveillance coverage and blind spots',
        ruleset: writtenPin('table'),
        parameters: {},
        authored: {
          title: 'Surveillance blind-spot classification',
          description: 'Flags districts that reported WHO Ebola cases with zero sequenced genomes (such as Boffa and Telimele in Guinea) separately from districts with no reported cases.',
          mustNotBeReadAs: 'Zero sequenced genomes does not mean zero Ebola cases; sequencing coverage varied from 0% to 50% across outbreak districts.',
          parameters: [],
          fields: [
            {attribute: 'who_cases', predicate: 'fwa:whoCases', kind: 'number', unit: U_COUNT},
            {attribute: 'sequenced_genomes', predicate: 'fwa:genomes', kind: 'number', unit: U_COUNT},
          ],
          rules: [
            {any: [{all: [{field: 'fwa:whoCases', comparator: 'equals', value: 0}]}],
              then: [{predicate: 'fwa:surveillanceStatus', column: 'surveillance_status', value: 'fwa:No_WHO_cases'}]},
            {any: [{all: [{field: 'fwa:whoCases', comparator: 'greaterThan', value: 0}, {field: 'fwa:genomes', comparator: 'equals', value: 0}]}],
              then: [{predicate: 'fwa:surveillanceStatus', column: 'surveillance_status', value: 'fwa:Outbreak_with_zero_genomes'}]},
            {any: [{all: [{field: 'fwa:genomes', comparator: 'greaterThan', value: 0}]}],
              then: [{predicate: 'fwa:surveillanceStatus', column: 'surveillance_status', value: 'fwa:Sequenced'}]},
          ],
        },
      },
    },
    {
      id: 'join_cases', type: 'join_table_to_area', x: 0, y: 0,
      params: {label: 'WHO cases on 63 districts', keyField: 'district', normalisation: 'fuzzy', valueColumn: 'who_cases'},
    },
    {
      id: 'join_cov', type: 'join_table_to_area', x: 0, y: 0,
      params: {label: 'Sequencing coverage on 63 districts', keyField: 'district', normalisation: 'fuzzy'},
    },
    {
      id: 'moran_cov', type: 'spatial_autocorrelation', x: 0, y: 0,
      params: {label: 'Spatial clustering of sequencing coverage (Moran’s I)', measure: 'value', valueField: 'per 100 people', shuffles: 999, seed: 20160623},
    },
    {
      id: 'map_cases', type: 'map_output', x: 0, y: 0,
      params: {
        label: 'WHO Ebola cases across 63 districts',
        mapTitle: 'Cumulative WHO Ebola cases across Guinea, Liberia, and Sierra Leone',
        // The three countries told apart on every map of them (the practitioner, 2026-12-16).
        outlineStyle: {line: 'solid', width: 'thick', colour: '#c0392b'},
        sourceNote: 'WHO district case counts compiled in Dudas et al., Nature 2017 (ebov/space-time, CC BY-SA 4.0); boundaries via geoBoundaries (CC BY 3.0 IGO).',
      },
    },
    {
      id: 'map_cov', type: 'map_output', x: 0, y: 0,
      params: {
        label: 'Sequencing coverage and spatial clusters',
        mapTitle: 'Sequenced genomes per 100 WHO Ebola cases, with local Moran clusters',
        // The three countries told apart on every map of them (the practitioner, 2026-12-16).
        outlineStyle: {line: 'solid', width: 'thick', colour: '#c0392b'},
        sourceNote: '1,368 district-placed Makona genomes vs. 21,803 WHO cases (224 genomes lack district; 18 labelled WesternArea unsplit). Dudas et al., Nature 2017 (CC BY-SA 4.0).',
      },
    },
    {
      id: 'chart_country', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'Sequencing coverage by country',
        chartTitle: 'District-placed genomes per 100 WHO Ebola cases by country',
        subtitle: 'Guinea (9.1%) and Sierra Leone (7.1%) were sequenced roughly 3× more intensively than Liberia (2.5%).',
        sourceNote: 'Dudas et al., Nature 2017 (ebov/space-time@9db59a4c, CC BY-SA 4.0).',
      },
    },
    {
      id: 'tbl_blind', type: 'table_output', x: 0, y: 0,
      params: {label: 'District surveillance blind spots', inputMode: 'table'},
    },
  ],
  edges: [
    edge('e1', 'districts_wide', 'cov_rate', 'records'),
    edge('e2', 'districts_wide', 'country_totals', 'records'),
    edge('e3', 'country_totals', 'country_rate', 'records'),
    edge('e4', 'country_rate', 'chart_country', 'records'),
    edge('e5', 'districts_long', 'blind_spots', 'subjects'),
    edge('e6', 'blind_spots', 'tbl_blind', 'table'),
    edge('e7', 'districts_wide', 'join_cases', 'records'),
    edge('e8', 'area', 'join_cases', 'area'),
    edge('e9', 'join_cases', 'map_cases', 'polygons'),
    edge('e10', 'area', 'map_cases', 'area'),
    edge('e11', 'cov_rate', 'join_cov', 'records'),
    edge('e12', 'area', 'join_cov', 'area'),
    edge('e13', 'join_cov', 'moran_cov', 'polygons'),
    edge('e14', 'moran_cov', 'map_cov', 'polygons'),
    edge('e15', 'area', 'map_cov', 'area'),
  ],
});

// =========================================================================
// WORKFLOW 2: Epidemic Curves — Weekly Sequenced Genomes vs. WHO Cases & Platforms
// =========================================================================
const wf2 = layoutWorkflow({
  schema: 'fieldwork/workflow/1',
  name: 'Did weekly sequencing track the WHO epidemic curve?',
  nodes: [
    makeLongTableNode('genomes', '1,610 Makona EBOV genomes', genomesCsv, {
      keys: ['sample_id', 'country', 'district', 'date', 'date_source', 'platform', 'sequencing_lab', 'reference', 'gp82'],
      valueField: 'genomes',
      unit: 'genomes',
    }),
    makeLongTableNode('who_weekly', 'Weekly WHO cases (63 districts)', weeklyCsv, {
      keys: ['week_start', 'country', 'district'],
      valueField: 'who_cases',
      unit: 'WHO cases/week',
    }),
    {
      id: 'clean_plat', type: 'apply_ruleset', x: 0, y: 0,
      params: {
        label: 'Standardize sequencing platform spellings',
        ruleset: writtenPin('table'),
        parameters: {},
        authored: {
          title: 'Standardize sequencing platform names',
          description: 'Reconciles three Ion Torrent spellings in the raw metadata (IonTorrent and Ion Torrent with/without trailing spaces) alongside Illumina, MinION, and Sanger.',
          mustNotBeReadAs: 'Platform counts reflect laboratory capacity and protocol choices over time, not viral prevalence.',
          parameters: [],
          fields: [{attribute: 'platform', predicate: 'fwa:platform', kind: 'term'}],
          otherwise: [{predicate: 'fwa:platformClean', value: 'fwa:Unknown'}],
          rules: [
            {any: [{all: [{field: 'fwa:platform', comparator: 'contains', value: 'illumina'}]}],
              then: [{predicate: 'fwa:platformClean', column: 'platform_clean', value: 'fwa:Illumina'}]},
            {any: [{all: [{field: 'fwa:platform', comparator: 'contains', value: 'torrent'}]}],
              then: [{predicate: 'fwa:platformClean', column: 'platform_clean', value: 'fwa:Ion_Torrent'}]},
            {any: [{all: [{field: 'fwa:platform', comparator: 'contains', value: 'minion'}]}],
              then: [{predicate: 'fwa:platformClean', column: 'platform_clean', value: 'fwa:MinION'}]},
            {any: [{all: [{field: 'fwa:platform', comparator: 'contains', value: 'sanger'}]}],
              then: [{predicate: 'fwa:platformClean', column: 'platform_clean', value: 'fwa:Sanger'}]},
          ],
        },
      },
    },
    {
      id: 'genomes_by_country', type: 'case_series', x: 0, y: 0,
      params: {label: 'Weekly sequenced genomes by country', source: 'table', dateField: 'date', dateKind: 'other', period: 'week', splitBy: 'country', rowAsCase: true},
    },
    {
      id: 'genomes_by_plat', type: 'case_series', x: 0, y: 0,
      params: {label: 'Weekly genomes by sequencing platform', source: 'table', dateField: 'date', dateKind: 'other', period: 'week', splitBy: 'platform_clean', rowAsCase: true},
    },
    {
      id: 'who_by_country', type: 'case_series', x: 0, y: 0,
      params: {label: 'Weekly WHO cases by country', source: 'table', dateField: 'week_start', dateKind: 'other', period: 'week', splitBy: 'country'},
    },
    {
      id: 'chart_gen_country', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'Weekly sequenced genomes by country',
        chartTitle: 'Sequenced Makona EBOV genomes by week and country (2014–2015)',
        subtitle: 'Shaded: each country’s national surge, the weeks its WHO cases were at or above half its busiest week. Collection dates (29 of 1,610 imputed by sequential bracketing). Collection date is not symptom onset date.',
        periods: surgePeriods,
        sourceNote: 'Dudas et al., Nature 2017 (ebov/space-time@9db59a4c, CC BY-SA 4.0).',
      },
    },
    {
      id: 'chart_who_country', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'Weekly WHO Ebola cases by country',
        chartTitle: 'WHO weekly Ebola cases by country across 63 districts (2014–2015)',
        subtitle: 'Shaded: each country’s national surge, the weeks at or above half its busiest week. Compare the Liberia peak in late 2014 against the sparse Liberia genome curve above.',
        periods: surgePeriods,
        sourceNote: 'WHO weekly case series via Dudas et al., Nature 2017 (EBOV_maxCases.csv, CC BY-SA 4.0).',
      },
    },
    {
      id: 'chart_plat', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'Sequencing platforms over time',
        chartTitle: 'Weekly EBOV genomes by sequencing platform (Illumina, Ion Torrent, MinION)',
        subtitle: 'Portable Oxford Nanopore MinION sequencing (Quick et al.) arrives in Guinea in spring 2015.',
        sourceNote: 'Dudas et al., Nature 2017 (ebov/space-time@9db59a4c, CC BY-SA 4.0).',
      },
    },
  ],
  edges: [
    edge('e1', 'genomes', 'clean_plat', 'subjects'),
    edge('e2', 'clean_plat', 'genomes_by_country', 'cases'),
    edge('e3', 'clean_plat', 'genomes_by_plat', 'cases'),
    edge('e4', 'who_weekly', 'who_by_country', 'cases'),
    edge('e5', 'genomes_by_country', 'chart_gen_country', 'records'),
    edge('e6', 'who_by_country', 'chart_who_country', 'records'),
    edge('e7', 'genomes_by_plat', 'chart_plat', 'records'),
  ],
});

// =========================================================================
// WORKFLOW 3: The GP82 (A82V) Sweep Across Guinea, Sierra Leone, and Liberia
// =========================================================================
const wf3 = layoutWorkflow({
  schema: 'fieldwork/workflow/1',
  name: 'How fast did GP82 (A82V) sweep across three countries?',
  nodes: [
    makeStudyAreaNode('area'),
    makeLongTableNode('genomes', '1,610 Makona EBOV genomes', genomesCsv, {
      keys: ['sample_id', 'country', 'district', 'date', 'gp82'],
      valueField: 'genomes',
      unit: 'genomes',
    }),
    {
      id: 'known_gp82', type: 'select_rows', x: 0, y: 0,
      params: {label: 'Keep genomes with called GP82 (A or V)', keyColumn: 'gp82', values: ['A', 'V']},
    },
    {
      id: 'known_country', type: 'select_rows', x: 0, y: 0,
      params: {label: 'Keep genomes with known country', keyColumn: 'country', values: ['Guinea', 'Sierra Leone', 'Liberia']},
    },
    {
      id: 'region_rule', type: 'apply_ruleset', x: 0, y: 0,
      params: {
        label: 'Group Sierra Leone and Liberia vs. Guinea',
        ruleset: writtenPin('table'),
        parameters: {},
        authored: {
          title: 'Country grouping for GP82-V comparison',
          description: 'Separates Guinea (where ancestral GP82-A persisted in lineage GN-1) from Sierra Leone and Liberia (where GP82-V reached >99.5%).',
          mustNotBeReadAs: 'Observational geographic contrast across sequenced isolates, not a controlled trial of viral fitness.',
          parameters: [],
          fields: [{attribute: 'country', predicate: 'fwa:country', kind: 'term'}],
          otherwise: [{predicate: 'fwa:regionGroup', value: 'fwa:Sierra_Leone_or_Liberia'}],
          rules: [
            {any: [{all: [{field: 'fwa:country', comparator: 'equals', value: 'fwa:Guinea'}]}],
              then: [{predicate: 'fwa:regionGroup', column: 'region_group', value: 'fwa:Guinea'}]},
          ],
        },
      },
    },
    {
      id: 'gp82_series', type: 'case_series', x: 0, y: 0,
      params: {label: 'Quarterly GP82-A vs. GP82-V genomes', source: 'table', dateField: 'date', dateKind: 'other', period: 'quarter', splitBy: 'gp82', rowAsCase: true},
    },
    {
      id: 'gp82_2x2', type: 'two_by_two', x: 0, y: 0,
      params: {
        label: 'GP82-V in Sierra Leone/Liberia vs. Guinea',
        exposureColumn: 'region_group',
        exposed: 'Sierra Leone or Liberia',
        unexposed: 'Guinea',
        outcomeColumn: 'gp82',
        caseValue: 'V',
        nonCaseValue: 'A',
        rowsAreSubjects: true,
        level: 95,
      },
    },
    makeWideTableNode('district_gp82', 'District GP82 counts', districtsCsv, {
      subjectKeys: ['country', 'district'],
      valueColumns: ['gp82_v', 'gp82_known'],
      unit: 'genomes',
    }),
    {
      id: 'gp82_rate', type: 'rate', x: 0, y: 0,
      params: {
        label: 'District GP82-V share (% of called genomes)',
        source: 'table', tableForm: 'long', measureKey: 'measure',
        numeratorField: 'gp82_v', denominatorField: 'gp82_known',
        groupBy: 'district', denominatorUnit: 'people', rateKind: 'proportion',
        multiplier: 100, minimumDenominator: 1,
        numeratorPeriod: 'March 2014 to October 2015 (GP82-V genomes)',
        denominatorVintage: 'All district-placed genomes with unambiguous GP82 (A or V)',
      },
    },
    {
      id: 'join_gp82', type: 'join_table_to_area', x: 0, y: 0,
      params: {label: 'GP82-V share on 63 districts', keyField: 'district', normalisation: 'fuzzy'},
    },
    {
      id: 'chart_gp82', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'Quarterly GP82-A vs. GP82-V sweep',
        chartTitle: 'Quarterly sequenced EBOV genomes by GP82 amino acid (A ancestral vs. V derived)',
        subtitle: 'GP82-V swept to >95% by late 2014, while ancestral GP82-A persisted in Guinea through spring 2015.',
        sourceNote: 'Dudas et al., Nature 2017 (ebov/space-time@9db59a4c, CC BY-SA 4.0).',
      },
    },
    {
      id: 'tbl_2x2', type: 'table_output', x: 0, y: 0,
      params: {label: 'Two-by-two: GP82-V by country group', inputMode: 'table'},
    },
    {
      // WHERE THE VIRUS CROSSED (the practitioner, 2026-12-16: *"the map should show where the crossing happened by a
      // labeled line layer - crossed from Gueckedou to Kailahun and Kenema"*). Two lines between district centres,
      // each named for what it carries; the Map marks their direction with an arrowhead, so the line says which way.
      id: 'crossing', type: 'line_input', x: 0, y: 0,
      params: {
        label: 'Where the virus crossed, Gueckedou into Sierra Leone',
        inputMethod: 'file',
        file: 'crossing-gueckedou-to-sierra-leone.geojson',
        data: {
          kind: 'lines',
          source: 'Drawn between the area-weighted centres of the three districts in geo/west-africa-63-districts.geojson, along the crossing Dudas et al. (Nature 2017) describe.',
          features: [
            {type: 'Feature', id: 'crossing-kailahun', properties: {
              name: 'Gueckedou to Kailahun, 101 of 101 genomes GP82-V'},
              geometry: {type: 'LineString', coordinates: [districtCentre('Gueckedou'), districtCentre('Kailahun')]}},
            {type: 'Feature', id: 'crossing-kenema', properties: {
              name: 'Gueckedou to Kenema, 75 of 75 genomes GP82-V'},
              geometry: {type: 'LineString', coordinates: [districtCentre('Gueckedou'), districtCentre('Kenema')]}},
          ],
        },
      },
    },
    {
      // THE TEN OUTBREAK DISTRICTS WITH NO GENOMES, as a layer a reader can switch off (the practitioner, 2026-12-16:
      // *"the 10 zero genome outbreak districts should be a layer on the map that can be turned on and off for
      // amplified cognition"*). Their outlines, because a Map draws one polygon layer and that one is the GP82 shading.
      id: 'blind_spots', type: 'line_input', x: 0, y: 0,
      params: {
        label: 'Outbreak districts with no genomes',
        inputMethod: 'file',
        file: 'outbreak-districts-with-no-genomes.geojson',
        data: {
          kind: 'lines',
          source: 'The outlines of the districts in data/district-summary.csv with WHO cases and no sequenced genomes.',
          features: blindSpotOutlines(),
        },
      },
    },
    {
      id: 'map_gp82', type: 'map_output', x: 0, y: 0,
      params: {
        label: 'Where GP82-V fixed vs. where GP82-A persisted',
        mapTitle: 'Sequenced patient genomes carrying GP82-V (%) across 63 districts',
        // THE THREE COUNTRIES TOLD APART (the practitioner, 2026-12-16): solid, thick and red over the district
        // shading, which is what the Map's outline choice is for (0.216).
        outlineStyle: {line: 'solid', width: 'thick', colour: '#c0392b'},
        // Each crossing line says which way it runs.
        lineArrows: 'all',
        // Two line layers: the crossing, and the districts with no genomes, each switched on its own.
        linesInputCount: 2,
        sourceNote: 'Percentage of sequenced patient genomes with GP82-V (unshaded districts had 0 district-placed genomes). Dudas et al., Nature 2017 (CC BY-SA 4.0); geoBoundaries (CC BY 3.0 IGO).',
      },
    },
  ],
  edges: [
    edge('e1', 'genomes', 'known_gp82', 'records'),
    edge('e2', 'known_gp82', 'known_country', 'records'),
    edge('e3', 'known_country', 'region_rule', 'subjects'),
    edge('e4', 'region_rule', 'gp82_series', 'cases'),
    edge('e5', 'region_rule', 'gp82_2x2', 'records'),
    edge('e6', 'gp82_series', 'chart_gp82', 'records'),
    edge('e7', 'gp82_2x2', 'tbl_2x2', 'table'),
    edge('e8', 'district_gp82', 'gp82_rate', 'records'),
    edge('e9', 'gp82_rate', 'join_gp82', 'records'),
    edge('e10', 'area', 'join_gp82', 'area'),
    edge('e11', 'join_gp82', 'map_gp82', 'polygons'),
    edge('e12', 'area', 'map_gp82', 'area'),
    edge('e13', 'crossing', 'map_gp82', 'lines'),
    edge('e14', 'blind_spots', 'map_gp82', 'lines_2'),
  ],
});

// =========================================================================
// WORKFLOW 4: What Drove Sampling Effort and Viral Introductions?
// =========================================================================
const wf4 = layoutWorkflow({
  schema: 'fieldwork/workflow/1',
  name: 'What drove sequencing effort and viral introductions across districts?',
  nodes: [
    makeLongTableNode('seq_table', 'District genomes and WHO cases', districtsCsv, {
      keys: ['country', 'district', 'who_cases', 'pop_size'],
      valueField: 'sequenced_genomes',
      unit: 'genomes',
      numericKeys: {who_cases: 'cases', pop_size: 'people'},
    }),
    makeLongTableNode('intro_table', 'District viral introductions (Dudas et al.)', districtsCsv, {
      keys: ['country', 'district', 'who_cases', 'pop_size'],
      valueField: 'introductions',
      unit: 'inferred introductions',
      numericKeys: {who_cases: 'cases', pop_size: 'people'},
    }),
    {
      id: 'outbreak_seq', type: 'select_rows', x: 0, y: 0,
      params: {label: 'Districts with at least 1 WHO case', keyColumn: 'who_cases', values: [], range: {from: '1', to: ''}},
    },
    {
      id: 'outbreak_intro', type: 'select_rows', x: 0, y: 0,
      params: {label: 'Outbreak districts with inferred introductions', keyColumn: 'who_cases', values: [], range: {from: '1', to: ''}},
    },
    {
      id: 'reg_seq', type: 'regression', x: 0, y: 0,
      params: {
        label: 'Sequenced genomes vs. WHO cases (Poisson)',
        family: 'poisson',
        outcome: 'sequenced_genomes',
        exposure: {column: 'who_cases', as: 'numeric', per: 100},
        adjust: [{column: 'country', as: 'categorical'}],
        errors: 'overdispersed',
      },
    },
    {
      id: 'reg_intro', type: 'regression', x: 0, y: 0,
      params: {
        label: 'Viral introductions vs. WHO cases and population (Linear)',
        family: 'linear',
        outcome: 'introductions',
        exposure: {column: 'who_cases', as: 'numeric', per: 100},
        adjust: [{column: 'pop_size', as: 'numeric', per: 100000}],
        errors: 'wald',
      },
    },
    {
      id: 'tbl_reg_seq', type: 'table_output', x: 0, y: 0,
      params: {label: 'Poisson regression: genomes vs. WHO cases', inputMode: 'table'},
    },
    {
      id: 'tbl_reg_intro', type: 'table_output', x: 0, y: 0,
      params: {label: 'Linear regression: introductions vs. cases and population', inputMode: 'table'},
    },
  ],
  edges: [
    edge('e1', 'seq_table', 'outbreak_seq', 'records'),
    edge('e2', 'outbreak_seq', 'reg_seq', 'records'),
    edge('e3', 'reg_seq', 'tbl_reg_seq', 'table'),
    edge('e4', 'intro_table', 'outbreak_intro', 'records'),
    edge('e5', 'outbreak_intro', 'reg_intro', 'records'),
    edge('e6', 'reg_intro', 'tbl_reg_intro', 'table'),
  ],
});

// =========================================================================
// WORKFLOW 5: Across 18 Contributing Sequencing Studies (Pooling & Heterogeneity)
// =========================================================================
const wf5 = layoutWorkflow({
  schema: 'fieldwork/workflow/1',
  name: 'Why do 18 sequencing studies disagree on GP82-V and metadata completeness?',
  nodes: [
    makeWideTableNode('studies', '18 contributing sequencing studies', studiesCsv, {
      subjectKeys: ['reference', 'primary_country'],
      valueColumns: ['gp82_v', 'gp82_known', 'district_known', 'total_genomes'],
      unit: 'genomes',
    }),
    {
      id: 'pool_gp82', type: 'pool_estimates', x: 0, y: 0,
      params: {
        label: 'Pool GP82-V share across 18 studies (by country)',
        studyField: 'reference',
        eventsField: 'gp82_v',
        totalField: 'gp82_known',
        groupBy: 'primary_country',
        estimator: 'paule-mandel',
        hartungKnapp: true,
        model: 'logit',
      },
    },
    {
      id: 'pool_loc', type: 'pool_estimates', x: 0, y: 0,
      params: {
        label: 'Pool district completeness across 18 studies (by country)',
        studyField: 'reference',
        eventsField: 'district_known',
        totalField: 'total_genomes',
        groupBy: 'primary_country',
        estimator: 'paule-mandel',
        hartungKnapp: true,
        model: 'logit',
      },
    },
    {
      id: 'tbl_pool_gp82', type: 'table_output', x: 0, y: 0,
      params: {label: 'Pooled GP82-V share and heterogeneity (I²)', inputMode: 'table'},
    },
    {
      id: 'tbl_pool_loc', type: 'table_output', x: 0, y: 0,
      params: {label: 'Pooled district completeness across 18 studies', inputMode: 'table'},
    },
    // EACH STUDY AND ITS POOL WITH THEIR INTERVALS, the forest plot a pooled table is read beside: the table gives the
    // figures, the chart gives their spread. Keyed by study, so each point is named for the study and its country.
    {
      id: 'chart_pool_gp82', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'GP82-V share: every study and its pool',
        keyColumn: 'reference',
        chartTitle: 'GP82-V share of sequenced genomes, by study and pooled within each country',
        subtitle: 'Each point is one study with its 95% interval; the last point in each country is that country\u2019s pooled estimate (Paule\u2013Mandel random effects, Hartung\u2013Knapp interval).',
        sourceNote: '18 studies compiled from Dudas et al., Nature 2017 (ebov/space-time@9db59a4c, CC BY-SA 4.0).',
      },
    },
    {
      id: 'chart_pool_loc', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'District completeness: every study and its pool',
        keyColumn: 'reference',
        chartTitle: 'Share of a study\u2019s genomes with a recorded district, by study and pooled within each country',
        subtitle: 'Each point is one study with its 95% interval; the last point in each country is that country\u2019s pooled estimate.',
        sourceNote: '18 studies compiled from Dudas et al., Nature 2017 (ebov/space-time@9db59a4c, CC BY-SA 4.0).',
      },
    },
  ],
  edges: [
    edge('e1', 'studies', 'pool_gp82', 'studies'),
    edge('e2', 'studies', 'pool_loc', 'studies'),
    edge('e3', 'pool_gp82', 'tbl_pool_gp82', 'table'),
    edge('e4', 'pool_loc', 'tbl_pool_loc', 'table'),
    edge('e5', 'pool_gp82', 'chart_pool_gp82', 'records'),
    edge('e6', 'pool_loc', 'chart_pool_loc', 'records'),
  ],
});

// =========================================================================
// WORKFLOW 6 (PHASE B): 1,610-GENOME DUDAS 2017 BEAST MCC PHYLOGENY & CLOCK
// =========================================================================
const auspiceRaw = readFileSync(join(REPO, 'data/makona-1610-mcc-auspice.json'), 'utf8');
const makonaTree = parseAuspiceJson(auspiceRaw, {
  branchUnit: 'years',
  title: 'West Africa Ebola Makona phylogeny (1,610 genomes, Dudas et al. 2017)',
});

const wf6 = layoutWorkflow({
  schema: 'fieldwork/workflow/1',
  name: 'How does the 1,610-genome Ebola phylogeny unfold across countries and time?',
  nodes: [
    {
      id: 'tree_makona', type: 'tree_input', x: 0, y: 0,
      params: {
        label: 'West Africa Ebola Makona phylogeny (1,610 genomes)',
        format: 'auspice-v2',
        branchUnit: 'years',
        requireRooted: true,
        colorBy: 'country',
        sourceInfo: {fileName: 'data/makona-1610-mcc-auspice.json', format: 'auspice-v2'},
        data: makonaTree,
      },
    },
    {
      id: 'reg_clock', type: 'regression', x: 0, y: 0,
      params: {
        label: 'Root-to-tip linear regression on sampling date (1,610 tips)',
        family: 'linear',
        outcome: 'root_to_tip',
        exposure: {column: 'num_date', as: 'numeric'},
        adjust: [],
        errors: 'wald',
      },
    },
    {
      id: 'grp_div', type: 'group_table', x: 0, y: 0,
      params: {label: 'Mean time from epidemic root by country', by: ['country'], aggregate: 'mean'},
    },
    {
      id: 'chart_div', type: 'chart_output', x: 0, y: 0,
      params: {
        label: 'Mean time from Guéckédou root by country',
        keyColumn: 'country',
        chartTitle: 'Mean phylogenetic distance from the late-2013 Guéckédou root across 1,610 Ebola genomes',
        subtitle: 'Derived directly from Dudas et al. (Nature 2017) 1,610-genome BEAST MCC time-scaled tree (root ~Dec 2013).',
        sourceNote: 'Dudas et al., Nature 2017 (ebov/space-time @ 9db59a4c, CC BY-SA 4.0).',
      },
    },
    {
      id: 'tbl_clock', type: 'table_output', x: 0, y: 0,
      params: {label: 'Molecular-clock root-to-tip regression estimates', inputMode: 'table'},
    },
  ],
  edges: [
    edge('e1', 'tree_makona', 'reg_clock', 'records'),
    edge('e2', 'reg_clock', 'tbl_clock', 'table'),
    edge('e3', 'tree_makona', 'grp_div', 'records'),
    edge('e4', 'grp_div', 'chart_div', 'records'),
  ],
});

// =========================================================================
// EXECUTE AND VERIFY EVERY SINGLE WORKFLOW HEADLESSLY IN FIELDWORK
// =========================================================================
const workflows = [
  {key: 'west-africa-ebola-genomics-2014/w1', wf: wf1},
  {key: 'west-africa-ebola-genomics-2014/w2', wf: wf2},
  {key: 'west-africa-ebola-genomics-2014/w3', wf: wf3},
  {key: 'west-africa-ebola-genomics-2014/w4', wf: wf4},
  {key: 'west-africa-ebola-genomics-2014/w5', wf: wf5},
  {key: 'west-africa-ebola-genomics-2014/w6', wf: wf6},
];

for (const {key, wf} of workflows) {
  const validated = validateWorkflow(JSON.parse(JSON.stringify(wf)));
  const posMap = new Map(validated.nodes.map(n => [n.id, {x: n.x, y: n.y}]));
  const cross = crossings(validated, posMap);
  const run = await executeWorkflow(validated, reason);
  console.log(`\n=== ${key}: ${wf.name} ===`);
  console.log(`  nodes: ${validated.nodes.length}, edges: ${validated.edges.length}, crossings: ${cross}, outputs: ${run.outputs.length}`);
  if (run.unfinished?.length || run.errors?.length) {
    console.error('  FAILED:', JSON.stringify(run.unfinished || run.errors, null, 2));
    process.exit(1);
  }
  for (const out of run.outputs) {
    const summary = out.rows ? `rows=${out.rows.length}` : out.layers ? `layers=${out.layers.length}` : `kind=${out.kind}`;
    console.log(`  output [${out.nodeId}] "${out.label}": ${summary}`);
    if (out.nodeId === 'tbl_2x2' || out.nodeId === 'tbl_reg_seq' || out.nodeId === 'tbl_reg_intro' || out.nodeId === 'tbl_pool_gp82' || out.nodeId === 'tbl_pool_loc') {
      console.log('   ', out.rows.slice(0, 8).map(r => ({...r.key, value: r.value})));
    }
  }
  for (const r of run.receipts) {
    if (r.nodeId === 'moran_cov' || r.nodeId === 'gp82_2x2' || r.nodeId === 'pool_gp82' || r.nodeId === 'pool_loc' || r.nodeId === 'tree_makona' || r.nodeId === 'reg_clock') {
      console.log(`  receipt [${r.nodeId}]: ${r.method}`);
    }
  }
}

// =========================================================================
// EMBEDDED MENTAL-MODEL DIAGRAMS (notes/*.png -> doc.images)
// =========================================================================
const images = {};
async function loadDiagram(filename, alt, caption) {
  const buf = readFileSync(join(REPO, 'notes', filename));
  const digest = sha256(buf);
  const payload = {kind: 'note-image', mime: 'image/png', data: `data:image/png;base64,${buf.toString('base64')}`};
  const checkedPayload = readNoteImagePayload(payload);
  if (!checkedPayload) throw new Error(`Image payload invalid for ${filename}`);
  const verifiedDigest = await noteImageDigest(checkedPayload);
  if (verifiedDigest !== digest) throw new Error(`Image digest mismatch for ${filename}`);
  images[digest] = checkedPayload;
  const meta = {sha256: digest, mime: 'image/png', bytes: buf.length, filename, alt, caption};
  if (!readNoteImage(meta)) throw new Error(`NoteImage metadata invalid for ${filename}`);
  return meta;
}

const imgMentalModel = await loadDiagram(
  '01-mental-model-five-questions.png',
  'Problem decomposition diagram showing three shared inputs (1,610 viral genomes, 21,803 WHO cases, and 63 district polygons) branching into five numbered Fieldwork workflows: 1. Where did surveillance look and where was it blind (rate, rules, Moran I); 2. Did sequencing keep pace with the WHO epidemic curve (rules, case series); 3. Did the GP82-V variant sweep or did sampling shift (2x2, time series, map); 4. What drove sampling intensity and viral introductions (Poisson and linear GLM); 5. Why do 18 independent sequencing teams disagree (random-effects pooling).',
  'Breaking one big genomic-epidemiology question into five smaller, auditable workflows built from three shared tables.'
);
const imgFunnel = await loadDiagram(
  '02-surveillance-funnel.png',
  'Two-panel surveillance funnel diagram. Left panel shows attrition from 21,803 cumulative WHO Ebola cases across 56 affected districts, dropping 92.6% unsequenced cases to 1,610 sequenced Makona genomes, then dropping 242 genomes lacking a single district (224 missing district and 18 unsplit WesternArea) to 1,368 district-placed genomes across 46 districts, plus a callout listing all 10 zero-genome outbreak districts led by Boffa (52 cases) and Telimele (43 cases). Right panel compares district-placed sequencing coverage by country: Guinea 9.1% (365 of 4,006), Sierra Leone 7.1% (863 of 12,233), and Liberia 2.5% (140 of 5,564), noting Moran I = -0.067 (p = 0.587).',
  'The genomic surveillance funnel: only 6.3% of reported WHO cases became district-placed genomes, and coverage varied 3.6-fold across countries.'
);
const imgGp82 = await loadDiagram(
  '03-gp82-sweep-mental-model.png',
  'Two-panel chart explaining the GP82 (A82V) mutation. Left panel shows stacked quarterly bars of GP82-V vs. GP82-A across 1,607 called genomes from 2014-Q1 (7% V, n=14) through 2014-Q3 (98% V, n=408) and 2015-Q2 (79% V and 20.7% A, n=164), annotated to show that the 2015-Q2 apparent rebound of GP82-A coincided with 75 portable MinION genomes sequenced inside Guinea. Right panel shows the 2x2 country split: Sierra Leone and Liberia reached 99.6% GP82-V (1,235 of 1,240), while Guinea was 67.7% V and 32.3% A (247 V, 118 A), a prevalence ratio of 1.47 (95% CI 1.37 to 1.58).',
  'Splitting GP82 calls by time, country, and platform separates a real regional sweep in Sierra Leone and Liberia from a 2015 surveillance shift inside Guinea.'
);
const imgAnatomy = await loadDiagram(
  '04-workflow-pipeline-anatomy.png',
  'Four-stage left-to-right pipeline diagram of Workflow 1 in Fieldwork. Stage 1 Inputs: table_input (district-summary.csv, 63 rows) and study_area (63 geoBoundaries polygons). Stage 2 Rules and Rates: rate (coverage per 100 WHO cases with minimum denominator 1) and apply_ruleset (3 EYE logic rules classifying No WHO cases, Outbreak with zero genomes, and Sequenced). Stage 3 Space and Stats: join_table_to_area (63-of-63 join logging 3 spelling reconciliations) and spatial_autocorrelation (Global and Local Moran I with 999 permutations, I = -0.067, p = 0.587). Stage 4 Outputs and Audit: maps, chart, blind-spot table, and machine-readable N3 provenance receipt.',
  'Under the hood of Workflow 1: small, single-purpose widgets keep every denominator guard, logic rule, and spelling fix traceable.'
);
const imgGuardrails = await loadDiagram(
  '05-four-guardrails-genomic-epi.png',
  'Four-card visual reference contrasting common pitfalls against evidence-based reality in genomic epidemiology. Card 1: Genome counts do not equal disease incidence (Liberia had 140 placed genomes vs. Guinea 365 despite 5,564 vs. 4,006 WHO cases). Card 2: Collection date does not equal symptom onset (29 of 1,610 dates were midpoint-imputed and swab dates lag onset). Card 3: Genetic closeness does not prove who infected whom (93% of cases were unsequenced, so identical viruses show shared ancestry rather than direct transmission). Card 4: Pooled averages hide field heterogeneity (I-squared 73% to 81% for location completeness within countries; Q = 28.41 across countries for GP82-V).',
  'Four plain-language guardrails for reading any viral genomics study alongside field epidemiology.'
);

// =========================================================================
// STORY MAP WRITTEN PARTS (project.publication)
// =========================================================================
const publication = {
  'role:storySubtitle': 'How to break a 1,610-genome outbreak investigation into five smaller, auditable questions — and read viral sequences alongside the cases they came from.',
  'role:storyIntroduction': [
    'Between March 2014 and October 2015, eighteen collaborating teams sequenced **1,610 Ebola virus (Makona) genomes** across Guinea, Sierra Leone, and Liberia (Dudas et al., *Nature* 2017). At the same time, national ministries of health and the World Health Organization recorded **21,803 cumulative district cases** across 63 administrative units.',
    'When you look at a dataset that large, it is tempting to jump straight to a single map of viral lineages and tell a story about how the outbreak moved. **That shortcut almost always misleads.** A raw genome map mixes together two completely different things: *where the virus actually spread* and *where laboratories happened to collect and sequence swabs*.',
    '**Our mental model: break one big question into five smaller, auditable parts.** Instead of asking one overloaded chart to explain the entire epidemic, this investigation separates the work into five focused workflows built from the same three inputs (genomes, WHO cases, and 63 clean administrative boundaries):',
    '1. **Where did surveillance look — and where was it blind?** Put genomes beside WHO cases first so we know what fraction of the epidemic we can even see.\n2. **Did sequencing keep pace with the epidemic curve?** Line up weekly genomes against weekly WHO cases and track how field laboratories (Illumina, Ion Torrent, and portable MinION) entered the response.\n3. **Did a viral variant sweep, or did sampling shift?** Split the famous GP82 (A82V) mutation by *time*, *country*, and *platform* so biology is not confused with where teams worked.\n4. **What drove sequencing effort and repeated viral introductions?** Use regression to test how case burden, country, and population size relate to sampling and cross-border spread.\n5. **Why do 18 independent sequencing teams tell different stories?** Pool estimates across all 18 cohorts to separate real national differences from study-to-study metadata gaps.',
    'Scroll through the eight chapters below to follow the evidence step by step, then continue into **Explore** for five plain-language diagrams that unpack the mental model and show how the Fieldwork workflows work under the hood.',
  ].join('\n\n'),
  'role:conclusion': [
    'Putting all five parts back together gives a far more honest picture of the 2014–2015 West Africa Ebola epidemic than any phylogenetic tree or genome map alone could provide.',
    '- **Genomic surveillance was real, heroic, and deeply uneven.** Across the three countries, only 6.3% of reported WHO cases became district-placed genomes (1,368 of 21,803), ranging from **9.1% in Guinea** and **7.1% in Sierra Leone** down to **2.5% in Liberia**. Ten outbreak districts — including Boffa (52 cases) and Telimele (43 cases) in Guinea — had **zero sequenced genomes**.\n- **Timing and technology shaped what became visible.** Sequencing lagged behind the massive autumn 2014 surge in Liberia and Sierra Leone, while portable Oxford Nanopore MinION labs deployed into Guinea in spring 2015 made late-stage Guinean chains visible in real time.\n- **Two distinct regional GP82 stories co-existed.** The derived **GP82-V** variant fixed at **99.6%** across Sierra Leone and Liberia (1,235/1,240), while ancestral **GP82-A** persisted in **32.3%** of Guinean genomes (118/365) — explaining why the combined 2015-Q2 curve looked like a sudden GP82-A rebound once MinION sampling intensified in Guinea.\n- **Bigger outbreaks attracted both more genomes and more introductions.** Regression confirms that each additional 100 WHO cases in a district predicted **+7.4%** higher sequencing counts and **+1.47** inferred viral introductions (such as Freetown’s Western Area Urban hub, with 66.2 mean introductions).\n- **Every sequencing cohort carried its own footprint.** Meta-analysis across all 18 studies confirms that GP82-V split sharply between countries (*Q* = 28.41, *p* < 0.0001), whereas district metadata completeness varied dramatically *within* each country (I² = 73%–81%).',
    '**Keep four guardrails in mind for any genomic epidemiology study:** genome counts are not disease incidence; collection dates are not symptom onset dates; genetic closeness cannot prove who infected whom when 93% of cases went unsequenced; and a pooled global average never means uniform field sampling.',
  ].join('\n\n'),
  'role:storyAbout': [
    '**How the data were prepared (zero hidden edits).** All four tables in this project are generated deterministically by `scripts/prepare.py` from the public `ebov/space-time` repository pinned at commit `9db59a4cee2c9bbe039fee10776e7a3e6f94d3f4` (Dudas et al., *Nature* 2017). Every file’s SHA-256 digest is logged in `provenance.json`.',
    '**Exact attrition accounting:** Of **1,610** sequenced Makona genomes, **224** carry no district label and **18** are labelled `WesternArea` without distinguishing Urban vs. Rural. The remaining **1,368** genomes match `Location_Data.Sequence_count` identically across **63** administrative units (34 Guinean prefectures, 15 Liberian counties, 14 Sierra Leonean districts). **29** partial dates (`YYYY` or `YYYY-MM`) were midpoint-imputed and explicitly flagged in `date_source = imputed`.',
    '**Clean, open administrative boundaries (zero GADM data).** The original `ebov/space-time` repository included GADM polygons carrying a non-commercial restriction. Those polygons are **never** redistributed here. Instead, all 63 districts come from **geoBoundaries `gbOpen`** (`GIN/ADM2`, `LBR/ADM1`, `SLE/ADM2`, CC BY 3.0 IGO), matching 63 of 63 districts with three explicit spelling reconciliations recorded in `geo/district-name-map.csv`: `Yamou` → `Yomou` (Guinea), `WesternRural` → `Western Area Rural`, and `WesternUrban` → `Western Area Urban` (Sierra Leone).',
    '**Auditable execution.** All 5 workflows (49 widgets total) validate cleanly and execute headlessly in Fieldwork `0.228.0` with machine-readable N3 provenance receipts on every rate, rule, spatial autocorrelation, regression, and meta-analysis step.',
  ].join('\n\n'),
  'role:storyCredits': [
    '**Primary scientific dataset:** Dudas G, Carvalho LM, Bedford T, Tatem AJ, Baele G, Faria NR, Park DJ, Ladner JT, Arias A, Asogun D, Bielejec F, Caddy SL, Cotten M, D’Ambrozio J, Dellicour S, Di Caro A, Diclaro JW, Duraffour S, Elmore MJ, Fakoli LS, Faye O, Gilbert ML, Gevao SM, Gire S, Gladden-Young A, Gnirke A, Goba A, Grant DS, Haagmans BL, Hiscox JA, Jah U, Kugelman JR, Liu D, Lu J, Malboeuf CM, Mate S, Matthews DA, Matranga CB, Meredith LW, Qu J, Quick J, Pas SD, Phan MVT, Pollakis G, Reusken CB, Sanchez-Lockhart M, Schaffner SF, Schieffelin JS, Sealfon RS, Simon-Loriere E, Smits SL, Stoecker K, Thorne L, Tobin EA, Vandi MA, Watson SJ, West K, Whitmer S, Wiley MR, Winnicki SM, Wohl S, Wölfel R, Yozwiak NL, Andersen KG, Blyden SO, Bolay F, Carroll MW, Dahn B, Diallo B, Formenty P, Fraser C, Gao GF, Garry RF, Goodfellow I, Günther S, Happi CT, Holmes EC, Kargbo B, Keïta S, Kellam P, Koopmans MPG, Kuhn JH, Loman NJ, Magassouba N, Naidoo D, Nichol ST, Nyenswah T, Palacios G, Pybus OG, Sabeti PC, Sall A, Ströher U, Wurie I, Suchard MA, Lemey P, Rambaut A. *Virus genomes reveal factors that spread and sustained the Ebola epidemic.* **Nature** 2017;544:309–315. doi:10.1038/nature22040. Repository: `github.com/ebov/space-time` (commit `9db59a4c`), licensed **CC BY-SA 4.0**.',
    '**Administrative boundaries:** geoBoundaries `gbOpen` (`GIN/ADM2`, `LBR/ADM1`, `SLE/ADM2`, snapshot `1c423398`), originally compiled by WFP, UNMIL, the Government of Sierra Leone, and OCHA ROWCA — licensed **CC BY 3.0 IGO**.',
    '**Worked example licence:** Because the compiled genomic tables derive from `ebov/space-time` (CC BY-SA 4.0), this entire worked example and its Story Map diagrams are released under **CC BY-SA 4.0** (see `LICENSE` and `NOTICE.txt`).',
  ].join('\n\n'),
};

// =========================================================================
// AUTHORED NOTES (8 CHAPTERS + 5 DIAGRAM-BACKED EXPLORE STOPS)
// Note: Every section MUST be in Fieldwork's WRITE_UP_PARTS
//       ('Introduction' | 'Methods' | 'Results' | 'Discussion' | 'References')
// =========================================================================
const notes = [
  {
    kind: 'authored', id: 'story-ch1-cases', section: 'Results', fn: 'finding',
    text: [
      '**Why we start here (Part 1a):** Before opening a single viral genome, an epidemiologist asks *where did the disease actually occur?* Without a case denominator, any map of viral sequences just mirrors where laboratories had electricity, freezers, and road access.',
      'Across all 63 administrative units, the WHO line list compiled by Dudas et al. records **21,803 cumulative Ebola cases**: **12,233** in Sierra Leone, **5,564** in Liberia, and **4,006** in Guinea. Seven northern Guinean prefectures reported zero WHO cases.',
      'Look at the heavy concentrations on the map: **Western Area Urban (Freetown, 3,219 cases)** and eastern Sierra Leone (**Kailahun 756, Kenema 553**), **Montserrado County in Liberia (2,925 cases)**, and **Forest Guinea (Gueckedou 390, Macenta 744)** stretching west to Conakry. Keep Liberia’s huge Montserrado burden in mind when we turn to the genomes next.',
    ].join('\n\n'),
    about: 'map_cases',
  },
  {
    kind: 'authored', id: 'story-ch2-coverage', section: 'Results', fn: 'finding',
    text: [
      '**Putting genomes beside WHO cases (Part 1b):** Now we divide each district’s sequenced genomes by its WHO cases using Fieldwork’s `rate` widget (with a minimum denominator of 1 so zero-case prefectures are never divided by zero).',
      'The imbalance is stark: district-placed sequencing coverage averaged **9.1% in Guinea** (365/4,006) and **7.1% in Sierra Leone** (863/12,233), but just **2.5% in Liberia** (140/5,564) — 3.6× lower than Guinea despite Liberia reporting 39% more cases. In Montserrado alone, only 67 of 2,925 WHO cases (2.3%) were sequenced.',
      'To prevent blank polygons from being misread as disease-free, an `apply_ruleset` step explicitly flags **10 outbreak districts with zero sequenced genomes** (149 WHO cases total), led by **Boffa (52 cases)** and **Telimele (43 cases)** in Guinea. Across the 56 outbreak districts, spatial autocorrelation of coverage is near zero (**Moran’s I = −0.067, p = 0.587**): sampling gaps tracked lab logistics rather than smooth geography.',
    ].join('\n\n'),
    about: 'map_cov',
  },
  {
    kind: 'authored', id: 'story-ch3-epicurve', section: 'Results', fn: 'finding',
    text: [
      '**Did sequencing keep pace in real time? (Part 2a):** A cumulative map hides *when* swabs were collected. Workflow 2 breaks the timeline into weekly epidemic curves so we can compare sequenced genomes week by week against WHO cases across all three countries.',
      'In late 2014, Sierra Leone’s sequencing rose alongside its national surge — thanks to intense field capacity in Kenema, Kailahun, and Freetown — while Liberia’s autumn 2014 wave peaked sharply in WHO case counts with only sparse weekly genomes.',
      '**What this does not prove:** Collection dates are *not* symptom onset dates. Swabs trail infection by days to weeks, and **29 of the 1,610 genomes** had only partial dates (`YYYY` or `YYYY-MM`) that were midpoint-imputed and flagged in `date_source`.',
    ].join('\n\n'),
    about: 'chart_gen_country',
  },
  {
    kind: 'authored', id: 'story-ch4-platforms', section: 'Results', fn: 'method',
    text: [
      '**How field technology shifted mid-outbreak (Part 2b):** Real-world surveillance data are messy. In the raw metadata, a single sequencing machine — Ion Torrent — appeared under three slightly different spellings (`IonTorrent`, `Ion Torrent`, and trailing-space variants). Before counting platforms, Workflow 2 uses a declarative `apply_ruleset` step to harmonise them transparently rather than editing the CSV by hand.',
      'Once cleaned, the weekly platform timeline tells a major operational story: **Illumina** (769 genomes) and **Ion Torrent** (708 genomes) carried the heavy 2014 workload, and then in spring 2015, portable pocket-sized **Oxford Nanopore MinION** sequencers (126 genomes, Quick et al.) arrived in Guinea — generating 75 genomes in 2015-Q2 alone.',
      'Keep that spring 2015 MinION surge in Guinea in mind: it is the exact key to unlocking a puzzle in the next chapter.',
    ].join('\n\n'),
    about: 'chart_plat',
  },
  {
    kind: 'authored', id: 'story-ch5-gp82-map', section: 'Results', fn: 'finding',
    text: [
      '**Mapping a viral mutation across 63 districts (Part 3a):** Every Makona genome in the dataset carries an amino acid call at position 82 of the viral glycoprotein (**GP82**): ancestral **A** (present at the Forest Guinea origin) or derived **V** (the A82V mutation that emerged early in the cross-border spread).',
      'Look at the sharp geographic boundary on the right-hand map: once the virus crossed from Gueckedou into **Kailahun (101/101 GP82-V)** and **Kenema (75/75 GP82-V)** in Sierra Leone, the derived **GP82-V** variant fixed almost completely across Sierra Leone (**99.6%**, 1,027/1,031) and Liberia (**99.5%**, 208/209).',
      'Meanwhile, right across the border in **Guinea**, ancestral **GP82-A** never vanished — accounting for **32.3%** of Guinean genomes (118 of 365 called isolates), including 43 of 58 genomes in **Gueckedou** itself. Notice also that the 10 zero-genome outbreak districts remain unshaded: where we have no genomes, we cannot claim which variant circulated.',
    ].join('\n\n'),
    about: 'map_gp82',
  },
  {
    kind: 'authored', id: 'story-ch6-gp82-time', section: 'Results', fn: 'finding',
    text: [
      '**Separating biology from where we looked (Part 3b):** Look closely at the quarterly GP82-A vs. GP82-V chart above. After GP82-V climbed from **7.1%** in 2014-Q1 to **98.0%** in 2014-Q3, ancestral **GP82-A suddenly jumped back up to 20.7%** (34 of 164 genomes) in **2015-Q2**.',
      'Without our earlier chapters, that spike would look like a mysterious evolutionary reversal. **It was not.** Putting Workflow 2 and Workflow 3 together solves the puzzle immediately: spring 2015 is exactly when portable **MinION** sequencing ramped up inside Guinea — shining a spotlight on ancestral GP82-A transmission chains that had quietly persisted inside Guinea all along.',
      'Workflow 3’s `two_by_two` table formalises the regional contrast: Sierra Leone + Liberia carried **99.6%** GP82-V (1,235/1,240) versus **67.7%** in Guinea (247/365) — a prevalence ratio of **1.47 (95% CI 1.37–1.58)**. Still, an observational geographic split alone cannot separate viral fitness advantage from founder effects at the Kailahun border.',
    ].join('\n\n'),
    about: 'chart_gp82',
  },
  {
    kind: 'authored', id: 'story-ch7-drivers', section: 'Results', fn: 'finding',
    text: [
      '**Testing what drove sampling and viral introductions (Part 4):** Maps and curves spark hypotheses; regression lets us test them quantitatively across all 56 affected districts while adjusting for confounders.',
      'Workflow 4 runs two separate models so sampling effort and epidemic spread are never conflated:\n- **Overdispersed Poisson regression** (`sequenced_genomes ~ who_cases + country`): Each additional **100 WHO cases** in a district predicted **+7.4% more sequenced genomes** (rate ratio **1.074**, *p* = 3.0 × 10⁻¹⁰), even after adjusting for large country-level differences.\n- **Linear regression** (`introductions ~ who_cases + pop_size`, shown above): Using the posterior mean cross-border/inter-district viral introductions inferred by Dudas et al., each additional **100 WHO cases** predicted **+1.47 more viral introductions** into a district (*p* = 8.0 × 10⁻¹¹) after adjusting for population size.',
      'Large urban hubs like **Western Area Urban (Freetown)** accumulated an estimated **66.2 separate viral introductions** — showing that big cities acted as persistent epidemiologic sinks fed repeatedly from surrounding districts.',
    ].join('\n\n'),
    about: 'tbl_reg_intro',
  },
  {
    kind: 'authored', id: 'story-ch8-studies', section: 'Results', fn: 'finding',
    text: [
      '**Why 18 independent teams do not behave like one survey (Part 5):** Our 1,610 genomes did not come from one unified national sampling plan — they were stitched together from **18 separate sequencing studies** run by different hospitals, mobile labs, and international consortia.',
      'Workflow 5 treats those 18 studies the way a systematic reviewer does, using Fieldwork’s `pool_estimates` widget (Paule–Mandel random-effects logit model with Hartung–Knapp intervals, stratified by each study’s primary country):',
      '- **GP82-V share across studies (table above):** Pooled estimates cleanly separate **Guinea (69.2%, I² = 32%)** from **Liberia (97.9%, I² = 6%)** and **Sierra Leone (97.6%, I² = 56%)**, with a highly significant between-country split (**Q = 28.41, p < 0.0001**).\n- **District metadata completeness:** In stark contrast, whether a study recorded a patient’s district varied wildly *within* every country (**I² = 73%–81%**; between-country *Q* = 0.86, *p* = 0.65). That proves missing districts were a **laboratory reporting gap**, not a single country’s failure.',
    ].join('\n\n'),
    about: 'tbl_pool_gp82',
  },
  {
    kind: 'authored', id: 'story-ch8b-forest', section: 'Results', fn: 'finding',
    text: [
      '**The same 18 studies, drawn (Part 5b):** The table gives every figure; this chart gives their spread. Each point is one study\u2019s GP82-V share with its 95% interval, the studies grouped by their primary country, and the last point in each group is that country\u2019s pooled estimate.',
      'Read across Guinea and the intervals are wide and far apart \u2014 one study at 0 of 3 genomes typed, another at 2 of 2 \u2014 which is what I\u00b2 = 32% and a pooled 69.2% look like before they are summarised. Liberia and Sierra Leone sit tightly against 100%. A study with few genomes has a wide interval and little weight: the width of a whisker is how much that study is saying, not how wrong it is.',
    ].join('\n\n'),
    about: 'chart_pool_gp82',
  },
  {
    kind: 'authored', id: 'story-ch9-phylogeny', section: 'Results', fn: 'finding',
    text: [
      '**Bringing the 1,610-genome phylogeny directly into Fieldwork (Part 6, Phase B):** Workflow 6 imports the published Dudas et al. (*Nature* 2017) **1,610-genome BEAST MCC time-scaled tree** directly through `Phylogenetic tree` (`tree_input`), coloring all 1,610 tips by country (**Sierra Leone**, **Guinea**, **Liberia**) on a scale-barred vector SVG phylogram harvested into Fieldwork’s Gallery.',
      'Connecting the emitted 1,610-tip table directly to `Regression` confirms exact root-to-tip molecular-clock scaling (**slope = 1.000 years/year**, tracing the epidemic root to **early December 2013 in Guéckédou, Guinea**), while `Total within groups` summarizes mean evolutionary time from the root across countries. As the receipt reminds readers: *branch lengths reflect sequence divergence, not direct person-to-person transmission*.',
    ].join('\n\n'),
    about: 'chart_div',
  },

  // --- EXPLORE STOPS (each carries a bespoke plain-language mental-model diagram + map view) ---
  {
    kind: 'authored', id: 'explore-mental-model', section: 'Methods', fn: 'rationale',
    text: [
      '**1. The Mental Model: Breaking One Big Question into Five Smaller Parts**',
      'Genomic epidemiology can feel intimidating when a paper drops 1,610 genomes, phylogenetic trees, and regression models on the page all at once. The secret is **problem decomposition**: every big outbreak question breaks cleanly into five smaller, independent checks.',
      'Notice how all five workflows reuse the **exact same three inputs** — genomes, WHO case denominators, and 63 clean district polygons — so every answer stays locked to the same evidence base. Before reading viral biology (Part 3), we first map where surveillance looked (Part 1) and when labs operated (Part 2); afterwards, we test drivers quantitatively (Part 4) and check whether the 18 contributing teams sampled consistently (Part 5).',
    ].join('\n\n'),
    image: imgMentalModel,
  },
  {
    kind: 'authored', id: 'explore-funnel-blindspots', section: 'Methods', fn: 'verification',
    text: [
      '**2. The Surveillance Funnel — Zooming into Boffa & Telimele, Guinea**',
      'The map on the right is now zoomed into coastal Guinea around **Boffa (52 WHO cases)** and **Telimele (43 WHO cases)**. Both prefectures are completely unshaded — not because Ebola spared them, but because **zero genomes** were sequenced from either district.',
      'Follow the funnel diagram below from top to bottom: out of **21,803** reported WHO cases, **92.6%** were never sequenced, leaving **1,610** genomes; another **242** genomes lacked a single assignable district (`224` blank + `18` unsplit `WesternArea`), leaving **1,368** district-placed genomes across 46 districts. Whenever you inspect a genomic map, ask *how many cases fell out of the funnel before the map was drawn?*',
    ].join('\n\n'),
    image: imgFunnel,
  },
  {
    // WHAT THE TWO NAMES MEAN, before a reader meets them on the map (the practitioner, 2026-12-16: *"This is the
    // first mention of GP82-V as well as GP82-A. We should have a note that explains what those two are."*).
    kind: 'authored', id: 'explore-gp82-what-they-are', section: 'Methods', fn: 'method',
    text: [
      '**What GP82-A and GP82-V are**',
      'Every Makona genome in this dataset carries an amino acid call at position 82 of the viral glycoprotein, written here as **GP82**. **GP82-A** is ancestral alanine, the form present at the Forest Guinea origin of the outbreak. **GP82-V** is valine, the form produced by the **A82V** mutation that arose early in the cross-border spread. They are two readings of one position in one protein, taken from each sequenced patient\u2019s virus.',
      'A genome counts as GP82-A or GP82-V by what that position says, and as neither where the position could not be called. A district\u2019s percentage on the map is GP82-V among the genomes called in that district: an unshaded district is one with no called genomes, not one with no cases.',
    ].join('\n\n'),
    about: 'map_gp82',
  },
  {
    kind: 'authored', id: 'explore-gp82-gateway', section: 'Discussion', fn: 'finding',
    text: [
      '**3. Biology vs. Where We Looked — The Gueckedou–Kailahun Border**',
      'The map is now centered on the tri-border forest zone where the epidemic crossed from **Gueckedou, Guinea** (`43` GP82-A vs. `15` GP82-V) into **Kailahun** (`101/101` GP82-V) and **Kenema** (`75/75` GP82-V) in eastern Sierra Leone.',
      'The diagram below shows why splitting the data along **two axes at once** (time *and* country) prevents a classic misreading: in the combined quarterly bar chart, ancestral GP82-A appears to surge back to **20.7%** in **2015-Q2**. Splitting by country and platform reveals that this was not a viral reversal — it was **75 new portable MinION genomes** sequenced inside Guinea, uncovering ancestral GP82-A lineages that had persisted there throughout the outbreak.',
    ].join('\n\n'),
    image: imgGp82,
  },
  {
    kind: 'authored', id: 'explore-workflow-anatomy', section: 'Methods', fn: 'method',
    text: [
      '**4. Under the Hood — How Fieldwork Builds Auditable Maps & Receipts**',
      'The map is now zoomed into **Western Area Urban (Freetown)** and **Western Area Rural**, where reconciling `WesternUrban` and `WesternRural` (and accounting for `18` unsplit `WesternArea` genomes) required an explicit audit trail.',
      'The architecture diagram below opens up **Workflow 1** from left to right. Instead of hiding data cleaning, denominator guards, and spatial statistics inside opaque scripts, Fieldwork snaps together small single-purpose widgets (`table_input` → `rate` & `apply_ruleset` → `join_table_to_area` & `spatial_autocorrelation` → `map_output` + N3 receipt). Open any workflow tab in this project to inspect or re-run every step yourself.',
    ].join('\n\n'),
    image: imgAnatomy,
  },
  {
    kind: 'authored', id: 'explore-guardrails', section: 'Discussion', fn: 'limitation',
    text: [
      '**5. Four Guardrails — Zooming into Montserrado, Liberia**',
      'Our final stop zooms into **Montserrado County, Liberia** (Monrovia): **2,925 WHO Ebola cases**, yet only **67 district-placed genomes** (2.3% coverage) — all 67 carrying GP82-V.',
      'Montserrado captures why genomic epidemiology must always stay anchored to field epidemiology. Keep the four visual guardrails below as a pocket checklist whenever you evaluate viral sequencing reports: (1) genome counts are not incidence, (2) collection dates are not symptom onset dates, (3) genetic closeness is not direct transmission, and (4) a pooled average across labs never means uniform sampling.',
    ].join('\n\n'),
    image: imgGuardrails,
  },
];

// Verify EVERY authored note passes Fieldwork's own readNotes() without dropping anything!
const checkedNotes = readNotes(notes);
if (checkedNotes.notes.length !== notes.length) {
  throw new Error(`readNotes dropped ${notes.length - checkedNotes.notes.length} note(s)! Check section/image fields.`);
}
const imageCountInNotes = checkedNotes.notes.filter(n => n.kind === 'authored' && n.image).length;
if (imageCountInNotes !== 5) {
  throw new Error(`Expected 5 diagram-backed notes after readNotes(), got ${imageCountInNotes}`);
}

const story = {
  marks: [
    {id: 'ch1-cases', workflow: 'west-africa-ebola-genomics-2014/w1', node: 'map_cases', title: 'Part 1a · Start with the denominator: where WHO cases struck', note: 'story-ch1-cases', date: '2014-03-17', dateEnd: '2015-11-16', view: {lat: 8.5, lng: -10.6, zoom: 6}},
    {id: 'ch2-coverage', workflow: 'west-africa-ebola-genomics-2014/w1', node: 'map_cov', title: 'Part 1b · Where genomic surveillance looked — and where it was blind', note: 'story-ch2-coverage', view: {lat: 8.5, lng: -10.6, zoom: 6}},
    {id: 'ch3-epicurve', workflow: 'west-africa-ebola-genomics-2014/w2', node: 'chart_gen_country', title: 'Part 2a · Did weekly sequencing keep pace with the epidemic curve?', note: 'story-ch3-epicurve', date: '2014-05-01', dateEnd: '2015-02-28'},
    {id: 'ch4-platforms', workflow: 'west-africa-ebola-genomics-2014/w2', node: 'chart_plat', title: 'Part 2b · How field platforms changed mid-outbreak (and why labels matter)', note: 'story-ch4-platforms', date: '2015-03-01', dateEnd: '2015-10-26'},
    {id: 'ch5-gp82-map', workflow: 'west-africa-ebola-genomics-2014/w3', node: 'map_gp82', title: 'Part 3a · Where GP82-V fixed — and where ancestral GP82-A held on', note: 'story-ch5-gp82-map', view: {lat: 8.35, lng: -10.65, zoom: 7}},
    {id: 'ch6-gp82-time', workflow: 'west-africa-ebola-genomics-2014/w3', node: 'chart_gp82', title: 'Part 3b · Separating biology from surveillance (2015-Q2 Guinea MinION)', note: 'story-ch6-gp82-time', date: '2015-04-01', dateEnd: '2015-06-30'},
    {id: 'ch7-drivers', workflow: 'west-africa-ebola-genomics-2014/w4', node: 'tbl_reg_intro', title: 'Part 4 · What drove sequencing effort and viral introductions?', note: 'story-ch7-drivers'},
    {id: 'ch8-studies', workflow: 'west-africa-ebola-genomics-2014/w5', node: 'tbl_pool_gp82', title: 'Part 5 · Why 18 independent sequencing teams tell different stories', note: 'story-ch8-studies'},
    {id: 'ch8b-forest', workflow: 'west-africa-ebola-genomics-2014/w5', node: 'chart_pool_gp82', title: 'Part 5b \u00b7 How far apart the 18 studies are', note: 'story-ch8b-forest'},
    {id: 'ch9-phylogeny', workflow: 'west-africa-ebola-genomics-2014/w6', node: 'chart_div', title: 'Part 6 · Live 1,610-genome BEAST MCC phylogeny and root-to-tip clock', note: 'story-ch9-phylogeny'},
  ],
  explore: {
    notes: [
      'explore-mental-model',
      'explore-funnel-blindspots',
      'explore-gp82-what-they-are',
      'explore-gp82-gateway',
      'explore-workflow-anatomy',
      'explore-guardrails',
    ],
    views: {
      'explore-mental-model': {lat: 8.50, lng: -10.60, zoom: 6},
      'explore-funnel-blindspots': {lat: 10.18, lng: -14.04, zoom: 8},
      'explore-gp82-what-they-are': {lat: 8.35, lng: -10.50, zoom: 8},
      'explore-gp82-gateway': {lat: 8.35, lng: -10.50, zoom: 8},
      'explore-workflow-anatomy': {lat: 8.46, lng: -13.23, zoom: 9},
      'explore-guardrails': {lat: 6.32, lng: -10.80, zoom: 9},
    },
  },
};

const validStory = readStory(story, workflows.map(w => w.key));
if (!validStory) throw new Error('Story failed readStory validation!');
if (validStory.marks.length !== story.marks.length) {
  throw new Error(`readStory dropped marks: expected ${story.marks.length}, got ${validStory.marks.length}`);
}
if ((validStory.explore?.notes?.length ?? 0) !== story.explore.notes.length) {
  throw new Error(`readStory dropped explore notes: expected ${story.explore.notes.length}, got ${validStory.explore?.notes?.length ?? 0}`);
}

const now = '2026-12-13T11:50:00.000Z';
const project = {
  schema: 'fieldwork/project/2',
  id: 'west-africa-ebola-genomics-2014',
  name: 'West Africa Ebola genomic epidemiology, 2014–2015',
  subject: '1,610 Makona EBOV genomes beside 21,803 WHO district cases across Guinea, Liberia, and Sierra Leone',
  targets: ['story-map'],
  workflows: workflows.map(({key}) => key),
  createdAt: now,
  changedAt: now,
  notes,
  publication,
  story: validStory,
};

const validatedProject = validateProject(project);
if (validatedProject.notes?.length !== notes.length) {
  throw new Error(`validateProject dropped notes: ${validatedProject.notes?.length} vs ${notes.length}`);
}
if (Object.keys(validatedProject.publication ?? {}).length !== Object.keys(publication).length) {
  throw new Error(`validateProject dropped publication keys: kept ${Object.keys(validatedProject.publication ?? {}).join(', ')}`);
}
if (validatedProject.story?.marks?.length !== story.marks.length) {
  throw new Error(`validateProject dropped story marks!`);
}
if (validatedProject.story?.explore?.notes?.length !== story.explore.notes.length) {
  throw new Error(`validateProject dropped explore notes!`);
}

const doc = projectDocument(validatedProject, workflows.map(({key, wf}) => {
  const copy = structuredClone(wf);
  assignPayloadRefs(copy);
  return {key, document: copy};
}), images);

const gz = gzipSync(Buffer.from(JSON.stringify(doc)), {level: 9});
const outPath = join(REPO, 'fieldwork-project.json.gz');
writeFileSync(outPath, gz);
console.log(`\nWrote ${outPath}: ${gz.length.toLocaleString('en')} bytes (sha256: ${sha256(gz)})`);

// =========================================================================
// FULL ROUND-TRIP VERIFICATION OF SAVED fieldwork-project.json.gz
// =========================================================================
const decompressed = JSON.parse(gunzipSync(readFileSync(outPath)).toString('utf8'));
const readBack = readProjectDocument(decompressed);
const projectBack = validateProject(readBack.project);
if (readBack.workflows.length !== 6) throw new Error(`Expected 6 workflows on readBack, got ${readBack.workflows.length}`);
if (Object.keys(readBack.images ?? {}).length !== 5) throw new Error(`Expected 5 embedded images on readBack, got ${Object.keys(readBack.images ?? {}).length}`);
if (projectBack.notes?.length !== notes.length) throw new Error(`Round-trip validateProject lost notes!`);
// Counted from the story this script declares, not from a number typed here: adding a chapter or an Explore stop
// failed this check for no reason but its own literal.
if (projectBack.story?.marks?.length !== story.marks.length
  || projectBack.story?.explore?.notes?.length !== story.explore.notes.length) {
  throw new Error(`Round-trip validateProject story mismatch!`);
}
if (Object.keys(projectBack.publication ?? {}).length !== Object.keys(publication).length) {
  throw new Error(`Round-trip validateProject dropped publication keys!`);
}
for (let i = 0; i < readBack.workflows.length; i++) {
  const hydrated = workflowOfProject(readBack, i);
  const valid = validateWorkflow(hydrated);
  const res = await executeWorkflow(valid, reason);
  if (res.unfinished?.length || res.errors?.length) {
    throw new Error(`Round-trip workflow ${i + 1} failed execution!`);
  }
}
console.log(`Round-trip verified: validateProject OK (${Object.keys(projectBack.publication).length} publication parts, ${projectBack.notes.length} notes, ${imageCountInNotes} diagrams, ${projectBack.story.marks.length} chapters, ${projectBack.story.explore.notes.length} Explore stops); 6/6 hydrated workflows executed cleanly.`);
