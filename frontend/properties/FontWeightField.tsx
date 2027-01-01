import type { KeyboardEvent } from "react";
import { setProperty } from "shared/properties/store";

function focusCanvasHost(): void {
  document
    .querySelector<HTMLElement>("[data-testid='properties-canvas']")
    ?.focus();
}

type FontWeightFieldProps = {
  value: string;
  disabled: boolean;
};

export function FontWeightField({ value, disabled }: FontWeightFieldProps) {
  function onKeyDown(event: KeyboardEvent<HTMLSelectElement>): void {
    if (event.key !== "Enter" && event.key !== "Escape") return;
    event.preventDefault();
    focusCanvasHost();
  }

  return (
    <label className="properties-field">
      <span className="properties-field__label">Weight</span>
      <select
        data-testid="prop-font-weight"
        value={value}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value;
          if (disabled || next === "Mixed" || next === "" || next === value) {
            return;
          }
          setProperty("fontWeight", next);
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
