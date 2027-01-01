import { describe, expect, it } from "vitest"
import { shouldCommitField } from "./display.js"

describe("shouldCommitField", () => {
  it("skips unchanged values including Mixed shown at focus", () => {
    expect(shouldCommitField("Mixed", "Mixed")).toBe(false)
    expect(shouldCommitField("40", "40")).toBe(false)
    expect(shouldCommitField("", "")).toBe(false)
  })

  it("never writes Mixed or empty even when they differ from baseline", () => {
    expect(shouldCommitField("Mixed", "15")).toBe(false)
    expect(shouldCommitField("", "15")).toBe(false)
  })

  it("writes when the draft changes to a concrete value", () => {
    expect(shouldCommitField("15", "Mixed")).toBe(true)
    expect(shouldCommitField("90", "40")).toBe(true)
  })
})
