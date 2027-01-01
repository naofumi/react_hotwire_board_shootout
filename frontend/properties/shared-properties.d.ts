declare module "shared/properties/boot" {
  export function bootPropertiesPage(
    root: HTMLElement,
    documentPayload: unknown,
  ): { destroy?: () => void } | void;
  export function readEmbeddedDocument(scope?: ParentNode): unknown;
}

declare module "shared/properties/store" {
  export type ShapeType = "rectangle" | "ellipse" | "text";
  export type TextAlign = "left" | "center" | "right";

  export type Shape = {
    id: string;
    type: ShapeType;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    cornerRadius: number;
    fill: string;
    fillOpacity: number;
    stroke: string;
    strokeWidth: number;
    strokeOpacity: number;
    opacity: number;
    constraintLeft: boolean;
    constraintRight: boolean;
    constraintTop: boolean;
    constraintBottom: boolean;
    constraintCenterH: boolean;
    constraintCenterV: boolean;
    text: string;
    fontSize: number;
    fontWeight: number;
    textAlign: TextAlign;
    zIndex: number;
  };

  export type PropertiesState = {
    shapes: readonly Shape[];
    selectedIds: readonly string[];
  };

  export type Bounds = {
    x: number;
    y: number;
    width: number;
    height: number;
  };

  export type AlignEdge =
    | "left"
    | "center"
    | "right"
    | "top"
    | "middle"
    | "bottom";
  export type DistributeAxis = "horizontal" | "vertical";

  export function getState(): PropertiesState;
  export function subscribe(listener: () => void): () => void;
  export function selectionBounds(state: PropertiesState): Bounds | null;
  export function setProperty(key: string, value: unknown): void;
  export function align(edge: AlignEdge): void;
  export function distribute(axis: DistributeAxis): void;
  export function shapeOwnsKey(shape: Shape, key: string): boolean;
  export function hydrate(shapes: readonly Shape[]): void;
  export function select(ids: readonly string[]): void;
  export function __resetStoreForTests(): void;
}
