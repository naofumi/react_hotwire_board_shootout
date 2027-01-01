import { useEffect, useRef } from "react";
import { setProperty } from "shared/properties/store";
import type { ConstraintDisplay } from "./selectionView";

type ConstraintToggleProps = {
  testId: string;
  label: string;
  storeKey: string;
  display: ConstraintDisplay;
};

export function ConstraintToggle({
  testId,
  label,
  storeKey,
  display,
}: ConstraintToggleProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.indeterminate = display.mixed;
    }
  }, [display.mixed]);

  return (
    <label className="properties-field properties-field--checkbox">
      <span className="properties-field__label">{label}</span>
      <input
        ref={inputRef}
        data-testid={testId}
        type="checkbox"
        checked={display.checked}
        disabled={display.disabled}
        data-mixed={display.mixed ? "true" : undefined}
        onChange={(event) => {
          if (display.disabled) return;
          setProperty(storeKey, event.target.checked);
        }}
      />
    </label>
  );
}
