import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { setProperty } from "shared/properties/store";

function focusCanvasHost(): void {
  const canvas = document.querySelector<HTMLElement>(
    "[data-testid='properties-canvas']",
  );
  canvas?.focus();
}

type FontWeightFieldProps = {
  value: string;
  disabled: boolean;
};

export function FontWeightField({ value, disabled }: FontWeightFieldProps) {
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
    if (next === "Mixed" || next === "") return;
    if (next === value) return;
    setProperty("fontWeight", next);
  }

  function onKeyDown(event: KeyboardEvent<HTMLSelectElement>): void {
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
      <span className="properties-field__label">Weight</span>
      <select
        data-testid="prop-font-weight"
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
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          commit(next);
        }}
        onKeyDown={onKeyDown}
      >
        {value === "Mixed" ? (
          <option value="Mixed" disabled>
            Mixed
          </option>
        ) : null}
        <option value="400">400</option>
        <option value="700">700</option>
      </select>
    </label>
  );
}
