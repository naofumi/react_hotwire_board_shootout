import { createElement, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CanvasPage } from "./CanvasPage";
import { CanvasViewport } from "./CanvasViewport";
import { ShapeLayer } from "./ShapeNode";
import type { Shape } from "./types";

const shapes: Shape[] = [
  { id: "1", type: "rectangle", x: 100, y: 100, width: 120, height: 80, zIndex: 0 },
  { id: "2", type: "ellipse", x: 280, y: 100, width: 100, height: 60, zIndex: 1 },
  { id: "3", type: "text", x: 100, y: 240, text: "Label Alpha", zIndex: 2 },
];

const noop = () => {};

function shapeAttributes(shape: Shape, selected = false): string {
  return `data-testid="shape" data-shape-id="${shape.id}" data-shape-type="${shape.type}" data-selected="${selected ? "true" : "false"}"`;
}

describe("canvas rendering", () => {
  const html = renderToStaticMarkup(
    createElement(CanvasViewport, {
      shapes,
      selectedIds: new Set<string>(),
      tool: "select",
      onShapesCommit: noop,
      onSelectedIdsChange: noop,
      onToolChange: noop,
      onNudge: noop,
      onDuplicate: noop,
      onDelete: noop,
      onBringForward: noop,
      onSendBackward: noop,
      onCreateText: noop,
      onUndo: noop,
      onRedo: noop,
      onEscape: noop,
      viewportRef: createRef<HTMLDivElement>(),
    }),
  );

  it("renders the viewport and an SVG scene at the default camera", () => {
    expect(html).toContain('data-testid="canvas-viewport"');
    expect(html).toMatch(/<svg[^>]*data-testid="canvas-scene"/);
    expect(html).toContain('<g transform="translate(0 0) scale(1)">');
  });

  it("renders each shape type in document coordinates", () => {
    const [rectangle, ellipse, text] = shapes as [Shape, Shape, Shape];
    expect(html).toContain(
      `<rect ${shapeAttributes(rectangle)} x="100" y="100" width="120" height="80"></rect>`,
    );
    expect(html).toContain(
      `<ellipse ${shapeAttributes(ellipse)} cx="330" cy="130" rx="50" ry="30"></ellipse>`,
    );
    expect(html).toContain(
      `<text ${shapeAttributes(text)} x="100" y="240" dominant-baseline="hanging">Label Alpha</text>`,
    );
  });

  it("keeps z-order in the DOM", () => {
    const ids = [...html.matchAll(/data-shape-id="(\d+)"/g)].map((match) => match[1]);
    expect(ids).toEqual(["1", "2", "3"]);
  });

  it("marks selected shapes through data-selected", () => {
    const selected = renderToStaticMarkup(
      createElement(ShapeLayer, { shapes, selectedIds: new Set(["2"]) }),
    );
    expect(selected).toContain(shapeAttributes(shapes[1]!, true));
    expect(selected).toContain(shapeAttributes(shapes[0]!, false));
  });

  it("withholds canvas-root until the document loads", () => {
    expect(renderToStaticMarkup(createElement(CanvasPage, { documentId: "1" }))).toBe("");
  });
});
