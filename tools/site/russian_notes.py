"""Keep a reviewed Russian explanation tied to the exact source it describes."""

import hashlib
import json
import re
from pathlib import Path

FIELDS = ("economy", "reasoning", "when_to_pick")
PATH = Path(__file__).resolve().parents[2] / "apps/tm-site/card-notes-ru.json"


def source_hash(card):
    source = [card[key] for key in ("score", "tier", *FIELDS)]
    return hashlib.sha256(json.dumps(source, ensure_ascii=False).encode()).hexdigest()


def pending(notes, cards):
    for name in sorted(set(cards) | set(notes)):
        if name not in cards:
            yield name, "retired"
            continue
        note = notes.get(name, {})
        digest = source_hash(cards[name])
        if note.get("source") != digest or any(
            not isinstance(note.get(k), str) or not re.search("[А-Яа-яЁё]", note[k]) for k in FIELDS
        ):
            yield name, digest


def read_notes():
    def unique_keys(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError(f"Duplicate Russian note or field: {key}")
            result[key] = value
        return result

    return json.loads(PATH.read_text(encoding="utf-8"), object_pairs_hook=unique_keys)
