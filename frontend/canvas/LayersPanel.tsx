import { memo, useMemo } from "react";
import { layersTopFirst } from "./documentOps";
import type { Shape } from "./types";

const LayerRow = memo(function LayerRow({
  shape,
  selected,
  onSelect,
}: {
  readonly shape: Shape;
  readonly selected: boolean;
  readonly onSelect: (shapeId: string, shift: boolean) => void;
}) {
  return (
    <button
      type="button"
      className={selected ? "layer-row is-selected" : "layer-row"}
      data-testid="layer-row"
      data-shape-id={shape.id}
      data-selected={selected ? "true" : "false"}
      onClick={(event) => onSelect(shape.id, event.shiftKey)}
    >
      <span className="layer-row-type">{shape.type}</span>
      <span className="layer-row-id">{shape.id}</span>
    </button>
  );
});

export const LayersPanel = memo(function LayersPanel({
  shapes,
  selectedIds,
  onSelect,
}: {
  readonly shapes: readonly Shape[];
  readonly selectedIds: ReadonlySet<string>;
  readonly onSelect: (shapeId: string, shift: boolean) => void;
}) {
  const rows = useMemo(() => layersTopFirst(shapes), [shapes]);

  return (
    <div className="layers-panel" data-testid="layers-panel">
      <div className="panel-title">Layers</div>
      <div className="layers-list">
        {rows.map((shape) => (
          <LayerRow
            key={shape.id}
            shape={shape}
            selected={selectedIds.has(shape.id)}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
});
