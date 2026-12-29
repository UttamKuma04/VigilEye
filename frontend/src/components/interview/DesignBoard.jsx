import { PlusIcon, TrashIcon } from "@radix-ui/react-icons";
import { Box, Button, Flex, Text, TextArea, TextField } from "@radix-ui/themes";
import {
  addEdge,
  Background,
  ConnectionMode,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/style.css";
import { useRef, useState } from "react";

const COMPONENTS = {
  client: "Client",
  load_balancer: "Load balancer",
  service: "Service",
  worker: "Worker",
  database: "Database",
  cache: "Cache",
  queue: "Queue",
  storage: "File storage",
  external: "External API",
  entity: "Class or table",
};
const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left];
const MAX_NODES = 60;

function ComponentNode({ data }) {
  return (
    <div className="iv-node" data-type={data.type}>
      {SIDES.map((side) => (
        <Handle key={side} id={side} type="source" position={side} />
      ))}
      <small>{COMPONENTS[data.type] ?? data.type}</small>
      <strong>{data.label || "Unnamed"}</strong>
    </div>
  );
}

const nodeTypes = { component: ComponentNode };

function toFlow(value) {
  return {
    nodes: value.nodes.map((n) => ({
      id: n.id,
      type: "component",
      position: { x: n.x, y: n.y },
      data: { type: n.type, label: n.label },
    })),
    edges: value.edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle,
      targetHandle: e.targetHandle,
      label: e.label,
      markerEnd: { type: MarkerType.ArrowClosed },
    })),
  };
}

/** What the server and the interviewer see: names and links, no view state. */
function fromFlow({ nodes, edges }, notes) {
  return {
    nodes: nodes.map((n) => ({
      id: n.id,
      type: n.data.type,
      label: n.data.label,
      x: Math.round(n.position.x),
      y: Math.round(n.position.y),
    })),
    edges: edges.map((e) => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle,
      targetHandle: e.targetHandle,
      label: e.label || "",
    })),
    notes,
  };
}

export default function DesignBoard({ value, onChange, readOnly = false }) {
  const [flow, setFlow] = useState(() => toFlow(value));
  // Deleting a box reports its links and itself as two changes in one tick,
  // so each change has to build on the last one rather than on the last render.
  const latest = useRef(flow);
  // Fit a saved drawing once; refitting while someone draws moves the board
  // under their cursor.
  const [reopened] = useState(value.nodes.length > 0);
  const notes = value.notes;

  function update(change) {
    const next = { ...latest.current, ...change(latest.current) };
    latest.current = next;
    setFlow(next);
    onChange?.((current) => fromFlow(next, current.notes));
  }

  function add(type) {
    const n = flow.nodes.length;
    const node = {
      id: crypto.randomUUID(),
      type: "component",
      // Fan new boxes out so they never land exactly on top of each other.
      position: { x: 40 + (n % 4) * 230, y: 40 + (Math.floor(n / 4) % 5) * 110 },
      data: { type, label: COMPONENTS[type] },
      selected: true,
    };
    update(({ nodes, edges }) => ({
      nodes: [...nodes.map((x) => ({ ...x, selected: false })), node],
      edges: edges.map((x) => ({ ...x, selected: false })),
    }));
  }

  const node = flow.nodes.find((n) => n.selected);
  const edge = !node && flow.edges.find((e) => e.selected);

  function rename(label) {
    update(({ nodes, edges }) => ({
      nodes: nodes.map((n) => (n.id === node?.id ? { ...n, data: { ...n.data, label } } : n)),
      edges: edges.map((e) => (e.id === edge?.id ? { ...e, label } : e)),
    }));
  }

  function remove() {
    update(({ nodes, edges }) => ({
      nodes: nodes.filter((n) => n.id !== node?.id),
      edges: edges.filter(
        (e) => e.id !== edge?.id && !(node && (e.source === node.id || e.target === node.id))
      ),
    }));
  }

  return (
    <Flex direction="column" className="iv-work">
      {!readOnly && (
        <Box className="iv-work-bar">
          <Flex gap="1" wrap="wrap">
            {Object.entries(COMPONENTS).map(([type, label]) => (
              <Button
                key={type}
                size="1"
                variant="soft"
                color="gray"
                disabled={flow.nodes.length >= MAX_NODES}
                onClick={() => add(type)}
              >
                <PlusIcon /> {label}
              </Button>
            ))}
          </Flex>
          <Flex align="center" gap="2" mt="2" minHeight="32px">
            {node || edge ? (
              <>
                <Box flexGrow="1" maxWidth="280px">
                  <TextField.Root
                    // Remount per selection so a new box is ready to be named.
                    key={(node || edge).id}
                    size="2"
                    autoFocus={Boolean(node)}
                    onFocus={(e) => e.target.select()}
                    value={(node ? node.data.label : edge.label) || ""}
                    maxLength={120}
                    onChange={(e) => rename(e.target.value)}
                    placeholder={node ? "Name this component" : "What flows here?"}
                    aria-label={node ? "Component name" : "Connection label"}
                  />
                </Box>
                <Button size="2" variant="soft" color="red" onClick={remove}>
                  <TrashIcon /> Remove
                </Button>
              </>
            ) : (
              <Text size="1" color="gray">
                Add components, then drag from one box's edge to another to connect them.
              </Text>
            )}
          </Flex>
        </Box>
      )}
      <Box className="iv-board">
        <ReactFlow
          nodes={flow.nodes}
          edges={flow.edges}
          nodeTypes={nodeTypes}
          connectionMode={ConnectionMode.Loose}
          onNodesChange={(c) => update(({ nodes }) => ({ nodes: c.applyTo(nodes) }))}
          onEdgesChange={(c) => update(({ edges }) => ({ edges: c.applyTo(edges) }))}
          onConnect={(c) =>
            update(({ edges }) => ({
              edges: addEdge({ ...c, markerEnd: { type: MarkerType.ArrowClosed } }, edges),
            }))
          }
          nodesDraggable={!readOnly}
          nodesConnectable={!readOnly}
          elementsSelectable={!readOnly}
          fitView={reopened}
          fitViewOptions={{ maxZoom: 1 }}
          preventScrolling={!readOnly}
        >
          <Background />
          <Controls showInteractive={false} />
        </ReactFlow>
      </Box>
      {(!readOnly || notes) && (
        <Box className="iv-notes">
          <Text as="label" htmlFor="design-notes" size="1" weight="medium" color="gray">
            Notes
          </Text>
          <TextArea
            id="design-notes"
            size="2"
            rows={3}
            resize="vertical"
            maxLength={8000}
            readOnly={readOnly}
            value={notes}
            onChange={(e) => onChange((current) => ({ ...current, notes: e.target.value }))}
            placeholder="Fields, estimates, assumptions, trade-offs"
          />
        </Box>
      )}
    </Flex>
  );
}
