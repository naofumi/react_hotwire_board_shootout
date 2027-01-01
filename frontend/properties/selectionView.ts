import {
  selectionBounds,
  shapeOwnsKey,
  type PropertiesState,
  type Shape,
} from "shared/properties/store";

export type FieldDisplay = {
  value: string;
  disabled: boolean;
  visible: boolean;
};

export type GeometryView = {
  empty: boolean;
  multi: boolean;
  x: FieldDisplay;
  y: FieldDisplay;
  width: FieldDisplay;
  height: FieldDisplay;
  rotation: FieldDisplay;
  cornerRadius: FieldDisplay;
};

export type AppearanceView = {
  fill: FieldDisplay;
  fillOpacity: FieldDisplay;
  stroke: FieldDisplay;
  strokeWidth: FieldDisplay;
  strokeOpacity: FieldDisplay;
  opacity: FieldDisplay;
};

const EMPTY_FIELD: FieldDisplay = { value: "", disabled: true, visible: true };
const HIDDEN_FIELD: FieldDisplay = { value: "", disabled: true, visible: false };

const EMPTY_APPEARANCE: AppearanceView = {
  fill: EMPTY_FIELD,
  fillOpacity: EMPTY_FIELD,
  stroke: EMPTY_FIELD,
  strokeWidth: EMPTY_FIELD,
  strokeOpacity: EMPTY_FIELD,
  opacity: EMPTY_FIELD,
};

function selectedShapes(state: PropertiesState): Shape[] {
  if (state.selectedIds.length === 0) return [];
  const selected = new Set(state.selectedIds);
  return state.shapes.filter((shape) => selected.has(shape.id));
}

function mixedOrEqual(values: readonly (string | number | boolean)[]): string {
  if (values.length === 0) return "";
  const first = values[0];
  return values.every((value) => value === first) ? String(first) : "Mixed";
}

function ownedValues(
  shapes: readonly Shape[],
  key: string,
): (string | number | boolean)[] {
  const values: (string | number | boolean)[] = [];
  for (const shape of shapes) {
    if (!shapeOwnsKey(shape, key)) continue;
    values.push(shape[key as keyof Shape] as string | number | boolean);
  }
  return values;
}

export function deriveGeometryView(state: PropertiesState): GeometryView {
  const selected = selectedShapes(state);
  if (selected.length === 0) {
    return {
      empty: true,
      multi: false,
      x: EMPTY_FIELD,
      y: EMPTY_FIELD,
      width: EMPTY_FIELD,
      height: EMPTY_FIELD,
      rotation: EMPTY_FIELD,
      cornerRadius: HIDDEN_FIELD,
    };
  }

  const multi = selected.length >= 2;
  const bounds = selectionBounds(state);
  if (!bounds) {
    return {
      empty: true,
      multi: false,
      x: EMPTY_FIELD,
      y: EMPTY_FIELD,
      width: EMPTY_FIELD,
      height: EMPTY_FIELD,
      rotation: EMPTY_FIELD,
      cornerRadius: HIDDEN_FIELD,
    };
  }

  const allRectangles = selected.every((shape) => shape.type === "rectangle");
  const cornerValues = ownedValues(selected, "cornerRadius");

  return {
    empty: false,
    multi,
    x: { value: String(bounds.x), disabled: false, visible: true },
    y: { value: String(bounds.y), disabled: false, visible: true },
    width: { value: String(bounds.width), disabled: multi, visible: true },
    height: { value: String(bounds.height), disabled: multi, visible: true },
    rotation: {
      value: mixedOrEqual(ownedValues(selected, "rotation")),
      disabled: false,
      visible: true,
    },
    cornerRadius: allRectangles
      ? {
          value: mixedOrEqual(cornerValues),
          disabled: false,
          visible: true,
        }
      : HIDDEN_FIELD,
  };
}

function appearanceField(
  shapes: readonly Shape[],
  key: string,
): FieldDisplay {
  return {
    value: mixedOrEqual(ownedValues(shapes, key)),
    disabled: false,
    visible: true,
  };
}

export function deriveAppearanceView(state: PropertiesState): AppearanceView {
  const selected = selectedShapes(state);
  if (selected.length === 0) return EMPTY_APPEARANCE;

  return {
    fill: appearanceField(selected, "fill"),
    fillOpacity: appearanceField(selected, "fillOpacity"),
    stroke: appearanceField(selected, "stroke"),
    strokeWidth: appearanceField(selected, "strokeWidth"),
    strokeOpacity: appearanceField(selected, "strokeOpacity"),
    opacity: appearanceField(selected, "opacity"),
  };
}

export { selectedShapes, mixedOrEqual, ownedValues };
