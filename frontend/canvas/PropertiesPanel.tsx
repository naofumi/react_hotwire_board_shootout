import { memo, useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  applyProperty,
  commonPropertyValue,
  selectionHasText,
  type PropertyKey,
} from "./documentOps";
import type { Shape } from "./types";

const FIELDS: readonly { key: PropertyKey; label: string }[] = [
  { key: "x", label: "X" },
  { key: "y", label: "Y" },
  { key: "width", label: "W" },
  { key: "height", label: "H" },
  { key: "text", label: "Text" },
];

export const PropertiesPanel = memo(function PropertiesPanel({
  shapes,
  selectedIds,
  focusTextToken,
  onCommit,
  onRequestCanvasFocus,
}: {
  readonly shapes: readonly Shape[];
  readonly selectedIds: ReadonlySet<string>;
  readonly focusTextToken: number;
  readonly onCommit: (shapes: readonly Shape[]) => void;
  readonly onRequestCanvasFocus: () => void;
}) {
  const [drafts, setDrafts] = useState<Partial<Record<PropertyKey, string>>>({});
  const [editing, setEditing] = useState<PropertyKey | null>(null);
  const textRef = useRef<HTMLInputElement>(null);
  const skipBlurCommit = useRef(false);
  const showText = selectionHasText(shapes, selectedIds);

  useEffect(() => {
    setDrafts({});
    setEditing(null);
  }, [selectedIds, shapes]);

  useEffect(() => {
    if (focusTextToken === 0) return;
    const field = textRef.current;
    if (!field) return;
    field.focus();
    field.select();
  }, [focusTextToken]);

  const valueFor = (key: PropertyKey): string => {
    if (editing === key && drafts[key] !== undefined) return drafts[key]!;
    return commonPropertyValue(shapes, selectedIds, key);
  };

  const beginEdit = (key: PropertyKey) => {
    setEditing(key);
    setDrafts((current) => ({
      ...current,
      [key]: commonPropertyValue(shapes, selectedIds, key),
    }));
  };

  const commit = (key: PropertyKey) => {
    const raw = drafts[key];
    setEditing(null);
    setDrafts({});
    if (raw === undefined) return;
    const current = commonPropertyValue(shapes, selectedIds, key);
    if (raw === current) return;
    onCommit(applyProperty(shapes, selectedIds, key, raw));
  };

  const cancel = () => {
    skipBlurCommit.current = true;
    setEditing(null);
    setDrafts({});
    onRequestCanvasFocus();
  };

  const onKeyDown = (key: PropertyKey, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      skipBlurCommit.current = true;
      commit(key);
      onRequestCanvasFocus();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      cancel();
    }
  };

  return (
    <div className="properties-panel" data-testid="properties-panel">
      <div className="panel-title">Properties</div>
      <div className="properties-fields">
        {FIELDS.map(({ key, label }) => {
          if (key === "text" && !showText) return null;
          return (
            <label key={key} className="prop-field">
              <span>{label}</span>
              <input
                ref={key === "text" ? textRef : undefined}
                data-testid={`prop-${key}`}
                value={valueFor(key)}
                disabled={selectedIds.size === 0}
                onFocus={() => beginEdit(key)}
                onChange={(event) =>
                  setDrafts((current) => ({ ...current, [key]: event.target.value }))
                }
                onBlur={() => {
                  if (skipBlurCommit.current) {
                    skipBlurCommit.current = false;
                    return;
                  }
                  if (editing === key) commit(key);
                }}
                onKeyDown={(event) => onKeyDown(key, event)}
              />
            </label>
          );
        })}
      </div>
    </div>
  );
});
