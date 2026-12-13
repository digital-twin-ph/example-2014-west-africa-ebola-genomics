#!/usr/bin/env python3
"""Deterministic data and boundary preparation for the West Africa Ebola (2013-2016)
genomic epidemiology worked example.

Inputs (pinned):
- github.com/ebov/space-time @ 9db59a4cee2c9bbe039fee10776e7a3e6f94d3f4 (CC BY-SA 4.0)
- geoBoundaries gbOpen snapshot 1c423398df24ddf6e730b116567d2181c9782778d0459c3f3b76ca2f9f12b6bc:
  GIN/ADM2 (34 prefectures), LBR/ADM1 (15 counties), SLE/ADM2 (14 districts) — all CC BY 3.0 IGO.

Usage:
  python3 scripts/prepare.py --source-dir /path/to/downloaded/raw/files
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import unicodedata
from collections import Counter
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
GEO_DIR = ROOT / "geo"

# Explicit spelling reconciliation between ebov/space-time Location names and geoBoundaries shapeName
EXPLICIT_MAP = {
    ("GIN", "Yamou"): "Yomou",
    ("SLE", "WesternRural"): "Western Area Rural",
    ("SLE", "WesternUrban"): "Western Area Urban",
}

COUNTRY_NAMES = {"GIN": "Guinea", "LBR": "Liberia", "SLE": "Sierra Leone"}


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]", "", s.lower())


def round_coords(obj, digits=5):
    if isinstance(obj, list):
        if obj and isinstance(obj[0], (int, float)):
            return [round(float(x), digits) for x in obj[:2]]
        return [round_coords(x, digits) for x in obj]
    return obj


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def parse_dmy(text: str) -> str:
    return datetime.strptime(text.strip(), "%d/%m/%Y").strftime("%Y-%m-%d")


def parse_week_col(col: str) -> str:
    return datetime.strptime(col.strip(), "%Y-%b-%d").strftime("%Y-%m-%d")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, required=True, help="Directory holding pinned raw inputs")
    args = parser.parse_args()
    src = args.source_dir

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    GEO_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Load the three geoBoundaries simplified GeoJSON files
    gb_specs = [
        ("GIN", "GIN-ADM2.geojson", "ADM2", "WFP, OCHA ROWCA (2017)", "CC-BY-3.0-IGO"),
        ("LBR", "LBR-ADM1.geojson", "ADM1", "UNMIL, OCHA ROWCA (2021)", "CC-BY-3.0-IGO"),
        ("SLE", "SLE-ADM2.geojson", "ADM2", "Government of Sierra Leone, OCHA ROWCA (2017)", "CC-BY-3.0-IGO"),
    ]
    gb_by_iso_norm: dict[tuple[str, str], dict] = {}
    gb_by_iso_exact: dict[tuple[str, str], dict] = {}
    all_gb_features: list[tuple[str, str, str, str, dict]] = []

    for iso, fname, level, source_label, lic in gb_specs:
        gj = json.loads((src / fname).read_text(encoding="utf-8"))
        for feat in gj["features"]:
            sname = feat["properties"]["shapeName"].strip()
            rec = {
                "iso": iso,
                "level": level,
                "shapeName": sname,
                "shapeID": feat["properties"]["shapeID"],
                "shapeISO": feat["properties"].get("shapeISO", ""),
                "source": source_label,
                "licence": lic,
                "feature": feat,
            }
            gb_by_iso_norm[(iso, norm(sname))] = rec
            gb_by_iso_exact[(iso, sname)] = rec
            all_gb_features.append((iso, level, source_label, lic, feat))

    # 2. Load ebov/space-time Location_Data and Computed_Data for GIN, LBR, SLE (63 units)
    with (src / "Location_Data_2016-05-27.csv").open(encoding="utf-8", errors="replace") as f:
        loc_rows = [r for r in csv.DictReader(f) if r["ISO"] in COUNTRY_NAMES]
    assert len(loc_rows) == 63, f"Expected 63 GIN/LBR/SLE districts, got {len(loc_rows)}"

    with (src / "Computed_Data_2016-08-26.csv").open(encoding="utf-8", errors="replace") as f:
        comp_by_loc = {r["Location"].strip(): r for r in csv.DictReader(f)}

    def match_gb(iso: str, ebov_loc: str) -> dict:
        if (iso, ebov_loc) in EXPLICIT_MAP:
            return gb_by_iso_exact[(iso, EXPLICIT_MAP[(iso, ebov_loc)])]
        key = (iso, norm(ebov_loc))
        if key not in gb_by_iso_norm:
            raise KeyError(f"Unmatched district: {(iso, ebov_loc)}")
        return gb_by_iso_norm[key]

    ebov_to_gb: dict[tuple[str, str], dict] = {}
    name_map_rows = []
    combined_features = []

    for r in sorted(loc_rows, key=lambda x: (x["ISO"], x["Location"])):
        iso = r["ISO"].strip()
        ebov_loc = r["Location"].strip()
        gb = match_gb(iso, ebov_loc)
        ebov_to_gb[(iso, ebov_loc)] = gb
        name_map_rows.append({
            "country_iso": iso,
            "country": COUNTRY_NAMES[iso],
            "ebov_location": ebov_loc,
            "geoboundaries_shapeName": gb["shapeName"],
            "geoboundaries_shapeID": gb["shapeID"],
            "admin_level": gb["level"],
            "match_kind": "explicit-reconciliation" if (iso, ebov_loc) in EXPLICIT_MAP else ("exact" if ebov_loc == gb["shapeName"] else "normalised-punctuation"),
        })
        feat = gb["feature"]
        combined_features.append({
            "type": "Feature",
            "properties": {
                "shapeID": gb["shapeID"],
                "shapeName": gb["shapeName"],
                "shapeISO": gb["shapeISO"],
                "shapeGroup": iso,
                "shapeType": gb["level"],
                "country": COUNTRY_NAMES[iso],
                "ebovLocation": ebov_loc,
                "boundarySource": gb["source"],
                "boundaryLicense": gb["licence"],
            },
            "geometry": {
                "type": feat["geometry"]["type"],
                "coordinates": round_coords(feat["geometry"]["coordinates"], 5),
            },
        })

    assert len(combined_features) == 63
    assert len({ft["properties"]["shapeName"] for ft in combined_features}) == 63, "Duplicate shapeName across 63 districts!"

    # Write geo/west-africa-63-districts.geojson and geo/district-name-map.csv
    (GEO_DIR / "west-africa-63-districts.geojson").write_text(
        json.dumps({"type": "FeatureCollection", "features": combined_features}, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    with (GEO_DIR / "district-name-map.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(name_map_rows[0].keys()))
        w.writeheader()
        w.writerows(name_map_rows)

    # 3. Prepare data/makona-1610-genomes.csv and count GP82 per district
    with (src / "Makona_1610_metadata_2016-06-23.csv").open(encoding="utf-8", errors="replace") as f:
        meta_rows = list(csv.DictReader(f))
    assert len(meta_rows) == 1610

    genome_out = []
    district_gp82 = Counter()
    district_meta_count = Counter()

    for r in meta_rows:
        iso = r["country"].strip()
        country = COUNTRY_NAMES.get(iso, "Unknown")
        loc_raw = r["location"].strip()
        if iso in COUNTRY_NAMES and loc_raw and loc_raw != "?":
            if (iso, loc_raw) in ebov_to_gb:
                district = ebov_to_gb[(iso, loc_raw)]["shapeName"]
                district_meta_count[(iso, loc_raw)] += 1
                district_gp82[(iso, loc_raw, r["GP82"].strip())] += 1
            elif loc_raw == "WesternArea":
                district = "Western Area (unsplit)"
            else:
                raise KeyError(f"Unexpected location in metadata: {(iso, loc_raw)}")
        else:
            district = ""
        iso_date = parse_dmy(r["date"])
        date_source = "imputed" if r["imputed_date."].strip() not in ("", "NA", "?") else "collection"
        acc = r["accession"].strip()
        if acc in ("?", "NA"):
            acc = ""
        plat = r["platform"]  # keep exact raw string so Workflow 2's Apply ruleset demonstrates normalization!
        if plat.strip() == "?":
            plat = ""
        ref_raw = r["reference"].strip()
        ref = "Schibler et al" if ref_raw == "Schibler et al, University of Geneva" else ref_raw
        genome_out.append({
            "sample_id": r["sample_id"].strip(),
            "accession": acc,
            "country_iso": "" if iso == "?" else iso,
            "country": country,
            "district_raw": "" if loc_raw == "?" else loc_raw,
            "district": district,
            "date": iso_date,
            "date_source": date_source,
            "platform": plat.strip(),
            "platform_raw": plat,
            "sequencing_lab": "" if r["sequencing_lab"].strip() == "?" else r["sequencing_lab"].strip(),
            "reference": ref,
            "gp82": r["GP82"].strip(),
            "prop_ambig": r["prop_ambig."].strip(),
            "genomes": 1,
        })

    with (DATA_DIR / "makona-1610-genomes.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(genome_out[0].keys()))
        w.writeheader()
        w.writerows(genome_out)

    # 4. Prepare data/district-summary.csv (63 districts)
    district_summary = []
    seq_discrepancies = []
    for r in sorted(loc_rows, key=lambda x: (x["ISO"], ebov_to_gb[(x["ISO"], x["Location"])]["shapeName"])):
        iso = r["ISO"].strip()
        ebov_loc = r["Location"].strip()
        gb = ebov_to_gb[(iso, ebov_loc)]
        comp = comp_by_loc.get(ebov_loc, {})
        who_cases = int(float(r["Case_counts_WHO"] or 0))
        seq_loc = int(float(r["Sequence_count"] or 0))
        seq_meta = district_meta_count[(iso, ebov_loc)]
        if seq_loc != seq_meta:
            seq_discrepancies.append((iso, ebov_loc, seq_loc, seq_meta))
        gp_a = district_gp82[(iso, ebov_loc, "A")]
        gp_v = district_gp82[(iso, ebov_loc, "V")]
        gp_x = district_gp82[(iso, ebov_loc, "X")]

        def num(v):
            v = (v or "").strip()
            return "" if v in ("", "NA", "NaN") else v

        district_summary.append({
            "country_iso": iso,
            "country": COUNTRY_NAMES[iso],
            "district": gb["shapeName"],
            "ebov_location": ebov_loc,
            "shape_id": gb["shapeID"],
            "admin_level": gb["level"],
            "who_cases": who_cases,
            "sequenced_genomes": seq_meta,
            "location_data_sequence_count": seq_loc,
            "gp82_a": gp_a,
            "gp82_v": gp_v,
            "gp82_x": gp_x,
            "gp82_known": gp_a + gp_v,
            "pop_size": int(round(float(r["Pop_Size"]))) if r["Pop_Size"] not in ("", "NA") else "",
            "area_km2": num(r["Area_km_2"]),
            "pop_density": num(r["pdensMN"]),
            "introductions": num(comp.get("introductions", "")),
            "cluster_size_mean": num(comp.get("cluster_size_mean", "")),
            "persistence_days_mean": num(comp.get("persistence_days_mean", "")),
        })

    with (DATA_DIR / "district-summary.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(district_summary[0].keys()))
        w.writeheader()
        w.writerows(district_summary)

    # 5. Prepare data/who-weekly-cases.csv from EBOV_maxCases.csv
    with (src / "EBOV_maxCases.csv").open(encoding="utf-8", errors="replace") as f:
        maxc_rows = list(csv.DictReader(f))
    week_cols = [c for c in maxc_rows[0].keys() if re.match(r"^\d{4}-[A-Za-z]{3}-\d{2}$", c)]
    weekly_out = []
    weekly_country_totals = Counter()
    for r in maxc_rows:
        iso = r["country"].strip()
        std_name = r["standard"].strip()
        if iso not in COUNTRY_NAMES or not std_name:
            continue
        gb = ebov_to_gb[(iso, std_name)]
        for wc in week_cols:
            raw = (r[wc] or "").strip()
            val = int(float(raw)) if raw not in ("", "NA") else 0
            weekly_country_totals[iso] += val
            weekly_out.append({
                "week_start": parse_week_col(wc),
                "country_iso": iso,
                "country": COUNTRY_NAMES[iso],
                "district": gb["shapeName"],
                "who_cases": val,
            })

    with (DATA_DIR / "who-weekly-cases.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(weekly_out[0].keys()))
        w.writeheader()
        w.writerows(weekly_out)

    # 6. Prepare data/makona-1610-studies.csv (18 studies, clean)
    with (src / "Makona_1610_studies.csv").open(encoding="utf-8", errors="replace") as f:
        study_rows = list(csv.DictReader(f))
    study_out = []
    # Also compute exact counts per study directly from genome_out for transparent audit
    by_ref = Counter(g["reference"] for g in genome_out)
    by_ref_gpv = Counter(g["reference"] for g in genome_out if g["gp82"] == "V")
    by_ref_gp_known = Counter(g["reference"] for g in genome_out if g["gp82"] in ("A", "V"))
    by_ref_dist_known = Counter(g["reference"] for g in genome_out if g["district"] and g["district"] != "Western Area (unsplit)")
    by_ref_country = {}
    for g in genome_out:
        by_ref_country.setdefault(g["reference"], Counter())[g["country"]] += 1

    for r in study_rows:
        ref = (r.get("reference") or "").strip()
        if not ref:
            continue
        # Match against metadata reference (normalising trailing space in "Bell et al ")
        primary_country = by_ref_country.get(ref, Counter()).most_common(1)[0][0] if by_ref_country.get(ref) else "Unknown"
        study_out.append({
            "reference": ref,
            "doi": (r.get("doi") or "").strip(),
            "primary_country": primary_country,
            "from_date": (r.get("from") or "").strip(),
            "to_date": (r.get("to") or "").strip(),
            "platform": (r.get("platform") or "").strip(),
            "sle_genomes": int(r.get("SLE") or 0),
            "gin_genomes": int(r.get("GIN") or 0),
            "lbr_genomes": int(r.get("LBR") or 0),
            "unknown_country_genomes": int(r.get("unknown") or 0),
            "total_genomes": by_ref[ref],
            "gp82_v": by_ref_gpv[ref],
            "gp82_known": by_ref_gp_known[ref],
            "district_known": by_ref_dist_known[ref],
            "publication_date": (r.get("publication") or "").strip(),
            "data_release_date": (r.get("data_release") or "").strip(),
            "notes": (r.get("notes") or "").strip(),
        })

    assert len(study_out) == 18
    assert sum(s["total_genomes"] for s in study_out) == 1610

    with (DATA_DIR / "makona-1610-studies.csv").open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(study_out[0].keys()))
        w.writeheader()
        w.writerows(study_out)

    print("Prepared all data/ and geo/ outputs cleanly:")
    print(f"  makona-1610-genomes.csv : {len(genome_out)} rows")
    print(f"  makona-1610-studies.csv : {len(study_out)} studies (total={sum(s['total_genomes'] for s in study_out)})")
    print(f"  district-summary.csv    : {len(district_summary)} districts (meta seq={sum(d['sequenced_genomes'] for d in district_summary)}, loc seq={sum(d['location_data_sequence_count'] for d in district_summary)}, WHO={sum(d['who_cases'] for d in district_summary)})")
    print(f"  who-weekly-cases.csv    : {len(weekly_out)} rows ({len(week_cols)} weeks, total={sum(weekly_country_totals.values())}, by ISO={dict(weekly_country_totals)})")
    print(f"  west-africa-63-districts.geojson : {len(combined_features)} features ({(GEO_DIR / 'west-africa-63-districts.geojson').stat().st_size:,} bytes)")
    if seq_discrepancies:
        print(f"  NOTE — Location_Data.Sequence_count vs metadata count differences ({len(seq_discrepancies)} districts):", seq_discrepancies[:10])


if __name__ == "__main__":
    main()
