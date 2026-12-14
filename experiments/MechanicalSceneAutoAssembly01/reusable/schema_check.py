"""A small JSON-Schema subset checker (no third-party dependency).

The two schemas in this package only need a handful of keywords, and the repo
must stay runnable with a bare Python install, so ``jsonschema`` is not a
dependency.  Supported keywords:

    type, required, properties, additionalProperties, items, minItems,
    maxItems, minimum, maximum, exclusiveMinimum, exclusiveMaximum, enum,
    const, pattern, $ref (local), allOf, if/then/else, definitions

Anything else is ignored on purpose.  ``check`` returns a list of
``"path: message"`` strings - empty means valid.
"""

from __future__ import annotations

import json
import re
from pathlib import Path

_TYPES = {
    "object": dict,
    "array": list,
    "string": str,
    "boolean": bool,
    "integer": int,
    "number": (int, float),
    "null": type(None),
}


def _resolve(root: dict, ref: str) -> dict:
    if not ref.startswith("#/"):
        raise ValueError(f"only local $ref is supported, got {ref!r}")
    node = root
    for part in ref[2:].split("/"):
        node = node[part]
    return node


def _type_ok(value, expected) -> bool:
    if expected == "integer":
        return isinstance(value, int) and not isinstance(value, bool)
    if expected == "number":
        return isinstance(value, (int, float)) and not isinstance(value, bool)
    if expected == "boolean":
        return isinstance(value, bool)
    py = _TYPES.get(expected)
    if py is None:
        return True
    if expected == "object":
        return isinstance(value, dict)
    return isinstance(value, py) and not (expected != "boolean" and isinstance(value, bool))


def check(instance, schema: dict, root: dict | None = None, path: str = "$") -> list:
    root = root or schema
    errors: list = []

    if "$ref" in schema:
        return check(instance, _resolve(root, schema["$ref"]), root, path)

    if "type" in schema:
        expected = schema["type"]
        options = expected if isinstance(expected, list) else [expected]
        if not any(_type_ok(instance, opt) for opt in options):
            errors.append(f"{path}: expected type {expected}, got {type(instance).__name__}")
            return errors

    if "enum" in schema and instance not in schema["enum"]:
        errors.append(f"{path}: {instance!r} not in enum {schema['enum']}")

    if "const" in schema and instance != schema["const"]:
        errors.append(f"{path}: expected const {schema['const']!r}, got {instance!r}")

    if isinstance(instance, str) and "pattern" in schema:
        if not re.search(schema["pattern"], instance):
            errors.append(f"{path}: {instance!r} does not match {schema['pattern']}")

    if isinstance(instance, (int, float)) and not isinstance(instance, bool):
        if "minimum" in schema and instance < schema["minimum"]:
            errors.append(f"{path}: {instance} < minimum {schema['minimum']}")
        if "maximum" in schema and instance > schema["maximum"]:
            errors.append(f"{path}: {instance} > maximum {schema['maximum']}")
        if "exclusiveMinimum" in schema and instance <= schema["exclusiveMinimum"]:
            errors.append(f"{path}: {instance} <= exclusiveMinimum {schema['exclusiveMinimum']}")
        if "exclusiveMaximum" in schema and instance >= schema["exclusiveMaximum"]:
            errors.append(f"{path}: {instance} >= exclusiveMaximum {schema['exclusiveMaximum']}")

    if isinstance(instance, dict):
        for key in schema.get("required", []):
            if key not in instance:
                errors.append(f"{path}: missing required property {key!r}")
        properties = schema.get("properties", {})
        for key, value in instance.items():
            if key in properties:
                errors.extend(check(value, properties[key], root, f"{path}.{key}"))
            elif schema.get("additionalProperties") is False:
                errors.append(f"{path}: unexpected property {key!r}")
            elif isinstance(schema.get("additionalProperties"), dict):
                errors.extend(check(value, schema["additionalProperties"], root, f"{path}.{key}"))

    if isinstance(instance, list):
        if "minItems" in schema and len(instance) < schema["minItems"]:
            errors.append(f"{path}: {len(instance)} items < minItems {schema['minItems']}")
        if "maxItems" in schema and len(instance) > schema["maxItems"]:
            errors.append(f"{path}: {len(instance)} items > maxItems {schema['maxItems']}")
        item_schema = schema.get("items")
        if isinstance(item_schema, dict):
            for i, value in enumerate(instance):
                errors.extend(check(value, item_schema, root, f"{path}[{i}]"))

    for subschema in schema.get("allOf", []):
        errors.extend(check(instance, subschema, root, path))

    if "if" in schema:
        branch = schema.get("then") if not check(instance, schema["if"], root, path) else schema.get("else")
        if isinstance(branch, dict):
            errors.extend(check(instance, branch, root, path))

    return errors


def check_file(instance_path: str | Path, schema_path: str | Path) -> list:
    instance = json.loads(Path(instance_path).read_text(encoding="utf-8"))
    schema = json.loads(Path(schema_path).read_text(encoding="utf-8"))
    return check(instance, schema)


if __name__ == "__main__":  # pragma: no cover
    import sys

    if len(sys.argv) < 3:
        print("usage: schema_check.py <instance.json> <schema.json>")
        raise SystemExit(2)
    problems = check_file(sys.argv[1], sys.argv[2])
    print("\n".join(problems) if problems else "OK")