import { describe, expect, it } from "vitest";
import { parseDocument, parseShape } from "./api";

describe("parseShape", () => {
  it("parses rectangle geometry and z_index", () => {
    expect(
      parseShape(
        { id: "1", type: "rectangle", x: 100, y: 100, width: 120, height: 80, z_index: 0 },
        "shape",
      ),
    ).toEqual({
      id: "1",
      type: "rectangle",
      x: 100,
      y: 100,
      width: 120,
      height: 80,
      zIndex: 0,
      text: undefined,
    });
  });

  it("parses text shapes without width and height", () => {
    expect(
      parseShape({ id: "3", type: "text", x: 100, y: 240, text: "Label Alpha", z_index: 2 }, "shape"),
    ).toEqual({
      id: "3",
      type: "text",
      x: 100,
      y: 240,
      zIndex: 2,
      width: undefined,
      height: undefined,
      text: "Label Alpha",
    });
  });
});

describe("parseDocument", () => {
  it("parses the API document envelope", () => {
    const document = parseDocument({
      document: {
        id: "1",
        title: "Canvas small",
        save_seq: 0,
        save_epoch: 0,
        shapes: [
          { id: "1", type: "rectangle", x: 100, y: 100, width: 120, height: 80, z_index: 0 },
          { id: "2", type: "ellipse", x: 280, y: 100, width: 100, height: 100, z_index: 1 },
        ],
      },
    });
    expect(document.id).toBe("1");
    expect(document.title).toBe("Canvas small");
    expect(document.saveSeq).toBe(0);
    expect(document.saveEpoch).toBe(0);
    expect(document.shapes).toHaveLength(2);
    expect(document.shapes[1]?.type).toBe("ellipse");
  });

  it("rejects a missing shapes array", () => {
    expect(() =>
      parseDocument({
        document: { id: "1", title: "x", save_seq: 0, save_epoch: 0 },
      }),
    ).toThrow(/shapes/);
  });
});
