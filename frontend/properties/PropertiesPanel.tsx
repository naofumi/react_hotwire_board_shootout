import { align, distribute, setProperty } from "shared/properties/store";
import { ConstraintToggle } from "./ConstraintToggle";
import { FontWeightField } from "./FontWeightField";
import { PropertyField } from "./PropertyField";
import {
  deriveAlignDistributeView,
  deriveAppearanceView,
  deriveConstraintsView,
  deriveGeometryView,
  deriveTextView,
} from "./selectionView";
import {
  PropertiesStateContext,
  usePropertiesState,
} from "./usePropertiesStore";

export function PropertiesPanel() {
  const state = usePropertiesState();
  const geometry = deriveGeometryView(state);
  const appearance = deriveAppearanceView(state);
  const alignView = deriveAlignDistributeView(state);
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
        <section className="properties-section properties-section--actions" aria-label="Align">
          <button
            type="button"
            data-testid="btn-align-left"
            disabled={!alignView.enabled}
            onClick={() => align("left")}
          >
            Align left
          </button>
          <button
            type="button"
            data-testid="btn-align-center"
            disabled={!alignView.enabled}
            onClick={() => align("center")}
          >
            Align center
          </button>
          <button
            type="button"
            data-testid="btn-align-right"
            disabled={!alignView.enabled}
            onClick={() => align("right")}
          >
            Align right
          </button>
          <button
            type="button"
            data-testid="btn-align-top"
            disabled={!alignView.enabled}
            onClick={() => align("top")}
          >
            Align top
          </button>
          <button
            type="button"
            data-testid="btn-align-middle"
            disabled={!alignView.enabled}
            onClick={() => align("middle")}
          >
            Align middle
          </button>
          <button
            type="button"
            data-testid="btn-align-bottom"
            disabled={!alignView.enabled}
            onClick={() => align("bottom")}
          >
            Align bottom
          </button>
          <button
            type="button"
            data-testid="btn-distribute-h"
            disabled={!alignView.enabled}
            onClick={() => distribute("horizontal")}
          >
            Distribute H
          </button>
          <button
            type="button"
            data-testid="btn-distribute-v"
            disabled={!alignView.enabled}
            onClick={() => distribute("vertical")}
          >
            Distribute V
          </button>
        </section>
        <section
          className="properties-section"
          aria-label="Constraints"
          data-testid="section-constraints"
        >
          <ConstraintToggle
            testId="prop-constraint-left"
            label="Left"
            storeKey="constraintLeft"
            display={constraints.left}
          />
          <ConstraintToggle
            testId="prop-constraint-right"
            label="Right"
            storeKey="constraintRight"
            display={constraints.right}
          />
          <ConstraintToggle
            testId="prop-constraint-top"
            label="Top"
            storeKey="constraintTop"
            display={constraints.top}
          />
          <ConstraintToggle
            testId="prop-constraint-bottom"
            label="Bottom"
            storeKey="constraintBottom"
            display={constraints.bottom}
          />
          <ConstraintToggle
            testId="prop-constraint-center-h"
            label="Center H"
            storeKey="constraintCenterH"
            display={constraints.centerH}
          />
          <ConstraintToggle
            testId="prop-constraint-center-v"
            label="Center V"
            storeKey="constraintCenterV"
            display={constraints.centerV}
          />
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
            <div className="properties-text-align" role="group" aria-label="Text align">
              <button
                type="button"
                data-testid="btn-text-align-left"
                aria-pressed={text.textAlign.value === "left"}
                disabled={text.textAlign.disabled}
                onClick={() => setProperty("textAlign", "left")}
              >
                Left
              </button>
              <button
                type="button"
                data-testid="btn-text-align-center"
                aria-pressed={text.textAlign.value === "center"}
                disabled={text.textAlign.disabled}
                onClick={() => setProperty("textAlign", "center")}
              >
                Center
              </button>
              <button
                type="button"
                data-testid="btn-text-align-right"
                aria-pressed={text.textAlign.value === "right"}
                disabled={text.textAlign.disabled}
                onClick={() => setProperty("textAlign", "right")}
              >
                Right
              </button>
            </div>
          </section>
        ) : null}
      </div>
    </PropertiesStateContext.Provider>
  );
}
