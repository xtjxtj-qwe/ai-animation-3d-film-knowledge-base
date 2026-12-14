"""Constraint solver: apply joint states, recompute world transforms, check conflicts.

The solver never assumes Blender is present.  It owns three jobs:

1. drive child nodes from joint states (angle_rad / displacement_m)
2. recompute every node's world transform from the tree
3. report structural + constraint conflicts (missing refs, axis mismatch,
   over/under-constraint, out-of-limit travel)

Driving is non-destructive: ``solve()`` returns a pose dict; ``apply()`` writes
the driven local transforms back into the tree.  ``reset_states()`` restores the
base local transforms captured at load time.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from assembly_tree import AssemblyTree, Node
from datum import Axis, Plane, parallel_cos, unit
from joint import Joint
from transform import Transform, quat_rotate

AXIS_TOL = 1e-6
COAXIAL_TOL_M = 1e-5


@dataclass
class SolveResult:
    world: dict[str, Transform]
    local: dict[str, Transform]
    violations: list[str]
    driven: dict[str, float]

    def as_dict(self) -> dict:
        return {
            "world": {k: v.to_dict() for k, v in self.world.items()},
            "driven": dict(self.driven),
            "violations": list(self.violations),
        }


class AssemblySolver:
    def __init__(self, tree: AssemblyTree, joints: list[Joint] | None = None):
        self.tree = tree
        self.joints: dict[str, Joint] = {j.id: j for j in (joints or list(tree.joints.values()))}
        self.tree.joints.update(self.joints)
        # base = neutral local transform at load time (per node)
        self._base: dict[str, Transform] = {
            n.id: Transform.from_dict(n.local_transform.to_dict())
            for n in (tree.root.walk() if tree.root else [])
        }
        # node id -> joint that drives it
        self._driver: dict[str, Joint] = {}
        for j in self.joints.values():
            if j.type in ("revolute", "prismatic", "cylindrical"):
                self._driver.setdefault(j.child, j)
        # parts driven by mechanism-solved world poses (closed loops / followers)
        self.world_driven: set[str] = set()

    def mark_world_driven(self, node_ids) -> None:
        """Declare parts whose pose is solved by a mechanism module as a world
        target (e.g. a closed-loop connecting rod).  They are exempt from the
        under-constraint hint because their motion is data-driven, not absent."""
        self.world_driven.update(node_ids)

    # -- driving ---------------------------------------------------------
    def solve(self, states: dict[str, float],
              world_targets: dict[str, Transform] | None = None) -> SolveResult:
        """states: joint_id -> angle_rad (revolute) or displacement_m (prismatic).

        ``world_targets`` optionally injects mechanism-solved world poses for
        closed-loop members (back-solved to parent-relative locals).  Returns
        poses without mutating the tree.
        """
        violations = self.check_constraints()
        driven: dict[str, float] = {}
        local = {k: Transform.from_dict(v.to_dict()) for k, v in self._base.items()}
        for jid, value in states.items():
            joint = self.joints.get(jid)
            if joint is None:
                violations.append(f"state for unknown joint {jid!r}")
                continue
            if joint.type not in ("revolute", "prismatic"):
                violations.append(f"joint {jid} ({joint.type}) is not drivable")
                continue
            v = float(value)
            if not math.isfinite(v):
                violations.append(f"joint {jid} state is not finite")
                continue
            if joint.type == "prismatic":
                msg = joint.check_limit(v)
                if msg:
                    violations.append(msg)
            if isinstance(joint.datum, Axis):
                base = self._base.get(joint.child, Transform.identity())
                if joint.type == "revolute":
                    delta = Transform.from_axis_angle(joint.datum.direction, v, joint.datum.point)
                else:
                    d = joint.datum.direction
                    delta = Transform(tuple(d[i] * v for i in range(3)))
                local[joint.child] = delta.compose(base)
                driven[jid] = v
            else:
                violations.append(f"joint {jid}: drivable joint needs axis datum")

        # inject mechanism-solved world targets (parent-first) without losing
        # the joint-driven state poses already computed above
        if world_targets:
            parents = {c.id: c.parent.id for c in self.tree.root.walk() if c.parent}

            def depth(node_id):
                d = 0
                while node_id in parents:
                    node_id = parents[node_id]
                    d += 1
                return d

            for nid in sorted(world_targets, key=depth):
                if nid not in local:
                    violations.append(f"world target node {nid!r} not in tree")
                    continue
                world_now = self._world_from_local(local)
                pid = parents.get(nid)
                parent_world = world_now.get(pid, Transform.identity())
                local[nid] = parent_world.inverse().compose(world_targets[nid])
                driven[f"world:{nid}"] = 1.0

        world = self._world_from_local(local)
        return SolveResult(world=world, local=local, violations=violations, driven=driven)

    def apply(self, states: dict[str, float]) -> SolveResult:
        """Solve and write driven local transforms back into the tree nodes."""
        result = self.solve(states)
        for node in (self.tree.root.walk() if self.tree.root else []):
            node.local_transform = Transform.from_dict(result.local[node.id].to_dict())
        return result

    def drive_from_world(self, world_targets: dict[str, Transform]) -> SolveResult:
        """Inject mechanism-solved WORLD poses by back-solving local transforms.

        Used for closed-loop members (e.g. a connecting rod whose endpoints are
        fixed by a crank pin and a slider) that a single-axis joint cannot
        express.  The driving values still come from a reused mechanism module;
        this method only converts them to parent-relative local transforms, so
        world transforms remain a product of the tree, never hand-written
        world constants.  Non-targeted nodes keep their base local transform.
        """
        violations = self.check_constraints()
        local = {k: Transform.from_dict(v.to_dict()) for k, v in self._base.items()}
        parents = {c.id: c.parent.id for c in self.tree.root.walk() if c.parent}
        world = self._world_from_local(local)
        # targets must be applied parent-first so descendants inherit correctly
        def depth(node_id):
            d = 0
            while node_id in parents:
                node_id = parents[node_id]
                d += 1
            return d
        for nid in sorted(world_targets, key=depth):
            if nid not in local:
                violations.append(f"world target node {nid!r} not in tree")
                continue
            target = world_targets[nid]
            pid = parents.get(nid)
            parent_world = world.get(pid, Transform.identity())
            local[nid] = parent_world.inverse().compose(target)
            # recompute world for this subtree
            world = self._world_from_local(local)
        return SolveResult(world=world, local=local, violations=violations,
                           driven={f"world:{k}": 1.0 for k in world_targets})

    def reset_states(self) -> None:
        for node in (self.tree.root.walk() if self.tree.root else []):
            node.local_transform = Transform.from_dict(self._base[node.id].to_dict())

    def _world_from_local(self, local: dict[str, Transform]) -> dict[str, Transform]:
        out: dict[str, Transform] = {}

        def visit(node: Node, parent_world: Transform):
            w = parent_world.compose(local[node.id])
            out[node.id] = w
            for c in node.children:
                visit(c, w)

        if self.tree.root:
            visit(self.tree.root, Transform.identity())
        return out

    # -- constraint checks ----------------------------------------------
    def check_constraints(self) -> list[str]:
        issues = list(self.tree.validate_structure())
        # one driver maximum per child
        drivers: dict[str, list[Joint]] = {}
        for j in self.joints.values():
            if j.type in ("revolute", "prismatic", "cylindrical"):
                drivers.setdefault(j.child, []).append(j)
        for child, js in drivers.items():
            if len(js) > 1:
                issues.append(f"over-constraint: {child} driven by {len(js)} joints "
                              f"({', '.join(j.id for j in js)})")
        for j in self.joints.values():
            if j.type == "fixed" and j.child in self._driver:
                issues.append(f"over-constraint: {j.child} is both fixed and driven")
            if isinstance(j.datum, Axis):
                if j.type not in ("revolute", "prismatic", "cylindrical"):
                    issues.append(f"joint {j.id} ({j.type}) has axis datum but no axial DOF")
                if j.axis_world_hint is not None:
                    cos = parallel_cos(j.datum.direction, j.axis_world_hint)
                    if cos < 1.0 - AXIS_TOL:
                        issues.append(
                            f"joint {j.id}: datum axis vs world hint not parallel "
                            f"(cos={cos:.6f})")
            elif isinstance(j.datum, Plane):
                if j.type != "fixed":
                    issues.append(f"joint {j.id} ({j.type}) has plane datum; only fixed "
                                  "joints are solved here (APPROXIMATION)")
        # under-constraint: a moving part with no driver and no fixed parent joint
        fixed_children = {j.child for j in self.joints.values() if j.type == "fixed"}
        for node in (self.tree.root.walk() if self.tree.root else []):
            if (node.kind == "part" and node.id not in self._driver
                    and node.id not in fixed_children and node.id not in self.world_driven):
                if node.id != self.tree.root.id:
                    issues.append(f"under-constraint hint: part {node.id} has no driving or "
                                  "fixed joint (may be a passive sub-part)")
        return issues

    def axis_world(self, joint_id: str, world: dict[str, Transform] | None = None) -> tuple:
        """World-space axis direction of a joint's datum under given poses."""
        j = self.joints[joint_id]
        if not isinstance(j.datum, Axis):
            raise ValueError(f"joint {joint_id} has no axis datum")
        w = world or self._world_from_local(self._base)
        parent_world = w.get(j.parent, Transform.identity())
        return quat_rotate(parent_world.quaternion, unit(j.datum.direction))

    def export_json(self, states: dict[str, float] | None = None) -> dict:
        data = self.tree.to_dict(list(self.joints.values()))
        data["joint_states"] = dict(states or {})
        data["checks"] = self.check_constraints()
        return data

    @classmethod
    def from_json(cls, data: dict) -> "AssemblySolver":
        tree, joints = AssemblyTree.from_dict(data)
        return cls(tree, joints)


__all__ = ["AssemblySolver", "SolveResult", "AXIS_TOL", "COAXIAL_TOL_M"]
