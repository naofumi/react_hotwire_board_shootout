import { createContext, useContext, useSyncExternalStore } from "react";
import { getState, subscribe, type PropertiesState } from "shared/properties/store";

export function usePropertiesState(): PropertiesState {
  return useSyncExternalStore(subscribe, getState, getState);
}

export const PropertiesStateContext = createContext<PropertiesState | null>(null);

export function usePropertiesStateContext(): PropertiesState {
  const state = useContext(PropertiesStateContext);
  if (!state) {
    throw new Error("usePropertiesStateContext requires PropertiesStateContext");
  }
  return state;
}
