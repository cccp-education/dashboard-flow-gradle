import { Background, Controls, MiniMap, ReactFlow } from '@xyflow/react';

import type { FlowView } from './layout';

interface GraphCanvasProps {
    view: FlowView;
    onSelect: (nodeId: string) => void;
}

export function GraphCanvas({ view, onSelect }: GraphCanvasProps) {
    return (
        <div className="graph-canvas" data-testid="graph-canvas">
            <ReactFlow
                nodes={view.nodes}
                edges={view.edges}
                fitView
                onlyRenderVisibleElements
                nodesDraggable={false}
                nodesConnectable={false}
                elementsSelectable
                proOptions={{ hideAttribution: true }}
                onNodeClick={(_, node) => {
                    const data = node.data as { nodeId?: string };
                    onSelect(data.nodeId ?? node.id);
                }}
            >
                <Background gap={24} />
                <Controls showInteractive={false} />
                <MiniMap pannable zoomable />
            </ReactFlow>
        </div>
    );
}
