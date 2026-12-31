import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchDocument, parseDocument, parseShape, postShapes } from "./api";

const payload = {
  document: {
    id: "1",
    title: "Canvas small",
    save_seq: 0,
    save_epoch: 0,
    shapes: [
      { id: "2", type: "ellipse", x: 280, y: 100, width: 100, height: 100, z_index: 1 },
      { id: "1", type: "rectangle", x: 100, y: 100, width: 120, height: 80, z_index: 0 },
      { id: "3", type: "text", x: 100, y: 240, text: "Label Alpha", z_index: 2 },
    ],
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("parseShape", () => {
  it("parses box and text shapes", () => {
    expect(parseShape(payload.document.shapes[1], "shape")).toEqual({
      id: "1",
      type: "rectangle",
      x: 100,
      y: 100,
      width: 120,
      height: 80,
      zIndex: 0,
    });
    expect(parseShape(payload.document.shapes[2], "shape")).toEqual({
      id: "3",
      type: "text",
      x: 100,
      y: 240,
      text: "Label Alpha",
      zIndex: 2,
    });
  });

  it("rejects unknown types and missing geometry", () => {
    const base = { id: "9", x: 0, y: 0, z_index: 0 };
    expect(() => parseShape({ ...base, type: "star" }, "shape")).toThrow(/shape type/);
    expect(() => parseShape({ ...base, type: "rectangle", width: 10 }, "shape")).toThrow(/height/);
    expect(() => parseShape({ ...base, type: "text" }, "shape")).toThrow(/text/);
  });
});

describe("parseDocument", () => {
  it("parses the document and orders shapes by z-index", () => {
    const document = parseDocument(payload);
    expect(document).toMatchObject({ id: "1", title: "Canvas small", saveSeq: 0, saveEpoch: 0 });
    expect(document.shapes.map((shape) => shape.id)).toEqual(["1", "2", "3"]);
  });

  it("rejects a missing shapes array", () => {
    expect(() =>
      parseDocument({ document: { id: "1", title: "x", save_seq: 0, save_epoch: 0 } }),
    ).toThrow(/shapes/);
  });
});

describe("fetchDocument", () => {
  it("loads the document from the canvas API", async () => {
    const fetchMock = vi.fn(async () => Response.json(payload));
    vi.stubGlobal("fetch", fetchMock);
    const signal = new AbortController().signal;

    const document = await fetchDocument("1", signal);

    expect(fetchMock).toHaveBeenCalledWith("/api/canvas/documents/1", {
      headers: { Accept: "application/json" },
      signal,
    });
    expect(document.shapes).toHaveLength(3);
  });

  it("fails on an error response", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 404 })));
    await expect(fetchDocument("99", new AbortController().signal)).rejects.toThrow(/404/);
  });
});

describe("postShapes", () => {
  it("posts a batched save and parses the document", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        document: {
          ...payload.document,
          save_seq: 1,
          shapes: [{ id: "1", type: "rectangle", x: 140, y: 100, width: 120, height: 80, z_index: 0 }],
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const signal = new AbortController().signal;
    const result = await postShapes(
      "1",
      {
        seq: 1,
        epoch: 0,
        upserts: [{ id: 1, type: "rectangle", x: 140, y: 100, width: 120, height: 80, z_index: 0 }],
        deletes: [],
      },
      signal,
    );
    expect(result).toMatchObject({ ok: true, document: { saveSeq: 1 } });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/canvas/documents/1/shapes",
      expect.objectContaining({ method: "POST", signal }),
    );
  });

  it("classifies forced_save_failure and predecessor_pending", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { error: "forced_save_failure", save_seq: 1, save_epoch: 2 },
          { status: 422 },
        ),
      ),
    );
    await expect(
      postShapes("1", { seq: 2, epoch: 0, upserts: [], deletes: [] }, new AbortController().signal),
    ).resolves.toEqual({
      ok: false,
      kind: "forced_save_failure",
      saveSeq: 1,
      saveEpoch: 2,
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json(
          { error: "predecessor_pending", save_seq: 0, save_epoch: 0 },
          { status: 409 },
        ),
      ),
    );
    await expect(
      postShapes("1", { seq: 2, epoch: 0, upserts: [], deletes: [] }, new AbortController().signal),
    ).resolves.toEqual({
      ok: false,
      kind: "predecessor_pending",
      saveSeq: 0,
      saveEpoch: 0,
    });
  });
});
