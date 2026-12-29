"""Validates the code editor / whiteboard contents and renders them as text."""

from rest_framework import serializers

MAX_CODE = 20_000
MAX_OUTPUT = 4_000


class NodeSerializer(serializers.Serializer):
    id = serializers.CharField(max_length=64)
    type = serializers.CharField(max_length=24)
    label = serializers.CharField(max_length=120, allow_blank=True)
    x = serializers.FloatField()
    y = serializers.FloatField()


class EdgeSerializer(serializers.Serializer):
    id = serializers.CharField(max_length=160)
    source = serializers.CharField(max_length=64)
    target = serializers.CharField(max_length=64)
    label = serializers.CharField(max_length=120, allow_blank=True, default="")
    # Which side of each box the line leaves from, so it redraws the same way.
    sourceHandle = serializers.CharField(max_length=10, allow_null=True, default=None)
    targetHandle = serializers.CharField(max_length=10, allow_null=True, default=None)


class CodeWorkspaceSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=MAX_CODE, allow_blank=True, trim_whitespace=False)
    output = serializers.CharField(
        max_length=MAX_OUTPUT, allow_blank=True, default="", trim_whitespace=False
    )


class DesignWorkspaceSerializer(serializers.Serializer):
    nodes = NodeSerializer(many=True, max_length=60)
    edges = EdgeSerializer(many=True, max_length=150)
    notes = serializers.CharField(max_length=8_000, allow_blank=True, default="")


def is_empty(workspace):
    if not workspace:
        return True
    return not any(
        (workspace.get(k) or "").strip() if k in ("code", "notes") else workspace.get(k)
        for k in ("code", "notes", "nodes")
    )


def as_text(workspace):
    if is_empty(workspace):
        return ""
    if "code" in workspace:
        text = f"Code in the editor:\n{workspace['code']}"
        if workspace.get("output"):
            text += f"\n\nOutput of their last run (the code may have changed since):\n{workspace['output']}"
        return text

    names = {n["id"]: n["label"] or n["type"] for n in workspace["nodes"]}
    lines = ["Components on the whiteboard:"]
    lines += [f"- {names[n['id']]} ({n['type']})" for n in workspace["nodes"]] or ["- none"]
    lines.append("Connections:")
    lines += [
        f"- {names[e['source']]} -> {names[e['target']]}" + (f": {e['label']}" if e["label"] else "")
        for e in workspace["edges"]
        if e["source"] in names and e["target"] in names
    ] or ["- none"]
    if workspace["notes"].strip():
        lines += ["Notes:", workspace["notes"]]
    return "\n".join(lines)
