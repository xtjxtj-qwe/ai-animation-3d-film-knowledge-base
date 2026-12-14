"""Typed assembly graph: mechanisms as nodes, ports as edges, one evaluation order.

Why a graph instead of a chain of function calls: the final scene drives the
Geneva crank, the push cam and the clamp cam **from the same reduced shaft**,
and the workpiece model taps three different mechanisms.  A linear pipeline
cannot express that, and hard-coded wiring is exactly what this stage is meant
to replace.

The graph is rebuilt from ``scene_plan.json`` every time, so the wiring is data,
not code.  Evaluation is a single deterministic topological pass:

    motor -> gear_pair -> geneva -> workpiece_flow
                       -> push_cam
                       -> toggle  (its own cam shares the shaft)
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

try:  # package import
    from .module_adapter import ADAPTER_SPECS, build_adapter, AdapterError
except ImportError:  # pragma: no cover
    import sys
    from pathlib import Path

    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from module_adapter import ADAPTER_SPECS, build_adapter, AdapterError  # type: ignore


class GraphError(Exception):
    def __init__(self, code: str, message: str, details: dict | None = None):
        super().__init__(f"[{code}] {message}")
        self.code = code
        self.message = message
        self.details = details or {}

    def as_dict(self) -> dict:
        return {"code": self.code, "message": self.message, "details": self.details}


@dataclass
class Node:
    name: str
    kind: str                     # source | adapter | model
    adapter_id: str | None = None
    params: dict = field(default_factory=dict)
    inputs: dict = field(default_factory=dict)     # name -> kind
    outputs: dict = field(default_factory=dict)    # name -> kind
    adapter: object | None = None
    order: int = 0


class MotorSource:
    """The only built-in motion primitive: a constant-speed shaft.

    It is not a knowledge-base asset - it is the scene's power supply.  The sign
    is explicit: the motor turns clockwise (negative planar angle) so that the
    external gear pair delivers a counter-clockwise reduced shaft, which is the
    direction the Geneva module indexes positively.
    """

    def __init__(self, params: dict):
        self.omega = float(params["omega_rad_s"])
        self.revs_per_cycle = float(params.get("revs_per_cycle", 1.0))

    def eval(self, t: float, inputs: dict) -> dict:
        return {
            "shaft_angle_rad": -self.omega * t,
            "shaft_omega_rad_s": -self.omega,
            "revs": self.omega * t / (2.0 * math.pi),
        }


class AssemblyGraph:
    def __init__(self, plan: dict):
        self.plan = plan
        self.nodes: dict = {}
        self.edges: list = []
        self.models: dict = {}
        self._build()

    # -- construction ----------------------------------------------------
    def _build(self) -> None:
        for item in self.plan["selections"]:
            name = item["node"]
            if item.get("builtin") == "motor":
                self.nodes[name] = Node(
                    name=name, kind="source",
                    outputs={"shaft_angle_rad": "rotation", "shaft_omega_rad_s": "rotation", "revs": "ratio"},
                    adapter=MotorSource(item["params"]),
                    order=len(self.nodes),
                )
                continue
            adapter_id = item.get("adapter")
            if adapter_id is None:
                continue
            spec = ADAPTER_SPECS.get(adapter_id)
            if spec is None:
                raise GraphError("UNKNOWN_ADAPTER", f"{name} uses unknown adapter {adapter_id!r}")
            self.nodes[name] = Node(
                name=name, kind="adapter", adapter_id=adapter_id, params=item["params"],
                inputs=dict(spec["inputs"]), outputs=dict(spec["outputs"]),
                adapter=build_adapter(adapter_id, item["params"], node=name),
                order=len(self.nodes),
            )

        # the model node and its inputs are declared by the plan: a different
        # machine feeds its workpiece model with different channels
        model_items = self.plan.get("model_nodes")
        if not model_items and any(item.get("node") == "workpiece_flow"
                                  for item in self.plan.get("nodes", [])):
            model_items = [{
                "node": "workpiece_flow",
                "inputs": {"table_angle_rad": "rotation_intermittent", "clamp_locked": "state",
                           "pusher_lift_m": "linear"},
            }]
        for item in model_items or []:
            self.nodes[item["node"]] = Node(
                name=item["node"], kind="model",
                inputs=dict(item.get("inputs") or {}),
                outputs={"objects": "model"},
                order=len(self.nodes),
            )

        for connection in self.plan["connections"]:
            src_node, src_ch = connection["from"].split(".", 1)
            dst_node, dst_ch = connection["to"].split(".", 1)
            self.edges.append({
                "src": src_node, "src_ch": src_ch,
                "dst": dst_node, "dst_ch": dst_ch,
                "kind": connection.get("kind", ""),
                "gain": float(connection.get("gain", 1.0)),
                "offset": float(connection.get("offset", 0.0)),
            })

    def attach_model(self, name: str, model) -> None:
        if name not in self.nodes:
            raise GraphError("UNKNOWN_NODE", f"no node {name!r} in plan")
        self.models[name] = model

    # -- validation ------------------------------------------------------
    def validate(self) -> list:
        issues: list = []
        for edge in self.edges:
            if edge["src"] not in self.nodes:
                issues.append(f"edge source node missing: {edge['src']}")
                continue
            if edge["dst"] not in self.nodes:
                issues.append(f"edge target node missing: {edge['dst']}")
                continue
            src = self.nodes[edge["src"]]
            dst = self.nodes[edge["dst"]]
            if edge["src_ch"] not in src.outputs:
                issues.append(f"{edge['src']} has no output channel {edge['src_ch']!r}")
            if edge["dst_ch"] not in dst.inputs:
                issues.append(f"{edge['dst']} has no input channel {edge['dst_ch']!r}")
            src_kind = src.outputs.get(edge["src_ch"])
            dst_kind = dst.inputs.get(edge["dst_ch"])
            if src_kind and dst_kind and src_kind != dst_kind:
                issues.append(
                    f"type mismatch {edge['src']}.{edge['src_ch']} ({src_kind}) -> "
                    f"{edge['dst']}.{edge['dst_ch']} ({dst_kind})"
                )
        # every required input must be wired
        wired: dict = {}
        for edge in self.edges:
            wired.setdefault(edge["dst"], set()).add(edge["dst_ch"])
        for name, node in self.nodes.items():
            for channel in node.inputs:
                if channel not in wired.get(name, set()):
                    issues.append(f"{name}: input {channel!r} is not connected")
        # acyclic
        try:
            self.topological_order()
        except GraphError as exc:
            issues.append(exc.message)
        return issues

    def topological_order(self) -> list:
        indegree = {name: 0 for name in self.nodes}
        adjacency: dict = {name: [] for name in self.nodes}
        for edge in self.edges:
            if edge["src"] not in self.nodes or edge["dst"] not in self.nodes:
                continue
            adjacency[edge["src"]].append(edge["dst"])
            indegree[edge["dst"]] += 1
        ready = sorted((n for n, d in indegree.items() if d == 0), key=lambda n: self.nodes[n].order)
        order: list = []
        while ready:
            name = ready.pop(0)
            order.append(name)
            for nxt in sorted(adjacency[name], key=lambda n: self.nodes[n].order):
                indegree[nxt] -= 1
                if indegree[nxt] == 0:
                    ready.append(nxt)
                    ready.sort(key=lambda n: self.nodes[n].order)
        if len(order) != len(self.nodes):
            stuck = sorted(set(self.nodes) - set(order))
            raise GraphError("CYCLE_DETECTED", f"assembly graph has a cycle among {stuck}")
        return order

    # -- evaluation ------------------------------------------------------
    def evaluate(self, t: float) -> dict:
        states: dict = {}
        channels: dict = {}
        for name in self.topological_order():
            node = self.nodes[name]
            inputs: dict = {}
            for edge in self.edges:
                if edge["dst"] != name:
                    continue
                if edge["src"] not in channels:
                    raise GraphError("MISSING_UPSTREAM", f"{edge['src']} was not evaluated before {name}")
                value = channels[edge["src"]][edge["src_ch"]]
                if isinstance(value, (int, float)) and not isinstance(value, bool):
                    inputs[edge["dst_ch"]] = edge["gain"] * float(value) + edge["offset"]
                else:
                    inputs[edge["dst_ch"]] = value
            if node.kind == "model":
                model = self.models.get(name)
                if model is None:
                    states[name] = {"attached": False, "inputs": inputs}
                    channels[name] = {"objects": {}}
                    continue
                outputs = model.eval(t, inputs)
            else:
                try:
                    outputs = node.adapter.eval(t, inputs)
                except AdapterError as exc:
                    raise GraphError(exc.code, f"{name}: {exc.message}", exc.details)
            states[name] = outputs
            channels[name] = outputs
        return {"time": t, "mechanism_states": states, "channels": channels}

    # -- introspection ---------------------------------------------------
    def describe(self) -> dict:
        return {
            "order": self.topological_order(),
            "nodes": [
                {"name": n.name, "kind": n.kind, "adapter": n.adapter_id,
                 "inputs": n.inputs, "outputs": n.outputs}
                for n in sorted(self.nodes.values(), key=lambda x: x.order)
            ],
            "edges": list(self.edges),
            "issues": self.validate(),
        }

    def channel_names(self) -> set:
        names = set()
        for node in self.nodes.values():
            for channel in node.outputs:
                names.add(f"{node.name}.{channel}")
        return names