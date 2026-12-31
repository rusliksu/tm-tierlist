"""Check rendered ratings, category coverage, and publish mirrors."""

import argparse
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path

from russian_notes import FIELDS, pending, read_notes

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "apps/tm-site/src"
CATEGORIES = {"all": None, "corporations": {"corporation"}, "preludes": {"prelude"},
              "projects": {"active", "automated", "event", "project"}, "ceos": {"ceo"}}


def assignment(text, name):
    match = re.search(rf"^const {name} = (.+);$", text, re.MULTILINE)
    if not match:
        raise AssertionError(f"Missing JSON assignment: {name}")
    return json.loads(match[1])


def fingerprint(rows):
    compact = sorted((name, row["score"], row["tier"]) for name, row in rows.items())
    return hashlib.sha256(json.dumps(compact, ensure_ascii=False, separators=(",", ":")).encode()).hexdigest()


class Cards(HTMLParser):
    def __init__(self):
        super().__init__()
        self.tier = None
        self.rows = {}
        self.filters = {}

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        classes = attrs.get("class", "").split()
        if "tier-row" in classes:
            self.tier = attrs["data-tier"]
        if "card" in classes:
            name = attrs["data-name"]
            assert any(item.startswith("ctype-") for item in classes), f"Missing category identity: {name}"
            if name in self.rows:
                raise AssertionError(f"Duplicate card: {name}")
            self.rows[name] = {"score": int(attrs["data-score"]), "tier": self.tier}
            self.filters[name] = (attrs["data-mechanics"].split(","), attrs["data-roles"].split(","))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--advisor-root", type=Path)
    args = parser.parse_args()
    manifest_path = ROOT / "apps/tm-site/tierlist-ratings-manifest.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.exists() else None
    evaluations = json.loads((args.advisor_root / "data/evaluations.json").read_text(encoding="utf-8")) if args.advisor_root else None
    if not evaluations and not manifest:
        raise AssertionError("A pinned manifest or --advisor-root is required")
    reviewed = manifest.get("reviewedProjects", {}) if manifest else {}
    facts = {}
    if args.advisor_root:
        source = args.advisor_root / "data/fanmade-revisions/epic-giga-v1.json"
        facts = {card["name"]: card for card in json.loads(source.read_text(encoding="utf-8"))["cards"]}
        identities = {name: card["cardNumber"] for name, card in facts.items()}
        if manifest:
            assert reviewed == identities, "Reviewed edition drift"
        reviewed = identities
    assert len(reviewed) == len(set(reviewed.values())) == 102, "Incomplete EPIC/GIGA projects"
    all_names = None
    category_counts = {}
    category_tiers = {}
    preserved_evidence = manifest["preservedWikiEvidence"] if manifest else {}
    wiki = json.loads((SOURCE / "wiki/wiki-data.json").read_text(encoding="utf-8"))
    notes = read_notes()
    assert wiki["evaluationStats"]["cards"] == len(wiki["cards"]), "Wiki count drift"
    if manifest:
        assert wiki["ratingsCommit"] == manifest["sourceCommit"], "Wiki source drift"
        assert manifest["inputs"]["data/evaluations.json"] == manifest["evaluationsSha256"]
        if evaluations:
            data = (args.advisor_root / "data/evaluations.json").read_bytes().replace(b"\r\n", b"\n")
            assert hashlib.sha256(data).hexdigest() == manifest["evaluationsSha256"], "Advisor snapshot drift"
    for row in [*wiki["cardEvidence"].values(), *wiki["cardEvidenceStats"]["topCards"]]:
        name = row["name"]
        assert all(row[field] == wiki["cards"][name][field] for field in ("score", "tier")), f"Wiki evidence differs: {name}"
    for category, allowed in CATEGORIES.items():
        expected = {name: row for name, row in evaluations.items()
                    if allowed is None or row["type"] in allowed} if evaluations else None
        for suffix in ("", "_ru"):
            filename = f"tierlist_{category}{suffix}.html"
            text = (SOURCE / "output" / filename).read_text(encoding="utf-8")
            published = (ROOT / "output" / filename).read_text(encoding="utf-8")
            assert text == published, f"Publish mirror differs: {filename}"
            cards = Cards()
            cards.feed(text)
            subtitle = re.search(r'<div class="subtitle">[^<\n]*?— (\d+) (?:cards|карт)\b', text)
            assert subtitle and int(subtitle[1]) == len(cards.rows), f"Subtitle count drift: {filename}"
            modal = assignment(text, "cardsData")
            images = assignment(text, "modalImagePaths")
            coords = assignment(text, "spriteConfig")["coords"]
            if category in ("all", "projects"):
                assert "Sinus Irdium Road Network" not in modal, f"Duplicate Moon road: {filename}"
                for name, number in reviewed.items():
                    key = f"{filename} {number} {name}"
                    entry = modal[name]
                    if number in ("A05", "A07", "A09", "A12", "A18", "A19"):
                        mechanics, roles = cards.filters[name]
                        assert "Adjacency" in mechanics and "Ares board" in roles, f"Ares filters: {key}"
                        assert entry["mechanics"] == mechanics and entry["roles"] == roles, f"Ares modal: {key}"
                    if number == "CB46":
                        assert "Claim" not in entry["mechanics"] and "Claim" not in cards.filters[name][0], key
                    assert name not in coords, f"Old sprite hides reviewed preview: {key}"
                    assert images[name].endswith(".ru.webp") == bool(suffix), f"Artwork language: {key}"
                    assert f'src="{images[name]}"' in text, f"Project thumbnail: {key}"
                    assert re.search(r"[А-Яа-яЁё]", entry["name_ru"]), f"Missing Russian title: {key}"
                    assert re.search(r"[А-Яа-яЁё]", entry["description_ru"]), f"Missing Russian text: {key}"
                    assert entry["description"] and not re.search(r"[А-Яа-яЁё]", entry["description"]), key
                    if facts:
                        fact = facts[name]
                        tags = [tag.title() for tag in fact["tags"]]
                        if fact["type"] == "event":
                            tags.append("Event")
                        assert entry["tags"] == tags and entry["cost"] == fact["cost"], f"Price or tags: {key}"
                        assert entry["card_type"] == fact["type"], f"Project type: {key}"
                        expected_gate = bool(fact["requirements"]) or number in ("V59", "V70")
                        assert bool(entry["requirements"]) == expected_gate, f"Requirement: {key}"
                        points = fact.get("victoryPoints")
                        if isinstance(points, int):
                            assert entry["vp"] == points, f"Fixed points: {key}"
                        elif points:
                            assert bool(re.search(r"[А-Яа-яЁё]", entry["vp"])) == bool(suffix), f"VP wording: {key}"
                garden, squad = modal["Flying Garden"], modal["Ace Veteran Squad"]
                assert garden["name_ru"] == "Летающий сад", f"Missing garden translation: {filename}"
                assert squad["name_ru"] == "Эскадрилья опытных асов", f"Missing squad translation: {filename}"
                assert garden["tags"] == ["Space", "Plant"], f"Outdated garden tags: {filename}"
                assert "adjacent to any off-world city" in garden["description"]
                assert "рядом с городом вне Марса" in garden["description_ru"]
                assert "titanium production 1 step" in squad["description"]
                assert "производству титана" in squad["description_ru"]
                for name in ("Flying Garden", "Ace Veteran Squad"):
                    assert images[name].endswith(".ru.webp") == bool(suffix), f"Wrong artwork language: {filename}"
                    assert f'src="{images[name]}"' in text, f"Missing revised thumbnail: {name}"
            missing = set(modal) - set(coords) - set(images)
            assert not missing, f"{filename}: missing artwork for {sorted(missing)}"
            assert '<div class="placeholder">' not in text, f"Missing card thumbnail: {filename}"
            for name in set(modal) - set(coords):
                assert (ROOT / "output" / images[name]).is_file(), f"{filename}: broken image for {name}"
            if not suffix and category == "all":
                originals = modal
                assert not list(pending(notes, originals)), "Russian explanations need review"
                name = next(iter(originals))
                changed = dict(originals[name], reasoning="changed")
                assert name in dict(pending({name: notes[name]}, {name: changed}))
                untranslated = dict(notes[name], economy="English only")
                assert name in dict(pending({name: untranslated}, {name: originals[name]}))
                assert name in dict(pending({}, {name: originals[name]}))
                assert dict(pending({name: notes[name]}, {})) == {name: "retired"}
            assert set(cards.rows) == set(modal), f"DOM/modal coverage differs: {filename}"
            for name, row in cards.rows.items():
                if suffix:
                    assert wiki["cards"][name]["nameRu"] == modal[name]["name_ru"], f"Wiki name differs: {name}"
                assert wiki["cards"][name]["synergyCount"] == len(modal[name]["synergies"]), f"Wiki synergies differ: {name}"
                original = evaluations[name] if evaluations else originals[name]
                assert modal[name]["synergies"] == original["synergies"], f"Synergy drift: {name}"
                related = [other for other in original["synergies"] if other in originals]
                assert wiki["cards"][name]["relatedCards"] == related, f"Wiki links differ: {name}"
                for field in FIELDS:
                    expected_text = notes[name][field] if suffix else original[field]
                    assert modal[name][field] == expected_text, f"{filename}: {field} differs for {name}"
                    assert wiki["cards"][name]["notesRu"][field] == notes[name][field], f"Wiki text drift: {name}"
                assert row == {"score": modal[name]["score"], "tier": modal[name]["tier"]}, f"DOM/modal rating differs: {name}"
                if name in preserved_evidence:
                    assert modal[name].get("wiki_evidence") == preserved_evidence[name], f"Wiki evidence lost or changed: {name}"
            if expected is not None:
                missing = set(expected) - set(cards.rows)
                extra = set(cards.rows) - set(expected)
                assert not missing and not extra, f"{filename}: missing={len(missing)}, extra={sorted(extra)}"
                for name, row in cards.rows.items():
                    assert row == {"score": expected[name]["score"], "tier": expected[name]["tier"]}, f"Canonical rating differs: {name}"
            if manifest:
                pin = manifest["categories"][category]
                assert len(cards.rows) == pin["count"], f"Count drift: {filename}"
                assert fingerprint(cards.rows) == pin["scoreTierSha256"], f"Pinned rating drift: {filename}"
            assert "TerraLabs Research" not in modal, f"Stale Terralabs spelling: {filename}"
            if category == "all":
                all_names = set(cards.rows)
                assert all_names == set(wiki["cards"]), "Wiki coverage differs"
                assert fingerprint(wiki["cards"]) == fingerprint(cards.rows), "Wiki ratings differ"
            assert all_names is not None and set(cards.rows) <= all_names
            assert set(modal) <= set(assignment(text, "crossPageMap")), f"Missing category links: {filename}"
            category_counts[category] = len(cards.rows)
            category_tiers[category] = {tier: sum(row["tier"] == tier for row in cards.rows.values())
                                        for tier in ("S", "A", "B", "C", "D", "F")}
    landing = (SOURCE / "index.html").read_text(encoding="utf-8")
    assert landing == (ROOT / "index.html").read_text(encoding="utf-8"), "Landing mirror differs"
    stats = assignment(landing, "tierData")
    for identity, category in {"all": "all", "corps": "corporations", "preludes": "preludes",
                               "projects": "projects", "ceos": "ceos"}.items():
        assert stats[identity] == category_tiers[category], f"Landing distribution differs: {category}"
        count = re.search(rf'id="card-{identity}".*?<div class="count" data-ru="(\d+) карт"', landing, re.DOTALL)
        assert count and int(count[1]) == category_counts[category], f"Landing count differs: {category}"
    print(f"Tierlist ratings: 10 pages, {category_counts}, exact score/tier and mirrors passed")


if __name__ == "__main__":
    main()
