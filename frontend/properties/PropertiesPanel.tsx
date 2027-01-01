import { align, distribute, setProperty, type TextAlign } from "shared/properties/store";
import { ConstraintToggle } from "./ConstraintToggle";
import { FontWeightField } from "./FontWeightField";
import { PropertyField } from "./PropertyField";
import {
  CONSTRAINT_FIELDS,
  deriveAppearanceView,
  deriveConstraintsView,
  deriveGeometryView,
  deriveTextView,
} from "./selectionView";
import {
  PropertiesStateContext,
  usePropertiesState,
} from "./usePropertiesStore";

const ALIGN_DISTRIBUTE_ACTIONS = [
  { testId: "btn-align-left", label: "Align left", run: () => align("left") },
  { testId: "btn-align-center", label: "Align center", run: () => align("center") },
  { testId: "btn-align-right", label: "Align right", run: () => align("right") },
  { testId: "btn-align-top", label: "Align top", run: () => align("top") },
  { testId: "btn-align-middle", label: "Align middle", run: () => align("middle") },
  { testId: "btn-align-bottom", label: "Align bottom", run: () => align("bottom") },
  {
    testId: "btn-distribute-h",
    label: "Distribute H",
    run: () => distribute("horizontal"),
  },
  {
    testId: "btn-distribute-v",
    label: "Distribute V",
    run: () => distribute("vertical"),
  },
] as const;

const TEXT_ALIGN_ACTIONS: readonly {
  testId: string;
  label: string;
  value: TextAlign;
}[] = [
  { testId: "btn-text-align-left", label: "Left", value: "left" },
  { testId: "btn-text-align-center", label: "Center", value: "center" },
  { testId: "btn-text-align-right", label: "Right", value: "right" },
];

export function PropertiesPanel() {
  const state = usePropertiesState();
  const geometry = deriveGeometryView(state);
  const appearance = deriveAppearanceView(state);
  const alignEnabled = state.selectedIds.length >= 2;
  const constraints = deriveConstraintsView(state);
  const text = deriveTextView(state);

  return (
    <PropertiesStateContext.Provider value={state}>
      <div className="properties-panel">
        <h2 className="properties-panel__title">Properties</h2>
        <section className="properties-section" aria-label="Geometry">
          <PropertyField
            testId="prop-x"
            label="X"
            storeKey="x"
            value={geometry.x.value}
            disabled={geometry.x.disabled}
          />
          <PropertyField
            testId="prop-y"
            label="Y"
            storeKey="y"
            value={geometry.y.value}
            disabled={geometry.y.disabled}
          />
          <PropertyField
            testId="prop-width"
            label="W"
            storeKey="width"
            value={geometry.width.value}
            disabled={geometry.width.disabled}
          />
          <PropertyField
            testId="prop-height"
            label="H"
            storeKey="height"
            value={geometry.height.value}
            disabled={geometry.height.disabled}
          />
          <PropertyField
            testId="prop-rotation"
            label="Rotation"
            storeKey="rotation"
            value={geometry.rotation.value}
            disabled={geometry.rotation.disabled}
          />
          {geometry.cornerRadius.visible ? (
            <PropertyField
              testId="prop-corner-radius"
              label="Corner"
              storeKey="cornerRadius"
              value={geometry.cornerRadius.value}
              disabled={geometry.cornerRadius.disabled}
            />
          ) : null}
        </section>
        <section className="properties-section" aria-label="Appearance">
          <PropertyField
            testId="prop-fill"
            label="Fill"
            storeKey="fill"
            value={appearance.fill.value}
            disabled={appearance.fill.disabled}
          />
          <PropertyField
            testId="prop-fill-opacity"
            label="Fill opacity"
            storeKey="fillOpacity"
            value={appearance.fillOpacity.value}
            disabled={appearance.fillOpacity.disabled}
          />
          <PropertyField
            testId="prop-stroke"
            label="Stroke"
            storeKey="stroke"
            value={appearance.stroke.value}
            disabled={appearance.stroke.disabled}
          />
          <PropertyField
            testId="prop-stroke-width"
            label="Stroke width"
            storeKey="strokeWidth"
            value={appearance.strokeWidth.value}
            disabled={appearance.strokeWidth.disabled}
          />
          <PropertyField
            testId="prop-stroke-opacity"
            label="Stroke opacity"
            storeKey="strokeOpacity"
            value={appearance.strokeOpacity.value}
            disabled={appearance.strokeOpacity.disabled}
          />
          <PropertyField
            testId="prop-opacity"
            label="Opacity"
            storeKey="opacity"
            value={appearance.opacity.value}
            disabled={appearance.opacity.disabled}
          />
        </section>
        <section
          className="properties-section properties-section--actions"
          aria-label="Align"
        >
          {ALIGN_DISTRIBUTE_ACTIONS.map((action) => (
            <button
              key={action.testId}
              type="button"
              data-testid={action.testId}
              disabled={!alignEnabled}
              onClick={action.run}
            >
              {action.label}
            </button>
          ))}
        </section>
        <section
          className="properties-section"
          aria-label="Constraints"
          data-testid="section-constraints"
        >
          {CONSTRAINT_FIELDS.map((control) => (
            <ConstraintToggle
              key={control.testId}
              testId={control.testId}
              label={control.label}
              storeKey={control.storeKey}
              display={constraints[control.field]}
            />
          ))}
        </section>
        {text.visible ? (
          <section
            className="properties-section"
            aria-label="Text"
            data-testid="section-text"
          >
            <PropertyField
              testId="prop-text"
              label="Text"
              storeKey="text"
              value={text.text.value}
              disabled={text.text.disabled}
            />
            <PropertyField
              testId="prop-font-size"
              label="Size"
              storeKey="fontSize"
              value={text.fontSize.value}
              disabled={text.fontSize.disabled}
            />
            <FontWeightField
              value={text.fontWeight.value}
              disabled={text.fontWeight.disabled}
            />
            <div
              className="properties-text-align"
              role="group"
              aria-label="Text align"
            >
              {TEXT_ALIGN_ACTIONS.map((action) => (
                <button
                  key={action.testId}
                  type="button"
                  data-testid={action.testId}
                  aria-pressed={text.textAlign.value === action.value}
                  disabled={text.textAlign.disabled}
                  onClick={() => setProperty("textAlign", action.value)}
                >
                  {action.label}
                </button>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </PropertiesStateContext.Provider>
  );
}
