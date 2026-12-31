"""Import canonical advisor evaluations without replacing the site's UI or sprites."""

import argparse
import hashlib
import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode = True
from russian_notes import FIELDS, pending, read_notes

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "apps/tm-site/src"
REVIEWED_CARDS = ("data/fanmade-revisions/orbital-v1.json", "data/fanmade-revisions/epic-giga-v1.json")
INPUTS = ("data/evaluations.json", "data/card_index.json", "data/ceo_cards.json", *REVIEWED_CARDS,
          "data/card_names_ru.json", "data/image_mapping.json", "scripts/generate_visual_tierlist.py",
          "tools/site/wiki/card-index.js")


def advisor_snapshot(advisor):
    def git(*args):
        return subprocess.check_output(["git", "-C", str(advisor), *args], text=True).strip()

    commit = git("rev-parse", "HEAD")
    if git("status", "--porcelain", "--", *INPUTS):
        raise ValueError("Advisor inputs must come from a clean commit")
    return commit, {path: hashlib.sha256((advisor / path).read_bytes().replace(b"\r\n", b"\n")).hexdigest()
                    for path in INPUTS}


def assignment(text, name):
    return json.loads(re.search(rf"^const {name} = (.+);$", text, re.MULTILINE)[1])


def fingerprint(rows):
    compact = sorted((name, row["score"], row["tier"]) for name, row in rows.items())
    return hashlib.sha256(json.dumps(compact, ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()


def replace_once(text, pattern, replacement):
    result, count = re.subn(pattern, lambda _: replacement, text, count=1, flags=re.DOTALL)
    if count != 1:
        raise ValueError(f"Expected one template marker: {pattern}")
    return result


def existing_atlas(config):
    fields = {"path": "path", "sheet_width": "sheetWidth", "sheet_height": "sheetHeight",
              "thumb_width": "thumbWidth", "thumb_height": "thumbHeight",
              "display_thumb_width": "displayThumbWidth", "display_thumb_height": "displayThumbHeight",
              "display_sheet_width": "displaySheetWidth", "display_sheet_height": "displaySheetHeight",
              "source_scale": "sourceScale", "coords": "coords"}
    return {target: config[source] for target, source in fields.items()}


def refresh_wiki(advisor, evaluations, manifest, outputs, notes, names_ru):
    # Keep the site's public report archive. Advisor's current report set is different.
    wiki = json.loads((SOURCE / "wiki/wiki-data.json").read_text(encoding="utf-8"))
    index = json.loads(subprocess.check_output([
        "node", "-e", """
        const {buildCardIndex, evaluationStats} = require('./tools/site/wiki/card-index');
        const rows = require('./data/evaluations.json');
        console.log(JSON.stringify({cards: buildCardIndex(rows), evaluationStats: evaluationStats(rows)}));
        """
    ], cwd=advisor, encoding="utf-8"))
    if fingerprint(index["cards"]) != fingerprint(evaluations):
        raise ValueError("Wiki ratings differ from the tier list input")
    wiki.update(index)
    for name, card in wiki["cards"].items():
        card["nameRu"] = names_ru.get(name, "")
        card["notesRu"] = {key: notes[name][key] for key in FIELDS}
        card["relatedCards"] = [other for other in evaluations[name]["synergies"] if other in evaluations]
    wiki["generatedBy"] = "tools/site/refresh-tierlist.py"
    wiki["ratingsCommit"] = manifest["sourceCommit"]
    for row in [*wiki["cardEvidence"].values(), *wiki["cardEvidenceStats"]["topCards"]]:
        card = wiki["cards"][row["name"]]
        for field in ("score", "tier", "type"):
            if field in row:
                row[field] = card[field]
    sources = wiki["sourceFiles"] + [item for family in wiki["sourceFamilies"] for item in family["files"]]
    for item in sources:
        if item["path"] == "data/evaluations.json":
            item["bytes"] = len((advisor / item["path"]).read_bytes().replace(b"\r\n", b"\n"))
            item["modified"] = "sha256:" + manifest["evaluationsSha256"][:16]
    content = json.dumps(wiki, ensure_ascii=False, indent=2) + "\n"
    for root in (SOURCE, ROOT):
        outputs[root / "wiki/wiki-data.json"] = content


def apply_reviewed_cards(advisor, evaluations, card_index):
    """Overlay reviewed rules on the site without touching older game snapshots."""
    reviewed = {}
    for filename in REVIEWED_CARDS:
        source = json.loads((advisor / filename).read_text(encoding="utf-8"))
        for fact in source["cards"]:
            name = fact["name"]
            rating = evaluations[name]
            original = card_index.get(name, {})
            if (name in reviewed or rating["catalog_calibration"]["rulesRevision"] != fact["rulesRevision"] or
                    rating["provenance"]["sourceRevision"] != source["sourceRevision"] or
                    rating["provenance"]["sourcePath"] != fact["source"] or
                    original.get("id", fact["cardNumber"]) != fact["cardNumber"]):
                raise ValueError(f"Card edition differs from the rating for {name}")
            reviewed[name] = fact
            expansion = {"ares": "Ares", "moon": "Moon", "venusPhase2": "Venus Phase 2"}.get(fact["module"])
            card_index[name] = {
                "id": fact["cardNumber"], "name": name, "cost": fact["cost"], "type": fact["type"],
                "module": fact["module"], "expansion": expansion or original.get("expansion", fact["module"]),
                "compatibility": fact["compatibility"], "hasAction": fact["hasAction"],
                "tags": [tag.title() for tag in fact["tags"]] + (["Event"] if fact["type"] == "event" else []),
                "description": " ".join(filter(None, [fact.get("description"), *fact["renderText"]])),
                "description_ru": rating["description_ru"],
            }
            if fact["rulesRevision"] == "orbital-v1":
                for field in ("requirements", "victoryPoints"):
                    if field in original:
                        card_index[name][field] = original[field]
    return reviewed


def reviewed_points(fact, russian):
    points = fact.get("victoryPoints", "")
    if not points or isinstance(points, int):
        return points
    number = fact["cardNumber"]
    wording = {
        "A05": ("1 per adjacent ocean", "1 за каждый соседний океан"),
        "M14": ("2 per adjacent mine", "2 за каждую соседнюю шахту"),
        "M15": ("2 per adjacent road", "2 за каждую соседнюю дорогу"),
        "M22": ("1 per 3 data here", "1 за каждые 3 данных на карте"),
        "M24": ("2 per science resource here", "2 за каждый научный ресурс на карте"),
        "M45": ("1 per 2 microbes left here", "1 за каждые 2 оставшихся микроба на карте"),
        "M53": ("1 per 3 cities in play", "1 за каждые 3 города в игре"),
        "M70": ("1 per Moon tag you own", "1 за каждую вашу метку Луны"),
        "CB25": ("1 per 3 microbes here", "1 за каждые 3 микроба на карте"),
        "H19": ("1 per card you own holding floaters", "1 за каждую вашу карту с аэростатами"),
        "SOL11": ("1 per lunar habitat you own", "1 за каждое ваше лунное поселение"),
        "SL09": ("1 per 2 data here", "1 за каждые 2 данных на карте"),
    }
    if points == {"tag": "galactic", "each": 3}:
        return "3 за каждую вашу метку галактики" if russian else "3 per Galactic tag you own"
    return wording[number][int(russian)]


def localize_reviewed(card, fact, russian):
    # The reviewed project descriptions begin with their requirement. Preserve
    # the complete description as well for search and the compact preview.
    # The server also checks two ownership gates through bespokeCanPlay.
    if fact["cardNumber"] == "V70":
        card["requirements"] = "Нужна своя колония" if russian else "Requires a colony of your own"
    elif fact["requirements"] or fact["cardNumber"] == "V59":
        description = card["description_ru" if russian else "description"]
        card["requirements"] = description.split(". ", 1)[0].rstrip(".")
        if russian and fact["cardNumber"] == "CB46":
            card["requirements"] = "Кислород не выше 4 %"
    card["vp"] = reviewed_points(fact, russian)
    # Both Survey cards also trigger on Ares adjacency rewards. Their printed
    # wording covers placement in general, so keyword detection misses them.
    if fact["cardNumber"] in ("A07", "A09"):
        if "Adjacency" not in card["mechanics"]:
            card["mechanics"].append("Adjacency")
        if "Ares board" not in card["roles"]:
            card["roles"].append("Ares board")
    # Martian Samples claims land. The Claim filter denotes underground resources.
    if fact["cardNumber"] == "CB46" and "Claim" in card["mechanics"]:
        card["mechanics"].remove("Claim")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--advisor-root", type=Path, required=True)
    parser.add_argument("--check", action="store_true", help="Compare without writing. Exit 2 if a refresh is needed.")
    args = parser.parse_args()
    advisor = args.advisor_root.resolve()
    commit, inputs = advisor_snapshot(advisor)
    outputs = {}
    generator_path = advisor / "scripts/generate_visual_tierlist.py"
    spec = importlib.util.spec_from_file_location("advisor_tierlist_generator", generator_path)
    generator = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(generator)
    generator.LANG_RU = True
    evaluations, card_index, image_mapping, names_ru = generator.load_data()
    reviewed = apply_reviewed_cards(advisor, evaluations, card_index)
    notes = read_notes()
    stale = dict(pending(notes, evaluations))
    if stale:
        print("Review Russian explanations before rebuilding:")
        print(json.dumps(stale, indent=2, ensure_ascii=False))
        raise SystemExit(2)
    manifest_path = ROOT / "apps/tm-site/tierlist-ratings-manifest.json"
    previous_manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    preserved_evidence = previous_manifest["preservedWikiEvidence"]
    builder_assets = (SOURCE / "tierlist-builder-assets.js").read_text(encoding="utf-8")
    metadata = json.loads(re.search(r"=\s*(\{.*\});?\s*$", builder_assets, re.DOTALL)[1]).get("cardMetadata", {})
    # Keep assets already supplied by the site; missing artwork uses its text fallback.
    image_mapping = {name: path for name, path in image_mapping.items() if (ROOT / path).is_file()}
    catalog_art = json.loads((ROOT / "apps/tm-site/catalog-art.json").read_text(encoding="utf-8"))
    for name, path in catalog_art.items():
        if not (ROOT / path).is_file():
            raise ValueError(f"Missing catalog artwork for {name}: {path}")
    new_projects = {name: fact["cardNumber"] for name, fact in reviewed.items()
                    if fact["rulesRevision"] == "epic-giga-v1"}
    manifest = {"sourceRepo": "rusliksu/tm-advisor",
                "sourceCommit": previous_manifest["sourceCommit"] if previous_manifest.get("inputs") == inputs else commit,
                "inputs": inputs,
                "reviewedProjects": new_projects,
                "evaluationsSha256": inputs["data/evaluations.json"],
                "sourceSiteCommit": previous_manifest["sourceSiteCommit"],
                "preservedWikiEvidence": preserved_evidence,
                "categories": {}}
    refresh_wiki(advisor, evaluations, manifest, outputs, notes, names_ru)
    tier_counts = {}
    for category in generator.CARD_TYPES:
        for russian in (False, True):
            generator.LANG_RU = russian
            filename = f"tierlist_{category}{'_ru' if russian else ''}.html"
            output = SOURCE / "output" / filename
            original = output.read_text(encoding="utf-8")
            sprite = assignment(original, "spriteConfig")
            if "TerraLabs Research" in sprite["coords"]:
                sprite["coords"]["Terralabs Research"] = sprite["coords"].pop("TerraLabs Research")
            # Embedded legacy sprite thumbnails take precedence over localized images.
            for name in (*new_projects, "Sinus Irdium Road Network"):
                sprite["coords"].pop(name, None)
            generator.build_sprite_atlas = lambda *unused: existing_atlas(sprite)
            tiers = generator.get_cards_for_category(category, evaluations, card_index, names_ru)
            for group in tiers.values():
                for card in group:
                    if russian:
                        card.update({key: notes[card["name"]][key] for key in FIELDS})
                    if card["name"] in new_projects:
                        localize_reviewed(card, reviewed[card["name"]], russian)
                    if card["name"] in preserved_evidence:
                        card["wiki_evidence"] = preserved_evidence[card["name"]]
                    # Category identity is known even when the card-facts index is incomplete.
                    if not card["card_type"]:
                        card_type = generator.resolve_card_type(card["name"], evaluations[card["name"]], card_index)
                        card["card_type"] = metadata.get(card["name"], {}).get("type", card_type) if card_type == "project" else card_type
            page_art = {card["name"]: catalog_art[card["name"]] for group in tiers.values()
                        for card in group if card["name"] in catalog_art}
            if russian:
                for name, image in page_art.items():
                    localized = Path(image).with_suffix(".ru.webp")
                    if (ROOT / localized).is_file():
                        page_art[name] = localized.as_posix()
            generated = generator.generate_html(category, tiers, {**image_mapping, **page_art},
                                                generator.build_cross_page_map(evaluations, card_index))
            rows_pattern = r'<div class="container">.*?(?=<div class="modal-overlay")'
            rows = re.search(rows_pattern, generated, re.DOTALL).group()
            updated = replace_once(original, rows_pattern, rows)
            if russian:
                updated = updated.replace('home: "Wiki"', 'home: "Вики карты"')
                updated = updated.replace('evidence: "Evidence"', 'evidence: "Источники"')
                updated = updated.replace('>Wiki / контекст<', '>Вики и материалы<')
                updated = updated.replace("href: '../wiki/index.html#wiki-entry', label: wikiLabels.home",
                                          "href: wikiCardEvidenceHref(cardName), label: wikiLabels.home")
            for name in ("cardsData", "crossPageMap", "spriteConfig", "modalImagePaths"):
                value = assignment(generated, name)
                encoded = json.dumps(value, ensure_ascii=False).replace("<", "\\u003c")
                updated = replace_once(updated, rf"const {name} = [^\n]+;", f"const {name} = {encoded};")
            for identity in ("tierFilters", "tagFilters", "expFilters", "mechanicFilters", "roleFilters"):
                pattern = rf'<div class="filter-chips" id="{identity}">.*?</div>'
                filters = re.search(pattern, generated, re.DOTALL).group()
                updated = replace_once(updated, pattern, filters)
            cards = {card["name"]: card for group in tiers.values() for card in group}
            # The same wording can occur inside an evaluation, e.g. “— 2 карты”.
            subtitle = r'(<div class="subtitle">[^<\n]*?— )\d+( (?:cards|карт)\b)'
            updated, matches = re.subn(subtitle, rf"\g<1>{len(cards)}\g<2>", updated)
            if matches != 1:
                raise ValueError(f"Missing or ambiguous card count in {filename}")
            updated = generator.strip_trailing_whitespace(updated)
            for destination in (output, ROOT / "output" / filename):
                outputs[destination] = updated
            manifest["categories"][category] = {"count": len(cards), "scoreTierSha256": fingerprint(cards)}
            tier_counts[category] = {tier: len(group) for tier, group in tiers.items()}

    landing = (SOURCE / "index.html").read_text(encoding="utf-8")
    categories = {"all": "all", "corps": "corporations", "preludes": "preludes", "projects": "projects", "ceos": "ceos"}
    for identity, category in categories.items():
        count = manifest["categories"][category]["count"]
        pattern = rf'(<a class="nav-card" id="card-{identity}".*?<div class="count").*?</div>'
        match = re.search(pattern, landing, re.DOTALL)
        landing = replace_once(landing, pattern, match[1] + f' data-ru="{count} карт" data-en="{count} cards">{count} карт</div>')
    total = manifest["categories"]["all"]["count"]
    landing = re.sub(r"\b\d+( (?:карт оценены|cards rated))", rf"{total}\g<1>", landing)
    for category, labels in (("corporations", "корпораций|corps"), ("preludes", "прелюдий|preludes"),
                             ("projects", "проектных карт|projects"), ("ceos", "CEO|CEOs")):
        count = manifest["categories"][category]["count"]
        landing = re.sub(rf"\b\d+( (?:{labels})\b)", rf"{count}\g<1>", landing)
    for tier, count in tier_counts["all"].items():
        pattern = rf'(<span class="stat-label">{tier}</span>\s*<span class="stat-value">)\d+(</span>)'
        landing = re.sub(pattern, rf"\g<1>{count}\g<2>", landing)
    data = {identity: tier_counts[category] for identity, category in categories.items()}
    landing = replace_once(landing, r"const tierData = \{.*?\};", f"const tierData = {json.dumps(data)};")
    for destination in (SOURCE / "index.html", ROOT / "index.html"):
        outputs[destination] = landing
    outputs[manifest_path] = json.dumps(manifest, indent=2) + "\n"
    if advisor_snapshot(advisor) != (commit, inputs):
        raise ValueError("Advisor changed during the build. Retry on a stable checkout.")
    changed = [p for p, content in outputs.items() if not p.exists() or p.read_text(encoding="utf-8") != content]
    if args.check and changed:
        print("Refresh needed:", ", ".join(p.relative_to(ROOT).as_posix() for p in changed))
        raise SystemExit(2)
    for path in changed:
        path.write_text(outputs[path], encoding="utf-8", newline="\n")
    print(f"Advisor {commit[:9]}: {total} cards, {len(changed)} files updated")


if __name__ == "__main__":
    main()
