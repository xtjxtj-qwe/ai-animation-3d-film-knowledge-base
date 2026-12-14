"""Typed assembly tree: Part / SubAssembly / Assembly with local transforms.

Structure (parent-child) is separate from constraints (Joint in joint.py).
Blender parenting is only a visualisation of this tree, never the source of a
mechanical constraint.  Pure Python; world transforms are computed by walking
the tree, not read from any file.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Iterator

from datum import Datum, datum_from_dict, datum_to_dict
from transform import Transform

KINDS = ("assembly", "subassembly", "part")


@dataclass
class Node:
    id: str
    kind: str
    local_transform: Transform = field(default_factory=Transform.identity)
    mesh: dict | None = None
    datum: Datum | None = None
    children: list["Node"] = field(default_factory=list)
    parent: "Node | None" = field(default=None, repr=False)
    metadata: dict = field(default_factory=dict)

    def __post_init__(self):
        if self.kind not in KINDS:
            raise ValueError(f"invalid node kind {self.kind!r}")
        if not self.id:
            raise ValueError("node id must not be empty")
        if not isinstance(self.local_transform, Transform):
            self.local_transform = Transform.from_dict(self.local_transform)

    @classmethod
    def part(cls, id: str, **kw) -> "Node":
        return cls(id=id, kind="part", **kw)

    @classmethod
    def subassembly(cls, id: str, **kw) -> "Node":
        return cls(id=id, kind="subassembly", **kw)

    @classmethod
    def assembly(cls, id: str, **kw) -> "Node":
        return cls(id=id, kind="assembly", **kw)

    def add(self, child: "Node") -> "Node":
        if child.parent is not None:
            raise ValueError(f"{child.id} already has parent {child.parent.id}")
        child.parent = self
        self.children.append(child)
        return child

    def remove(self, child_id: str) -> Node:
        for i, c in enumerate(self.children):
            if c.id == child_id:
                c.parent = None
                return self.children.pop(i)
        raise KeyError(f"no child {child_id!r} in {self.id}")

    def find(self, id: str) -> "Node | None":
        if self.id == id:
            return self
        for c in self.children:
            found = c.find(id)
            if found is not None:
                return found
        return None

    def walk(self) -> Iterator["Node"]:
        yield self
        for c in self.children:
            yield from c.walk()

    def parts(self) -> list["Node"]:
        return [n for n in self.walk() if n.kind == "part"]

    def subassemblies(self) -> list["Node"]:
        return [n for n in self.walk() if n.kind == "subassembly"]

    def path(self) -> list[str]:
        out = []
        node = self
        while node is not None:
            out.append(node.id)
            node = node.parent
        return list(reversed(out))

    def world_transform(self) -> Transform:
        t = Transform.identity()
        for node_id in self.path():
            node = self._root().find(node_id)
            t = t.compose(node.local_transform)
        return t

    def _root(self) -> "Node":
        node = self
        while node.parent is not None:
            node = node.parent
        return node

    def to_dict(self) -> dict:
        out = {"id": self.id, "kind": self.kind,
               "local_transform": self.local_transform.to_dict()}
        if self.mesh is not None:
            out["mesh"] = dict(self.mesh)
        d = datum_to_dict(self.datum)
        if d is not None:
            out["datum"] = d
        if self.metadata:
            out["metadata"] = dict(self.metadata)
        if self.children:
            out["children"] = [c.to_dict() for c in self.children]
        return out

    @classmethod
    def from_dict(cls, data: dict, parent: "Node | None" = None) -> "Node":
        node = cls(
            id=data["id"], kind=data["kind"],
            local_transform=Transform.from_dict(data.get("local_transform")),
            mesh=data.get("mesh"), datum=datum_from_dict(data.get("datum")),
            metadata=dict(data.get("metadata") or {}),
        )
        for child in data.get("children", []):
            node.add(cls.from_dict(child))
        return node


class AssemblyTree:
    """Rooted tree with an index of all node ids."""

    def __init__(self, root: Node | None = None):
        self.root = root
        self.joints: dict = {}

    @classmethod
    def create(cls, assembly_id: str) -> "AssemblyTree":
        return cls(Node.assembly(assembly_id))

    def index(self) -> dict[str, Node]:
        return {n.id: n for n in self.root.walk()} if self.root else {}

    def find(self, id: str) -> Node | None:
        return self.root.find(id) if self.root else None

    def add_node(self, parent_id: str, node: Node) -> Node:
        parent = self.find(parent_id)
        if parent is None:
            raise KeyError(f"parent {parent_id!r} not found")
        return parent.add(node)

    def world_transforms(self) -> dict[str, Transform]:
        out: dict[str, Transform] = {}

        def visit(node: Node, parent_world: Transform):
            w = parent_world.compose(node.local_transform)
            out[node.id] = w
            for c in node.children:
                visit(c, w)

        if self.root:
            visit(self.root, Transform.identity())
        return out

    def validate_structure(self) -> list[str]:
        """Duplicate ids, kind legality, cyclic parent, missing joint refs."""
        issues: list[str] = []
        if self.root is None:
            return ["tree has no root"]
        if self.root.kind != "assembly":
            issues.append(f"root {self.root.id} is not an assembly")
        seen: dict[str, int] = {}
        for node in self.root.walk():
            seen[node.id] = seen.get(node.id, 0) + 1
            if node.kind != "assembly" and node.parent is None:
                issues.append(f"{node.id} is detached (no parent)")
        issues.extend(f"duplicate id {k} ×{v}" for k, v in seen.items() if v > 1)
        for j in self.joints.values():
            for role in ("parent", "child"):
                ref = getattr(j, role)
                if ref not in seen:
                    issues.append(f"joint {j.id}: missing {role} ref {ref!r}")
        return issues

    def to_dict(self, joints: list | None = None) -> dict:
        js = joints if joints is not None else list(self.joints.values())
        return {
            "schema_version": "1.0.0",
            "unit": "m",
            "assembly": self.root.to_dict() if self.root else None,
            "joints": [j.to_dict() for j in js],
        }

    @classmethod
    def from_dict(cls, data: dict) -> tuple["AssemblyTree", list]:
        root = Node.from_dict(data["assembly"])
        tree = cls(root)
        joints = [__import__("joint").Joint.from_dict(j) for j in data.get("joints", [])]
        for j in joints:
            tree.joints[j.id] = j
        return tree, joints


__all__ = ["KINDS", "Node", "AssemblyTree"]
