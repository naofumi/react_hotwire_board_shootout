import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { setProperty } from "shared/properties/store";

function focusCanvasHost(): void {
  const canvas = document.querySelector<HTMLElement>("[data-testid='properties-canvas']");
  canvas?.focus();
}

type PropertyFieldProps = {
  testId: string;
  label: string;
  storeKey: string;
  value: string;
  disabled: boolean;
};

/**
 * Text input bound to a store property. Holds a local draft while focused so
 * store-driven updates (drag/resize) do not clobber in-progress edits.
 */
export function PropertyField({
  testId,
  label,
  storeKey,
  value,
  disabled,
}: PropertyFieldProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const focusedRef = useRef(false);
  const skipBlurCommitRef = useRef(false);
  const display = draft ?? value;

  useEffect(() => {
    if (!focusedRef.current) setDraft(null);
  }, [value]);

  function commit(next: string): void {
    setDraft(null);
    if (disabled) return;
    if (next === value) return;
    setProperty(storeKey, next);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === "Enter") {
      event.preventDefault();
      skipBlurCommitRef.current = true;
      commit(display);
      focusCanvasHost();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      skipBlurCommitRef.current = true;
      setDraft(null);
      focusCanvasHost();
    }
  }

  return (
    <label className="properties-field">
      <span className="properties-field__label">{label}</span>
      <input
        data-testid={testId}
        type="text"
        value={display}
        disabled={disabled}
        onFocus={() => {
          focusedRef.current = true;
          skipBlurCommitRef.current = false;
          setDraft(value);
        }}
        onBlur={() => {
          focusedRef.current = false;
          if (skipBlurCommitRef.current) {
            skipBlurCommitRef.current = false;
            setDraft(null);
            return;
          }
          if (draft !== null) commit(draft);
        }}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
      />
    </label>
  );
}
