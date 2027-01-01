import { deriveGeometryView } from "./selectionView";
import { PropertyField } from "./PropertyField";
import {
  PropertiesStateContext,
  usePropertiesState,
} from "./usePropertiesStore";

export function PropertiesPanel() {
  const state = usePropertiesState();
  const geometry = deriveGeometryView(state);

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
      </div>
    </PropertiesStateContext.Provider>
  );
}
