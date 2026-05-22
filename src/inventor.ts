import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import {
  buildInputImageItem,
  createStructuredOpenAiResponse,
  getDefaultMultimodalModel,
  getMultimodalProvider,
  isMultimodalProviderConfigured,
  prepareImageForOpenAi,
  prepareReferenceImageForOpenAi,
  type OpenAiUsageSummary,
} from "./openai.js";

const JSON_MARKER = "__MCP_JSON__";
const POWERSHELL = "powershell.exe";
const OUTPUT_LIMIT = 250000;
const INVENTOR_INTEROP_PATH_OVERRIDE = process.env.INVENTOR_INTEROP_PATH?.trim() ?? "";
const USER_DEFINED_PROPERTY_SET = "{D5CDD505-2E9C-101B-9397-08002B2CF9AE}";
const STEP_TRANSLATOR_ADDIN = "{90AF7F40-0C01-11D5-8E83-0010B541CD80}";
const STL_IMPORT_TRANSLATOR_ADDIN = "{81CA7D27-2DBE-4058-8188-9136F85FC859}";
const STL_TRANSLATOR_ADDIN = "{533E9A98-FC3B-11D4-8E7E-0010B541CD80}";
const OBJ_IMPORT_TRANSLATOR_ADDIN = "{C420F7E4-98FD-4A57-BC1E-04D1D683EFDF}";
const PDF_TRANSLATOR_ADDIN = "{0AC6FD96-2F4D-42CE-8BE0-8AEA580399E4}";
const INVENTOR_AUTODESK_ASSISTANT_ADDIN = "{F4BF6CE6-4EEC-4452-B66C-523317869690}";
const INVENTOR_AUTODESK_ASSISTANT_COMMAND_ORDER = [
  "AppAutodeskAssistantCmd",
  "autodeskassistantpanel",
  "AppDesignAssistantCmd",
] as const;
const INVENTOR_ASSEMBLY_MIRROR_COMMAND_ORDER = [
  "AssemblyMirrorComponentCmd",
  "AssemblyEditMirrorComponentPatternCtxCmd",
  "AssemblyFindOtherMirrorComponentCmd",
] as const;
const INVENTOR_CONTENT_CENTER_PLACE_COMMAND_ORDER = [
  "CCV2PlaceButton",
  "CCV2PlaceButtonCM",
] as const;
const INVENTOR_CONTENT_CENTER_PUBLISH_ASSEMBLY_COMMAND_ORDER = [
  "CCV2PublishAsmButton",
] as const;
const INVENTOR_CONTENT_CENTER_REPLACE_COMMAND_ORDER = [
  "CCV2ReplaceButtonCM",
  "CCV2ReplaceButton",
] as const;
const INVENTOR_CONTENT_CENTER_CLIENT_ID = "{3D88D7B5-6DD8-4205-A2B5-2B51F7BF74A7}";

export type InventorDocumentType = "part" | "assembly" | "drawing";
export type InventorLengthUnits = "mm" | "cm" | "m" | "in" | "ft";
export type InventorSketchPlane = "xy" | "xz" | "yz";
export type InventorFeatureOperation = "join" | "cut" | "intersect" | "new_body" | "surface";
export type InventorExtentDirection = "positive" | "negative" | "symmetric";
export type InventorSlotDirectionType = "horizontal" | "vertical" | "custom";
export type InventorSlotFilletType = "fillets" | "sharp_corners";
export type InventorSlotSeatType = "none" | "counterbore" | "countersink" | "spotface";
export type InventorSlotCenterMarksType = "none" | "center_mark" | "arc_centers" | "length";
export type InventorRevolveAxis = "x" | "y" | "z" | string;
export type InventorExportFormat = "step" | "stl" | "pdf";
export type InventorMeshImportFormat = "stl" | "obj";
export type InventorPatternComputeType = "identical" | "optimized" | "adjust_to_model";
export type InventorDrawingViewOrientation =
  | "front"
  | "top"
  | "right"
  | "left"
  | "iso_top_right"
  | "iso_top_left";
export type InventorDrawingViewStyle =
  | "hidden_line_removed"
  | "hidden_line"
  | "shaded"
  | "shaded_hidden_line"
  | "from_base";

export type InventorDocumentSummary = {
  documentId: string;
  name: string;
  fullFileName: string | null;
  documentType: number;
  documentTypeName: string;
  dirty: boolean;
  readOnly: boolean;
};

export type InventorStatus = {
  version: string;
  visible: boolean;
  startedNewSession: boolean;
  connectedToActiveSession: boolean;
  documentsCount: number;
  activeDocument: InventorDocumentSummary | null;
};

export type InventorEnsureDocumentAction = "opened_existing" | "reused_active" | "created_new";

export type InventorCommandResult<T> = {
  stdout: string;
  stderr: string;
  result: T;
};

export type InventorUserParameter = {
  name: string;
  expression: string;
  units: string;
  value: number;
  comment: string;
};

export type InventorParameterUpdate = {
  name: string;
  expression: string;
  units?: string;
  comment?: string;
};

export type InventorPropertyValue = string | number | boolean | null;

export type InventorPropertyEntry = {
  name: string;
  value: InventorPropertyValue;
  valueType: string;
};

export type InventorPropertySetSummary = {
  name: string;
  internalName: string;
  properties: InventorPropertyEntry[];
};

export type InventorCustomPropertyUpdate = {
  name: string;
  value: InventorPropertyValue;
};

export type InventorPointCloudSummary = {
  name: string;
  sourceFullFileName: string | null;
  visible: boolean;
  scale: number;
  density: number;
  maximumPointCount: number;
  displayedPointCount: number;
  totalPointCount: number;
  regionCount: number;
  scanCount: number;
  cropCount: number;
  transform: number[];
};

export type InventorHoleTableSummary = {
  title: string | null;
  parentViewName: string | null;
  styleName: string | null;
  rowCount: number;
  columnCount: number;
  positionCm: [number, number];
  showTitle: boolean;
  includeDrilledHoleFeatures: boolean;
  includeCounterBoreHoleFeatures: boolean;
  includeCounterSinkHoleFeatures: boolean;
  includeThreadedHoleFeatures: boolean;
  includeCircularCuts: boolean;
  includeCentermarks: boolean;
  includeRecoveredPunchCenters: boolean;
};

export type InventorSlotFeatureSummary = {
  name: string;
  sketchName: string | null;
  centerPointCount: number;
  widthExpression: string | null;
  lengthExpression: string | null;
  extentType: string | null;
  direction: string | null;
  seatType: string | null;
  centerMarksType: string | null;
  bodyCount: number | null;
};

export type InventorSketchEntity =
  | {
      type: "point";
      point: [number, number];
      holeCenter?: boolean;
    }
  | {
      type: "line";
      start: [number, number];
      end: [number, number];
      construction?: boolean;
    }
  | {
      type: "rectangle";
      corner1: [number, number];
      corner2: [number, number];
      construction?: boolean;
    }
  | {
      type: "two_point_centered_rectangle";
      center: [number, number];
      corner: [number, number];
      construction?: boolean;
    }
  | {
      type: "three_point_rectangle";
      basePointOne: [number, number];
      basePointTwo: [number, number];
      heightPoint: [number, number];
      construction?: boolean;
    }
  | {
      type: "circle";
      center: [number, number];
      radius: number;
      construction?: boolean;
    }
  | {
      type: "three_point_arc";
      start: [number, number];
      middle: [number, number];
      end: [number, number];
      construction?: boolean;
    }
  | {
      type: "center_start_end_arc";
      center: [number, number];
      start: [number, number];
      end: [number, number];
      counterClockwise?: boolean;
      construction?: boolean;
    }
  | {
      type: "polygon";
      sides: number;
      center: [number, number];
      vertex: [number, number];
      construction?: boolean;
    }
  | {
      type: "straight_slot_center_to_center";
      start: [number, number];
      end: [number, number];
      width: number;
      construction?: boolean;
    }
  | {
      type: "straight_slot_overall";
      start: [number, number];
      end: [number, number];
      width: number;
      construction?: boolean;
    }
  | {
      type: "straight_slot_slot_center";
      center: [number, number];
      end: [number, number];
      width: number;
      construction?: boolean;
    }
  | {
      type: "arc_slot_three_point_arc";
      start: [number, number];
      middle: [number, number];
      end: [number, number];
      width: number;
      construction?: boolean;
    }
  | {
      type: "arc_slot_center_point_arc";
      center: [number, number];
      start: [number, number];
      sweepAngleDegrees: number;
      width: number;
      construction?: boolean;
    }
  | {
      type: "ellipse";
      center: [number, number];
      majorAxisAngleDegrees: number;
      majorRadius: number;
      minorRadius: number;
      construction?: boolean;
    }
  | {
      type: "elliptical_arc";
      center: [number, number];
      majorAxisAngleDegrees: number;
      majorRadius: number;
      minorRadius: number;
      startAngleDegrees: number;
      sweepAngleDegrees: number;
      construction?: boolean;
    }
  | {
      type: "fit_spline";
      fitPoints: [number, number][];
      fitMethod?: "sweet" | "chord_length" | "centripetal";
      construction?: boolean;
      closed?: boolean;
      tension?: number;
    }
  | {
      type: "control_point_spline";
      controlPoints: [number, number][];
      construction?: boolean;
    }
  | {
      type: "text_box_rectangle";
      corner1: [number, number];
      corner2: [number, number];
      text: string;
      formattedText?: string;
    }
  | {
      type: "text_box_fitted";
      origin: [number, number];
      text: string;
      formattedText?: string;
    }
  | {
      type: "sketch_image";
      imagePath: string;
      position: [number, number];
      linked?: boolean;
      width?: number;
      height?: number;
      visible?: boolean;
      transparent?: boolean;
      name?: string;
    };

export type InventorSketchSummary = {
  name: string;
  planeName: string;
  entityCount: number;
  profilesCount: number;
};

export type InventorSketchProfilePathSummary = {
  index: number;
  entityCount: number;
  addsMaterial: boolean;
  textBoxPath: boolean;
};

export type InventorSketchProfileSummary = {
  index: number;
  pathCount: number;
  entityCount: number;
  addsMaterialPathCount: number;
  removesMaterialPathCount: number;
  textBoxPathCount: number;
  areaCm2: number | null;
  perimeterCm: number | null;
  centroidCm: [number, number] | null;
  paths: InventorSketchProfilePathSummary[];
};

export type InventorSketchLineSummary = {
  index: number;
  construction: boolean;
  startCm: [number, number];
  endCm: [number, number];
};

export type InventorSketchCircleSummary = {
  index: number;
  construction: boolean;
  centerCm: [number, number];
  radiusCm: number;
};

export type InventorSketchArcSummary = {
  index: number;
  construction: boolean;
  centerCm: [number, number];
  startCm: [number, number];
  endCm: [number, number];
  radiusCm: number;
};

export type InventorSketchPointSummary = {
  index: number;
  holeCenter: boolean;
  pointCm: [number, number];
};

export type InventorSketchEllipseSummary = {
  index: number;
  construction: boolean;
  centerCm: [number, number];
  majorAxisVector: [number, number];
  majorRadiusCm: number;
  minorRadiusCm: number;
};

export type InventorSketchEllipticalArcSummary = {
  index: number;
  construction: boolean;
  centerCm: [number, number];
  startCm: [number, number];
  endCm: [number, number];
  majorAxisVector: [number, number];
  majorRadiusCm: number;
  minorRadiusCm: number;
  startAngleRadians: number;
  sweepAngleRadians: number;
};

export type InventorSketchSplineSummary = {
  index: number;
  construction: boolean;
  closed: boolean;
  fitMethod: number;
  tension: number;
  fitPointsCm: [number, number][];
};

export type InventorSketchControlPointSplineSummary = {
  index: number;
  construction: boolean;
  closed: boolean;
  controlPointsCm: [number, number][];
};

export type InventorSketchTextBoxSummary = {
  index: number;
  text: string;
  formattedText: string;
  fitted: boolean;
  originCm: [number, number];
  widthCm: number;
  heightCm: number;
  showBoundaries: boolean;
};

export type InventorSketchImageSummary = {
  index: number;
  name: string;
  imagePath: string | null;
  positionCm: [number, number];
  widthCm: number;
  heightCm: number;
  visible: boolean;
  linkedToFile: boolean;
  transparent: boolean;
};

export type InventorSketchConstraintStatusSummary = {
  code: number;
  name: "fully_constrained" | "under_constrained" | "over_constrained" | "unknown";
};

export type InventorSketchRectangularPatternSummary = {
  index: number;
  elementCount: number;
  xCount: number;
  xSpacingExpression: string;
  yCount: number;
  ySpacingExpression: string;
  naturalXDirection: boolean;
  xDirectionSymmetric: boolean;
  naturalYDirection: boolean;
  yDirectionSymmetric: boolean;
  associative: boolean;
  fitted: boolean;
};

export type InventorSketchCircularPatternSummary = {
  index: number;
  elementCount: number;
  count: number;
  angleExpression: string;
  naturalAxisDirection: boolean;
  symmetric: boolean;
  associative: boolean;
  fitted: boolean;
};

export type InventorSketchConstraintSummary = {
  index: number;
  constraintType: string;
};

export type InventorSketchDimensionSummary = {
  index: number;
  dimensionType: string;
  parameterName: string | null;
  expression: string | null;
  driven: boolean;
};

export type InventorPartFeatureSummary = {
  name: string;
  featureType?: string;
  suppressed?: boolean;
  healthStatusCode?: number | null;
  healthStatusName?: string | null;
  healthError?: string | null;
  operation: string;
  profileIndex: number;
  bodyCount: number;
  extent: string;
  direction: string;
};

export type InventorOccurrenceSummary = {
  name: string;
  fullFileName: string | null;
  documentType: number;
  documentTypeName: string;
  grounded: boolean;
  suppressed: boolean;
  visible: boolean;
  translationCm: [number, number, number];
  transformation: number[];
  rangeBox: InventorBoxSummary | null;
  preciseRangeBox: InventorBoxSummary | null;
  orientedMinimumRangeBox: InventorOrientedBoxSummary | null;
};

export type InventorBoxSummary = {
  minPointCm: [number, number, number];
  maxPointCm: [number, number, number];
};

export type InventorOrientedBoxSummary = {
  cornerPointCm: [number, number, number];
  directionOneCm: [number, number, number];
  directionTwoCm: [number, number, number];
  directionThreeCm: [number, number, number];
  lengthOneCm: number;
  lengthTwoCm: number;
  lengthThreeCm: number;
};

export type InventorApplicationAddInSummary = {
  displayName: string | null;
  description: string | null;
  classId: string | null;
  clientId: string | null;
  addInType: number | null;
  activated: boolean;
  loadAutomatically: boolean | null;
  userUnloadable: boolean | null;
  isTranslator: boolean;
  supportsOpen: boolean | null;
  supportsSaveCopyAs: boolean | null;
  supportsOpenInto: string | null;
  supportsImportInto: string | null;
};

export type InventorControlDefinitionSummary = {
  displayName: string | null;
  internalName: string | null;
  description: string | null;
  clientId: string | null;
  builtIn: boolean;
  enabled: boolean;
  classification: number | null;
};

export type InventorAutodeskAssistantStatus = {
  available: boolean;
  activated: boolean;
  addIn: InventorApplicationAddInSummary | null;
  commands: InventorControlDefinitionSummary[];
  enabledCommandNames: string[];
  recommendedInternalName: string | null;
};

export type InventorAssemblyMirrorStatus = {
  available: boolean;
  activeDocument: InventorDocumentSummary | null;
  commands: InventorControlDefinitionSummary[];
  enabledCommandNames: string[];
  recommendedInternalName: string | null;
  findOtherInternalName: string | null;
};

export type InventorContentCenterStatus = {
  available: boolean;
  activeDocument: InventorDocumentSummary | null;
  commands: InventorControlDefinitionSummary[];
  enabledCommandNames: string[];
  recommendedPlaceInternalName: string | null;
  recommendedPublishAssemblyInternalName: string | null;
  recommendedReplaceInternalName: string | null;
};

function pickInventorAutodeskAssistantCommand(
  commands: InventorControlDefinitionSummary[],
): InventorControlDefinitionSummary | null {
  for (const internalName of INVENTOR_AUTODESK_ASSISTANT_COMMAND_ORDER) {
    const preferred = commands.find(
      (command) =>
        command.enabled &&
        command.internalName !== null &&
        command.internalName.localeCompare(internalName, undefined, { sensitivity: "accent" }) === 0,
    );
    if (preferred) {
      return preferred;
    }
  }

  return commands.find((command) => command.enabled) ?? commands[0] ?? null;
}

function pickInventorPreferredCommand(
  commands: InventorControlDefinitionSummary[],
  preferredNames: readonly string[],
): InventorControlDefinitionSummary | null {
  for (const internalName of preferredNames) {
    const preferred = commands.find(
      (command) =>
        command.enabled &&
        command.internalName !== null
        && command.internalName.localeCompare(internalName, undefined, { sensitivity: "accent" }) === 0,
    );
    if (preferred) {
      return preferred;
    }
  }

  const anyEnabled = commands.find((command) => command.enabled);
  if (anyEnabled) {
    return anyEnabled;
  }

  for (const internalName of preferredNames) {
    const preferred = commands.find(
      (command) =>
        command.internalName !== null
        && command.internalName.localeCompare(internalName, undefined, { sensitivity: "accent" }) === 0,
    );
    if (preferred) {
      return preferred;
    }
  }

  return commands[0] ?? null;
}

export type InventorMeshFeatureSetSummary = {
  index: number;
  name: string | null;
  entityCount: number;
  visible: boolean;
  suppressed: boolean;
  healthStatusCode: number | null;
  rangeBox: InventorBoxSummary | null;
};

export type DesktopUiRectangleSummary = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type DesktopUiWindowSummary = {
  title: string | null;
  className: string | null;
  automationId: string | null;
  processId: number;
  processName: string | null;
  nativeWindowHandle: number | null;
  controlType: string | null;
  isEnabled: boolean;
  isOffscreen: boolean;
  boundingRectangle: DesktopUiRectangleSummary | null;
};

export type DesktopUiElementSummary = {
  index: number;
  name: string | null;
  automationId: string | null;
  className: string | null;
  controlType: string | null;
  processId: number;
  processName: string | null;
  nativeWindowHandle: number | null;
  isEnabled: boolean;
  isOffscreen: boolean;
  boundingRectangle: DesktopUiRectangleSummary | null;
  canInvoke: boolean;
  canSetValue: boolean;
  value: string | null;
};

export type DesktopUiWindowLocator = {
  title?: string;
  processName?: string;
  nativeWindowHandle?: number;
};

export type DesktopUiElementLocator = DesktopUiWindowLocator & {
  elementIndex?: number;
  automationId?: string;
  name?: string;
  className?: string;
  controlType?: string;
  visibleOnly?: boolean;
};

export type Inventor3dFinditUiResultSummary = {
  uiElementIndex: number;
  title: string;
  className: string | null;
  controlType: string | null;
};

export type Inventor3dFinditUiSpecSummary = {
  label: string;
  value: string;
  labelUiElementIndex: number;
  valueUiElementIndex: number;
  visible: boolean;
};

export type Inventor3dFinditUiLinkSummary = {
  uiElementIndex: number;
  title: string;
  url: string | null;
  className: string | null;
  controlType: string | null;
  visible: boolean;
};

export type Inventor3dFinditUiActionKind = "download" | "send_to_cad" | "login" | "open" | "unknown";

export type Inventor3dFinditUiActionSummary = {
  uiElementIndex: number;
  label: string | null;
  actionKind: Inventor3dFinditUiActionKind;
  className: string | null;
  controlType: string | null;
  value: string | null;
  enabled: boolean;
  visible: boolean;
};

export type Inventor3dFinditUiPageSummary = {
  window: DesktopUiWindowSummary;
  pageTitle: string | null;
  pageUrl: string | null;
  loginRequired: boolean;
  specs: Inventor3dFinditUiSpecSummary[];
  referenceLinks: Inventor3dFinditUiLinkSummary[];
  visibleActions: Inventor3dFinditUiActionSummary[];
};

export type Inventor3dFinditCadFlowFileSummary = {
  path: string;
  name: string;
  extension: string;
  length: number;
  lastWriteTimeUtc: string;
};

export type Inventor3dFinditCadFlowStepSummary = {
  window: DesktopUiWindowSummary;
  element: DesktopUiElementSummary;
  reason: string;
};

export type Inventor3dFinditCadFlowSummary = {
  completed: boolean;
  status: string;
  preferredFormat: string | null;
  downloadDirectory: string;
  inventorDocumentDetected: boolean;
  observedWindows: DesktopUiWindowSummary[];
  invokedSteps: Inventor3dFinditCadFlowStepSummary[];
  downloadedFiles: Inventor3dFinditCadFlowFileSummary[];
};

export type InventorBodyEdgeSummary = {
  index: number;
  geometryType: number;
  geometryTypeName: string | null;
  startPointCm: [number, number, number];
  endPointCm: [number, number, number];
};

export type InventorCylinderGeometrySummary = {
  basePointCm: [number, number, number];
  axisVector: [number, number, number];
  radiusCm: number;
};

export type InventorSurfaceBodySummary = {
  index: number;
  faceCount: number;
  edgeCount: number;
  vertexCount: number;
  volumeCm3: number | null;
};

export type InventorOccurrenceFaceSummary = {
  index: number;
  surfaceType: number;
  surfaceTypeName: string | null;
  area: number;
  normal: [number, number, number] | null;
  cylinder: InventorCylinderGeometrySummary | null;
};

export type InventorBodyFaceSummary = {
  index: number;
  surfaceType: number;
  surfaceTypeName: string | null;
  area: number;
  normal: [number, number, number] | null;
  cylinder: InventorCylinderGeometrySummary | null;
};

export type InventorWorkPlaneSummary = {
  name: string;
  creationMethod: string;
  referenceNames: string[];
  basePlaneName: string | null;
  offset: string | null;
};

export type InventorWorkPointSummary = {
  name: string;
  locationCm: [number, number, number];
};

export type InventorWorkAxisSummary = {
  name: string;
  pointOneName: string;
  pointTwoName: string;
  createdWorkPoints: string[];
};

export type InventorHoleFeatureSummary = {
  name: string;
  holeCount: number;
  diameter: string;
  depth: string;
  direction: string;
};

export type InventorDraftFeatureSummary = {
  name: string;
  bodyIndex: number;
  faceCount: number;
  fixedPlaneName: string;
  angle: string;
  directionReversed: boolean;
};

export type InventorEdgeFeatureSummary = {
  name: string;
  edgeCount: number;
  size: string;
};

export type InventorPatternFeatureSummary = {
  name: string;
  featureCount: number;
  xCount: number;
  xSpacing: string;
  yCount: number;
  ySpacing: string | null;
  computeType?: InventorPatternComputeType | null;
};

export type InventorCircularPatternFeatureSummary = {
  name: string;
  featureCount: number;
  count: number;
  angle: string;
  axis: string;
  fitWithinAngle: boolean;
  computeType?: InventorPatternComputeType | null;
};

export type InventorConstraintSummary = {
  name: string;
  constraintType: string;
  occurrenceOne: string;
  faceIndexOne: number;
  occurrenceTwo: string;
  faceIndexTwo: number;
  offset: string;
};

export type InventorInsertConstraintSummary = {
  name: string;
  constraintType: "insert";
  occurrenceOne: string;
  bodyIndexOne: number;
  edgeIndexOne: number;
  occurrenceTwo: string;
  bodyIndexTwo: number;
  edgeIndexTwo: number;
  offset: string;
  axesOpposed: boolean;
};

export type InventorAngleConstraintSummary = {
  name: string;
  constraintType: "angle";
  occurrenceOne: string;
  bodyIndexOne: number;
  faceIndexOne: number;
  occurrenceTwo: string;
  bodyIndexTwo: number;
  faceIndexTwo: number;
  angle: string;
  solutionType: "directed" | "undirected" | "reference_vector" | string;
};

export type InventorTangentConstraintSummary = {
  name: string;
  constraintType: "tangent";
  entityOneType: "face" | "edge";
  occurrenceOne: string;
  bodyIndexOne: number;
  entityOneIndex: number;
  occurrenceTwo: string;
  bodyIndexTwo: number;
  edgeIndexTwo: number;
  insideTangency: boolean;
  offset: string;
};

export type InventorPartInspection = {
  workPlanes: { name: string }[];
  workAxes: { name: string }[];
  workPoints: { name: string }[];
  sketches: InventorSketchSummary[];
  extrusions: { name: string }[];
  revolutions: { name: string }[];
  sweeps: { name: string }[];
  lofts: { name: string }[];
  ribs: { name: string }[];
  holes: { name: string }[];
  drafts: { name: string }[];
  shells: { name: string }[];
  fillets: { name: string }[];
  chamfers: { name: string }[];
  mirrors: { name: string }[];
  combines: { name: string }[];
  splits: { name: string }[];
  coils: { name: string }[];
  rectangularPatterns: { name: string }[];
  circularPatterns: { name: string }[];
  surfaceBodiesCount: number;
  userParameters: InventorUserParameter[];
};

export type InventorAssemblyInspection = {
  occurrences: InventorOccurrenceSummary[];
};

export type InventorDrawingInspection = {
  sheets: {
    name: string;
    size: string;
    drawingViews: {
      name: string;
      scaleString: string;
    }[];
  }[];
};

export type InventorPlanarSketchInput = {
  sketchName?: string;
  plane?: InventorSketchPlane;
  workPlaneName?: string;
  units?: InventorLengthUnits;
  entities: InventorSketchEntity[];
};

export type InventorSketchEntitiesAppendInput = {
  sketchName: string;
  units?: InventorLengthUnits;
  entities: InventorSketchEntity[];
};

export type InventorSketchRenameInput = {
  sketchName: string;
  newName: string;
};

export type InventorSketchEntityDeleteInput = {
  sketchName: string;
  lineIndices?: number[];
  circleIndices?: number[];
  arcIndices?: number[];
  pointIndices?: number[];
  ellipseIndices?: number[];
  ellipticalArcIndices?: number[];
  splineIndices?: number[];
  controlPointSplineIndices?: number[];
  textBoxIndices?: number[];
  sketchImageIndices?: number[];
};

export type InventorSketchLineEditInput = {
  sketchName: string;
  lineIndex: number;
  start?: [number, number];
  end?: [number, number];
  units?: InventorLengthUnits;
  construction?: boolean;
};

export type InventorSketchCircleEditInput = {
  sketchName: string;
  circleIndex: number;
  center?: [number, number];
  radius?: number;
  units?: InventorLengthUnits;
  construction?: boolean;
};

export type InventorSketchArcEditInput = {
  sketchName: string;
  arcIndex: number;
  center?: [number, number];
  start?: [number, number];
  end?: [number, number];
  units?: InventorLengthUnits;
  construction?: boolean;
};

export type InventorSketchPointEditInput = {
  sketchName: string;
  pointIndex: number;
  point?: [number, number];
  units?: InventorLengthUnits;
  holeCenter?: boolean;
};

export type InventorSketchEllipseEditInput = {
  sketchName: string;
  ellipseIndex: number;
  center?: [number, number];
  majorRadius?: number;
  minorRadius?: number;
  units?: InventorLengthUnits;
  construction?: boolean;
};

export type InventorSketchEllipticalArcEditInput = {
  sketchName: string;
  ellipticalArcIndex: number;
  center?: [number, number];
  majorRadius?: number;
  minorRadius?: number;
  units?: InventorLengthUnits;
  construction?: boolean;
};

export type InventorSketchSplineEditInput = {
  sketchName: string;
  splineIndex: number;
  construction?: boolean;
  closed?: boolean;
  tension?: number;
};

export type InventorSketchControlPointSplineEditInput = {
  sketchName: string;
  controlPointSplineIndex: number;
  construction?: boolean;
};

export type InventorSketchTextBoxEditInput = {
  sketchName: string;
  textBoxIndex: number;
  text?: string;
  formattedText?: string;
  origin?: [number, number];
  width?: number;
  height?: number;
  units?: InventorLengthUnits;
  showBoundaries?: boolean;
};

export type InventorSketchImageEditInput = {
  sketchName: string;
  sketchImageIndex: number;
  position?: [number, number];
  width?: number;
  height?: number;
  units?: InventorLengthUnits;
  visible?: boolean;
  transparent?: boolean;
  name?: string;
};

export type InventorSketchPointReference = {
  entityType: "line" | "circle" | "arc" | "point";
  entityIndex: number;
  pointRole: "start" | "end" | "center" | "point";
};

export type InventorSketchEntityReference = {
  entityType: "line" | "circle" | "arc" | "point";
  entityIndex: number;
};

export type InventorSketchMoveInput = {
  sketchName: string;
  entities: InventorSketchEntityReference[];
  vector: [number, number];
  units?: InventorLengthUnits;
  copy?: boolean;
};

export type InventorSketchRotateInput = {
  sketchName: string;
  entities: InventorSketchEntityReference[];
  center: [number, number];
  angleDegrees: number;
  units?: InventorLengthUnits;
  copy?: boolean;
};

export type InventorSketchOffsetInput = {
  sketchName: string;
  entities: InventorSketchEntityReference[];
  distance: number;
  units?: InventorLengthUnits;
  naturalOffsetDirection?: boolean;
  includeConnectedEntities?: boolean;
  createOffsetConstraints?: boolean;
};

export type InventorSketchFilletInput = {
  sketchName: string;
  lineIndexOne: number;
  lineIndexTwo: number;
  nearPointOne: [number, number];
  nearPointTwo: [number, number];
  radius: number;
  units?: InventorLengthUnits;
};

export type InventorSketchTransformSummary = {
  affectedEntityCount: number;
  createdEntityCount: number;
  copy: boolean;
};

export type InventorSketchOffsetSummary = {
  affectedEntityCount: number;
  createdEntityCount: number;
  distanceCm: number;
  naturalOffsetDirection: boolean;
  includeConnectedEntities: boolean;
  createOffsetConstraints: boolean;
};

export type InventorSketchOffsetByPointInput = {
  sketchName: string;
  entities: InventorSketchEntityReference[];
  offsetPoint: [number, number];
  units?: InventorLengthUnits;
  includeConnectedEntities?: boolean;
  createOffsetConstraints?: boolean;
};

export type InventorSketchOffsetByPointSummary = {
  affectedEntityCount: number;
  createdEntityCount: number;
  offsetPointCm: [number, number];
  includeConnectedEntities: boolean;
  createOffsetConstraints: boolean;
};

export type InventorSketchRectangularPatternInput = {
  sketchName: string;
  entities: InventorSketchEntityReference[];
  xDirectionEntity: InventorSketchEntityReference;
  xCount: number;
  xSpacing: number;
  yDirectionEntity?: InventorSketchEntityReference;
  yCount?: number;
  ySpacing?: number;
  units?: InventorLengthUnits;
  naturalXDirection?: boolean;
  xDirectionSymmetric?: boolean;
  naturalYDirection?: boolean;
  yDirectionSymmetric?: boolean;
  associative?: boolean;
  fitted?: boolean;
};

export type InventorSketchRectangularPatternEditInput = {
  sketchName: string;
  patternIndex: number;
  xCount?: number;
  xSpacing?: number;
  yCount?: number;
  ySpacing?: number;
  units?: InventorLengthUnits;
  naturalXDirection?: boolean;
  xDirectionSymmetric?: boolean;
  naturalYDirection?: boolean;
  yDirectionSymmetric?: boolean;
  associative?: boolean;
  fitted?: boolean;
};

export type InventorSketchCircularPatternInput = {
  sketchName: string;
  entities: InventorSketchEntityReference[];
  axisEntity: InventorSketchEntityReference;
  count: number;
  angleDegrees?: number;
  naturalAxisDirection?: boolean;
  symmetric?: boolean;
  associative?: boolean;
  fitted?: boolean;
};

export type InventorSketchCircularPatternEditInput = {
  sketchName: string;
  patternIndex: number;
  count?: number;
  angleDegrees?: number;
  naturalAxisDirection?: boolean;
  symmetric?: boolean;
  associative?: boolean;
  fitted?: boolean;
};

export type InventorSketchLineConstraintInput = {
  sketchName: string;
  constraintType: "horizontal" | "vertical" | "parallel" | "perpendicular" | "collinear";
  lineIndex?: number;
  lineIndexOne?: number;
  lineIndexTwo?: number;
};

export type InventorSketchEqualLengthConstraintInput = {
  sketchName: string;
  lineIndexOne: number;
  lineIndexTwo: number;
};

export type InventorSketchSymmetryConstraintInput = {
  sketchName: string;
  lineIndexOne: number;
  lineIndexTwo: number;
  symmetryLineIndex: number;
};

export type InventorSketchCoincidentConstraintInput = {
  sketchName: string;
  pointOne: InventorSketchPointReference;
  pointTwo: InventorSketchPointReference;
};

export type InventorSketchTangentConstraintInput = {
  sketchName: string;
  entityOne: InventorSketchEntityReference;
  entityTwo: InventorSketchEntityReference;
};

export type InventorSketchCirclePairConstraintInput = {
  sketchName: string;
  circleIndexOne: number;
  circleIndexTwo: number;
};

export type InventorSketchMidpointConstraintInput = {
  sketchName: string;
  point: InventorSketchPointReference;
  lineIndex: number;
};

export type InventorSketchPointConstraintInput = {
  sketchName: string;
  constraintType: "horizontal_align" | "vertical_align";
  pointOne: InventorSketchPointReference;
  pointTwo: InventorSketchPointReference;
};

export type InventorSketchGroundConstraintInput = {
  sketchName: string;
  entity: InventorSketchEntityReference;
};

export type InventorSketchMidpointToArcConstraintInput = {
  sketchName: string;
  point: InventorSketchPointReference;
  arcIndex: number;
};

export type InventorSketchSmoothConstraintInput = {
  sketchName: string;
  entityOne: InventorSketchEntityReference;
  entityTwo: InventorSketchEntityReference;
  proximityPoint: [number, number];
  units?: InventorLengthUnits;
};

export type InventorSketchDimensionInput =
  | {
      type: "two_point_distance";
      sketchName: string;
      pointOne: InventorSketchPointReference;
      pointTwo: InventorSketchPointReference;
      orientation?: "aligned" | "horizontal" | "vertical";
      textPoint: [number, number];
      units?: InventorLengthUnits;
      driven?: boolean;
    }
  | {
      type: "three_point_angle";
      sketchName: string;
      pointOne: InventorSketchPointReference;
      pointTwo: InventorSketchPointReference;
      pointThree: InventorSketchPointReference;
      textPoint: [number, number];
      units?: InventorLengthUnits;
      driven?: boolean;
    }
  | {
      type: "circle_radius";
      sketchName: string;
      circleIndex: number;
      textPoint: [number, number];
      units?: InventorLengthUnits;
      driven?: boolean;
    }
  | {
      type: "circle_diameter";
      sketchName: string;
      circleIndex: number;
      textPoint: [number, number];
      units?: InventorLengthUnits;
      driven?: boolean;
    }
  | {
      type: "offset";
      sketchName: string;
      lineIndex: number;
      entity: InventorSketchEntityReference;
      textPoint: [number, number];
      units?: InventorLengthUnits;
      linearDiameter?: boolean;
      driven?: boolean;
    }
  | {
      type: "tangent_distance";
      sketchName: string;
      entityOne: InventorSketchEntityReference;
      entityTwo: InventorSketchEntityReference;
      proximityPointOne: [number, number];
      proximityPointTwo: [number, number];
      textPoint: [number, number];
      units?: InventorLengthUnits;
      linearDiameter?: boolean;
      driven?: boolean;
    };

export type InventorSketchDimensionEditInput = {
  sketchName: string;
  dimensionIndex: number;
  expression?: string;
  driven?: boolean;
  flipDirection?: boolean;
};

export type InventorSlotCreateInput = {
  sketchName: string;
  centerPointIndices: number[];
  widthExpression: string;
  lengthExpression: string;
  directionType?: InventorSlotDirectionType;
  directionEntity?: InventorSketchEntityReference;
  rotationExpression?: string;
  flipRotation?: boolean;
  filletType?: InventorSlotFilletType;
  seatType?: InventorSlotSeatType;
  centerMarksType?: InventorSlotCenterMarksType;
  extentType?: "through_all" | "distance";
  direction?: "positive" | "negative";
  distanceExpression?: string;
  endMillType?: "flat" | "angled";
  bottomTipAngleExpression?: string;
  counterboreWidthExpression?: string;
  counterboreDepthExpression?: string;
  countersinkWidthExpression?: string;
  countersinkAngleExpression?: string;
  spotfaceWidthExpression?: string;
  spotfaceDepthExpression?: string;
  featureName?: string;
};

export type InventorHoleTableInput = {
  viewName: string;
  placementPoint: [number, number];
  positionUnits?: InventorLengthUnits;
  styleName?: string;
  title?: string;
  showTitle?: boolean;
  includeDrilledHoleFeatures?: boolean;
  includeCounterBoreHoleFeatures?: boolean;
  includeCounterSinkHoleFeatures?: boolean;
  includeThreadedHoleFeatures?: boolean;
  includeCircularCuts?: boolean;
  includeCentermarks?: boolean;
  includeRecoveredPunchCenters?: boolean;
};

export type InventorAttachPointCloudInput = {
  pointCloudPath: string;
  scale?: number;
  translation?: [number, number, number];
  units?: InventorLengthUnits;
  visible?: boolean;
  density?: number;
  maximumPointCount?: number;
};

export type InventorSketchConstraintDeleteInput = {
  sketchName: string;
  constraintIndices: number[];
};

export type InventorSketchDimensionDeleteInput = {
  sketchName: string;
  dimensionIndices: number[];
};

export type InventorSketchAngularDimensionInput = {
  sketchName: string;
  lineIndexOne: number;
  lineIndexTwo: number;
  textPoint: [number, number];
  units?: InventorLengthUnits;
  driven?: boolean;
};

export type InventorExtrudeInput = {
  sketchName: string;
  profileIndex?: number;
  distanceExpression: string;
  operation?: InventorFeatureOperation;
  direction?: InventorExtentDirection;
  featureName?: string;
};

export type InventorRevolveInput = {
  sketchName: string;
  profileIndex?: number;
  axis?: InventorRevolveAxis;
  angleExpression?: string;
  operation?: InventorFeatureOperation;
  direction?: Exclude<InventorExtentDirection, "symmetric">;
  featureName?: string;
};

export type InventorDrawingBaseViewInput = {
  modelPath?: string;
  scale?: number;
  orientation?: InventorDrawingViewOrientation;
  style?: InventorDrawingViewStyle;
  position?: [number, number];
  positionUnits?: InventorLengthUnits;
  drawingPath?: string;
};

export type InventorOccurrenceInsertInput = {
  componentPath: string;
  translation?: [number, number, number];
  units?: InventorLengthUnits;
  grounded?: boolean;
};

export type InventorDrilledHolesInput = {
  sketchName?: string;
  plane?: InventorSketchPlane;
  workPlaneName?: string;
  units?: InventorLengthUnits;
  points: [number, number][];
  diameterExpression: string;
  depthExpression: string;
  direction?: Exclude<InventorExtentDirection, "symmetric">;
  featureName?: string;
};

export type InventorEdgeFeatureInput = {
  bodyIndex?: number;
  edgeIndices: number[];
  sizeExpression: string;
  featureName?: string;
};

export type InventorRectangularPatternInput = {
  featureNames: string[];
  xDirection?: InventorRevolveAxis;
  xCount: number;
  xSpacingExpression: string;
  yDirection?: InventorRevolveAxis;
  yCount?: number;
  ySpacingExpression?: string;
  featureName?: string;
};

export type InventorFaceConstraintInput = {
  constraintType: "mate" | "flush";
  occurrenceOne: string;
  bodyIndexOne?: number;
  faceIndexOne: number;
  occurrenceTwo: string;
  bodyIndexTwo?: number;
  faceIndexTwo: number;
  offsetExpression?: string;
};

export type InventorInsertConstraintInput = {
  occurrenceOne: string;
  bodyIndexOne?: number;
  edgeIndexOne: number;
  occurrenceTwo: string;
  bodyIndexTwo?: number;
  edgeIndexTwo: number;
  offsetExpression?: string;
  axesOpposed?: boolean;
};

export type InventorAngleConstraintInput = {
  occurrenceOne: string;
  bodyIndexOne?: number;
  faceIndexOne: number;
  occurrenceTwo: string;
  bodyIndexTwo?: number;
  faceIndexTwo: number;
  angleExpression: string;
  solutionType?: "directed" | "undirected";
};

export type InventorDriveRelationshipInput = {
  relationshipType?: InventorDriveRelationshipType;
  relationshipName: string;
  action?: InventorDriveAction;
  driveType?: InventorDriveTypeLabel;
  startValue?: string;
  endValue?: string;
  incrementType?: InventorDriveIncrementTypeLabel;
  increment?: string;
  collisionDetection?: boolean;
  driveAdaptivity?: boolean;
  pauseDelay?: number;
  repetitionCount?: number;
  repetitionStartEndStart?: boolean;
};

export type InventorAddJointInput = {
  jointType: InventorJointTypeLabel;
  originOne: InventorJointOriginInput;
  originTwo: InventorJointOriginInput;
  flipOriginDirection?: boolean;
  flipAlignmentDirection?: boolean;
  visible?: boolean;
  jointName?: string;
  gapExpression?: string;
  linearPositionExpression?: string;
  angularPositionExpression?: string;
  linearPositionStartLimitExpression?: string;
  linearPositionEndLimitExpression?: string;
  angularPositionStartLimitExpression?: string;
  angularPositionEndLimitExpression?: string;
};

export type InventorEditJointInput = {
  jointName: string;
  newName?: string;
  visible?: boolean;
  suppressed?: boolean;
  locked?: boolean;
  flipOriginDirection?: boolean;
  flipAlignmentDirection?: boolean;
  gapExpression?: string;
  linearPositionExpression?: string;
  angularPositionExpression?: string;
  hasLinearPositionStartLimit?: boolean;
  linearPositionStartLimitExpression?: string;
  hasLinearPositionEndLimit?: boolean;
  linearPositionEndLimitExpression?: string;
  hasAngularPositionLimits?: boolean;
  angularPositionStartLimitExpression?: string;
  angularPositionEndLimitExpression?: string;
};

export type InventorConstraintLimitsInput = {
  constraintName: string;
  minimumEnabled?: boolean;
  minimumExpression?: string;
  maximumEnabled?: boolean;
  maximumExpression?: string;
};

export type InventorMotionSweepInput = {
  relationshipType?: InventorDriveRelationshipType;
  relationshipName: string;
  startValue: string;
  endValue: string;
  stepCount: number;
  driveType?: InventorDriveTypeLabel;
  analyzedOccurrenceNames?: string[];
  clearanceThresholdCm?: number;
  restoreToStart?: boolean;
};

export type InventorTangentConstraintInput = {
  entityOneType?: "face" | "edge";
  occurrenceOne: string;
  bodyIndexOne?: number;
  entityOneIndex: number;
  occurrenceTwo: string;
  bodyIndexTwo?: number;
  edgeIndexTwo: number;
  insideTangency?: boolean;
  offsetExpression?: string;
};

export type InventorThickenInput = {
  bodyIndex?: number;
  faceIndices: number[];
  distanceExpression: string;
  direction?: InventorExtentDirection;
  operation?: InventorFeatureOperation;
  automaticFaceChain?: boolean;
  createVerticalSurfaces?: boolean;
  automaticBlending?: boolean;
  featureName?: string;
};

export type InventorThickenFeatureSummary = {
  name: string;
  faceCount: number;
  distance: string;
  direction: InventorExtentDirection;
  operation: string | null;
  bodyCount: number;
};

export type InventorMoveFaceInput = {
  bodyIndex?: number;
  faceIndices: number[];
  distanceExpression: string;
  directionMode?: "face_normal" | "work_axis";
  direction?: InventorRevolveAxis;
  directionReversed?: boolean;
  featureName?: string;
};

export type InventorMoveFaceFeatureSummary = {
  name: string;
  faceCount: number;
  distance: string;
  directionMode: "face_normal" | "work_axis";
  directionReversed: boolean;
  bodyCount: number;
};

export type InventorKnitInput = {
  bodyIndices: number[];
  maximumTolerance?: number;
  units?: InventorLengthUnits;
  maintainAsSurface?: boolean;
  featureName?: string;
};

export type InventorKnitFeatureSummary = {
  name: string;
  surfaceCount: number;
  maximumToleranceCm: number;
  maintainAsSurface: boolean;
  bodyCount: number;
};

export type InventorDeleteFaceInput = {
  bodyIndex?: number;
  faceIndices: number[];
  heal?: boolean;
  featureName?: string;
};

export type InventorDeleteFaceFeatureSummary = {
  name: string;
  faceCount: number;
  heal: boolean;
  bodyCount: number;
};

export type InventorReplaceFaceReference = {
  bodyIndex?: number;
  faceIndex: number;
};

export type InventorReplaceFaceInput = {
  existingBodyIndex?: number;
  existingFaceIndices: number[];
  replacementFaces: InventorReplaceFaceReference[];
  featureName?: string;
};

export type InventorReplaceFaceFeatureSummary = {
  name: string;
  existingFaceCount: number;
  replacementFaceCount: number;
  bodyCount: number;
};

export type InventorWorkPlaneOffsetInput = {
  plane?: InventorSketchPlane;
  workPlaneName?: string;
  offsetExpression: string;
  featureName?: string;
};

export type InventorWorkPlaneThreePointsInput = {
  pointOne: [number, number, number];
  pointTwo: [number, number, number];
  pointThree: [number, number, number];
  units?: InventorLengthUnits;
  construction?: boolean;
  featureName?: string;
};

export type InventorWorkPlaneTwoPlanesInput = {
  planeOne?: InventorSketchPlane;
  workPlaneOneName?: string;
  planeTwo?: InventorSketchPlane;
  workPlaneTwoName?: string;
  construction?: boolean;
  featureName?: string;
};

export type InventorWorkPlanePlanePointInput = {
  plane?: InventorSketchPlane;
  workPlaneName?: string;
  point?: [number, number, number];
  workPointName?: string;
  units?: InventorLengthUnits;
  construction?: boolean;
  featureName?: string;
};

export type InventorWorkPointInput = {
  location: [number, number, number];
  units?: InventorLengthUnits;
  pointName?: string;
};

export type InventorWorkAxisInput = {
  pointOne?: [number, number, number];
  pointTwo?: [number, number, number];
  pointOneWorkPointName?: string;
  pointTwoWorkPointName?: string;
  units?: InventorLengthUnits;
  axisName?: string;
};

export type InventorNamedEntityDeleteInput = {
  name: string;
};

export type InventorShellDirection = "inside" | "outside" | "both";

export type InventorShellInput = {
  bodyIndex?: number;
  removeFaceIndices?: number[];
  thicknessExpression: string;
  direction?: InventorShellDirection;
  featureName?: string;
};

export type InventorShellFeatureSummary = {
  name: string;
  bodyIndex: number;
  removeFaceCount: number;
  thickness: string;
  direction: InventorShellDirection;
};

export type InventorRevolveEditInput = {
  featureName: string;
  angleExpression: string;
  operation?: InventorFeatureOperation;
  direction?: Exclude<InventorExtentDirection, "symmetric">;
};

export type InventorShellEditInput = {
  featureName: string;
  thicknessExpression: string;
  direction?: InventorShellDirection;
};

export type InventorFaceDraftEditInput = {
  featureName: string;
  draftAngleExpression: string;
  directionReversed?: boolean;
};

export type InventorRectangularPatternEditInput = {
  featureName: string;
  xCount: number;
  xSpacingExpression: string;
  yCount?: number;
  ySpacingExpression?: string;
  computeType?: InventorPatternComputeType;
};

export type InventorCircularPatternEditInput = {
  featureName: string;
  count: number;
  angleExpression?: string;
  fitWithinAngle?: boolean;
  computeType?: InventorPatternComputeType;
};

export type InventorMirrorEditInput = {
  featureName: string;
  plane?: InventorSketchPlane;
  workPlaneName?: string;
  computeType?: InventorPatternComputeType;
  operation?: InventorFeatureOperation;
  removeOriginal?: boolean;
};

export type InventorFaceDraftInput = {
  bodyIndex?: number;
  faceIndices: number[];
  plane?: InventorSketchPlane;
  workPlaneName?: string;
  draftAngleExpression: string;
  directionReversed?: boolean;
  featureName?: string;
};

export type InventorMirrorFeaturesInput = {
  featureNames: string[];
  plane?: InventorSketchPlane;
  workPlaneName?: string;
  computeType?: InventorPatternComputeType;
  operation?: InventorFeatureOperation;
  removeOriginal?: boolean;
  featureName?: string;
};

export type InventorMirrorFeatureSummary = {
  name: string;
  featureCount: number;
  mirrorPlaneName: string;
  computeType: InventorPatternComputeType;
  operation: InventorFeatureOperation;
  removeOriginal: boolean;
};

export type InventorCombineBodiesInput = {
  baseBodyIndex: number;
  toolBodyIndices: number[];
  operation: Exclude<InventorFeatureOperation, "new_body">;
  keepToolBodies?: boolean;
  featureName?: string;
};

export type InventorCombineFeatureSummary = {
  name: string;
  baseBodyIndex: number;
  toolBodyCount: number;
  operation: Exclude<InventorFeatureOperation, "new_body">;
  keepToolBodies: boolean;
  bodyCount: number;
};

export type InventorSplitBodyInput = {
  bodyIndex?: number;
  plane?: InventorSketchPlane;
  workPlaneName?: string;
  featureName?: string;
};

export type InventorSplitFeatureSummary = {
  name: string;
  bodyIndex: number;
  splitPlaneName: string;
  bodyCount: number;
};

export type InventorCoilInput = {
  sketchName: string;
  profileIndex?: number;
  axis?: InventorRevolveAxis;
  revolutionsExpression: string;
  heightExpression: string;
  operation?: Exclude<InventorFeatureOperation, "new_body">;
  clockwiseRotation?: boolean;
  axisDirectionReversed?: boolean;
  taperAngleExpression?: string;
  featureName?: string;
};

export type InventorFeatureRenameInput = {
  featureName: string;
  newName: string;
};

export type InventorFeatureSuppressInput = {
  featureName: string;
  suppressed: boolean;
};

export type InventorFeatureDeleteInput = {
  featureName: string;
};

export type InventorExtrudeEditInput = {
  featureName: string;
  distanceExpression: string;
  direction?: InventorExtentDirection;
  operation?: InventorFeatureOperation;
};

export type InventorCoilFeatureSummary = {
  name: string;
  sketchName: string;
  profileIndex: number;
  axis: string;
  revolutions: string;
  height: string;
  operation: Exclude<InventorFeatureOperation, "new_body">;
  bodyCount: number;
};

export type InventorPartFeatureListEntry = {
  name: string;
  featureType: string;
  suppressed: boolean;
  operation: string | null;
  bodyCount: number | null;
};

export type InventorCircularPatternInput = {
  featureNames: string[];
  axis?: InventorRevolveAxis;
  count: number;
  angleExpression?: string;
  fitWithinAngle?: boolean;
  featureName?: string;
};

export type InventorSweepInput = {
  profileSketchName: string;
  profileIndex?: number;
  pathSketchName: string;
  pathEntityIndex?: number;
  operation?: InventorFeatureOperation;
  featureName?: string;
};

export type InventorSweepFeatureSummary = {
  name: string;
  operation: string;
  profileSketchName: string;
  profileIndex: number;
  pathSketchName: string;
  pathEntityIndex: number;
  bodyCount: number;
};

export type InventorSweepEditInput = {
  featureName: string;
  profileSketchName?: string;
  profileIndex?: number;
  pathSketchName?: string;
  pathEntityIndex?: number;
};

export type Inventor3dSketchType = "planar" | "3d";
export type InventorLoftProfileMode = "auto" | "solid" | "surface";

export type InventorLoftReferenceInput = {
  sketchName: string;
  sketchType?: Inventor3dSketchType;
  profileIndex?: number;
};

export type InventorLoftInput = {
  sectionSketchNames?: string[];
  profileIndices?: number[];
  sectionReferences?: InventorLoftReferenceInput[];
  sectionProfileMode?: InventorLoftProfileMode;
  guideRails?: InventorLoftReferenceInput[];
  operation?: InventorFeatureOperation;
  featureName?: string;
};

export type InventorLoftFeatureSummary = {
  name: string;
  operation: string;
  sectionCount: number;
  sectionSketchNames: string[];
  sectionSketchTypes: Inventor3dSketchType[];
  sectionProfileIndices: number[];
  guideRailCount: number;
  guideRailSketchNames: string[];
  guideRailProfileIndices: number[];
  bodyCount: number;
};

export type InventorLoftEditInput = {
  featureName: string;
  sectionSketchNames?: string[];
  profileIndices?: number[];
  sectionReferences?: InventorLoftReferenceInput[];
  sectionProfileMode?: InventorLoftProfileMode;
  guideRails?: InventorLoftReferenceInput[];
  operation?: InventorFeatureOperation;
};

export type Inventor3dSketchSummary = {
  name: string;
  entityCount: number;
  profileCount: number;
  lineCount: number;
  splineCount: number;
  controlPointSplineCount: number;
  fixedSplineCount: number;
  intersectionCurveCount: number;
};

export type Inventor3dSketchProfilePathSummary = {
  index: number;
  closed: boolean;
  entityCount: number;
};

export type Inventor3dSketchProfileSummary = {
  index: number;
  pathCount: number;
  closedPathCount: number;
  openPathCount: number;
  allPathsClosed: boolean;
  wireCount: number;
  paths: Inventor3dSketchProfilePathSummary[];
};

export type Inventor3dSketchIntersectionCurveSummary = {
  index: number;
  name: string | null;
  sketchEntityCount: number;
};

export type Inventor3dIntersectionCurveInput = {
  bodyIndex?: number;
  plane?: InventorSketchPlane;
  workPlaneName?: string;
  sketchName?: string;
  createProfile?: boolean;
  profileMode?: InventorLoftProfileMode;
};

export type Inventor3dIntersectionCurveSummary = {
  document: InventorDocumentSummary;
  sketch: Inventor3dSketchSummary;
  bodyIndex: number;
  workPlaneName: string;
  createdProfile: boolean;
  profiles: Inventor3dSketchProfileSummary[];
  intersectionCurves: Inventor3dSketchIntersectionCurveSummary[];
};

export type InventorProjectedCutSectionInput = {
  plane?: InventorSketchPlane;
  workPlaneName?: string;
  sketchName?: string;
};

export type InventorProjectedCutLoopSketchSummary = {
  pathIndex: number;
  sketchName: string;
  profileIndex: number;
  entityCount: number;
  areaCm2: number | null;
  perimeterCm: number | null;
  centroidCm: [number, number] | null;
};

export type InventorProjectedCutSectionSummary = {
  document: InventorDocumentSummary;
  sketch: InventorSketchSummary;
  workPlaneName: string;
  projectedCutCount: number;
  projectedCutEntityCount: number;
  combinedProfileIndex: number | null;
  loopProfileIndices: number[];
  loopSketches: InventorProjectedCutLoopSketchSummary[];
  profiles: InventorSketchProfileSummary[];
};

export type InventorRibExtentType = "to_next" | "finite";

export type InventorRibInput = {
  sketchName: string;
  entities: InventorSketchEntityReference[];
  thicknessExpression: string;
  isRib?: boolean;
  directionReversed?: boolean;
  thicknessDirection?: Exclude<InventorExtentDirection, "symmetric"> | "symmetric";
  extentType?: InventorRibExtentType;
  extentDistanceExpression?: string;
  extendProfile?: boolean;
  thicknessPlane?: "sketch" | "root";
  featureName?: string;
};

export type InventorRibFeatureSummary = {
  name: string;
  sketchName: string;
  entityCount: number;
  thickness: string;
  isRib: boolean;
  directionReversed: boolean;
  thicknessDirection: InventorExtentDirection;
  extentType: InventorRibExtentType;
  extentDistance: string | null;
  extendProfile: boolean;
  thicknessPlane: "sketch" | "root";
  bodyCount: number;
};

export type InventorProjectedViewInput = {
  parentViewName: string;
  position?: [number, number];
  positionUnits?: InventorLengthUnits;
  style?: InventorDrawingViewStyle;
  drawingPath?: string;
};

export type InventorEnsureDocumentInput = {
  documentType: InventorDocumentType;
  filePath?: string;
  forceNew?: boolean;
};

export type InventorEnsureDocumentSummary = {
  document: InventorDocumentSummary;
  createdDocument: InventorDocumentSummary;
  visible: boolean;
  action: InventorEnsureDocumentAction;
  requestedPath: string | null;
};

export type InventorCloseDocumentInput = {
  documentId?: string;
  saveChanges?: boolean;
};

export type InventorCloseDocumentSummary = {
  closedDocument: InventorDocumentSummary;
  saveChanges: boolean;
  remainingDocumentsCount: number;
  activeDocument: InventorDocumentSummary | null;
};

export type InventorAssemblyConstraintInfo = {
  name: string;
  objectTypeCode: number;
  objectTypeName: string | null;
  constraintType: string;
  occurrenceOne: string | null;
  occurrenceTwo: string | null;
  suppressed: boolean;
  visible: boolean;
  healthStatusCode: number;
  healthStatusName: string | null;
};

export type InventorAssemblyJointInfo = {
  name: string;
  jointTypeCode: number;
  jointTypeName: string | null;
  occurrenceOne: string | null;
  occurrenceTwo: string | null;
  suppressed: boolean;
  visible: boolean;
  locked: boolean;
  healthStatusCode: number;
  healthStatusName: string | null;
};

export type InventorAssemblyRelationshipsSummary = {
  document: InventorDocumentSummary;
  constraints: InventorAssemblyConstraintInfo[];
  joints: InventorAssemblyJointInfo[];
};

export type InventorDriveRelationshipType = "constraint" | "joint";
export type InventorDriveAction =
  | "configure_only"
  | "go_to_start"
  | "go_to_end"
  | "step_forward"
  | "step_reverse"
  | "play_forward"
  | "play_reverse";
export type InventorDriveTypeLabel = "angle" | "angular_position" | "linear_position" | "offset";
export type InventorDriveIncrementTypeLabel = "amount_of_value" | "number_of_steps";

export type InventorDrivenRelationshipInfo = {
  relationshipType: InventorDriveRelationshipType;
  name: string;
  kind: string | null;
  occurrenceOne: string | null;
  occurrenceTwo: string | null;
  suppressed: boolean;
  visible: boolean;
  healthStatusCode: number;
  healthStatusName: string | null;
};

export type InventorDriveSettingsSummary = {
  isInitialized: boolean;
  driveType: InventorDriveTypeLabel | string | null;
  startValue: string | null;
  endValue: string | null;
  incrementType: InventorDriveIncrementTypeLabel | string | null;
  increment: string | null;
  collisionDetection: boolean;
  driveAdaptivity: boolean;
  pauseDelay: number;
  repetitionCount: number;
  repetitionStartEndStart: boolean;
};

export type InventorDriveRelationshipSummary = {
  document: InventorDocumentSummary;
  relationship: InventorDrivenRelationshipInfo;
  driveSettings: InventorDriveSettingsSummary;
  actionPerformed: InventorDriveAction;
};

export type InventorJointTypeLabel = "rigid" | "revolute" | "slider" | "cylindrical" | "planar" | "ball";
export type InventorJointPointIntentLabel =
  | "start"
  | "mid"
  | "end"
  | "center"
  | "axis_start"
  | "axis_mid"
  | "axis_end"
  | "planar_face_center";

export type InventorJointOriginInput = {
  occurrenceName: string;
  bodyIndex?: number;
  entityType: "face" | "edge";
  entityIndex: number;
  pointIntent?: InventorJointPointIntentLabel;
  companionEdgeIndex?: number;
};

export type InventorJointSummary = {
  name: string;
  jointType: InventorJointTypeLabel | string;
  occurrenceOne: string | null;
  occurrenceTwo: string | null;
  visible: boolean;
  suppressed: boolean;
  locked: boolean;
  healthStatusCode: number;
  healthStatusName: string | null;
  flipOriginDirection: boolean;
  flipAlignmentDirection: boolean;
  gap: string | null;
  linearPosition: string | null;
  angularPosition: string | null;
  hasLinearPositionStartLimit: boolean;
  linearPositionStartLimit: string | null;
  hasLinearPositionEndLimit: boolean;
  linearPositionEndLimit: string | null;
  hasAngularPositionLimits: boolean;
  angularPositionStartLimit: string | null;
  angularPositionEndLimit: string | null;
};

export type InventorJointOperationSummary = {
  document: InventorDocumentSummary;
  joint: InventorJointSummary;
};

export type InventorConstraintLimitsSummary = {
  minimumEnabled: boolean;
  minimumExpression: string | null;
  maximumEnabled: boolean;
  maximumExpression: string | null;
};

export type InventorConstraintLimitsConfigurationSummary = {
  document: InventorDocumentSummary;
  constraint: InventorAssemblyConstraintInfo;
  limits: InventorConstraintLimitsSummary;
};

export type InventorMotionSweepStepSummary = {
  stepIndex: number;
  currentValue: string | null;
  interferenceCount: number;
  minimumDistanceCm: number | null;
  minimumDistancePair: [string, string] | null;
  nearMisses: InventorMinimumDistanceSummary[];
};

export type InventorMotionSweepReport = {
  document: InventorDocumentSummary;
  relationship: InventorDrivenRelationshipInfo;
  analyzedOccurrenceNames: string[];
  stepCount: number;
  clearanceThresholdCm: number | null;
  steps: InventorMotionSweepStepSummary[];
  maxInterferenceCount: number;
  minimumDistanceCm: number | null;
  restoredToStart: boolean;
};

export type InventorInterferenceSummary = {
  occurrenceOne: string;
  occurrenceTwo: string;
  volumeCm3: number;
  centroidCm: [number, number, number];
  interferenceBody: InventorSurfaceBodySummary | null;
};

export type InventorInterferenceAnalysisError = {
  occurrenceOne: string | null;
  occurrenceTwo: string | null;
  occurrenceNames: string[];
  stage: "all" | "pair";
  error: string;
};

export type InventorAssemblyInterferenceReport = {
  document: InventorDocumentSummary;
  analyzedOccurrenceNames: string[];
  interferenceAnalysisMethod: "single_set" | "pair_fallback" | "skipped";
  interferenceAnalysisErrors: InventorInterferenceAnalysisError[];
  interferenceCount: number;
  interferences: InventorInterferenceSummary[];
};

export type InventorCaptureViewName =
  | "front"
  | "back"
  | "left"
  | "right"
  | "top"
  | "bottom"
  | "iso_top_right"
  | "iso_top_left";

const FULL_INVENTOR_CAPTURE_VIEWS: InventorCaptureViewName[] = [
  "front",
  "back",
  "left",
  "right",
  "top",
  "bottom",
  "iso_top_right",
  "iso_top_left",
];

export type InventorSectionViewType = "half" | "quarter" | "three_quarter";

export type InventorCaptureViewsInput = {
  outputDir: string;
  views?: InventorCaptureViewName[];
  width?: number;
  height?: number;
  fit?: boolean;
  perspective?: boolean;
};

export type InventorCapturedViewSummary = {
  view: InventorCaptureViewName;
  filePath: string;
  width: number;
  height: number;
};

export type InventorCaptureViewsSummary = {
  document: InventorDocumentSummary;
  outputDir: string;
  width: number;
  height: number;
  fit: boolean;
  perspective: boolean;
  capturedViews: InventorCapturedViewSummary[];
};

export type InventorCaptureSectionViewsInput = {
  outputDir: string;
  sectionType?: InventorSectionViewType;
  plane?: InventorSketchPlane;
  workPlaneName?: string;
  offset?: number;
  offsetUnits?: InventorLengthUnits;
  centerOccurrenceName?: string;
  secondPlane?: InventorSketchPlane;
  secondWorkPlaneName?: string;
  secondOffset?: number;
  secondOffsetUnits?: InventorLengthUnits;
  secondCenterOccurrenceName?: string;
  views?: InventorCaptureViewName[];
  width?: number;
  height?: number;
  fit?: boolean;
  perspective?: boolean;
};

export type InventorCaptureSectionViewsSummary = {
  document: InventorDocumentSummary;
  outputDir: string;
  sectionType: InventorSectionViewType;
  sectionPlaneName: string;
  secondSectionPlaneName: string | null;
  sectionOffsetCm: number | null;
  secondSectionOffsetCm: number | null;
  temporarySectionPlaneNames: string[];
  width: number;
  height: number;
  fit: boolean;
  perspective: boolean;
  capturedViews: InventorCapturedViewSummary[];
};

export type InventorPartBodyDistanceSummary = {
  bodyOneIndex: number;
  bodyTwoIndex: number;
  distanceCm: number | null;
  status: "ok" | "touching_or_overlapping" | "error";
  error: string | null;
};

export type InventorPartBodyValidationSummary = {
  index: number;
  faceCount: number;
  edgeCount: number;
  vertexCount: number;
  volumeCm3: number | null;
  rangeBox: InventorBoxSummary | null;
  preciseRangeBox: InventorBoxSummary | null;
  orientedMinimumRangeBox: InventorOrientedBoxSummary | null;
  volumeRatioToPrimary: number | null;
  distanceToPrimaryCm: number | null;
  distanceToPrimaryStatus: "primary" | "ok" | "touching_or_overlapping" | "error" | null;
  suspiciousReasons: string[];
};

export type InventorPart3dValidationReport = {
  document: InventorDocumentSummary;
  bodyCount: number;
  primaryBodyIndex: number | null;
  floatingBodyIndices: number[];
  suspiciousBodyIndices: number[];
  bodies: InventorPartBodyValidationSummary[];
  bodyDistances: InventorPartBodyDistanceSummary[];
  warnings: string[];
  outputDir: string | null;
  capturedViews: InventorCapturedViewSummary[];
  capturedSectionViews: InventorCapturedViewSummary[];
};

export type InventorPart3dReviewFinding = {
  severity: "info" | "warning" | "critical";
  kind:
    | "multiple_bodies"
    | "floating_body"
    | "small_body"
    | "touching_separate_body"
    | "distance_measure_failed"
    | "visual_review_required"
    | "no_issues_detected";
  bodyIndex: number | null;
  message: string;
  suggestedAction: string | null;
};

export type InventorPart3dReviewReport = {
  document: InventorDocumentSummary;
  summary: string;
  findings: InventorPart3dReviewFinding[];
  recommendedNextSteps: string[];
  validation: InventorPart3dValidationReport;
};

export type InventorPart3dMultimodalFinding = {
  severity: "info" | "warning" | "critical";
  confidence: "low" | "medium" | "high";
  title: string;
  evidence: string;
  recommendation: string | null;
};

export type InventorPart3dMultimodalVisualReview = {
  summary: string;
  overallRisk: "low" | "medium" | "high";
  referenceFit: "high" | "medium" | "low" | "not_provided";
  referenceDeviations: string[];
  implementationGaps: string[];
  visualFindings: InventorPart3dMultimodalFinding[];
  possibleImprovements: string[];
  uncertaintyNotes: string[];
};

export type InventorPart3dMultimodalPreparedImage = {
  kind: "exterior" | "section";
  view: InventorCaptureViewName;
  originalFilePath: string;
  preparedFilePath: string;
  mediaType: string;
  width: number;
  height: number;
};

export type InventorPart3dMultimodalReferenceImage = {
  source: string;
  sourceType: "local_path" | "url";
  originalFilePath: string;
  preparedFilePath: string;
  mediaType: string;
};

export type InventorPart3dMultimodalReviewReport = {
  document: InventorDocumentSummary;
  model: string;
  reviewFocus: string | null;
  outputDir: string;
  preparedImages: InventorPart3dMultimodalPreparedImage[];
  referenceImages: InventorPart3dMultimodalReferenceImage[];
  heuristicReview: InventorPart3dReviewReport;
  multimodalReview: InventorPart3dMultimodalVisualReview;
  combinedRecommendedNextSteps: string[];
  openAiResponseId: string | null;
  usage: OpenAiUsageSummary | null;
};

export type InventorDesignReviewDecision = "ready" | "needs_revision" | "blocked";
export type InventorDesignReviewMultimodalStatus = "used" | "skipped" | "unavailable" | "failed";

export type InventorPartDesignInspectionSnapshot = {
  sketchCount: number;
  featureCount: number;
  surfaceBodiesCount: number;
  userParameterCount: number;
  namedWorkFeatureCount: number;
};

export type InventorPartDesignMultimodalAudit = {
  model: string;
  reviewFocus: string | null;
  preparedImages: InventorPart3dMultimodalPreparedImage[];
  referenceImages: InventorPart3dMultimodalReferenceImage[];
  summary: string;
  overallRisk: "low" | "medium" | "high";
  referenceFit: "high" | "medium" | "low" | "not_provided";
  referenceDeviations: string[];
  implementationGaps: string[];
  visualFindings: InventorPart3dMultimodalFinding[];
  possibleImprovements: string[];
  uncertaintyNotes: string[];
  openAiResponseId: string | null;
  usage: OpenAiUsageSummary | null;
};

export type InventorDesignWithReviewReport = {
  document: InventorDocumentSummary;
  stageDescription: string | null;
  decision: InventorDesignReviewDecision;
  summary: string;
  inspectionSnapshot: InventorPartDesignInspectionSnapshot;
  multimodalStatus: InventorDesignReviewMultimodalStatus;
  multimodalError: string | null;
  blockingReasons: string[];
  cautionReasons: string[];
  recommendedActions: string[];
  heuristicReview: InventorPart3dReviewReport;
  multimodalAudit: InventorPartDesignMultimodalAudit | null;
};

export type InventorAssemblyVisibilityViewSummary = {
  view: InventorCaptureViewName;
  visibleOccurrenceNames: string[];
  hiddenOccurrenceNames: string[];
  visibleCount: number;
  hiddenCount: number;
};

export type InventorAssemblyVisibilityReport = {
  document: InventorDocumentSummary;
  analyzedOccurrenceNames: string[];
  percentageVisible: number;
  compact: boolean;
  fit: boolean;
  perspective: boolean;
  views: InventorAssemblyVisibilityViewSummary[];
  hiddenInAllViews: string[];
};

export type InventorOccurrenceDofSummary = {
  name: string;
  grounded: boolean;
  suppressed: boolean;
  available: boolean;
  translationDegreesCount: number;
  rotationDegreesCount: number;
  translationVectorsCm: [number, number, number][];
  rotationVectorsCm: [number, number, number][];
  dofCenterCm: [number, number, number] | null;
  hasAnyDegreesOfFreedom: boolean;
  error: string | null;
};

export type InventorAssemblyDofReport = {
  document: InventorDocumentSummary;
  analyzedOccurrenceNames: string[];
  occurrences: InventorOccurrenceDofSummary[];
};

export type InventorMinimumDistanceSummary = {
  occurrenceOne: string;
  occurrenceTwo: string;
  distanceCm: number | null;
  status: "ok" | "coincident_or_touching" | "error";
  error: string | null;
};

export type InventorCylindricalFaceReferenceSummary = {
  occurrenceName: string;
  bodyIndex: number;
  faceIndex: number;
  radiusCm: number | null;
  basePointCm: [number, number, number] | null;
  axisVector: [number, number, number] | null;
  surfaceTypeName: string | null;
};

export type InventorCylindricalFitStatus =
  | "fits"
  | "too_tight"
  | "interferes"
  | "not_parallel"
  | "invalid_geometry";

export type InventorCylindricalFitAnalysis = {
  document: InventorDocumentSummary;
  pin: InventorCylindricalFaceReferenceSummary;
  hole: InventorCylindricalFaceReferenceSummary;
  axisAngleDeg: number | null;
  axisOffsetCm: number | null;
  nominalRadialClearanceCm: number | null;
  minimumRadialClearanceCm: number | null;
  nominalDiameterClearanceCm: number | null;
  requiredMinimumRadialClearanceCm: number;
  axisToleranceDeg: number;
  status: InventorCylindricalFitStatus;
  warnings: string[];
};

export type InventorCylindricalFitInput = {
  pinOccurrenceName: string;
  pinFaceIndex: number;
  holeOccurrenceName: string;
  holeFaceIndex: number;
  pinBodyIndex?: number;
  holeBodyIndex?: number;
  minimumRadialClearanceCm?: number;
  axisToleranceDeg?: number;
};

export type InventorAssemblyValidationReport = {
  document: InventorDocumentSummary;
  analyzedOccurrenceNames: string[];
  occurrenceCount: number;
  constraintsCount: number;
  jointsCount: number;
  unhealthyConstraintNames: string[];
  unhealthyJointNames: string[];
  unconstrainedOccurrences: string[];
  floatingOccurrences: string[];
  interferenceAnalysisMethod: "single_set" | "pair_fallback" | "skipped";
  interferenceAnalysisErrors: InventorInterferenceAnalysisError[];
  interferenceCount: number;
  interferences: InventorInterferenceSummary[];
  dofReports: InventorOccurrenceDofSummary[];
  nearMisses: InventorMinimumDistanceSummary[];
  minimumClearanceCm: number | null;
  warnings: string[];
};

type PowerShellRunResult = {
  exitCode: number;
  stdout: string;
  stderr: string;
};

function clipOutput(value: string): string {
  if (value.length <= OUTPUT_LIMIT) {
    return value;
  }

  return `${value.slice(0, OUTPUT_LIMIT)}\n...[output truncated]`;
}

function resolveUserPath(filePath: string): string {
  return path.isAbsolute(filePath) ? filePath : path.resolve(process.cwd(), filePath);
}

function documentTypeValue(documentType: InventorDocumentType): number {
  switch (documentType) {
    case "part":
      return 12290;
    case "assembly":
      return 12291;
    case "drawing":
      return 12292;
  }
}

function extractMarkedJson<T>(stdout: string): T {
  const line = stdout
    .split(/\r?\n/)
    .map((value) => value.trim())
    .reverse()
    .find((value) => value.startsWith(JSON_MARKER));

  if (!line) {
    throw new Error("No pude extraer el resultado estructurado desde PowerShell/Inventor.");
  }

  return JSON.parse(line.slice(JSON_MARKER.length)) as T;
}

async function runPowerShell(script: string, timeoutMs = 120000): Promise<PowerShellRunResult> {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), "mcp-codex-inventor-"));
  const scriptPath = path.join(tempDir, "script.ps1");

  await writeFile(scriptPath, script, "utf8");

  try {
    return await new Promise((resolve, reject) => {
      const child = spawn(
        POWERSHELL,
        ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", scriptPath],
        {
          stdio: ["ignore", "pipe", "pipe"],
          windowsHide: true,
        },
      );

      let stdout = "";
      let stderr = "";
      let timedOut = false;

      const timeout = setTimeout(() => {
        timedOut = true;
        child.kill("SIGTERM");
      }, timeoutMs);

      child.stdout.on("data", (chunk) => {
        stdout += chunk.toString();
      });

      child.stderr.on("data", (chunk) => {
        stderr += chunk.toString();
      });

      child.on("error", (error) => {
        clearTimeout(timeout);
        reject(error);
      });

      child.on("close", (code) => {
        clearTimeout(timeout);

        if (timedOut) {
          reject(new Error("Timeout ejecutando automatizacion de Inventor."));
          return;
        }

        resolve({
          exitCode: code ?? -1,
          stdout: clipOutput(stdout),
          stderr: clipOutput(stderr),
        });
      });
    });
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}

async function runUiAutomationJson<T>(body: string, timeoutMs = 120000): Promise<InventorCommandResult<T>> {
  const script = `
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName UIAutomationClient | Out-Null
Add-Type -AssemblyName UIAutomationTypes | Out-Null
Add-Type -AssemblyName System.Windows.Forms | Out-Null

function Get-NullableString($value) {
  if ($null -eq $value) {
    return $null
  }

  $text = [string]$value
  if ([string]::IsNullOrWhiteSpace($text)) {
    return $null
  }

  return $text
}

function Get-ProcessName([int]$processId) {
  try {
    return [string](Get-Process -Id $processId -ErrorAction Stop).ProcessName
  } catch {
    return $null
  }
}

function Get-DesktopRectSummary($rect) {
  if ($null -eq $rect) {
    return $null
  }

  try {
    if ([bool]$rect.IsEmpty) {
      return $null
    }
  } catch {
  }

  return [ordered]@{
    x = [int][Math]::Round([double]$rect.X)
    y = [int][Math]::Round([double]$rect.Y)
    width = [int][Math]::Round([double]$rect.Width)
    height = [int][Math]::Round([double]$rect.Height)
  }
}

function Get-DesktopWindowSummary($element) {
  if ($null -eq $element) {
    return $null
  }

  return [ordered]@{
    title = Get-NullableString $element.Current.Name
    className = Get-NullableString $element.Current.ClassName
    automationId = Get-NullableString $element.Current.AutomationId
    processId = [int]$element.Current.ProcessId
    processName = Get-ProcessName([int]$element.Current.ProcessId)
    nativeWindowHandle = if ([int]$element.Current.NativeWindowHandle -eq 0) { $null } else { [int]$element.Current.NativeWindowHandle }
    controlType = Get-NullableString $element.Current.ControlType.ProgrammaticName
    isEnabled = [bool]$element.Current.IsEnabled
    isOffscreen = [bool]$element.Current.IsOffscreen
    boundingRectangle = Get-DesktopRectSummary $element.Current.BoundingRectangle
  }
}

function Get-DesktopElementSummary($element, [int]$index) {
  if ($null -eq $element) {
    return $null
  }

  $canInvoke = $false
  $canSetValue = $false
  $value = $null

  try {
    $null = $element.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
    $canInvoke = $true
  } catch {
  }

  try {
    $pattern = $element.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
    $canSetValue = $true
    $value = Get-NullableString $pattern.Current.Value
  } catch {
    $value = $null
  }

  return [ordered]@{
    index = $index
    name = Get-NullableString $element.Current.Name
    automationId = Get-NullableString $element.Current.AutomationId
    className = Get-NullableString $element.Current.ClassName
    controlType = Get-NullableString $element.Current.ControlType.ProgrammaticName
    processId = [int]$element.Current.ProcessId
    processName = Get-ProcessName([int]$element.Current.ProcessId)
    nativeWindowHandle = if ([int]$element.Current.NativeWindowHandle -eq 0) { $null } else { [int]$element.Current.NativeWindowHandle }
    isEnabled = [bool]$element.Current.IsEnabled
    isOffscreen = [bool]$element.Current.IsOffscreen
    boundingRectangle = Get-DesktopRectSummary $element.Current.BoundingRectangle
    canInvoke = $canInvoke
    canSetValue = $canSetValue
    value = $value
  }
}

function Test-DesktopStringMatch([string]$actual, [string]$expected) {
  if ([string]::IsNullOrWhiteSpace($expected)) {
    return $true
  }

  if ([string]::IsNullOrWhiteSpace($actual)) {
    return $false
  }

  return $actual.IndexOf($expected, [System.StringComparison]::OrdinalIgnoreCase) -ge 0
}

function Resolve-DesktopWindow([string]$title, [string]$processName, $nativeWindowHandle) {
  $children = [System.Windows.Automation.AutomationElement]::RootElement.FindAll(
    [System.Windows.Automation.TreeScope]::Children,
    [System.Windows.Automation.Condition]::TrueCondition
  )

  $matches = @()
  for ($i = 0; $i -lt $children.Count; $i++) {
    $candidate = $children.Item($i)

    if (($null -ne $nativeWindowHandle) -and ([int]$candidate.Current.NativeWindowHandle -ne [int]$nativeWindowHandle)) {
      continue
    }

    $candidateTitle = Get-NullableString $candidate.Current.Name
    $candidateProcessName = Get-ProcessName([int]$candidate.Current.ProcessId)

    if (-not (Test-DesktopStringMatch $candidateTitle $title)) {
      continue
    }

    if (-not (Test-DesktopStringMatch $candidateProcessName $processName)) {
      continue
    }

    $matches += $candidate
  }

  if ($matches.Count -eq 0) {
    throw "No encontre una ventana que coincida con title='$title', processName='$processName', nativeWindowHandle='$nativeWindowHandle'."
  }

  if ($matches.Count -eq 1) {
    return $matches[0]
  }

  $exactTitleMatches = @()
  if (-not [string]::IsNullOrWhiteSpace($title)) {
    foreach ($candidate in $matches) {
      $candidateTitle = Get-NullableString $candidate.Current.Name
      if ([string]::Equals($candidateTitle, $title, [System.StringComparison]::OrdinalIgnoreCase)) {
        $exactTitleMatches += $candidate
      }
    }
  }

  if ($exactTitleMatches.Count -eq 1) {
    return $exactTitleMatches[0]
  }

  $windowNames = @($matches | ForEach-Object { Get-NullableString $_.Current.Name })
  throw ("La busqueda de ventana es ambigua. Coincidencias: " + ($windowNames -join ", "))
}

function Resolve-DesktopElement($window, $payload) {
  $all = $window.FindAll(
    [System.Windows.Automation.TreeScope]::Descendants,
    [System.Windows.Automation.Condition]::TrueCondition
  )

  $matches = @()
  for ($i = 0; $i -lt $all.Count; $i++) {
    $candidate = $all.Item($i)
    $summary = Get-DesktopElementSummary $candidate $i

    if (($null -ne $payload.elementIndex) -and ($i -ne [int]$payload.elementIndex)) {
      continue
    }

    if ($payload.visibleOnly -and [bool]$summary.isOffscreen) {
      continue
    }

    if (-not (Test-DesktopStringMatch $summary.automationId $payload.automationId)) {
      continue
    }

    if (-not (Test-DesktopStringMatch $summary.name $payload.name)) {
      continue
    }

    if (-not (Test-DesktopStringMatch $summary.className $payload.className)) {
      continue
    }

    if (-not (Test-DesktopStringMatch $summary.controlType $payload.controlType)) {
      continue
    }

    $matches += [ordered]@{
      element = $candidate
      summary = $summary
    }
  }

  if ($matches.Count -eq 0) {
    throw "No encontre un control que coincida con el locator indicado."
  }

  if (($null -ne $payload.elementIndex) -or ($matches.Count -eq 1)) {
    return $matches[0]
  }

  $matchNames = @($matches | Select-Object -First 5 | ForEach-Object {
    if ($null -ne $_.summary.name) { $_.summary.name }
    elseif ($null -ne $_.summary.automationId) { $_.summary.automationId }
    elseif ($null -ne $_.summary.className) { $_.summary.className }
    else { "index=" + $_.summary.index }
  })

  throw ("El locator del control es ambiguo. Coincidencias: " + ($matchNames -join ", "))
}

function Resolve-DesktopMainWebArea($window, [string]$automationId = 'RootWebArea') {
  $all = $window.FindAll(
    [System.Windows.Automation.TreeScope]::Descendants,
    [System.Windows.Automation.Condition]::TrueCondition
  )

  $matches = @()
  for ($i = 0; $i -lt $all.Count; $i++) {
    $candidate = $all.Item($i)
    $summary = Get-DesktopElementSummary $candidate $i

    if (-not [string]::Equals($summary.automationId, $automationId, [System.StringComparison]::OrdinalIgnoreCase)) {
      continue
    }

    if ($summary.controlType -ne 'ControlType.Document') {
      continue
    }

    $matches += [ordered]@{
      element = $candidate
      summary = $summary
    }
  }

  if ($matches.Count -eq 0) {
    throw "No encontre un area web principal con automationId='$automationId'."
  }

  $visibleMatches = @($matches | Where-Object { -not [bool]$_.summary.isOffscreen })
  if ($visibleMatches.Count -gt 0) {
    $matches = $visibleMatches
  }

  $rankedMatches = @($matches | Sort-Object @{ Expression = {
      if ($null -eq $_.summary.boundingRectangle) {
        return 0
      }

      return ([int]$_.summary.boundingRectangle.width * [int]$_.summary.boundingRectangle.height)
    }; Descending = $true }, @{ Expression = { [int]$_.summary.index }; Descending = $false })

  return $rankedMatches[0]
}

${body}
`.trim();

  const command = await runPowerShell(script, timeoutMs);

  if (command.exitCode !== 0) {
    throw new Error(command.stderr || command.stdout || "La automatizacion de UI devolvio un error.");
  }

  return {
    stdout: command.stdout,
    stderr: command.stderr,
    result: extractMarkedJson<T>(command.stdout),
  };
}

async function runInventorJson<T>(body: string, timeoutMs = 120000): Promise<InventorCommandResult<T>> {
  const interopPathOverride = INVENTOR_INTEROP_PATH_OVERRIDE.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

  const script = `
$ErrorActionPreference = 'Stop'

$inventorInteropCandidates = @()
$inventorInteropOverride = "${interopPathOverride}"
if ($inventorInteropOverride) {
  $inventorInteropCandidates += $inventorInteropOverride
}

try {
  $activeInventor = [Runtime.InteropServices.Marshal]::GetActiveObject('Inventor.Application')
  if ($activeInventor -and $activeInventor.Path) {
    $inventorInteropCandidates += (Join-Path ([string]$activeInventor.Path) 'Autodesk.Inventor.Interop.dll')
  }
} catch {
}

$autodeskRoot = 'C:\\Program Files\\Autodesk'
if (Test-Path $autodeskRoot) {
  $inventorInteropCandidates += @(
    Get-ChildItem $autodeskRoot -Directory -Filter 'Inventor *' |
      Sort-Object Name -Descending |
      ForEach-Object { Join-Path $_.FullName 'Bin\\Autodesk.Inventor.Interop.dll' }
  )
}

foreach ($inventorInteropPath in @($inventorInteropCandidates | Where-Object { $_ } | Select-Object -Unique)) {
  if (Test-Path $inventorInteropPath) {
    Add-Type -Path $inventorInteropPath | Out-Null
    break
  }
}

function Get-DocumentTypeName([int]$documentType) {
  switch ($documentType) {
    12290 { return 'part' }
    12291 { return 'assembly' }
    12292 { return 'drawing' }
    default { return 'unknown' }
  }
}

function Get-DocumentSummary($doc) {
  if ($null -eq $doc) {
    return $null
  }

  $fullFileName = if ([string]::IsNullOrWhiteSpace($doc.FullFileName)) { $null } else { [string]$doc.FullFileName }
  $documentId = [string]$doc.InternalName

  return [ordered]@{
    documentId = $documentId
    name = [string]$doc.DisplayName
    fullFileName = $fullFileName
    documentType = [int]$doc.DocumentType
    documentTypeName = Get-DocumentTypeName([int]$doc.DocumentType)
    dirty = [bool]$doc.Dirty
    readOnly = [bool]$doc.ReadOnly
  }
}

function Connect-Inventor([bool]$startIfMissing = $true, [bool]$visibleIfStarted = $true) {
  $startedNewSession = $false
  $connectedToActiveSession = $false

  try {
    $app = [Runtime.InteropServices.Marshal]::GetActiveObject('Inventor.Application')
    $connectedToActiveSession = $true
  } catch {
    if (-not $startIfMissing) {
      throw 'Inventor no esta ejecutandose.'
    }

    $app = New-Object -ComObject Inventor.Application
    $app.Visible = $visibleIfStarted
    $startedNewSession = $true
    Start-Sleep -Milliseconds 400
  }

  return [ordered]@{
    app = $app
    startedNewSession = $startedNewSession
    connectedToActiveSession = $connectedToActiveSession
  }
}

function Get-ActiveDocumentRequired($app) {
  if ($app.Documents.Count -eq 0) {
    throw 'No hay un documento activo en Inventor.'
  }

  return $app.ActiveDocument
}

function Get-OpenDocumentByPath($app, [string]$filePath) {
  foreach ($doc in $app.Documents) {
    if (-not [string]::IsNullOrWhiteSpace($doc.FullFileName)) {
      if ([string]::Equals([string]$doc.FullFileName, [string]$filePath, [System.StringComparison]::OrdinalIgnoreCase)) {
        return $doc
      }
    }
  }

  return $null
}

function Get-OpenDocumentById($app, [string]$documentId) {
  if ([string]::IsNullOrWhiteSpace($documentId)) {
    return $null
  }

  foreach ($doc in $app.Documents) {
    try {
      if ([string]::Equals([string]$doc.InternalName, [string]$documentId, [System.StringComparison]::OrdinalIgnoreCase)) {
        return $doc
      }
    } catch {
    }
  }

  return $null
}

function Resolve-UserPath([string]$filePath) {
  if ([string]::IsNullOrWhiteSpace($filePath)) {
    return $filePath
  }

  if ([System.IO.Path]::IsPathRooted($filePath)) {
    return [System.IO.Path]::GetFullPath($filePath)
  }

  return [System.IO.Path]::GetFullPath((Join-Path -Path (Get-Location) -ChildPath $filePath))
}

function Get-PartDocumentRequired($app) {
  $doc = Get-ActiveDocumentRequired $app

  if ([int]$doc.DocumentType -ne 12290) {
    throw 'El documento activo debe ser una pieza (.ipt).'
  }

  return $doc
}

function Ensure-PartDocumentMillimeters($doc) {
  if ([int]$doc.DocumentType -eq 12290) {
    $doc.UnitsOfMeasure.LengthUnits = [Inventor.UnitsTypeEnum]::kMillimeterLengthUnits
  }
}

function Get-AssemblyDocumentRequired($app) {
  $doc = Get-ActiveDocumentRequired $app

  if ([int]$doc.DocumentType -ne 12291) {
    throw 'El documento activo debe ser un ensamblaje (.iam).'
  }

  return $doc
}

function Get-DrawingDocumentRequired($app) {
  $doc = Get-ActiveDocumentRequired $app

  if ([int]$doc.DocumentType -ne 12292) {
    throw 'El documento activo debe ser un plano (.idw/.dwg).'
  }

  return $doc
}

function Get-ModelDocumentRequired($app) {
  $doc = Get-ActiveDocumentRequired $app

  if (([int]$doc.DocumentType -ne 12290) -and ([int]$doc.DocumentType -ne 12291)) {
    throw 'El documento activo debe ser una pieza (.ipt) o ensamblaje (.iam).'
  }

  return $doc
}

function Get-LengthFactorToCm([string]$units) {
  $normalizedUnits = if ([string]::IsNullOrWhiteSpace($units)) { 'mm' } else { $units.ToLowerInvariant() }

  switch ($normalizedUnits) {
    'mm' { return 0.1 }
    'cm' { return 1.0 }
    'm' { return 100.0 }
    'in' { return 2.54 }
    'ft' { return 30.48 }
    default { throw "Unidad no soportada: $units" }
  }
}

function Convert-LengthToCm([double]$value, [string]$units) {
  return [double]$value * (Get-LengthFactorToCm $units)
}

function Convert-PointToCm($app, $point, [string]$units) {
  if ($null -eq $point -or $point.Count -lt 3) {
    throw 'Punto 3D invalido.'
  }

  return $app.TransientGeometry.CreatePoint(
    (Convert-LengthToCm ([double]$point[0]) $units),
    (Convert-LengthToCm ([double]$point[1]) $units),
    (Convert-LengthToCm ([double]$point[2]) $units)
  )
}

function Convert-Point2dToCm($app, $point, [string]$units) {
  if ($null -eq $point -or $point.Count -lt 2) {
    throw 'Punto 2D invalido.'
  }

  return $app.TransientGeometry.CreatePoint2d(
    (Convert-LengthToCm ([double]$point[0]) $units),
    (Convert-LengthToCm ([double]$point[1]) $units)
  )
}

function Convert-VectorToCm($app, $point, [string]$units) {
  if ($null -eq $point -or $point.Count -lt 3) {
    throw 'Vector 3D invalido.'
  }

  return $app.TransientGeometry.CreateVector(
    (Convert-LengthToCm ([double]$point[0]) $units),
    (Convert-LengthToCm ([double]$point[1]) $units),
    (Convert-LengthToCm ([double]$point[2]) $units)
  )
}

function Resolve-WorkPlane($componentDefinition, [string]$plane, [string]$workPlaneName) {
  if (-not [string]::IsNullOrWhiteSpace($workPlaneName)) {
    try {
      return $componentDefinition.WorkPlanes.Item([string]$workPlaneName)
    } catch {
      throw "No existe el work plane '$workPlaneName'."
    }
  }

  $normalizedPlane = if ([string]::IsNullOrWhiteSpace($plane)) { 'xy' } else { $plane.ToLowerInvariant() }

  switch ($normalizedPlane) {
    'yz' { return $componentDefinition.WorkPlanes.Item(1) }
    'xz' { return $componentDefinition.WorkPlanes.Item(2) }
    'xy' { return $componentDefinition.WorkPlanes.Item(3) }
    default { throw "Plano no soportado: $plane" }
  }
}

function Get-OccurrenceCenterCm($occurrence) {
  $box = $null

  try {
    $box = $occurrence.PreciseRangeBox
  } catch {
    try {
      $box = $occurrence.RangeBox
    } catch {
      $box = $null
    }
  }

  if ($null -eq $box) {
    throw "No pude obtener el centro de la ocurrencia '$([string]$occurrence.Name)'."
  }

  return @(
    ([double]$box.MinPoint.X + [double]$box.MaxPoint.X) / 2.0,
    ([double]$box.MinPoint.Y + [double]$box.MaxPoint.Y) / 2.0,
    ([double]$box.MinPoint.Z + [double]$box.MaxPoint.Z) / 2.0
  )
}

function Normalize-VectorComponents($vector) {
  if ($null -eq $vector -or $vector.Count -lt 3) {
    return $null
  }

  $x = [double]$vector[0]
  $y = [double]$vector[1]
  $z = [double]$vector[2]
  $length = [Math]::Sqrt(($x * $x) + ($y * $y) + ($z * $z))

  if ($length -le 0.0) {
    return $null
  }

  return @($x / $length, $y / $length, $z / $length)
}

function Get-VectorDot($a, $b) {
  return ([double]$a[0] * [double]$b[0]) + ([double]$a[1] * [double]$b[1]) + ([double]$a[2] * [double]$b[2])
}

function Get-VectorCross($a, $b) {
  return @(
    ([double]$a[1] * [double]$b[2]) - ([double]$a[2] * [double]$b[1]),
    ([double]$a[2] * [double]$b[0]) - ([double]$a[0] * [double]$b[2]),
    ([double]$a[0] * [double]$b[1]) - ([double]$a[1] * [double]$b[0])
  )
}

function Get-VectorLength($vector) {
  return [Math]::Sqrt(([double]$vector[0] * [double]$vector[0]) + ([double]$vector[1] * [double]$vector[1]) + ([double]$vector[2] * [double]$vector[2]))
}

function Get-PointDelta($fromPoint, $toPoint) {
  return @(
    [double]$toPoint[0] - [double]$fromPoint[0],
    [double]$toPoint[1] - [double]$fromPoint[1],
    [double]$toPoint[2] - [double]$fromPoint[2]
  )
}

function Get-AxisAngleDeg($axisOne, $axisTwo) {
  $unitOne = Normalize-VectorComponents $axisOne
  $unitTwo = Normalize-VectorComponents $axisTwo

  if (($null -eq $unitOne) -or ($null -eq $unitTwo)) {
    return $null
  }

  $dot = [Math]::Abs((Get-VectorDot $unitOne $unitTwo))
  $dot = [Math]::Min(1.0, [Math]::Max(-1.0, $dot))
  return [Math]::Acos($dot) * 180.0 / [Math]::PI
}

function Get-AxisOffsetCm($pointOne, $axisOne, $pointTwo, $axisTwo) {
  $unitOne = Normalize-VectorComponents $axisOne
  $unitTwo = Normalize-VectorComponents $axisTwo

  if (($null -eq $unitOne) -or ($null -eq $unitTwo)) {
    return $null
  }

  $delta = Get-PointDelta $pointOne $pointTwo
  $cross = Get-VectorCross $unitOne $unitTwo
  $crossLength = Get-VectorLength $cross

  if ($crossLength -gt 0.00000001) {
    $crossUnit = @([double]$cross[0] / $crossLength, [double]$cross[1] / $crossLength, [double]$cross[2] / $crossLength)
    return [Math]::Abs((Get-VectorDot $delta $crossUnit))
  }

  $distanceVector = Get-VectorCross $delta $unitOne
  return Get-VectorLength $distanceVector
}

function Get-PlaneSignedOffsetCm($plane, $pointCm) {
  $normal = Normalize-VectorComponents (Get-Vector3Summary $plane.Normal)
  $rootPoint = Get-Point3Summary $plane.RootPoint

  if (($null -eq $normal) -or ($null -eq $rootPoint)) {
    throw 'No pude calcular el offset del plano de seccion.'
  }

  $dx = [double]$pointCm[0] - [double]$rootPoint[0]
  $dy = [double]$pointCm[1] - [double]$rootPoint[1]
  $dz = [double]$pointCm[2] - [double]$rootPoint[2]

  return ($dx * [double]$normal[0]) + ($dy * [double]$normal[1]) + ($dz * [double]$normal[2])
}

function Resolve-SectionWorkPlane($app, $componentDefinition, [string]$plane, [string]$workPlaneName, $offset, [string]$offsetUnits, [string]$centerOccurrenceName) {
  $baseWorkPlane = Resolve-WorkPlane $componentDefinition $plane $workPlaneName
  $offsetCm = $null

  if (-not [string]::IsNullOrWhiteSpace($centerOccurrenceName)) {
    $occurrence = Get-OccurrenceRequired $componentDefinition $centerOccurrenceName
    $centerCm = Get-OccurrenceCenterCm $occurrence
    $offsetCm = Get-PlaneSignedOffsetCm $baseWorkPlane.Plane $centerCm
  }

  if ($null -ne $offset) {
    $units = if ([string]::IsNullOrWhiteSpace($offsetUnits)) { 'mm' } else { $offsetUnits }
    $offsetDeltaCm = Convert-LengthToCm ([double]$offset) $units
    if ($null -eq $offsetCm) {
      $offsetCm = $offsetDeltaCm
    } else {
      $offsetCm = [double]$offsetCm + $offsetDeltaCm
    }
  }

  if ($null -eq $offsetCm) {
    return [ordered]@{
      workPlane = $baseWorkPlane
      offsetCm = $null
      temporary = $false
    }
  }

  $offsetExpression = ([double]$offsetCm).ToString('G17', [System.Globalization.CultureInfo]::InvariantCulture) + ' cm'
  $temporaryWorkPlane = $componentDefinition.WorkPlanes.AddByPlaneAndOffset($baseWorkPlane, $offsetExpression)
  $temporaryWorkPlane.Name = '__mcp_section_plane_' + [Guid]::NewGuid().ToString('N')

  return [ordered]@{
    workPlane = $temporaryWorkPlane
    offsetCm = [double]$offsetCm
    temporary = $true
  }
}

function Resolve-WorkAxis($componentDefinition, [string]$axis) {
  $normalizedAxis = if ([string]::IsNullOrWhiteSpace($axis)) { 'z' } else { $axis.ToLowerInvariant() }

  switch ($normalizedAxis) {
    'x' { return $componentDefinition.WorkAxes.Item(1) }
    'y' { return $componentDefinition.WorkAxes.Item(2) }
    'z' { return $componentDefinition.WorkAxes.Item(3) }
  }

  try {
    return $componentDefinition.WorkAxes.Item([string]$axis)
  } catch {
    throw "No existe el work axis '$axis'."
  }
}

function Resolve-WorkPoint($componentDefinition, [string]$workPointName) {
  try {
    return $componentDefinition.WorkPoints.Item([string]$workPointName)
  } catch {
    throw "No existe el work point '$workPointName'."
  }
}

function Test-IsOriginWorkPlane($componentDefinition, $workPlane) {
  for ($i = 1; $i -le [Math]::Min(3, [int]$componentDefinition.WorkPlanes.Count); $i++) {
    if ($componentDefinition.WorkPlanes.Item($i) -eq $workPlane) {
      return $true
    }
  }

  return $false
}

function Get-WorkPlaneSummary($workPlane, [string]$creationMethod, $referenceNames, [string]$offsetExpression = $null) {
  $references = @()

  if ($null -ne $referenceNames) {
    foreach ($referenceName in $referenceNames) {
      if (-not [string]::IsNullOrWhiteSpace([string]$referenceName)) {
        $references += [string]$referenceName
      }
    }
  }

  return [ordered]@{
    name = [string]$workPlane.Name
    creationMethod = $creationMethod
    referenceNames = $references
    basePlaneName = if ($references.Count -gt 0) { [string]$references[0] } else { $null }
    offset = if ([string]::IsNullOrWhiteSpace($offsetExpression)) { $null } else { [string]$offsetExpression }
  }
}

function Test-IsOriginWorkAxis($componentDefinition, $workAxis) {
  for ($i = 1; $i -le [Math]::Min(3, [int]$componentDefinition.WorkAxes.Count); $i++) {
    if ($componentDefinition.WorkAxes.Item($i) -eq $workAxis) {
      return $true
    }
  }

  return $false
}

function Test-IsOriginWorkPoint($componentDefinition, $workPoint) {
  if ($componentDefinition.WorkPoints.Count -lt 1) {
    return $false
  }

  return ($componentDefinition.WorkPoints.Item(1) -eq $workPoint)
}

function Resolve-FeatureOperation([string]$operation) {
  $normalizedOperation = if ([string]::IsNullOrWhiteSpace($operation)) { 'new_body' } else { $operation.ToLowerInvariant() }

  switch ($normalizedOperation) {
    'join' { return [Inventor.PartFeatureOperationEnum]::kJoinOperation }
    'cut' { return [Inventor.PartFeatureOperationEnum]::kCutOperation }
    'intersect' { return [Inventor.PartFeatureOperationEnum]::kIntersectOperation }
    'new_body' { return [Inventor.PartFeatureOperationEnum]::kNewBodyOperation }
    'surface' { return [Inventor.PartFeatureOperationEnum]::kSurfaceOperation }
    default { throw "Operacion de feature no soportada: $operation" }
  }
}

function Resolve-CombineOperation([string]$operation) {
  $normalizedOperation = if ([string]::IsNullOrWhiteSpace($operation)) { 'join' } else { $operation.ToLowerInvariant() }

  switch ($normalizedOperation) {
    'join' { return [Inventor.PartFeatureOperationEnum]::kJoinOperation }
    'cut' { return [Inventor.PartFeatureOperationEnum]::kCutOperation }
    'intersect' { return [Inventor.PartFeatureOperationEnum]::kIntersectOperation }
    default { throw "Operacion de combine no soportada: $operation" }
  }
}

function Resolve-ShellDirection([string]$direction) {
  $normalizedDirection = if ([string]::IsNullOrWhiteSpace($direction)) { 'inside' } else { $direction.ToLowerInvariant() }

  switch ($normalizedDirection) {
    'inside' { return [Inventor.ShellDirectionEnum]::kInsideShellDirection }
    'outside' { return [Inventor.ShellDirectionEnum]::kOutsideShellDirection }
    'both' { return [Inventor.ShellDirectionEnum]::kBothSidesShellDirection }
    default { throw "Direccion de vaciado no soportada: $direction" }
  }
}

function Resolve-PatternComputeType([string]$computeType) {
  $normalizedComputeType = if ([string]::IsNullOrWhiteSpace($computeType)) { 'identical' } else { $computeType.ToLowerInvariant() }

  switch ($normalizedComputeType) {
    'identical' { return [Inventor.PatternComputeTypeEnum]::kIdenticalCompute }
    'optimized' { return [Inventor.PatternComputeTypeEnum]::kOptimizedCompute }
    'adjust_to_model' { return [Inventor.PatternComputeTypeEnum]::kAdjustToModelCompute }
    default { throw "Pattern compute type no soportado: $computeType" }
  }
}

function Resolve-ExtentDirection([string]$direction) {
  $normalizedDirection = if ([string]::IsNullOrWhiteSpace($direction)) { 'positive' } else { $direction.ToLowerInvariant() }

  switch ($normalizedDirection) {
    'positive' { return [Inventor.PartFeatureExtentDirectionEnum]::kPositiveExtentDirection }
    'negative' { return [Inventor.PartFeatureExtentDirectionEnum]::kNegativeExtentDirection }
    'symmetric' { return [Inventor.PartFeatureExtentDirectionEnum]::kSymmetricExtentDirection }
    default { throw "Direccion de extrusion no soportada: $direction" }
  }
}

function Resolve-DirectionType([string]$directionType) {
  $normalizedDirectionType = if ([string]::IsNullOrWhiteSpace($directionType)) { 'horizontal' } else { $directionType.ToLowerInvariant() }

  switch ($normalizedDirectionType) {
    'horizontal' { return [Inventor.DirectionTypeEnum]::kHorizontalDirection }
    'vertical' { return [Inventor.DirectionTypeEnum]::kVerticalDirection }
    'custom' { return [Inventor.DirectionTypeEnum]::kCustomDirection }
    default { throw "Direction type no soportado para slot: $directionType" }
  }
}

function Resolve-SlotFilletType([string]$filletType) {
  $normalizedFilletType = if ([string]::IsNullOrWhiteSpace($filletType)) { 'fillets' } else { $filletType.ToLowerInvariant() }

  switch ($normalizedFilletType) {
    'fillets' { return [Inventor.SlotFilletTypeEnum]::kFilletsSlotFilletType }
    'sharp_corners' { return [Inventor.SlotFilletTypeEnum]::kSharpCornersSlotFilletType }
    default { throw "Fillet type no soportado para slot: $filletType" }
  }
}

function Resolve-SeatType([string]$seatType) {
  $normalizedSeatType = if ([string]::IsNullOrWhiteSpace($seatType)) { 'none' } else { $seatType.ToLowerInvariant() }

  switch ($normalizedSeatType) {
    'none' { return [Inventor.SeatTypeEnum]::kNoneSeat }
    'counterbore' { return [Inventor.SeatTypeEnum]::kCounterboreSeat }
    'countersink' { return [Inventor.SeatTypeEnum]::kCountersinkSeat }
    'spotface' { return [Inventor.SeatTypeEnum]::kSpotfaceSeat }
    default { throw "Seat type no soportado para slot: $seatType" }
  }
}

function Resolve-ViewOrientation([string]$orientation) {
  $normalizedOrientation = if ([string]::IsNullOrWhiteSpace($orientation)) { 'front' } else { $orientation.ToLowerInvariant() }

  switch ($normalizedOrientation) {
    'front' { return [Inventor.ViewOrientationTypeEnum]::kFrontViewOrientation }
    'top' { return [Inventor.ViewOrientationTypeEnum]::kTopViewOrientation }
    'right' { return [Inventor.ViewOrientationTypeEnum]::kRightViewOrientation }
    'left' { return [Inventor.ViewOrientationTypeEnum]::kLeftViewOrientation }
    'iso_top_right' { return [Inventor.ViewOrientationTypeEnum]::kIsoTopRightViewOrientation }
    'iso_top_left' { return [Inventor.ViewOrientationTypeEnum]::kIsoTopLeftViewOrientation }
    default { throw "Orientacion de vista no soportada: $orientation" }
  }
}

function Resolve-DrawingViewStyle([string]$style) {
  $normalizedStyle = if ([string]::IsNullOrWhiteSpace($style)) { 'hidden_line_removed' } else { $style.ToLowerInvariant() }

  switch ($normalizedStyle) {
    'from_base' { return [Inventor.DrawingViewStyleEnum]::kFromBaseDrawingViewStyle }
    'hidden_line_removed' { return [Inventor.DrawingViewStyleEnum]::kHiddenLineRemovedDrawingViewStyle }
    'hidden_line' { return [Inventor.DrawingViewStyleEnum]::kHiddenLineDrawingViewStyle }
    'shaded' { return [Inventor.DrawingViewStyleEnum]::kShadedDrawingViewStyle }
    'shaded_hidden_line' { return [Inventor.DrawingViewStyleEnum]::kShadedHiddenLineDrawingViewStyle }
    default { throw "Estilo de vista no soportado: $style" }
  }
}

function Get-BodyRequired($componentDefinition, [int]$bodyIndex) {
  if ($componentDefinition.SurfaceBodies.Count -lt $bodyIndex) {
    throw "El body index $bodyIndex no existe."
  }

  return $componentDefinition.SurfaceBodies.Item($bodyIndex)
}

function Get-BodyFaceRequired($componentDefinition, [int]$bodyIndex, [int]$faceIndex) {
  $body = Get-BodyRequired $componentDefinition $bodyIndex

  if ($body.Faces.Count -lt $faceIndex) {
    throw "El body $bodyIndex no tiene la face index $faceIndex."
  }

  return $body.Faces.Item($faceIndex)
}

function Get-OccurrenceRequired($assemblyDefinition, [string]$occurrenceName) {
  foreach ($occurrence in $assemblyDefinition.Occurrences) {
    if ([string]::Equals([string]$occurrence.Name, [string]$occurrenceName, [System.StringComparison]::OrdinalIgnoreCase)) {
      return $occurrence
    }
  }

  throw "No existe la ocurrencia '$occurrenceName'."
}

function Get-OccurrenceFaceRequired($assemblyDefinition, [string]$occurrenceName, [int]$bodyIndex, [int]$faceIndex) {
  $occurrence = Get-OccurrenceRequired $assemblyDefinition $occurrenceName

  if ($occurrence.SurfaceBodies.Count -lt $bodyIndex) {
    throw "La ocurrencia '$occurrenceName' no tiene el body index $bodyIndex."
  }

  $body = $occurrence.SurfaceBodies.Item($bodyIndex)

  if ($body.Faces.Count -lt $faceIndex) {
    throw "La ocurrencia '$occurrenceName' no tiene la face index $faceIndex en el body $bodyIndex."
  }

  return $body.Faces.Item($faceIndex)
}

function Get-OccurrenceEdgeRequired($assemblyDefinition, [string]$occurrenceName, [int]$bodyIndex, [int]$edgeIndex) {
  $occurrence = Get-OccurrenceRequired $assemblyDefinition $occurrenceName

  if ($occurrence.SurfaceBodies.Count -lt $bodyIndex) {
    throw "La ocurrencia '$occurrenceName' no tiene el body index $bodyIndex."
  }

  $body = $occurrence.SurfaceBodies.Item($bodyIndex)

  if ($body.Edges.Count -lt $edgeIndex) {
    throw "La ocurrencia '$occurrenceName' no tiene el edge index $edgeIndex en el body $bodyIndex."
  }

  return $body.Edges.Item($edgeIndex)
}

function Resolve-AssemblyConstraintByName($assemblyDefinition, [string]$constraintName) {
  foreach ($constraint in $assemblyDefinition.Constraints) {
    if ([string]::Equals([string]$constraint.Name, [string]$constraintName, [System.StringComparison]::OrdinalIgnoreCase)) {
      return $constraint
    }
  }

  throw "No existe el constraint '$constraintName' en el ensamblaje activo."
}

function Resolve-AssemblyJointByName($assemblyDefinition, [string]$jointName) {
  foreach ($joint in $assemblyDefinition.Joints) {
    if ([string]::Equals([string]$joint.Name, [string]$jointName, [System.StringComparison]::OrdinalIgnoreCase)) {
      return $joint
    }
  }

  throw "No existe el joint '$jointName' en el ensamblaje activo."
}

function Create-AssemblyJointGeometryIntent($assemblyDefinition, $originPayload) {
  $occurrenceName = [string]$originPayload.occurrenceName
  $bodyIndex = if ($null -eq $originPayload.bodyIndex) { 1 } else { [int]$originPayload.bodyIndex }
  $entityType = [string]$originPayload.entityType
  $entityIndex = [int]$originPayload.entityIndex
  $pointIntentLabel = if ([string]::IsNullOrWhiteSpace($originPayload.pointIntent)) { $null } else { [string]$originPayload.pointIntent }

  switch ($entityType) {
    'edge' {
      $edge = Get-OccurrenceEdgeRequired $assemblyDefinition $occurrenceName $bodyIndex $entityIndex

      if ([string]::IsNullOrWhiteSpace($pointIntentLabel)) {
        $geometryTypeName = Convert-CurveTypeName $edge.GeometryType
        $pointIntentLabel = if (($geometryTypeName -eq 'kCircleCurve') -or ($geometryTypeName -eq 'kCircularArcCurve')) { 'center' } else { 'mid' }
      }

      return $assemblyDefinition.CreateGeometryIntent($edge, (Resolve-PointIntent $pointIntentLabel))
    }
    'face' {
      $face = Get-OccurrenceFaceRequired $assemblyDefinition $occurrenceName $bodyIndex $entityIndex

      if ($null -ne $originPayload.companionEdgeIndex) {
        $companionEdge = Get-OccurrenceEdgeRequired $assemblyDefinition $occurrenceName $bodyIndex ([int]$originPayload.companionEdgeIndex)
        $companionPointIntentLabel = if ([string]::IsNullOrWhiteSpace($pointIntentLabel)) { 'mid' } else { $pointIntentLabel }
        $companionIntent = $assemblyDefinition.CreateGeometryIntent($companionEdge, (Resolve-PointIntent $companionPointIntentLabel))
        return $assemblyDefinition.CreateGeometryIntent($face, $companionIntent)
      }

      if (-not [string]::IsNullOrWhiteSpace($pointIntentLabel)) {
        return $assemblyDefinition.CreateGeometryIntent($face, (Resolve-PointIntent $pointIntentLabel))
      }

      return $assemblyDefinition.CreateGeometryIntent($face)
    }
    default {
      throw "Entity type no soportado para joint origin: $entityType"
    }
  }
}

function Get-DrawingViewRequired($sheet, [string]$viewName) {
  foreach ($view in $sheet.DrawingViews) {
    if ([string]::Equals([string]$view.Name, [string]$viewName, [System.StringComparison]::OrdinalIgnoreCase)) {
      return $view
    }
  }

  throw "No existe la drawing view '$viewName' en la hoja activa."
}

function Resolve-PlanarSketch($componentDefinition, [string]$sketchName) {
  try {
    return $componentDefinition.Sketches.Item([string]$sketchName)
  } catch {
    throw "No existe el sketch '$sketchName'."
  }
}

function New-UniquePlanarSketchName($componentDefinition, [string]$baseName) {
  $candidate = $baseName
  $suffix = 1

  while ($true) {
    try {
      $null = $componentDefinition.Sketches.Item($candidate)
      $suffix++
      $candidate = ([string]$baseName) + "_" + ([string]$suffix)
    } catch {
      return $candidate
    }
  }
}

function Resolve-3dSketch($componentDefinition, [string]$sketchName) {
  try {
    return $componentDefinition.Sketches3D.Item([string]$sketchName)
  } catch {
    throw "No existe el 3D sketch '$sketchName'."
  }
}

function Get-3dSketchIntersectionCurveEntityCount($intersectionCurve) {
  try {
    return [int]$intersectionCurve.SketchEntities.Count
  } catch {
    return 0
  }
}

function Get-3dSketchEntityCount($sketch) {
  $count = 0

  foreach ($collection in @(
    $sketch.SketchLines3D,
    $sketch.SketchSplines3D,
    $sketch.SketchControlPointSplines3D,
    $sketch.SketchFixedSplines3D
  )) {
    if ($null -ne $collection) {
      $count += [int]$collection.Count
    }
  }

  if ($null -ne $sketch.IntersectionCurves) {
    for ($i = 1; $i -le $sketch.IntersectionCurves.Count; $i++) {
      $count += Get-3dSketchIntersectionCurveEntityCount ($sketch.IntersectionCurves.Item($i))
    }
  }

  return $count
}

function Get-3dSketchSummary($sketch) {
  return [ordered]@{
    name = [string]$sketch.Name
    entityCount = Get-3dSketchEntityCount $sketch
    profileCount = if ($null -eq $sketch.Profiles3D) { 0 } else { [int]$sketch.Profiles3D.Count }
    lineCount = if ($null -eq $sketch.SketchLines3D) { 0 } else { [int]$sketch.SketchLines3D.Count }
    splineCount = if ($null -eq $sketch.SketchSplines3D) { 0 } else { [int]$sketch.SketchSplines3D.Count }
    controlPointSplineCount = if ($null -eq $sketch.SketchControlPointSplines3D) { 0 } else { [int]$sketch.SketchControlPointSplines3D.Count }
    fixedSplineCount = if ($null -eq $sketch.SketchFixedSplines3D) { 0 } else { [int]$sketch.SketchFixedSplines3D.Count }
    intersectionCurveCount = if ($null -eq $sketch.IntersectionCurves) { 0 } else { [int]$sketch.IntersectionCurves.Count }
  }
}

function Get-3dSketchProfilePathSummary($profilePath, [int]$index) {
  return [ordered]@{
    index = $index
    closed = [bool]$profilePath.Closed
    entityCount = [int]$profilePath.Count
  }
}

function Get-3dSketchProfileSummary($profile, [int]$index) {
  $paths = @()
  $closedPathCount = 0

  for ($i = 1; $i -le $profile.Count; $i++) {
    $pathSummary = Get-3dSketchProfilePathSummary ($profile.Item($i)) $i
    $paths += $pathSummary

    if ([bool]$pathSummary.closed) {
      $closedPathCount++
    }
  }

  $pathCount = [int]$paths.Count

  return [ordered]@{
    index = $index
    pathCount = $pathCount
    closedPathCount = $closedPathCount
    openPathCount = ($pathCount - $closedPathCount)
    allPathsClosed = ($pathCount -gt 0) -and ($closedPathCount -eq $pathCount)
    wireCount = if ($null -eq $profile.Wires) { 0 } else { [int]$profile.Wires.Count }
    paths = $paths
  }
}

function New-3dSketchProfile($sketch, [string]$sketchName, [string]$profileMode) {
  $mode = if ([string]::IsNullOrWhiteSpace($profileMode)) { 'auto' } else { ([string]$profileMode).ToLowerInvariant() }
  $profile = $null

  if (($mode -eq 'solid') -or ($mode -eq 'auto')) {
    try {
      $profile = $sketch.Profiles3D.AddClosed()
    } catch {
      if ($mode -eq 'solid') {
        throw "No pude generar un profile 3D cerrado desde el 3D sketch '$sketchName'."
      }
    }
  }

  if (($null -eq $profile) -and (($mode -eq 'surface') -or ($mode -eq 'auto'))) {
    try {
      $profile = $sketch.Profiles3D.AddOpen()
    } catch {
      if ($mode -eq 'surface') {
        throw "No pude generar un profile 3D abierto desde el 3D sketch '$sketchName'."
      }
    }
  }

  if ($null -eq $profile) {
    throw "No pude generar un profile 3D utilizable desde el 3D sketch '$sketchName'."
  }

  return $profile
}

function Resolve-PlanarSketchProfile($componentDefinition, [string]$sketchName, [int]$profileIndex, [string]$profileMode) {
  $sketch = Resolve-PlanarSketch $componentDefinition $sketchName

  if ($sketch.Profiles.Count -ge $profileIndex) {
    $profile = $sketch.Profiles.Item($profileIndex)
    return [ordered]@{
      profile = $profile
      sketchName = [string]$sketch.Name
      sketchType = 'planar'
      profileIndex = $profileIndex
      pathCount = [int]$profile.Count
      closedPathCount = $null
      openPathCount = $null
      allPathsClosed = $null
      wireCount = $null
    }
  }

  if ($profileIndex -ne 1) {
    throw "El sketch '$sketchName' no tiene el profile index $profileIndex."
  }

  $mode = if ([string]::IsNullOrWhiteSpace($profileMode)) { 'auto' } else { ([string]$profileMode).ToLowerInvariant() }
  $profile = $null

  if (($mode -eq 'solid') -or ($mode -eq 'auto')) {
    try {
      $profile = $sketch.Profiles.AddForSolid()
    } catch {
      if ($mode -eq 'solid') {
        throw "No pude generar un perfil solido desde el sketch '$sketchName'."
      }
    }
  }

  if (($null -eq $profile) -and (($mode -eq 'surface') -or ($mode -eq 'auto'))) {
    try {
      $profile = $sketch.Profiles.AddForSurface()
    } catch {
      if ($mode -eq 'surface') {
        throw "No pude generar un perfil de superficie desde el sketch '$sketchName'."
      }
    }
  }

  if ($null -eq $profile) {
    throw "No pude generar un perfil utilizable desde el sketch '$sketchName'."
  }

  return [ordered]@{
    profile = $profile
    sketchName = [string]$sketch.Name
    sketchType = 'planar'
    profileIndex = 1
    pathCount = [int]$profile.Count
    closedPathCount = $null
    openPathCount = $null
    allPathsClosed = $null
    wireCount = $null
  }
}

function Resolve-3dSketchProfile($componentDefinition, [string]$sketchName, [int]$profileIndex, [string]$profileMode) {
  $sketch = Resolve-3dSketch $componentDefinition $sketchName
  $mode = if ([string]::IsNullOrWhiteSpace($profileMode)) { 'auto' } else { ([string]$profileMode).ToLowerInvariant() }

  if ($sketch.Profiles3D.Count -ge $profileIndex) {
    $existingProfile = $sketch.Profiles3D.Item($profileIndex)
    $existingSummary = Get-3dSketchProfileSummary $existingProfile $profileIndex

    if (($mode -ne 'solid') -or [bool]$existingSummary.allPathsClosed) {
      return [ordered]@{
        profile = $existingProfile
        sketchName = [string]$sketch.Name
        sketchType = '3d'
        profileIndex = $profileIndex
        pathCount = [int]$existingSummary.pathCount
        closedPathCount = [int]$existingSummary.closedPathCount
        openPathCount = [int]$existingSummary.openPathCount
        allPathsClosed = [bool]$existingSummary.allPathsClosed
        wireCount = [int]$existingSummary.wireCount
      }
    }

    if ($profileIndex -ne 1) {
      throw "El 3D sketch '$sketchName' tiene un profile 3D abierto en el index $profileIndex. Para loft solido necesitas una seccion cerrada."
    }
  }

  if ($profileIndex -ne 1) {
    throw "El 3D sketch '$sketchName' no tiene el profile index $profileIndex."
  }

  $profile = New-3dSketchProfile $sketch $sketchName $mode
  $actualProfileIndex = [int]$sketch.Profiles3D.Count
  $profileSummary = Get-3dSketchProfileSummary $profile $actualProfileIndex

  return [ordered]@{
    profile = $profile
    sketchName = [string]$sketch.Name
    sketchType = '3d'
    profileIndex = $actualProfileIndex
    pathCount = [int]$profileSummary.pathCount
    closedPathCount = [int]$profileSummary.closedPathCount
    openPathCount = [int]$profileSummary.openPathCount
    allPathsClosed = [bool]$profileSummary.allPathsClosed
    wireCount = [int]$profileSummary.wireCount
  }
}

function Resolve-LoftReference($componentDefinition, $reference, [string]$profileMode) {
  $sketchName = [string]$reference.sketchName
  $profileIndex = if ($null -eq $reference.profileIndex) { 1 } else { [int]$reference.profileIndex }
  $sketchType = if ([string]::IsNullOrWhiteSpace([string]$reference.sketchType)) { '' } else { ([string]$reference.sketchType).ToLowerInvariant() }

  switch ($sketchType) {
    'planar' {
      return Resolve-PlanarSketchProfile $componentDefinition $sketchName $profileIndex $profileMode
    }
    '3d' {
      return Resolve-3dSketchProfile $componentDefinition $sketchName $profileIndex $profileMode
    }
    '' {
      try {
        return Resolve-PlanarSketchProfile $componentDefinition $sketchName $profileIndex $profileMode
      } catch {
        return Resolve-3dSketchProfile $componentDefinition $sketchName $profileIndex $profileMode
      }
    }
    default {
      throw "Tipo de sketch no soportado para loft: '$sketchType'. Usa 'planar' o '3d'."
    }
  }
}

function Resolve-LoftSectionProfileMode([string]$sectionProfileMode, [string]$operationLabel) {
  $normalizedMode = if ([string]::IsNullOrWhiteSpace($sectionProfileMode)) { 'auto' } else { $sectionProfileMode.ToLowerInvariant() }
  if ($normalizedMode -ne 'auto') {
    return $normalizedMode
  }

  if ([string]::IsNullOrWhiteSpace($operationLabel)) {
    return 'solid'
  }

  if ($operationLabel.ToLowerInvariant() -eq 'surface') {
    return 'surface'
  }

  return 'solid'
}

function Resolve-PathSketchEntity($sketch, [int]$pathEntityIndex) {
  $collections = @(
    $sketch.SketchLines,
    $sketch.SketchArcs,
    $sketch.SketchSplines,
    $sketch.SketchCircles,
    $sketch.SketchEllipses
  )
  $currentIndex = $pathEntityIndex

  foreach ($collection in $collections) {
    if ($null -eq $collection) {
      continue
    }

    if ($collection.Count -ge $currentIndex) {
      return $collection.Item($currentIndex)
    }

    $currentIndex -= [int]$collection.Count
  }

  throw "No existe la entidad de path index $pathEntityIndex en el sketch '$([string]$sketch.Name)'."
}

function Get-PathSketchEntityIndex($sketch, $targetEntity) {
  $collections = @(
    $sketch.SketchLines,
    $sketch.SketchArcs,
    $sketch.SketchSplines,
    $sketch.SketchCircles,
    $sketch.SketchEllipses
  )
  $currentIndex = 1

  foreach ($collection in $collections) {
    if ($null -eq $collection) {
      continue
    }

    for ($i = 1; $i -le $collection.Count; $i++) {
      if ($collection.Item($i) -eq $targetEntity) {
        return $currentIndex
      }

      $currentIndex++
    }
  }

  return $null
}

function Get-SketchProfileIndex($sketch, $targetProfile) {
  for ($i = 1; $i -le $sketch.Profiles.Count; $i++) {
    if ($sketch.Profiles.Item($i) -eq $targetProfile) {
      return $i
    }
  }

  return $null
}

function Resolve-PartFeatureByName($componentDefinition, [string]$featureName) {
  $collections = @(
    $componentDefinition.Features.ExtrudeFeatures,
    $componentDefinition.Features.RevolveFeatures,
    $componentDefinition.Features.SweepFeatures,
    $componentDefinition.Features.LoftFeatures,
    $componentDefinition.Features.RibFeatures,
    $componentDefinition.Features.HoleFeatures,
    $componentDefinition.Features.FaceDraftFeatures,
    $componentDefinition.Features.ShellFeatures,
    $componentDefinition.Features.ThickenFeatures,
    $componentDefinition.Features.KnitFeatures,
    $componentDefinition.Features.FilletFeatures,
    $componentDefinition.Features.ChamferFeatures,
    $componentDefinition.Features.MoveFaceFeatures,
    $componentDefinition.Features.DeleteFaceFeatures,
    $componentDefinition.Features.ReplaceFaceFeatures,
    $componentDefinition.Features.MirrorFeatures,
    $componentDefinition.Features.CombineFeatures,
    $componentDefinition.Features.SplitFeatures,
    $componentDefinition.Features.CoilFeatures,
    $componentDefinition.Features.RectangularPatternFeatures,
    $componentDefinition.Features.CircularPatternFeatures
  )

  foreach ($collection in $collections) {
    try {
      return $collection.Item([string]$featureName)
    } catch {
    }
  }

  throw "No existe la feature '$featureName'."
}

function Resolve-PartFeatureRecordByName($componentDefinition, [string]$featureName) {
  $collections = @(
    @{ type = 'extrude'; collection = $componentDefinition.Features.ExtrudeFeatures },
    @{ type = 'revolve'; collection = $componentDefinition.Features.RevolveFeatures },
    @{ type = 'sweep'; collection = $componentDefinition.Features.SweepFeatures },
    @{ type = 'loft'; collection = $componentDefinition.Features.LoftFeatures },
    @{ type = 'rib'; collection = $componentDefinition.Features.RibFeatures },
    @{ type = 'slot'; collection = $componentDefinition.Features.SlotFeatures },
    @{ type = 'hole'; collection = $componentDefinition.Features.HoleFeatures },
    @{ type = 'draft'; collection = $componentDefinition.Features.FaceDraftFeatures },
    @{ type = 'shell'; collection = $componentDefinition.Features.ShellFeatures },
    @{ type = 'thicken'; collection = $componentDefinition.Features.ThickenFeatures },
    @{ type = 'knit'; collection = $componentDefinition.Features.KnitFeatures },
    @{ type = 'fillet'; collection = $componentDefinition.Features.FilletFeatures },
    @{ type = 'chamfer'; collection = $componentDefinition.Features.ChamferFeatures },
    @{ type = 'move_face'; collection = $componentDefinition.Features.MoveFaceFeatures },
    @{ type = 'delete_face'; collection = $componentDefinition.Features.DeleteFaceFeatures },
    @{ type = 'replace_face'; collection = $componentDefinition.Features.ReplaceFaceFeatures },
    @{ type = 'mirror'; collection = $componentDefinition.Features.MirrorFeatures },
    @{ type = 'combine'; collection = $componentDefinition.Features.CombineFeatures },
    @{ type = 'split'; collection = $componentDefinition.Features.SplitFeatures },
    @{ type = 'coil'; collection = $componentDefinition.Features.CoilFeatures },
    @{ type = 'rectangular_pattern'; collection = $componentDefinition.Features.RectangularPatternFeatures },
    @{ type = 'circular_pattern'; collection = $componentDefinition.Features.CircularPatternFeatures }
  )

  foreach ($entry in $collections) {
    try {
      $feature = $entry.collection.Item([string]$featureName)
      return [ordered]@{
        feature = $feature
        featureType = [string]$entry.type
      }
    } catch {
    }
  }

  throw "No existe la feature '$featureName'."
}

function Resolve-ExtrudeFeatureByName($componentDefinition, [string]$featureName) {
  try {
    return $componentDefinition.Features.ExtrudeFeatures.Item([string]$featureName)
  } catch {
    throw "No existe la extrusion '$featureName'."
  }
}

function Resolve-RevolveFeatureByName($componentDefinition, [string]$featureName) {
  try {
    return $componentDefinition.Features.RevolveFeatures.Item([string]$featureName)
  } catch {
    throw "No existe la revolucion '$featureName'."
  }
}

function Resolve-SweepFeatureByName($componentDefinition, [string]$featureName) {
  try {
    return $componentDefinition.Features.SweepFeatures.Item([string]$featureName)
  } catch {
    throw "No existe el barrido '$featureName'."
  }
}

function Resolve-LoftFeatureByName($componentDefinition, [string]$featureName) {
  try {
    return $componentDefinition.Features.LoftFeatures.Item([string]$featureName)
  } catch {
    throw "No existe la solevacion '$featureName'."
  }
}

function Resolve-ShellFeatureByName($componentDefinition, [string]$featureName) {
  try {
    return $componentDefinition.Features.ShellFeatures.Item([string]$featureName)
  } catch {
    throw "No existe el shell '$featureName'."
  }
}

function Resolve-FaceDraftFeatureByName($componentDefinition, [string]$featureName) {
  try {
    return $componentDefinition.Features.FaceDraftFeatures.Item([string]$featureName)
  } catch {
    throw "No existe el draft '$featureName'."
  }
}

function Resolve-RectangularPatternFeatureByName($componentDefinition, [string]$featureName) {
  try {
    return $componentDefinition.Features.RectangularPatternFeatures.Item([string]$featureName)
  } catch {
    throw "No existe el patron rectangular '$featureName'."
  }
}

function Resolve-CircularPatternFeatureByName($componentDefinition, [string]$featureName) {
  try {
    return $componentDefinition.Features.CircularPatternFeatures.Item([string]$featureName)
  } catch {
    throw "No existe el patron circular '$featureName'."
  }
}

function Resolve-MirrorFeatureByName($componentDefinition, [string]$featureName) {
  try {
    return $componentDefinition.Features.MirrorFeatures.Item([string]$featureName)
  } catch {
    throw "No existe el mirror '$featureName'."
  }
}

function Convert-RibThicknessDirectionLabel($direction) {
  if ($null -eq $direction) {
    return 'symmetric'
  }

  switch ([int]$direction) {
    ([int][Inventor.PartFeatureExtentDirectionEnum]::kPositiveExtentDirection) { return 'positive' }
    ([int][Inventor.PartFeatureExtentDirectionEnum]::kNegativeExtentDirection) { return 'negative' }
    ([int][Inventor.PartFeatureExtentDirectionEnum]::kSymmetricExtentDirection) { return 'symmetric' }
    default { return [string]$direction }
  }
}

function Resolve-RibThicknessDirection([string]$direction) {
  $normalizedDirection = if ([string]::IsNullOrWhiteSpace($direction)) { 'symmetric' } else { $direction.ToLowerInvariant() }

  switch ($normalizedDirection) {
    'positive' { return [Inventor.PartFeatureExtentDirectionEnum]::kPositiveExtentDirection }
    'negative' { return [Inventor.PartFeatureExtentDirectionEnum]::kNegativeExtentDirection }
    'symmetric' { return [Inventor.PartFeatureExtentDirectionEnum]::kSymmetricExtentDirection }
    default { throw "Thickness direction no soportado para rib: $direction" }
  }
}

function Convert-RibExtentTypeLabel($extentType) {
  if ($null -eq $extentType) {
    return 'to_next'
  }

  switch ([int]$extentType) {
    93698 { return 'to_next' }
    93697 { return 'finite' }
    default { return [string]$extentType }
  }
}

function Resolve-RibThicknessPlane([string]$thicknessPlane) {
  $normalizedPlane = if ([string]::IsNullOrWhiteSpace($thicknessPlane)) { 'sketch' } else { $thicknessPlane.ToLowerInvariant() }

  switch ($normalizedPlane) {
    'sketch' { return [Inventor.RibThicknessPlaneEnum]::kRibThicknessAtSketchPlane }
    'root' { return [Inventor.RibThicknessPlaneEnum]::kRibThicknessAtRoot }
    default { throw "Thickness plane no soportado para rib: $thicknessPlane" }
  }
}

function Convert-PropertyValue($value) {
  if ($null -eq $value) {
    return $null
  }

  if (($value -is [bool]) -or ($value -is [int]) -or ($value -is [double]) -or ($value -is [decimal])) {
    return $value
  }

  if ($value -is [DateTime]) {
    return $value.ToString('o')
  }

  return [string]$value
}

function Get-PropertySetsSummary($doc) {
  $propertySets = @()

  for ($i = 1; $i -le $doc.PropertySets.Count; $i++) {
    $set = $doc.PropertySets.Item($i)
    $properties = @()

    for ($j = 1; $j -le $set.Count; $j++) {
      $property = $set.Item($j)
      $value = Convert-PropertyValue $property.Value
      $valueType = if ($null -eq $value) { 'null' } else { [string]$value.GetType().Name }

      $properties += [ordered]@{
        name = [string]$property.Name
        value = $value
        valueType = $valueType
      }
    }

    $propertySets += [ordered]@{
      name = [string]$set.DisplayName
      internalName = [string]$set.InternalName
      properties = $properties
    }
  }

  return $propertySets
}

function Get-UserParametersSummary($doc) {
  $parameters = @()

  if (([int]$doc.DocumentType -eq 12290) -or ([int]$doc.DocumentType -eq 12291)) {
    foreach ($param in $doc.ComponentDefinition.Parameters.UserParameters) {
      $parameters += [ordered]@{
        name = [string]$param.Name
        expression = [string]$param.Expression
        units = [string]$param.Units
        value = [double]$param.Value
        comment = if ($null -eq $param.Comment) { '' } else { [string]$param.Comment }
      }
    }
  }

  return $parameters
}

function Get-SketchSummary($sketch) {
  $profilesCount = [int]$sketch.Profiles.Count

  if ($profilesCount -eq 0) {
    try {
      $null = $sketch.Profiles.AddForSolid()
      $profilesCount = 1
    } catch {
      $profilesCount = 0
    }
  }

  return [ordered]@{
    name = [string]$sketch.Name
    planeName = [string]$sketch.PlanarEntity.Name
    entityCount = [int]$sketch.SketchEntities.Count
    profilesCount = $profilesCount
  }
}

function Get-SketchProfilePathSummary($profilePath, [int]$index) {
  return [ordered]@{
    index = $index
    entityCount = [int]$profilePath.Count
    addsMaterial = [bool]$profilePath.AddsMaterial
    textBoxPath = [bool]$profilePath.TextBoxPath
  }
}

function Get-SketchProfileSummary($profile, [int]$index) {
  $paths = @()
  $entityCount = 0
  $addsMaterialPathCount = 0
  $textBoxPathCount = 0

  for ($i = 1; $i -le $profile.Count; $i++) {
    $pathSummary = Get-SketchProfilePathSummary ($profile.Item($i)) $i
    $paths += $pathSummary
    $entityCount += [int]$pathSummary.entityCount

    if ([bool]$pathSummary.addsMaterial) {
      $addsMaterialPathCount++
    }

    if ([bool]$pathSummary.textBoxPath) {
      $textBoxPathCount++
    }
  }

  $areaCm2 = $null
  $perimeterCm = $null
  $centroidCm = $null

  try {
    $regionProperties = $profile.RegionProperties
    $areaCm2 = [double]$regionProperties.Area
    $perimeterCm = [double]$regionProperties.Perimeter
    $centroidCm = @(
      [double]$regionProperties.Centroid.X,
      [double]$regionProperties.Centroid.Y
    )
  } catch {
    $areaCm2 = $null
    $perimeterCm = $null
    $centroidCm = $null
  }

  $pathCount = [int]$paths.Count

  return [ordered]@{
    index = $index
    pathCount = $pathCount
    entityCount = $entityCount
    addsMaterialPathCount = $addsMaterialPathCount
    removesMaterialPathCount = ($pathCount - $addsMaterialPathCount)
    textBoxPathCount = $textBoxPathCount
    areaCm2 = $areaCm2
    perimeterCm = $perimeterCm
    centroidCm = $centroidCm
    paths = $paths
  }
}

function Get-SketchProfileSummaries($sketch) {
  $profiles = @()

  for ($i = 1; $i -le $sketch.Profiles.Count; $i++) {
    $profiles += Get-SketchProfileSummary ($sketch.Profiles.Item($i)) $i
  }

  return $profiles
}

function New-Point2dCollectionFromCm($app, $pointsCm) {
  $collection = $app.TransientObjects.CreateObjectCollection()
  foreach ($point in $pointsCm) {
    $collection.Add((New-Point2d $app ([double]$point[0]) ([double]$point[1]))) | Out-Null
  }
  return ,$collection
}

function Get-PlanarSketchEntityKind($entity) {
  $typeName = Convert-ObjectTypeName $entity.Type

  if ([string]::IsNullOrWhiteSpace($typeName)) {
    return $null
  }

  switch -Wildcard ($typeName) {
    '*ControlPointSpline*' { return 'control_point_spline' }
    '*SketchSpline*' { return 'fit_spline' }
    '*EllipticalArc*' { return 'elliptical_arc' }
    '*SketchEllipse*' { return 'ellipse' }
    '*SketchArc*' { return 'arc' }
    '*SketchCircle*' { return 'circle' }
    '*SketchLine*' { return 'line' }
    '*SketchPoint*' { return 'point' }
    default { return $null }
  }
}

function New-SketchPointCoordinateKey([double]$x, [double]$y) {
  return [string]::Format(
    [System.Globalization.CultureInfo]::InvariantCulture,
    '{0:F8}|{1:F8}',
    $x,
    $y
  )
}

function Get-PlanarSketchEntityConnectionPoints($entity) {
  $entityKind = Get-PlanarSketchEntityKind $entity

  switch ($entityKind) {
    'line' { return @($entity.StartSketchPoint, $entity.EndSketchPoint) }
    'arc' { return @($entity.StartSketchPoint, $entity.EndSketchPoint) }
    'elliptical_arc' { return @($entity.StartSketchPoint, $entity.EndSketchPoint) }
    'fit_spline' {
      $points = @()
      try { if ($null -ne $entity.StartSketchPoint) { $points += $entity.StartSketchPoint } } catch {}
      try { if ($null -ne $entity.EndSketchPoint) { $points += $entity.EndSketchPoint } } catch {}
      return @($points)
    }
    'control_point_spline' {
      $points = @()
      try { if ($null -ne $entity.StartSketchPoint) { $points += $entity.StartSketchPoint } } catch {}
      try { if ($null -ne $entity.EndSketchPoint) { $points += $entity.EndSketchPoint } } catch {}
      return @($points)
    }
    default { return @() }
  }
}

function Connect-PlanarSketchEntityEndpoints($sketch, $createdEntities) {
  $pointGroups = @{}

  foreach ($entity in $createdEntities) {
    foreach ($point in @(Get-PlanarSketchEntityConnectionPoints $entity)) {
      if ($null -eq $point) {
        continue
      }

      $key = New-SketchPointCoordinateKey ([double]$point.Geometry.X) ([double]$point.Geometry.Y)
      if (-not $pointGroups.ContainsKey($key)) {
        $pointGroups[$key] = @()
      }

      $pointGroups[$key] += $point
    }
  }

  foreach ($groupKey in $pointGroups.Keys) {
    $group = @($pointGroups[$groupKey])
    if ($group.Count -lt 2) {
      continue
    }

    $anchor = $group[0]
    $anchorKey = Get-SketchPointKey $anchor

    for ($i = 1; $i -lt $group.Count; $i++) {
      $candidate = $group[$i]
      if ($null -eq $candidate) {
        continue
      }

      if ((Get-SketchPointKey $candidate) -eq $anchorKey) {
        continue
      }

      try {
        $null = $sketch.GeometricConstraints.AddCoincident($anchor, $candidate)
      } catch {
        try {
          $null = $sketch.GeometricConstraints.AddCoincident($candidate, $anchor)
        } catch {
        }
      }
    }
  }
}

function Get-OrCreatePlanarSketchPoint($app, $targetSketch, $pointCache, [double]$x, [double]$y, [bool]$holeCenter = $false) {
  $key = New-SketchPointCoordinateKey $x $y
  if ($pointCache.ContainsKey($key)) {
    return $pointCache[$key]
  }

  $point = $targetSketch.SketchPoints.Add((New-Point2d $app $x $y), $holeCenter)
  $pointCache[$key] = $point
  return $point
}

function Copy-PlanarSketchEntityToSketch($app, $targetSketch, $sourceEntity, $pointCache) {
  $entityKind = Get-PlanarSketchEntityKind $sourceEntity

  switch ($entityKind) {
    'line' {
      $startPoint = Get-OrCreatePlanarSketchPoint $app $targetSketch $pointCache ([double]$sourceEntity.StartSketchPoint.Geometry.X) ([double]$sourceEntity.StartSketchPoint.Geometry.Y)
      $endPoint = Get-OrCreatePlanarSketchPoint $app $targetSketch $pointCache ([double]$sourceEntity.EndSketchPoint.Geometry.X) ([double]$sourceEntity.EndSketchPoint.Geometry.Y)
      $created = $targetSketch.SketchLines.AddByTwoPoints(
        $startPoint,
        $endPoint
      )
      $created.Construction = [bool]$sourceEntity.Construction
      return $created
    }
    'circle' {
      $created = $targetSketch.SketchCircles.AddByCenterRadius(
        (New-Point2d $app ([double]$sourceEntity.CenterSketchPoint.Geometry.X) ([double]$sourceEntity.CenterSketchPoint.Geometry.Y)),
        [double]$sourceEntity.Radius
      )
      $created.Construction = [bool]$sourceEntity.Construction
      return $created
    }
    'arc' {
      $counterClockwise = ([double]$sourceEntity.SweepAngle -ge 0)
      $startPoint = Get-OrCreatePlanarSketchPoint $app $targetSketch $pointCache ([double]$sourceEntity.StartSketchPoint.Geometry.X) ([double]$sourceEntity.StartSketchPoint.Geometry.Y)
      $endPoint = Get-OrCreatePlanarSketchPoint $app $targetSketch $pointCache ([double]$sourceEntity.EndSketchPoint.Geometry.X) ([double]$sourceEntity.EndSketchPoint.Geometry.Y)
      $created = $targetSketch.SketchArcs.AddByCenterStartEndPoint(
        (New-Point2d $app ([double]$sourceEntity.CenterSketchPoint.Geometry.X) ([double]$sourceEntity.CenterSketchPoint.Geometry.Y)),
        $startPoint,
        $endPoint,
        $counterClockwise
      )
      $created.Construction = [bool]$sourceEntity.Construction
      return $created
    }
    'ellipse' {
      $created = $targetSketch.SketchEllipses.Add(
        (New-Point2d $app ([double]$sourceEntity.CenterSketchPoint.Geometry.X) ([double]$sourceEntity.CenterSketchPoint.Geometry.Y)),
        $app.TransientGeometry.CreateUnitVector2d(
          [double]$sourceEntity.MajorAxisVector.X,
          [double]$sourceEntity.MajorAxisVector.Y
        ),
        [double]$sourceEntity.MajorRadius,
        [double]$sourceEntity.MinorRadius
      )
      $created.Construction = [bool]$sourceEntity.Construction
      return $created
    }
    'elliptical_arc' {
      $created = $targetSketch.SketchEllipticalArcs.Add(
        (New-Point2d $app ([double]$sourceEntity.CenterSketchPoint.Geometry.X) ([double]$sourceEntity.CenterSketchPoint.Geometry.Y)),
        $app.TransientGeometry.CreateUnitVector2d(
          [double]$sourceEntity.MajorAxisVector.X,
          [double]$sourceEntity.MajorAxisVector.Y
        ),
        [double]$sourceEntity.MajorRadius,
        [double]$sourceEntity.MinorRadius,
        [double]$sourceEntity.StartAngle,
        [double]$sourceEntity.SweepAngle
      )
      $created.Construction = [bool]$sourceEntity.Construction
      return $created
    }
    'fit_spline' {
      $fitPointsCm = @()
      for ($i = 1; $i -le [int]$sourceEntity.FitPointCount; $i++) {
        $fitPoint = $sourceEntity.FitPoint($i).Geometry
        $fitPointsCm += ,@([double]$fitPoint.X, [double]$fitPoint.Y)
      }

      $created = $targetSketch.SketchSplines.Add(
        (New-Point2dCollectionFromCm $app $fitPointsCm),
        ([Inventor.SplineFitMethodEnum](Resolve-SplineFitMethodValue $sourceEntity.FitMethod))
      )
      $created.Construction = [bool]$sourceEntity.Construction
      $created.Closed = [bool]$sourceEntity.Closed
      $created.Tension = [double]$sourceEntity.Tension
      return $created
    }
    'control_point_spline' {
      $controlPointsCm = @()
      for ($i = 1; $i -le [int]$sourceEntity.ControlPointCount; $i++) {
        $controlPoint = $sourceEntity.ControlPoint($i).Geometry
        $controlPointsCm += ,@([double]$controlPoint.X, [double]$controlPoint.Y)
      }

      $created = $targetSketch.SketchControlPointSplines.Add(
        (New-Point2dCollectionFromCm $app $controlPointsCm)
      )
      $created.Construction = [bool]$sourceEntity.Construction
      return $created
    }
    'point' {
      return Get-OrCreatePlanarSketchPoint $app $targetSketch $pointCache ([double]$sourceEntity.Geometry.X) ([double]$sourceEntity.Geometry.Y) ([bool]$sourceEntity.HoleCenter)
    }
    default {
      $typeName = Convert-ObjectTypeName $sourceEntity.Type
      throw "No soporto recrear la entidad '$typeName' dentro del loop auxiliar."
    }
  }
}

function Copy-ProfilePathToSketch($app, $targetSketch, $profilePath) {
  $createdEntities = @()
  $pointCache = @{}

  for ($i = 1; $i -le $profilePath.Count; $i++) {
    $createdEntities += Copy-PlanarSketchEntityToSketch $app $targetSketch $profilePath.Item($i).SketchEntity $pointCache
  }

  Connect-PlanarSketchEntityEndpoints $targetSketch $createdEntities

  return @($createdEntities)
}

function Create-ProjectedCutLoopSketch($app, $componentDefinition, $sourceSketch, $profilePath, [int]$pathIndex) {
  $loopSketchName = New-UniquePlanarSketchName $componentDefinition ("$([string]$sourceSketch.Name)_loop_$pathIndex")
  $loopSketch = $componentDefinition.Sketches.Add($sourceSketch.PlanarEntity)
  $loopSketch.Name = $loopSketchName

  try {
    $null = Copy-ProfilePathToSketch $app $loopSketch $profilePath
  } catch {
    try {
      $loopSketch.Delete()
    } catch {
    }

    throw "No pude proyectar el path $pathIndex a un sketch auxiliar. $($_.Exception.Message)"
  }

  $profiles = @(Get-SketchProfileSummaries $loopSketch)
  if ($profiles.Count -eq 0) {
    try {
      $null = $loopSketch.Profiles.AddForSolid()
      $profiles = @(Get-SketchProfileSummaries $loopSketch)
    } catch {
    }
  }

  if ($profiles.Count -eq 0) {
    try {
      $loopSketch.Delete()
    } catch {
    }

    throw "El sketch auxiliar '$loopSketchName' no genero un perfil cerrable."
  }

  return [ordered]@{
    pathIndex = $pathIndex
    sketchName = [string]$loopSketch.Name
    profileIndex = 1
    entityCount = [int]$loopSketch.SketchEntities.Count
    areaCm2 = $profiles[0].areaCm2
    perimeterCm = $profiles[0].perimeterCm
    centroidCm = $profiles[0].centroidCm
  }
}

function Materialize-SketchLoopProfiles($app, $sketch) {
  $combinedProfileIndex = $null
  $seedProfile = $null

  if ($sketch.Profiles.Count -eq 0) {
    try {
      $seedProfile = $sketch.Profiles.AddForSolid()
      $combinedProfileIndex = [int]$sketch.Profiles.Count
    } catch {
      try {
        $seedProfile = $sketch.Profiles.AddForSurface()
        $combinedProfileIndex = [int]$sketch.Profiles.Count
      } catch {
        throw "No pude crear un profile planar utilizable desde el projected cut. Solid: $($_.Exception.Message)"
      }
    }
  } else {
    $seedProfile = $sketch.Profiles.Item(1)
    $combinedProfileIndex = 1
  }

  $loopProfileIndices = @()
  $loopSketches = @()
  $loopErrors = @()

  if ($seedProfile.Count -gt 1) {
    for ($i = 1; $i -le $seedProfile.Count; $i++) {
      $profilePath = $seedProfile.Item($i)

      if ([bool]$profilePath.TextBoxPath) {
        continue
      }

      try {
        $loopSketches += Create-ProjectedCutLoopSketch $app $componentDefinition $sketch $profilePath $i
      } catch {
        $loopErrors += "path $($i): $($_.Exception.Message)"
      }
    }
  }

  if (($seedProfile.Count -gt 1) -and ($loopSketches.Count -eq 0) -and ($loopErrors.Count -gt 0)) {
    throw "No pude materializar ningun loop auxiliar. $($loopErrors -join ' | ')"
  }

  return [ordered]@{
    combinedProfileIndex = $combinedProfileIndex
    loopProfileIndices = @($loopProfileIndices)
    loopSketches = @($loopSketches)
    profiles = @(Get-SketchProfileSummaries $sketch)
  }
}

function Get-SketchLineSummary($line, [int]$index) {
  return [ordered]@{
    index = $index
    construction = [bool]$line.Construction
    startCm = @(
      [double]$line.StartSketchPoint.Geometry.X,
      [double]$line.StartSketchPoint.Geometry.Y
    )
    endCm = @(
      [double]$line.EndSketchPoint.Geometry.X,
      [double]$line.EndSketchPoint.Geometry.Y
    )
  }
}

function Get-SketchCircleSummary($circle, [int]$index) {
  return [ordered]@{
    index = $index
    construction = [bool]$circle.Construction
    centerCm = @(
      [double]$circle.CenterSketchPoint.Geometry.X,
      [double]$circle.CenterSketchPoint.Geometry.Y
    )
    radiusCm = [double]$circle.Radius
  }
}

function Get-SketchArcSummary($arc, [int]$index) {
  return [ordered]@{
    index = $index
    construction = [bool]$arc.Construction
    centerCm = @(
      [double]$arc.CenterSketchPoint.Geometry.X,
      [double]$arc.CenterSketchPoint.Geometry.Y
    )
    startCm = @(
      [double]$arc.StartSketchPoint.Geometry.X,
      [double]$arc.StartSketchPoint.Geometry.Y
    )
    endCm = @(
      [double]$arc.EndSketchPoint.Geometry.X,
      [double]$arc.EndSketchPoint.Geometry.Y
    )
    radiusCm = [double]$arc.Radius
  }
}

function Get-SketchPointSummary($point, [int]$index) {
  return [ordered]@{
    index = $index
    holeCenter = [bool]$point.HoleCenter
    pointCm = @(
      [double]$point.Geometry.X,
      [double]$point.Geometry.Y
    )
  }
}

function Get-SketchEllipseSummary($ellipse, [int]$index) {
  return [ordered]@{
    index = $index
    construction = [bool]$ellipse.Construction
    centerCm = @(
      [double]$ellipse.CenterSketchPoint.Geometry.X,
      [double]$ellipse.CenterSketchPoint.Geometry.Y
    )
    majorAxisVector = @(
      [double]$ellipse.MajorAxisVector.X,
      [double]$ellipse.MajorAxisVector.Y
    )
    majorRadiusCm = [double]$ellipse.MajorRadius
    minorRadiusCm = [double]$ellipse.MinorRadius
  }
}

function Get-SketchEllipticalArcSummary($ellipticalArc, [int]$index) {
  return [ordered]@{
    index = $index
    construction = [bool]$ellipticalArc.Construction
    centerCm = @(
      [double]$ellipticalArc.CenterSketchPoint.Geometry.X,
      [double]$ellipticalArc.CenterSketchPoint.Geometry.Y
    )
    startCm = @(
      [double]$ellipticalArc.StartSketchPoint.Geometry.X,
      [double]$ellipticalArc.StartSketchPoint.Geometry.Y
    )
    endCm = @(
      [double]$ellipticalArc.EndSketchPoint.Geometry.X,
      [double]$ellipticalArc.EndSketchPoint.Geometry.Y
    )
    majorAxisVector = @(
      [double]$ellipticalArc.MajorAxisVector.X,
      [double]$ellipticalArc.MajorAxisVector.Y
    )
    majorRadiusCm = [double]$ellipticalArc.MajorRadius
    minorRadiusCm = [double]$ellipticalArc.MinorRadius
    startAngleRadians = [double]$ellipticalArc.StartAngle
    sweepAngleRadians = [double]$ellipticalArc.SweepAngle
  }
}

function Resolve-SplineFitMethodValue($fitMethod) {
  switch ([int]$fitMethod) {
    ([int][Inventor.SplineFitMethodEnum]::kSweetSplineFit) { return [int][Inventor.SplineFitMethodEnum]::kSweetSplineFit }
    ([int][Inventor.SplineFitMethodEnum]::kChordLengthSplineFit) { return [int][Inventor.SplineFitMethodEnum]::kChordLengthSplineFit }
    ([int][Inventor.SplineFitMethodEnum]::kCentripetalSplineFit) { return [int][Inventor.SplineFitMethodEnum]::kCentripetalSplineFit }
    default { return [int][Inventor.SplineFitMethodEnum]::kSweetSplineFit }
  }
}

function Resolve-SplineFitMethodEnum([string]$fitMethod) {
  $normalizedFitMethod = if ([string]::IsNullOrWhiteSpace($fitMethod)) { 'sweet' } else { $fitMethod.ToLowerInvariant() }

  switch ($normalizedFitMethod) {
    'sweet' { return [Inventor.SplineFitMethodEnum]::kSweetSplineFit }
    'chord_length' { return [Inventor.SplineFitMethodEnum]::kChordLengthSplineFit }
    'centripetal' { return [Inventor.SplineFitMethodEnum]::kCentripetalSplineFit }
    default { throw "Fit method no soportado: $fitMethod" }
  }
}

function New-Point2dCollection($app, $points, [string]$units) {
  $collection = $app.TransientObjects.CreateObjectCollection()
  foreach ($point in $points) {
    $collection.Add((Convert-Point2dToCm $app $point $units)) | Out-Null
  }
  return ,$collection
}

function Get-SketchSplineSummary($spline, [int]$index) {
  $fitPoints = @()
  for ($i = 1; $i -le [int]$spline.FitPointCount; $i++) {
    $fitPoint = $spline.FitPoint($i)
    $fitPoints += ,@([double]$fitPoint.Geometry.X, [double]$fitPoint.Geometry.Y)
  }

  return [ordered]@{
    index = $index
    construction = [bool]$spline.Construction
    closed = [bool]$spline.Closed
    fitMethod = (Resolve-SplineFitMethodValue $spline.FitMethod)
    tension = [double]$spline.Tension
    fitPointsCm = $fitPoints
  }
}

function Get-SketchControlPointSplineSummary($spline, [int]$index) {
  $controlPoints = @()
  for ($i = 1; $i -le [int]$spline.ControlPointCount; $i++) {
    $controlPoint = $spline.ControlPoint($i)
    $controlPoints += ,@([double]$controlPoint.Geometry.X, [double]$controlPoint.Geometry.Y)
  }

  return [ordered]@{
    index = $index
    construction = [bool]$spline.Construction
    closed = [bool]$spline.IsClosed
    controlPointsCm = $controlPoints
  }
}

function Get-SketchTextBoxSummary($textBox, [int]$index) {
  return [ordered]@{
    index = $index
    text = [string]$textBox.Text
    formattedText = [string]$textBox.FormattedText
    fitted = [bool]$textBox.Fitted
    originCm = @(
      [double]$textBox.Origin.X,
      [double]$textBox.Origin.Y
    )
    widthCm = [double]$textBox.Width
    heightCm = [double]$textBox.Height
    showBoundaries = [bool]$textBox.ShowBoundaries
  }
}

function Get-SketchImageSummary($sketchImage, [int]$index) {
  $imagePath = $null
  try {
    if ($null -ne $sketchImage.ReferencedFileDescriptor) {
      $imagePath = [string]$sketchImage.ReferencedFileDescriptor.FullFileName
    }
  } catch {
    $imagePath = $null
  }

  return [ordered]@{
    index = $index
    name = [string]$sketchImage.Name
    imagePath = if ([string]::IsNullOrWhiteSpace($imagePath)) { $null } else { $imagePath }
    positionCm = @(
      [double]$sketchImage.Position.X,
      [double]$sketchImage.Position.Y
    )
    widthCm = [double]$sketchImage.Width
    heightCm = [double]$sketchImage.Height
    visible = [bool]$sketchImage.Visible
    linkedToFile = [bool]$sketchImage.LinkedToFile
    transparent = [bool]$sketchImage.Transparent
  }
}

function Get-SketchConstraintStatusSummary($sketch) {
  $statusCode = [int]$sketch.ConstraintStatus
  $statusName = switch ($statusCode) {
    51713 { 'fully_constrained' }
    51714 { 'under_constrained' }
    51715 { 'over_constrained' }
    default { 'unknown' }
  }

  return [ordered]@{
    code = $statusCode
    name = $statusName
  }
}

function Get-ParameterValueOrDefault($parameter, [double]$defaultValue = 0.0) {
  try {
    return [double]$parameter.Value
  } catch {
    return $defaultValue
  }
}

function Get-ParameterExpressionOrDefault($parameter, [string]$defaultValue = '') {
  try {
    return [string]$parameter.Expression
  } catch {
    return $defaultValue
  }
}

function Get-SketchRectangularPatternSummary($pattern, [int]$index) {
  $definition = $pattern.Definition
  return [ordered]@{
    index = $index
    elementCount = [int]$pattern.Elements.Count
    xCount = [int](Get-ParameterValueOrDefault $definition.XCount 0)
    xSpacingExpression = (Get-ParameterExpressionOrDefault $definition.XSpacing '')
    yCount = [int](Get-ParameterValueOrDefault $definition.YCount 0)
    ySpacingExpression = (Get-ParameterExpressionOrDefault $definition.YSpacing '')
    naturalXDirection = [bool]$definition.NaturalXDirection
    xDirectionSymmetric = [bool]$definition.XDirectionSymmetric
    naturalYDirection = [bool]$definition.NaturalYDirection
    yDirectionSymmetric = [bool]$definition.YDirectionSymmetric
    associative = [bool]$definition.Associative
    fitted = [bool]$definition.Fitted
  }
}

function Get-SketchCircularPatternSummary($pattern, [int]$index) {
  $definition = $pattern.Definition
  return [ordered]@{
    index = $index
    elementCount = [int]$pattern.Elements.Count
    count = [int](Get-ParameterValueOrDefault $definition.Count 0)
    angleExpression = (Get-ParameterExpressionOrDefault $definition.Angle '')
    naturalAxisDirection = [bool]$definition.NaturalAxisDirection
    symmetric = [bool]$definition.Symmetric
    associative = [bool]$definition.Associative
    fitted = [bool]$definition.Fitted
  }
}

function Add-SketchEntities($app, $sketch, $entities, [string]$units) {
  foreach ($entity in $entities) {
    switch ([string]$entity.type) {
      'point' {
        $holeCenter = if ($null -eq $entity.holeCenter) { $false } else { [bool]$entity.holeCenter }
        $null = $sketch.SketchPoints.Add(
          (Convert-Point2dToCm $app $entity.point $units),
          $holeCenter
        )
      }
      'line' {
        $line = $sketch.SketchLines.AddByTwoPoints(
          (Convert-Point2dToCm $app $entity.start $units),
          (Convert-Point2dToCm $app $entity.end $units)
        )
        if ([bool]$entity.construction) {
          $line.Construction = $true
        }
      }
      'rectangle' {
        $segments = $sketch.SketchLines.AddAsTwoPointRectangle(
          (Convert-Point2dToCm $app $entity.corner1 $units),
          (Convert-Point2dToCm $app $entity.corner2 $units)
        )
        if ([bool]$entity.construction) {
          foreach ($segment in $segments) {
            $segment.Construction = $true
          }
        }
      }
      'two_point_centered_rectangle' {
        $segments = $sketch.SketchLines.AddAsTwoPointCenteredRectangle(
          (Convert-Point2dToCm $app $entity.center $units),
          (Convert-Point2dToCm $app $entity.corner $units)
        )
        if ([bool]$entity.construction) {
          foreach ($segment in $segments) {
            $segment.Construction = $true
          }
        }
      }
      'three_point_rectangle' {
        $segments = $sketch.SketchLines.AddAsThreePointRectangle(
          (Convert-Point2dToCm $app $entity.basePointOne $units),
          (Convert-Point2dToCm $app $entity.basePointTwo $units),
          (Convert-Point2dToCm $app $entity.heightPoint $units)
        )
        if ([bool]$entity.construction) {
          foreach ($segment in $segments) {
            $segment.Construction = $true
          }
        }
      }
      'circle' {
        $circle = $sketch.SketchCircles.AddByCenterRadius(
          (Convert-Point2dToCm $app $entity.center $units),
          (Convert-LengthToCm ([double]$entity.radius) $units)
        )
        if ([bool]$entity.construction) {
          $circle.Construction = $true
        }
      }
      'three_point_arc' {
        $arc = $sketch.SketchArcs.AddByThreePoints(
          (Convert-Point2dToCm $app $entity.start $units),
          (Convert-Point2dToCm $app $entity.middle $units),
          (Convert-Point2dToCm $app $entity.end $units)
        )
        if ([bool]$entity.construction) {
          $arc.Construction = $true
        }
      }
      'center_start_end_arc' {
        $counterClockwise = if ($null -eq $entity.counterClockwise) { $false } else { [bool]$entity.counterClockwise }
        $arc = $sketch.SketchArcs.AddByCenterStartEndPoint(
          (Convert-Point2dToCm $app $entity.center $units),
          (Convert-Point2dToCm $app $entity.start $units),
          (Convert-Point2dToCm $app $entity.end $units),
          $counterClockwise
        )
        if ([bool]$entity.construction) {
          $arc.Construction = $true
        }
      }
      'polygon' {
        $segments = $sketch.SketchLines.AddAsPolygon(
          [int]$entity.sides,
          (Convert-Point2dToCm $app $entity.center $units),
          (Convert-Point2dToCm $app $entity.vertex $units),
          $false
        )
        if ([bool]$entity.construction) {
          foreach ($segment in $segments) {
            $segment.Construction = $true
          }
        }
      }
      'straight_slot_center_to_center' {
        $entitiesCreated = $sketch.AddStraightSlotByCenterToCenter(
          (Convert-Point2dToCm $app $entity.start $units),
          (Convert-Point2dToCm $app $entity.end $units),
          (Convert-LengthToCm ([double]$entity.width) $units)
        )
        if ([bool]$entity.construction) {
          foreach ($createdEntity in $entitiesCreated) {
            try { $createdEntity.Construction = $true } catch {}
          }
        }
      }
      'straight_slot_overall' {
        $entitiesCreated = $sketch.AddStraightSlotByOverall(
          (Convert-Point2dToCm $app $entity.start $units),
          (Convert-Point2dToCm $app $entity.end $units),
          (Convert-LengthToCm ([double]$entity.width) $units)
        )
        if ([bool]$entity.construction) {
          foreach ($createdEntity in $entitiesCreated) {
            try { $createdEntity.Construction = $true } catch {}
          }
        }
      }
      'straight_slot_slot_center' {
        $entitiesCreated = $sketch.AddStraightSlotBySlotCenter(
          (Convert-Point2dToCm $app $entity.center $units),
          (Convert-Point2dToCm $app $entity.end $units),
          (Convert-LengthToCm ([double]$entity.width) $units)
        )
        if ([bool]$entity.construction) {
          foreach ($createdEntity in $entitiesCreated) {
            try { $createdEntity.Construction = $true } catch {}
          }
        }
      }
      'arc_slot_three_point_arc' {
        $entitiesCreated = $sketch.AddArcSlotByThreePointArc(
          (Convert-Point2dToCm $app $entity.start $units),
          (Convert-Point2dToCm $app $entity.middle $units),
          (Convert-Point2dToCm $app $entity.end $units),
          (Convert-LengthToCm ([double]$entity.width) $units)
        )
        if ([bool]$entity.construction) {
          foreach ($createdEntity in $entitiesCreated) {
            try { $createdEntity.Construction = $true } catch {}
          }
        }
      }
      'arc_slot_center_point_arc' {
        $entitiesCreated = $sketch.AddArcSlotByCenterPointArc(
          (Convert-Point2dToCm $app $entity.center $units),
          (Convert-Point2dToCm $app $entity.start $units),
          ([double]$entity.sweepAngleDegrees * [Math]::PI / 180.0),
          (Convert-LengthToCm ([double]$entity.width) $units)
        )
        if ([bool]$entity.construction) {
          foreach ($createdEntity in $entitiesCreated) {
            try { $createdEntity.Construction = $true } catch {}
          }
        }
      }
      'ellipse' {
        $ellipse = $sketch.SketchEllipses.Add(
          (Convert-Point2dToCm $app $entity.center $units),
          $app.TransientGeometry.CreateUnitVector2d(
            [Math]::Cos(([double]$entity.majorAxisAngleDegrees * [Math]::PI / 180.0)),
            [Math]::Sin(([double]$entity.majorAxisAngleDegrees * [Math]::PI / 180.0))
          ),
          (Convert-LengthToCm ([double]$entity.majorRadius) $units),
          (Convert-LengthToCm ([double]$entity.minorRadius) $units)
        )
        if ([bool]$entity.construction) {
          $ellipse.Construction = $true
        }
      }
      'elliptical_arc' {
        $ellipticalArc = $sketch.SketchEllipticalArcs.Add(
          (Convert-Point2dToCm $app $entity.center $units),
          $app.TransientGeometry.CreateUnitVector2d(
            [Math]::Cos(([double]$entity.majorAxisAngleDegrees * [Math]::PI / 180.0)),
            [Math]::Sin(([double]$entity.majorAxisAngleDegrees * [Math]::PI / 180.0))
          ),
          (Convert-LengthToCm ([double]$entity.majorRadius) $units),
          (Convert-LengthToCm ([double]$entity.minorRadius) $units),
          ([double]$entity.startAngleDegrees * [Math]::PI / 180.0),
          ([double]$entity.sweepAngleDegrees * [Math]::PI / 180.0)
        )
        if ([bool]$entity.construction) {
          $ellipticalArc.Construction = $true
        }
      }
      'fit_spline' {
        $spline = $sketch.SketchSplines.Add(
          (New-Point2dCollection $app $entity.fitPoints $units),
          (Resolve-SplineFitMethodEnum ([string]$entity.fitMethod))
        )
        if ([bool]$entity.construction) {
          $spline.Construction = $true
        }
        if ($null -ne $entity.closed) {
          $spline.Closed = [bool]$entity.closed
        }
        if ($null -ne $entity.tension) {
          $spline.Tension = [double]$entity.tension
        }
      }
      'control_point_spline' {
        $spline = $sketch.SketchControlPointSplines.Add(
          (New-Point2dCollection $app $entity.controlPoints $units)
        )
        if ([bool]$entity.construction) {
          $spline.Construction = $true
        }
      }
      'text_box_rectangle' {
        $textBox = $sketch.TextBoxes.AddByRectangle(
          (Convert-Point2dToCm $app $entity.corner1 $units),
          (Convert-Point2dToCm $app $entity.corner2 $units),
          [string]$entity.text,
          $null
        )
        if ($null -ne $entity.formattedText) {
          $textBox.FormattedText = [string]$entity.formattedText
        }
      }
      'text_box_fitted' {
        $textBox = $sketch.TextBoxes.AddFitted(
          (Convert-Point2dToCm $app $entity.origin $units),
          [string]$entity.text,
          $null
        )
        if ($null -ne $entity.formattedText) {
          $textBox.FormattedText = [string]$entity.formattedText
        }
      }
      'sketch_image' {
        $imagePath = Resolve-UserPath ([string]$entity.imagePath)
        if (-not (Test-Path -LiteralPath $imagePath)) {
          throw "No existe la imagen: $imagePath"
        }

        $linked = if ($null -eq $entity.linked) { $true } else { [bool]$entity.linked }
        $sketchImage = $sketch.SketchImages.Add(
          $imagePath,
          (Convert-Point2dToCm $app $entity.position $units),
          $linked
        )
        if ($null -ne $entity.width) {
          $sketchImage.Width = (Convert-LengthToCm ([double]$entity.width) $units)
        }
        if ($null -ne $entity.height) {
          $sketchImage.Height = (Convert-LengthToCm ([double]$entity.height) $units)
        }
        if ($null -ne $entity.visible) {
          $sketchImage.Visible = [bool]$entity.visible
        }
        if ($null -ne $entity.transparent) {
          $sketchImage.Transparent = [bool]$entity.transparent
        }
        if ($null -ne $entity.name) {
          $sketchImage.Name = [string]$entity.name
        }
      }
      default {
        throw "Entidad de sketch no soportada: $($entity.type)"
      }
    }
  }
}

function Convert-SketchConstraintTypeLabel($type) {
  switch ([int]$type) {
    ([int][Inventor.ObjectTypeEnum]::kCoincidentConstraintObject) { return 'coincident' }
    ([int][Inventor.ObjectTypeEnum]::kHorizontalConstraintObject) { return 'horizontal' }
    ([int][Inventor.ObjectTypeEnum]::kVerticalConstraintObject) { return 'vertical' }
    ([int][Inventor.ObjectTypeEnum]::kParallelConstraintObject) { return 'parallel' }
    ([int][Inventor.ObjectTypeEnum]::kPerpendicularConstraintObject) { return 'perpendicular' }
    ([int][Inventor.ObjectTypeEnum]::kCollinearConstraintObject) { return 'collinear' }
    ([int][Inventor.ObjectTypeEnum]::kConcentricConstraintObject) { return 'concentric' }
    ([int][Inventor.ObjectTypeEnum]::kTangentSketchConstraintObject) { return 'tangent' }
    ([int][Inventor.ObjectTypeEnum]::kEqualLengthConstraintObject) { return 'equal_length' }
    ([int][Inventor.ObjectTypeEnum]::kEqualRadiusConstraintObject) { return 'equal_radius' }
    ([int][Inventor.ObjectTypeEnum]::kMidpointConstraintObject) { return 'midpoint' }
    ([int][Inventor.ObjectTypeEnum]::kSymmetryConstraintObject) { return 'symmetry' }
    ([int][Inventor.ObjectTypeEnum]::kGroundConstraintObject) { return 'ground' }
    ([int][Inventor.ObjectTypeEnum]::kHorizontalAlignConstraintObject) { return 'horizontal_align' }
    ([int][Inventor.ObjectTypeEnum]::kVerticalAlignConstraintObject) { return 'vertical_align' }
    ([int][Inventor.ObjectTypeEnum]::kMidPointToArcConstraintObject) { return 'midpoint_to_arc' }
    ([int][Inventor.ObjectTypeEnum]::kSmoothConstraintObject) { return 'smooth' }
    default { return [string][int]$type }
  }
}

function Convert-SketchDimensionTypeLabel($type) {
  switch ([int]$type) {
    ([int][Inventor.ObjectTypeEnum]::kTwoPointDistanceDimConstraintObject) { return 'two_point_distance' }
    ([int][Inventor.ObjectTypeEnum]::kDiameterDimConstraintObject) { return 'circle_diameter' }
    ([int][Inventor.ObjectTypeEnum]::kRadiusDimConstraintObject) { return 'circle_radius' }
    ([int][Inventor.ObjectTypeEnum]::kTwoLineAngleDimConstraintObject) { return 'two_line_angle' }
    ([int][Inventor.ObjectTypeEnum]::kThreePointAngleDimConstraintObject) { return 'three_point_angle' }
    ([int][Inventor.ObjectTypeEnum]::kOffsetDimConstraintObject) { return 'offset' }
    ([int][Inventor.ObjectTypeEnum]::kTangentDistanceDimConstraintObject) { return 'tangent_distance' }
    default { return [string][int]$type }
  }
}

function Get-SketchConstraintSummary($constraint, [int]$index) {
  return [ordered]@{
    index = $index
    constraintType = Convert-SketchConstraintTypeLabel $constraint.Type
  }
}

function Get-SketchDimensionSummary($dimension, [int]$index) {
  $parameterName = $null
  $expression = $null
  $driven = $false

  try {
    $parameterName = [string]$dimension.Parameter.Name
  } catch {
    $parameterName = $null
  }

  try {
    $expression = [string]$dimension.Parameter.Expression
  } catch {
    $expression = $null
  }

  try {
    $driven = [bool]$dimension.Driven
  } catch {
    $driven = $false
  }

  return [ordered]@{
    index = $index
    dimensionType = Convert-SketchDimensionTypeLabel $dimension.Type
    parameterName = $parameterName
    expression = $expression
    driven = $driven
  }
}

function Resolve-SketchPointReference($sketch, $pointReference) {
  $entityType = [string]$pointReference.entityType
  $entityIndex = [int]$pointReference.entityIndex
  $pointRole = [string]$pointReference.pointRole

  switch ($entityType) {
    'line' {
      if ($entityIndex -lt 1 -or $entityIndex -gt $sketch.SketchLines.Count) {
        throw "El line index $entityIndex no existe en el sketch '$([string]$sketch.Name)'."
      }

      $line = $sketch.SketchLines.Item($entityIndex)
      switch ($pointRole) {
        'start' { return $line.StartSketchPoint }
        'end' { return $line.EndSketchPoint }
        default { throw "pointRole '$pointRole' no es valido para line. Usa start o end." }
      }
    }
    'circle' {
      if ($entityIndex -lt 1 -or $entityIndex -gt $sketch.SketchCircles.Count) {
        throw "El circle index $entityIndex no existe en el sketch '$([string]$sketch.Name)'."
      }

      $circle = $sketch.SketchCircles.Item($entityIndex)
      switch ($pointRole) {
        'center' { return $circle.CenterSketchPoint }
        default { throw "pointRole '$pointRole' no es valido para circle. Usa center." }
      }
    }
    'arc' {
      if ($entityIndex -lt 1 -or $entityIndex -gt $sketch.SketchArcs.Count) {
        throw "El arc index $entityIndex no existe en el sketch '$([string]$sketch.Name)'."
      }

      $arc = $sketch.SketchArcs.Item($entityIndex)
      switch ($pointRole) {
        'start' { return $arc.StartSketchPoint }
        'end' { return $arc.EndSketchPoint }
        'center' { return $arc.CenterSketchPoint }
        default { throw "pointRole '$pointRole' no es valido para arc. Usa start, end o center." }
      }
    }
    'point' {
      if ($entityIndex -lt 1 -or $entityIndex -gt $sketch.SketchPoints.Count) {
        throw "El point index $entityIndex no existe en el sketch '$([string]$sketch.Name)'."
      }

      switch ($pointRole) {
        'point' { return $sketch.SketchPoints.Item($entityIndex) }
        default { throw "pointRole '$pointRole' no es valido para point. Usa point." }
      }
    }
    default {
      throw "entityType '$entityType' no soportado en referencias de punto."
    }
  }
}

function Resolve-SketchEntityReference($sketch, $entityReference) {
  $entityType = [string]$entityReference.entityType
  $entityIndex = [int]$entityReference.entityIndex

  switch ($entityType) {
    'line' {
      if ($entityIndex -lt 1 -or $entityIndex -gt $sketch.SketchLines.Count) {
        throw "El line index $entityIndex no existe en el sketch '$([string]$sketch.Name)'."
      }

      return $sketch.SketchLines.Item($entityIndex)
    }
    'circle' {
      if ($entityIndex -lt 1 -or $entityIndex -gt $sketch.SketchCircles.Count) {
        throw "El circle index $entityIndex no existe en el sketch '$([string]$sketch.Name)'."
      }

      return $sketch.SketchCircles.Item($entityIndex)
    }
    'arc' {
      if ($entityIndex -lt 1 -or $entityIndex -gt $sketch.SketchArcs.Count) {
        throw "El arc index $entityIndex no existe en el sketch '$([string]$sketch.Name)'."
      }

      return $sketch.SketchArcs.Item($entityIndex)
    }
    'point' {
      if ($entityIndex -lt 1 -or $entityIndex -gt $sketch.SketchPoints.Count) {
        throw "El point index $entityIndex no existe en el sketch '$([string]$sketch.Name)'."
      }

      return $sketch.SketchPoints.Item($entityIndex)
    }
    default {
      throw "entityType '$entityType' no soportado en referencias de entidad."
    }
  }
}

function New-SketchEntityCollection($app, $sketch, $entityReferences) {
  $objects = $app.TransientObjects.CreateObjectCollection()

  foreach ($entityReference in $entityReferences) {
    $objects.Add((Resolve-SketchEntityReference $sketch $entityReference)) | Out-Null
  }

  return ,$objects
}

function Get-CollectionCount($collection) {
  try {
    return [int]$collection.Count
  } catch {
    return 0
  }
}

function New-Point2d($app, [double]$x, [double]$y) {
  return $app.TransientGeometry.CreatePoint2d($x, $y)
}

function Get-SketchPointKey($sketchPoint) {
  $unknown = [Runtime.InteropServices.Marshal]::GetIUnknownForObject($sketchPoint)

  try {
    return [string]$unknown.ToInt64()
  } finally {
    [void][Runtime.InteropServices.Marshal]::Release($unknown)
  }
}

function Get-RotatedPoint2d($app, $point, [double]$centerX, [double]$centerY, [double]$angleRadians) {
  $dx = ([double]$point.X - $centerX)
  $dy = ([double]$point.Y - $centerY)
  $cosTheta = [Math]::Cos($angleRadians)
  $sinTheta = [Math]::Sin($angleRadians)

  return (New-Point2d $app ($centerX + ($dx * $cosTheta) - ($dy * $sinTheta)) ($centerY + ($dx * $sinTheta) + ($dy * $cosTheta)))
}

function Move-SketchPointOnce($app, $sketchPoint, [double]$dxCm, [double]$dyCm, $visitedPointKeys) {
  $pointKey = Get-SketchPointKey $sketchPoint
  if ($visitedPointKeys.ContainsKey($pointKey)) {
    return $false
  }

  $geometry = $sketchPoint.Geometry
  $sketchPoint.MoveTo((New-Point2d $app ([double]$geometry.X + $dxCm) ([double]$geometry.Y + $dyCm)))
  $visitedPointKeys[$pointKey] = $true
  return $true
}

function Rotate-SketchPointOnce($app, $sketchPoint, [double]$centerX, [double]$centerY, [double]$angleRadians, $visitedPointKeys) {
  $pointKey = Get-SketchPointKey $sketchPoint
  if ($visitedPointKeys.ContainsKey($pointKey)) {
    return $false
  }

  $sketchPoint.MoveTo((Get-RotatedPoint2d $app $sketchPoint.Geometry $centerX $centerY $angleRadians))
  $visitedPointKeys[$pointKey] = $true
  return $true
}

function Copy-SketchEntityWithTranslation($app, $sketch, $entityReference, [double]$dxCm, [double]$dyCm) {
  $entityType = [string]$entityReference.entityType
  $entity = Resolve-SketchEntityReference $sketch $entityReference

  switch ($entityType) {
    'line' {
      $start = $entity.StartSketchPoint.Geometry
      $end = $entity.EndSketchPoint.Geometry
      $created = $sketch.SketchLines.AddByTwoPoints(
        (New-Point2d $app ([double]$start.X + $dxCm) ([double]$start.Y + $dyCm)),
        (New-Point2d $app ([double]$end.X + $dxCm) ([double]$end.Y + $dyCm))
      )
      $created.Construction = [bool]$entity.Construction
      return $created
    }
    'circle' {
      $center = $entity.CenterSketchPoint.Geometry
      $created = $sketch.SketchCircles.AddByCenterRadius(
        (New-Point2d $app ([double]$center.X + $dxCm) ([double]$center.Y + $dyCm)),
        [double]$entity.Radius
      )
      $created.Construction = [bool]$entity.Construction
      return $created
    }
    'arc' {
      $center = $entity.CenterSketchPoint.Geometry
      $start = $entity.StartSketchPoint.Geometry
      $end = $entity.EndSketchPoint.Geometry
      $counterClockwise = ([double]$entity.SweepAngle -ge 0)
      $created = $sketch.SketchArcs.AddByCenterStartEndPoint(
        (New-Point2d $app ([double]$center.X + $dxCm) ([double]$center.Y + $dyCm)),
        (New-Point2d $app ([double]$start.X + $dxCm) ([double]$start.Y + $dyCm)),
        (New-Point2d $app ([double]$end.X + $dxCm) ([double]$end.Y + $dyCm)),
        $counterClockwise
      )
      $created.Construction = [bool]$entity.Construction
      return $created
    }
    'point' {
      $geometry = $entity.Geometry
      return $sketch.SketchPoints.Add(
        (New-Point2d $app ([double]$geometry.X + $dxCm) ([double]$geometry.Y + $dyCm)),
        [bool]$entity.HoleCenter
      )
    }
    default {
      throw "entityType '$entityType' no soportado para move."
    }
  }
}

function Copy-SketchEntityWithRotation($app, $sketch, $entityReference, [double]$centerX, [double]$centerY, [double]$angleRadians) {
  $entityType = [string]$entityReference.entityType
  $entity = Resolve-SketchEntityReference $sketch $entityReference

  switch ($entityType) {
    'line' {
      $created = $sketch.SketchLines.AddByTwoPoints(
        (Get-RotatedPoint2d $app $entity.StartSketchPoint.Geometry $centerX $centerY $angleRadians),
        (Get-RotatedPoint2d $app $entity.EndSketchPoint.Geometry $centerX $centerY $angleRadians)
      )
      $created.Construction = [bool]$entity.Construction
      return $created
    }
    'circle' {
      $created = $sketch.SketchCircles.AddByCenterRadius(
        (Get-RotatedPoint2d $app $entity.CenterSketchPoint.Geometry $centerX $centerY $angleRadians),
        [double]$entity.Radius
      )
      $created.Construction = [bool]$entity.Construction
      return $created
    }
    'arc' {
      $counterClockwise = ([double]$entity.SweepAngle -ge 0)
      $created = $sketch.SketchArcs.AddByCenterStartEndPoint(
        (Get-RotatedPoint2d $app $entity.CenterSketchPoint.Geometry $centerX $centerY $angleRadians),
        (Get-RotatedPoint2d $app $entity.StartSketchPoint.Geometry $centerX $centerY $angleRadians),
        (Get-RotatedPoint2d $app $entity.EndSketchPoint.Geometry $centerX $centerY $angleRadians),
        $counterClockwise
      )
      $created.Construction = [bool]$entity.Construction
      return $created
    }
    'point' {
      return $sketch.SketchPoints.Add(
        (Get-RotatedPoint2d $app $entity.Geometry $centerX $centerY $angleRadians),
        [bool]$entity.HoleCenter
      )
    }
    default {
      throw "entityType '$entityType' no soportado para rotate."
    }
  }
}

function Resolve-DimensionOrientation([string]$orientation) {
  $normalizedOrientation = if ([string]::IsNullOrWhiteSpace($orientation)) { 'aligned' } else { $orientation.ToLowerInvariant() }

  switch ($normalizedOrientation) {
    'aligned' { return [Inventor.DimensionOrientationEnum]::kAlignedDim }
    'horizontal' { return [Inventor.DimensionOrientationEnum]::kHorizontalDim }
    'vertical' { return [Inventor.DimensionOrientationEnum]::kVerticalDim }
    default { throw "Orientacion de cota no soportada: $orientation" }
  }
}

function Get-CylinderGeometrySummary($geometry) {
  if ($null -eq $geometry) {
    return $null
  }

  $basePoint = $null
  $axisVector = $null
  $radius = $null

  try {
    $basePoint = Get-Point3Summary $geometry.BasePoint
    $axisVector = Get-Vector3Summary $geometry.AxisVector
    $radius = [double]$geometry.Radius
  } catch {
    try {
      $basePointData = New-Object 'double[]' 3
      $axisVectorData = New-Object 'double[]' 3
      [double]$radiusValue = 0
      $geometry.GetCylinderData([ref]$basePointData, [ref]$axisVectorData, [ref]$radiusValue)
      $basePoint = @($basePointData | ForEach-Object { [double]$_ })
      $axisVector = @($axisVectorData | ForEach-Object { [double]$_ })
      $radius = [double]$radiusValue
    } catch {
      return $null
    }
  }

  if (($null -eq $basePoint) -or ($null -eq $axisVector) -or ($null -eq $radius)) {
    return $null
  }

  return [ordered]@{
    basePointCm = $basePoint
    axisVector = $axisVector
    radiusCm = $radius
  }
}

function Get-FaceSummary($face, [int]$index) {
  $normal = $null
  $cylinder = $null

  try {
    $normal = @(
      [double]$face.Geometry.Normal.X,
      [double]$face.Geometry.Normal.Y,
      [double]$face.Geometry.Normal.Z
    )
  } catch {
    $normal = $null
  }

  try {
    $cylinder = Get-CylinderGeometrySummary $face.Geometry
  } catch {
    $cylinder = $null
  }

  return [ordered]@{
    index = $index
    surfaceType = [int]$face.SurfaceType
    surfaceTypeName = Convert-SurfaceTypeName $face.SurfaceType
    area = [double]$face.Evaluator.Area
    normal = $normal
    cylinder = $cylinder
  }
}

function Convert-FeatureOperationLabel($operation) {
  if ($null -eq $operation) {
    return $null
  }

  switch ([int]$operation) {
    ([int][Inventor.PartFeatureOperationEnum]::kJoinOperation) { return 'join' }
    ([int][Inventor.PartFeatureOperationEnum]::kCutOperation) { return 'cut' }
    ([int][Inventor.PartFeatureOperationEnum]::kIntersectOperation) { return 'intersect' }
    ([int][Inventor.PartFeatureOperationEnum]::kNewBodyOperation) { return 'new_body' }
    ([int][Inventor.PartFeatureOperationEnum]::kSurfaceOperation) { return 'surface' }
    default { return [string]$operation }
  }
}

function Convert-ShellDirectionLabel($direction) {
  if ($null -eq $direction) {
    return 'inside'
  }

  switch ([int]$direction) {
    ([int][Inventor.ShellDirectionEnum]::kInsideShellDirection) { return 'inside' }
    ([int][Inventor.ShellDirectionEnum]::kOutsideShellDirection) { return 'outside' }
    ([int][Inventor.ShellDirectionEnum]::kBothSidesShellDirection) { return 'both' }
    default { return [string][int]$direction }
  }
}

function Convert-PatternComputeTypeLabel($computeType) {
  if ($null -eq $computeType) {
    return $null
  }

  switch ([int]$computeType) {
    ([int][Inventor.PatternComputeTypeEnum]::kIdenticalCompute) { return 'identical' }
    ([int][Inventor.PatternComputeTypeEnum]::kOptimizedCompute) { return 'optimized' }
    ([int][Inventor.PatternComputeTypeEnum]::kAdjustToModelCompute) { return 'adjust_to_model' }
    default { return [string][int]$computeType }
  }
}

function Get-FeatureSurfaceBodyIndex($componentDefinition, $feature) {
  try {
    $featureBody = $feature.SurfaceBody
    if ($null -ne $featureBody) {
      for ($i = 1; $i -le $componentDefinition.SurfaceBodies.Count; $i++) {
        if ($componentDefinition.SurfaceBodies.Item($i) -eq $featureBody) {
          return $i
        }
      }
    }
  } catch {
  }

  return 1
}

function Get-SurfaceBodySummary($body, [int]$index) {
  $volume = $null

  try {
    $volume = [double]$body.MassProperties.Volume
  } catch {
    $volume = $null
  }

  return [ordered]@{
    index = $index
    faceCount = [int]$body.Faces.Count
    edgeCount = [int]$body.Edges.Count
    vertexCount = [int]$body.Vertices.Count
    volumeCm3 = $volume
  }
}

function Get-SurfaceBodyValidationSummary($body, [int]$index) {
  $summary = Get-SurfaceBodySummary $body $index
  $rangeBox = $null
  $preciseRangeBox = $null
  $orientedMinimumRangeBox = $null

  try {
    $rangeBox = Get-BoxSummary $body.RangeBox
  } catch {
    $rangeBox = $null
  }

  try {
    $preciseRangeBox = Get-BoxSummary $body.PreciseRangeBox
  } catch {
    $preciseRangeBox = $null
  }

  try {
    $orientedMinimumRangeBox = Get-OrientedBoxSummary $body.OrientedMinimumRangeBox
  } catch {
    $orientedMinimumRangeBox = $null
  }

  return [ordered]@{
    index = [int]$summary.index
    faceCount = [int]$summary.faceCount
    edgeCount = [int]$summary.edgeCount
    vertexCount = [int]$summary.vertexCount
    volumeCm3 = $summary.volumeCm3
    rangeBox = $rangeBox
    preciseRangeBox = $preciseRangeBox
    orientedMinimumRangeBox = $orientedMinimumRangeBox
  }
}

function Get-PartFeatureListEntry($feature, [string]$featureType) {
  $operation = $null
  $bodyCount = $null
  $healthStatusCode = $null
  $healthStatusName = $null
  $healthError = $null

  try {
    $operation = Convert-FeatureOperationLabel $feature.Operation
  } catch {
    $operation = $null
  }

  try {
    $bodyCount = [int]$feature.SurfaceBodies.Count
  } catch {
    try {
      if ($null -ne $feature.SurfaceBody) {
        $bodyCount = 1
      }
    } catch {
      $bodyCount = $null
    }
  }

  try {
    $healthStatusCode = [int]$feature.HealthStatus
    $healthStatusName = Convert-HealthStatusName $feature.HealthStatus
  } catch {
    $healthError = $_.Exception.Message
  }

  return [ordered]@{
    name = [string]$feature.Name
    featureType = $featureType
    suppressed = [bool]$feature.Suppressed
    healthStatusCode = $healthStatusCode
    healthStatusName = $healthStatusName
    healthError = $healthError
    operation = $operation
    bodyCount = $bodyCount
  }
}

function Get-Point3Summary($point) {
  if ($null -eq $point) {
    return $null
  }

  return @(
    [double]$point.X,
    [double]$point.Y,
    [double]$point.Z
  )
}

function Get-Vector3Summary($vector) {
  if ($null -eq $vector) {
    return $null
  }

  return @(
    [double]$vector.X,
    [double]$vector.Y,
    [double]$vector.Z
  )
}

function Get-VectorEnumeratorSummary($vectors) {
  [object[]]$items = @()

  if ($null -eq $vectors) {
    return @()
  }

  try {
    for ($i = 1; $i -le [int]$vectors.Count; $i++) {
      $items += ,(Get-Vector3Summary $vectors.Item($i))
    }
  } catch {
    try {
      foreach ($vector in $vectors) {
        $items += ,(Get-Vector3Summary $vector)
      }
    } catch {
      return @()
    }
  }

  if ($items.Count -eq 0) {
    return @()
  }

  if ($items.Count -eq 1) {
    return ,$items[0]
  }

  return $items
}

function Get-BoxSummary($box) {
  if ($null -eq $box) {
    return $null
  }

  return [ordered]@{
    minPointCm = Get-Point3Summary $box.MinPoint
    maxPointCm = Get-Point3Summary $box.MaxPoint
  }
}

function Get-OrientedBoxSummary($box) {
  if ($null -eq $box) {
    return $null
  }

  return [ordered]@{
    cornerPointCm = Get-Point3Summary $box.CornerPoint
    directionOneCm = Get-Vector3Summary $box.DirectionOne
    directionTwoCm = Get-Vector3Summary $box.DirectionTwo
    directionThreeCm = Get-Vector3Summary $box.DirectionThree
    lengthOneCm = [double]$box.DirectionOne.Length
    lengthTwoCm = [double]$box.DirectionTwo.Length
    lengthThreeCm = [double]$box.DirectionThree.Length
  }
}

function Get-NullableString($value) {
  if ($null -eq $value) {
    return $null
  }

  $text = [string]$value
  if ([string]::IsNullOrWhiteSpace($text)) {
    return $null
  }

  return $text
}

function Try-GetValue([scriptblock]$expression) {
  try {
    return & $expression
  } catch {
    return $null
  }
}

function Get-ApplicationAddInSummary($addin) {
  if ($null -eq $addin) {
    return $null
  }

  $supportsOpen = $null
  $supportsSaveCopyAs = $null
  $supportsOpenInto = $null
  $supportsImportInto = $null
  $isTranslator = $false
  $loadAutomatically = Try-GetValue { [bool]$addin.LoadAutomatically }
  $userUnloadable = Try-GetValue { [bool]$addin.UserUnloadable }

  try {
    $supportsOpen = [bool]$addin.SupportsOpen
    $isTranslator = $true
  } catch {
  }

  try {
    $supportsSaveCopyAs = [bool]$addin.SupportsSaveCopyAs
    $isTranslator = $true
  } catch {
  }

  try {
    $supportsOpenInto = Get-NullableString $addin.SupportsOpenInto
    $isTranslator = $true
  } catch {
  }

  try {
    $supportsImportInto = Get-NullableString $addin.SupportsImportInto
    $isTranslator = $true
  } catch {
  }

  return [ordered]@{
    displayName = Get-NullableString (Try-GetValue { $addin.DisplayName })
    description = Get-NullableString (Try-GetValue { $addin.Description })
    classId = Get-NullableString (Try-GetValue { $addin.ClassIdString })
    clientId = Get-NullableString (Try-GetValue { $addin.ClientId })
    addInType = Try-GetValue { [int]$addin.AddInType }
    activated = [bool](Try-GetValue { $addin.Activated })
    loadAutomatically = $loadAutomatically
    userUnloadable = $userUnloadable
    isTranslator = $isTranslator
    supportsOpen = $supportsOpen
    supportsSaveCopyAs = $supportsSaveCopyAs
    supportsOpenInto = $supportsOpenInto
    supportsImportInto = $supportsImportInto
  }
}

function Resolve-ApplicationAddIn($app, [string]$classId, [string]$displayName) {
  $addIns = @($app.ApplicationAddIns)

  if (-not [string]::IsNullOrWhiteSpace($classId)) {
    try {
      return $app.ApplicationAddIns.ItemById($classId)
    } catch {
    }

    foreach ($candidate in $addIns) {
      $candidateClassId = Get-NullableString (Try-GetValue { $candidate.ClassIdString })
      $candidateClientId = Get-NullableString (Try-GetValue { $candidate.ClientId })

      if ([string]::Equals($candidateClassId, $classId, [System.StringComparison]::OrdinalIgnoreCase) -or
          [string]::Equals($candidateClientId, $classId, [System.StringComparison]::OrdinalIgnoreCase)) {
        return $candidate
      }
    }

    throw "No encontre un add-in con classId/clientId '$classId'."
  }

  if ([string]::IsNullOrWhiteSpace($displayName)) {
    throw "Debes indicar classId o displayName para resolver el add-in."
  }

  $exactMatches = @()
  $partialMatches = @()

  foreach ($candidate in $addIns) {
    $candidateDisplayName = Get-NullableString (Try-GetValue { $candidate.DisplayName })
    if ($null -eq $candidateDisplayName) {
      continue
    }

    if ([string]::Equals($candidateDisplayName, $displayName, [System.StringComparison]::OrdinalIgnoreCase)) {
      $exactMatches += $candidate
      continue
    }

    if ($candidateDisplayName.IndexOf($displayName, [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
      $partialMatches += $candidate
    }
  }

  if ($exactMatches.Count -eq 1) {
    return $exactMatches[0]
  }

  if ($exactMatches.Count -gt 1) {
    throw "El nombre '$displayName' coincide con varios add-ins. Usa classId para evitar ambiguedad."
  }

  if ($partialMatches.Count -eq 1) {
    return $partialMatches[0]
  }

  if ($partialMatches.Count -gt 1) {
    $matchNames = @($partialMatches | ForEach-Object { Get-NullableString (Try-GetValue { $_.DisplayName }) })
    throw ("El nombre '$displayName' es ambiguo. Coincide con: " + ($matchNames -join ", "))
  }

  throw "No encontre un add-in con nombre '$displayName'."
}

function Get-ControlDefinitionSummary($controlDefinition) {
  if ($null -eq $controlDefinition) {
    return $null
  }

  return [ordered]@{
    displayName = Get-NullableString (Try-GetValue { $controlDefinition.DisplayName })
    internalName = Get-NullableString (Try-GetValue { $controlDefinition.InternalName })
    description = Get-NullableString (Try-GetValue { $controlDefinition.DescriptionText })
    clientId = Get-NullableString (Try-GetValue { $controlDefinition.ClientId })
    builtIn = [bool](Try-GetValue { $controlDefinition.BuiltIn })
    enabled = [bool](Try-GetValue { $controlDefinition.Enabled })
    classification = Try-GetValue { [int]$controlDefinition.Classification }
  }
}

function Resolve-ControlDefinition($app, [string]$internalName) {
  if ([string]::IsNullOrWhiteSpace($internalName)) {
    throw 'Debes indicar internalName para resolver el comando.'
  }

  try {
    return $app.CommandManager.ControlDefinitions.Item($internalName)
  } catch {
  }

  foreach ($candidate in $app.CommandManager.ControlDefinitions) {
    $candidateInternalName = Get-NullableString (Try-GetValue { $candidate.InternalName })
    if ([string]::Equals($candidateInternalName, $internalName, [System.StringComparison]::OrdinalIgnoreCase)) {
      return $candidate
    }
  }

  throw "No encontre un comando con internalName '$internalName'."
}

function Get-MeshFeatureSetSummary($meshFeatureSet, [int]$index) {
  if ($null -eq $meshFeatureSet) {
    return $null
  }

  $entityCount = 0
  try {
    $entityCount = [int]$meshFeatureSet.Entities.Count
  } catch {
  }

  return [ordered]@{
    index = $index
    name = Get-NullableString (Try-GetValue { $meshFeatureSet.Name })
    entityCount = $entityCount
    visible = [bool](Try-GetValue { $meshFeatureSet.Visible })
    suppressed = [bool](Try-GetValue { $meshFeatureSet.Suppressed })
    healthStatusCode = Try-GetValue { [int]$meshFeatureSet.HealthStatus }
    rangeBox = Try-GetValue { Get-BoxSummary $meshFeatureSet.RangeBox }
  }
}

function Get-MatrixSummary($matrix) {
  if ($null -eq $matrix) {
    return @(1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0)
  }

  try {
    $cells = New-Object 'double[]' 16
    $matrix.GetMatrixData([ref]$cells)
    if ($cells.Count -eq 16) {
      return @($cells | ForEach-Object { [double]$_ })
    }
  } catch {
  }

  $items = @()
  for ($row = 1; $row -le 4; $row++) {
    for ($column = 1; $column -le 4; $column++) {
      try {
        $items += [double]$matrix.Cell($row, $column)
      } catch {
        if ($row -eq $column) {
          $items += 1.0
        } else {
          $items += 0.0
        }
      }
    }
  }

  return $items
}

function Convert-SlotCenterMarksTypeLabel($centerMarksType) {
  if ($null -eq $centerMarksType) {
    return $null
  }

  switch ([int]$centerMarksType) {
    ([int][Inventor.SlotCenterMarksTypeEnum]::kNoMarkType) { return 'none' }
    ([int][Inventor.SlotCenterMarksTypeEnum]::kCenterMarkType) { return 'center_mark' }
    ([int][Inventor.SlotCenterMarksTypeEnum]::kArcCentersMarkType) { return 'arc_centers' }
    ([int][Inventor.SlotCenterMarksTypeEnum]::kLengthMarkType) { return 'length' }
    default { return [string]$centerMarksType }
  }
}

function Resolve-SlotCenterMarksType([string]$centerMarksType) {
  $normalizedCenterMarksType = if ([string]::IsNullOrWhiteSpace($centerMarksType)) { 'center_mark' } else { $centerMarksType.ToLowerInvariant() }

  switch ($normalizedCenterMarksType) {
    'none' { return [Inventor.SlotCenterMarksTypeEnum]::kNoMarkType }
    'center_mark' { return [Inventor.SlotCenterMarksTypeEnum]::kCenterMarkType }
    'arc_centers' { return [Inventor.SlotCenterMarksTypeEnum]::kArcCentersMarkType }
    'length' { return [Inventor.SlotCenterMarksTypeEnum]::kLengthMarkType }
    default { throw "Center marks type no soportado para slot: $centerMarksType" }
  }
}

function Convert-SeatTypeLabel($seatType) {
  if ($null -eq $seatType) {
    return $null
  }

  switch ([int]$seatType) {
    ([int][Inventor.SeatTypeEnum]::kNoneSeat) { return 'none' }
    ([int][Inventor.SeatTypeEnum]::kCounterboreSeat) { return 'counterbore' }
    ([int][Inventor.SeatTypeEnum]::kCountersinkSeat) { return 'countersink' }
    ([int][Inventor.SeatTypeEnum]::kSpotfaceSeat) { return 'spotface' }
    default { return [string]$seatType }
  }
}

function Convert-PartFeatureExtentTypeLabel($extentType) {
  if ($null -eq $extentType) {
    return $null
  }

  switch ([int]$extentType) {
    ([int][Inventor.PartFeatureExtentEnum]::kThroughAllExtent) { return 'through_all' }
    ([int][Inventor.PartFeatureExtentEnum]::kDistanceExtent) { return 'distance' }
    default { return [string]$extentType }
  }
}

function Get-PointCloudSummary($pointCloud) {
  if ($null -eq $pointCloud) {
    return $null
  }

  return [ordered]@{
    name = Get-NullableString (Try-GetValue { $pointCloud.Name })
    sourceFullFileName = Get-NullableString (Try-GetValue { $pointCloud.SourceFullFileName })
    visible = [bool](Try-GetValue { $pointCloud.Visible })
    scale = [double](Try-GetValue { $pointCloud.Scale })
    density = [int](Try-GetValue { $pointCloud.Density })
    maximumPointCount = [int](Try-GetValue { $pointCloud.MaximumPointCount })
    displayedPointCount = [int](Try-GetValue { $pointCloud.DisplayedPointCount })
    totalPointCount = [int](Try-GetValue { $pointCloud.TotalPointCount })
    regionCount = [int](Try-GetValue { $pointCloud.Regions.Count })
    scanCount = [int](Try-GetValue { $pointCloud.Scans.Count })
    cropCount = [int](Try-GetValue { $pointCloud.Crops.Count })
    transform = Get-MatrixSummary (Try-GetValue { $pointCloud.Transform })
  }
}

function Resolve-HoleTableStyle($stylesManager, [string]$styleName) {
  if ([string]::IsNullOrWhiteSpace($styleName)) {
    return $null
  }

  try {
    return $stylesManager.HoleTableStyles.Item([string]$styleName)
  } catch {
    throw "No existe el estilo de hole table '$styleName'."
  }
}

function Get-HoleTableSummary($holeTable) {
  if ($null -eq $holeTable) {
    return $null
  }

  $position = Try-GetValue { $holeTable.Position }

  return [ordered]@{
    title = Get-NullableString (Try-GetValue { $holeTable.Title })
    parentViewName = Get-NullableString (Try-GetValue { $holeTable.ParentView.Name })
    styleName = Get-NullableString (Try-GetValue { $holeTable.Style.Name })
    rowCount = [int](Try-GetValue { $holeTable.HoleTableRows.Count })
    columnCount = [int](Try-GetValue { $holeTable.HoleTableColumns.Count })
    positionCm = @(
      [double](Try-GetValue { $position.X }),
      [double](Try-GetValue { $position.Y })
    )
    showTitle = [bool](Try-GetValue { $holeTable.ShowTitle })
    includeDrilledHoleFeatures = [bool](Try-GetValue { $holeTable.IncludeDrilledHoleFeatures })
    includeCounterBoreHoleFeatures = [bool](Try-GetValue { $holeTable.IncludeCounterBoreHoleFeatures })
    includeCounterSinkHoleFeatures = [bool](Try-GetValue { $holeTable.IncludeCounterSinkHoleFeatures })
    includeThreadedHoleFeatures = [bool](Try-GetValue { $holeTable.IncludeThreadedHoleFeatures })
    includeCircularCuts = [bool](Try-GetValue { $holeTable.IncludeCircularCuts })
    includeCentermarks = [bool](Try-GetValue { $holeTable.IncludeCentermarks })
    includeRecoveredPunchCenters = [bool](Try-GetValue { $holeTable.IncludeRecoveredPunchCenters })
  }
}

function Get-SlotFeatureSummary($slotFeature) {
  if ($null -eq $slotFeature) {
    return $null
  }

  $definition = Try-GetValue { $slotFeature.Definition }
  $widthExpression = Try-GetValue { [string]$definition.Width.Expression }
  if ($null -eq $widthExpression) {
    $widthExpression = Try-GetValue { [string]$definition.Width }
  }

  $lengthExpression = Try-GetValue { [string]$definition.Length.Expression }
  if ($null -eq $lengthExpression) {
    $lengthExpression = Try-GetValue { [string]$definition.Length }
  }

  $placementDefinition = Try-GetValue { $definition.PlacementDefinition }
  $centerPointCount = 0
  try {
    $centerPointCount = [int]$placementDefinition.SlotCenterPoints.Count
  } catch {
  }

  return [ordered]@{
    name = [string]$slotFeature.Name
    sketchName = Get-NullableString (Try-GetValue { $definition.Sketch.Name })
    centerPointCount = $centerPointCount
    widthExpression = Get-NullableString $widthExpression
    lengthExpression = Get-NullableString $lengthExpression
    extentType = Convert-PartFeatureExtentTypeLabel (Try-GetValue { $definition.ExtentType })
    direction = Convert-RibThicknessDirectionLabel (Try-GetValue { $definition.ExtentDirection })
    seatType = Convert-SeatTypeLabel (Try-GetValue { $definition.SeatType })
    centerMarksType = Convert-SlotCenterMarksTypeLabel (Try-GetValue { $definition.CenterMarksType })
    bodyCount = Try-GetValue { [int]$slotFeature.SurfaceBodies.Count }
  }
}

function Convert-ObjectTypeName($type) {
  try {
    return [System.Enum]::GetName([Inventor.ObjectTypeEnum], [int]$type)
  } catch {
    return $null
  }
}

function Convert-CurveTypeName($type) {
  try {
    return [System.Enum]::GetName([Inventor.CurveTypeEnum], [int]$type)
  } catch {
    return $null
  }
}

function Convert-SurfaceTypeName($type) {
  try {
    return [System.Enum]::GetName([Inventor.SurfaceTypeEnum], [int]$type)
  } catch {
    return $null
  }
}

function Convert-HealthStatusName($status) {
  try {
    return [System.Enum]::GetName([Inventor.HealthStatusEnum], [int]$status)
  } catch {
    return $null
  }
}

function Convert-AngleConstraintSolutionTypeLabel($solutionType) {
  switch ([int]$solutionType) {
    ([int][Inventor.AngleConstraintSolutionTypeEnum]::kDirectedSolution) { return 'directed' }
    ([int][Inventor.AngleConstraintSolutionTypeEnum]::kUndirectedSolution) { return 'undirected' }
    ([int][Inventor.AngleConstraintSolutionTypeEnum]::kReferenceVectorSolution) { return 'reference_vector' }
    default {
      try {
        return [System.Enum]::GetName([Inventor.AngleConstraintSolutionTypeEnum], [int]$solutionType)
      } catch {
        return $null
      }
    }
  }
}

function Resolve-DriveType([string]$driveType) {
  $normalizedDriveType = if ([string]::IsNullOrWhiteSpace($driveType)) { 'offset' } else { $driveType.ToLowerInvariant() }

  switch ($normalizedDriveType) {
    'angle' { return [Inventor.DriveTypeEnum]::kDriveAngleType }
    'angular_position' { return [Inventor.DriveTypeEnum]::kDriveAngularPositionType }
    'linear_position' { return [Inventor.DriveTypeEnum]::kDriveLinearPositionType }
    'offset' { return [Inventor.DriveTypeEnum]::kDriveOffsetType }
    default { throw "Drive type no soportado: $driveType" }
  }
}

function Convert-DriveTypeLabel($driveType) {
  switch ([int]$driveType) {
    ([int][Inventor.DriveTypeEnum]::kDriveAngleType) { return 'angle' }
    ([int][Inventor.DriveTypeEnum]::kDriveAngularPositionType) { return 'angular_position' }
    ([int][Inventor.DriveTypeEnum]::kDriveLinearPositionType) { return 'linear_position' }
    ([int][Inventor.DriveTypeEnum]::kDriveOffsetType) { return 'offset' }
    default {
      try {
        return [System.Enum]::GetName([Inventor.DriveTypeEnum], [int]$driveType)
      } catch {
        return $null
      }
    }
  }
}

function Resolve-DriveIncrementType([string]$incrementType) {
  $normalizedIncrementType = if ([string]::IsNullOrWhiteSpace($incrementType)) { 'amount_of_value' } else { $incrementType.ToLowerInvariant() }

  switch ($normalizedIncrementType) {
    'amount_of_value' { return [Inventor.IncrementTypeEnum]::kIncrementAsAmountOfValue }
    'number_of_steps' { return [Inventor.IncrementTypeEnum]::kIncrementAsNumberOfSteps }
    default { throw "Increment type no soportado: $incrementType" }
  }
}

function Convert-DriveIncrementTypeLabel($incrementType) {
  switch ([int]$incrementType) {
    ([int][Inventor.IncrementTypeEnum]::kIncrementAsAmountOfValue) { return 'amount_of_value' }
    ([int][Inventor.IncrementTypeEnum]::kIncrementAsNumberOfSteps) { return 'number_of_steps' }
    default {
      try {
        return [System.Enum]::GetName([Inventor.IncrementTypeEnum], [int]$incrementType)
      } catch {
        return $null
      }
    }
  }
}

function Resolve-AssemblyJointType([string]$jointType) {
  $normalizedJointType = if ([string]::IsNullOrWhiteSpace($jointType)) { 'rigid' } else { $jointType.ToLowerInvariant() }

  switch ($normalizedJointType) {
    'rigid' { return [Inventor.AssemblyJointTypeEnum]::kRigidJointType }
    'revolute' { return [Inventor.AssemblyJointTypeEnum]::kRotationalJointType }
    'slider' { return [Inventor.AssemblyJointTypeEnum]::kSlideJointType }
    'cylindrical' { return [Inventor.AssemblyJointTypeEnum]::kCylindricalJointType }
    'planar' { return [Inventor.AssemblyJointTypeEnum]::kPlanarJointType }
    'ball' { return [Inventor.AssemblyJointTypeEnum]::kBallJointType }
    default { throw "Joint type no soportado: $jointType" }
  }
}

function Convert-AssemblyJointTypeLabel($jointType) {
  switch ([int]$jointType) {
    ([int][Inventor.AssemblyJointTypeEnum]::kRigidJointType) { return 'rigid' }
    ([int][Inventor.AssemblyJointTypeEnum]::kRotationalJointType) { return 'revolute' }
    ([int][Inventor.AssemblyJointTypeEnum]::kSlideJointType) { return 'slider' }
    ([int][Inventor.AssemblyJointTypeEnum]::kCylindricalJointType) { return 'cylindrical' }
    ([int][Inventor.AssemblyJointTypeEnum]::kPlanarJointType) { return 'planar' }
    ([int][Inventor.AssemblyJointTypeEnum]::kBallJointType) { return 'ball' }
    default { return Convert-AssemblyJointTypeName $jointType }
  }
}

function Resolve-PointIntent([string]$pointIntent) {
  $normalizedPointIntent = if ([string]::IsNullOrWhiteSpace($pointIntent)) { 'mid' } else { $pointIntent.ToLowerInvariant() }

  switch ($normalizedPointIntent) {
    'start' { return [Inventor.PointIntentEnum]::kStartPointIntent }
    'mid' { return [Inventor.PointIntentEnum]::kMidPointIntent }
    'end' { return [Inventor.PointIntentEnum]::kEndPointIntent }
    'center' { return [Inventor.PointIntentEnum]::kCenterPointIntent }
    'axis_start' { return [Inventor.PointIntentEnum]::kAxisStartPointIntent }
    'axis_mid' { return [Inventor.PointIntentEnum]::kAxisMidPointIntent }
    'axis_end' { return [Inventor.PointIntentEnum]::kAxisEndPointIntent }
    'planar_face_center' { return [Inventor.PointIntentEnum]::kPlanarFaceCenterPointIntent }
    default { throw "Point intent no soportado: $pointIntent" }
  }
}

function Convert-AssemblyConstraintTypeLabel($type) {
  switch ([int]$type) {
    ([int][Inventor.ObjectTypeEnum]::kMateConstraintObject) { return 'mate' }
    ([int][Inventor.ObjectTypeEnum]::kFlushConstraintObject) { return 'flush' }
    ([int][Inventor.ObjectTypeEnum]::kAngleConstraintObject) { return 'angle' }
    ([int][Inventor.ObjectTypeEnum]::kInsertConstraintObject) { return 'insert' }
    ([int][Inventor.ObjectTypeEnum]::kTangentConstraintObject) { return 'tangent' }
    ([int][Inventor.ObjectTypeEnum]::kTransitionalConstraintObject) { return 'transitional' }
    ([int][Inventor.ObjectTypeEnum]::kRotateRotateConstraintObject) { return 'rotate_rotate' }
    ([int][Inventor.ObjectTypeEnum]::kRotateTranslateConstraintObject) { return 'rotate_translate' }
    ([int][Inventor.ObjectTypeEnum]::kCustomConstraintObject) { return 'custom' }
    ([int][Inventor.ObjectTypeEnum]::kSymmetryConstraintObject) { return 'symmetry' }
    default { return Convert-ObjectTypeName $type }
  }
}

function Convert-AssemblyJointTypeName($jointType) {
  try {
    return [System.Enum]::GetName([Inventor.AssemblyJointTypeEnum], [int]$jointType)
  } catch {
    return $null
  }
}

function Test-IsHealthyRelationship([int]$healthStatusCode) {
  return ($healthStatusCode -eq [int][Inventor.HealthStatusEnum]::kUpToDateHealth)
}

function Get-AssemblyConstraintSummary($constraint) {
  $occurrenceOne = $null
  $occurrenceTwo = $null

  try {
    $occurrenceOne = [string]$constraint.OccurrenceOne.Name
  } catch {
    $occurrenceOne = $null
  }

  try {
    $occurrenceTwo = [string]$constraint.OccurrenceTwo.Name
  } catch {
    $occurrenceTwo = $null
  }

  return [ordered]@{
    name = [string]$constraint.Name
    objectTypeCode = [int]$constraint.Type
    objectTypeName = Convert-ObjectTypeName $constraint.Type
    constraintType = Convert-AssemblyConstraintTypeLabel $constraint.Type
    occurrenceOne = $occurrenceOne
    occurrenceTwo = $occurrenceTwo
    suppressed = [bool]$constraint.Suppressed
    visible = [bool]$constraint.Visible
    healthStatusCode = [int]$constraint.HealthStatus
    healthStatusName = Convert-HealthStatusName $constraint.HealthStatus
  }
}

function Get-AssemblyJointSummary($joint) {
  $occurrenceOne = $null
  $occurrenceTwo = $null

  try {
    $occurrenceOne = [string]$joint.OccurrenceOne.Name
  } catch {
    $occurrenceOne = $null
  }

  try {
    $occurrenceTwo = [string]$joint.OccurrenceTwo.Name
  } catch {
    $occurrenceTwo = $null
  }

  return [ordered]@{
    name = [string]$joint.Name
    jointTypeCode = [int]$joint.Definition.JointType
    jointTypeName = Convert-AssemblyJointTypeName $joint.Definition.JointType
    occurrenceOne = $occurrenceOne
    occurrenceTwo = $occurrenceTwo
    suppressed = [bool]$joint.Suppressed
    visible = [bool]$joint.Visible
    locked = [bool]$joint.Locked
    healthStatusCode = [int]$joint.HealthStatus
    healthStatusName = Convert-HealthStatusName $joint.HealthStatus
  }
}

function Get-DrivenRelationshipSummary([string]$relationshipType, $relationship) {
  if ([string]::Equals($relationshipType, 'joint', [System.StringComparison]::OrdinalIgnoreCase)) {
    $summary = Get-AssemblyJointSummary $relationship
    return [ordered]@{
      relationshipType = 'joint'
      name = [string]$summary.name
      kind = $summary.jointTypeName
      occurrenceOne = $summary.occurrenceOne
      occurrenceTwo = $summary.occurrenceTwo
      suppressed = [bool]$summary.suppressed
      visible = [bool]$summary.visible
      healthStatusCode = [int]$summary.healthStatusCode
      healthStatusName = $summary.healthStatusName
    }
  }

  $summary = Get-AssemblyConstraintSummary $relationship
  return [ordered]@{
    relationshipType = 'constraint'
    name = [string]$summary.name
    kind = $summary.constraintType
    occurrenceOne = $summary.occurrenceOne
    occurrenceTwo = $summary.occurrenceTwo
    suppressed = [bool]$summary.suppressed
    visible = [bool]$summary.visible
    healthStatusCode = [int]$summary.healthStatusCode
    healthStatusName = $summary.healthStatusName
  }
}

function Get-DriveSettingsSummary($driveSettings) {
  $incrementTypeLabel = $null
  $incrementValue = $null

  try {
    $incrementType = 0
    $increment = ''
    $driveSettings.GetIncrement([ref]$incrementType, [ref]$increment)
    $incrementTypeLabel = Convert-DriveIncrementTypeLabel $incrementType
    $incrementValue = if ([string]::IsNullOrWhiteSpace([string]$increment)) { $null } else { [string]$increment }
  } catch {
    $incrementTypeLabel = $null
    $incrementValue = $null
  }

  return [ordered]@{
    isInitialized = [bool]$driveSettings.IsInitialized
    driveType = Convert-DriveTypeLabel $driveSettings.DriveType
    startValue = [string]$driveSettings.StartValue
    endValue = [string]$driveSettings.EndValue
    incrementType = $incrementTypeLabel
    increment = $incrementValue
    collisionDetection = [bool]$driveSettings.CollisionDetection
    driveAdaptivity = [bool]$driveSettings.DriveAdaptivity
    pauseDelay = [double]$driveSettings.PauseDelay
    repetitionCount = [int]$driveSettings.RepetitionCount
    repetitionStartEndStart = [bool]$driveSettings.RepetitionStartEndStart
  }
}

function Get-AssemblyJointDetailSummary($joint) {
  $definition = $joint.Definition

  $gap = $null
  $linearPosition = $null
  $angularPosition = $null
  $linearStartLimit = $null
  $linearEndLimit = $null
  $angularStartLimit = $null
  $angularEndLimit = $null

  try { $gap = [string]$definition.Gap.Expression } catch { $gap = $null }
  try { $linearPosition = [string]$definition.LinearPosition.Expression } catch { $linearPosition = $null }
  try { $angularPosition = [string]$definition.AngularPosition.Expression } catch { $angularPosition = $null }
  try { if ([bool]$definition.HasLinearPositionStartLimit) { $linearStartLimit = [string]$definition.LinearPositionStartLimit.Expression } } catch { $linearStartLimit = $null }
  try { if ([bool]$definition.HasLinearPositionEndLimit) { $linearEndLimit = [string]$definition.LinearPositionEndLimit.Expression } } catch { $linearEndLimit = $null }
  try { if ([bool]$definition.HasAngularPositionLimits) { $angularStartLimit = [string]$definition.AngularPositionStartLimit.Expression } } catch { $angularStartLimit = $null }
  try { if ([bool]$definition.HasAngularPositionLimits) { $angularEndLimit = [string]$definition.AngularPositionEndLimit.Expression } } catch { $angularEndLimit = $null }
  try { $occurrenceOneName = [string]$joint.OccurrenceOne.Name } catch { $occurrenceOneName = $null }
  try { $occurrenceTwoName = [string]$joint.OccurrenceTwo.Name } catch { $occurrenceTwoName = $null }
  try { $hasLinearPositionStartLimit = [bool]$definition.HasLinearPositionStartLimit } catch { $hasLinearPositionStartLimit = $false }
  try { $hasLinearPositionEndLimit = [bool]$definition.HasLinearPositionEndLimit } catch { $hasLinearPositionEndLimit = $false }
  try { $hasAngularPositionLimits = [bool]$definition.HasAngularPositionLimits } catch { $hasAngularPositionLimits = $false }

  return [ordered]@{
    name = [string]$joint.Name
    jointType = Convert-AssemblyJointTypeLabel $definition.JointType
    occurrenceOne = $occurrenceOneName
    occurrenceTwo = $occurrenceTwoName
    visible = [bool]$joint.Visible
    suppressed = [bool]$joint.Suppressed
    locked = [bool]$joint.Locked
    healthStatusCode = [int]$joint.HealthStatus
    healthStatusName = Convert-HealthStatusName $joint.HealthStatus
    flipOriginDirection = [bool]$definition.FlipOriginDirection
    flipAlignmentDirection = [bool]$definition.FlipAlignmentDirection
    gap = $gap
    linearPosition = $linearPosition
    angularPosition = $angularPosition
    hasLinearPositionStartLimit = $hasLinearPositionStartLimit
    linearPositionStartLimit = $linearStartLimit
    hasLinearPositionEndLimit = $hasLinearPositionEndLimit
    linearPositionEndLimit = $linearEndLimit
    hasAngularPositionLimits = $hasAngularPositionLimits
    angularPositionStartLimit = $angularStartLimit
    angularPositionEndLimit = $angularEndLimit
  }
}

function Get-DrivenRelationshipCurrentValue([string]$relationshipType, $relationship) {
  if ([string]::Equals($relationshipType, 'joint', [System.StringComparison]::OrdinalIgnoreCase)) {
    $summary = Get-AssemblyJointDetailSummary $relationship

    if (-not [string]::IsNullOrWhiteSpace($summary.angularPosition)) {
      return $summary.angularPosition
    }

    if (-not [string]::IsNullOrWhiteSpace($summary.linearPosition)) {
      return $summary.linearPosition
    }

    return $summary.gap
  }

  switch ([int]$relationship.Type) {
    ([int][Inventor.ObjectTypeEnum]::kMateConstraintObject) { return [string]$relationship.Offset.Expression }
    ([int][Inventor.ObjectTypeEnum]::kFlushConstraintObject) { return [string]$relationship.Offset.Expression }
    ([int][Inventor.ObjectTypeEnum]::kAngleConstraintObject) { return [string]$relationship.Angle.Expression }
    ([int][Inventor.ObjectTypeEnum]::kInsertConstraintObject) { return [string]$relationship.Distance.Expression }
    ([int][Inventor.ObjectTypeEnum]::kTangentConstraintObject) { return [string]$relationship.Offset.Expression }
    default { return $null }
  }
}

function Get-ConstraintLimitsSummary($constraint) {
  try {
    $limits = $constraint.ConstraintLimits
  } catch {
    throw "El constraint '$([string]$constraint.Name)' no expone ConstraintLimits."
  }

  $minimumEnabled = $false
  $minimumExpression = $null
  $maximumEnabled = $false
  $maximumExpression = $null

  try {
    $minimumEnabled = [bool]$limits.MinimumEnabled
  } catch {
    $minimumEnabled = $false
  }

  if ($minimumEnabled) {
    try {
      $minimumExpression = [string]$limits.Minimum.Expression
    } catch {
      $minimumExpression = $null
    }
  }

  try {
    $maximumEnabled = [bool]$limits.MaximumEnabled
  } catch {
    $maximumEnabled = $false
  }

  if ($maximumEnabled) {
    try {
      $maximumExpression = [string]$limits.Maximum.Expression
    } catch {
      $maximumExpression = $null
    }
  }

  return [ordered]@{
    minimumEnabled = $minimumEnabled
    minimumExpression = $minimumExpression
    maximumEnabled = $maximumEnabled
    maximumExpression = $maximumExpression
  }
}

function Get-OccurrenceDofSummary($occurrence) {
  $translationDegreesCount = 0
  $rotationDegreesCount = 0
  $translationVectors = $null
  $rotationVectors = $null
  $dofCenter = $null
  $available = $true
  $error = $null

  try {
    $occurrence.GetDegreesOfFreedom(
      [ref]$translationDegreesCount,
      [ref]$translationVectors,
      [ref]$rotationDegreesCount,
      [ref]$rotationVectors,
      [ref]$dofCenter
    )
  } catch {
    $available = $false
    $error = $_.Exception.Message
  }

  $translationVectorSummaries = @(Get-VectorEnumeratorSummary $translationVectors)
  $rotationVectorSummaries = @(Get-VectorEnumeratorSummary $rotationVectors)

  return [ordered]@{
    name = [string]$occurrence.Name
    grounded = [bool]$occurrence.Grounded
    suppressed = [bool]$occurrence.Suppressed
    available = $available
    translationDegreesCount = [int]$translationDegreesCount
    rotationDegreesCount = [int]$rotationDegreesCount
    translationVectorsCm = $translationVectorSummaries
    rotationVectorsCm = $rotationVectorSummaries
    dofCenterCm = Get-Point3Summary $dofCenter
    hasAnyDegreesOfFreedom = (([int]$translationDegreesCount + [int]$rotationDegreesCount) -gt 0)
    error = $error
  }
}

function Get-OccurrencePairKey([string]$occurrenceOne, [string]$occurrenceTwo) {
  if ([string]::Compare($occurrenceOne, $occurrenceTwo, $true) -le 0) {
    return "$occurrenceOne|$occurrenceTwo"
  }

  return "$occurrenceTwo|$occurrenceOne"
}

function Get-SelectedAssemblyOccurrences($componentDefinition, $occurrenceNames) {
  $selectedOccurrences = @()

  if ($null -ne $occurrenceNames) {
    foreach ($occurrenceName in $occurrenceNames) {
      $selectedOccurrences += Get-OccurrenceRequired $componentDefinition ([string]$occurrenceName)
    }
  } else {
    foreach ($occurrence in $componentDefinition.Occurrences) {
      if (-not [bool]$occurrence.Suppressed) {
        $selectedOccurrences += $occurrence
      }
    }
  }

  return $selectedOccurrences
}

function Get-OccurrenceDistanceSweepSummary($app, $selectedOccurrences, $clearanceThresholdCm) {
  $minimumDistance = $null
  $minimumPair = $null
  $nearMisses = @()

  for ($i = 0; $i -lt $selectedOccurrences.Count; $i++) {
    for ($j = $i + 1; $j -lt $selectedOccurrences.Count; $j++) {
      $occurrenceOne = $selectedOccurrences[$i]
      $occurrenceTwo = $selectedOccurrences[$j]
      $status = 'ok'
      $distance = $null
      $error = $null

      try {
        $distance = [double]$app.MeasureTools.GetMinimumDistance($occurrenceOne, $occurrenceTwo)

        if ($distance -le 0) {
          $status = 'coincident_or_touching'
        }
      } catch {
        $status = 'error'
        $distance = $null
        $error = $_.Exception.Message
      }

      if (($null -ne $distance) -and (($null -eq $minimumDistance) -or ($distance -lt $minimumDistance))) {
        $minimumDistance = $distance
        $minimumPair = @([string]$occurrenceOne.Name, [string]$occurrenceTwo.Name)
      }

      if (($null -ne $clearanceThresholdCm) -and ($status -ne 'error') -and ($null -ne $distance) -and ($distance -lt [double]$clearanceThresholdCm)) {
        $nearMisses += [ordered]@{
          occurrenceOne = [string]$occurrenceOne.Name
          occurrenceTwo = [string]$occurrenceTwo.Name
          distanceCm = $distance
          status = $status
          error = $error
        }
      }
    }
  }

  return [ordered]@{
    minimumDistanceCm = $minimumDistance
    minimumDistancePair = $minimumPair
    nearMisses = $nearMisses
  }
}

function New-OccurrenceObjectCollection($app, $occurrences) {
  $collection = $app.TransientObjects.CreateObjectCollection()

  foreach ($occurrence in @($occurrences)) {
    if ($null -ne $occurrence) {
      $collection.Add($occurrence) | Out-Null
    }
  }

  return $collection
}

function Convert-InterferenceResultsToSummaries($interferenceResults) {
  $interferences = @()

  if ($null -eq $interferenceResults) {
    return @()
  }

  for ($i = 1; $i -le [int]$interferenceResults.Count; $i++) {
    $pairResult = $interferenceResults.Item($i)
    $bodySummary = $null

    try {
      if ($null -ne $pairResult.InterferenceBody) {
        $bodySummary = Get-SurfaceBodySummary $pairResult.InterferenceBody 1
      }
    } catch {
      $bodySummary = $null
    }

    $interferences += [ordered]@{
      occurrenceOne = [string]$pairResult.OccurrenceOne.Name
      occurrenceTwo = [string]$pairResult.OccurrenceTwo.Name
      volumeCm3 = [double]$pairResult.Volume
      centroidCm = Get-Point3Summary $pairResult.Centroid
      interferenceBody = $bodySummary
    }
  }

  return @($interferences)
}

function Get-InterferenceAnalysisReport($app, $componentDefinition, $selectedOccurrences) {
  [object[]]$occurrences = @($selectedOccurrences | Where-Object { $null -ne $_ })
  $interferences = @()
  $analysisErrors = @()
  $method = 'skipped'
  $selectedNames = @($occurrences | ForEach-Object { [string]$_.Name })

  if ($occurrences.Count -lt 2) {
    return [ordered]@{
      method = $method
      errors = @()
      interferences = @()
    }
  }

  $checkSet = New-OccurrenceObjectCollection $app $occurrences

  try {
    $method = 'single_set'
    $results = $componentDefinition.AnalyzeInterference($checkSet)
    $interferences = Convert-InterferenceResultsToSummaries $results

    return [ordered]@{
      method = $method
      errors = @()
      interferences = @($interferences)
    }
  } catch {
    $method = 'pair_fallback'
    $analysisErrors += [ordered]@{
      occurrenceOne = $null
      occurrenceTwo = $null
      occurrenceNames = $selectedNames
      stage = 'all'
      error = $_.Exception.Message
    }
  }

  for ($i = 0; $i -lt $occurrences.Count; $i++) {
    for ($j = $i + 1; $j -lt $occurrences.Count; $j++) {
      $occurrenceOne = $occurrences[$i]
      $occurrenceTwo = $occurrences[$j]
      $setOne = New-OccurrenceObjectCollection $app @($occurrenceOne)
      $setTwo = New-OccurrenceObjectCollection $app @($occurrenceTwo)

      try {
        $pairResults = $componentDefinition.AnalyzeInterference($setOne, $setTwo)
        $interferences += @(Convert-InterferenceResultsToSummaries $pairResults)
      } catch {
        $analysisErrors += [ordered]@{
          occurrenceOne = [string]$occurrenceOne.Name
          occurrenceTwo = [string]$occurrenceTwo.Name
          occurrenceNames = @([string]$occurrenceOne.Name, [string]$occurrenceTwo.Name)
          stage = 'pair'
          error = $_.Exception.Message
        }
      }
    }
  }

  return [ordered]@{
    method = $method
    errors = @($analysisErrors)
    interferences = @($interferences)
  }
}

function Get-InterferenceSummaries($app, $componentDefinition, $selectedOccurrences) {
  $report = Get-InterferenceAnalysisReport $app $componentDefinition $selectedOccurrences
  return @($report.interferences)
}

function Get-CameraState($app, $camera) {
  return [ordered]@{
    eye = $app.TransientGeometry.CreatePoint(
      [double]$camera.Eye.X,
      [double]$camera.Eye.Y,
      [double]$camera.Eye.Z
    )
    target = $app.TransientGeometry.CreatePoint(
      [double]$camera.Target.X,
      [double]$camera.Target.Y,
      [double]$camera.Target.Z
    )
    upVector = $app.TransientGeometry.CreateVector(
      [double]$camera.UpVector.X,
      [double]$camera.UpVector.Y,
      [double]$camera.UpVector.Z
    ).AsUnitVector()
    perspective = [bool]$camera.Perspective
  }
}

function Restore-CameraState($camera, $state) {
  if ($null -eq $state) {
    return
  }

  $camera.Eye = $state.eye
  $camera.Target = $state.target
  $camera.UpVector = $state.upVector
  $camera.Perspective = [bool]$state.perspective
  $camera.ApplyWithoutTransition()
}


function Get-OccurrenceSummary($occurrence) {
  $fullFileName = $null
  $rangeBox = $null
  $preciseRangeBox = $null
  $orientedMinimumRangeBox = $null
  $translationCm = @(0.0, 0.0, 0.0)
  $transformation = @(1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0)

  try {
    if (-not [string]::IsNullOrWhiteSpace($occurrence.Definition.Document.FullFileName)) {
      $fullFileName = [string]$occurrence.Definition.Document.FullFileName
    }
  } catch {
    $fullFileName = $null
  }

  try {
    $rangeBox = Get-BoxSummary $occurrence.RangeBox
  } catch {
    $rangeBox = $null
  }

  try {
    $preciseRangeBox = Get-BoxSummary $occurrence.PreciseRangeBox
  } catch {
    $preciseRangeBox = $null
  }

  try {
    $orientedMinimumRangeBox = Get-OrientedBoxSummary $occurrence.OrientedMinimumRangeBox
  } catch {
    $orientedMinimumRangeBox = $null
  }

  try {
    $transform = $occurrence.Transformation
    $translationCm = @(
      [double]$transform.Translation.X,
      [double]$transform.Translation.Y,
      [double]$transform.Translation.Z
    )
    $transformation = Get-MatrixSummary $transform
  } catch {
    $translationCm = @(0.0, 0.0, 0.0)
    $transformation = @(1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0)
  }

  return [ordered]@{
    name = [string]$occurrence.Name
    fullFileName = $fullFileName
    documentType = [int]$occurrence.DefinitionDocumentType
    documentTypeName = Get-DocumentTypeName([int]$occurrence.DefinitionDocumentType)
    grounded = [bool]$occurrence.Grounded
    suppressed = [bool]$occurrence.Suppressed
    visible = [bool]$occurrence.Visible
    translationCm = $translationCm
    transformation = $transformation
    rangeBox = $rangeBox
    preciseRangeBox = $preciseRangeBox
    orientedMinimumRangeBox = $orientedMinimumRangeBox
  }
}

function Resolve-CaptureViewOrientation([string]$viewName) {
  switch ($viewName) {
    'front' { return [Inventor.ViewOrientationTypeEnum]::kFrontViewOrientation }
    'back' { return [Inventor.ViewOrientationTypeEnum]::kBackViewOrientation }
    'left' { return [Inventor.ViewOrientationTypeEnum]::kLeftViewOrientation }
    'right' { return [Inventor.ViewOrientationTypeEnum]::kRightViewOrientation }
    'top' { return [Inventor.ViewOrientationTypeEnum]::kTopViewOrientation }
    'bottom' { return [Inventor.ViewOrientationTypeEnum]::kBottomViewOrientation }
    'iso_top_right' { return [Inventor.ViewOrientationTypeEnum]::kIsoTopRightViewOrientation }
    'iso_top_left' { return [Inventor.ViewOrientationTypeEnum]::kIsoTopLeftViewOrientation }
    default { throw "Vista no soportada: $viewName" }
  }
}

function Resolve-SectionViewType([string]$sectionType) {
  $normalizedSectionType = if ([string]::IsNullOrWhiteSpace($sectionType)) { 'half' } else { $sectionType.ToLowerInvariant() }

  switch ($normalizedSectionType) {
    'half' { return [Inventor.SectionViewTypeEnum]::kHalfSectionViewType }
    'quarter' { return [Inventor.SectionViewTypeEnum]::kQuarterSectionViewType }
    'three_quarter' { return [Inventor.SectionViewTypeEnum]::kThreeQuarterSectionViewType }
    default { throw "Section view type no soportado: $sectionType" }
  }
}

function Resolve-TranslatorAddIn($app, [string]$format) {
  $normalizedFormat = if ([string]::IsNullOrWhiteSpace($format)) { '' } else { $format.ToLowerInvariant() }

  switch ($normalizedFormat) {
    'step' { return $app.ApplicationAddIns.ItemById('${STEP_TRANSLATOR_ADDIN}') }
    'stl' { return $app.ApplicationAddIns.ItemById('${STL_TRANSLATOR_ADDIN}') }
    'pdf' { return $app.ApplicationAddIns.ItemById('${PDF_TRANSLATOR_ADDIN}') }
    default { throw "Formato de exportacion no soportado: $format" }
  }
}

function Resolve-MeshImportTranslatorAddIn($app, [string]$format) {
  $normalizedFormat = if ([string]::IsNullOrWhiteSpace($format)) { '' } else { $format.ToLowerInvariant() }

  switch ($normalizedFormat) {
    'stl' { return $app.ApplicationAddIns.ItemById('${STL_IMPORT_TRANSLATOR_ADDIN}') }
    'obj' { return $app.ApplicationAddIns.ItemById('${OBJ_IMPORT_TRANSLATOR_ADDIN}') }
    default { throw "Formato de malla no soportado: $format" }
  }
}

function Assert-FormatCompatible($doc, [string]$format) {
  $normalizedFormat = if ([string]::IsNullOrWhiteSpace($format)) { '' } else { $format.ToLowerInvariant() }

  switch ($normalizedFormat) {
    'step' {
      if (([int]$doc.DocumentType -ne 12290) -and ([int]$doc.DocumentType -ne 12291)) {
        throw 'STEP solo se soporta por ahora para piezas y ensamblajes.'
      }
    }
    'stl' {
      if ([int]$doc.DocumentType -ne 12290) {
        throw 'STL solo se soporta por ahora para piezas.'
      }
    }
    'pdf' {
      if ([int]$doc.DocumentType -ne 12292) {
        throw 'PDF solo se soporta por ahora para drawings.'
      }
    }
    default {
      throw "Formato de exportacion no soportado: $format"
    }
  }
}

${body}
`.trim();

  const command = await runPowerShell(script, timeoutMs);

  if (command.exitCode !== 0) {
    throw new Error(command.stderr || command.stdout || "Inventor devolvio un error.");
  }

  return {
    stdout: command.stdout,
    stderr: command.stderr,
    result: extractMarkedJson<T>(command.stdout),
  };
}

export async function getInventorStatus(): Promise<InventorCommandResult<InventorStatus>> {
  return runInventorJson<InventorStatus>(`
$connection = Connect-Inventor $true $true
$app = $connection.app
$documentsCount = 0
$activeDocument = $null
$version = $null
$visible = $true

try {
  $documentsCount = [int]$app.Documents.Count
} catch {
  $documentsCount = 0
}

try {
  $version = [string]$app.SoftwareVersion.DisplayVersion
} catch {
  $version = 'unknown'
}

try {
  $visible = [bool]$app.Visible
} catch {
  $visible = $true
}

if ($documentsCount -gt 0) {
  try {
    $activeDocument = Get-DocumentSummary $app.ActiveDocument
  } catch {
    $activeDocument = $null
  }
}

$result = [ordered]@{
  version = $version
  visible = $visible
  startedNewSession = [bool]$connection.startedNewSession
  connectedToActiveSession = [bool]$connection.connectedToActiveSession
  documentsCount = $documentsCount
  activeDocument = $activeDocument
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`);
}

export async function getInventorActiveDocument(): Promise<
  InventorCommandResult<{ document: InventorDocumentSummary }>
> {
  return runInventorJson<{ document: InventorDocumentSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-ActiveDocumentRequired $app

$result = [ordered]@{
  document = Get-DocumentSummary $doc
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`);
}

export async function listInventorDocuments(): Promise<InventorCommandResult<{ documents: InventorDocumentSummary[] }>> {
  return runInventorJson<{ documents: InventorDocumentSummary[] }>(`
$connection = Connect-Inventor $true $true
$app = $connection.app

$documents = @()
foreach ($doc in $app.Documents) {
  $documents += Get-DocumentSummary $doc
}

$result = [ordered]@{
  documents = $documents
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`);
}

export async function listInventorAddIns(options?: {
  search?: string;
  activatedOnly?: boolean;
  translatorsOnly?: boolean;
  limit?: number;
}): Promise<InventorCommandResult<{ addIns: InventorApplicationAddInSummary[] }>> {
  const payload = JSON.stringify({
    search: options?.search ?? null,
    activatedOnly: options?.activatedOnly ?? false,
    translatorsOnly: options?.translatorsOnly ?? false,
    limit: options?.limit ?? 100,
  });

  return runInventorJson<{ addIns: InventorApplicationAddInSummary[] }>(`
$connection = Connect-Inventor $true $true
$app = $connection.app
$payload = ConvertFrom-Json @'
${payload}
'@
$search = Get-NullableString $payload.search
$activatedOnly = if ($null -eq $payload.activatedOnly) { $false } else { [bool]$payload.activatedOnly }
$translatorsOnly = if ($null -eq $payload.translatorsOnly) { $false } else { [bool]$payload.translatorsOnly }
$limit = if ($null -eq $payload.limit) { 100 } else { [int]$payload.limit }

$addIns = @()
foreach ($addIn in $app.ApplicationAddIns) {
  $summary = Get-ApplicationAddInSummary $addIn

  if ($activatedOnly -and (-not $summary.activated)) {
    continue
  }

  if ($translatorsOnly -and (-not $summary.isTranslator)) {
    continue
  }

  if ($null -ne $search) {
    $matched = $false
    foreach ($candidate in @($summary.displayName, $summary.description, $summary.classId, $summary.clientId)) {
      if (($null -ne $candidate) -and ($candidate.IndexOf($search, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)) {
        $matched = $true
        break
      }
    }

    if (-not $matched) {
      continue
    }
  }

  $addIns += $summary
}

$addIns = @($addIns | Sort-Object displayName, classId)
if (($limit -gt 0) -and ($addIns.Count -gt $limit)) {
  $addIns = @($addIns | Select-Object -First $limit)
}

$result = [ordered]@{
  addIns = $addIns
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`);
}

export async function activateInventorAddIn(input: {
  classId?: string;
  displayName?: string;
}): Promise<InventorCommandResult<{ addIn: InventorApplicationAddInSummary }>> {
  const payload = JSON.stringify({
    classId: input.classId ?? null,
    displayName: input.displayName ?? null,
  });

  return runInventorJson<{ addIn: InventorApplicationAddInSummary }>(`
$connection = Connect-Inventor $true $true
$app = $connection.app
$payload = ConvertFrom-Json @'
${payload}
'@
$classId = Get-NullableString $payload.classId
$displayName = Get-NullableString $payload.displayName
$addIn = Resolve-ApplicationAddIn $app $classId $displayName

if (-not [bool]$addIn.Activated) {
  $addIn.Activate()
}

$result = [ordered]@{
  addIn = Get-ApplicationAddInSummary $addIn
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`);
}

export async function listInventorControlDefinitions(options?: {
  search?: string;
  clientId?: string;
  addInClassId?: string;
  addInDisplayName?: string;
  builtIn?: boolean;
  enabledOnly?: boolean;
  limit?: number;
}): Promise<InventorCommandResult<{ commands: InventorControlDefinitionSummary[] }>> {
  const payload = JSON.stringify({
    search: options?.search ?? null,
    clientId: options?.clientId ?? null,
    addInClassId: options?.addInClassId ?? null,
    addInDisplayName: options?.addInDisplayName ?? null,
    builtIn: options?.builtIn ?? null,
    enabledOnly: options?.enabledOnly ?? false,
    limit: options?.limit ?? 100,
  });

  return runInventorJson<{ commands: InventorControlDefinitionSummary[] }>(`
$connection = Connect-Inventor $true $true
$app = $connection.app
$payload = ConvertFrom-Json @'
${payload}
'@
$search = Get-NullableString $payload.search
$clientIdFilter = Get-NullableString $payload.clientId
$addInClassId = Get-NullableString $payload.addInClassId
$addInDisplayName = Get-NullableString $payload.addInDisplayName
$builtInFilter = if ($null -eq $payload.builtIn) { $null } else { [bool]$payload.builtIn }
$enabledOnly = if ($null -eq $payload.enabledOnly) { $false } else { [bool]$payload.enabledOnly }
$limit = if ($null -eq $payload.limit) { 100 } else { [int]$payload.limit }

if (($null -ne $addInClassId) -or ($null -ne $addInDisplayName)) {
  $addIn = Resolve-ApplicationAddIn $app $addInClassId $addInDisplayName
  $resolvedClientId = Get-NullableString (Try-GetValue { $addIn.ClientId })
  if ($null -eq $resolvedClientId) {
    $resolvedClientId = Get-NullableString (Try-GetValue { $addIn.ClassIdString })
  }

  if ($null -eq $resolvedClientId) {
    throw 'No pude determinar el clientId del add-in para filtrar sus comandos.'
  }

  $clientIdFilter = $resolvedClientId
}

$commands = @()
foreach ($controlDefinition in $app.CommandManager.ControlDefinitions) {
  $summary = Get-ControlDefinitionSummary $controlDefinition

  if (($null -ne $clientIdFilter) -and (-not [string]::Equals($summary.clientId, $clientIdFilter, [System.StringComparison]::OrdinalIgnoreCase))) {
    continue
  }

  if (($null -ne $builtInFilter) -and ($summary.builtIn -ne $builtInFilter)) {
    continue
  }

  if ($enabledOnly -and (-not $summary.enabled)) {
    continue
  }

  if ($null -ne $search) {
    $matched = $false
    foreach ($candidate in @($summary.displayName, $summary.internalName, $summary.description, $summary.clientId)) {
      if (($null -ne $candidate) -and ($candidate.IndexOf($search, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)) {
        $matched = $true
        break
      }
    }

    if (-not $matched) {
      continue
    }
  }

  $commands += $summary
}

$commands = @($commands | Sort-Object displayName, internalName)
if (($limit -gt 0) -and ($commands.Count -gt $limit)) {
  $commands = @($commands | Select-Object -First $limit)
}

$result = [ordered]@{
  commands = $commands
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`);
}

export async function executeInventorCommand(input: {
  internalName: string;
  synchronous?: boolean;
  addInClassId?: string;
  addInDisplayName?: string;
}): Promise<
  InventorCommandResult<{ command: InventorControlDefinitionSummary; activeDocument: InventorDocumentSummary | null }>
> {
  const payload = JSON.stringify({
    internalName: input.internalName,
    synchronous: input.synchronous ?? true,
    addInClassId: input.addInClassId ?? null,
    addInDisplayName: input.addInDisplayName ?? null,
  });

  return runInventorJson<{
    command: InventorControlDefinitionSummary;
    activeDocument: InventorDocumentSummary | null;
  }>(`
$connection = Connect-Inventor $true $true
$app = $connection.app
$payload = ConvertFrom-Json @'
${payload}
'@
$internalName = [string]$payload.internalName
$synchronous = if ($null -eq $payload.synchronous) { $true } else { [bool]$payload.synchronous }
$addInClassId = Get-NullableString $payload.addInClassId
$addInDisplayName = Get-NullableString $payload.addInDisplayName

if (($null -ne $addInClassId) -or ($null -ne $addInDisplayName)) {
  $addIn = Resolve-ApplicationAddIn $app $addInClassId $addInDisplayName
  if (-not [bool]$addIn.Activated) {
    $addIn.Activate()
  }
}

$commandDefinition = Resolve-ControlDefinition $app $internalName

$isEnabled = $true
try {
  $isEnabled = [bool]$commandDefinition.Enabled
} catch {
}

if (-not $isEnabled) {
  throw "El comando '$internalName' existe pero no esta habilitado en el contexto actual de Inventor."
}

try {
  $commandDefinition.Execute2($synchronous)
} catch {
  $commandDefinition.Execute()
}

$activeDocument = if ($app.Documents.Count -gt 0) { Get-DocumentSummary $app.ActiveDocument } else { $null }
$result = [ordered]@{
  command = Get-ControlDefinitionSummary $commandDefinition
  activeDocument = $activeDocument
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`);
}

export async function getInventorAutodeskAssistantStatus(): Promise<
  InventorCommandResult<InventorAutodeskAssistantStatus>
> {
  const [addInsResponse, commandsResponse] = await Promise.all([
    listInventorAddIns({
      search: "Autodesk Assistant",
      limit: 20,
    }),
    listInventorControlDefinitions({
      search: "Assistant",
      builtIn: true,
      limit: 50,
    }),
  ]);

  const addIn = addInsResponse.result.addIns.find(
    (candidate) =>
      candidate.classId !== null &&
      candidate.classId.localeCompare(INVENTOR_AUTODESK_ASSISTANT_ADDIN, undefined, { sensitivity: "accent" }) === 0,
  )
    ?? addInsResponse.result.addIns[0]
    ?? null;
  const commands = commandsResponse.result.commands.filter(
    (command) =>
      command.internalName !== null
      && INVENTOR_AUTODESK_ASSISTANT_COMMAND_ORDER.some(
        (internalName) => command.internalName !== null && command.internalName.localeCompare(internalName, undefined, { sensitivity: "accent" }) === 0,
      ),
  );
  const recommendedCommand = pickInventorAutodeskAssistantCommand(commands);

  return {
    stdout: [addInsResponse.stdout, commandsResponse.stdout].filter((value) => value.length > 0).join("\n").trim(),
    stderr: [addInsResponse.stderr, commandsResponse.stderr].filter((value) => value.length > 0).join("\n").trim(),
    result: {
      available: addIn !== null || commands.length > 0,
      activated: addIn?.activated ?? false,
      addIn,
      commands,
      enabledCommandNames: commands
        .filter((command) => command.enabled && command.internalName !== null)
        .map((command) => command.internalName as string),
      recommendedInternalName: recommendedCommand?.internalName ?? null,
    },
  };
}

export async function openInventorAutodeskAssistant(input?: {
  synchronous?: boolean;
  internalName?: string;
}): Promise<
  InventorCommandResult<{
    addIn: InventorApplicationAddInSummary | null;
    command: InventorControlDefinitionSummary;
    activeDocument: InventorDocumentSummary | null;
    availableCommands: InventorControlDefinitionSummary[];
  }>
> {
  const statusResponse = await getInventorAutodeskAssistantStatus();
  const status = statusResponse.result;

  if (!status.available) {
    throw new Error("Autodesk Assistant no aparece disponible en esta sesion de Inventor.");
  }

  const requestedInternalName = input?.internalName?.trim() || null;
  const targetInternalName = requestedInternalName ?? status.recommendedInternalName;
  if (targetInternalName === null) {
    throw new Error("No encontre un comando habilitado de Autodesk Assistant para ejecutar.");
  }

  const addIn = status.addIn?.activated
    ? status.addIn
    : (await activateInventorAddIn({ classId: INVENTOR_AUTODESK_ASSISTANT_ADDIN })).result.addIn;
  const commandResponse = await executeInventorCommand({
    internalName: targetInternalName,
    synchronous: input?.synchronous ?? true,
    addInClassId: addIn.classId ?? INVENTOR_AUTODESK_ASSISTANT_ADDIN,
  });

  return {
    stdout: [statusResponse.stdout, commandResponse.stdout].filter((value) => value.length > 0).join("\n").trim(),
    stderr: [statusResponse.stderr, commandResponse.stderr].filter((value) => value.length > 0).join("\n").trim(),
    result: {
      addIn,
      command: commandResponse.result.command,
      activeDocument: commandResponse.result.activeDocument,
      availableCommands: status.commands,
    },
  };
}

export async function getInventorAssemblyMirrorStatus(): Promise<
  InventorCommandResult<InventorAssemblyMirrorStatus>
> {
  const [statusResponse, commandsResponse] = await Promise.all([
    getInventorStatus(),
    listInventorControlDefinitions({
      search: "Mirror",
      builtIn: true,
      limit: 100,
    }),
  ]);

  const commands = commandsResponse.result.commands.filter(
    (command) =>
      command.internalName !== null
      && INVENTOR_ASSEMBLY_MIRROR_COMMAND_ORDER.some(
        (internalName) => command.internalName !== null && command.internalName.localeCompare(internalName, undefined, { sensitivity: "accent" }) === 0,
      ),
  );
  const recommendedCommand = pickInventorPreferredCommand(commands, INVENTOR_ASSEMBLY_MIRROR_COMMAND_ORDER);
  const findOtherCommand = commands.find(
    (command) =>
      command.internalName !== null
      && command.internalName.localeCompare("AssemblyFindOtherMirrorComponentCmd", undefined, { sensitivity: "accent" }) === 0,
  ) ?? null;

  return {
    stdout: [statusResponse.stdout, commandsResponse.stdout].filter((value) => value.length > 0).join("\n").trim(),
    stderr: [statusResponse.stderr, commandsResponse.stderr].filter((value) => value.length > 0).join("\n").trim(),
    result: {
      available: commands.length > 0,
      activeDocument: statusResponse.result.activeDocument,
      commands,
      enabledCommandNames: commands
        .filter((command) => command.enabled && command.internalName !== null)
        .map((command) => command.internalName as string),
      recommendedInternalName: recommendedCommand?.internalName ?? null,
      findOtherInternalName: findOtherCommand?.internalName ?? null,
    },
  };
}

export async function openInventorAssemblyMirror(input?: {
  synchronous?: boolean;
  internalName?: string;
}): Promise<
  InventorCommandResult<{
    activeDocument: InventorDocumentSummary | null;
    command: InventorControlDefinitionSummary;
    availableCommands: InventorControlDefinitionSummary[];
  }>
> {
  const statusResponse = await getInventorAssemblyMirrorStatus();
  const status = statusResponse.result;
  const targetInternalName = input?.internalName?.trim() || status.recommendedInternalName;

  if (!status.available || targetInternalName === null) {
    throw new Error("No encontre comandos de Assembly Mirror disponibles en esta sesion.");
  }

  const selectedCommand = status.commands.find(
    (command) =>
      command.internalName !== null
      && command.internalName.localeCompare(targetInternalName, undefined, { sensitivity: "accent" }) === 0,
  ) ?? null;
  if (selectedCommand !== null && !selectedCommand.enabled) {
    throw new Error(
      "El comando de Assembly Mirror existe pero Inventor lo tiene deshabilitado en este contexto. Selecciona componentes y un plano valido en un ensamblaje antes de volver a intentarlo.",
    );
  }

  const commandResponse = await executeInventorCommand({
    internalName: targetInternalName,
    synchronous: input?.synchronous ?? false,
  });

  return {
    stdout: [statusResponse.stdout, commandResponse.stdout].filter((value) => value.length > 0).join("\n").trim(),
    stderr: [statusResponse.stderr, commandResponse.stderr].filter((value) => value.length > 0).join("\n").trim(),
    result: {
      activeDocument: commandResponse.result.activeDocument,
      command: commandResponse.result.command,
      availableCommands: status.commands,
    },
  };
}

export async function getInventorContentCenterStatus(): Promise<
  InventorCommandResult<InventorContentCenterStatus>
> {
  const [statusResponse, commandsResponse] = await Promise.all([
    getInventorStatus(),
    listInventorControlDefinitions({
      clientId: INVENTOR_CONTENT_CENTER_CLIENT_ID,
      limit: 100,
    }),
  ]);

  const commands = commandsResponse.result.commands.filter(
    (command) =>
      command.internalName !== null
      && (
        INVENTOR_CONTENT_CENTER_PLACE_COMMAND_ORDER.some(
          (internalName) => command.internalName !== null && command.internalName.localeCompare(internalName, undefined, { sensitivity: "accent" }) === 0,
        )
        || INVENTOR_CONTENT_CENTER_PUBLISH_ASSEMBLY_COMMAND_ORDER.some(
          (internalName) => command.internalName !== null && command.internalName.localeCompare(internalName, undefined, { sensitivity: "accent" }) === 0,
        )
        || INVENTOR_CONTENT_CENTER_REPLACE_COMMAND_ORDER.some(
          (internalName) => command.internalName !== null && command.internalName.localeCompare(internalName, undefined, { sensitivity: "accent" }) === 0,
        )
      ),
  );

  const recommendedPlaceCommand = pickInventorPreferredCommand(commands, INVENTOR_CONTENT_CENTER_PLACE_COMMAND_ORDER);
  const recommendedPublishAssemblyCommand = pickInventorPreferredCommand(commands, INVENTOR_CONTENT_CENTER_PUBLISH_ASSEMBLY_COMMAND_ORDER);
  const recommendedReplaceCommand = pickInventorPreferredCommand(commands, INVENTOR_CONTENT_CENTER_REPLACE_COMMAND_ORDER);

  return {
    stdout: [statusResponse.stdout, commandsResponse.stdout].filter((value) => value.length > 0).join("\n").trim(),
    stderr: [statusResponse.stderr, commandsResponse.stderr].filter((value) => value.length > 0).join("\n").trim(),
    result: {
      available: commands.length > 0,
      activeDocument: statusResponse.result.activeDocument,
      commands,
      enabledCommandNames: commands
        .filter((command) => command.enabled && command.internalName !== null)
        .map((command) => command.internalName as string),
      recommendedPlaceInternalName: recommendedPlaceCommand?.internalName ?? null,
      recommendedPublishAssemblyInternalName: recommendedPublishAssemblyCommand?.internalName ?? null,
      recommendedReplaceInternalName: recommendedReplaceCommand?.internalName ?? null,
    },
  };
}

export async function openInventorContentCenter(input?: {
  synchronous?: boolean;
  internalName?: string;
}): Promise<
  InventorCommandResult<{
    activeDocument: InventorDocumentSummary | null;
    command: InventorControlDefinitionSummary;
    availableCommands: InventorControlDefinitionSummary[];
  }>
> {
  const statusResponse = await getInventorContentCenterStatus();
  const status = statusResponse.result;
  const targetInternalName = input?.internalName?.trim() || status.recommendedPlaceInternalName;

  if (!status.available || targetInternalName === null) {
    throw new Error("No encontre comandos de Content Center disponibles en esta sesion.");
  }

  const selectedCommand = status.commands.find(
    (command) =>
      command.internalName !== null
      && command.internalName.localeCompare(targetInternalName, undefined, { sensitivity: "accent" }) === 0,
  ) ?? null;
  if (selectedCommand !== null && !selectedCommand.enabled) {
    throw new Error("El comando de Content Center existe, pero no esta habilitado con el documento o seleccion actual.");
  }

  const commandResponse = await executeInventorCommand({
    internalName: targetInternalName,
    synchronous: input?.synchronous ?? false,
  });

  return {
    stdout: [statusResponse.stdout, commandResponse.stdout].filter((value) => value.length > 0).join("\n").trim(),
    stderr: [statusResponse.stderr, commandResponse.stderr].filter((value) => value.length > 0).join("\n").trim(),
    result: {
      activeDocument: commandResponse.result.activeDocument,
      command: commandResponse.result.command,
      availableCommands: status.commands,
    },
  };
}

export async function publishInventorAssemblyToContentCenter(input?: {
  synchronous?: boolean;
  internalName?: string;
}): Promise<
  InventorCommandResult<{
    activeDocument: InventorDocumentSummary | null;
    command: InventorControlDefinitionSummary;
    availableCommands: InventorControlDefinitionSummary[];
  }>
> {
  const statusResponse = await getInventorContentCenterStatus();
  const status = statusResponse.result;
  const targetInternalName = input?.internalName?.trim() || status.recommendedPublishAssemblyInternalName;

  if (!status.available || targetInternalName === null) {
    throw new Error("No encontre el comando de publicar ensamblaje en Content Center.");
  }

  const selectedCommand = status.commands.find(
    (command) =>
      command.internalName !== null
      && command.internalName.localeCompare(targetInternalName, undefined, { sensitivity: "accent" }) === 0,
  ) ?? null;
  if (selectedCommand !== null && !selectedCommand.enabled) {
    throw new Error("El comando para publicar ensamblajes en Content Center no esta habilitado con el documento actual.");
  }

  const commandResponse = await executeInventorCommand({
    internalName: targetInternalName,
    synchronous: input?.synchronous ?? false,
  });

  return {
    stdout: [statusResponse.stdout, commandResponse.stdout].filter((value) => value.length > 0).join("\n").trim(),
    stderr: [statusResponse.stderr, commandResponse.stderr].filter((value) => value.length > 0).join("\n").trim(),
    result: {
      activeDocument: commandResponse.result.activeDocument,
      command: commandResponse.result.command,
      availableCommands: status.commands,
    },
  };
}

export async function replaceInventorOccurrenceFromContentCenter(input?: {
  synchronous?: boolean;
  internalName?: string;
}): Promise<
  InventorCommandResult<{
    activeDocument: InventorDocumentSummary | null;
    command: InventorControlDefinitionSummary;
    availableCommands: InventorControlDefinitionSummary[];
  }>
> {
  const statusResponse = await getInventorContentCenterStatus();
  const status = statusResponse.result;
  const targetInternalName = input?.internalName?.trim() || status.recommendedReplaceInternalName;

  if (!status.available || targetInternalName === null) {
    throw new Error("No encontre el comando para reemplazar desde Content Center.");
  }

  const selectedCommand = status.commands.find(
    (command) =>
      command.internalName !== null
      && command.internalName.localeCompare(targetInternalName, undefined, { sensitivity: "accent" }) === 0,
  ) ?? null;
  if (selectedCommand !== null && !selectedCommand.enabled) {
    throw new Error("El comando para reemplazar desde Content Center no esta habilitado con la seleccion actual.");
  }

  const commandResponse = await executeInventorCommand({
    internalName: targetInternalName,
    synchronous: input?.synchronous ?? false,
  });

  return {
    stdout: [statusResponse.stdout, commandResponse.stdout].filter((value) => value.length > 0).join("\n").trim(),
    stderr: [statusResponse.stderr, commandResponse.stderr].filter((value) => value.length > 0).join("\n").trim(),
    result: {
      activeDocument: commandResponse.result.activeDocument,
      command: commandResponse.result.command,
      availableCommands: status.commands,
    },
  };
}

export async function openInventorDocument(
  filePath: string,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary }>> {
  const resolvedPath = resolveUserPath(filePath).replace(/\\/g, "\\\\");

  return runInventorJson<{ document: InventorDocumentSummary }>(`
$connection = Connect-Inventor $true $true
$app = $connection.app
$targetPath = "${resolvedPath}"

if (-not (Test-Path -LiteralPath $targetPath)) {
  throw "No existe el archivo: $targetPath"
}

$doc = Get-OpenDocumentByPath $app $targetPath
if ($null -eq $doc) {
  $doc = $app.Documents.Open($targetPath, $true)
}
$doc.Activate()

$result = [ordered]@{
  document = Get-DocumentSummary $doc
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`);
}

export async function importInventorMeshFile(
  filePath: string,
): Promise<
  InventorCommandResult<{
    sourcePath: string;
    sourceFormat: InventorMeshImportFormat;
    document: InventorDocumentSummary;
    meshFeatureSets: InventorMeshFeatureSetSummary[];
  }>
> {
  const resolvedPath = resolveUserPath(filePath);
  const extension = path.extname(resolvedPath).toLowerCase();
  let sourceFormat: InventorMeshImportFormat;

  switch (extension) {
    case ".stl":
      sourceFormat = "stl";
      break;
    case ".obj":
      sourceFormat = "obj";
      break;
    default:
      throw new Error("Solo puedo importar mallas STL u OBJ.");
  }

  const escapedPath = resolvedPath.replace(/\\/g, "\\\\");

  return runInventorJson<{
    sourcePath: string;
    sourceFormat: InventorMeshImportFormat;
    document: InventorDocumentSummary;
    meshFeatureSets: InventorMeshFeatureSetSummary[];
  }>(`
$connection = Connect-Inventor $true $true
$app = $connection.app
$targetPath = "${escapedPath}"

if (-not (Test-Path -LiteralPath $targetPath)) {
  throw "No existe el archivo: $targetPath"
}

$translatorAddIn = Resolve-MeshImportTranslatorAddIn $app "${sourceFormat}"
if (-not [bool]$translatorAddIn.Activated) {
  $translatorAddIn.Activate()
}

$doc = $app.Documents.Add([int][Inventor.DocumentTypeEnum]::kPartDocumentObject, $null, $true)
Ensure-PartDocumentMillimeters $doc
$context = $app.TransientObjects.CreateTranslationContext()
$context.Type = [Inventor.IOMechanismEnum]::kFileBrowseIOMechanism
$context.OpenIntoExisting = $doc
$options = $app.TransientObjects.CreateNameValueMap()
$data = $app.TransientObjects.CreateDataMedium()
$data.FileName = $targetPath
$null = $translatorAddIn.HasOpenOptions($data, $context, $options)

if ("${sourceFormat}" -eq "stl") {
  $options.Value("ImportColor") = $true
  $options.Value("ImportColorIndex") = 0
}

$translatorAddIn.Open($data, $context, $options, $doc)
$doc.Activate()
$meshFeatureSets = @()

try {
  $meshSets = $doc.ComponentDefinition.MeshFeatureSets
  for ($i = 1; $i -le [int]$meshSets.Count; $i++) {
    $meshSet = $meshSets.Item($i)
    try {
      $meshSet.Visible = $true
    } catch {
    }
    try {
      if ([bool](Try-GetValue { $meshSet.Suppressed })) {
        $meshSet.Suppressed = $false
      }
    } catch {
    }
    $meshFeatureSets += Get-MeshFeatureSetSummary $meshSet $i
  }
} catch {
  $meshFeatureSets = @()
}

$result = [ordered]@{
  sourcePath = $targetPath
  sourceFormat = "${sourceFormat}"
  document = Get-DocumentSummary $doc
  meshFeatureSets = $meshFeatureSets
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 240000);
}

export async function listInventorMeshFeatureSets(): Promise<
  InventorCommandResult<{ document: InventorDocumentSummary; meshFeatureSets: InventorMeshFeatureSetSummary[] }>
> {
  return runInventorJson<{
    document: InventorDocumentSummary;
    meshFeatureSets: InventorMeshFeatureSetSummary[];
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$meshFeatureSets = @()

try {
  $meshSets = $doc.ComponentDefinition.MeshFeatureSets
  for ($i = 1; $i -le [int]$meshSets.Count; $i++) {
    $meshFeatureSets += Get-MeshFeatureSetSummary $meshSets.Item($i) $i
  }
} catch {
  $meshFeatureSets = @()
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  meshFeatureSets = $meshFeatureSets
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`);
}

export async function listDesktopWindows(options?: {
  search?: string;
  processName?: string;
  limit?: number;
}): Promise<InventorCommandResult<{ windows: DesktopUiWindowSummary[] }>> {
  const payload = JSON.stringify({
    search: options?.search ?? null,
    processName: options?.processName ?? null,
    limit: options?.limit ?? 100,
  });

  return runUiAutomationJson<{ windows: DesktopUiWindowSummary[] }>(`
$payload = ConvertFrom-Json @'
${payload}
'@
$search = Get-NullableString $payload.search
$processName = Get-NullableString $payload.processName
$limit = if ($null -eq $payload.limit) { 100 } else { [int]$payload.limit }
$root = [System.Windows.Automation.AutomationElement]::RootElement
$children = $root.FindAll([System.Windows.Automation.TreeScope]::Children, [System.Windows.Automation.Condition]::TrueCondition)
$windows = @()

for ($i = 0; $i -lt $children.Count; $i++) {
  $candidate = $children.Item($i)
  $summary = Get-DesktopWindowSummary $candidate

  if (-not (Test-DesktopStringMatch $summary.title $search) -and
      -not (Test-DesktopStringMatch $summary.className $search) -and
      -not (Test-DesktopStringMatch $summary.processName $search)) {
    if ($null -ne $search) {
      continue
    }
  }

  if (-not (Test-DesktopStringMatch $summary.processName $processName)) {
    continue
  }

  $windows += $summary
}

$windows = @($windows | Sort-Object title, processName)
if (($limit -gt 0) -and ($windows.Count -gt $limit)) {
  $windows = @($windows | Select-Object -First $limit)
}

$result = [ordered]@{
  windows = $windows
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`);
}

export async function inspectDesktopWindow(
  input: DesktopUiWindowLocator & {
    search?: string;
    limit?: number;
  },
): Promise<InventorCommandResult<{ window: DesktopUiWindowSummary; elements: DesktopUiElementSummary[] }>> {
  const payload = JSON.stringify({
    title: input.title ?? null,
    processName: input.processName ?? null,
    nativeWindowHandle: input.nativeWindowHandle ?? null,
    search: input.search ?? null,
    limit: input.limit ?? 200,
  });

  return runUiAutomationJson<{ window: DesktopUiWindowSummary; elements: DesktopUiElementSummary[] }>(`
$payload = ConvertFrom-Json @'
${payload}
'@
$title = Get-NullableString $payload.title
$processName = Get-NullableString $payload.processName
$nativeWindowHandle = $payload.nativeWindowHandle
$search = Get-NullableString $payload.search
$limit = if ($null -eq $payload.limit) { 200 } else { [int]$payload.limit }
$window = Resolve-DesktopWindow $title $processName $nativeWindowHandle
$all = $window.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
$elements = @()

for ($i = 0; $i -lt $all.Count; $i++) {
  $summary = Get-DesktopElementSummary $all.Item($i) $i

  if ($null -ne $search) {
    $matched = $false
    foreach ($candidate in @($summary.name, $summary.automationId, $summary.className, $summary.controlType, $summary.value)) {
      if (($null -ne $candidate) -and ($candidate.IndexOf($search, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)) {
        $matched = $true
        break
      }
    }

    if (-not $matched) {
      continue
    }
  }

  $elements += $summary
}

if (($limit -gt 0) -and ($elements.Count -gt $limit)) {
  $elements = @($elements | Select-Object -First $limit)
}

$result = [ordered]@{
  window = Get-DesktopWindowSummary $window
  elements = $elements
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`);
}

export async function setDesktopElementValue(
  input: DesktopUiElementLocator & {
    value: string;
    submitWithEnter?: boolean;
  },
): Promise<InventorCommandResult<{ window: DesktopUiWindowSummary; element: DesktopUiElementSummary; value: string }>> {
  const payload = JSON.stringify({
    title: input.title ?? null,
    processName: input.processName ?? null,
    nativeWindowHandle: input.nativeWindowHandle ?? null,
    elementIndex: input.elementIndex ?? null,
    automationId: input.automationId ?? null,
    name: input.name ?? null,
    className: input.className ?? null,
    controlType: input.controlType ?? null,
    visibleOnly: input.visibleOnly ?? true,
    value: input.value,
    submitWithEnter: input.submitWithEnter ?? false,
  });

  return runUiAutomationJson<{ window: DesktopUiWindowSummary; element: DesktopUiElementSummary; value: string }>(`
$payload = ConvertFrom-Json @'
${payload}
'@
$window = Resolve-DesktopWindow (Get-NullableString $payload.title) (Get-NullableString $payload.processName) $payload.nativeWindowHandle
$match = Resolve-DesktopElement $window $payload
$element = $match.element

try {
  $element.SetFocus()
} catch {
}

try {
  $valuePattern = $element.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
} catch {
  throw 'El control indicado no soporta ValuePattern para escribir texto.'
}

$valuePattern.SetValue([string]$payload.value)

if ([bool]$payload.submitWithEnter) {
  Start-Sleep -Milliseconds 100
  [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
}

$result = [ordered]@{
  window = Get-DesktopWindowSummary $window
  element = Get-DesktopElementSummary $element $match.summary.index
  value = [string]$payload.value
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`);
}

export async function invokeDesktopElement(
  input: DesktopUiElementLocator & {
    action?: "invoke" | "focus" | "select" | "toggle" | "expand" | "collapse";
  },
): Promise<
  InventorCommandResult<{ window: DesktopUiWindowSummary; element: DesktopUiElementSummary; action: string }>
> {
  const payload = JSON.stringify({
    title: input.title ?? null,
    processName: input.processName ?? null,
    nativeWindowHandle: input.nativeWindowHandle ?? null,
    elementIndex: input.elementIndex ?? null,
    automationId: input.automationId ?? null,
    name: input.name ?? null,
    className: input.className ?? null,
    controlType: input.controlType ?? null,
    visibleOnly: input.visibleOnly ?? true,
    action: input.action ?? "invoke",
  });

  return runUiAutomationJson<{
    window: DesktopUiWindowSummary;
    element: DesktopUiElementSummary;
    action: string;
  }>(`
$payload = ConvertFrom-Json @'
${payload}
'@
$window = Resolve-DesktopWindow (Get-NullableString $payload.title) (Get-NullableString $payload.processName) $payload.nativeWindowHandle
$match = Resolve-DesktopElement $window $payload
$element = $match.element
$action = if ([string]::IsNullOrWhiteSpace($payload.action)) { 'invoke' } else { [string]$payload.action }

switch ($action.ToLowerInvariant()) {
  'invoke' {
    try {
      $pattern = $element.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
      $pattern.Invoke()
    } catch {
      try {
        $pattern = $element.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern)
        $pattern.Select()
      } catch {
        throw "El control indicado no soporta InvokePattern ni SelectionItemPattern."
      }
    }
  }
  'focus' {
    $element.SetFocus()
  }
  'select' {
    $pattern = $element.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern)
    $pattern.Select()
  }
  'toggle' {
    $pattern = $element.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern)
    $pattern.Toggle()
  }
  'expand' {
    $pattern = $element.GetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern)
    $pattern.Expand()
  }
  'collapse' {
    $pattern = $element.GetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern)
    $pattern.Collapse()
  }
  default {
    throw "Accion de UI no soportada: $action"
  }
}

$result = [ordered]@{
  window = Get-DesktopWindowSummary $window
  element = Get-DesktopElementSummary $element $match.summary.index
  action = $action
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`);
}

export async function searchInventor3dFinditUi(
  query: string,
): Promise<
  InventorCommandResult<{
    query: string;
    window: DesktopUiWindowSummary;
    resultSummary: string | null;
    results: Inventor3dFinditUiResultSummary[];
  }>
> {
  const payload = JSON.stringify({
    query,
  });

  return runUiAutomationJson<{
    query: string;
    window: DesktopUiWindowSummary;
    resultSummary: string | null;
    results: Inventor3dFinditUiResultSummary[];
  }>(`
$payload = ConvertFrom-Json @'
${payload}
'@
$window = Resolve-DesktopWindow '3Dfindit' 'pdllhost' $null
$allWindowElements = $window.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)

for ($clearAttempt = 0; $clearAttempt -lt 20; $clearAttempt++) {
  $closeMatch = $null
  for ($i = 0; $i -lt $allWindowElements.Count; $i++) {
    $candidate = $allWindowElements.Item($i)
    $summary = Get-DesktopElementSummary $candidate $i
    $className = if ($null -eq $summary.className) { '' } else { [string]$summary.className }

    if ([bool]$summary.isOffscreen -or
        (-not [bool]$summary.isEnabled) -or
        ($className.IndexOf('search-item-close', [System.StringComparison]::OrdinalIgnoreCase) -lt 0)) {
      continue
    }

    $closeMatch = [ordered]@{
      element = $candidate
      summary = $summary
    }
    break
  }

  if ($null -eq $closeMatch) {
    break
  }

  try {
    $invokeClose = $closeMatch.element.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
    $invokeClose.Invoke()
  } catch {
    try {
      $selectionClose = $closeMatch.element.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern)
      $selectionClose.Select()
    } catch {
      break
    }
  }

  Start-Sleep -Milliseconds 180
  $allWindowElements = $window.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
}

$editCandidates = @()
for ($i = 0; $i -lt $allWindowElements.Count; $i++) {
  $candidate = $allWindowElements.Item($i)
  $summary = Get-DesktopElementSummary $candidate $i

  if ([bool]$summary.isOffscreen -or
      (-not [bool]$summary.isEnabled) -or
      (-not [bool]$summary.canSetValue) -or
      (-not [string]::Equals($summary.automationId, 'inputSearchBar', [System.StringComparison]::OrdinalIgnoreCase)) -or
      ($summary.controlType -ne 'ControlType.Edit')) {
    continue
  }

  $area = if ($null -eq $summary.boundingRectangle) { 0 } else { [int]$summary.boundingRectangle.width * [int]$summary.boundingRectangle.height }
  $editCandidates += [ordered]@{
    element = $candidate
    summary = $summary
    area = $area
  }
}

if ($editCandidates.Count -eq 0) {
  throw 'No encontre una caja de busqueda visible de 3Dfindit.'
}

$editMatch = @($editCandidates | Sort-Object @{ Expression = { [int]$_.area }; Descending = $true }, @{ Expression = { [int]$_.summary.index }; Descending = $true } | Select-Object -First 1)[0]
$edit = $editMatch.element
$valuePattern = $edit.GetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern)
$edit.SetFocus()
Start-Sleep -Milliseconds 100
try {
  $valuePattern.SetValue('')
} catch {
}
[System.Windows.Forms.SendKeys]::SendWait('^a')
Start-Sleep -Milliseconds 80
[System.Windows.Forms.SendKeys]::SendWait('{BACKSPACE}')
Start-Sleep -Milliseconds 120
$valuePattern.SetValue([string]$payload.query)

Start-Sleep -Milliseconds 100
[System.Windows.Forms.SendKeys]::SendWait('{ENTER}')
Start-Sleep -Milliseconds 200

$editCenterY = if ($null -eq $editMatch.summary.boundingRectangle) { 0 } else { [int]$editMatch.summary.boundingRectangle.y + ([int]$editMatch.summary.boundingRectangle.height / 2) }
$buttonCandidates = @()
for ($i = 0; $i -lt $allWindowElements.Count; $i++) {
  $candidate = $allWindowElements.Item($i)
  $summary = Get-DesktopElementSummary $candidate $i
  $className = if ($null -eq $summary.className) { '' } else { [string]$summary.className }

  if ([bool]$summary.isOffscreen -or
      (-not [bool]$summary.isEnabled) -or
      ($summary.controlType -ne 'ControlType.Button') -or
      ($className.IndexOf('searchBtn', [System.StringComparison]::OrdinalIgnoreCase) -lt 0)) {
    continue
  }

  $buttonCenterY = if ($null -eq $summary.boundingRectangle) { 0 } else { [int]$summary.boundingRectangle.y + ([int]$summary.boundingRectangle.height / 2) }
  $distance = [Math]::Abs([double]$buttonCenterY - [double]$editCenterY)
  $buttonCandidates += [ordered]@{
    element = $candidate
    summary = $summary
    distance = $distance
  }
}

if ($buttonCandidates.Count -gt 0) {
  $buttonMatch = @($buttonCandidates | Sort-Object @{ Expression = { [double]$_.distance }; Descending = $false }, @{ Expression = { [int]$_.summary.index }; Descending = $true } | Select-Object -First 1)[0]
  try {
    $button = $buttonMatch.element
    $invokePattern = $button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
    $invokePattern.Invoke()
  } catch {
  }
}
Start-Sleep -Milliseconds 1800

$docMatch = Resolve-DesktopMainWebArea $window
$doc = $docMatch.element
$all = $doc.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
$resultSummary = $null
$productResults = @()
$catalogResults = @()

for ($i = 0; $i -lt $all.Count; $i++) {
  $candidate = $all.Item($i)
  $summary = Get-DesktopElementSummary $candidate $i

  if (($null -eq $resultSummary) -and ($null -ne $summary.name) -and ($summary.name -match 'Products found|Product families|Products Found|Resultados|Productos')) {
    $resultSummary = $summary.name
  }

  if (($summary.controlType -eq 'ControlType.Hyperlink') -and
      ($null -ne $summary.className) -and
      ($summary.className.IndexOf('gridCardBody', [System.StringComparison]::OrdinalIgnoreCase) -ge 0) -and
      ($null -ne $summary.name)) {
    $entry = [ordered]@{
      uiElementIndex = $summary.index
      title = $summary.name
      className = $summary.className
      controlType = $summary.controlType
    }

    $url = if ($null -eq $summary.value) { '' } else { [string]$summary.value }
    if ($url.IndexOf('/digitaltwin/', [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
      $productResults += $entry
    } else {
      $catalogResults += $entry
    }
  }
}

$results = if ($productResults.Count -gt 0) { $productResults } else { $catalogResults }

if ($results.Count -gt 12) {
  $results = @($results | Select-Object -First 12)
}

$result = [ordered]@{
  query = [string]$payload.query
  window = Get-DesktopWindowSummary $window
  resultSummary = $resultSummary
  results = $results
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 240000);
}

export async function listInventor3dFinditUiResults(): Promise<
  InventorCommandResult<{
    window: DesktopUiWindowSummary;
    resultSummary: string | null;
    results: Inventor3dFinditUiResultSummary[];
  }>
> {
  return runUiAutomationJson<{
    window: DesktopUiWindowSummary;
    resultSummary: string | null;
    results: Inventor3dFinditUiResultSummary[];
  }>(`
$window = Resolve-DesktopWindow '3Dfindit' 'pdllhost' $null
$docMatch = Resolve-DesktopMainWebArea $window
$doc = $docMatch.element
$all = $doc.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
$resultSummary = $null
$productResults = @()
$catalogResults = @()

for ($i = 0; $i -lt $all.Count; $i++) {
  $candidate = $all.Item($i)
  $summary = Get-DesktopElementSummary $candidate $i

  if (($null -eq $resultSummary) -and ($null -ne $summary.name) -and ($summary.name -match 'Products found|Product families|Products Found|Resultados|Productos')) {
    $resultSummary = $summary.name
  }

  if (($summary.controlType -eq 'ControlType.Hyperlink') -and
      ($null -ne $summary.className) -and
      ($summary.className.IndexOf('gridCardBody', [System.StringComparison]::OrdinalIgnoreCase) -ge 0) -and
      ($null -ne $summary.name)) {
    $entry = [ordered]@{
      uiElementIndex = $summary.index
      title = $summary.name
      className = $summary.className
      controlType = $summary.controlType
    }

    $url = if ($null -eq $summary.value) { '' } else { [string]$summary.value }
    if ($url.IndexOf('/digitaltwin/', [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
      $productResults += $entry
    } else {
      $catalogResults += $entry
    }
  }
}

$results = if ($productResults.Count -gt 0) { $productResults } else { $catalogResults }

if ($results.Count -gt 20) {
  $results = @($results | Select-Object -First 20)
}

$result = [ordered]@{
  window = Get-DesktopWindowSummary $window
  resultSummary = $resultSummary
  results = $results
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 240000);
}

export async function openInventor3dFinditUiResult(
  uiElementIndex: number,
): Promise<
  InventorCommandResult<{
    window: DesktopUiWindowSummary;
    element: DesktopUiElementSummary;
  }>
> {
  const payload = JSON.stringify({
    elementIndex: uiElementIndex,
  });

  return runUiAutomationJson<{ window: DesktopUiWindowSummary; element: DesktopUiElementSummary }>(`
$payload = ConvertFrom-Json @'
${payload}
'@
$window = Resolve-DesktopWindow '3Dfindit' 'pdllhost' $null
$docMatch = Resolve-DesktopMainWebArea $window
$doc = $docMatch.element
$elementPayload = [pscustomobject]@{
  elementIndex = [int]$payload.elementIndex
  visibleOnly = $true
}
$match = Resolve-DesktopElement $doc $elementPayload
$element = $match.element

try {
  $invoke = $element.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
  $invoke.Invoke()
} catch {
  try {
    $selection = $element.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern)
    $selection.Select()
  } catch {
    throw 'El resultado indicado no soporta accion de apertura.'
  }
}

$result = [ordered]@{
  window = Get-DesktopWindowSummary $window
  element = Get-DesktopElementSummary $element $match.summary.index
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 240000);
}

export async function inspectInventor3dFinditUiPage(
  input?: {
    includeOffscreenSpecs?: boolean;
    includeOffscreenActions?: boolean;
    maxSpecs?: number;
    maxLinks?: number;
    maxActions?: number;
  },
): Promise<InventorCommandResult<Inventor3dFinditUiPageSummary>> {
  const payload = JSON.stringify({
    includeOffscreenSpecs: input?.includeOffscreenSpecs ?? true,
    includeOffscreenActions: input?.includeOffscreenActions ?? false,
    maxSpecs: input?.maxSpecs ?? 40,
    maxLinks: input?.maxLinks ?? 20,
    maxActions: input?.maxActions ?? 20,
  });

  return runUiAutomationJson<Inventor3dFinditUiPageSummary>(`
$payload = ConvertFrom-Json @'
${payload}
'@
$window = Resolve-DesktopWindow '3Dfindit' 'pdllhost' $null
$scope = $window

try {
  $docMatch = Resolve-DesktopMainWebArea $window
  $scope = $docMatch.element
} catch {
}

$includeOffscreenSpecs = if ($null -eq $payload.includeOffscreenSpecs) { $true } else { [bool]$payload.includeOffscreenSpecs }
$includeOffscreenActions = if ($null -eq $payload.includeOffscreenActions) { $false } else { [bool]$payload.includeOffscreenActions }
$maxSpecs = if ($null -eq $payload.maxSpecs) { 40 } else { [int]$payload.maxSpecs }
$maxLinks = if ($null -eq $payload.maxLinks) { 20 } else { [int]$payload.maxLinks }
$maxActions = if ($null -eq $payload.maxActions) { 20 } else { [int]$payload.maxActions }
$all = $scope.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
$specs = @()
$referenceLinks = @()
$visibleActions = @()
$seenSpecs = @{}
$seenLinks = @{}
$seenActions = @{}
$pageTitle = $null
$pageUrl = $null
$pendingSpecLabel = $null
$loginRequired = $false

function Get-3dFinditActionKind($summary) {
  $name = if ($null -eq $summary.name) { '' } else { [string]$summary.name }
  $className = if ($null -eq $summary.className) { '' } else { [string]$summary.className }
  $value = if ($null -eq $summary.value) { '' } else { [string]$summary.value }
  $haystack = ($name + ' ' + $className + ' ' + $value).ToLowerInvariant()

  if ($haystack.Contains('/sso/authorize') -or
      $haystack.Contains('continue to login') -or
      $haystack.Contains('log-in') -or
      $haystack.Contains('login') -or
      $haystack.Contains('registrarse') -or
      $haystack.Contains('register')) {
    return 'login'
  }

  if ($haystack.Contains('send to cad') -or
      $haystack.Contains('exporttocad') -or
      $haystack.Contains('downloadbtn') -or
      [string]::Equals($name, 'CAD', [System.StringComparison]::OrdinalIgnoreCase)) {
    return 'send_to_cad'
  }

  if ($haystack.Contains('download') -or
      $haystack.Contains('step') -or
      $haystack.Contains('iges') -or
      $haystack.Contains('sat') -or
      $haystack.Contains('stl') -or
      $haystack.Contains('obj') -or
      $haystack.Contains('dwg') -or
      $haystack.Contains('dxf') -or
      $haystack.Contains('pdf')) {
    return 'download'
  }

  if (($summary.controlType -eq 'ControlType.Button') -or [bool]$summary.canInvoke) {
    return 'open'
  }

  return 'unknown'
}

function Get-3dFinditUrlRank([string]$url) {
  if ([string]::IsNullOrWhiteSpace($url)) {
    return -1
  }

  if ($url.IndexOf('/sso/authorize', [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
    return 40
  }

  if ($url.IndexOf('/digitaltwin/', [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
    return 30
  }

  if ($url.IndexOf('/cad-bim-library/', [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
    return 20
  }

  if ($url.IndexOf('/portal/3dfplugin/search', [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
    return 10
  }

  if ($url.IndexOf('/portal/', [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
    return 5
  }

  return 0
}

for ($i = 0; $i -lt $all.Count; $i++) {
  $candidate = $all.Item($i)
  $summary = Get-DesktopElementSummary $candidate $i
  $className = if ($null -eq $summary.className) { '' } else { [string]$summary.className }
  $name = Get-NullableString $summary.name
  $value = Get-NullableString $summary.value
  $urlCandidate = $null

  foreach ($candidateText in @($value, $name)) {
    if (($null -ne $candidateText) -and ($candidateText -match '^https?://') -and ($candidateText.IndexOf('3dfindit.com', [System.StringComparison]::OrdinalIgnoreCase) -ge 0)) {
      $urlCandidate = $candidateText
      break
    }
  }

  if ($null -ne $urlCandidate) {
    if (($null -eq $pageUrl) -or ((Get-3dFinditUrlRank $urlCandidate) -gt (Get-3dFinditUrlRank $pageUrl))) {
      $pageUrl = $urlCandidate
    }
  }

  if ($className.IndexOf('classtable-entry-left', [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
    $pendingSpecLabel = $summary
    continue
  }

  if ($className.IndexOf('classtable-entry-right', [System.StringComparison]::OrdinalIgnoreCase) -ge 0) {
    if (($null -ne $pendingSpecLabel) -and ($null -ne $pendingSpecLabel.name) -and ($null -ne $name)) {
      $specVisible = (-not [bool]$pendingSpecLabel.isOffscreen) -and (-not [bool]$summary.isOffscreen)

      if ($includeOffscreenSpecs -or $specVisible) {
        $specKey = ([string]$pendingSpecLabel.name) + '|' + $name
        if (-not $seenSpecs.ContainsKey($specKey)) {
          $specs += [ordered]@{
            label = [string]$pendingSpecLabel.name
            value = $name
            labelUiElementIndex = [int]$pendingSpecLabel.index
            valueUiElementIndex = [int]$summary.index
            visible = $specVisible
          }
          $seenSpecs[$specKey] = $true
        }
      }

      if (($null -eq $pageTitle) -and ($pendingSpecLabel.name -match 'Shorttext|Description|Designation|Descripci|Denominaci')) {
        $pageTitle = $name
      }
    }

    $pendingSpecLabel = $null
    continue
  }

  $actionKind = Get-3dFinditActionKind $summary
  if ($actionKind -eq 'login') {
    $loginRequired = $true
  }

  if (($summary.controlType -eq 'ControlType.Hyperlink') -and ($null -ne $name) -and ($null -ne $urlCandidate) -and ($actionKind -ne 'login')) {
    $linkVisible = -not [bool]$summary.isOffscreen
    $linkKey = $name + '|' + $urlCandidate

    if ((-not $seenLinks.ContainsKey($linkKey)) -and (($referenceLinks.Count -lt $maxLinks) -or ($maxLinks -le 0))) {
      $referenceLinks += [ordered]@{
        uiElementIndex = [int]$summary.index
        title = $name
        url = $urlCandidate
        className = $summary.className
        controlType = $summary.controlType
        visible = $linkVisible
      }
      $seenLinks[$linkKey] = $true
    }
  }

  $looksLikeAction = ($summary.controlType -eq 'ControlType.Button') -or
    (($summary.controlType -eq 'ControlType.Hyperlink') -and ($actionKind -eq 'login')) -or
    ($actionKind -eq 'send_to_cad') -or
    ($actionKind -eq 'download')

  if ($looksLikeAction) {
    $actionVisible = -not [bool]$summary.isOffscreen
    if ((-not $includeOffscreenActions) -and (-not $actionVisible)) {
      continue
    }

    $actionName = if ($null -eq $name) { '' } else { $name }
    $actionKey = ([string]$summary.index) + '|' + $actionName + '|' + $actionKind
    if ((-not $seenActions.ContainsKey($actionKey)) -and (($visibleActions.Count -lt $maxActions) -or ($maxActions -le 0))) {
      $visibleActions += [ordered]@{
        uiElementIndex = [int]$summary.index
        label = $name
        actionKind = $actionKind
        className = $summary.className
        controlType = $summary.controlType
        value = $summary.value
        enabled = [bool]$summary.isEnabled
        visible = $actionVisible
      }
      $seenActions[$actionKey] = $true
    }
  }
}

if (($maxSpecs -gt 0) -and ($specs.Count -gt $maxSpecs)) {
  $specs = @($specs | Select-Object -First $maxSpecs)
}

$result = [ordered]@{
  window = Get-DesktopWindowSummary $window
  pageTitle = $pageTitle
  pageUrl = $pageUrl
  loginRequired = $loginRequired
  specs = $specs
  referenceLinks = $referenceLinks
  visibleActions = $visibleActions
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 240000);
}

export async function invokeInventor3dFinditUiAction(
  input: {
    uiElementIndex?: number;
    label?: string;
    actionKind?: Inventor3dFinditUiActionKind;
    visibleOnly?: boolean;
  },
): Promise<InventorCommandResult<{ window: DesktopUiWindowSummary; action: Inventor3dFinditUiActionSummary }>> {
  const payload = JSON.stringify({
    uiElementIndex: input.uiElementIndex ?? null,
    label: input.label ?? null,
    actionKind: input.actionKind ?? null,
    visibleOnly: input.visibleOnly ?? true,
  });

  return runUiAutomationJson<{ window: DesktopUiWindowSummary; action: Inventor3dFinditUiActionSummary }>(`
$payload = ConvertFrom-Json @'
${payload}
'@

if (($null -eq $payload.uiElementIndex) -and [string]::IsNullOrWhiteSpace([string]$payload.label) -and [string]::IsNullOrWhiteSpace([string]$payload.actionKind)) {
  throw 'Debes indicar uiElementIndex, label o actionKind para localizar la accion de 3Dfindit.'
}

$window = Resolve-DesktopWindow '3Dfindit' 'pdllhost' $null
$scope = $window

try {
  $docMatch = Resolve-DesktopMainWebArea $window
  $scope = $docMatch.element
} catch {
}

$all = $scope.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
$visibleOnly = if ($null -eq $payload.visibleOnly) { $true } else { [bool]$payload.visibleOnly }
$requestedLabel = Get-NullableString $payload.label
$requestedKind = Get-NullableString $payload.actionKind
$candidates = @()

function Get-3dFinditActionKind($summary) {
  $name = if ($null -eq $summary.name) { '' } else { [string]$summary.name }
  $className = if ($null -eq $summary.className) { '' } else { [string]$summary.className }
  $value = if ($null -eq $summary.value) { '' } else { [string]$summary.value }
  $haystack = ($name + ' ' + $className + ' ' + $value).ToLowerInvariant()

  if ($haystack.Contains('/sso/authorize') -or
      $haystack.Contains('continue to login') -or
      $haystack.Contains('log-in') -or
      $haystack.Contains('login') -or
      $haystack.Contains('registrarse') -or
      $haystack.Contains('register')) {
    return 'login'
  }

  if ($haystack.Contains('send to cad') -or
      $haystack.Contains('exporttocad') -or
      $haystack.Contains('downloadbtn') -or
      [string]::Equals($name, 'CAD', [System.StringComparison]::OrdinalIgnoreCase)) {
    return 'send_to_cad'
  }

  if ($haystack.Contains('download') -or
      $haystack.Contains('step') -or
      $haystack.Contains('iges') -or
      $haystack.Contains('sat') -or
      $haystack.Contains('stl') -or
      $haystack.Contains('obj') -or
      $haystack.Contains('dwg') -or
      $haystack.Contains('dxf') -or
      $haystack.Contains('pdf')) {
    return 'download'
  }

  if (($summary.controlType -eq 'ControlType.Button') -or [bool]$summary.canInvoke) {
    return 'open'
  }

  return 'unknown'
}

for ($i = 0; $i -lt $all.Count; $i++) {
  $candidate = $all.Item($i)
  $summary = Get-DesktopElementSummary $candidate $i
  $actionKind = Get-3dFinditActionKind $summary
  $looksLikeAction = ($summary.controlType -eq 'ControlType.Button') -or
    (($summary.controlType -eq 'ControlType.Hyperlink') -and ($actionKind -eq 'login')) -or
    ($actionKind -eq 'send_to_cad') -or
    ($actionKind -eq 'download')

  if (-not $looksLikeAction) {
    continue
  }

  if (($null -ne $payload.uiElementIndex) -and ([int]$payload.uiElementIndex -ne $i)) {
    continue
  }

  if ($visibleOnly -and [bool]$summary.isOffscreen) {
    continue
  }

  if (($null -ne $requestedLabel) -and (-not (Test-DesktopStringMatch $summary.name $requestedLabel))) {
    continue
  }

  if (($null -ne $requestedKind) -and (-not [string]::Equals($actionKind, $requestedKind, [System.StringComparison]::OrdinalIgnoreCase))) {
    continue
  }

  $candidates += [ordered]@{
    element = $candidate
    summary = $summary
    actionKind = $actionKind
  }
}

if ($candidates.Count -eq 0) {
  throw 'No encontre una accion visible de 3Dfindit que coincida con el filtro indicado.'
}

$match = $null
if (($null -ne $payload.uiElementIndex) -or ($candidates.Count -eq 1)) {
  $match = $candidates[0]
} else {
  $exactLabelMatches = @()
  if ($null -ne $requestedLabel) {
    foreach ($candidate in $candidates) {
      if ([string]::Equals((Get-NullableString $candidate.summary.name), $requestedLabel, [System.StringComparison]::OrdinalIgnoreCase)) {
        $exactLabelMatches += $candidate
      }
    }
  }

  if ($exactLabelMatches.Count -eq 1) {
    $match = $exactLabelMatches[0]
  } else {
    $candidateNames = @($candidates | Select-Object -First 6 | ForEach-Object {
      if ($null -ne $_.summary.name) { $_.summary.name } else { "index=" + $_.summary.index }
    })
    throw ("La accion indicada es ambigua. Coincidencias: " + ($candidateNames -join ", "))
  }
}

$element = $match.element

try {
  $invoke = $element.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
  $invoke.Invoke()
} catch {
  try {
    $selection = $element.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern)
    $selection.Select()
  } catch {
    throw 'La accion indicada no soporta InvokePattern ni SelectionItemPattern.'
  }
}

$result = [ordered]@{
  window = Get-DesktopWindowSummary $window
  action = [ordered]@{
    uiElementIndex = [int]$match.summary.index
    label = Get-NullableString $match.summary.name
    actionKind = [string]$match.actionKind
    className = $match.summary.className
    controlType = $match.summary.controlType
    value = $match.summary.value
    enabled = [bool]$match.summary.isEnabled
    visible = -not [bool]$match.summary.isOffscreen
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 240000);
}

export async function completeInventor3dFinditCadFlow(input?: {
  preferredFormat?: "inventor" | "step" | "sat" | "iges" | "stl" | "obj" | string;
  downloadDirectory?: string;
  initialInventorDocumentCount?: number;
  timeoutMs?: number;
}): Promise<InventorCommandResult<Inventor3dFinditCadFlowSummary>> {
  const downloadDirectory = resolveUserPath(input?.downloadDirectory ?? path.join(os.homedir(), "Downloads")).replace(/\\/g, "\\\\");
  const timeoutMs = Math.min(Math.max(input?.timeoutMs ?? 90000, 5000), 300000);
  const payload = JSON.stringify({
    preferredFormat: input?.preferredFormat ?? "inventor",
    downloadDirectory,
    initialInventorDocumentCount: input?.initialInventorDocumentCount ?? null,
    timeoutMs,
  });

  return runUiAutomationJson<Inventor3dFinditCadFlowSummary>(`
$payload = ConvertFrom-Json @'
${payload}
'@

$preferredFormat = Get-NullableString $payload.preferredFormat
$downloadDirectory = [string]$payload.downloadDirectory
$initialInventorDocumentCount = $payload.initialInventorDocumentCount
$timeoutMs = if ($null -eq $payload.timeoutMs) { 90000 } else { [int]$payload.timeoutMs }
$startedUtc = [DateTime]::UtcNow.AddSeconds(-5)
$deadline = (Get-Date).AddMilliseconds($timeoutMs)
$observedWindows = @()
$observedWindowKeys = @{}
$invokedSteps = @()
$invokedElementKeys = @{}
$lastStatus = 'waiting_for_3dfindit_cad_flow'

if (-not (Test-Path -LiteralPath $downloadDirectory)) {
  New-Item -ItemType Directory -Force -Path $downloadDirectory | Out-Null
}

function Get-FormatTokens([string]$format) {
  $normalized = if ([string]::IsNullOrWhiteSpace($format)) { 'inventor' } else { $format.ToLowerInvariant() }

  switch ($normalized) {
    'inventor' { return @('autodesk inventor', 'inventor', '.ipt', '.iam', 'ipt', 'iam') }
    'step' { return @('step', 'stp', 'ap214', 'ap242') }
    'sat' { return @('sat', 'acis') }
    'iges' { return @('iges', 'igs') }
    'stl' { return @('stl') }
    'obj' { return @('obj') }
    default { return @($normalized) }
  }
}

function Test-CadFlowWindow($summary) {
  $title = if ($null -eq $summary.title) { '' } else { [string]$summary.title }
  $className = if ($null -eq $summary.className) { '' } else { [string]$summary.className }
  $processName = if ($null -eq $summary.processName) { '' } else { [string]$summary.processName }
  $haystack = ($title + ' ' + $className + ' ' + $processName).ToLowerInvariant()
  $processHaystack = $processName.ToLowerInvariant()

  if ($haystack.Contains('3dfindit') -or
      $haystack.Contains('partcommunity') -or
      $haystack.Contains('cadenas') -or
      $processHaystack.Contains('pdllhost')) {
    return $true
  }

  $knownCadHost = $processHaystack.Contains('inventor') -or $processHaystack.Contains('autodesk')
  $cadFlowTitle = $title.ToLowerInvariant()
  if ($knownCadHost -and
      ($cadFlowTitle.Contains('cad') -or
       $cadFlowTitle.Contains('download') -or
       $cadFlowTitle.Contains('export') -or
       $cadFlowTitle.Contains('format'))) {
    return $true
  }

  return $false
}

function Get-CadFlowWindows() {
  $children = [System.Windows.Automation.AutomationElement]::RootElement.FindAll(
    [System.Windows.Automation.TreeScope]::Children,
    [System.Windows.Automation.Condition]::TrueCondition
  )
  $matches = @()

  for ($i = 0; $i -lt $children.Count; $i++) {
    $window = $children.Item($i)
    $summary = Get-DesktopWindowSummary $window
    if (Test-CadFlowWindow $summary) {
      $matches += [ordered]@{
        element = $window
        summary = $summary
      }
    }
  }

  return $matches
}

function Get-RecentCadFiles() {
  $extensions = @('.ipt', '.iam', '.step', '.stp', '.sat', '.iges', '.igs', '.stl', '.obj', '.zip')
  $tempExtensions = @('.crdownload', '.part', '.tmp')
  $files = @()

  if (-not (Test-Path -LiteralPath $downloadDirectory)) {
    return $files
  }

  foreach ($file in Get-ChildItem -LiteralPath $downloadDirectory -File -ErrorAction SilentlyContinue) {
    $extension = [string]$file.Extension.ToLowerInvariant()
    if ($tempExtensions -contains $extension) {
      continue
    }

    if (-not ($extensions -contains $extension)) {
      continue
    }

    if ($file.LastWriteTimeUtc -lt $startedUtc) {
      continue
    }

    if ([int64]$file.Length -le 0) {
      continue
    }

    $files += [ordered]@{
      path = [string]$file.FullName
      name = [string]$file.Name
      extension = $extension
      length = [int64]$file.Length
      lastWriteTimeUtc = $file.LastWriteTimeUtc.ToString('o')
    }
  }

  return @($files | Sort-Object lastWriteTimeUtc -Descending)
}

function Get-InventorDocumentCount() {
  try {
    $inventor = [Runtime.InteropServices.Marshal]::GetActiveObject('Inventor.Application')
    return [int]$inventor.Documents.Count
  } catch {
    return $null
  }
}

function Get-CandidateScore($summary, [string[]]$formatTokens) {
  if (-not [bool]$summary.isEnabled) {
    return $null
  }

  if ([bool]$summary.isOffscreen) {
    return $null
  }

  $name = if ($null -eq $summary.name) { '' } else { [string]$summary.name }
  $className = if ($null -eq $summary.className) { '' } else { [string]$summary.className }
  $automationId = if ($null -eq $summary.automationId) { '' } else { [string]$summary.automationId }
  $value = if ($null -eq $summary.value) { '' } else { [string]$summary.value }
  $controlType = if ($null -eq $summary.controlType) { '' } else { [string]$summary.controlType }
  $haystack = ($name + ' ' + $className + ' ' + $automationId + ' ' + $value).ToLowerInvariant()

  if ($haystack.Contains('cancel') -or
      $haystack.Contains('close') -or
      $haystack.Contains('cerrar') -or
      $haystack.Contains('abbrechen') -or
      $haystack.Contains('login') -or
      $haystack.Contains('register') -or
      $haystack.Contains('help') -or
      $haystack.Contains('support')) {
    return $null
  }

  $canOperate = [bool]$summary.canInvoke -or
    $controlType -eq 'ControlType.Button' -or
    $controlType -eq 'ControlType.Hyperlink' -or
    $controlType -eq 'ControlType.ListItem' -or
    $controlType -eq 'ControlType.MenuItem' -or
    $controlType -eq 'ControlType.RadioButton' -or
    $controlType -eq 'ControlType.CheckBox' -or
    $controlType -eq 'ControlType.ComboBox'

  if (-not $canOperate) {
    return $null
  }

  foreach ($token in $formatTokens) {
    if ((-not [string]::IsNullOrWhiteSpace($token)) -and $haystack.Contains($token.ToLowerInvariant())) {
      return [ordered]@{
        score = 100
        reason = 'select_format:' + $token
      }
    }
  }

  if ($haystack.Contains('cad format') -or
      $haystack.Contains('cad-formats') -or
      $haystack.Contains('format cad') -or
      $haystack.Contains('formato cad')) {
    return [ordered]@{
      score = 80
      reason = 'open_format_selector'
    }
  }

  if ($haystack.Contains('generate cad') -or
      $haystack.Contains('generate') -or
      $haystack.Contains('download cad') -or
      $haystack.Contains('download model') -or
      $haystack.Contains('download') -or
      $haystack.Contains('send to cad') -or
      $haystack.Contains('transfer to cad') -or
      $haystack.Contains('open in cad') -or
      $haystack.Contains('insert into cad') -or
      $haystack.Contains('insert') -or
      $haystack.Contains('place') -or
      $haystack.Contains('start') -or
      $haystack.Contains('continue') -or
      $haystack.Contains('next') -or
      $haystack.Contains('ok') -or
      $haystack.Contains('accept') -or
      $haystack.Contains('aceptar') -or
      $haystack.Contains('apply')) {
    return [ordered]@{
      score = 60
      reason = 'invoke_primary_action'
    }
  }

  return $null
}

function Invoke-CadFlowElement($element) {
  try {
    $invoke = $element.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
    $invoke.Invoke()
    return
  } catch {
  }

  try {
    $selection = $element.GetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern)
    $selection.Select()
    return
  } catch {
  }

  try {
    $toggle = $element.GetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern)
    $toggle.Toggle()
    return
  } catch {
  }

  try {
    $expand = $element.GetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern)
    $expand.Expand()
    return
  } catch {
  }

  throw 'El control elegido del flujo CAD no soporta una accion automatizable.'
}

$formatTokens = Get-FormatTokens $preferredFormat

while ((Get-Date) -lt $deadline) {
  $downloadedFiles = Get-RecentCadFiles
  if ($downloadedFiles.Count -gt 0) {
    $lastStatus = 'download_detected'
    break
  }

  $currentInventorDocumentCount = Get-InventorDocumentCount
  if (($null -ne $initialInventorDocumentCount) -and
      ($null -ne $currentInventorDocumentCount) -and
      ([int]$currentInventorDocumentCount -gt [int]$initialInventorDocumentCount)) {
    $lastStatus = 'inventor_document_detected'
    break
  }

  $windows = Get-CadFlowWindows
  foreach ($windowMatch in $windows) {
    $windowSummary = $windowMatch.summary
    $windowKey = ([string]$windowSummary.nativeWindowHandle) + '|' + ([string]$windowSummary.title) + '|' + ([string]$windowSummary.processName)
    if (-not $observedWindowKeys.ContainsKey($windowKey)) {
      $observedWindows += $windowSummary
      $observedWindowKeys[$windowKey] = $true
    }
  }

  $best = $null
  foreach ($windowMatch in $windows) {
    $window = $windowMatch.element
    $all = $window.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)

    for ($i = 0; $i -lt $all.Count; $i++) {
      $candidate = $all.Item($i)
      $summary = Get-DesktopElementSummary $candidate $i
      $score = Get-CandidateScore $summary $formatTokens
      if ($null -eq $score) {
        continue
      }

      $elementKey = ([string]$windowMatch.summary.nativeWindowHandle) + '|' + ([string]$summary.index) + '|' + ([string]$summary.name) + '|' + ([string]$score.reason)
      if ($invokedElementKeys.ContainsKey($elementKey)) {
        continue
      }

      if (($null -eq $best) -or ([int]$score.score -gt [int]$best.score)) {
        $best = [ordered]@{
          window = $window
          windowSummary = $windowMatch.summary
          element = $candidate
          summary = $summary
          score = [int]$score.score
          reason = [string]$score.reason
          key = $elementKey
        }
      }
    }
  }

  if (($null -ne $best) -and ($invokedSteps.Count -lt 10)) {
    try {
      Invoke-CadFlowElement $best.element
      $invokedElementKeys[$best.key] = $true
      $invokedSteps += [ordered]@{
        window = $best.windowSummary
        element = Get-DesktopElementSummary $best.element ([int]$best.summary.index)
        reason = [string]$best.reason
      }
      $lastStatus = 'invoked_' + [string]$best.reason
      Start-Sleep -Milliseconds 1200
      continue
    } catch {
      $invokedElementKeys[$best.key] = $true
      $lastStatus = 'candidate_failed:' + $_.Exception.Message
    }
  }

  Start-Sleep -Milliseconds 900
}

$finalFiles = @(Get-RecentCadFiles)
$finalInventorDocumentCount = Get-InventorDocumentCount
$inventorDocumentDetected = ($null -ne $initialInventorDocumentCount) -and
  ($null -ne $finalInventorDocumentCount) -and
  ([int]$finalInventorDocumentCount -gt [int]$initialInventorDocumentCount)
$completed = ($finalFiles.Count -gt 0) -or [bool]$inventorDocumentDetected
if ((-not $completed) -and ($invokedSteps.Count -gt 0)) {
  $lastStatus = 'actions_invoked_no_download_detected'
}

$result = [ordered]@{
  completed = [bool]$completed
  status = [string]$lastStatus
  preferredFormat = Get-NullableString $preferredFormat
  downloadDirectory = [string]$downloadDirectory
  inventorDocumentDetected = [bool]$inventorDocumentDetected
  observedWindows = @($observedWindows)
  invokedSteps = @($invokedSteps)
  downloadedFiles = @($finalFiles)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 16 -Compress))
`, timeoutMs + 15000);
}

export async function ensureInventorDocument(
  input: InventorEnsureDocumentInput,
): Promise<InventorCommandResult<InventorEnsureDocumentSummary>> {
  const resolvedPath = input.filePath ? resolveUserPath(input.filePath).replace(/\\/g, "\\\\") : null;
  const payload = JSON.stringify({
    documentType: input.documentType,
    filePath: resolvedPath,
    forceNew: input.forceNew ?? false,
  });
  const typeValue = documentTypeValue(input.documentType);

  return runInventorJson<InventorEnsureDocumentSummary>(`
$connection = Connect-Inventor $true $true
$app = $connection.app
$payload = ConvertFrom-Json @'
${payload}
'@
$targetPath = if ([string]::IsNullOrWhiteSpace($payload.filePath)) { $null } else { [string]$payload.filePath }
$forceNew = if ($null -eq $payload.forceNew) { $false } else { [bool]$payload.forceNew }
$doc = $null
$action = $null

if ($null -ne $targetPath) {
  if (-not (Test-Path -LiteralPath $targetPath)) {
    throw "No existe el archivo: $targetPath"
  }

  $doc = Get-OpenDocumentByPath $app $targetPath
  if ($null -eq $doc) {
    $doc = $app.Documents.Open($targetPath, $true)
  }

  if ([int]$doc.DocumentType -ne ${typeValue}) {
    throw "El archivo '$targetPath' no es de tipo ${input.documentType}."
  }

  $action = 'opened_existing'
}

if (($null -eq $doc) -and (-not $forceNew) -and ($app.Documents.Count -gt 0)) {
  $activeDocument = $app.ActiveDocument
  if (($null -ne $activeDocument) -and ([int]$activeDocument.DocumentType -eq ${typeValue})) {
    $doc = $activeDocument
    $action = 'reused_active'
  }
}

if ($null -eq $doc) {
  $doc = $app.Documents.Add(${typeValue})
  $action = 'created_new'
}

Ensure-PartDocumentMillimeters $doc
$doc.Activate()
$summary = Get-DocumentSummary $doc

$result = [ordered]@{
  document = $summary
  createdDocument = $summary
  visible = [bool]$app.Visible
  action = $action
  requestedPath = $targetPath
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`);
}

export async function createInventorDocument(
  documentType: InventorDocumentType,
) : Promise<InventorCommandResult<InventorEnsureDocumentSummary>> {
  return ensureInventorDocument({
    documentType,
    forceNew: false,
  });
}

export async function listInventorUserParameters(): Promise<
  InventorCommandResult<{ document: InventorDocumentSummary; parameters: InventorUserParameter[] }>
> {
  return runInventorJson<{ document: InventorDocumentSummary; parameters: InventorUserParameter[] }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-ActiveDocumentRequired $app

if (([int]$doc.DocumentType -ne 12290) -and ([int]$doc.DocumentType -ne 12291)) {
  throw 'Los parametros de usuario solo se soportan por ahora en documentos de pieza o ensamblaje.'
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  parameters = Get-UserParametersSummary $doc
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`);
}

export async function upsertInventorUserParameters(
  updates: InventorParameterUpdate[],
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; updatedParameters: InventorUserParameter[] }>> {
  const payload = JSON.stringify(updates);

  return runInventorJson<{ document: InventorDocumentSummary; updatedParameters: InventorUserParameter[] }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-ActiveDocumentRequired $app

if (([int]$doc.DocumentType -ne 12290) -and ([int]$doc.DocumentType -ne 12291)) {
  throw 'Los parametros de usuario solo se soportan por ahora en documentos de pieza o ensamblaje.'
}

$updates = ConvertFrom-Json @'
${payload}
'@

$userParameters = $doc.ComponentDefinition.Parameters.UserParameters
$updatedParameters = @()

foreach ($update in $updates) {
  $existing = $null

  try {
    $existing = $userParameters.Item([string]$update.name)
  } catch {
    $existing = $null
  }

  if ($null -eq $existing) {
    $units = if ([string]::IsNullOrWhiteSpace($update.units)) { 'mm' } else { [string]$update.units }
    $existing = $userParameters.AddByExpression([string]$update.name, [string]$update.expression, $units)
  } else {
    $existing.Expression = [string]$update.expression
  }

  if ($null -ne $update.comment) {
    $existing.Comment = [string]$update.comment
  }

  $updatedParameters += [ordered]@{
    name = [string]$existing.Name
    expression = [string]$existing.Expression
    units = [string]$existing.Units
    value = [double]$existing.Value
    comment = if ($null -eq $existing.Comment) { '' } else { [string]$existing.Comment }
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  updatedParameters = $updatedParameters
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`);
}

export async function listInventorPropertySets(): Promise<
  InventorCommandResult<{ document: InventorDocumentSummary; propertySets: InventorPropertySetSummary[] }>
> {
  return runInventorJson<{ document: InventorDocumentSummary; propertySets: InventorPropertySetSummary[] }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-ActiveDocumentRequired $app

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  propertySets = Get-PropertySetsSummary $doc
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`);
}

export async function upsertInventorCustomProperties(
  properties: InventorCustomPropertyUpdate[],
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; updatedProperties: InventorPropertyEntry[] }>> {
  const payload = JSON.stringify(properties);

  return runInventorJson<{ document: InventorDocumentSummary; updatedProperties: InventorPropertyEntry[] }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-ActiveDocumentRequired $app
$updates = ConvertFrom-Json @'
${payload}
'@
$propertySet = $doc.PropertySets.Item('${USER_DEFINED_PROPERTY_SET}')
$updatedProperties = @()

foreach ($update in $updates) {
  $property = $null

  try {
    $property = $propertySet.Item([string]$update.name)
    $property.Value = $update.value
  } catch {
    $property = $propertySet.Add($update.value, [string]$update.name)
  }

  $value = Convert-PropertyValue $property.Value
  $updatedProperties += [ordered]@{
    name = [string]$property.Name
    value = $value
    valueType = if ($null -eq $value) { 'null' } else { [string]$value.GetType().Name }
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  updatedProperties = $updatedProperties
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`);
}

export async function createInventorPlanarSketch(
  input: InventorPlanarSketchInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; sketch: InventorSketchSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; sketch: InventorSketchSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$plane = Resolve-WorkPlane $componentDefinition $payload.plane $payload.workPlaneName
$sketch = $componentDefinition.Sketches.Add($plane)

if (-not [string]::IsNullOrWhiteSpace($payload.sketchName)) {
  $sketch.Name = [string]$payload.sketchName
}

$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
Add-SketchEntities $app $sketch $payload.entities $units

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function listInventorSketches(): Promise<
  InventorCommandResult<{ document: InventorDocumentSummary; sketches: InventorSketchSummary[] }>
> {
  return runInventorJson<{ document: InventorDocumentSummary; sketches: InventorSketchSummary[] }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$componentDefinition = $doc.ComponentDefinition
$sketches = @()

foreach ($sketch in $componentDefinition.Sketches) {
  $sketches += Get-SketchSummary $sketch
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketches = $sketches
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function inspectInventorSketch(
  sketchName: string,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    profiles: InventorSketchProfileSummary[];
    constraintStatus: InventorSketchConstraintStatusSummary;
    points: InventorSketchPointSummary[];
    lines: InventorSketchLineSummary[];
    circles: InventorSketchCircleSummary[];
    arcs: InventorSketchArcSummary[];
    ellipses: InventorSketchEllipseSummary[];
    ellipticalArcs: InventorSketchEllipticalArcSummary[];
    splines: InventorSketchSplineSummary[];
    controlPointSplines: InventorSketchControlPointSplineSummary[];
    textBoxes: InventorSketchTextBoxSummary[];
    sketchImages: InventorSketchImageSummary[];
    rectangularPatterns: InventorSketchRectangularPatternSummary[];
    circularPatterns: InventorSketchCircularPatternSummary[];
  }>
> {
  const payload = JSON.stringify({ sketchName });

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    profiles: InventorSketchProfileSummary[];
    constraintStatus: InventorSketchConstraintStatusSummary;
    points: InventorSketchPointSummary[];
    lines: InventorSketchLineSummary[];
    circles: InventorSketchCircleSummary[];
    arcs: InventorSketchArcSummary[];
    ellipses: InventorSketchEllipseSummary[];
    ellipticalArcs: InventorSketchEllipticalArcSummary[];
    splines: InventorSketchSplineSummary[];
    controlPointSplines: InventorSketchControlPointSplineSummary[];
    textBoxes: InventorSketchTextBoxSummary[];
    sketchImages: InventorSketchImageSummary[];
    rectangularPatterns: InventorSketchRectangularPatternSummary[];
    circularPatterns: InventorSketchCircularPatternSummary[];
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$sketchSummary = Get-SketchSummary $sketch
$profiles = @(Get-SketchProfileSummaries $sketch)
$points = @()
$lines = @()
$circles = @()
$arcs = @()
$ellipses = @()
$ellipticalArcs = @()
$splines = @()
$controlPointSplines = @()
$textBoxes = @()
$sketchImages = @()
$rectangularPatterns = @()
$circularPatterns = @()

for ($i = 1; $i -le $sketch.SketchPoints.Count; $i++) {
  $points += Get-SketchPointSummary ($sketch.SketchPoints.Item($i)) $i
}

for ($i = 1; $i -le $sketch.SketchLines.Count; $i++) {
  $lines += Get-SketchLineSummary ($sketch.SketchLines.Item($i)) $i
}

for ($i = 1; $i -le $sketch.SketchCircles.Count; $i++) {
  $circles += Get-SketchCircleSummary ($sketch.SketchCircles.Item($i)) $i
}

for ($i = 1; $i -le $sketch.SketchArcs.Count; $i++) {
  $arcs += Get-SketchArcSummary ($sketch.SketchArcs.Item($i)) $i
}

for ($i = 1; $i -le $sketch.SketchEllipses.Count; $i++) {
  $ellipses += Get-SketchEllipseSummary ($sketch.SketchEllipses.Item($i)) $i
}

for ($i = 1; $i -le $sketch.SketchEllipticalArcs.Count; $i++) {
  $ellipticalArcs += Get-SketchEllipticalArcSummary ($sketch.SketchEllipticalArcs.Item($i)) $i
}

for ($i = 1; $i -le $sketch.SketchSplines.Count; $i++) {
  $splines += Get-SketchSplineSummary ($sketch.SketchSplines.Item($i)) $i
}

for ($i = 1; $i -le $sketch.SketchControlPointSplines.Count; $i++) {
  $controlPointSplines += Get-SketchControlPointSplineSummary ($sketch.SketchControlPointSplines.Item($i)) $i
}

for ($i = 1; $i -le $sketch.TextBoxes.Count; $i++) {
  $textBoxes += Get-SketchTextBoxSummary ($sketch.TextBoxes.Item($i)) $i
}

for ($i = 1; $i -le $sketch.SketchImages.Count; $i++) {
  $sketchImages += Get-SketchImageSummary ($sketch.SketchImages.Item($i)) $i
}

for ($i = 1; $i -le $sketch.RectangularPatterns.Count; $i++) {
  $rectangularPatterns += Get-SketchRectangularPatternSummary ($sketch.RectangularPatterns.Item($i)) $i
}

for ($i = 1; $i -le $sketch.CircularPatterns.Count; $i++) {
  $circularPatterns += Get-SketchCircularPatternSummary ($sketch.CircularPatterns.Item($i)) $i
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = $sketchSummary
  profiles = $profiles
  constraintStatus = Get-SketchConstraintStatusSummary $sketch
  points = $points
  lines = $lines
  circles = $circles
  arcs = $arcs
  ellipses = $ellipses
  ellipticalArcs = $ellipticalArcs
  splines = $splines
  controlPointSplines = $controlPointSplines
  textBoxes = $textBoxes
  sketchImages = $sketchImages
  rectangularPatterns = $rectangularPatterns
  circularPatterns = $circularPatterns
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function listInventor3dSketches(): Promise<
  InventorCommandResult<{ document: InventorDocumentSummary; sketches: Inventor3dSketchSummary[] }>
> {
  return runInventorJson<{ document: InventorDocumentSummary; sketches: Inventor3dSketchSummary[] }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$componentDefinition = $doc.ComponentDefinition
$sketches = @()

foreach ($sketch in $componentDefinition.Sketches3D) {
  $sketches += Get-3dSketchSummary $sketch
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketches = $sketches
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function inspectInventor3dSketch(
  sketchName: string,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: Inventor3dSketchSummary;
    profiles: Inventor3dSketchProfileSummary[];
    intersectionCurves: Inventor3dSketchIntersectionCurveSummary[];
  }>
> {
  const payload = JSON.stringify({ sketchName });

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: Inventor3dSketchSummary;
    profiles: Inventor3dSketchProfileSummary[];
    intersectionCurves: Inventor3dSketchIntersectionCurveSummary[];
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-3dSketch $componentDefinition ([string]$payload.sketchName)
$profiles = @()
$intersectionCurves = @()

for ($i = 1; $i -le $sketch.Profiles3D.Count; $i++) {
  $profiles += Get-3dSketchProfileSummary ($sketch.Profiles3D.Item($i)) $i
}

for ($i = 1; $i -le $sketch.IntersectionCurves.Count; $i++) {
  $curve = $sketch.IntersectionCurves.Item($i)
  $curveName = $null

  try {
    $curveName = [string]$curve.Name
  } catch {
    $curveName = $null
  }

  $intersectionCurves += [ordered]@{
    index = $i
    name = $curveName
    sketchEntityCount = Get-3dSketchIntersectionCurveEntityCount $curve
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-3dSketchSummary $sketch
  profiles = $profiles
  intersectionCurves = $intersectionCurves
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function createInventor3dIntersectionCurve(
  input: Inventor3dIntersectionCurveInput,
): Promise<InventorCommandResult<Inventor3dIntersectionCurveSummary>> {
  const payload = JSON.stringify({
    bodyIndex: input.bodyIndex ?? 1,
    plane: input.plane ?? "xy",
    workPlaneName: input.workPlaneName ?? null,
    sketchName: input.sketchName ?? null,
    createProfile: input.createProfile ?? true,
    profileMode: input.profileMode ?? "auto",
  });

  return runInventorJson<Inventor3dIntersectionCurveSummary>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$bodyIndex = [int]$payload.bodyIndex
$body = Get-BodyRequired $componentDefinition $bodyIndex
$workPlane = Resolve-WorkPlane $componentDefinition ([string]$payload.plane) ([string]$payload.workPlaneName)
$profileMode = if ([string]::IsNullOrWhiteSpace([string]$payload.profileMode)) { 'auto' } else { ([string]$payload.profileMode).ToLowerInvariant() }
$sketch = $componentDefinition.Sketches3D.Add()

if (-not [string]::IsNullOrWhiteSpace([string]$payload.sketchName)) {
  $sketch.Name = [string]$payload.sketchName
}

$null = $sketch.IntersectionCurves.Add($body, $workPlane)
$createdProfile = $false

if ($null -eq $payload.createProfile -or [bool]$payload.createProfile) {
  try {
    $null = New-3dSketchProfile $sketch ([string]$sketch.Name) $profileMode
    $createdProfile = $true
  } catch {
    $createdProfile = $false
  }
}

$profiles = @()
for ($i = 1; $i -le $sketch.Profiles3D.Count; $i++) {
  $profiles += Get-3dSketchProfileSummary ($sketch.Profiles3D.Item($i)) $i
}

$intersectionCurves = @()
for ($i = 1; $i -le $sketch.IntersectionCurves.Count; $i++) {
  $curve = $sketch.IntersectionCurves.Item($i)
  $curveName = $null

  try {
    $curveName = [string]$curve.Name
  } catch {
    $curveName = $null
  }

  $intersectionCurves += [ordered]@{
    index = $i
    name = $curveName
    sketchEntityCount = Get-3dSketchIntersectionCurveEntityCount $curve
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-3dSketchSummary $sketch
  bodyIndex = $bodyIndex
  workPlaneName = [string]$workPlane.Name
  createdProfile = $createdProfile
  profiles = $profiles
  intersectionCurves = $intersectionCurves
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function createInventorProjectedCutSection(
  input: InventorProjectedCutSectionInput,
): Promise<InventorCommandResult<InventorProjectedCutSectionSummary>> {
  const payload = JSON.stringify({
    plane: input.plane ?? "xy",
    workPlaneName: input.workPlaneName ?? null,
    sketchName: input.sketchName ?? null,
  });

  return runInventorJson<InventorProjectedCutSectionSummary>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$workPlane = Resolve-WorkPlane $componentDefinition ([string]$payload.plane) ([string]$payload.workPlaneName)
$sketch = $componentDefinition.Sketches.Add($workPlane)

if (-not [string]::IsNullOrWhiteSpace([string]$payload.sketchName)) {
  $sketch.Name = [string]$payload.sketchName
}

try {
  $projectedCut = $sketch.ProjectedCuts.Add()
} catch {
  $sketch.Delete()
  throw "No pude crear el projected cut sobre el plano '$([string]$workPlane.Name)'. $($_.Exception.Message)"
}

$projectedCutEntityCount = [int]$projectedCut.SketchEntities.Count

if ($projectedCutEntityCount -eq 0) {
  $sketch.Delete()
  throw "El projected cut sobre el plano '$([string]$workPlane.Name)' no genero entidades de sketch."
}

try {
  $profileMaterialization = Materialize-SketchLoopProfiles $app $sketch
} catch {
  throw "Cree el projected cut en '$([string]$sketch.Name)', pero no pude materializar perfiles seleccionables. $($_.Exception.Message)"
}

if ($profileMaterialization.profiles.Count -eq 0) {
  throw "Cree el projected cut en '$([string]$sketch.Name)', pero el sketch no produjo perfiles cerrados seleccionables."
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  workPlaneName = [string]$workPlane.Name
  projectedCutCount = [int]$sketch.ProjectedCuts.Count
  projectedCutEntityCount = $projectedCutEntityCount
  combinedProfileIndex = $profileMaterialization.combinedProfileIndex
  loopProfileIndices = @($profileMaterialization.loopProfileIndices)
  loopSketches = @($profileMaterialization.loopSketches)
  profiles = $profileMaterialization.profiles
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function renameInventorSketch(
  input: InventorSketchRenameInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; sketch: InventorSketchSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; sketch: InventorSketchSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$sketch.Name = [string]$payload.newName

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorSketchEntities(
  input: InventorSketchEntitiesAppendInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    addedEntityCount: number;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    addedEntityCount: number;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$beforeCount = [int]$sketch.SketchEntities.Count
Add-SketchEntities $app $sketch $payload.entities $units
$afterCount = [int]$sketch.SketchEntities.Count

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  addedEntityCount = ($afterCount - $beforeCount)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function deleteInventorSketchEntities(
  input: InventorSketchEntityDeleteInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    deletedPointCount: number;
    deletedLineCount: number;
    deletedCircleCount: number;
    deletedArcCount: number;
    deletedEllipseCount: number;
    deletedEllipticalArcCount: number;
    deletedSplineCount: number;
    deletedControlPointSplineCount: number;
    deletedTextBoxCount: number;
    deletedSketchImageCount: number;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    deletedPointCount: number;
    deletedLineCount: number;
    deletedCircleCount: number;
    deletedArcCount: number;
    deletedEllipseCount: number;
    deletedEllipticalArcCount: number;
    deletedSplineCount: number;
    deletedControlPointSplineCount: number;
    deletedTextBoxCount: number;
    deletedSketchImageCount: number;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$pointIndices = @()
$lineIndices = @()
$circleIndices = @()
$arcIndices = @()
$ellipseIndices = @()
$ellipticalArcIndices = @()
$splineIndices = @()
$controlPointSplineIndices = @()
$textBoxIndices = @()
$sketchImageIndices = @()

if ($null -ne $payload.pointIndices) {
  $pointIndices = @($payload.pointIndices | ForEach-Object { [int]$_ } | Sort-Object -Descending -Unique)
}

if ($null -ne $payload.lineIndices) {
  $lineIndices = @($payload.lineIndices | ForEach-Object { [int]$_ } | Sort-Object -Descending -Unique)
}

if ($null -ne $payload.circleIndices) {
  $circleIndices = @($payload.circleIndices | ForEach-Object { [int]$_ } | Sort-Object -Descending -Unique)
}

if ($null -ne $payload.arcIndices) {
  $arcIndices = @($payload.arcIndices | ForEach-Object { [int]$_ } | Sort-Object -Descending -Unique)
}

if ($null -ne $payload.ellipseIndices) {
  $ellipseIndices = @($payload.ellipseIndices | ForEach-Object { [int]$_ } | Sort-Object -Descending -Unique)
}

if ($null -ne $payload.ellipticalArcIndices) {
  $ellipticalArcIndices = @($payload.ellipticalArcIndices | ForEach-Object { [int]$_ } | Sort-Object -Descending -Unique)
}

if ($null -ne $payload.splineIndices) {
  $splineIndices = @($payload.splineIndices | ForEach-Object { [int]$_ } | Sort-Object -Descending -Unique)
}

if ($null -ne $payload.controlPointSplineIndices) {
  $controlPointSplineIndices = @($payload.controlPointSplineIndices | ForEach-Object { [int]$_ } | Sort-Object -Descending -Unique)
}

if ($null -ne $payload.textBoxIndices) {
  $textBoxIndices = @($payload.textBoxIndices | ForEach-Object { [int]$_ } | Sort-Object -Descending -Unique)
}

if ($null -ne $payload.sketchImageIndices) {
  $sketchImageIndices = @($payload.sketchImageIndices | ForEach-Object { [int]$_ } | Sort-Object -Descending -Unique)
}

if (($pointIndices.Count -eq 0) -and ($lineIndices.Count -eq 0) -and ($circleIndices.Count -eq 0) -and ($arcIndices.Count -eq 0) -and ($ellipseIndices.Count -eq 0) -and ($ellipticalArcIndices.Count -eq 0) -and ($splineIndices.Count -eq 0) -and ($controlPointSplineIndices.Count -eq 0) -and ($textBoxIndices.Count -eq 0) -and ($sketchImageIndices.Count -eq 0)) {
  throw 'Debes indicar al menos un indice de entidad de sketch para borrar.'
}

foreach ($pointIndex in $pointIndices) {
  if ($pointIndex -lt 1 -or $pointIndex -gt $sketch.SketchPoints.Count) {
    throw "El point index $pointIndex no existe en el sketch '$([string]$sketch.Name)'."
  }

  $sketch.SketchPoints.Item($pointIndex).Delete()
}

foreach ($lineIndex in $lineIndices) {
  if ($lineIndex -lt 1 -or $lineIndex -gt $sketch.SketchLines.Count) {
    throw "El line index $lineIndex no existe en el sketch '$([string]$sketch.Name)'."
  }

  $sketch.SketchLines.Item($lineIndex).Delete()
}

foreach ($circleIndex in $circleIndices) {
  if ($circleIndex -lt 1 -or $circleIndex -gt $sketch.SketchCircles.Count) {
    throw "El circle index $circleIndex no existe en el sketch '$([string]$sketch.Name)'."
  }

  $sketch.SketchCircles.Item($circleIndex).Delete()
}

foreach ($arcIndex in $arcIndices) {
  if ($arcIndex -lt 1 -or $arcIndex -gt $sketch.SketchArcs.Count) {
    throw "El arc index $arcIndex no existe en el sketch '$([string]$sketch.Name)'."
  }

  $sketch.SketchArcs.Item($arcIndex).Delete()
}

foreach ($ellipseIndex in $ellipseIndices) {
  if ($ellipseIndex -lt 1 -or $ellipseIndex -gt $sketch.SketchEllipses.Count) {
    throw "El ellipse index $ellipseIndex no existe en el sketch '$([string]$sketch.Name)'."
  }

  $sketch.SketchEllipses.Item($ellipseIndex).Delete()
}

foreach ($ellipticalArcIndex in $ellipticalArcIndices) {
  if ($ellipticalArcIndex -lt 1 -or $ellipticalArcIndex -gt $sketch.SketchEllipticalArcs.Count) {
    throw "El elliptical arc index $ellipticalArcIndex no existe en el sketch '$([string]$sketch.Name)'."
  }

  $sketch.SketchEllipticalArcs.Item($ellipticalArcIndex).Delete()
}

foreach ($splineIndex in $splineIndices) {
  if ($splineIndex -lt 1 -or $splineIndex -gt $sketch.SketchSplines.Count) {
    throw "El spline index $splineIndex no existe en el sketch '$([string]$sketch.Name)'."
  }

  $sketch.SketchSplines.Item($splineIndex).Delete()
}

foreach ($controlPointSplineIndex in $controlPointSplineIndices) {
  if ($controlPointSplineIndex -lt 1 -or $controlPointSplineIndex -gt $sketch.SketchControlPointSplines.Count) {
    throw "El control point spline index $controlPointSplineIndex no existe en el sketch '$([string]$sketch.Name)'."
  }

  $sketch.SketchControlPointSplines.Item($controlPointSplineIndex).Delete()
}

foreach ($textBoxIndex in $textBoxIndices) {
  if ($textBoxIndex -lt 1 -or $textBoxIndex -gt $sketch.TextBoxes.Count) {
    throw "El text box index $textBoxIndex no existe en el sketch '$([string]$sketch.Name)'."
  }

  $sketch.TextBoxes.Item($textBoxIndex).Delete()
}

foreach ($sketchImageIndex in $sketchImageIndices) {
  if ($sketchImageIndex -lt 1 -or $sketchImageIndex -gt $sketch.SketchImages.Count) {
    throw "El sketch image index $sketchImageIndex no existe en el sketch '$([string]$sketch.Name)'."
  }

  $sketch.SketchImages.Item($sketchImageIndex).Delete()
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  deletedPointCount = [int]$pointIndices.Count
  deletedLineCount = [int]$lineIndices.Count
  deletedCircleCount = [int]$circleIndices.Count
  deletedArcCount = [int]$arcIndices.Count
  deletedEllipseCount = [int]$ellipseIndices.Count
  deletedEllipticalArcCount = [int]$ellipticalArcIndices.Count
  deletedSplineCount = [int]$splineIndices.Count
  deletedControlPointSplineCount = [int]$controlPointSplineIndices.Count
  deletedTextBoxCount = [int]$textBoxIndices.Count
  deletedSketchImageCount = [int]$sketchImageIndices.Count
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorSketchLine(
  input: InventorSketchLineEditInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    line: InventorSketchLineSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    line: InventorSketchLineSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$lineIndex = [int]$payload.lineIndex

if ($lineIndex -lt 1 -or $lineIndex -gt $sketch.SketchLines.Count) {
  throw "El line index $lineIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$line = $sketch.SketchLines.Item($lineIndex)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }

if ($null -ne $payload.start) {
  $line.StartSketchPoint.MoveTo((Convert-Point2dToCm $app $payload.start $units))
}

if ($null -ne $payload.end) {
  $line.EndSketchPoint.MoveTo((Convert-Point2dToCm $app $payload.end $units))
}

if ($null -ne $payload.construction) {
  $line.Construction = [bool]$payload.construction
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  line = Get-SketchLineSummary $line $lineIndex
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorSketchCircle(
  input: InventorSketchCircleEditInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    circle: InventorSketchCircleSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    circle: InventorSketchCircleSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$circleIndex = [int]$payload.circleIndex

if ($circleIndex -lt 1 -or $circleIndex -gt $sketch.SketchCircles.Count) {
  throw "El circle index $circleIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$circle = $sketch.SketchCircles.Item($circleIndex)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }

if ($null -ne $payload.center) {
  $circle.CenterSketchPoint.MoveTo((Convert-Point2dToCm $app $payload.center $units))
}

if ($null -ne $payload.radius) {
  $circle.Radius = (Convert-LengthToCm ([double]$payload.radius) $units)
}

if ($null -ne $payload.construction) {
  $circle.Construction = [bool]$payload.construction
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  circle = Get-SketchCircleSummary $circle $circleIndex
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorSketchArc(
  input: InventorSketchArcEditInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    arc: InventorSketchArcSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    arc: InventorSketchArcSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$arcIndex = [int]$payload.arcIndex

if ($arcIndex -lt 1 -or $arcIndex -gt $sketch.SketchArcs.Count) {
  throw "El arc index $arcIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$arc = $sketch.SketchArcs.Item($arcIndex)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }

if ($null -ne $payload.center) {
  $arc.CenterSketchPoint.MoveTo((Convert-Point2dToCm $app $payload.center $units))
}

if ($null -ne $payload.start) {
  $arc.StartSketchPoint.MoveTo((Convert-Point2dToCm $app $payload.start $units))
}

if ($null -ne $payload.end) {
  $arc.EndSketchPoint.MoveTo((Convert-Point2dToCm $app $payload.end $units))
}

if ($null -ne $payload.construction) {
  $arc.Construction = [bool]$payload.construction
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  arc = Get-SketchArcSummary $arc $arcIndex
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorSketchPoint(
  input: InventorSketchPointEditInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    point: InventorSketchPointSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    point: InventorSketchPointSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$pointIndex = [int]$payload.pointIndex

if ($pointIndex -lt 1 -or $pointIndex -gt $sketch.SketchPoints.Count) {
  throw "El point index $pointIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$point = $sketch.SketchPoints.Item($pointIndex)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }

if ($null -ne $payload.point) {
  $point.MoveTo((Convert-Point2dToCm $app $payload.point $units))
}

if ($null -ne $payload.holeCenter) {
  $point.HoleCenter = [bool]$payload.holeCenter
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  point = Get-SketchPointSummary $point $pointIndex
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorSketchEllipse(
  input: InventorSketchEllipseEditInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    ellipse: InventorSketchEllipseSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    ellipse: InventorSketchEllipseSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$ellipseIndex = [int]$payload.ellipseIndex

if ($ellipseIndex -lt 1 -or $ellipseIndex -gt $sketch.SketchEllipses.Count) {
  throw "El ellipse index $ellipseIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$ellipse = $sketch.SketchEllipses.Item($ellipseIndex)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }

if ($null -ne $payload.center) {
  $ellipse.CenterSketchPoint.MoveTo((Convert-Point2dToCm $app $payload.center $units))
}
if ($null -ne $payload.majorRadius) {
  $ellipse.MajorRadius = (Convert-LengthToCm ([double]$payload.majorRadius) $units)
}
if ($null -ne $payload.minorRadius) {
  $ellipse.MinorRadius = (Convert-LengthToCm ([double]$payload.minorRadius) $units)
}
if ($null -ne $payload.construction) {
  $ellipse.Construction = [bool]$payload.construction
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  ellipse = Get-SketchEllipseSummary $ellipse $ellipseIndex
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorSketchEllipticalArc(
  input: InventorSketchEllipticalArcEditInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    ellipticalArc: InventorSketchEllipticalArcSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    ellipticalArc: InventorSketchEllipticalArcSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$ellipticalArcIndex = [int]$payload.ellipticalArcIndex

if ($ellipticalArcIndex -lt 1 -or $ellipticalArcIndex -gt $sketch.SketchEllipticalArcs.Count) {
  throw "El elliptical arc index $ellipticalArcIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$ellipticalArc = $sketch.SketchEllipticalArcs.Item($ellipticalArcIndex)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }

if ($null -ne $payload.center) {
  $ellipticalArc.CenterSketchPoint.MoveTo((Convert-Point2dToCm $app $payload.center $units))
}
if ($null -ne $payload.majorRadius) {
  $ellipticalArc.MajorRadius = (Convert-LengthToCm ([double]$payload.majorRadius) $units)
}
if ($null -ne $payload.minorRadius) {
  $ellipticalArc.MinorRadius = (Convert-LengthToCm ([double]$payload.minorRadius) $units)
}
if ($null -ne $payload.construction) {
  $ellipticalArc.Construction = [bool]$payload.construction
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  ellipticalArc = Get-SketchEllipticalArcSummary $ellipticalArc $ellipticalArcIndex
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorSketchSpline(
  input: InventorSketchSplineEditInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    spline: InventorSketchSplineSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    spline: InventorSketchSplineSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$splineIndex = [int]$payload.splineIndex

if ($splineIndex -lt 1 -or $splineIndex -gt $sketch.SketchSplines.Count) {
  throw "El spline index $splineIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$spline = $sketch.SketchSplines.Item($splineIndex)

if ($null -ne $payload.construction) {
  $spline.Construction = [bool]$payload.construction
}
if ($null -ne $payload.closed) {
  $spline.Closed = [bool]$payload.closed
}
if ($null -ne $payload.tension) {
  $spline.Tension = [double]$payload.tension
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  spline = Get-SketchSplineSummary $spline $splineIndex
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorSketchControlPointSpline(
  input: InventorSketchControlPointSplineEditInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    controlPointSpline: InventorSketchControlPointSplineSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    controlPointSpline: InventorSketchControlPointSplineSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$controlPointSplineIndex = [int]$payload.controlPointSplineIndex

if ($controlPointSplineIndex -lt 1 -or $controlPointSplineIndex -gt $sketch.SketchControlPointSplines.Count) {
  throw "El control point spline index $controlPointSplineIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$spline = $sketch.SketchControlPointSplines.Item($controlPointSplineIndex)

if ($null -ne $payload.construction) {
  $spline.Construction = [bool]$payload.construction
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  controlPointSpline = Get-SketchControlPointSplineSummary $spline $controlPointSplineIndex
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorSketchTextBox(
  input: InventorSketchTextBoxEditInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    textBox: InventorSketchTextBoxSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    textBox: InventorSketchTextBoxSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$textBoxIndex = [int]$payload.textBoxIndex

if ($textBoxIndex -lt 1 -or $textBoxIndex -gt $sketch.TextBoxes.Count) {
  throw "El text box index $textBoxIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$textBox = $sketch.TextBoxes.Item($textBoxIndex)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }

if ($null -ne $payload.text) {
  $textBox.Text = [string]$payload.text
}
if ($null -ne $payload.formattedText) {
  $textBox.FormattedText = [string]$payload.formattedText
}
if ($null -ne $payload.origin) {
  $textBox.Origin = (Convert-Point2dToCm $app $payload.origin $units)
}
if ($null -ne $payload.width) {
  $textBox.Width = (Convert-LengthToCm ([double]$payload.width) $units)
}
if ($null -ne $payload.height) {
  $textBox.Height = (Convert-LengthToCm ([double]$payload.height) $units)
}
if ($null -ne $payload.showBoundaries) {
  $textBox.ShowBoundaries = [bool]$payload.showBoundaries
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  textBox = Get-SketchTextBoxSummary $textBox $textBoxIndex
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorSketchImage(
  input: InventorSketchImageEditInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    sketchImage: InventorSketchImageSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    sketchImage: InventorSketchImageSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$sketchImageIndex = [int]$payload.sketchImageIndex

if ($sketchImageIndex -lt 1 -or $sketchImageIndex -gt $sketch.SketchImages.Count) {
  throw "El sketch image index $sketchImageIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$sketchImage = $sketch.SketchImages.Item($sketchImageIndex)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }

if ($null -ne $payload.position) {
  $sketchImage.Position = (Convert-Point2dToCm $app $payload.position $units)
}
if ($null -ne $payload.width) {
  $sketchImage.Width = (Convert-LengthToCm ([double]$payload.width) $units)
}
if ($null -ne $payload.height) {
  $sketchImage.Height = (Convert-LengthToCm ([double]$payload.height) $units)
}
if ($null -ne $payload.visible) {
  $sketchImage.Visible = [bool]$payload.visible
}
if ($null -ne $payload.transparent) {
  $sketchImage.Transparent = [bool]$payload.transparent
}
if ($null -ne $payload.name) {
  $sketchImage.Name = [string]$payload.name
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  sketchImage = Get-SketchImageSummary $sketchImage $sketchImageIndex
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function moveInventorSketchObjects(
  input: InventorSketchMoveInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    transform: InventorSketchTransformSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    transform: InventorSketchTransformSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$copy = if ($null -eq $payload.copy) { $false } else { [bool]$payload.copy }
$dxCm = (Convert-LengthToCm ([double]$payload.vector[0]) $units)
$dyCm = (Convert-LengthToCm ([double]$payload.vector[1]) $units)
$affectedEntityCount = [int]$payload.entities.Count
$createdEntityCount = 0

if ($copy) {
  foreach ($entityReference in $payload.entities) {
    $null = Copy-SketchEntityWithTranslation $app $sketch $entityReference $dxCm $dyCm
    $createdEntityCount += 1
  }
} else {
  $visitedPointKeys = @{}

  foreach ($entityReference in $payload.entities) {
    $entity = Resolve-SketchEntityReference $sketch $entityReference

    switch ([string]$entityReference.entityType) {
      'line' {
        $null = Move-SketchPointOnce $app $entity.StartSketchPoint $dxCm $dyCm $visitedPointKeys
        $null = Move-SketchPointOnce $app $entity.EndSketchPoint $dxCm $dyCm $visitedPointKeys
      }
      'circle' {
        $null = Move-SketchPointOnce $app $entity.CenterSketchPoint $dxCm $dyCm $visitedPointKeys
      }
      'arc' {
        $null = Move-SketchPointOnce $app $entity.CenterSketchPoint $dxCm $dyCm $visitedPointKeys
        $null = Move-SketchPointOnce $app $entity.StartSketchPoint $dxCm $dyCm $visitedPointKeys
        $null = Move-SketchPointOnce $app $entity.EndSketchPoint $dxCm $dyCm $visitedPointKeys
      }
      'point' {
        $null = Move-SketchPointOnce $app $entity $dxCm $dyCm $visitedPointKeys
      }
      default {
        throw "entityType '$([string]$entityReference.entityType)' no soportado para move."
      }
    }
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  transform = [ordered]@{
    affectedEntityCount = $affectedEntityCount
    createdEntityCount = $createdEntityCount
    copy = $copy
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function rotateInventorSketchObjects(
  input: InventorSketchRotateInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    transform: InventorSketchTransformSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    transform: InventorSketchTransformSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$copy = if ($null -eq $payload.copy) { $false } else { [bool]$payload.copy }
$angleRadians = ([double]$payload.angleDegrees * [Math]::PI / 180.0)
$centerPoint = Convert-Point2dToCm $app $payload.center $units
$centerX = [double]$centerPoint.X
$centerY = [double]$centerPoint.Y
$affectedEntityCount = [int]$payload.entities.Count
$createdEntityCount = 0

if ($copy) {
  foreach ($entityReference in $payload.entities) {
    $null = Copy-SketchEntityWithRotation $app $sketch $entityReference $centerX $centerY $angleRadians
    $createdEntityCount += 1
  }
} else {
  $visitedPointKeys = @{}

  foreach ($entityReference in $payload.entities) {
    $entity = Resolve-SketchEntityReference $sketch $entityReference

    switch ([string]$entityReference.entityType) {
      'line' {
        $null = Rotate-SketchPointOnce $app $entity.StartSketchPoint $centerX $centerY $angleRadians $visitedPointKeys
        $null = Rotate-SketchPointOnce $app $entity.EndSketchPoint $centerX $centerY $angleRadians $visitedPointKeys
      }
      'circle' {
        $null = Rotate-SketchPointOnce $app $entity.CenterSketchPoint $centerX $centerY $angleRadians $visitedPointKeys
      }
      'arc' {
        $null = Rotate-SketchPointOnce $app $entity.CenterSketchPoint $centerX $centerY $angleRadians $visitedPointKeys
        $null = Rotate-SketchPointOnce $app $entity.StartSketchPoint $centerX $centerY $angleRadians $visitedPointKeys
        $null = Rotate-SketchPointOnce $app $entity.EndSketchPoint $centerX $centerY $angleRadians $visitedPointKeys
      }
      'point' {
        $null = Rotate-SketchPointOnce $app $entity $centerX $centerY $angleRadians $visitedPointKeys
      }
      default {
        throw "entityType '$([string]$entityReference.entityType)' no soportado para rotate."
      }
    }
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  transform = [ordered]@{
    affectedEntityCount = $affectedEntityCount
    createdEntityCount = $createdEntityCount
    copy = $copy
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function offsetInventorSketchEntities(
  input: InventorSketchOffsetInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    offset: InventorSketchOffsetSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    offset: InventorSketchOffsetSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$objects = New-SketchEntityCollection $app $sketch $payload.entities
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$distanceCm = (Convert-LengthToCm ([double]$payload.distance) $units)
$naturalOffsetDirection = if ($null -eq $payload.naturalOffsetDirection) { $true } else { [bool]$payload.naturalOffsetDirection }
$includeConnectedEntities = if ($null -eq $payload.includeConnectedEntities) { $false } else { [bool]$payload.includeConnectedEntities }
$createOffsetConstraints = if ($null -eq $payload.createOffsetConstraints) { $true } else { [bool]$payload.createOffsetConstraints }
$created = $sketch.OffsetSketchEntitiesUsingDistance(
  $objects,
  $distanceCm,
  $naturalOffsetDirection,
  $includeConnectedEntities,
  $createOffsetConstraints
)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  offset = [ordered]@{
    affectedEntityCount = [int]$objects.Count
    createdEntityCount = (Get-CollectionCount $created)
    distanceCm = $distanceCm
    naturalOffsetDirection = $naturalOffsetDirection
    includeConnectedEntities = $includeConnectedEntities
    createOffsetConstraints = $createOffsetConstraints
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function offsetInventorSketchEntitiesByPoint(
  input: InventorSketchOffsetByPointInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    offset: InventorSketchOffsetByPointSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    offset: InventorSketchOffsetByPointSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$objects = New-SketchEntityCollection $app $sketch $payload.entities
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$offsetPoint = Convert-Point2dToCm $app $payload.offsetPoint $units
$includeConnectedEntities = if ($null -eq $payload.includeConnectedEntities) { $false } else { [bool]$payload.includeConnectedEntities }
$createOffsetConstraints = if ($null -eq $payload.createOffsetConstraints) { $true } else { [bool]$payload.createOffsetConstraints }
$created = $sketch.OffsetSketchEntitiesUsingPoint(
  $objects,
  $offsetPoint,
  $includeConnectedEntities,
  $createOffsetConstraints
)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  offset = [ordered]@{
    affectedEntityCount = [int]$objects.Count
    createdEntityCount = (Get-CollectionCount $created)
    offsetPointCm = @([double]$offsetPoint.X, [double]$offsetPoint.Y)
    includeConnectedEntities = $includeConnectedEntities
    createOffsetConstraints = $createOffsetConstraints
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function rectangularPatternInventorSketch(
  input: InventorSketchRectangularPatternInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    pattern: InventorSketchRectangularPatternSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    pattern: InventorSketchRectangularPatternSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$geometries = New-SketchEntityCollection $app $sketch $payload.entities
$xDirectionEntity = Resolve-SketchEntityReference $sketch $payload.xDirectionEntity
$xCount = [int]$payload.xCount
$xSpacing = (Convert-LengthToCm ([double]$payload.xSpacing) $units)
$naturalXDirection = if ($null -eq $payload.naturalXDirection) { $true } else { [bool]$payload.naturalXDirection }
$xDirectionSymmetric = if ($null -eq $payload.xDirectionSymmetric) { $false } else { [bool]$payload.xDirectionSymmetric }
$yDirectionEntity = if ($null -eq $payload.yDirectionEntity) { $xDirectionEntity } else { Resolve-SketchEntityReference $sketch $payload.yDirectionEntity }
$yCount = if ($null -eq $payload.yCount) { 1 } else { [int]$payload.yCount }
$ySpacing = if ($null -eq $payload.ySpacing) { 0.0 } else { (Convert-LengthToCm ([double]$payload.ySpacing) $units) }
$naturalYDirection = if ($null -eq $payload.naturalYDirection) { $true } else { [bool]$payload.naturalYDirection }
$yDirectionSymmetric = if ($null -eq $payload.yDirectionSymmetric) { $false } else { [bool]$payload.yDirectionSymmetric }
$associative = if ($null -eq $payload.associative) { $true } else { [bool]$payload.associative }
$fitted = if ($null -eq $payload.fitted) { $false } else { [bool]$payload.fitted }
$definition = $sketch.RectangularPatterns.CreateDefinition(
  $geometries,
  $xDirectionEntity,
  $xCount,
  $naturalXDirection,
  $xDirectionSymmetric,
  $xSpacing,
  $yDirectionEntity,
  $yCount,
  $naturalYDirection,
  $yDirectionSymmetric,
  $ySpacing,
  $associative,
  $fitted,
  $null,
  $null
)
$pattern = $sketch.RectangularPatterns.Add($definition)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  pattern = Get-SketchRectangularPatternSummary $pattern ([int]$sketch.RectangularPatterns.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorSketchRectangularPattern(
  input: InventorSketchRectangularPatternEditInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    pattern: InventorSketchRectangularPatternSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    pattern: InventorSketchRectangularPatternSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$patternIndex = [int]$payload.patternIndex

if ($patternIndex -lt 1 -or $patternIndex -gt $sketch.RectangularPatterns.Count) {
  throw "El pattern index $patternIndex no existe en RectangularPatterns del sketch '$([string]$sketch.Name)'."
}

$pattern = $sketch.RectangularPatterns.Item($patternIndex)
$definition = $pattern.Definition
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }

if ($null -ne $payload.xCount) {
  $definition.XCount.Expression = ([int]$payload.xCount).ToString([System.Globalization.CultureInfo]::InvariantCulture)
}
if ($null -ne $payload.xSpacing) {
  $definition.XSpacing.Expression = (Convert-LengthToCm ([double]$payload.xSpacing) $units).ToString([System.Globalization.CultureInfo]::InvariantCulture) + ' cm'
}
if ($null -ne $payload.yCount) {
  $definition.YCount.Expression = ([int]$payload.yCount).ToString([System.Globalization.CultureInfo]::InvariantCulture)
}
if ($null -ne $payload.ySpacing) {
  $definition.YSpacing.Expression = (Convert-LengthToCm ([double]$payload.ySpacing) $units).ToString([System.Globalization.CultureInfo]::InvariantCulture) + ' cm'
}
if ($null -ne $payload.naturalXDirection) {
  $definition.NaturalXDirection = [bool]$payload.naturalXDirection
}
if ($null -ne $payload.xDirectionSymmetric) {
  $definition.XDirectionSymmetric = [bool]$payload.xDirectionSymmetric
}
if ($null -ne $payload.naturalYDirection) {
  $definition.NaturalYDirection = [bool]$payload.naturalYDirection
}
if ($null -ne $payload.yDirectionSymmetric) {
  $definition.YDirectionSymmetric = [bool]$payload.yDirectionSymmetric
}
if ($null -ne $payload.associative) {
  $definition.Associative = [bool]$payload.associative
}
if ($null -ne $payload.fitted) {
  $definition.Fitted = [bool]$payload.fitted
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  pattern = Get-SketchRectangularPatternSummary $pattern $patternIndex
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function circularPatternInventorSketch(
  input: InventorSketchCircularPatternInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    pattern: InventorSketchCircularPatternSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    pattern: InventorSketchCircularPatternSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$geometries = New-SketchEntityCollection $app $sketch $payload.entities
$axisEntity = Resolve-SketchEntityReference $sketch $payload.axisEntity
$count = [int]$payload.count
$angleDegrees = if ($null -eq $payload.angleDegrees) { 360.0 } else { [double]$payload.angleDegrees }
$naturalAxisDirection = if ($null -eq $payload.naturalAxisDirection) { $true } else { [bool]$payload.naturalAxisDirection }
$symmetric = if ($null -eq $payload.symmetric) { $false } else { [bool]$payload.symmetric }
$associative = if ($null -eq $payload.associative) { $true } else { [bool]$payload.associative }
$fitted = if ($null -eq $payload.fitted) { $false } else { [bool]$payload.fitted }
$definition = $sketch.CircularPatterns.CreateDefinition(
  $geometries,
  $axisEntity,
  $naturalAxisDirection,
  $count,
  ($angleDegrees.ToString([System.Globalization.CultureInfo]::InvariantCulture) + ' deg'),
  $symmetric,
  $associative,
  $fitted,
  $null,
  $null
)
$pattern = $sketch.CircularPatterns.Add($definition)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  pattern = Get-SketchCircularPatternSummary $pattern ([int]$sketch.CircularPatterns.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorSketchCircularPattern(
  input: InventorSketchCircularPatternEditInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    pattern: InventorSketchCircularPatternSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    pattern: InventorSketchCircularPatternSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$patternIndex = [int]$payload.patternIndex

if ($patternIndex -lt 1 -or $patternIndex -gt $sketch.CircularPatterns.Count) {
  throw "El pattern index $patternIndex no existe en CircularPatterns del sketch '$([string]$sketch.Name)'."
}

$pattern = $sketch.CircularPatterns.Item($patternIndex)
$definition = $pattern.Definition

if ($null -ne $payload.count) {
  $definition.Count.Expression = ([int]$payload.count).ToString([System.Globalization.CultureInfo]::InvariantCulture)
}
if ($null -ne $payload.angleDegrees) {
  $definition.Angle.Expression = ([double]$payload.angleDegrees).ToString([System.Globalization.CultureInfo]::InvariantCulture) + ' deg'
}
if ($null -ne $payload.naturalAxisDirection) {
  $definition.NaturalAxisDirection = [bool]$payload.naturalAxisDirection
}
if ($null -ne $payload.symmetric) {
  $definition.Symmetric = [bool]$payload.symmetric
}
if ($null -ne $payload.associative) {
  $definition.Associative = [bool]$payload.associative
}
if ($null -ne $payload.fitted) {
  $definition.Fitted = [bool]$payload.fitted
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  pattern = Get-SketchCircularPatternSummary $pattern $patternIndex
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorSketchFillet(
  input: InventorSketchFilletInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    arc: InventorSketchArcSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    arc: InventorSketchArcSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$lineIndexOne = [int]$payload.lineIndexOne
$lineIndexTwo = [int]$payload.lineIndexTwo

if ($lineIndexOne -lt 1 -or $lineIndexOne -gt $sketch.SketchLines.Count) {
  throw "El lineIndexOne $lineIndexOne no existe en el sketch '$([string]$sketch.Name)'."
}

if ($lineIndexTwo -lt 1 -or $lineIndexTwo -gt $sketch.SketchLines.Count) {
  throw "El lineIndexTwo $lineIndexTwo no existe en el sketch '$([string]$sketch.Name)'."
}

$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$radiusCm = (Convert-LengthToCm ([double]$payload.radius) $units)
$arc = $sketch.SketchArcs.AddByFillet(
  $sketch.SketchLines.Item($lineIndexOne),
  $sketch.SketchLines.Item($lineIndexTwo),
  $radiusCm,
  (Convert-Point2dToCm $app $payload.nearPointOne $units),
  (Convert-Point2dToCm $app $payload.nearPointTwo $units)
)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  arc = Get-SketchArcSummary $arc ([int]$sketch.SketchArcs.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function listInventorSketchConstraints(
  sketchName: string,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraints: InventorSketchConstraintSummary[];
  }>
> {
  const payload = JSON.stringify({ sketchName });

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraints: InventorSketchConstraintSummary[];
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$constraints = @()

for ($i = 1; $i -le $sketch.GeometricConstraints.Count; $i++) {
  $constraints += Get-SketchConstraintSummary ($sketch.GeometricConstraints.Item($i)) $i
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  constraints = $constraints
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function addInventorSketchLineConstraint(
  input: InventorSketchLineConstraintInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$constraintType = [string]$payload.constraintType
$constraint = $null

switch ($constraintType) {
  'horizontal' {
    $lineIndex = [int]$payload.lineIndex
    if ($lineIndex -lt 1 -or $lineIndex -gt $sketch.SketchLines.Count) {
      throw "El line index $lineIndex no existe en el sketch '$([string]$sketch.Name)'."
    }

    $constraint = $sketch.GeometricConstraints.AddHorizontal($sketch.SketchLines.Item($lineIndex))
  }
  'vertical' {
    $lineIndex = [int]$payload.lineIndex
    if ($lineIndex -lt 1 -or $lineIndex -gt $sketch.SketchLines.Count) {
      throw "El line index $lineIndex no existe en el sketch '$([string]$sketch.Name)'."
    }

    $constraint = $sketch.GeometricConstraints.AddVertical($sketch.SketchLines.Item($lineIndex))
  }
  'parallel' {
    $lineIndexOne = [int]$payload.lineIndexOne
    $lineIndexTwo = [int]$payload.lineIndexTwo
    if ($lineIndexOne -lt 1 -or $lineIndexOne -gt $sketch.SketchLines.Count) {
      throw "El lineIndexOne $lineIndexOne no existe en el sketch '$([string]$sketch.Name)'."
    }
    if ($lineIndexTwo -lt 1 -or $lineIndexTwo -gt $sketch.SketchLines.Count) {
      throw "El lineIndexTwo $lineIndexTwo no existe en el sketch '$([string]$sketch.Name)'."
    }

    $constraint = $sketch.GeometricConstraints.AddParallel(
      $sketch.SketchLines.Item($lineIndexOne),
      $sketch.SketchLines.Item($lineIndexTwo)
    )
  }
  'perpendicular' {
    $lineIndexOne = [int]$payload.lineIndexOne
    $lineIndexTwo = [int]$payload.lineIndexTwo
    if ($lineIndexOne -lt 1 -or $lineIndexOne -gt $sketch.SketchLines.Count) {
      throw "El lineIndexOne $lineIndexOne no existe en el sketch '$([string]$sketch.Name)'."
    }
    if ($lineIndexTwo -lt 1 -or $lineIndexTwo -gt $sketch.SketchLines.Count) {
      throw "El lineIndexTwo $lineIndexTwo no existe en el sketch '$([string]$sketch.Name)'."
    }

    $constraint = $sketch.GeometricConstraints.AddPerpendicular(
      $sketch.SketchLines.Item($lineIndexOne),
      $sketch.SketchLines.Item($lineIndexTwo)
    )
  }
  'collinear' {
    $lineIndexOne = [int]$payload.lineIndexOne
    $lineIndexTwo = [int]$payload.lineIndexTwo
    if ($lineIndexOne -lt 1 -or $lineIndexOne -gt $sketch.SketchLines.Count) {
      throw "El lineIndexOne $lineIndexOne no existe en el sketch '$([string]$sketch.Name)'."
    }
    if ($lineIndexTwo -lt 1 -or $lineIndexTwo -gt $sketch.SketchLines.Count) {
      throw "El lineIndexTwo $lineIndexTwo no existe en el sketch '$([string]$sketch.Name)'."
    }

    $constraint = $sketch.GeometricConstraints.AddCollinear(
      $sketch.SketchLines.Item($lineIndexOne),
      $sketch.SketchLines.Item($lineIndexTwo)
    )
  }
  default {
    throw "Constraint type no soportado: $constraintType"
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  constraint = Get-SketchConstraintSummary $constraint ([int]$sketch.GeometricConstraints.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorSketchEqualLengthConstraint(
  input: InventorSketchEqualLengthConstraintInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$lineIndexOne = [int]$payload.lineIndexOne
$lineIndexTwo = [int]$payload.lineIndexTwo

if ($lineIndexOne -lt 1 -or $lineIndexOne -gt $sketch.SketchLines.Count) {
  throw "El lineIndexOne $lineIndexOne no existe en el sketch '$([string]$sketch.Name)'."
}
if ($lineIndexTwo -lt 1 -or $lineIndexTwo -gt $sketch.SketchLines.Count) {
  throw "El lineIndexTwo $lineIndexTwo no existe en el sketch '$([string]$sketch.Name)'."
}

$constraint = $sketch.GeometricConstraints.AddEqualLength(
  $sketch.SketchLines.Item($lineIndexOne),
  $sketch.SketchLines.Item($lineIndexTwo)
)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  constraint = Get-SketchConstraintSummary $constraint ([int]$sketch.GeometricConstraints.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorSketchSymmetryConstraint(
  input: InventorSketchSymmetryConstraintInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$lineIndexOne = [int]$payload.lineIndexOne
$lineIndexTwo = [int]$payload.lineIndexTwo
$symmetryLineIndex = [int]$payload.symmetryLineIndex

if ($lineIndexOne -lt 1 -or $lineIndexOne -gt $sketch.SketchLines.Count) {
  throw "El lineIndexOne $lineIndexOne no existe en el sketch '$([string]$sketch.Name)'."
}
if ($lineIndexTwo -lt 1 -or $lineIndexTwo -gt $sketch.SketchLines.Count) {
  throw "El lineIndexTwo $lineIndexTwo no existe en el sketch '$([string]$sketch.Name)'."
}
if ($symmetryLineIndex -lt 1 -or $symmetryLineIndex -gt $sketch.SketchLines.Count) {
  throw "El symmetryLineIndex $symmetryLineIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$constraint = $sketch.GeometricConstraints.AddSymmetry(
  $sketch.SketchLines.Item($lineIndexOne),
  $sketch.SketchLines.Item($lineIndexTwo),
  $sketch.SketchLines.Item($symmetryLineIndex)
)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  constraint = Get-SketchConstraintSummary $constraint ([int]$sketch.GeometricConstraints.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorSketchCoincidentConstraint(
  input: InventorSketchCoincidentConstraintInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary | null;
    mergeApplied: boolean;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary | null;
    mergeApplied: boolean;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$pointOne = Resolve-SketchPointReference $sketch $payload.pointOne
$pointTwo = Resolve-SketchPointReference $sketch $payload.pointTwo
$pointOne.Merge($pointTwo)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  constraint = $null
  mergeApplied = $true
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorSketchTangentConstraint(
  input: InventorSketchTangentConstraintInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$entityOne = Resolve-SketchEntityReference $sketch $payload.entityOne
$entityTwo = Resolve-SketchEntityReference $sketch $payload.entityTwo
$constraint = $sketch.GeometricConstraints.AddTangent($entityOne, $entityTwo)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  constraint = Get-SketchConstraintSummary $constraint ([int]$sketch.GeometricConstraints.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorSketchConcentricConstraint(
  input: InventorSketchCirclePairConstraintInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$circleIndexOne = [int]$payload.circleIndexOne
$circleIndexTwo = [int]$payload.circleIndexTwo

if ($circleIndexOne -lt 1 -or $circleIndexOne -gt $sketch.SketchCircles.Count) {
  throw "El circleIndexOne $circleIndexOne no existe en el sketch '$([string]$sketch.Name)'."
}
if ($circleIndexTwo -lt 1 -or $circleIndexTwo -gt $sketch.SketchCircles.Count) {
  throw "El circleIndexTwo $circleIndexTwo no existe en el sketch '$([string]$sketch.Name)'."
}

$constraint = $sketch.GeometricConstraints.AddConcentric(
  $sketch.SketchCircles.Item($circleIndexOne),
  $sketch.SketchCircles.Item($circleIndexTwo)
)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  constraint = Get-SketchConstraintSummary $constraint ([int]$sketch.GeometricConstraints.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorSketchEqualRadiusConstraint(
  input: InventorSketchCirclePairConstraintInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$circleIndexOne = [int]$payload.circleIndexOne
$circleIndexTwo = [int]$payload.circleIndexTwo

if ($circleIndexOne -lt 1 -or $circleIndexOne -gt $sketch.SketchCircles.Count) {
  throw "El circleIndexOne $circleIndexOne no existe en el sketch '$([string]$sketch.Name)'."
}
if ($circleIndexTwo -lt 1 -or $circleIndexTwo -gt $sketch.SketchCircles.Count) {
  throw "El circleIndexTwo $circleIndexTwo no existe en el sketch '$([string]$sketch.Name)'."
}

$constraint = $sketch.GeometricConstraints.AddEqualRadius(
  $sketch.SketchCircles.Item($circleIndexOne),
  $sketch.SketchCircles.Item($circleIndexTwo)
)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  constraint = Get-SketchConstraintSummary $constraint ([int]$sketch.GeometricConstraints.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorSketchMidpointConstraint(
  input: InventorSketchMidpointConstraintInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$point = Resolve-SketchPointReference $sketch $payload.point
$lineIndex = [int]$payload.lineIndex

if ($lineIndex -lt 1 -or $lineIndex -gt $sketch.SketchLines.Count) {
  throw "El line index $lineIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$constraint = $sketch.GeometricConstraints.AddMidpoint($point, $sketch.SketchLines.Item($lineIndex))

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  constraint = Get-SketchConstraintSummary $constraint ([int]$sketch.GeometricConstraints.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorSketchPointConstraint(
  input: InventorSketchPointConstraintInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$pointOne = Resolve-SketchPointReference $sketch $payload.pointOne
$pointTwo = Resolve-SketchPointReference $sketch $payload.pointTwo
$constraint = $null

switch ([string]$payload.constraintType) {
  'horizontal_align' {
    $constraint = $sketch.GeometricConstraints.AddHorizontalAlign($pointOne, $pointTwo)
  }
  'vertical_align' {
    $constraint = $sketch.GeometricConstraints.AddVerticalAlign($pointOne, $pointTwo)
  }
  default {
    throw "Constraint type no soportado para puntos: $([string]$payload.constraintType)"
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  constraint = Get-SketchConstraintSummary $constraint ([int]$sketch.GeometricConstraints.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorSketchGroundConstraint(
  input: InventorSketchGroundConstraintInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$entity = Resolve-SketchEntityReference $sketch $payload.entity
$constraint = $sketch.GeometricConstraints.AddGround($entity)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  constraint = Get-SketchConstraintSummary $constraint ([int]$sketch.GeometricConstraints.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorSketchMidpointToArcConstraint(
  input: InventorSketchMidpointToArcConstraintInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$point = Resolve-SketchPointReference $sketch $payload.point
$arcIndex = [int]$payload.arcIndex

if ($arcIndex -lt 1 -or $arcIndex -gt $sketch.SketchArcs.Count) {
  throw "El arc index $arcIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$constraint = $sketch.GeometricConstraints.AddMidPointToArc($point, $sketch.SketchArcs.Item($arcIndex))

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  constraint = Get-SketchConstraintSummary $constraint ([int]$sketch.GeometricConstraints.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorSketchSmoothConstraint(
  input: InventorSketchSmoothConstraintInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    constraint: InventorSketchConstraintSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$entityOne = Resolve-SketchEntityReference $sketch $payload.entityOne
$entityTwo = Resolve-SketchEntityReference $sketch $payload.entityTwo
$proximityPoint = Convert-Point2dToCm $app $payload.proximityPoint $units
$constraint = $sketch.GeometricConstraints.AddSmooth($entityOne, $entityTwo, $proximityPoint)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  constraint = Get-SketchConstraintSummary $constraint ([int]$sketch.GeometricConstraints.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function deleteInventorSketchConstraints(
  input: InventorSketchConstraintDeleteInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    deletedConstraintCount: number;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    deletedConstraintCount: number;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$constraintIndices = @($payload.constraintIndices | ForEach-Object { [int]$_ } | Sort-Object -Descending -Unique)

if ($constraintIndices.Count -eq 0) {
  throw 'Debes indicar al menos un constraint index para borrar.'
}

foreach ($constraintIndex in $constraintIndices) {
  if ($constraintIndex -lt 1 -or $constraintIndex -gt $sketch.GeometricConstraints.Count) {
    throw "El constraint index $constraintIndex no existe en el sketch '$([string]$sketch.Name)'."
  }

  $sketch.GeometricConstraints.Item($constraintIndex).Delete()
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  deletedConstraintCount = [int]$constraintIndices.Count
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function listInventorSketchDimensions(
  sketchName: string,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    dimensions: InventorSketchDimensionSummary[];
  }>
> {
  const payload = JSON.stringify({ sketchName });

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    dimensions: InventorSketchDimensionSummary[];
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$dimensions = @()

for ($i = 1; $i -le $sketch.DimensionConstraints.Count; $i++) {
  $dimensions += Get-SketchDimensionSummary ($sketch.DimensionConstraints.Item($i)) $i
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  dimensions = $dimensions
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function addInventorSketchDimension(
  input: InventorSketchDimensionInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    dimension: InventorSketchDimensionSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    dimension: InventorSketchDimensionSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$textPoint = Convert-Point2dToCm $app $payload.textPoint $units
$dimension = $null
$driven = if ($null -eq $payload.driven) { $false } else { [bool]$payload.driven }

switch ([string]$payload.type) {
  'two_point_distance' {
    $pointOne = Resolve-SketchPointReference $sketch $payload.pointOne
    $pointTwo = Resolve-SketchPointReference $sketch $payload.pointTwo
    $orientation = Resolve-DimensionOrientation ([string]$payload.orientation)
    $dimension = $sketch.DimensionConstraints.AddTwoPointDistance($pointOne, $pointTwo, $orientation, $textPoint, $driven)
  }
  'three_point_angle' {
    $pointOne = Resolve-SketchPointReference $sketch $payload.pointOne
    $pointTwo = Resolve-SketchPointReference $sketch $payload.pointTwo
    $pointThree = Resolve-SketchPointReference $sketch $payload.pointThree
    $dimension = $sketch.DimensionConstraints.AddThreePointAngle($pointOne, $pointTwo, $pointThree, $textPoint, $driven)
  }
  'circle_radius' {
    $circleIndex = [int]$payload.circleIndex
    if ($circleIndex -lt 1 -or $circleIndex -gt $sketch.SketchCircles.Count) {
      throw "El circle index $circleIndex no existe en el sketch '$([string]$sketch.Name)'."
    }

    $dimension = $sketch.DimensionConstraints.AddRadius($sketch.SketchCircles.Item($circleIndex), $textPoint, $driven)
  }
  'circle_diameter' {
    $circleIndex = [int]$payload.circleIndex
    if ($circleIndex -lt 1 -or $circleIndex -gt $sketch.SketchCircles.Count) {
      throw "El circle index $circleIndex no existe en el sketch '$([string]$sketch.Name)'."
    }

    $dimension = $sketch.DimensionConstraints.AddDiameter($sketch.SketchCircles.Item($circleIndex), $textPoint, $driven)
  }
  'offset' {
    $lineIndex = [int]$payload.lineIndex
    if ($lineIndex -lt 1 -or $lineIndex -gt $sketch.SketchLines.Count) {
      throw "El line index $lineIndex no existe en el sketch '$([string]$sketch.Name)'."
    }

    $entity = Resolve-SketchEntityReference $sketch $payload.entity
    $linearDiameter = if ($null -eq $payload.linearDiameter) { $false } else { [bool]$payload.linearDiameter }
    $dimension = $sketch.DimensionConstraints.AddOffset($sketch.SketchLines.Item($lineIndex), $entity, $textPoint, $linearDiameter, $driven)
  }
  'tangent_distance' {
    $entityOne = Resolve-SketchEntityReference $sketch $payload.entityOne
    $entityTwo = Resolve-SketchEntityReference $sketch $payload.entityTwo
    $proximityPointOne = Convert-Point2dToCm $app $payload.proximityPointOne $units
    $proximityPointTwo = Convert-Point2dToCm $app $payload.proximityPointTwo $units
    $linearDiameter = if ($null -eq $payload.linearDiameter) { $false } else { [bool]$payload.linearDiameter }
    $dimension = $sketch.DimensionConstraints.AddTangentDistance(
      $entityOne,
      $entityTwo,
      $proximityPointOne,
      $proximityPointTwo,
      $textPoint,
      $linearDiameter,
      $driven
    )
  }
  default {
    throw "Dimension type no soportado: $([string]$payload.type)"
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  dimension = Get-SketchDimensionSummary $dimension ([int]$sketch.DimensionConstraints.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function addInventorSketchAngularDimension(
  input: InventorSketchAngularDimensionInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    dimension: InventorSketchDimensionSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    dimension: InventorSketchDimensionSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$lineIndexOne = [int]$payload.lineIndexOne
$lineIndexTwo = [int]$payload.lineIndexTwo

if ($lineIndexOne -lt 1 -or $lineIndexOne -gt $sketch.SketchLines.Count) {
  throw "El lineIndexOne $lineIndexOne no existe en el sketch '$([string]$sketch.Name)'."
}
if ($lineIndexTwo -lt 1 -or $lineIndexTwo -gt $sketch.SketchLines.Count) {
  throw "El lineIndexTwo $lineIndexTwo no existe en el sketch '$([string]$sketch.Name)'."
}

$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$textPoint = Convert-Point2dToCm $app $payload.textPoint $units
$driven = if ($null -eq $payload.driven) { $false } else { [bool]$payload.driven }
$dimension = $sketch.DimensionConstraints.AddTwoLineAngle(
  $sketch.SketchLines.Item($lineIndexOne),
  $sketch.SketchLines.Item($lineIndexTwo),
  $textPoint,
  $driven
)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  dimension = Get-SketchDimensionSummary $dimension ([int]$sketch.DimensionConstraints.Count)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function editInventorSketchDimension(
  input: InventorSketchDimensionEditInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    dimension: InventorSketchDimensionSummary;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    dimension: InventorSketchDimensionSummary;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$dimensionIndex = [int]$payload.dimensionIndex

if ($dimensionIndex -lt 1 -or $dimensionIndex -gt $sketch.DimensionConstraints.Count) {
  throw "El dimension index $dimensionIndex no existe en el sketch '$([string]$sketch.Name)'."
}

$dimension = $sketch.DimensionConstraints.Item($dimensionIndex)
if (($null -eq $payload.driven) -and [string]::IsNullOrWhiteSpace($payload.expression) -and (-not [bool]$payload.flipDirection)) {
  throw 'Debes indicar expression, driven o flipDirection para editar la cota.'
}
if ($null -ne $payload.driven) {
  $dimension.Driven = [bool]$payload.driven
}
if (-not [string]::IsNullOrWhiteSpace($payload.expression)) {
  $dimension.Parameter.Expression = [string]$payload.expression
}
if ([bool]$payload.flipDirection) {
  try {
    $dimension.FlipDirection()
  } catch {
    throw "La cota $dimensionIndex no soporta FlipDirection en este contexto."
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  dimension = Get-SketchDimensionSummary $dimension $dimensionIndex
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function deleteInventorSketchDimensions(
  input: InventorSketchDimensionDeleteInput,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    deletedDimensionCount: number;
  }>
> {
  const payload = JSON.stringify(input);

  return runInventorJson<{
    document: InventorDocumentSummary;
    sketch: InventorSketchSummary;
    deletedDimensionCount: number;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$dimensionIndices = @($payload.dimensionIndices | ForEach-Object { [int]$_ } | Sort-Object -Descending -Unique)

if ($dimensionIndices.Count -eq 0) {
  throw 'Debes indicar al menos un dimension index para borrar.'
}

foreach ($dimensionIndex in $dimensionIndices) {
  if ($dimensionIndex -lt 1 -or $dimensionIndex -gt $sketch.DimensionConstraints.Count) {
    throw "El dimension index $dimensionIndex no existe en el sketch '$([string]$sketch.Name)'."
  }

  $sketch.DimensionConstraints.Item($dimensionIndex).Delete()
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  sketch = Get-SketchSummary $sketch
  deletedDimensionCount = [int]$dimensionIndices.Count
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function createInventorWorkPlaneOffset(
  input: InventorWorkPlaneOffsetInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; workPlane: InventorWorkPlaneSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; workPlane: InventorWorkPlaneSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$basePlane = Resolve-WorkPlane $componentDefinition $payload.plane $payload.workPlaneName
$workPlane = $componentDefinition.WorkPlanes.AddByPlaneAndOffset($basePlane, [string]$payload.offsetExpression)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $workPlane.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  workPlane = Get-WorkPlaneSummary $workPlane 'offset' @([string]$basePlane.Name) ([string]$payload.offsetExpression)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function createInventorWorkPlaneThreePoints(
  input: InventorWorkPlaneThreePointsInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; workPlane: InventorWorkPlaneSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; workPlane: InventorWorkPlaneSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$construction = if ($null -eq $payload.construction) { $false } else { [bool]$payload.construction }
$pointOne = Convert-PointToCm $app $payload.pointOne $units
$pointTwo = Convert-PointToCm $app $payload.pointTwo $units
$pointThree = Convert-PointToCm $app $payload.pointThree $units
$workPlane = $componentDefinition.WorkPlanes.AddByThreePoints($pointOne, $pointTwo, $pointThree, $construction)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $workPlane.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  workPlane = Get-WorkPlaneSummary $workPlane 'three_points' @(
    "pointOne=$([string]::Join(',', @($payload.pointOne)))",
    "pointTwo=$([string]::Join(',', @($payload.pointTwo)))",
    "pointThree=$([string]::Join(',', @($payload.pointThree)))"
  )
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function createInventorWorkPlaneTwoPlanes(
  input: InventorWorkPlaneTwoPlanesInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; workPlane: InventorWorkPlaneSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; workPlane: InventorWorkPlaneSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$construction = if ($null -eq $payload.construction) { $false } else { [bool]$payload.construction }
$planeOne = Resolve-WorkPlane $componentDefinition ([string]$payload.planeOne) ([string]$payload.workPlaneOneName)
$planeTwo = Resolve-WorkPlane $componentDefinition ([string]$payload.planeTwo) ([string]$payload.workPlaneTwoName)
$workPlane = $componentDefinition.WorkPlanes.AddByTwoPlanes($planeOne, $planeTwo, $construction)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $workPlane.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  workPlane = Get-WorkPlaneSummary $workPlane 'two_planes' @([string]$planeOne.Name, [string]$planeTwo.Name)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function createInventorWorkPlanePlanePoint(
  input: InventorWorkPlanePlanePointInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; workPlane: InventorWorkPlaneSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; workPlane: InventorWorkPlaneSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$construction = if ($null -eq $payload.construction) { $false } else { [bool]$payload.construction }
$basePlane = Resolve-WorkPlane $componentDefinition ([string]$payload.plane) ([string]$payload.workPlaneName)
$pointReferenceName = $null

if (-not [string]::IsNullOrWhiteSpace([string]$payload.workPointName)) {
  $workPoint = Resolve-WorkPoint $componentDefinition ([string]$payload.workPointName)
  $point = $workPoint.Point
  $pointReferenceName = [string]$workPoint.Name
} elseif ($null -ne $payload.point) {
  $units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
  $point = Convert-PointToCm $app $payload.point $units
  $pointReferenceName = "point=$([string]::Join(',', @($payload.point)))"
} else {
  throw 'Debes indicar point o workPointName para crear el work plane.'
}

$workPlane = $componentDefinition.WorkPlanes.AddByPlaneAndPoint($basePlane, $point, $construction)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $workPlane.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  workPlane = Get-WorkPlaneSummary $workPlane 'plane_and_point' @([string]$basePlane.Name, [string]$pointReferenceName)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function createInventorWorkPoint(
  input: InventorWorkPointInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; workPoint: InventorWorkPointSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; workPoint: InventorWorkPointSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$workPoint = $componentDefinition.WorkPoints.AddFixed((Convert-PointToCm $app $payload.location $units))

if (-not [string]::IsNullOrWhiteSpace($payload.pointName)) {
  $workPoint.Name = [string]$payload.pointName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  workPoint = [ordered]@{
    name = [string]$workPoint.Name
    locationCm = @(
      [double]$workPoint.Point.X,
      [double]$workPoint.Point.Y,
      [double]$workPoint.Point.Z
    )
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function createInventorWorkAxis(
  input: InventorWorkAxisInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; workAxis: InventorWorkAxisSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; workAxis: InventorWorkAxisSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$createdWorkPoints = @()

if (($null -ne $payload.pointOne) -and ($null -ne $payload.pointTwo)) {
  $pointOne = $componentDefinition.WorkPoints.AddFixed((Convert-PointToCm $app $payload.pointOne $units))
  if (-not [string]::IsNullOrWhiteSpace($payload.pointOneWorkPointName)) {
    $pointOne.Name = [string]$payload.pointOneWorkPointName
  }

  $pointTwo = $componentDefinition.WorkPoints.AddFixed((Convert-PointToCm $app $payload.pointTwo $units))
  if (-not [string]::IsNullOrWhiteSpace($payload.pointTwoWorkPointName)) {
    $pointTwo.Name = [string]$payload.pointTwoWorkPointName
  }

  $createdWorkPoints += [string]$pointOne.Name
  $createdWorkPoints += [string]$pointTwo.Name
} elseif ((-not [string]::IsNullOrWhiteSpace($payload.pointOneWorkPointName)) -and (-not [string]::IsNullOrWhiteSpace($payload.pointTwoWorkPointName))) {
  $pointOne = Resolve-WorkPoint $componentDefinition ([string]$payload.pointOneWorkPointName)
  $pointTwo = Resolve-WorkPoint $componentDefinition ([string]$payload.pointTwoWorkPointName)
} else {
  throw 'Debes indicar pointOne y pointTwo, o bien pointOneWorkPointName y pointTwoWorkPointName.'
}

$workAxis = $componentDefinition.WorkAxes.AddByTwoPoints($pointOne, $pointTwo)

if (-not [string]::IsNullOrWhiteSpace($payload.axisName)) {
  $workAxis.Name = [string]$payload.axisName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  workAxis = [ordered]@{
    name = [string]$workAxis.Name
    pointOneName = [string]$pointOne.Name
    pointTwoName = [string]$pointTwo.Name
    createdWorkPoints = $createdWorkPoints
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function deleteInventorWorkPlane(
  input: InventorNamedEntityDeleteInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; deletedWorkPlaneName: string }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; deletedWorkPlaneName: string }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$workPlane = Resolve-WorkPlane $componentDefinition '' ([string]$payload.name)

if (Test-IsOriginWorkPlane $componentDefinition $workPlane) {
  throw "No puedes borrar el work plane base '$([string]$workPlane.Name)'."
}

$deletedWorkPlaneName = [string]$workPlane.Name
$workPlane.Delete()

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  deletedWorkPlaneName = $deletedWorkPlaneName
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function deleteInventorWorkAxis(
  input: InventorNamedEntityDeleteInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; deletedWorkAxisName: string }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; deletedWorkAxisName: string }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$workAxis = Resolve-WorkAxis $componentDefinition ([string]$payload.name)

if (Test-IsOriginWorkAxis $componentDefinition $workAxis) {
  throw "No puedes borrar el work axis base '$([string]$workAxis.Name)'."
}

$deletedWorkAxisName = [string]$workAxis.Name
$workAxis.Delete()

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  deletedWorkAxisName = $deletedWorkAxisName
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function deleteInventorWorkPoint(
  input: InventorNamedEntityDeleteInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; deletedWorkPointName: string }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; deletedWorkPointName: string }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$workPoint = Resolve-WorkPoint $componentDefinition ([string]$payload.name)

if (Test-IsOriginWorkPoint $componentDefinition $workPoint) {
  throw "No puedes borrar el work point base '$([string]$workPoint.Name)'."
}

$deletedWorkPointName = [string]$workPoint.Name
$workPoint.Delete()

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  deletedWorkPointName = $deletedWorkPointName
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function deleteInventorSketch(
  input: InventorNamedEntityDeleteInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; deletedSketchName: string }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; deletedSketchName: string }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.name)
$deletedSketchName = [string]$sketch.Name
$sketch.Delete()

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  deletedSketchName = $deletedSketchName
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function extrudeInventorSketch(
  input: InventorExtrudeInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorPartFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorPartFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition

try {
  $sketch = $componentDefinition.Sketches.Item([string]$payload.sketchName)
} catch {
  throw "No existe el sketch '$($payload.sketchName)'."
}

$profileIndex = if ($null -eq $payload.profileIndex) { 1 } else { [int]$payload.profileIndex }

if ($sketch.Profiles.Count -ge $profileIndex) {
  $profile = $sketch.Profiles.Item($profileIndex)
} elseif ($profileIndex -eq 1) {
  try {
    $profile = $sketch.Profiles.AddForSolid()
  } catch {
    throw "No pude generar un perfil solido desde el sketch '$($payload.sketchName)'."
  }
} else {
  throw "El sketch '$($payload.sketchName)' no tiene el profile index $profileIndex."
}
$operationLabel = if ([string]::IsNullOrWhiteSpace($payload.operation)) { 'new_body' } else { [string]$payload.operation }
$directionLabel = if ([string]::IsNullOrWhiteSpace($payload.direction)) { 'positive' } else { [string]$payload.direction }
$extrudeDefinition = $componentDefinition.Features.ExtrudeFeatures.CreateExtrudeDefinition(
  $profile,
  (Resolve-FeatureOperation $operationLabel)
)
$extrudeDefinition.SetDistanceExtent([string]$payload.distanceExpression, (Resolve-ExtentDirection $directionLabel))
$feature = $componentDefinition.Features.ExtrudeFeatures.Add($extrudeDefinition)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    operation = $operationLabel
    profileIndex = $profileIndex
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
    extent = [string]$payload.distanceExpression
    direction = $directionLabel
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function revolveInventorSketch(
  input: InventorRevolveInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorPartFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorPartFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition

try {
  $sketch = $componentDefinition.Sketches.Item([string]$payload.sketchName)
} catch {
  throw "No existe el sketch '$($payload.sketchName)'."
}

$profileIndex = if ($null -eq $payload.profileIndex) { 1 } else { [int]$payload.profileIndex }

if ($sketch.Profiles.Count -ge $profileIndex) {
  $profile = $sketch.Profiles.Item($profileIndex)
} elseif ($profileIndex -eq 1) {
  try {
    $profile = $sketch.Profiles.AddForSolid()
  } catch {
    throw "No pude generar un perfil solido desde el sketch '$($payload.sketchName)'."
  }
} else {
  throw "El sketch '$($payload.sketchName)' no tiene el profile index $profileIndex."
}
$axisName = if ([string]::IsNullOrWhiteSpace($payload.axis)) { 'z' } else { [string]$payload.axis }
$directionLabel = if ([string]::IsNullOrWhiteSpace($payload.direction)) { 'positive' } else { [string]$payload.direction }
$operationLabel = if ([string]::IsNullOrWhiteSpace($payload.operation)) { 'new_body' } else { [string]$payload.operation }
$angleExpression = if ([string]::IsNullOrWhiteSpace($payload.angleExpression)) { '360 deg' } else { [string]$payload.angleExpression }
$axis = Resolve-WorkAxis $componentDefinition $axisName
$feature = $componentDefinition.Features.RevolveFeatures.AddByAngle(
  $profile,
  $axis,
  $angleExpression,
  (Resolve-ExtentDirection $directionLabel),
  (Resolve-FeatureOperation $operationLabel)
)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    operation = $operationLabel
    profileIndex = $profileIndex
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
    extent = $angleExpression
    direction = $directionLabel
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function inspectInventorActiveDocument(): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    propertySets: InventorPropertySetSummary[];
    partDetails: InventorPartInspection | null;
    assemblyDetails: InventorAssemblyInspection | null;
    drawingDetails: InventorDrawingInspection | null;
  }>
> {
  return runInventorJson<{
    document: InventorDocumentSummary;
    propertySets: InventorPropertySetSummary[];
    partDetails: InventorPartInspection | null;
    assemblyDetails: InventorAssemblyInspection | null;
    drawingDetails: InventorDrawingInspection | null;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-ActiveDocumentRequired $app
$partDetails = $null
$assemblyDetails = $null
$drawingDetails = $null

switch ([int]$doc.DocumentType) {
  12290 {
    $componentDefinition = $doc.ComponentDefinition
    $workPlanes = @()
    $workAxes = @()
    $workPoints = @()
    $sketches = @()
    $extrusions = @()
    $revolutions = @()
    $sweeps = @()
    $lofts = @()
    $ribs = @()
    $holes = @()
    $drafts = @()
    $shells = @()
    $fillets = @()
    $chamfers = @()
    $mirrors = @()
    $combines = @()
    $splits = @()
    $coils = @()
    $rectangularPatterns = @()
    $circularPatterns = @()

    foreach ($workPlane in $componentDefinition.WorkPlanes) {
      $workPlanes += [ordered]@{ name = [string]$workPlane.Name }
    }

    foreach ($workAxis in $componentDefinition.WorkAxes) {
      $workAxes += [ordered]@{ name = [string]$workAxis.Name }
    }

    foreach ($workPoint in $componentDefinition.WorkPoints) {
      $workPoints += [ordered]@{ name = [string]$workPoint.Name }
    }

    foreach ($sketch in $componentDefinition.Sketches) {
      $sketches += Get-SketchSummary $sketch
    }

    foreach ($feature in $componentDefinition.Features.ExtrudeFeatures) {
      $extrusions += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.RevolveFeatures) {
      $revolutions += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.SweepFeatures) {
      $sweeps += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.LoftFeatures) {
      $lofts += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.RibFeatures) {
      $ribs += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.HoleFeatures) {
      $holes += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.FaceDraftFeatures) {
      $drafts += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.ShellFeatures) {
      $shells += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.FilletFeatures) {
      $fillets += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.ChamferFeatures) {
      $chamfers += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.MirrorFeatures) {
      $mirrors += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.CombineFeatures) {
      $combines += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.SplitFeatures) {
      $splits += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.CoilFeatures) {
      $coils += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.RectangularPatternFeatures) {
      $rectangularPatterns += [ordered]@{ name = [string]$feature.Name }
    }

    foreach ($feature in $componentDefinition.Features.CircularPatternFeatures) {
      $circularPatterns += [ordered]@{ name = [string]$feature.Name }
    }

    $partDetails = [ordered]@{
      workPlanes = $workPlanes
      workAxes = $workAxes
      workPoints = $workPoints
      sketches = $sketches
      extrusions = $extrusions
      revolutions = $revolutions
      sweeps = $sweeps
      lofts = $lofts
      ribs = $ribs
      holes = $holes
      drafts = $drafts
      shells = $shells
      fillets = $fillets
      chamfers = $chamfers
      mirrors = $mirrors
      combines = $combines
      splits = $splits
      coils = $coils
      rectangularPatterns = $rectangularPatterns
      circularPatterns = $circularPatterns
      surfaceBodiesCount = [int]$componentDefinition.SurfaceBodies.Count
      userParameters = Get-UserParametersSummary $doc
    }
  }
  12291 {
    $occurrences = @()
    foreach ($occurrence in $doc.ComponentDefinition.Occurrences) {
      $occurrences += Get-OccurrenceSummary $occurrence
    }

    $assemblyDetails = [ordered]@{
      occurrences = $occurrences
    }
  }
  12292 {
    $sheets = @()
    foreach ($sheet in $doc.Sheets) {
      $drawingViews = @()
      foreach ($view in $sheet.DrawingViews) {
        $drawingViews += [ordered]@{
          name = [string]$view.Name
          scaleString = [string]$view.ScaleString
        }
      }

      $sheets += [ordered]@{
        name = [string]$sheet.Name
        size = [string]$sheet.Size
        drawingViews = $drawingViews
      }
    }

    $drawingDetails = [ordered]@{
      sheets = $sheets
    }
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  propertySets = Get-PropertySetsSummary $doc
  partDetails = $partDetails
  assemblyDetails = $assemblyDetails
  drawingDetails = $drawingDetails
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 14 -Compress))
`, 180000);
}

export async function listInventorOccurrences(): Promise<
  InventorCommandResult<{ document: InventorDocumentSummary; occurrences: InventorOccurrenceSummary[] }>
> {
  return runInventorJson<{ document: InventorDocumentSummary; occurrences: InventorOccurrenceSummary[] }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$occurrences = @()

foreach ($occurrence in $doc.ComponentDefinition.Occurrences) {
  $occurrences += Get-OccurrenceSummary $occurrence
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  occurrences = @($occurrences)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function listInventorAssemblyRelationships(): Promise<
  InventorCommandResult<InventorAssemblyRelationshipsSummary>
> {
  return runInventorJson<InventorAssemblyRelationshipsSummary>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$componentDefinition = $doc.ComponentDefinition
$constraints = @()
$joints = @()

foreach ($constraint in $componentDefinition.Constraints) {
  $constraints += Get-AssemblyConstraintSummary $constraint
}

foreach ($joint in $componentDefinition.Joints) {
  $joints += Get-AssemblyJointSummary $joint
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  constraints = $constraints
  joints = $joints
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function addInventorJoint(
  input: InventorAddJointInput,
): Promise<InventorCommandResult<InventorJointOperationSummary>> {
  const payload = JSON.stringify(input);

  return runInventorJson<InventorJointOperationSummary>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$originOne = Create-AssemblyJointGeometryIntent $componentDefinition $payload.originOne
$originTwo = Create-AssemblyJointGeometryIntent $componentDefinition $payload.originTwo
$jointDefinition = $componentDefinition.Joints.CreateAssemblyJointDefinition((Resolve-AssemblyJointType ([string]$payload.jointType)), $originOne, $originTwo)

if ($null -ne $payload.flipOriginDirection) {
  $jointDefinition.FlipOriginDirection = [bool]$payload.flipOriginDirection
}

if ($null -ne $payload.flipAlignmentDirection) {
  $jointDefinition.FlipAlignmentDirection = [bool]$payload.flipAlignmentDirection
}

if (-not [string]::IsNullOrWhiteSpace($payload.gapExpression)) {
  $jointDefinition.Gap = [string]$payload.gapExpression
}

if (-not [string]::IsNullOrWhiteSpace($payload.linearPositionExpression)) {
  $jointDefinition.LinearPosition = [string]$payload.linearPositionExpression
}

if (-not [string]::IsNullOrWhiteSpace($payload.angularPositionExpression)) {
  $jointDefinition.AngularPosition = [string]$payload.angularPositionExpression
}

if ((-not [string]::IsNullOrWhiteSpace($payload.linearPositionStartLimitExpression)) -or (-not [string]::IsNullOrWhiteSpace($payload.linearPositionEndLimitExpression))) {
  if (-not [string]::IsNullOrWhiteSpace($payload.linearPositionStartLimitExpression)) {
    $jointDefinition.HasLinearPositionStartLimit = $true
    $jointDefinition.LinearPositionStartLimit = [string]$payload.linearPositionStartLimitExpression
  }

  if (-not [string]::IsNullOrWhiteSpace($payload.linearPositionEndLimitExpression)) {
    $jointDefinition.HasLinearPositionEndLimit = $true
    $jointDefinition.LinearPositionEndLimit = [string]$payload.linearPositionEndLimitExpression
  }
}

if ((-not [string]::IsNullOrWhiteSpace($payload.angularPositionStartLimitExpression)) -or (-not [string]::IsNullOrWhiteSpace($payload.angularPositionEndLimitExpression))) {
  $jointDefinition.HasAngularPositionLimits = $true

  if (-not [string]::IsNullOrWhiteSpace($payload.angularPositionStartLimitExpression)) {
    $jointDefinition.AngularPositionStartLimit = [string]$payload.angularPositionStartLimitExpression
  }

  if (-not [string]::IsNullOrWhiteSpace($payload.angularPositionEndLimitExpression)) {
    $jointDefinition.AngularPositionEndLimit = [string]$payload.angularPositionEndLimitExpression
  }
}

$joint = $componentDefinition.Joints.Add($jointDefinition)

if (-not [string]::IsNullOrWhiteSpace($payload.jointName)) {
  $joint.Name = [string]$payload.jointName
}

if ($null -ne $payload.visible) {
  $joint.Visible = [bool]$payload.visible
}

try {
  $doc.Update()
} catch {
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  joint = Get-AssemblyJointDetailSummary $joint
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 14 -Compress))
`, 180000);
}

export async function editInventorJoint(
  input: InventorEditJointInput,
): Promise<InventorCommandResult<InventorJointOperationSummary>> {
  const payload = JSON.stringify(input);

  return runInventorJson<InventorJointOperationSummary>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$joint = Resolve-AssemblyJointByName $componentDefinition ([string]$payload.jointName)
$definition = $joint.Definition

if (-not [string]::IsNullOrWhiteSpace($payload.newName)) {
  $joint.Name = [string]$payload.newName
}

if ($null -ne $payload.visible) {
  $joint.Visible = [bool]$payload.visible
}

if ($null -ne $payload.suppressed) {
  $joint.Suppressed = [bool]$payload.suppressed
}

if ($null -ne $payload.locked) {
  $joint.Locked = [bool]$payload.locked
}

if ($null -ne $payload.flipOriginDirection) {
  $definition.FlipOriginDirection = [bool]$payload.flipOriginDirection
}

if ($null -ne $payload.flipAlignmentDirection) {
  $definition.FlipAlignmentDirection = [bool]$payload.flipAlignmentDirection
}

if (-not [string]::IsNullOrWhiteSpace($payload.gapExpression)) {
  $definition.Gap = [string]$payload.gapExpression
}

if (-not [string]::IsNullOrWhiteSpace($payload.linearPositionExpression)) {
  $definition.LinearPosition = [string]$payload.linearPositionExpression
}

if (-not [string]::IsNullOrWhiteSpace($payload.angularPositionExpression)) {
  $definition.AngularPosition = [string]$payload.angularPositionExpression
}

if ($null -ne $payload.hasLinearPositionStartLimit) {
  $definition.HasLinearPositionStartLimit = [bool]$payload.hasLinearPositionStartLimit
}

if (-not [string]::IsNullOrWhiteSpace($payload.linearPositionStartLimitExpression)) {
  if (-not [bool]$definition.HasLinearPositionStartLimit) {
    $definition.HasLinearPositionStartLimit = $true
  }
  $definition.LinearPositionStartLimit = [string]$payload.linearPositionStartLimitExpression
}

if ($null -ne $payload.hasLinearPositionEndLimit) {
  $definition.HasLinearPositionEndLimit = [bool]$payload.hasLinearPositionEndLimit
}

if (-not [string]::IsNullOrWhiteSpace($payload.linearPositionEndLimitExpression)) {
  if (-not [bool]$definition.HasLinearPositionEndLimit) {
    $definition.HasLinearPositionEndLimit = $true
  }
  $definition.LinearPositionEndLimit = [string]$payload.linearPositionEndLimitExpression
}

if ($null -ne $payload.hasAngularPositionLimits) {
  $definition.HasAngularPositionLimits = [bool]$payload.hasAngularPositionLimits
}

if (-not [string]::IsNullOrWhiteSpace($payload.angularPositionStartLimitExpression)) {
  if (-not [bool]$definition.HasAngularPositionLimits) {
    $definition.HasAngularPositionLimits = $true
  }
  $definition.AngularPositionStartLimit = [string]$payload.angularPositionStartLimitExpression
}

if (-not [string]::IsNullOrWhiteSpace($payload.angularPositionEndLimitExpression)) {
  if (-not [bool]$definition.HasAngularPositionLimits) {
    $definition.HasAngularPositionLimits = $true
  }
  $definition.AngularPositionEndLimit = [string]$payload.angularPositionEndLimitExpression
}

try {
  $doc.Update()
} catch {
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  joint = Get-AssemblyJointDetailSummary $joint
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 14 -Compress))
`, 180000);
}

export async function driveInventorRelationship(
  input: InventorDriveRelationshipInput,
): Promise<InventorCommandResult<InventorDriveRelationshipSummary>> {
  const payload = JSON.stringify(input);

  return runInventorJson<InventorDriveRelationshipSummary>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$assemblyDefinition = $doc.ComponentDefinition
$relationshipType = if ([string]::IsNullOrWhiteSpace($payload.relationshipType)) { 'constraint' } else { [string]$payload.relationshipType }

switch ($relationshipType) {
  'constraint' {
    $relationship = Resolve-AssemblyConstraintByName $assemblyDefinition ([string]$payload.relationshipName)
  }
  'joint' {
    $relationship = Resolve-AssemblyJointByName $assemblyDefinition ([string]$payload.relationshipName)
  }
  default {
    throw "Relationship type no soportado: $relationshipType"
  }
}

$driveSettings = $relationship.DriveSettings

if (-not [string]::IsNullOrWhiteSpace($payload.driveType)) {
  $driveSettings.DriveType = (Resolve-DriveType ([string]$payload.driveType))
}

if (-not [string]::IsNullOrWhiteSpace($payload.startValue)) {
  $driveSettings.StartValue = [string]$payload.startValue
}

if (-not [string]::IsNullOrWhiteSpace($payload.endValue)) {
  $driveSettings.EndValue = [string]$payload.endValue
}

$hasIncrementType = -not [string]::IsNullOrWhiteSpace([string]$payload.incrementType)
$hasIncrement = -not [string]::IsNullOrWhiteSpace([string]$payload.increment)

if ($hasIncrementType -or $hasIncrement) {
  if (-not $hasIncrement) {
    throw "increment es obligatorio cuando se configura incrementType."
  }

  $incrementTypeLabel = if ($hasIncrementType) { [string]$payload.incrementType } else { 'amount_of_value' }
  $driveSettings.SetIncrement((Resolve-DriveIncrementType $incrementTypeLabel), [string]$payload.increment)
}

if ($null -ne $payload.collisionDetection) {
  $driveSettings.CollisionDetection = [bool]$payload.collisionDetection
}

if ($null -ne $payload.driveAdaptivity) {
  $driveSettings.DriveAdaptivity = [bool]$payload.driveAdaptivity
}

if ($null -ne $payload.pauseDelay) {
  $driveSettings.PauseDelay = [double]$payload.pauseDelay
}

if ($null -ne $payload.repetitionCount) {
  $driveSettings.RepetitionCount = [int]$payload.repetitionCount
}

if ($null -ne $payload.repetitionStartEndStart) {
  $driveSettings.RepetitionStartEndStart = [bool]$payload.repetitionStartEndStart
}

$action = if ([string]::IsNullOrWhiteSpace($payload.action)) { 'configure_only' } else { [string]$payload.action }

switch ($action) {
  'configure_only' { }
  'go_to_start' { $driveSettings.GoToStart() }
  'go_to_end' { $driveSettings.GoToEnd() }
  'step_forward' { $driveSettings.StepForward() }
  'step_reverse' { $driveSettings.StepReverse() }
  'play_forward' { $driveSettings.PlayForward() }
  'play_reverse' { $driveSettings.PlayReverse() }
  default { throw "Action no soportada: $action" }
}

try {
  $doc.Update()
} catch {
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  relationship = Get-DrivenRelationshipSummary $relationshipType $relationship
  driveSettings = Get-DriveSettingsSummary $driveSettings
  actionPerformed = $action
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 300000);
}

export async function sweepInventorRelationshipMotion(
  input: InventorMotionSweepInput,
): Promise<InventorCommandResult<InventorMotionSweepReport>> {
  const payload = JSON.stringify(input);

  return runInventorJson<InventorMotionSweepReport>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$relationshipType = if ([string]::IsNullOrWhiteSpace($payload.relationshipType)) { 'constraint' } else { [string]$payload.relationshipType }
$stepCount = [int]$payload.stepCount

if ($stepCount -lt 2) {
  throw 'stepCount debe ser al menos 2.'
}

switch ($relationshipType) {
  'constraint' {
    $relationship = Resolve-AssemblyConstraintByName $componentDefinition ([string]$payload.relationshipName)
  }
  'joint' {
    $relationship = Resolve-AssemblyJointByName $componentDefinition ([string]$payload.relationshipName)
  }
  default {
    throw "Relationship type no soportado: $relationshipType"
  }
}

$driveSettings = $relationship.DriveSettings

if (-not [string]::IsNullOrWhiteSpace($payload.driveType)) {
  $driveSettings.DriveType = (Resolve-DriveType ([string]$payload.driveType))
}

$driveSettings.StartValue = [string]$payload.startValue
$driveSettings.EndValue = [string]$payload.endValue
$driveSettings.SetIncrement([Inventor.IncrementTypeEnum]::kIncrementAsNumberOfSteps, [string]([Math]::Max(1, $stepCount - 1)))
$selectedOccurrences = Get-SelectedAssemblyOccurrences $componentDefinition $payload.analyzedOccurrenceNames
$clearanceThresholdCm = if ($null -eq $payload.clearanceThresholdCm) { $null } else { [double]$payload.clearanceThresholdCm }
$steps = @()
$driveSettings.GoToStart()

try {
  $doc.Update()
} catch {
}

for ($stepIndex = 0; $stepIndex -lt $stepCount; $stepIndex++) {
  $interferences = Get-InterferenceSummaries $app $componentDefinition $selectedOccurrences
  $distanceSummary = Get-OccurrenceDistanceSweepSummary $app $selectedOccurrences $clearanceThresholdCm

  $steps += [ordered]@{
    stepIndex = $stepIndex
    currentValue = Get-DrivenRelationshipCurrentValue $relationshipType $relationship
    interferenceCount = [int]$interferences.Count
    minimumDistanceCm = $distanceSummary.minimumDistanceCm
    minimumDistancePair = $distanceSummary.minimumDistancePair
    nearMisses = $distanceSummary.nearMisses
  }

  if ($stepIndex -lt ($stepCount - 1)) {
    $driveSettings.StepForward()
    try {
      $doc.Update()
    } catch {
    }
  }
}

$restoreToStart = if ($null -eq $payload.restoreToStart) { $true } else { [bool]$payload.restoreToStart }

if ($restoreToStart) {
  $driveSettings.GoToStart()
  try {
    $doc.Update()
  } catch {
  }
}

$maxInterferenceCount = 0
$minimumDistance = $null

foreach ($step in $steps) {
  if ([int]$step.interferenceCount -gt $maxInterferenceCount) {
    $maxInterferenceCount = [int]$step.interferenceCount
  }

  if (($null -ne $step.minimumDistanceCm) -and (($null -eq $minimumDistance) -or ([double]$step.minimumDistanceCm -lt $minimumDistance))) {
    $minimumDistance = [double]$step.minimumDistanceCm
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  relationship = Get-DrivenRelationshipSummary $relationshipType $relationship
  analyzedOccurrenceNames = @($selectedOccurrences | ForEach-Object { [string]$_.Name })
  stepCount = $stepCount
  clearanceThresholdCm = $clearanceThresholdCm
  steps = $steps
  maxInterferenceCount = $maxInterferenceCount
  minimumDistanceCm = $minimumDistance
  restoredToStart = $restoreToStart
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 16 -Compress))
`, 300000);
}

export async function configureInventorConstraintLimits(
  input: InventorConstraintLimitsInput,
): Promise<InventorCommandResult<InventorConstraintLimitsConfigurationSummary>> {
  const payload = JSON.stringify(input);

  return runInventorJson<InventorConstraintLimitsConfigurationSummary>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$assemblyDefinition = $doc.ComponentDefinition
$constraint = Resolve-AssemblyConstraintByName $assemblyDefinition ([string]$payload.constraintName)

try {
  $limits = $constraint.ConstraintLimits
} catch {
  throw "El constraint '$([string]$payload.constraintName)' no expone ConstraintLimits."
}

if ($null -ne $payload.minimumEnabled) {
  $limits.MinimumEnabled = [bool]$payload.minimumEnabled
}

if (-not [string]::IsNullOrWhiteSpace($payload.minimumExpression)) {
  if (-not [bool]$limits.MinimumEnabled) {
    $limits.MinimumEnabled = $true
  }

  $limits.Minimum.Expression = [string]$payload.minimumExpression
}

if ($null -ne $payload.maximumEnabled) {
  $limits.MaximumEnabled = [bool]$payload.maximumEnabled
}

if (-not [string]::IsNullOrWhiteSpace($payload.maximumExpression)) {
  if (-not [bool]$limits.MaximumEnabled) {
    $limits.MaximumEnabled = $true
  }

  $limits.Maximum.Expression = [string]$payload.maximumExpression
}

try {
  $doc.Update()
} catch {
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  constraint = Get-AssemblyConstraintSummary $constraint
  limits = Get-ConstraintLimitsSummary $constraint
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function analyzeInventorInterference(
  occurrenceNames?: string[],
): Promise<InventorCommandResult<InventorAssemblyInterferenceReport>> {
  const payload = JSON.stringify({
    occurrenceNames: occurrenceNames ?? null,
  });

  return runInventorJson<InventorAssemblyInterferenceReport>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$selectedOccurrences = @()

if ($null -ne $payload.occurrenceNames) {
  foreach ($occurrenceName in $payload.occurrenceNames) {
    $selectedOccurrences += Get-OccurrenceRequired $componentDefinition ([string]$occurrenceName)
  }
} else {
  foreach ($occurrence in $componentDefinition.Occurrences) {
    if (-not [bool]$occurrence.Suppressed) {
      $selectedOccurrences += $occurrence
    }
  }
}

$interferenceReport = Get-InterferenceAnalysisReport $app $componentDefinition $selectedOccurrences
$interferences = @($interferenceReport.interferences)
$interferenceAnalysisErrors = @($interferenceReport.errors)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  analyzedOccurrenceNames = @($selectedOccurrences | ForEach-Object { [string]$_.Name })
  interferenceAnalysisMethod = [string]$interferenceReport.method
  interferenceAnalysisErrors = $interferenceAnalysisErrors
  interferenceCount = [int]$interferences.Count
  interferences = @($interferences)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function getInventorOccurrenceDegreesOfFreedom(
  occurrenceNames?: string[],
): Promise<InventorCommandResult<InventorAssemblyDofReport>> {
  const payload = JSON.stringify({
    occurrenceNames: occurrenceNames ?? null,
  });

  return runInventorJson<InventorAssemblyDofReport>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$selectedOccurrences = @()

if ($null -ne $payload.occurrenceNames) {
  foreach ($occurrenceName in $payload.occurrenceNames) {
    $selectedOccurrences += Get-OccurrenceRequired $componentDefinition ([string]$occurrenceName)
  }
} else {
  foreach ($occurrence in $componentDefinition.Occurrences) {
    if (-not [bool]$occurrence.Suppressed) {
      $selectedOccurrences += $occurrence
    }
  }
}

$dofReports = @()
foreach ($occurrence in $selectedOccurrences) {
  $dofReports += Get-OccurrenceDofSummary $occurrence
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  analyzedOccurrenceNames = @($selectedOccurrences | ForEach-Object { [string]$_.Name })
  occurrences = @($dofReports)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function measureInventorMinimumDistance(
  occurrenceOneName: string,
  occurrenceTwoName: string,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; measurement: InventorMinimumDistanceSummary }>> {
  const payload = JSON.stringify({
    occurrenceOneName,
    occurrenceTwoName,
  });

  return runInventorJson<{ document: InventorDocumentSummary; measurement: InventorMinimumDistanceSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$occurrenceOne = Get-OccurrenceRequired $componentDefinition ([string]$payload.occurrenceOneName)
$occurrenceTwo = Get-OccurrenceRequired $componentDefinition ([string]$payload.occurrenceTwoName)
$distance = $null
$status = 'ok'
$error = $null

try {
  $context = $null
  $distance = [double]$app.MeasureTools.GetMinimumDistance(
    $occurrenceOne,
    $occurrenceTwo,
    [Inventor.InferredTypeEnum]::kNoInference,
    [Inventor.InferredTypeEnum]::kNoInference,
    [ref]$context
  )

  if ($distance -le 0.0) {
    $status = 'coincident_or_touching'
  }
} catch {
  $status = 'error'
  $error = $_.Exception.Message
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  measurement = [ordered]@{
    occurrenceOne = [string]$occurrenceOne.Name
    occurrenceTwo = [string]$occurrenceTwo.Name
    distanceCm = $distance
    status = $status
    error = $error
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function analyzeInventorCylindricalFit(
  input: InventorCylindricalFitInput,
): Promise<InventorCommandResult<InventorCylindricalFitAnalysis>> {
  const payload = JSON.stringify({
    pinOccurrenceName: input.pinOccurrenceName,
    pinFaceIndex: input.pinFaceIndex,
    pinBodyIndex: input.pinBodyIndex ?? 1,
    holeOccurrenceName: input.holeOccurrenceName,
    holeFaceIndex: input.holeFaceIndex,
    holeBodyIndex: input.holeBodyIndex ?? 1,
    minimumRadialClearanceCm: input.minimumRadialClearanceCm ?? 0,
    axisToleranceDeg: input.axisToleranceDeg ?? 1,
  });

  return runInventorJson<InventorCylindricalFitAnalysis>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition

function Get-CylindricalFaceReference($occurrence, [int]$bodyIndex, [int]$faceIndex) {
  if ($bodyIndex -lt 1) {
    throw 'bodyIndex debe ser positivo.'
  }
  if ($faceIndex -lt 1) {
    throw 'faceIndex debe ser positivo.'
  }
  if ($occurrence.SurfaceBodies.Count -lt $bodyIndex) {
    throw "La ocurrencia '$([string]$occurrence.Name)' no tiene el body index $bodyIndex."
  }

  $body = $occurrence.SurfaceBodies.Item($bodyIndex)
  if ($body.Faces.Count -lt $faceIndex) {
    throw "La ocurrencia '$([string]$occurrence.Name)' body $bodyIndex no tiene la face index $faceIndex."
  }

  $face = $body.Faces.Item($faceIndex)
  $cylinder = $null

  try {
    $cylinder = Get-CylinderGeometrySummary $face.Geometry
  } catch {
    $cylinder = $null
  }

  return [ordered]@{
    occurrenceName = [string]$occurrence.Name
    bodyIndex = $bodyIndex
    faceIndex = $faceIndex
    radiusCm = if ($null -ne $cylinder) { [double]$cylinder.radiusCm } else { $null }
    basePointCm = if ($null -ne $cylinder) { $cylinder.basePointCm } else { $null }
    axisVector = if ($null -ne $cylinder) { $cylinder.axisVector } else { $null }
    surfaceTypeName = Convert-SurfaceTypeName $face.SurfaceType
  }
}

$pinOccurrence = Get-OccurrenceRequired $componentDefinition ([string]$payload.pinOccurrenceName)
$holeOccurrence = Get-OccurrenceRequired $componentDefinition ([string]$payload.holeOccurrenceName)
$pin = Get-CylindricalFaceReference $pinOccurrence ([int]$payload.pinBodyIndex) ([int]$payload.pinFaceIndex)
$hole = Get-CylindricalFaceReference $holeOccurrence ([int]$payload.holeBodyIndex) ([int]$payload.holeFaceIndex)
$requiredMinimumRadialClearanceCm = [double]$payload.minimumRadialClearanceCm
$axisToleranceDeg = [double]$payload.axisToleranceDeg
$warnings = @()
$axisAngleDeg = $null
$axisOffsetCm = $null
$nominalRadialClearanceCm = $null
$minimumRadialClearanceCm = $null
$nominalDiameterClearanceCm = $null
$status = 'invalid_geometry'

if (($null -eq $pin.radiusCm) -or ($null -eq $pin.basePointCm) -or ($null -eq $pin.axisVector)) {
  $warnings += "La cara pin $($pin.occurrenceName):$($pin.faceIndex) no es cilindrica o no expone eje/radio."
}
if (($null -eq $hole.radiusCm) -or ($null -eq $hole.basePointCm) -or ($null -eq $hole.axisVector)) {
  $warnings += "La cara hole $($hole.occurrenceName):$($hole.faceIndex) no es cilindrica o no expone eje/radio."
}

if ($warnings.Count -eq 0) {
  $axisAngleDeg = Get-AxisAngleDeg $pin.axisVector $hole.axisVector
  $axisOffsetCm = Get-AxisOffsetCm $pin.basePointCm $pin.axisVector $hole.basePointCm $hole.axisVector
  $nominalRadialClearanceCm = [double]$hole.radiusCm - [double]$pin.radiusCm
  $nominalDiameterClearanceCm = 2.0 * $nominalRadialClearanceCm

  if ($null -ne $axisOffsetCm) {
    $minimumRadialClearanceCm = $nominalRadialClearanceCm - [double]$axisOffsetCm
  }

  if (($null -eq $axisAngleDeg) -or ($null -eq $axisOffsetCm) -or ($null -eq $minimumRadialClearanceCm)) {
    $status = 'invalid_geometry'
    $warnings += 'No pude calcular angulo/offset entre los ejes cilindricos.'
  } elseif ([double]$axisAngleDeg -gt $axisToleranceDeg) {
    $status = 'not_parallel'
    $warnings += "Los ejes no estan paralelos dentro de la tolerancia: $axisAngleDeg deg."
  } elseif ([double]$minimumRadialClearanceCm -lt 0.0) {
    $status = 'interferes'
    $warnings += "El pin no cabe radialmente en el agujero: clearance minimo $minimumRadialClearanceCm cm."
  } elseif ([double]$minimumRadialClearanceCm -lt $requiredMinimumRadialClearanceCm) {
    $status = 'too_tight'
    $warnings += "La holgura radial minima esta bajo el umbral requerido."
  } else {
    $status = 'fits'
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  pin = $pin
  hole = $hole
  axisAngleDeg = $axisAngleDeg
  axisOffsetCm = $axisOffsetCm
  nominalRadialClearanceCm = $nominalRadialClearanceCm
  minimumRadialClearanceCm = $minimumRadialClearanceCm
  nominalDiameterClearanceCm = $nominalDiameterClearanceCm
  requiredMinimumRadialClearanceCm = $requiredMinimumRadialClearanceCm
  axisToleranceDeg = $axisToleranceDeg
  status = $status
  warnings = @($warnings)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function validateInventorAssembly(
  options?: { occurrenceNames?: string[]; minimumClearanceCm?: number | null },
): Promise<InventorCommandResult<InventorAssemblyValidationReport>> {
  const payload = JSON.stringify({
    occurrenceNames: options?.occurrenceNames ?? null,
    minimumClearanceCm: options?.minimumClearanceCm ?? null,
  });

  return runInventorJson<InventorAssemblyValidationReport>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$selectedOccurrences = @()

if ($null -ne $payload.occurrenceNames) {
  foreach ($occurrenceName in $payload.occurrenceNames) {
    $selectedOccurrences += Get-OccurrenceRequired $componentDefinition ([string]$occurrenceName)
  }
} else {
  foreach ($occurrence in $componentDefinition.Occurrences) {
    if (-not [bool]$occurrence.Suppressed) {
      $selectedOccurrences += $occurrence
    }
  }
}

$selectedNames = @($selectedOccurrences | ForEach-Object { [string]$_.Name })
$selectedSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
foreach ($name in $selectedNames) {
  [void]$selectedSet.Add([string]$name)
}

$constraints = @()
$joints = @()
$relationshipCounts = @{}

foreach ($occurrence in $selectedOccurrences) {
  $relationshipCounts[[string]$occurrence.Name] = 0
}

foreach ($constraint in $componentDefinition.Constraints) {
  $summary = Get-AssemblyConstraintSummary $constraint
  $constraints += $summary

  foreach ($occurrenceName in @($summary.occurrenceOne, $summary.occurrenceTwo)) {
    if ($null -ne $occurrenceName -and $selectedSet.Contains([string]$occurrenceName)) {
      $relationshipCounts[[string]$occurrenceName] = [int]$relationshipCounts[[string]$occurrenceName] + 1
    }
  }
}

foreach ($joint in $componentDefinition.Joints) {
  $summary = Get-AssemblyJointSummary $joint
  $joints += $summary

  foreach ($occurrenceName in @($summary.occurrenceOne, $summary.occurrenceTwo)) {
    if ($null -ne $occurrenceName -and $selectedSet.Contains([string]$occurrenceName)) {
      $relationshipCounts[[string]$occurrenceName] = [int]$relationshipCounts[[string]$occurrenceName] + 1
    }
  }
}

$dofReports = @()
$floatingOccurrences = @()
$unconstrainedOccurrences = @()

foreach ($occurrence in $selectedOccurrences) {
  $dofSummary = Get-OccurrenceDofSummary $occurrence
  $dofReports += $dofSummary

  if (-not [bool]$occurrence.Grounded -and [bool]$dofSummary.hasAnyDegreesOfFreedom) {
    $floatingOccurrences += [string]$occurrence.Name
  }

  if (-not [bool]$occurrence.Grounded -and [int]$relationshipCounts[[string]$occurrence.Name] -eq 0) {
    $unconstrainedOccurrences += [string]$occurrence.Name
  }
}

$interferenceReport = Get-InterferenceAnalysisReport $app $componentDefinition $selectedOccurrences
$interferences = @($interferenceReport.interferences)
$interferenceAnalysisErrors = @($interferenceReport.errors)
$interferenceKeys = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
foreach ($interference in $interferences) {
  [void]$interferenceKeys.Add((Get-OccurrencePairKey ([string]$interference.occurrenceOne) ([string]$interference.occurrenceTwo)))
}

$nearMisses = @()
$minimumClearanceCm = $null
if ($null -ne $payload.minimumClearanceCm) {
  $minimumClearanceCm = [double]$payload.minimumClearanceCm
}

if ($null -ne $minimumClearanceCm -and $minimumClearanceCm -gt 0) {
  for ($i = 0; $i -lt $selectedOccurrences.Count; $i++) {
    for ($j = $i + 1; $j -lt $selectedOccurrences.Count; $j++) {
      $occurrenceOne = $selectedOccurrences[$i]
      $occurrenceTwo = $selectedOccurrences[$j]
      $pairKey = Get-OccurrencePairKey ([string]$occurrenceOne.Name) ([string]$occurrenceTwo.Name)
      if ($interferenceKeys.Contains($pairKey)) {
        continue
      }

      try {
        $context = $null
        $distance = [double]$app.MeasureTools.GetMinimumDistance(
          $occurrenceOne,
          $occurrenceTwo,
          [Inventor.InferredTypeEnum]::kNoInference,
          [Inventor.InferredTypeEnum]::kNoInference,
          [ref]$context
        )

        if ($distance -gt 0.0 -and $distance -lt $minimumClearanceCm) {
          $nearMisses += [ordered]@{
            occurrenceOne = [string]$occurrenceOne.Name
            occurrenceTwo = [string]$occurrenceTwo.Name
            distanceCm = $distance
            status = 'ok'
            error = $null
          }
        }
      } catch {
        $nearMisses += [ordered]@{
          occurrenceOne = [string]$occurrenceOne.Name
          occurrenceTwo = [string]$occurrenceTwo.Name
          distanceCm = $null
          status = 'error'
          error = $_.Exception.Message
        }
      }
    }
  }
}

$unhealthyConstraintNames = @($constraints | Where-Object { -not (Test-IsHealthyRelationship ([int]$_.healthStatusCode)) } | ForEach-Object { [string]$_.name })
$unhealthyJointNames = @($joints | Where-Object { -not (Test-IsHealthyRelationship ([int]$_.healthStatusCode)) } | ForEach-Object { [string]$_.name })
$warnings = @()

if ($selectedOccurrences.Count -gt 0 -and (@($selectedOccurrences | Where-Object { [bool]$_.Grounded }).Count -eq 0)) {
  $warnings += 'No hay ocurrencias grounded en el conjunto analizado.'
}
if (($constraints.Count + $joints.Count) -eq 0) {
  $warnings += 'El ensamblaje no tiene constraints ni joints.'
}
if ($interferences.Count -gt 0) {
  $warnings += 'Se detectaron interferencias entre componentes.'
}
$pairInterferenceAnalysisErrors = @($interferenceAnalysisErrors | Where-Object { [string]$_.stage -eq 'pair' })
if ($pairInterferenceAnalysisErrors.Count -gt 0) {
  $warnings += 'El analisis de interferencias fallo en uno o mas pares; revisa interferenceAnalysisErrors.'
}
if ($floatingOccurrences.Count -gt 0) {
  $warnings += 'Hay ocurrencias con grados de libertad remanentes.'
}
if ($unconstrainedOccurrences.Count -gt 0) {
  $warnings += 'Hay ocurrencias no grounded y sin relaciones de ensamblaje.'
}
if ($nearMisses.Count -gt 0) {
  $warnings += 'Hay pares con clearance menor al umbral configurado.'
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  analyzedOccurrenceNames = $selectedNames
  occurrenceCount = [int]$selectedOccurrences.Count
  constraintsCount = [int]$constraints.Count
  jointsCount = [int]$joints.Count
  unhealthyConstraintNames = $unhealthyConstraintNames
  unhealthyJointNames = $unhealthyJointNames
  unconstrainedOccurrences = $unconstrainedOccurrences
  floatingOccurrences = $floatingOccurrences
  interferenceAnalysisMethod = [string]$interferenceReport.method
  interferenceAnalysisErrors = $interferenceAnalysisErrors
  interferenceCount = [int]$interferences.Count
  interferences = @($interferences)
  dofReports = @($dofReports)
  nearMisses = @($nearMisses)
  minimumClearanceCm = $minimumClearanceCm
  warnings = $warnings
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 14 -Compress))
`, 180000);
}

export async function addInventorOccurrence(
  input: InventorOccurrenceInsertInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; occurrence: InventorOccurrenceSummary }>> {
  const resolvedComponentPath = resolveUserPath(input.componentPath);
  const payload = JSON.stringify({
    ...input,
    componentPath: resolvedComponentPath,
  });

  return runInventorJson<{ document: InventorDocumentSummary; occurrence: InventorOccurrenceSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentPath = [string]$payload.componentPath

if (-not (Test-Path -LiteralPath $componentPath)) {
  throw "No existe el componente: $componentPath"
}

$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$translation = if ($null -eq $payload.translation) { @(0, 0, 0) } else { $payload.translation }
$matrix = $app.TransientGeometry.CreateMatrix()
$vector = Convert-VectorToCm $app $translation $units
$matrix.SetTranslation($vector, $false)
$occurrence = $doc.ComponentDefinition.Occurrences.Add($componentPath, $matrix)
$occurrence.Grounded = if ($null -eq $payload.grounded) { $true } else { [bool]$payload.grounded }

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  occurrence = Get-OccurrenceSummary $occurrence
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function captureInventorViews(
  input: InventorCaptureViewsInput,
): Promise<InventorCommandResult<InventorCaptureViewsSummary>> {
  const outputDir = resolveUserPath(input.outputDir);
  await mkdir(outputDir, { recursive: true });

  const payload = JSON.stringify({
    outputDir,
    views: input.views ?? FULL_INVENTOR_CAPTURE_VIEWS,
    width: input.width ?? 1600,
    height: input.height ?? 1200,
    fit: input.fit ?? true,
    perspective: input.perspective ?? false,
  });

  return runInventorJson<InventorCaptureViewsSummary>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-ActiveDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@

if (([int]$doc.DocumentType -ne 12290) -and ([int]$doc.DocumentType -ne 12291)) {
  throw 'La captura de vistas por ahora solo se soporta para piezas y ensamblajes.'
}

$view = $app.ActiveView
$camera = $view.Camera
$outputDir = [string]$payload.outputDir
$width = [int]$payload.width
$height = [int]$payload.height
$fit = [bool]$payload.fit
$perspective = [bool]$payload.perspective
$capturedViews = @()

foreach ($viewName in $payload.views) {
  $safeViewName = ([string]$viewName).Replace(' ', '_').ToLowerInvariant()
  $targetPath = Join-Path $outputDir ($safeViewName + '.bmp')
  $camera.ViewOrientationType = Resolve-CaptureViewOrientation ([string]$viewName)
  $camera.Perspective = $perspective
  $camera.ApplyWithoutTransition()

  if ($fit) {
    $view.Fit($true)
  } else {
    $view.Update()
  }

  $view.SaveAsBitmap($targetPath, $width, $height)

  $capturedViews += [ordered]@{
    view = [string]$viewName
    filePath = $targetPath
    width = $width
    height = $height
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  outputDir = $outputDir
  width = $width
  height = $height
  fit = $fit
  perspective = $perspective
  capturedViews = $capturedViews
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function captureInventorSectionViews(
  input: InventorCaptureSectionViewsInput,
): Promise<InventorCommandResult<InventorCaptureSectionViewsSummary>> {
  const outputDir = resolveUserPath(input.outputDir);
  await mkdir(outputDir, { recursive: true });

  const payload = JSON.stringify({
    outputDir,
    sectionType: input.sectionType ?? "half",
    plane: input.plane ?? "xy",
    workPlaneName: input.workPlaneName ?? null,
    offset: input.offset ?? null,
    offsetUnits: input.offsetUnits ?? "mm",
    centerOccurrenceName: input.centerOccurrenceName ?? null,
    secondPlane: input.secondPlane ?? null,
    secondWorkPlaneName: input.secondWorkPlaneName ?? null,
    secondOffset: input.secondOffset ?? null,
    secondOffsetUnits: input.secondOffsetUnits ?? "mm",
    secondCenterOccurrenceName: input.secondCenterOccurrenceName ?? null,
    views: input.views ?? FULL_INVENTOR_CAPTURE_VIEWS,
    width: input.width ?? 1600,
    height: input.height ?? 1200,
    fit: input.fit ?? true,
    perspective: input.perspective ?? false,
  });

  return runInventorJson<InventorCaptureSectionViewsSummary>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-ActiveDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@

if (([int]$doc.DocumentType -ne 12290) -and ([int]$doc.DocumentType -ne 12291)) {
  throw 'La captura de secciones por ahora solo se soporta para piezas y ensamblajes.'
}

$componentDefinition = $doc.ComponentDefinition
$representationsManager = $componentDefinition.RepresentationsManager
$sectionType = [string]$payload.sectionType
$sectionWorkPlaneResolution = Resolve-SectionWorkPlane $app $componentDefinition ([string]$payload.plane) ([string]$payload.workPlaneName) $payload.offset ([string]$payload.offsetUnits) ([string]$payload.centerOccurrenceName)
$sectionWorkPlane = $sectionWorkPlaneResolution.workPlane
$secondSectionWorkPlane = $null
$secondSectionWorkPlaneResolution = $null

if (($sectionType -ne 'half') -and [string]::IsNullOrWhiteSpace([string]$payload.secondPlane) -and [string]::IsNullOrWhiteSpace([string]$payload.secondWorkPlaneName)) {
  throw 'Para quarter o three_quarter debes indicar secondPlane o secondWorkPlaneName.'
}

if (-not [string]::IsNullOrWhiteSpace([string]$payload.secondPlane) -or -not [string]::IsNullOrWhiteSpace([string]$payload.secondWorkPlaneName)) {
  $secondSectionWorkPlaneResolution = Resolve-SectionWorkPlane $app $componentDefinition ([string]$payload.secondPlane) ([string]$payload.secondWorkPlaneName) $payload.secondOffset ([string]$payload.secondOffsetUnits) ([string]$payload.secondCenterOccurrenceName)
  $secondSectionWorkPlane = $secondSectionWorkPlaneResolution.workPlane
}

$view = $app.ActiveView
$camera = $view.Camera
$originalCamera = Get-CameraState $app $camera
$originalDesignView = $representationsManager.ActiveDesignViewRepresentation
$temporaryDesignView = $null
$outputDir = [string]$payload.outputDir
$width = [int]$payload.width
$height = [int]$payload.height
$fit = [bool]$payload.fit
$perspective = [bool]$payload.perspective
$capturedViews = @()
$temporarySectionPlanes = @()

if ([bool]$sectionWorkPlaneResolution.temporary) {
  $temporarySectionPlanes += $sectionWorkPlane
}
if (($null -ne $secondSectionWorkPlaneResolution) -and [bool]$secondSectionWorkPlaneResolution.temporary) {
  $temporarySectionPlanes += $secondSectionWorkPlane
}

$sectionPlaneName = [string]$sectionWorkPlane.Name
$secondSectionPlaneName = if ($null -ne $secondSectionWorkPlane) { [string]$secondSectionWorkPlane.Name } else { $null }
$temporarySectionPlaneNames = @($temporarySectionPlanes | ForEach-Object { [string]$_.Name })

try {
  $temporaryDesignView = $representationsManager.DesignViewRepresentations.Add(
    '__mcp_section_' + [Guid]::NewGuid().ToString('N'),
    $false
  )
  $temporaryDesignView.Activate()
  $temporaryDesignView.SetSectionView(
    (Resolve-SectionViewType $sectionType),
    $sectionWorkPlane.Plane,
    $(if ($null -ne $secondSectionWorkPlane) { $secondSectionWorkPlane.Plane } else { $null })
  )

  foreach ($viewName in $payload.views) {
    $safeViewName = ([string]$viewName).Replace(' ', '_').ToLowerInvariant()
    $targetPath = Join-Path $outputDir ($safeViewName + '_section.bmp')
    $camera.ViewOrientationType = Resolve-CaptureViewOrientation ([string]$viewName)
    $camera.Perspective = $perspective
    $camera.ApplyWithoutTransition()

    if ($fit) {
      $view.Fit($true)
    } else {
      $view.Update()
    }

    $view.SaveAsBitmap($targetPath, $width, $height)

    $capturedViews += [ordered]@{
      view = [string]$viewName
      filePath = $targetPath
      width = $width
      height = $height
    }
  }
} finally {
  if ($null -ne $originalDesignView) {
    $originalDesignView.Activate()
  }
  if ($null -ne $temporaryDesignView) {
    try {
      $temporaryDesignView.Delete()
    } catch {
    }
  }
  foreach ($temporarySectionPlane in $temporarySectionPlanes) {
    try {
      $temporarySectionPlane.Delete()
    } catch {
    }
  }
  Restore-CameraState $camera $originalCamera
  $view.Update()
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  outputDir = $outputDir
  sectionType = $sectionType
  sectionPlaneName = $sectionPlaneName
  secondSectionPlaneName = $secondSectionPlaneName
  sectionOffsetCm = $sectionWorkPlaneResolution.offsetCm
  secondSectionOffsetCm = if ($null -ne $secondSectionWorkPlaneResolution) { $secondSectionWorkPlaneResolution.offsetCm } else { $null }
  temporarySectionPlaneNames = $temporarySectionPlaneNames
  width = $width
  height = $height
  fit = $fit
  perspective = $perspective
  capturedViews = @($capturedViews)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function validateInventorPart3d(options?: {
  floatingBodyThresholdCm?: number;
  tinyBodyVolumeRatio?: number;
  outputDir?: string;
  captureViews?: boolean;
  captureSectionViews?: boolean;
  sectionType?: InventorSectionViewType;
  sectionPlane?: InventorSketchPlane;
  sectionWorkPlaneName?: string;
  secondSectionPlane?: InventorSketchPlane;
  secondSectionWorkPlaneName?: string;
}): Promise<InventorCommandResult<InventorPart3dValidationReport>> {
  const floatingBodyThresholdCm = options?.floatingBodyThresholdCm ?? 0.02;
  const tinyBodyVolumeRatio = options?.tinyBodyVolumeRatio ?? 0.02;

  const analysis = await runInventorJson<{
    document: InventorDocumentSummary;
    bodyCount: number;
    primaryBodyIndex: number | null;
    floatingBodyIndices: number[];
    suspiciousBodyIndices: number[];
    bodies: InventorPartBodyValidationSummary[];
    bodyDistances: InventorPartBodyDistanceSummary[];
    warnings: string[];
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$componentDefinition = $doc.ComponentDefinition
$bodyCount = [int]$componentDefinition.SurfaceBodies.Count
$bodyObjects = @{}
$bodySummaries = @()
$primaryBodyIndex = $null
$primaryVolume = $null

for ($i = 1; $i -le $bodyCount; $i++) {
  $body = $componentDefinition.SurfaceBodies.Item($i)
  $summary = Get-SurfaceBodyValidationSummary $body $i
  $bodyObjects[$i] = $body
  $bodySummaries += $summary

  if ($null -ne $summary.volumeCm3) {
    if ($null -eq $primaryVolume -or [double]$summary.volumeCm3 -gt [double]$primaryVolume) {
      $primaryVolume = [double]$summary.volumeCm3
      $primaryBodyIndex = $i
    }
  }
}

if ($null -eq $primaryBodyIndex -and $bodyCount -gt 0) {
  $primaryBodyIndex = 1
}

$bodyDistances = @()
$distanceToPrimary = @{}
$distanceStatusToPrimary = @{}
$distanceErrorToPrimary = @{}

for ($i = 1; $i -le $bodyCount; $i++) {
  if ($i -eq $primaryBodyIndex) {
    continue
  }

  $distanceToPrimary[$i] = $null
  $distanceStatusToPrimary[$i] = $null
  $distanceErrorToPrimary[$i] = $null
}

for ($i = 1; $i -le $bodyCount; $i++) {
  for ($j = $i + 1; $j -le $bodyCount; $j++) {
    $distance = $null
    $status = 'ok'
    $error = $null

    try {
      $context = $null
      $distance = [double]$app.MeasureTools.GetMinimumDistance(
        $bodyObjects[$i],
        $bodyObjects[$j],
        [Inventor.InferredTypeEnum]::kNoInference,
        [Inventor.InferredTypeEnum]::kNoInference,
        [ref]$context
      )

      if ($distance -le 0.0) {
        $status = 'touching_or_overlapping'
      }
    } catch {
      $status = 'error'
      $error = $_.Exception.Message
    }

    $bodyDistances += [ordered]@{
      bodyOneIndex = $i
      bodyTwoIndex = $j
      distanceCm = $distance
      status = $status
      error = $error
    }

    if ($null -ne $primaryBodyIndex) {
      if ($i -eq $primaryBodyIndex) {
        $distanceToPrimary[$j] = $distance
        $distanceStatusToPrimary[$j] = $status
        $distanceErrorToPrimary[$j] = $error
      } elseif ($j -eq $primaryBodyIndex) {
        $distanceToPrimary[$i] = $distance
        $distanceStatusToPrimary[$i] = $status
        $distanceErrorToPrimary[$i] = $error
      }
    }
  }
}

$bodies = @()
$floatingBodyIndices = @()
$suspiciousBodyIndices = @()
$warnings = @()

if ($bodyCount -gt 1) {
  $warnings += "La pieza tiene $bodyCount bodies solidos."
}

foreach ($bodySummary in $bodySummaries) {
  $index = [int]$bodySummary.index
  $volumeRatio = $null
  if ($null -ne $primaryVolume -and $null -ne $bodySummary.volumeCm3 -and [double]$primaryVolume -gt 0.0) {
    $volumeRatio = [double]$bodySummary.volumeCm3 / [double]$primaryVolume
  }

  $distanceToPrimaryCm = if ($index -eq $primaryBodyIndex) { $null } else { $distanceToPrimary[$index] }
  $distanceStatus = if ($index -eq $primaryBodyIndex) { 'primary' } else { $distanceStatusToPrimary[$index] }
  $reasons = @()

  if ($bodyCount -gt 1 -and $index -ne $primaryBodyIndex) {
    $reasons += 'secondary_body'
  }

  if ($null -ne $volumeRatio -and $volumeRatio -lt ${tinyBodyVolumeRatio}) {
    $reasons += 'small_body_ratio'
  }

  if ($index -ne $primaryBodyIndex) {
    if ($distanceStatus -eq 'ok' -and $null -ne $distanceToPrimaryCm -and $distanceToPrimaryCm -gt ${floatingBodyThresholdCm}) {
      $reasons += 'separated_from_primary'
      $floatingBodyIndices += $index
    } elseif ($distanceStatus -eq 'touching_or_overlapping') {
      $reasons += 'touching_but_separate_body'
    } elseif ($distanceStatus -eq 'error') {
      $reasons += 'distance_measure_failed'
    }
  }

  if ($reasons.Count -gt 0) {
    $suspiciousBodyIndices += $index
  }

  $bodies += [ordered]@{
    index = $index
    faceCount = [int]$bodySummary.faceCount
    edgeCount = [int]$bodySummary.edgeCount
    vertexCount = [int]$bodySummary.vertexCount
    volumeCm3 = $bodySummary.volumeCm3
    rangeBox = $bodySummary.rangeBox
    preciseRangeBox = $bodySummary.preciseRangeBox
    orientedMinimumRangeBox = $bodySummary.orientedMinimumRangeBox
    volumeRatioToPrimary = $volumeRatio
    distanceToPrimaryCm = $distanceToPrimaryCm
    distanceToPrimaryStatus = $distanceStatus
    suspiciousReasons = $reasons
  }
}

if ($floatingBodyIndices.Count -gt 0) {
  $warnings += 'Hay bodies separados del cuerpo principal.'
}
if ($suspiciousBodyIndices.Count -gt 0) {
  $warnings += 'Se detectaron bodies sospechosos por tamano, separacion o continuidad.'
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  bodyCount = $bodyCount
  primaryBodyIndex = $primaryBodyIndex
  floatingBodyIndices = $floatingBodyIndices
  suspiciousBodyIndices = $suspiciousBodyIndices
  bodies = $bodies
  bodyDistances = $bodyDistances
  warnings = $warnings
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 14 -Compress))
`, 180000);

  let outputDir: string | null = null;
  let capturedViews: InventorCapturedViewSummary[] = [];
  let capturedSectionViews: InventorCapturedViewSummary[] = [];
  let stdout = analysis.stdout;
  let stderr = analysis.stderr;

  if (options?.outputDir) {
    outputDir = resolveUserPath(options.outputDir);
    await mkdir(outputDir, { recursive: true });
  }

  if (outputDir && options?.captureViews) {
    const viewResult = await captureInventorViews({
      outputDir: path.join(outputDir, "views"),
      views: FULL_INVENTOR_CAPTURE_VIEWS,
      width: 1600,
      height: 1200,
      fit: true,
      perspective: false,
    });
    capturedViews = viewResult.result.capturedViews;
    stdout += `\n${viewResult.stdout}`;
    stderr += `\n${viewResult.stderr}`;
  }

  if (outputDir && options?.captureSectionViews) {
    const sectionResult = await captureInventorSectionViews({
      outputDir: path.join(outputDir, "sections"),
      sectionType: options.sectionType ?? "half",
      plane: options.sectionPlane ?? "xy",
      workPlaneName: options.sectionWorkPlaneName,
      secondPlane: options.secondSectionPlane,
      secondWorkPlaneName: options.secondSectionWorkPlaneName,
      views: FULL_INVENTOR_CAPTURE_VIEWS,
      width: 1600,
      height: 1200,
      fit: true,
      perspective: false,
    });
    capturedSectionViews = sectionResult.result.capturedViews;
    stdout += `\n${sectionResult.stdout}`;
    stderr += `\n${sectionResult.stderr}`;
  }

  return {
    stdout,
    stderr,
    result: {
      ...analysis.result,
      outputDir,
      capturedViews,
      capturedSectionViews,
    },
  };
}

export async function reviewInventorPart3d(options?: {
  floatingBodyThresholdCm?: number;
  tinyBodyVolumeRatio?: number;
  outputDir?: string;
  captureViews?: boolean;
  captureSectionViews?: boolean;
  sectionType?: InventorSectionViewType;
  sectionPlane?: InventorSketchPlane;
  sectionWorkPlaneName?: string;
  secondSectionPlane?: InventorSketchPlane;
  secondSectionWorkPlaneName?: string;
}): Promise<InventorCommandResult<InventorPart3dReviewReport>> {
  const validation = await validateInventorPart3d({
    floatingBodyThresholdCm: options?.floatingBodyThresholdCm,
    tinyBodyVolumeRatio: options?.tinyBodyVolumeRatio,
    outputDir: options?.outputDir,
    captureViews: options?.captureViews ?? true,
    captureSectionViews: options?.captureSectionViews ?? true,
    sectionType: options?.sectionType,
    sectionPlane: options?.sectionPlane,
    sectionWorkPlaneName: options?.sectionWorkPlaneName,
    secondSectionPlane: options?.secondSectionPlane,
    secondSectionWorkPlaneName: options?.secondSectionWorkPlaneName,
  });

  const findings: InventorPart3dReviewFinding[] = [];
  const recommendedNextSteps = new Set<string>();
  const { result } = validation;

  if (result.bodyCount > 1) {
    findings.push({
      severity: result.floatingBodyIndices.length > 0 ? "critical" : "warning",
      kind: "multiple_bodies",
      bodyIndex: null,
      message: `La pieza tiene ${result.bodyCount} bodies solidos; una pieza final normalmente deberia terminar como un unico body salvo casos intencionales.`,
      suggestedAction: "Revisa si falta un join/combine, si algun perfil quedo desconectado o si hay geometria residual no deseada.",
    });
    recommendedNextSteps.add("Revisar si los bodies secundarios deben unirse al cuerpo principal.");
  }

  for (const body of result.bodies) {
    for (const reason of body.suspiciousReasons) {
      if (reason === "separated_from_primary") {
        findings.push({
          severity: "critical",
          kind: "floating_body",
          bodyIndex: body.index,
          message: `El body ${body.index} esta separado del cuerpo principal a ${body.distanceToPrimaryCm ?? 0} cm.`,
          suggestedAction: "Inspecciona el sketch o feature que lo genero; suele indicar geometria flotante o continuidad rota.",
        });
        recommendedNextSteps.add(`Inspeccionar el body ${body.index} y la feature que lo genero.`);
      } else if (reason === "small_body_ratio") {
        findings.push({
          severity: "warning",
          kind: "small_body",
          bodyIndex: body.index,
          message: `El body ${body.index} es muy pequeno respecto del principal (ratio ${body.volumeRatioToPrimary ?? 0}).`,
          suggestedAction: "Verifica si es un resto geometrico no deseado o una pieza incompleta.",
        });
      } else if (reason === "touching_but_separate_body") {
        findings.push({
          severity: "warning",
          kind: "touching_separate_body",
          bodyIndex: body.index,
          message: `El body ${body.index} toca o se solapa con el principal pero sigue siendo un body separado.`,
          suggestedAction: "Revisa si falta una operacion join/combine o si existen superficies coincidentes sin union real.",
        });
      } else if (reason === "distance_measure_failed") {
        findings.push({
          severity: "warning",
          kind: "distance_measure_failed",
          bodyIndex: body.index,
          message: `No pude medir correctamente la distancia del body ${body.index} al cuerpo principal.`,
          suggestedAction: "Revisa manualmente este body y considera generar cortes para inspeccionarlo.",
        });
      }
    }
  }

  if (result.capturedSectionViews.length > 0) {
    findings.push({
      severity: "info",
      kind: "visual_review_required",
      bodyIndex: null,
      message: `Se generaron ${result.capturedSectionViews.length} vistas de seccion para revisar continuidad interna, pasadores, roscas y huecos.`,
      suggestedAction: "Usa estas secciones para revisar extremos cortados, volumen faltante y conexiones internas.",
    });
    recommendedNextSteps.add("Revisar visualmente las capturas de seccion.");
  } else if (result.outputDir) {
    recommendedNextSteps.add("Generar capturas de seccion si la pieza tiene logica interna dificil de ver desde afuera.");
  }

  if (result.capturedViews.length > 0) {
    recommendedNextSteps.add("Revisar las vistas exteriores para detectar siluetas o proporciones incoherentes.");
  }

  if (findings.length === 0) {
    findings.push({
      severity: "info",
      kind: "no_issues_detected",
      bodyIndex: null,
      message: "No se detectaron inconsistencias 3D evidentes con las heuristicas actuales.",
      suggestedAction: "Si la pieza tiene mecanismos internos o detalles delicados, revisa tambien las secciones generadas.",
    });
  }

  const criticalCount = findings.filter((finding) => finding.severity === "critical").length;
  const warningCount = findings.filter((finding) => finding.severity === "warning").length;
  const summary =
    criticalCount > 0
      ? `Revision 3D con ${criticalCount} hallazgos criticos y ${warningCount} advertencias.`
      : warningCount > 0
        ? `Revision 3D con ${warningCount} advertencias y sin hallazgos criticos.`
        : "Revision 3D sin hallazgos evidentes con las heuristicas actuales.";

  return {
    stdout: validation.stdout,
    stderr: validation.stderr,
    result: {
      document: result.document,
      summary,
      findings,
      recommendedNextSteps: Array.from(recommendedNextSteps),
      validation: result,
    },
  };
}

const INVENTOR_PART_3D_MULTIMODAL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string" },
    overallRisk: {
      type: "string",
      enum: ["low", "medium", "high"],
    },
    referenceFit: {
      type: "string",
      enum: ["high", "medium", "low", "not_provided"],
    },
    referenceDeviations: {
      type: "array",
      items: { type: "string" },
    },
    implementationGaps: {
      type: "array",
      items: { type: "string" },
    },
    visualFindings: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          severity: {
            type: "string",
            enum: ["info", "warning", "critical"],
          },
          confidence: {
            type: "string",
            enum: ["low", "medium", "high"],
          },
          title: { type: "string" },
          evidence: { type: "string" },
          recommendation: {
            anyOf: [{ type: "string" }, { type: "null" }],
          },
        },
        required: ["severity", "confidence", "title", "evidence", "recommendation"],
      },
    },
    possibleImprovements: {
      type: "array",
      items: { type: "string" },
    },
    uncertaintyNotes: {
      type: "array",
      items: { type: "string" },
    },
  },
  required: [
    "summary",
    "overallRisk",
    "referenceFit",
    "referenceDeviations",
    "implementationGaps",
    "visualFindings",
    "possibleImprovements",
    "uncertaintyNotes",
  ],
} as const;

type InventorReviewImageDescriptor = {
  kind: "exterior" | "section";
  capture: InventorCapturedViewSummary;
};

function buildInventorPart3dHeuristicContext(review: InventorPart3dReviewReport): string {
  const lines = [
    `Documento: ${review.document.name}`,
    `Resumen heuristico: ${review.summary}`,
    `Bodies detectados: ${review.validation.bodyCount}`,
    `Bodies flotantes: ${review.validation.floatingBodyIndices.length > 0 ? review.validation.floatingBodyIndices.join(", ") : "ninguno"}`,
    `Bodies sospechosos: ${review.validation.suspiciousBodyIndices.length > 0 ? review.validation.suspiciousBodyIndices.join(", ") : "ninguno"}`,
    `Advertencias geometricas: ${review.validation.warnings.length > 0 ? review.validation.warnings.join(" | ") : "ninguna"}`,
    "Hallazgos heurísticos:",
  ];

  if (review.findings.length === 0) {
    lines.push("- ninguno");
  } else {
    for (const finding of review.findings) {
      lines.push(`- [${finding.severity}] ${finding.kind}: ${finding.message}`);
    }
  }

  lines.push("Proximos pasos heurísticos:");
  if (review.recommendedNextSteps.length === 0) {
    lines.push("- ninguno");
  } else {
    for (const step of review.recommendedNextSteps) {
      lines.push(`- ${step}`);
    }
  }

  return lines.join("\n");
}

function buildInventorPart3dReferenceContext(
  referenceImagePaths?: string[],
  referenceImageUrls?: string[],
): string {
  const lines = ["Referencias visuales:"];
  const localPaths = referenceImagePaths?.map((value) => value.trim()).filter(Boolean) ?? [];
  const urls = referenceImageUrls?.map((value) => value.trim()).filter(Boolean) ?? [];

  if (localPaths.length === 0 && urls.length === 0) {
    lines.push("- no se proporcionaron referencias visuales externas");
    return lines.join("\n");
  }

  for (const localPath of localPaths) {
    lines.push(`- path local: ${localPath}`);
  }
  for (const url of urls) {
    lines.push(`- url: ${url}`);
  }

  return lines.join("\n");
}

function buildInventorPart3dMultimodalInstructions(
  reviewFocus?: string,
  hasReferences = false,
): string {
  const focusLine = reviewFocus?.trim()
    ? `Foco adicional del usuario: ${reviewFocus.trim()}`
    : "Foco adicional del usuario: revision general de inconsistencias o mejoras posibles.";
  const referenceLine = hasReferences
    ? "Tambien recibiras imagenes de referencia externas. Compara el modelo contra esas referencias y reporta si la forma, el detalle, la proporcion o el lenguaje visual no coinciden. Si el texto dice que se hizo algo pero no se ve reflejado, incluyelo en implementationGaps."
    : "No hay referencias externas; enfocate en coherencia geometrica, calidad visual y ejecucion de detalle.";

  return [
    "Eres un revisor CAD 3D especializado en diagnosticar piezas de Autodesk Inventor a partir de vistas exteriores y cortes de seccion.",
    "Evalua coherencia volumetrica, continuidad interna, material faltante o sobrante, elementos incompletos, extremos que parecen flotar, espesores dudosos, huecos inesperados, desalineaciones, simetrias rotas y mejoras geometricas evidentes.",
    "Cuando el objeto tenga identidad reconocible, tambien evalua si realmente parece ese objeto y no una version generica o pobremente resuelta.",
    "No asumas que algo esta correcto solo porque de frente parece plausible. Si una conclusion es incierta, dilo explicitamente en uncertaintyNotes.",
    "Usa el contexto heuristico como apoyo, pero prioriza la evidencia visible en las imagenes.",
    referenceLine,
    "Responde solo con JSON valido que respete el schema solicitado y redacta todo en espanol.",
    focusLine,
  ].join("\n");
}

function buildInventorPart3dCombinedNextSteps(
  heuristicReview: InventorPart3dReviewReport,
  multimodalReview: InventorPart3dMultimodalVisualReview,
): string[] {
  const steps = new Set<string>(heuristicReview.recommendedNextSteps);

  for (const finding of multimodalReview.visualFindings) {
    if (finding.recommendation) {
      steps.add(finding.recommendation);
    }
  }

  for (const improvement of multimodalReview.possibleImprovements) {
    steps.add(improvement);
  }
  for (const deviation of multimodalReview.referenceDeviations) {
    steps.add(`Corregir desvio respecto de referencia: ${deviation}`);
  }
  for (const gap of multimodalReview.implementationGaps) {
    steps.add(`Hacer visible en la geometria lo prometido: ${gap}`);
  }

  return Array.from(steps);
}

function getInventorPartDesignInspectionSnapshot(partDetails: InventorPartInspection): InventorPartDesignInspectionSnapshot {
  const featureCount =
    partDetails.extrusions.length +
    partDetails.revolutions.length +
    partDetails.sweeps.length +
    partDetails.lofts.length +
    partDetails.ribs.length +
    partDetails.holes.length +
    partDetails.drafts.length +
    partDetails.shells.length +
    partDetails.fillets.length +
    partDetails.chamfers.length +
    partDetails.mirrors.length +
    partDetails.combines.length +
    partDetails.splits.length +
    partDetails.coils.length +
    partDetails.rectangularPatterns.length +
    partDetails.circularPatterns.length;

  return {
    sketchCount: partDetails.sketches.length,
    featureCount,
    surfaceBodiesCount: partDetails.surfaceBodiesCount,
    userParameterCount: partDetails.userParameters.length,
    namedWorkFeatureCount: partDetails.workPlanes.length + partDetails.workAxes.length + partDetails.workPoints.length,
  };
}

function buildInventorDesignWithReviewSummary(
  decision: InventorDesignReviewDecision,
  stageDescription: string | null,
  blockingReasons: string[],
  cautionReasons: string[],
  multimodalStatus: InventorDesignReviewMultimodalStatus,
): string {
  const stageText = stageDescription ? ` para ${stageDescription}` : "";
  const blockingCount = blockingReasons.length;
  const cautionCount = cautionReasons.length;
  const multimodalText =
    multimodalStatus === "used"
      ? "con auditoria multimodal"
      : multimodalStatus === "skipped"
        ? "sin auditoria multimodal"
        : "con auditoria multimodal no completada";

  if (decision === "blocked") {
    return `Checkpoint${stageText}: bloqueado (${blockingCount} hallazgos criticos, ${cautionCount} advertencias) ${multimodalText}.`;
  }

  if (decision === "needs_revision") {
    return `Checkpoint${stageText}: requiere correccion antes de seguir (${cautionCount} advertencias) ${multimodalText}.`;
  }

  return `Checkpoint${stageText}: listo para continuar ${multimodalText}.`;
}

function dedupeStrings(values: Array<string | null | undefined>): string[] {
  return Array.from(new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value))));
}

function selectInventorReviewCaptures(
  captures: InventorReviewImageDescriptor[],
  maxImages: number,
  preferExterior = false,
): InventorReviewImageDescriptor[] {
  if (captures.length <= maxImages) {
    return captures;
  }

  const exteriors = captures.filter((capture) => capture.kind === "exterior");
  const sections = captures.filter((capture) => capture.kind === "section");

  if (sections.length === 0 || preferExterior) {
    const primary = preferExterior ? exteriors : captures;
    const secondary = preferExterior ? sections : [];
    return [...primary.slice(0, maxImages), ...secondary].slice(0, maxImages);
  }

  const sectionBudget = Math.min(sections.length, Math.max(2, Math.floor(maxImages / 3)));
  const exteriorBudget = Math.min(exteriors.length, maxImages - sectionBudget);
  const selected = [
    ...exteriors.slice(0, exteriorBudget),
    ...sections.slice(0, sectionBudget),
  ];

  if (selected.length < maxImages) {
    const remainder = captures.filter((capture) => !selected.includes(capture));
    selected.push(...remainder.slice(0, maxImages - selected.length));
  }

  return selected.slice(0, maxImages);
}

export async function multimodalReviewInventorPart3d(options?: {
  floatingBodyThresholdCm?: number;
  tinyBodyVolumeRatio?: number;
  outputDir?: string;
  captureViews?: boolean;
  captureSectionViews?: boolean;
  sectionType?: InventorSectionViewType;
  sectionPlane?: InventorSketchPlane;
  sectionWorkPlaneName?: string;
  secondSectionPlane?: InventorSketchPlane;
  secondSectionWorkPlaneName?: string;
  reviewFocus?: string;
  referenceImagePaths?: string[];
  referenceImageUrls?: string[];
  model?: string;
  maxImages?: number;
  maxOutputTokens?: number;
}): Promise<InventorCommandResult<InventorPart3dMultimodalReviewReport>> {
  const outputDir = options?.outputDir
    ? resolveUserPath(options.outputDir)
    : await mkdtemp(path.join(os.tmpdir(), "mcp-codex-inventor-multimodal-"));
  await mkdir(outputDir, { recursive: true });

  const heuristicReview = await reviewInventorPart3d({
    floatingBodyThresholdCm: options?.floatingBodyThresholdCm,
    tinyBodyVolumeRatio: options?.tinyBodyVolumeRatio,
    outputDir,
    captureViews: options?.captureViews ?? true,
    captureSectionViews: options?.captureSectionViews ?? true,
    sectionType: options?.sectionType,
    sectionPlane: options?.sectionPlane,
    sectionWorkPlaneName: options?.sectionWorkPlaneName,
    secondSectionPlane: options?.secondSectionPlane,
    secondSectionWorkPlaneName: options?.secondSectionWorkPlaneName,
  });

  const captures: InventorReviewImageDescriptor[] = [
    ...heuristicReview.result.validation.capturedViews.map((capture) => ({ kind: "exterior" as const, capture })),
    ...heuristicReview.result.validation.capturedSectionViews.map((capture) => ({ kind: "section" as const, capture })),
  ];

  if (captures.length === 0) {
    throw new Error(
      "La revision multimodal requiere imagenes. Activa captureViews o captureSectionViews para generar evidencia visual.",
    );
  }

  const maxImages = Math.max(1, options?.maxImages ?? 12);
  const selectedCaptures = selectInventorReviewCaptures(
    captures,
    maxImages,
    ((options?.referenceImagePaths?.length ?? 0) + (options?.referenceImageUrls?.length ?? 0)) > 0,
  );
  const preparedImageDir = path.join(outputDir, "multimodal");
  const preparedReferenceDir = path.join(outputDir, "references");
  await mkdir(preparedImageDir, { recursive: true });
  await mkdir(preparedReferenceDir, { recursive: true });

  const preparedImages: InventorPart3dMultimodalPreparedImage[] = [];
  const referenceImages: InventorPart3dMultimodalReferenceImage[] = [];
  const multimodalContent: Array<{ type: "input_text"; text: string } | { type: "input_image"; image_url: string }> = [
    {
      type: "input_text",
      text: [
        "Analiza esta pieza de Inventor usando las imagenes adjuntas.",
        buildInventorPart3dHeuristicContext(heuristicReview.result),
        buildInventorPart3dReferenceContext(options?.referenceImagePaths, options?.referenceImageUrls),
      ].join("\n\n"),
    },
  ];

  for (const image of selectedCaptures) {
    const preparedImage = await prepareImageForOpenAi(image.capture.filePath, {
      outputDir: preparedImageDir,
    });

    preparedImages.push({
      kind: image.kind,
      view: image.capture.view,
      originalFilePath: preparedImage.originalFilePath,
      preparedFilePath: preparedImage.preparedFilePath,
      mediaType: preparedImage.mediaType,
      width: image.capture.width,
      height: image.capture.height,
    });

    multimodalContent.push({
      type: "input_text",
      text: `Imagen ${preparedImages.length}: tipo=${image.kind}; vista=${image.capture.view}; archivo=${path.basename(preparedImage.preparedFilePath)}`,
    });
    multimodalContent.push(await buildInputImageItem(preparedImage));
  }

  const referenceSources = [
    ...(options?.referenceImagePaths ?? []),
    ...(options?.referenceImageUrls ?? []),
  ];

  if (referenceSources.length > 0) {
    multimodalContent.push({
      type: "input_text",
      text: "A partir de aqui vienen imagenes de referencia externas. Comparalas contra el modelo y reporta desajustes de forma, detalle, proporcion, estilo o elementos prometidos que no esten realmente implementados.",
    });

    for (const [index, source] of referenceSources.entries()) {
      const preparedReference = await prepareReferenceImageForOpenAi(source, {
        outputDir: preparedReferenceDir,
        fileStem: `reference_${index + 1}`,
      });

      referenceImages.push({
        source: preparedReference.source,
        sourceType: preparedReference.sourceType,
        originalFilePath: preparedReference.originalFilePath,
        preparedFilePath: preparedReference.preparedFilePath,
        mediaType: preparedReference.mediaType,
      });

      multimodalContent.push({
        type: "input_text",
        text: `Referencia ${referenceImages.length}: fuente=${preparedReference.sourceType}; archivo=${path.basename(preparedReference.preparedFilePath)}`,
      });
      multimodalContent.push(await buildInputImageItem(preparedReference));
    }
  }

  const openAiReview = await createStructuredOpenAiResponse<InventorPart3dMultimodalVisualReview>({
    model: options?.model ?? getDefaultMultimodalModel(),
    instructions: buildInventorPart3dMultimodalInstructions(options?.reviewFocus, referenceImages.length > 0),
    input: [
      {
        role: "user",
        content: multimodalContent,
      },
    ],
    schemaName: "inventor_part_3d_multimodal_review",
    schema: INVENTOR_PART_3D_MULTIMODAL_SCHEMA,
    maxOutputTokens: options?.maxOutputTokens ?? 1800,
    timeoutMs: 180000,
  });

  const combinedRecommendedNextSteps = buildInventorPart3dCombinedNextSteps(
    heuristicReview.result,
    openAiReview.parsed,
  );

  return {
    stdout: heuristicReview.stdout,
    stderr: heuristicReview.stderr,
    result: {
      document: heuristicReview.result.document,
      model: openAiReview.model,
      reviewFocus: options?.reviewFocus?.trim() || null,
      outputDir,
      preparedImages,
      referenceImages,
      heuristicReview: heuristicReview.result,
      multimodalReview: openAiReview.parsed,
      combinedRecommendedNextSteps,
      openAiResponseId: openAiReview.responseId,
      usage: openAiReview.usage,
    },
  };
}

export async function designWithReviewInventorPart(options?: {
  stageDescription?: string;
  floatingBodyThresholdCm?: number;
  tinyBodyVolumeRatio?: number;
  outputDir?: string;
  captureViews?: boolean;
  captureSectionViews?: boolean;
  sectionType?: InventorSectionViewType;
  sectionPlane?: InventorSketchPlane;
  sectionWorkPlaneName?: string;
  secondSectionPlane?: InventorSketchPlane;
  secondSectionWorkPlaneName?: string;
  useMultimodal?: boolean;
  reviewFocus?: string;
  referenceImagePaths?: string[];
  referenceImageUrls?: string[];
  model?: string;
  maxImages?: number;
  maxOutputTokens?: number;
}): Promise<InventorCommandResult<InventorDesignWithReviewReport>> {
  const inspection = await inspectInventorActiveDocument();
  const partDetails = inspection.result.partDetails;

  if (!partDetails || inspection.result.document.documentTypeName !== "part") {
    throw new Error("inventor_design_with_review solo se soporta para la pieza activa (.ipt).");
  }

  let multimodalStatus: InventorDesignReviewMultimodalStatus = options?.useMultimodal ?? true ? "skipped" : "skipped";
  let multimodalError: string | null = null;
  let multimodalAudit: InventorPartDesignMultimodalAudit | null = null;
  let heuristicReview: InventorCommandResult<InventorPart3dReviewReport> | null = null;
  let stdout = inspection.stdout.trim();
  let stderr = inspection.stderr.trim();

  if (options?.useMultimodal ?? true) {
    try {
      const multimodalReview = await multimodalReviewInventorPart3d({
        floatingBodyThresholdCm: options?.floatingBodyThresholdCm,
        tinyBodyVolumeRatio: options?.tinyBodyVolumeRatio,
        outputDir: options?.outputDir,
        captureViews: options?.captureViews ?? true,
        captureSectionViews: options?.captureSectionViews ?? true,
        sectionType: options?.sectionType,
        sectionPlane: options?.sectionPlane,
        sectionWorkPlaneName: options?.sectionWorkPlaneName,
        secondSectionPlane: options?.secondSectionPlane,
        secondSectionWorkPlaneName: options?.secondSectionWorkPlaneName,
        reviewFocus: options?.reviewFocus,
        referenceImagePaths: options?.referenceImagePaths,
        referenceImageUrls: options?.referenceImageUrls,
        model: options?.model,
        maxImages: options?.maxImages,
        maxOutputTokens: options?.maxOutputTokens,
      });

      stdout = `${stdout}\n${multimodalReview.stdout}`.trim();
      stderr = `${stderr}\n${multimodalReview.stderr}`.trim();
      heuristicReview = {
        stdout: multimodalReview.stdout,
        stderr: multimodalReview.stderr,
        result: multimodalReview.result.heuristicReview,
      };
      multimodalStatus = "used";
      multimodalAudit = {
        model: multimodalReview.result.model,
        reviewFocus: multimodalReview.result.reviewFocus,
        preparedImages: multimodalReview.result.preparedImages,
        referenceImages: multimodalReview.result.referenceImages,
        summary: multimodalReview.result.multimodalReview.summary,
        overallRisk: multimodalReview.result.multimodalReview.overallRisk,
        referenceFit: multimodalReview.result.multimodalReview.referenceFit,
        referenceDeviations: multimodalReview.result.multimodalReview.referenceDeviations,
        implementationGaps: multimodalReview.result.multimodalReview.implementationGaps,
        visualFindings: multimodalReview.result.multimodalReview.visualFindings,
        possibleImprovements: multimodalReview.result.multimodalReview.possibleImprovements,
        uncertaintyNotes: multimodalReview.result.multimodalReview.uncertaintyNotes,
        openAiResponseId: multimodalReview.result.openAiResponseId,
        usage: multimodalReview.result.usage,
      };
    } catch (error) {
      multimodalStatus = isMultimodalProviderConfigured(getMultimodalProvider()) ? "failed" : "unavailable";
      multimodalError = error instanceof Error ? error.message : String(error);
    }
  }

  if (!heuristicReview) {
    heuristicReview = await reviewInventorPart3d({
      floatingBodyThresholdCm: options?.floatingBodyThresholdCm,
      tinyBodyVolumeRatio: options?.tinyBodyVolumeRatio,
      outputDir: options?.outputDir,
      captureViews: options?.captureViews ?? true,
      captureSectionViews: options?.captureSectionViews ?? true,
      sectionType: options?.sectionType,
      sectionPlane: options?.sectionPlane,
      sectionWorkPlaneName: options?.sectionWorkPlaneName,
      secondSectionPlane: options?.secondSectionPlane,
      secondSectionWorkPlaneName: options?.secondSectionWorkPlaneName,
    });

    stdout = `${stdout}\n${heuristicReview.stdout}`.trim();
    stderr = `${stderr}\n${heuristicReview.stderr}`.trim();
  }

  const finalHeuristicReview = heuristicReview;

  const blockingReasons: string[] = [];
  const cautionReasons: string[] = [];

  for (const finding of finalHeuristicReview.result.findings) {
    if (finding.severity === "critical") {
      blockingReasons.push(finding.message);
    } else if (finding.severity === "warning") {
      cautionReasons.push(finding.message);
    }
  }

  if (multimodalAudit) {
    if (multimodalAudit.overallRisk === "high") {
      blockingReasons.push("La auditoria multimodal marco el riesgo general de la pieza como alto.");
    } else if (multimodalAudit.overallRisk === "medium") {
      cautionReasons.push("La auditoria multimodal marco el riesgo general de la pieza como medio.");
    }

    if (multimodalAudit.referenceFit === "low") {
      cautionReasons.push("El ajuste del modelo respecto de las referencias visuales se evaluo como bajo.");
    } else if (multimodalAudit.referenceFit === "medium") {
      cautionReasons.push("El ajuste del modelo respecto de las referencias visuales se evaluo como intermedio.");
    }

    for (const finding of multimodalAudit.visualFindings) {
      const message = `${finding.title}: ${finding.evidence}`;
      if (finding.severity === "critical") {
        blockingReasons.push(message);
      } else if (finding.severity === "warning") {
        cautionReasons.push(message);
      }
    }

    for (const deviation of multimodalAudit.referenceDeviations) {
      cautionReasons.push(`Desvio respecto de referencia: ${deviation}`);
    }
    for (const gap of multimodalAudit.implementationGaps) {
      cautionReasons.push(`Implementacion no reflejada visualmente: ${gap}`);
    }
  } else if (options?.useMultimodal ?? true) {
    cautionReasons.push("No se completo la auditoria multimodal; la revision quedo solo con heuristicas locales.");
  }

  const decision: InventorDesignReviewDecision =
    blockingReasons.length > 0 ? "blocked" : cautionReasons.length > 0 ? "needs_revision" : "ready";
  const recommendedActions = dedupeStrings([
    ...(multimodalAudit
      ? [
        ...multimodalAudit.visualFindings.map((finding) => finding.recommendation),
        ...multimodalAudit.possibleImprovements,
      ]
      : []),
    ...finalHeuristicReview.result.recommendedNextSteps,
    decision !== "ready" ? "Corrige la pieza y vuelve a ejecutar inventor_design_with_review antes de seguir agregando features." : null,
  ]);

  return {
    stdout,
    stderr,
    result: {
      document: inspection.result.document,
      stageDescription: options?.stageDescription?.trim() || null,
      decision,
      summary: buildInventorDesignWithReviewSummary(
        decision,
        options?.stageDescription?.trim() || null,
        blockingReasons,
        cautionReasons,
        multimodalStatus,
      ),
      inspectionSnapshot: getInventorPartDesignInspectionSnapshot(partDetails),
      multimodalStatus,
      multimodalError,
      blockingReasons: dedupeStrings(blockingReasons),
      cautionReasons: dedupeStrings(cautionReasons),
      recommendedActions,
      heuristicReview: finalHeuristicReview.result,
      multimodalAudit,
    },
  };
}

export async function findInventorVisibleOccurrences(
  options?: {
    occurrenceNames?: string[];
    views?: InventorCaptureViewName[];
    percentageVisible?: number;
    compact?: boolean;
    fit?: boolean;
    perspective?: boolean;
  },
): Promise<InventorCommandResult<InventorAssemblyVisibilityReport>> {
  const payload = JSON.stringify({
    occurrenceNames: options?.occurrenceNames ?? null,
    views: options?.views ?? ["front", "right", "top", "iso_top_right"],
    percentageVisible: options?.percentageVisible ?? 5,
    compact: options?.compact ?? true,
    fit: options?.fit ?? true,
    perspective: options?.perspective ?? false,
  });

  return runInventorJson<InventorAssemblyVisibilityReport>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$selectedOccurrences = @()

if ($null -ne $payload.occurrenceNames) {
  foreach ($occurrenceName in $payload.occurrenceNames) {
    $selectedOccurrences += Get-OccurrenceRequired $componentDefinition ([string]$occurrenceName)
  }
} else {
  foreach ($occurrence in $componentDefinition.Occurrences) {
    if (-not [bool]$occurrence.Suppressed) {
      $selectedOccurrences += $occurrence
    }
  }
}

$selectedNames = @($selectedOccurrences | ForEach-Object { [string]$_.Name })
$selectedSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
foreach ($name in $selectedNames) {
  [void]$selectedSet.Add([string]$name)
}

$view = $app.ActiveView
$camera = $view.Camera
$originalCamera = Get-CameraState $app $camera
$reports = @()
$visibleInAnyView = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)

try {
  foreach ($viewName in $payload.views) {
    $camera.ViewOrientationType = Resolve-CaptureViewOrientation ([string]$viewName)
    $camera.Perspective = [bool]$payload.perspective
    $camera.ApplyWithoutTransition()

    if ([bool]$payload.fit) {
      $view.Fit($true)
    } else {
      $view.Update()
    }

    $finder = $componentDefinition.CreateVisibleOccurrenceFinder(
      $true,
      [double]$payload.percentageVisible,
      [bool]$payload.compact
    )
    $visibleSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)

    foreach ($foundOccurrence in $finder.FoundOccurrences) {
      $foundName = [string]$foundOccurrence.Name
      if ($selectedSet.Contains($foundName)) {
        [void]$visibleSet.Add($foundName)
        [void]$visibleInAnyView.Add($foundName)
      }
    }

    $visibleNames = @($selectedNames | Where-Object { $visibleSet.Contains([string]$_) })
    $hiddenNames = @($selectedNames | Where-Object { -not $visibleSet.Contains([string]$_) })

    $reports += [ordered]@{
      view = [string]$viewName
      visibleOccurrenceNames = $visibleNames
      hiddenOccurrenceNames = $hiddenNames
      visibleCount = [int]$visibleNames.Count
      hiddenCount = [int]$hiddenNames.Count
    }
  }
} finally {
  Restore-CameraState $camera $originalCamera
  $view.Update()
}

$hiddenInAllViews = @($selectedNames | Where-Object { -not $visibleInAnyView.Contains([string]$_) })

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  analyzedOccurrenceNames = $selectedNames
  percentageVisible = [double]$payload.percentageVisible
  compact = [bool]$payload.compact
  fit = [bool]$payload.fit
  perspective = [bool]$payload.perspective
  views = $reports
  hiddenInAllViews = $hiddenInAllViews
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 14 -Compress))
`, 180000);
}

export async function listInventorBodyEdges(
  bodyIndex = 1,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; bodyIndex: number; edges: InventorBodyEdgeSummary[] }>> {
  return runInventorJson<{ document: InventorDocumentSummary; bodyIndex: number; edges: InventorBodyEdgeSummary[] }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$componentDefinition = $doc.ComponentDefinition
$bodyIndex = ${bodyIndex}
$body = Get-BodyRequired $componentDefinition $bodyIndex
$edges = @()

for ($i = 1; $i -le $body.Edges.Count; $i++) {
  $edge = $body.Edges.Item($i)
  $edges += [ordered]@{
    index = $i
    geometryType = [int]$edge.GeometryType
    geometryTypeName = Convert-CurveTypeName $edge.GeometryType
    startPointCm = @(
      [double]$edge.StartVertex.Point.X,
      [double]$edge.StartVertex.Point.Y,
      [double]$edge.StartVertex.Point.Z
    )
    endPointCm = @(
      [double]$edge.StopVertex.Point.X,
      [double]$edge.StopVertex.Point.Y,
      [double]$edge.StopVertex.Point.Z
    )
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  bodyIndex = $bodyIndex
  edges = $edges
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function listInventorBodyFaces(
  bodyIndex = 1,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; bodyIndex: number; faces: InventorBodyFaceSummary[] }>> {
  return runInventorJson<{ document: InventorDocumentSummary; bodyIndex: number; faces: InventorBodyFaceSummary[] }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$componentDefinition = $doc.ComponentDefinition
$bodyIndex = ${bodyIndex}
$body = Get-BodyRequired $componentDefinition $bodyIndex
$faces = @()

for ($i = 1; $i -le $body.Faces.Count; $i++) {
  $faces += Get-FaceSummary ($body.Faces.Item($i)) $i
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  bodyIndex = $bodyIndex
  faces = $faces
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function listInventorBodies(): Promise<
  InventorCommandResult<{ document: InventorDocumentSummary; bodies: InventorSurfaceBodySummary[] }>
> {
  return runInventorJson<{ document: InventorDocumentSummary; bodies: InventorSurfaceBodySummary[] }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$componentDefinition = $doc.ComponentDefinition
$bodies = @()

for ($i = 1; $i -le $componentDefinition.SurfaceBodies.Count; $i++) {
  $bodies += Get-SurfaceBodySummary ($componentDefinition.SurfaceBodies.Item($i)) $i
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  bodies = $bodies
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function listInventorPointClouds(): Promise<
  InventorCommandResult<{ document: InventorDocumentSummary; pointClouds: InventorPointCloudSummary[] }>
> {
  return runInventorJson<{ document: InventorDocumentSummary; pointClouds: InventorPointCloudSummary[] }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-ModelDocumentRequired $app
$componentDefinition = $doc.ComponentDefinition
$pointClouds = @()

foreach ($pointCloud in $componentDefinition.PointClouds) {
  $pointClouds += Get-PointCloudSummary $pointCloud
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  pointClouds = $pointClouds
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 14 -Compress))
`, 180000);
}

export async function attachInventorPointCloud(
  input: InventorAttachPointCloudInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; pointCloud: InventorPointCloudSummary }>> {
  const payload = JSON.stringify({
    ...input,
    pointCloudPath: resolveUserPath(input.pointCloudPath),
  });

  return runInventorJson<{ document: InventorDocumentSummary; pointCloud: InventorPointCloudSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-ModelDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$pointCloudPath = [string]$payload.pointCloudPath

if (-not (Test-Path -LiteralPath $pointCloudPath)) {
  throw "No existe el point cloud: $pointCloudPath"
}

$matrix = $app.TransientGeometry.CreateMatrix()
if ($null -ne $payload.translation) {
  $units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
  $vector = Convert-VectorToCm $app $payload.translation $units
  $matrix.SetTranslation($vector, $false)
}

$scale = if ($null -eq $payload.scale) { 1.0 } else { [double]$payload.scale }
$pointCloud = $componentDefinition.PointClouds.Add($pointCloudPath, $matrix, $scale, $null)

if ($null -ne $payload.visible) {
  $pointCloud.Visible = [bool]$payload.visible
}

if ($null -ne $payload.density) {
  $pointCloud.Density = [int]$payload.density
}

if ($null -ne $payload.maximumPointCount) {
  $pointCloud.MaximumPointCount = [int]$payload.maximumPointCount
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  pointCloud = Get-PointCloudSummary $pointCloud
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 14 -Compress))
`, 180000);
}

export async function listInventorPartFeatures(): Promise<
  InventorCommandResult<{ document: InventorDocumentSummary; features: InventorPartFeatureListEntry[] }>
> {
  return runInventorJson<{ document: InventorDocumentSummary; features: InventorPartFeatureListEntry[] }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$componentDefinition = $doc.ComponentDefinition
$features = @()
$collections = @(
  @{ type = 'extrude'; collection = $componentDefinition.Features.ExtrudeFeatures },
  @{ type = 'revolve'; collection = $componentDefinition.Features.RevolveFeatures },
  @{ type = 'sweep'; collection = $componentDefinition.Features.SweepFeatures },
  @{ type = 'loft'; collection = $componentDefinition.Features.LoftFeatures },
  @{ type = 'rib'; collection = $componentDefinition.Features.RibFeatures },
  @{ type = 'slot'; collection = $componentDefinition.Features.SlotFeatures },
  @{ type = 'hole'; collection = $componentDefinition.Features.HoleFeatures },
  @{ type = 'draft'; collection = $componentDefinition.Features.FaceDraftFeatures },
  @{ type = 'shell'; collection = $componentDefinition.Features.ShellFeatures },
  @{ type = 'thicken'; collection = $componentDefinition.Features.ThickenFeatures },
  @{ type = 'knit'; collection = $componentDefinition.Features.KnitFeatures },
  @{ type = 'fillet'; collection = $componentDefinition.Features.FilletFeatures },
  @{ type = 'chamfer'; collection = $componentDefinition.Features.ChamferFeatures },
  @{ type = 'move_face'; collection = $componentDefinition.Features.MoveFaceFeatures },
  @{ type = 'delete_face'; collection = $componentDefinition.Features.DeleteFaceFeatures },
  @{ type = 'replace_face'; collection = $componentDefinition.Features.ReplaceFaceFeatures },
  @{ type = 'mirror'; collection = $componentDefinition.Features.MirrorFeatures },
  @{ type = 'combine'; collection = $componentDefinition.Features.CombineFeatures },
  @{ type = 'split'; collection = $componentDefinition.Features.SplitFeatures },
  @{ type = 'coil'; collection = $componentDefinition.Features.CoilFeatures },
  @{ type = 'rectangular_pattern'; collection = $componentDefinition.Features.RectangularPatternFeatures },
  @{ type = 'circular_pattern'; collection = $componentDefinition.Features.CircularPatternFeatures }
)

foreach ($entry in $collections) {
  foreach ($feature in $entry.collection) {
    $features += Get-PartFeatureListEntry $feature ([string]$entry.type)
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  features = $features
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 14 -Compress))
`, 180000);
}

export async function renameInventorPartFeature(
  input: InventorFeatureRenameInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorPartFeatureListEntry }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorPartFeatureListEntry }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$featureRecord = Resolve-PartFeatureRecordByName $componentDefinition ([string]$payload.featureName)
$feature = $featureRecord.feature
$feature.Name = [string]$payload.newName

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = Get-PartFeatureListEntry $feature ([string]$featureRecord.featureType)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function setInventorPartFeatureSuppressed(
  input: InventorFeatureSuppressInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorPartFeatureListEntry }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorPartFeatureListEntry }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$featureRecord = Resolve-PartFeatureRecordByName $componentDefinition ([string]$payload.featureName)
$feature = $featureRecord.feature
$feature.Suppressed = [bool]$payload.suppressed

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = Get-PartFeatureListEntry $feature ([string]$featureRecord.featureType)
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function deleteInventorPartFeature(
  input: InventorFeatureDeleteInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; deletedFeatureName: string }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; deletedFeatureName: string }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$feature = Resolve-PartFeatureByName $componentDefinition ([string]$payload.featureName)
$deletedFeatureName = [string]$feature.Name
$feature.Delete($true, $true, $true)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  deletedFeatureName = $deletedFeatureName
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorExtrudeFeature(
  input: InventorExtrudeEditInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorPartFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorPartFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$feature = Resolve-ExtrudeFeatureByName $componentDefinition ([string]$payload.featureName)
$directionLabel = if ([string]::IsNullOrWhiteSpace($payload.direction)) { 'positive' } else { [string]$payload.direction }
$operationLabel = if ([string]::IsNullOrWhiteSpace($payload.operation)) { (Convert-FeatureOperationLabel $feature.Operation) } else { [string]$payload.operation }
$feature.Operation = (Resolve-FeatureOperation $operationLabel)
$feature.SetDistanceExtent([string]$payload.distanceExpression, (Resolve-ExtentDirection $directionLabel))
$effectiveOperationLabel = Convert-FeatureOperationLabel $feature.Operation

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    operation = $effectiveOperationLabel
    profileIndex = 1
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
    extent = [string]$payload.distanceExpression
    direction = $directionLabel
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function editInventorRevolveFeature(
  input: InventorRevolveEditInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorPartFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorPartFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$feature = Resolve-RevolveFeatureByName $componentDefinition ([string]$payload.featureName)
$directionLabel = if ([string]::IsNullOrWhiteSpace($payload.direction)) { 'positive' } else { [string]$payload.direction }
$operationLabel = if ([string]::IsNullOrWhiteSpace($payload.operation)) { (Convert-FeatureOperationLabel $feature.Operation) } else { [string]$payload.operation }
$feature.Operation = (Resolve-FeatureOperation $operationLabel)
$feature.SetAngleExtent([string]$payload.angleExpression, (Resolve-ExtentDirection $directionLabel))
$effectiveOperationLabel = Convert-FeatureOperationLabel $feature.Operation

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    operation = $effectiveOperationLabel
    profileIndex = 1
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
    extent = [string]$payload.angleExpression
    direction = $directionLabel
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function editInventorShellFeature(
  input: InventorShellEditInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorShellFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorShellFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$feature = Resolve-ShellFeatureByName $componentDefinition ([string]$payload.featureName)
$definition = $feature.Definition
$directionLabel = if ([string]::IsNullOrWhiteSpace($payload.direction)) { (Convert-ShellDirectionLabel $definition.Direction) } else { [string]$payload.direction }
$definition.Thickness.Expression = [string]$payload.thicknessExpression
$definition.Direction = (Resolve-ShellDirection $directionLabel)
$bodyIndex = Get-FeatureSurfaceBodyIndex $componentDefinition $feature

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    bodyIndex = $bodyIndex
    removeFaceCount = [int]$definition.FaceSetCount
    thickness = [string]$definition.Thickness.Expression
    direction = (Convert-ShellDirectionLabel $definition.Direction)
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function editInventorRectangularPatternFeature(
  input: InventorRectangularPatternEditInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorPatternFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorPatternFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$feature = Resolve-RectangularPatternFeatureByName $componentDefinition ([string]$payload.featureName)
$feature.XCount.Expression = [string]$payload.xCount
$feature.XSpacing.Expression = [string]$payload.xSpacingExpression

if ($null -ne $feature.YCount) {
  $yCountValue = if ($null -eq $payload.yCount) { 1 } else { [int]$payload.yCount }
  $feature.YCount.Expression = [string]$yCountValue
}

if ($null -ne $feature.YSpacing) {
  $ySpacingExpression = if ([string]::IsNullOrWhiteSpace($payload.ySpacingExpression)) { '1 mm' } else { [string]$payload.ySpacingExpression }
  $feature.YSpacing.Expression = $ySpacingExpression
}

if (-not [string]::IsNullOrWhiteSpace($payload.computeType)) {
  $feature.ComputeType = (Resolve-PatternComputeType ([string]$payload.computeType))
}

$xCount = try { [int][double]$feature.XCount.Value } catch { [int]$payload.xCount }
$yCount = try { [int][double]$feature.YCount.Value } catch { if ($null -eq $payload.yCount) { 1 } else { [int]$payload.yCount } }
$ySpacing = try { [string]$feature.YSpacing.Expression } catch { $null }
$computeType = try { Convert-PatternComputeTypeLabel $feature.ComputeType } catch { $null }

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    featureCount = [int]$feature.ParentFeatures.Count
    xCount = $xCount
    xSpacing = [string]$feature.XSpacing.Expression
    yCount = $yCount
    ySpacing = $ySpacing
    computeType = $computeType
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function editInventorCircularPatternFeature(
  input: InventorCircularPatternEditInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorCircularPatternFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorCircularPatternFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$feature = Resolve-CircularPatternFeatureByName $componentDefinition ([string]$payload.featureName)
$feature.Count.Expression = [string]$payload.count

if (-not [string]::IsNullOrWhiteSpace($payload.angleExpression)) {
  $feature.Angle.Expression = [string]$payload.angleExpression
}

if ($null -ne $payload.fitWithinAngle) {
  $feature.FitWithinAngle = [bool]$payload.fitWithinAngle
}

if (-not [string]::IsNullOrWhiteSpace($payload.computeType)) {
  $feature.ComputeType = (Resolve-PatternComputeType ([string]$payload.computeType))
}

$countValue = try { [int][double]$feature.Count.Value } catch { [int]$payload.count }
$angleExpression = try { [string]$feature.Angle.Expression } catch { if ([string]::IsNullOrWhiteSpace($payload.angleExpression)) { '360 deg' } else { [string]$payload.angleExpression } }
$axisName = try { [string]$feature.AxisEntity.Name } catch { 'axis' }
$computeType = try { Convert-PatternComputeTypeLabel $feature.ComputeType } catch { $null }

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    featureCount = [int]$feature.ParentFeatures.Count
    count = $countValue
    angle = $angleExpression
    axis = $axisName
    fitWithinAngle = [bool]$feature.FitWithinAngle
    computeType = $computeType
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function createInventorDrilledHoles(
  input: InventorDrilledHolesInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorHoleFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorHoleFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$plane = Resolve-WorkPlane $componentDefinition $payload.plane $payload.workPlaneName
$sketch = $componentDefinition.Sketches.Add($plane)

if (-not [string]::IsNullOrWhiteSpace($payload.sketchName)) {
  $sketch.Name = [string]$payload.sketchName
}

$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$points = $app.TransientObjects.CreateObjectCollection()

foreach ($point in $payload.points) {
  $sketchPoint = $sketch.SketchPoints.Add((Convert-Point2dToCm $app $point $units), $false)
  $points.Add($sketchPoint) | Out-Null
}

$directionLabel = if ([string]::IsNullOrWhiteSpace($payload.direction)) { 'positive' } else { [string]$payload.direction }
$feature = $componentDefinition.Features.HoleFeatures.AddDrilledByDistanceExtent(
  $points,
  [string]$payload.diameterExpression,
  [string]$payload.depthExpression,
  (Resolve-ExtentDirection $directionLabel)
)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    holeCount = [int]$points.Count
    diameter = [string]$payload.diameterExpression
    depth = [string]$payload.depthExpression
    direction = $directionLabel
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function createInventorShell(
  input: InventorShellInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorShellFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorShellFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$bodyIndex = if ($null -eq $payload.bodyIndex) { 1 } else { [int]$payload.bodyIndex }
$body = Get-BodyRequired $componentDefinition $bodyIndex
$removeFaceCount = 0
$faces = $null

if (($null -ne $payload.removeFaceIndices) -and ($payload.removeFaceIndices.Count -gt 0)) {
  $faces = $app.TransientObjects.CreateFaceCollection()

  foreach ($faceIndex in $payload.removeFaceIndices) {
    $face = Get-BodyFaceRequired $componentDefinition $bodyIndex ([int]$faceIndex)
    $faces.Add($face) | Out-Null
  }

  $removeFaceCount = [int]$faces.Count
}

$directionLabel = if ([string]::IsNullOrWhiteSpace($payload.direction)) { 'inside' } else { [string]$payload.direction }
$shellDefinition = $componentDefinition.Features.ShellFeatures.CreateShellDefinition(
  $faces,
  [string]$payload.thicknessExpression,
  (Resolve-ShellDirection $directionLabel)
)
$feature = $componentDefinition.Features.ShellFeatures.Add($shellDefinition)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    bodyIndex = $bodyIndex
    removeFaceCount = $removeFaceCount
    thickness = [string]$payload.thicknessExpression
    direction = $directionLabel
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function createInventorFaceDraft(
  input: InventorFaceDraftInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorDraftFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorDraftFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$bodyIndex = if ($null -eq $payload.bodyIndex) { 1 } else { [int]$payload.bodyIndex }
$body = Get-BodyRequired $componentDefinition $bodyIndex
$faces = $app.TransientObjects.CreateFaceCollection()

foreach ($faceIndex in $payload.faceIndices) {
  $faces.Add((Get-BodyFaceRequired $componentDefinition $bodyIndex ([int]$faceIndex))) | Out-Null
}

$fixedPlane = Resolve-WorkPlane $componentDefinition $payload.plane $payload.workPlaneName
$directionReversed = if ($null -eq $payload.directionReversed) { $false } else { [bool]$payload.directionReversed }
$feature = $componentDefinition.Features.FaceDraftFeatures._AddFixedPlane(
  $faces,
  [string]$payload.draftAngleExpression,
  $fixedPlane,
  $directionReversed
)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    bodyIndex = $bodyIndex
    faceCount = [int]$faces.Count
    fixedPlaneName = [string]$fixedPlane.Name
    angle = [string]$payload.draftAngleExpression
    directionReversed = $directionReversed
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorFaceDraftFeature(
  input: InventorFaceDraftEditInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorDraftFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorDraftFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$feature = Resolve-FaceDraftFeatureByName $componentDefinition ([string]$payload.featureName)
$definition = $feature.Definition
$definition.DraftAngle.Expression = [string]$payload.draftAngleExpression

if ($null -ne $payload.directionReversed) {
  $definition.PullDirectionReversed = [bool]$payload.directionReversed
}

$bodyIndex = Get-FeatureSurfaceBodyIndex $componentDefinition $feature

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    bodyIndex = $bodyIndex
    faceCount = [int]$definition.InputFaces.Count
    fixedPlaneName = [string]$definition.PullDirection.Name
    angle = [string]$definition.DraftAngle.Expression
    directionReversed = [bool]$definition.PullDirectionReversed
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function createInventorThicken(
  input: InventorThickenInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorThickenFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorThickenFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$bodyIndex = if ($null -eq $payload.bodyIndex) { 1 } else { [int]$payload.bodyIndex }
$body = Get-BodyRequired $componentDefinition $bodyIndex
$faces = $app.TransientObjects.CreateObjectCollection()

foreach ($faceIndexValue in $payload.faceIndices) {
  $faceIndex = [int]$faceIndexValue

  if ($body.Faces.Count -lt $faceIndex) {
    throw "El body $bodyIndex no tiene la face index $faceIndex."
  }

  $faces.Add($body.Faces.Item($faceIndex)) | Out-Null
}

$directionLabel = if ([string]::IsNullOrWhiteSpace($payload.direction)) { 'positive' } else { [string]$payload.direction }
$operationLabel = if ([string]::IsNullOrWhiteSpace($payload.operation)) { 'new_body' } else { [string]$payload.operation }
$automaticFaceChain = if ($null -eq $payload.automaticFaceChain) { $true } else { [bool]$payload.automaticFaceChain }
$createVerticalSurfaces = if ($null -eq $payload.createVerticalSurfaces) { $true } else { [bool]$payload.createVerticalSurfaces }
$automaticBlending = if ($null -eq $payload.automaticBlending) { $true } else { [bool]$payload.automaticBlending }
$feature = $componentDefinition.Features.ThickenFeatures.Add(
  $faces,
  [string]$payload.distanceExpression,
  (Resolve-ExtentDirection $directionLabel),
  (Resolve-FeatureOperation $operationLabel),
  $automaticFaceChain,
  $createVerticalSurfaces,
  $automaticBlending
)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$effectiveDirection = try { Convert-ExtentDirectionLabel $feature.Direction } catch { $directionLabel }
$effectiveOperation = try { Convert-FeatureOperationLabel $feature.Operation } catch { $operationLabel }

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    faceCount = [int]$faces.Count
    distance = [string]$feature.Distance.Expression
    direction = $effectiveDirection
    operation = $effectiveOperation
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function createInventorMoveFace(
  input: InventorMoveFaceInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorMoveFaceFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorMoveFaceFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$bodyIndex = if ($null -eq $payload.bodyIndex) { 1 } else { [int]$payload.bodyIndex }
$body = Get-BodyRequired $componentDefinition $bodyIndex
$faceCollection = $app.TransientObjects.CreateFaceCollection()
$firstFace = $null

foreach ($faceIndexValue in $payload.faceIndices) {
  $faceIndex = [int]$faceIndexValue

  if ($body.Faces.Count -lt $faceIndex) {
    throw "El body $bodyIndex no tiene la face index $faceIndex."
  }

  $face = $body.Faces.Item($faceIndex)
  if ($null -eq $firstFace) {
    $firstFace = $face
  }

  $faceCollection.Add($face) | Out-Null
}

$definition = $componentDefinition.Features.MoveFaceFeatures.CreateDefinition($faceCollection)
$directionMode = if ([string]::IsNullOrWhiteSpace($payload.directionMode)) { 'face_normal' } else { [string]$payload.directionMode }
$directionReversed = if ($null -eq $payload.directionReversed) { $false } else { [bool]$payload.directionReversed }

switch ($directionMode) {
  'face_normal' {
    if ($null -eq $firstFace) {
      throw 'Debes indicar al menos una face para move face.'
    }

    try {
      $directionObject = $app.TransientGeometry.CreateVector(
        [double]$firstFace.Geometry.Normal.X,
        [double]$firstFace.Geometry.Normal.Y,
        [double]$firstFace.Geometry.Normal.Z
      )
    } catch {
      throw 'No se pudo obtener la normal de la primera face. Usa directionMode=work_axis para esta geometria.'
    }
  }
  'work_axis' {
    if ([string]::IsNullOrWhiteSpace($payload.direction)) {
      throw 'direction es obligatorio cuando directionMode=work_axis.'
    }

    $directionObject = Resolve-WorkAxis $componentDefinition ([string]$payload.direction)
  }
  default {
    throw "Direction mode no soportado: $directionMode"
  }
}

$definition.SetDirectionAndDistanceMoveType([string]$payload.distanceExpression, $directionObject, $directionReversed)
$feature = $componentDefinition.Features.MoveFaceFeatures.Add($definition)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$distance = $null
try {
  $distance = [string]$feature.Definition.MoveFaceTypeDefinition.Distance.Expression
} catch {
  $distance = [string]$payload.distanceExpression
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    faceCount = [int]$faceCollection.Count
    distance = $distance
    directionMode = $directionMode
    directionReversed = $directionReversed
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function createInventorKnit(
  input: InventorKnitInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorKnitFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorKnitFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$surfaces = $app.TransientObjects.CreateObjectCollection()
$units = if ([string]::IsNullOrWhiteSpace($payload.units)) { 'mm' } else { [string]$payload.units }
$maximumToleranceCm = if ($null -eq $payload.maximumTolerance) { 0.01 } else { Convert-LengthToCm ([double]$payload.maximumTolerance) $units }
$maintainAsSurface = if ($null -eq $payload.maintainAsSurface) { $false } else { [bool]$payload.maintainAsSurface }

foreach ($bodyIndexValue in $payload.bodyIndices) {
  $surfaces.Add((Get-BodyRequired $componentDefinition ([int]$bodyIndexValue))) | Out-Null
}

$feature = $componentDefinition.Features.KnitFeatures.Add($surfaces, $maximumToleranceCm, $maintainAsSurface)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    surfaceCount = [int]$surfaces.Count
    maximumToleranceCm = [double]$feature.MaximumTolerance
    maintainAsSurface = [bool]$feature.MaintainAsSurface
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function createInventorDeleteFace(
  input: InventorDeleteFaceInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorDeleteFaceFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorDeleteFaceFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$bodyIndex = if ($null -eq $payload.bodyIndex) { 1 } else { [int]$payload.bodyIndex }
$body = Get-BodyRequired $componentDefinition $bodyIndex
$faces = $app.TransientObjects.CreateObjectCollection()
$heal = if ($null -eq $payload.heal) { $true } else { [bool]$payload.heal }

foreach ($faceIndexValue in $payload.faceIndices) {
  $faceIndex = [int]$faceIndexValue

  if ($body.Faces.Count -lt $faceIndex) {
    throw "El body $bodyIndex no tiene la face index $faceIndex."
  }

  $faces.Add($body.Faces.Item($faceIndex)) | Out-Null
}

$feature = $componentDefinition.Features.DeleteFaceFeatures.Add($faces, $heal)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    faceCount = [int]$faces.Count
    heal = $heal
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function createInventorReplaceFace(
  input: InventorReplaceFaceInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorReplaceFaceFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorReplaceFaceFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$existingBodyIndex = if ($null -eq $payload.existingBodyIndex) { 1 } else { [int]$payload.existingBodyIndex }
$existingBody = Get-BodyRequired $componentDefinition $existingBodyIndex
$existingFaces = $app.TransientObjects.CreateFaceCollection()
$replacementFaces = $app.TransientObjects.CreateObjectCollection()

foreach ($existingFaceIndexValue in $payload.existingFaceIndices) {
  $existingFaceIndex = [int]$existingFaceIndexValue

  if ($existingBody.Faces.Count -lt $existingFaceIndex) {
    throw "El body $existingBodyIndex no tiene la face index $existingFaceIndex."
  }

  $existingFaces.Add($existingBody.Faces.Item($existingFaceIndex)) | Out-Null
}

foreach ($replacementFacePayload in $payload.replacementFaces) {
  $replacementBodyIndex = if ($null -eq $replacementFacePayload.bodyIndex) { $existingBodyIndex } else { [int]$replacementFacePayload.bodyIndex }
  $replacementFaceIndex = [int]$replacementFacePayload.faceIndex
  $replacementBody = Get-BodyRequired $componentDefinition $replacementBodyIndex

  if ($replacementBody.Faces.Count -lt $replacementFaceIndex) {
    throw "El body $replacementBodyIndex no tiene la face index $replacementFaceIndex."
  }

  $replacementFaces.Add($replacementBody.Faces.Item($replacementFaceIndex)) | Out-Null
}

$definition = $componentDefinition.Features.ReplaceFaceFeatures.CreateDefinition($existingFaces, $replacementFaces)
$feature = $componentDefinition.Features.ReplaceFaceFeatures.Add($definition)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    existingFaceCount = [int]$existingFaces.Count
    replacementFaceCount = [int]$replacementFaces.Count
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function addInventorEdgeFillet(
  input: InventorEdgeFeatureInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorEdgeFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorEdgeFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$bodyIndex = if ($null -eq $payload.bodyIndex) { 1 } else { [int]$payload.bodyIndex }
$body = Get-BodyRequired $componentDefinition $bodyIndex
$edges = $app.TransientObjects.CreateEdgeCollection()

foreach ($edgeIndex in $payload.edgeIndices) {
  $index = [int]$edgeIndex
  if ($body.Edges.Count -lt $index) {
    throw "El body $bodyIndex no tiene el edge index $index."
  }

  $edges.Add($body.Edges.Item($index)) | Out-Null
}

$feature = $componentDefinition.Features.FilletFeatures.AddSimple($edges, [string]$payload.sizeExpression)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    edgeCount = [int]$edges.Count
    size = [string]$payload.sizeExpression
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function addInventorEdgeChamfer(
  input: InventorEdgeFeatureInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorEdgeFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorEdgeFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$bodyIndex = if ($null -eq $payload.bodyIndex) { 1 } else { [int]$payload.bodyIndex }
$body = Get-BodyRequired $componentDefinition $bodyIndex
$edges = $app.TransientObjects.CreateEdgeCollection()

foreach ($edgeIndex in $payload.edgeIndices) {
  $index = [int]$edgeIndex
  if ($body.Edges.Count -lt $index) {
    throw "El body $bodyIndex no tiene el edge index $index."
  }

  $edges.Add($body.Edges.Item($index)) | Out-Null
}

$feature = $componentDefinition.Features.ChamferFeatures.AddUsingDistance($edges, [string]$payload.sizeExpression)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    edgeCount = [int]$edges.Count
    size = [string]$payload.sizeExpression
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function rectangularPatternInventorFeatures(
  input: InventorRectangularPatternInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorPatternFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorPatternFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$features = $app.TransientObjects.CreateObjectCollection()

foreach ($featureName in $payload.featureNames) {
  $features.Add((Resolve-PartFeatureByName $componentDefinition ([string]$featureName))) | Out-Null
}

$xDirection = if ([string]::IsNullOrWhiteSpace($payload.xDirection)) { 'x' } else { [string]$payload.xDirection }
$patternDefinition = $componentDefinition.Features.RectangularPatternFeatures.CreateDefinition(
  $features,
  (Resolve-WorkAxis $componentDefinition $xDirection),
  $true,
  [int]$payload.xCount,
  [string]$payload.xSpacingExpression
)
$yCount = if ($null -eq $payload.yCount) { 1 } else { [int]$payload.yCount }
$ySpacing = $null

if (($yCount -gt 1) -or (-not [string]::IsNullOrWhiteSpace($payload.yDirection))) {
  $yDirection = if ([string]::IsNullOrWhiteSpace($payload.yDirection)) { 'y' } else { [string]$payload.yDirection }
  if ([string]::IsNullOrWhiteSpace($payload.ySpacingExpression)) {
    throw 'Debes indicar ySpacingExpression cuando yCount > 1 o se usa yDirection.'
  }

  $patternDefinition.YDirectionEntity = Resolve-WorkAxis $componentDefinition $yDirection
  $patternDefinition.NaturalYDirection = $true
  $patternDefinition.YCount = $yCount
  $patternDefinition.YSpacing = [string]$payload.ySpacingExpression
  $ySpacing = [string]$payload.ySpacingExpression
} else {
  $yCount = 1
}

$feature = $componentDefinition.Features.RectangularPatternFeatures.AddByDefinition($patternDefinition)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    featureCount = [int]$features.Count
    xCount = [int]$payload.xCount
    xSpacing = [string]$payload.xSpacingExpression
    yCount = $yCount
    ySpacing = $ySpacing
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function circularPatternInventorFeatures(
  input: InventorCircularPatternInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorCircularPatternFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorCircularPatternFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$features = $app.TransientObjects.CreateObjectCollection()

foreach ($featureName in $payload.featureNames) {
  $features.Add((Resolve-PartFeatureByName $componentDefinition ([string]$featureName))) | Out-Null
}

$axisLabel = if ([string]::IsNullOrWhiteSpace($payload.axis)) { 'z' } else { [string]$payload.axis }
$angleExpression = if ([string]::IsNullOrWhiteSpace($payload.angleExpression)) { '360 deg' } else { [string]$payload.angleExpression }
$fitWithinAngle = if ($null -eq $payload.fitWithinAngle) { $true } else { [bool]$payload.fitWithinAngle }
$patternDefinition = $componentDefinition.Features.CircularPatternFeatures.CreateDefinition(
  $features,
  (Resolve-WorkAxis $componentDefinition $axisLabel),
  $true,
  [int]$payload.count,
  $angleExpression,
  $fitWithinAngle
)
$feature = $componentDefinition.Features.CircularPatternFeatures.AddByDefinition($patternDefinition)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    featureCount = [int]$features.Count
    count = [int]$payload.count
    angle = $angleExpression
    axis = $axisLabel
    fitWithinAngle = $fitWithinAngle
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function mirrorInventorFeatures(
  input: InventorMirrorFeaturesInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorMirrorFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorMirrorFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$features = $app.TransientObjects.CreateObjectCollection()

foreach ($featureName in $payload.featureNames) {
  $features.Add((Resolve-PartFeatureByName $componentDefinition ([string]$featureName))) | Out-Null
}

$mirrorPlane = Resolve-WorkPlane $componentDefinition $payload.plane $payload.workPlaneName
$computeTypeLabel = if ([string]::IsNullOrWhiteSpace($payload.computeType)) { 'identical' } else { [string]$payload.computeType }
$operationLabel = if ([string]::IsNullOrWhiteSpace($payload.operation)) { 'new_body' } else { [string]$payload.operation }
$removeOriginal = if ($null -eq $payload.removeOriginal) { $false } else { [bool]$payload.removeOriginal }
$mirrorDefinition = $componentDefinition.Features.MirrorFeatures.CreateDefinition(
  $features,
  $mirrorPlane,
  (Resolve-PatternComputeType $computeTypeLabel)
)
$mirrorDefinition.Operation = (Resolve-FeatureOperation $operationLabel)
$mirrorDefinition.RemoveOriginal = $removeOriginal
$feature = $componentDefinition.Features.MirrorFeatures.AddByDefinition($mirrorDefinition)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    featureCount = [int]$features.Count
    mirrorPlaneName = [string]$mirrorPlane.Name
    computeType = $computeTypeLabel
    operation = $operationLabel
    removeOriginal = $removeOriginal
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorMirrorFeature(
  input: InventorMirrorEditInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorMirrorFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorMirrorFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$feature = Resolve-MirrorFeatureByName $componentDefinition ([string]$payload.featureName)
$definition = $feature.Definition

if ((-not [string]::IsNullOrWhiteSpace($payload.workPlaneName)) -or (-not [string]::IsNullOrWhiteSpace($payload.plane))) {
  $definition.MirrorPlaneEntity = Resolve-WorkPlane $componentDefinition $payload.plane $payload.workPlaneName
}

if (-not [string]::IsNullOrWhiteSpace($payload.computeType)) {
  $definition.ComputeType = (Resolve-PatternComputeType ([string]$payload.computeType))
}

if (-not [string]::IsNullOrWhiteSpace($payload.operation)) {
  $definition.Operation = (Resolve-FeatureOperation ([string]$payload.operation))
}

if ($null -ne $payload.removeOriginal) {
  $definition.RemoveOriginal = [bool]$payload.removeOriginal
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    featureCount = [int]$feature.ParentFeatures.Count
    mirrorPlaneName = [string]$definition.MirrorPlaneEntity.Name
    computeType = (Convert-PatternComputeTypeLabel $definition.ComputeType)
    operation = (Convert-FeatureOperationLabel $definition.Operation)
    removeOriginal = [bool]$definition.RemoveOriginal
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function combineInventorBodies(
  input: InventorCombineBodiesInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorCombineFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorCombineFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$baseBody = Get-BodyRequired $componentDefinition ([int]$payload.baseBodyIndex)
$toolBodies = $app.TransientObjects.CreateObjectCollection()

foreach ($bodyIndex in $payload.toolBodyIndices) {
  $toolBodies.Add((Get-BodyRequired $componentDefinition ([int]$bodyIndex))) | Out-Null
}

$operationLabel = [string]$payload.operation
$keepToolBodies = if ($null -eq $payload.keepToolBodies) { $false } else { [bool]$payload.keepToolBodies }
$feature = $componentDefinition.Features.CombineFeatures.Add(
  $baseBody,
  $toolBodies,
  (Resolve-CombineOperation $operationLabel),
  $keepToolBodies
)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    baseBodyIndex = [int]$payload.baseBodyIndex
    toolBodyCount = [int]$toolBodies.Count
    operation = $operationLabel
    keepToolBodies = $keepToolBodies
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function splitInventorBody(
  input: InventorSplitBodyInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorSplitFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorSplitFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$bodyIndex = if ($null -eq $payload.bodyIndex) { 1 } else { [int]$payload.bodyIndex }
$body = Get-BodyRequired $componentDefinition $bodyIndex
$splitPlane = Resolve-WorkPlane $componentDefinition $payload.plane $payload.workPlaneName
$feature = $componentDefinition.Features.SplitFeatures.SplitBody($splitPlane, $body)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    bodyIndex = $bodyIndex
    splitPlaneName = [string]$splitPlane.Name
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function createInventorCoil(
  input: InventorCoilInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorCoilFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorCoilFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$profileIndex = if ($null -eq $payload.profileIndex) { 1 } else { [int]$payload.profileIndex }

if ($sketch.Profiles.Count -ge $profileIndex) {
  $profile = $sketch.Profiles.Item($profileIndex)
} elseif ($profileIndex -eq 1) {
  try {
    $profile = $sketch.Profiles.AddForSolid()
  } catch {
    throw "No pude generar un perfil solido desde el sketch '$($payload.sketchName)'."
  }
} else {
  throw "El sketch '$($payload.sketchName)' no tiene el profile index $profileIndex."
}

$axisLabel = if ([string]::IsNullOrWhiteSpace($payload.axis)) { 'z' } else { [string]$payload.axis }
$operationLabel = if ([string]::IsNullOrWhiteSpace($payload.operation)) { 'join' } else { [string]$payload.operation }
$clockwiseRotation = if ($null -eq $payload.clockwiseRotation) { $false } else { [bool]$payload.clockwiseRotation }
$axisDirectionReversed = if ($null -eq $payload.axisDirectionReversed) { $false } else { [bool]$payload.axisDirectionReversed }
$taperAngle = if ([string]::IsNullOrWhiteSpace($payload.taperAngleExpression)) { '0 deg' } else { [string]$payload.taperAngleExpression }
$feature = $componentDefinition.Features.CoilFeatures.AddByRevolutionAndHeight(
  $profile,
  (Resolve-WorkAxis $componentDefinition $axisLabel),
  [string]$payload.revolutionsExpression,
  [string]$payload.heightExpression,
  (Resolve-CombineOperation $operationLabel),
  $clockwiseRotation,
  $axisDirectionReversed,
  $taperAngle
)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    sketchName = [string]$payload.sketchName
    profileIndex = $profileIndex
    axis = $axisLabel
    revolutions = [string]$payload.revolutionsExpression
    height = [string]$payload.heightExpression
    operation = $operationLabel
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function createInventorSweep(
  input: InventorSweepInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorSweepFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorSweepFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$profileSketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.profileSketchName)
$pathSketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.pathSketchName)
$profileIndex = if ($null -eq $payload.profileIndex) { 1 } else { [int]$payload.profileIndex }

if ($profileSketch.Profiles.Count -ge $profileIndex) {
  $profile = $profileSketch.Profiles.Item($profileIndex)
} elseif ($profileIndex -eq 1) {
  try {
    $profile = $profileSketch.Profiles.AddForSolid()
  } catch {
    throw "No pude generar un perfil solido desde el sketch '$($payload.profileSketchName)'."
  }
} else {
  throw "El sketch '$($payload.profileSketchName)' no tiene el profile index $profileIndex."
}

$pathEntityIndex = if ($null -eq $payload.pathEntityIndex) { 1 } else { [int]$payload.pathEntityIndex }
$pathEntity = Resolve-PathSketchEntity $pathSketch $pathEntityIndex
$path = $componentDefinition.Features.CreatePath($pathEntity)
$operationLabel = if ([string]::IsNullOrWhiteSpace($payload.operation)) { 'new_body' } else { [string]$payload.operation }
$feature = $componentDefinition.Features.SweepFeatures.AddUsingPath(
  $profile,
  $path,
  (Resolve-FeatureOperation $operationLabel)
)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    operation = $operationLabel
    profileSketchName = [string]$payload.profileSketchName
    profileIndex = $profileIndex
    pathSketchName = [string]$payload.pathSketchName
    pathEntityIndex = $pathEntityIndex
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorSweepFeature(
  input: InventorSweepEditInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorSweepFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorSweepFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$feature = Resolve-SweepFeatureByName $componentDefinition ([string]$payload.featureName)
$currentProfile = $feature.Profile
$currentPathEntity = $feature.Path.Item(1).SketchEntity
$currentProfileSketchName = [string]$currentProfile.Parent.Name
$currentPathSketchName = [string]$currentPathEntity.Parent.Name
$profileSketchName = if ([string]::IsNullOrWhiteSpace($payload.profileSketchName)) { $currentProfileSketchName } else { [string]$payload.profileSketchName }
$pathSketchName = if ([string]::IsNullOrWhiteSpace($payload.pathSketchName)) { $currentPathSketchName } else { [string]$payload.pathSketchName }
$profileSketch = Resolve-PlanarSketch $componentDefinition $profileSketchName
$pathSketch = Resolve-PlanarSketch $componentDefinition $pathSketchName
$profileIndex = if ($null -ne $payload.profileIndex) { [int]$payload.profileIndex } else {
  $resolvedProfileIndex = Get-SketchProfileIndex $profileSketch $currentProfile
  if ($null -eq $resolvedProfileIndex) { 1 } else { [int]$resolvedProfileIndex }
}

if ($profileSketch.Profiles.Count -ge $profileIndex) {
  $profile = $profileSketch.Profiles.Item($profileIndex)
} elseif ($profileIndex -eq 1) {
  try {
    $profile = $profileSketch.Profiles.AddForSolid()
  } catch {
    throw "No pude generar un perfil solido desde el sketch '$profileSketchName'."
  }
} else {
  throw "El sketch '$profileSketchName' no tiene el profile index $profileIndex."
}

$pathEntityIndex = if ($null -ne $payload.pathEntityIndex) { [int]$payload.pathEntityIndex } else {
  $resolvedPathEntityIndex = Get-PathSketchEntityIndex $pathSketch $currentPathEntity
  if ($null -eq $resolvedPathEntityIndex) { 1 } else { [int]$resolvedPathEntityIndex }
}
$pathEntity = Resolve-PathSketchEntity $pathSketch $pathEntityIndex
$path = $componentDefinition.Features.CreatePath($pathEntity)
$definition = $feature.Definition
$definition.Profile = $profile
$definition.Path = $path
$operationLabel = Convert-FeatureOperationLabel $feature.Operation

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    operation = $operationLabel
    profileSketchName = $profileSketchName
    profileIndex = $profileIndex
    pathSketchName = $pathSketchName
    pathEntityIndex = $pathEntityIndex
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function createInventorLoft(
  input: InventorLoftInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorLoftFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorLoftFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sections = $app.TransientObjects.CreateObjectCollection()
$sectionReferences = @()
$sectionProfileMode = if ([string]::IsNullOrWhiteSpace([string]$payload.sectionProfileMode)) { 'auto' } else { [string]$payload.sectionProfileMode }
$operationLabel = if ([string]::IsNullOrWhiteSpace($payload.operation)) { 'new_body' } else { [string]$payload.operation }
$effectiveSectionProfileMode = Resolve-LoftSectionProfileMode ([string]$sectionProfileMode) ([string]$operationLabel)

if (($null -ne $payload.sectionReferences) -and ($payload.sectionReferences.Count -gt 0)) {
  foreach ($reference in $payload.sectionReferences) {
    $sectionReferences += $reference
  }
} elseif (($null -ne $payload.sectionSketchNames) -and ($payload.sectionSketchNames.Count -gt 0)) {
  for ($i = 0; $i -lt $payload.sectionSketchNames.Count; $i++) {
    $profileIndex = 1

    if (($null -ne $payload.profileIndices) -and ($payload.profileIndices.Count -gt $i)) {
      $profileIndex = [int]$payload.profileIndices[$i]
    }

    $sectionReferences += [pscustomobject]@{
      sketchName = [string]$payload.sectionSketchNames[$i]
      sketchType = 'planar'
      profileIndex = $profileIndex
    }
  }
}

$sectionCount = [int]$sectionReferences.Count
$resolvedSectionSketchNames = @()
$resolvedSectionSketchTypes = @()
$resolvedSectionProfileIndices = @()
$guideRailSketchNames = @()
$guideRailProfileIndices = @()

if ($sectionCount -lt 2) {
  throw 'Debes indicar al menos dos secciones para el loft.'
}

for ($i = 0; $i -lt $sectionCount; $i++) {
  try {
    $resolvedReference = Resolve-LoftReference $componentDefinition $sectionReferences[$i] $effectiveSectionProfileMode
  } catch {
    throw "No pude resolver la seccion $($i + 1) del loft. $($_.Exception.Message)"
  }

  $sections.Add($resolvedReference.profile) | Out-Null
  $resolvedSectionSketchNames += [string]$resolvedReference.sketchName
  $resolvedSectionSketchTypes += [string]$resolvedReference.sketchType
  $resolvedSectionProfileIndices += [int]$resolvedReference.profileIndex
}

$loftDefinition = $componentDefinition.Features.LoftFeatures.CreateLoftDefinition(
  $sections,
  (Resolve-FeatureOperation $operationLabel)
)

if (($null -ne $payload.guideRails) -and ($payload.guideRails.Count -gt 0)) {
  for ($i = 0; $i -lt $payload.guideRails.Count; $i++) {
    $railReference = $payload.guideRails[$i]

    try {
      $resolvedRail = Resolve-LoftReference $componentDefinition $railReference 'surface'
    } catch {
      throw "No pude resolver el rail $($i + 1) del loft. $($_.Exception.Message)"
    }

    $null = $loftDefinition.LoftRails.Add($resolvedRail.profile)
    $guideRailSketchNames += [string]$resolvedRail.sketchName
    $guideRailProfileIndices += [int]$resolvedRail.profileIndex
  }
}

try {
  $feature = $componentDefinition.Features.LoftFeatures.Add($loftDefinition)
} catch {
  $sectionDiagnostics = @()
  for ($i = 0; $i -lt $resolvedSectionSketchNames.Count; $i++) {
    $sectionDiagnostics += "[$($i + 1)] $($resolvedSectionSketchNames[$i]) [$($resolvedSectionSketchTypes[$i])] profile=$($resolvedSectionProfileIndices[$i])"
  }

  $railDiagnostics = @()
  for ($i = 0; $i -lt $guideRailSketchNames.Count; $i++) {
    $railDiagnostics += "[$($i + 1)] $($guideRailSketchNames[$i]) profile=$($guideRailProfileIndices[$i])"
  }

  $hint = ''
  if ($effectiveSectionProfileMode -ne 'surface') {
    $hint = " Revisa que cada seccion sea cerrada y que no mezcle multiples loops ambiguos; si la intencion es una solevacion de superficie usa operation='surface'."
  } else {
    $hint = " Revisa que las secciones y rails se crucen en orden consistente y que los rails intersecten todas las secciones."
  }

  throw "No pude crear la solevacion. $($_.Exception.Message) Operacion=$operationLabel, sectionProfileMode=$effectiveSectionProfileMode. Secciones: $($sectionDiagnostics -join '; '). Rails: $($railDiagnostics -join '; ').$hint"
}

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    operation = $operationLabel
    sectionCount = $sectionCount
    sectionSketchNames = $resolvedSectionSketchNames
    sectionSketchTypes = $resolvedSectionSketchTypes
    sectionProfileIndices = $resolvedSectionProfileIndices
    guideRailCount = $guideRailSketchNames.Count
    guideRailSketchNames = $guideRailSketchNames
    guideRailProfileIndices = $guideRailProfileIndices
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function editInventorLoftFeature(
  input: InventorLoftEditInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorLoftFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorLoftFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$feature = Resolve-LoftFeatureByName $componentDefinition ([string]$payload.featureName)
$sectionReferences = @()
$sectionProfileMode = if ([string]::IsNullOrWhiteSpace([string]$payload.sectionProfileMode)) { 'auto' } else { [string]$payload.sectionProfileMode }

if (($null -ne $payload.sectionReferences) -and ($payload.sectionReferences.Count -gt 0)) {
  foreach ($reference in $payload.sectionReferences) {
    $sectionReferences += $reference
  }
} elseif (($null -ne $payload.sectionSketchNames) -and ($payload.sectionSketchNames.Count -gt 0)) {
  for ($i = 0; $i -lt $payload.sectionSketchNames.Count; $i++) {
    $profileIndex = 1

    if (($null -ne $payload.profileIndices) -and ($payload.profileIndices.Count -gt $i)) {
      $profileIndex = [int]$payload.profileIndices[$i]
    }

    $sectionReferences += [pscustomobject]@{
      sketchName = [string]$payload.sectionSketchNames[$i]
      sketchType = 'planar'
      profileIndex = $profileIndex
    }
  }
}

$sectionCount = [int]$sectionReferences.Count

if ($sectionCount -lt 2) {
  throw 'Debes indicar al menos dos secciones para el loft.'
}

$sections = $app.TransientObjects.CreateObjectCollection()
$resolvedSectionSketchNames = @()
$resolvedSectionSketchTypes = @()
$resolvedSectionProfileIndices = @()
$guideRailSketchNames = @()
$guideRailProfileIndices = @()
$operationLabel = if ([string]::IsNullOrWhiteSpace($payload.operation)) {
  Convert-FeatureOperationLabel $feature.Operation
} else {
  [string]$payload.operation
}
$effectiveSectionProfileMode = Resolve-LoftSectionProfileMode ([string]$sectionProfileMode) ([string]$operationLabel)

for ($i = 0; $i -lt $sectionCount; $i++) {
  try {
    $resolvedReference = Resolve-LoftReference $componentDefinition $sectionReferences[$i] $effectiveSectionProfileMode
  } catch {
    throw "No pude resolver la seccion $($i + 1) del loft. $($_.Exception.Message)"
  }

  $sections.Add($resolvedReference.profile) | Out-Null
  $resolvedSectionSketchNames += [string]$resolvedReference.sketchName
  $resolvedSectionSketchTypes += [string]$resolvedReference.sketchType
  $resolvedSectionProfileIndices += [int]$resolvedReference.profileIndex
}
$definition = $componentDefinition.Features.LoftFeatures.CreateLoftDefinition(
  $sections,
  (Resolve-FeatureOperation $operationLabel)
)

if (($null -ne $payload.guideRails) -and ($payload.guideRails.Count -gt 0)) {
  for ($i = 0; $i -lt $payload.guideRails.Count; $i++) {
    $railReference = $payload.guideRails[$i]

    try {
      $resolvedRail = Resolve-LoftReference $componentDefinition $railReference 'surface'
    } catch {
      throw "No pude resolver el rail $($i + 1) del loft. $($_.Exception.Message)"
    }

    $null = $definition.LoftRails.Add($resolvedRail.profile)
    $guideRailSketchNames += [string]$resolvedRail.sketchName
    $guideRailProfileIndices += [int]$resolvedRail.profileIndex
  }
}

try {
  $feature.Definition = $definition
} catch {
  $sectionDiagnostics = @()
  for ($i = 0; $i -lt $resolvedSectionSketchNames.Count; $i++) {
    $sectionDiagnostics += "[$($i + 1)] $($resolvedSectionSketchNames[$i]) [$($resolvedSectionSketchTypes[$i])] profile=$($resolvedSectionProfileIndices[$i])"
  }

  $railDiagnostics = @()
  for ($i = 0; $i -lt $guideRailSketchNames.Count; $i++) {
    $railDiagnostics += "[$($i + 1)] $($guideRailSketchNames[$i]) profile=$($guideRailProfileIndices[$i])"
  }

  $hint = ''
  if ($effectiveSectionProfileMode -ne 'surface') {
    $hint = " Revisa que cada seccion sea cerrada y que no mezcle multiples loops ambiguos; si la intencion es una solevacion de superficie usa operation='surface'."
  } else {
    $hint = " Revisa que las secciones y rails se crucen en orden consistente y que los rails intersecten todas las secciones."
  }

  throw "No pude editar la solevacion. $($_.Exception.Message) Operacion=$operationLabel, sectionProfileMode=$effectiveSectionProfileMode. Secciones: $($sectionDiagnostics -join '; '). Rails: $($railDiagnostics -join '; ').$hint"
}
$effectiveOperationLabel = Convert-FeatureOperationLabel $feature.Operation

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    operation = $effectiveOperationLabel
    sectionCount = $resolvedSectionSketchNames.Count
    sectionSketchNames = $resolvedSectionSketchNames
    sectionSketchTypes = $resolvedSectionSketchTypes
    sectionProfileIndices = $resolvedSectionProfileIndices
    guideRailCount = $guideRailSketchNames.Count
    guideRailSketchNames = $guideRailSketchNames
    guideRailProfileIndices = $guideRailProfileIndices
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function createInventorRib(
  input: InventorRibInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorRibFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorRibFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)
$entities = New-SketchEntityCollection $app $sketch $payload.entities
$isRib = if ($null -eq $payload.isRib) { $true } else { [bool]$payload.isRib }
$directionReversed = if ($null -eq $payload.directionReversed) { $false } else { [bool]$payload.directionReversed }
$thicknessDirectionLabel = if ([string]::IsNullOrWhiteSpace($payload.thicknessDirection)) { 'symmetric' } else { [string]$payload.thicknessDirection }
$extentTypeLabel = if ([string]::IsNullOrWhiteSpace($payload.extentType)) { 'to_next' } else { [string]$payload.extentType }
$thicknessPlaneLabel = if ([string]::IsNullOrWhiteSpace($payload.thicknessPlane)) { 'sketch' } else { [string]$payload.thicknessPlane }
$definition = $componentDefinition.Features.RibFeatures.CreateDefinition(
  $entities,
  $isRib,
  $directionReversed,
  [string]$payload.thicknessExpression
)
$definition.ThicknessDirection = (Resolve-RibThicknessDirection $thicknessDirectionLabel)
$definition.ExtendProfile = if ($null -eq $payload.extendProfile) { $true } else { [bool]$payload.extendProfile }
$definition.SetThicknessPlane((Resolve-RibThicknessPlane $thicknessPlaneLabel), $null)

if ($extentTypeLabel -eq 'finite') {
  if ([string]::IsNullOrWhiteSpace($payload.extentDistanceExpression)) {
    throw 'Debes indicar extentDistanceExpression cuando extentType es finite.'
  }

  $definition.SetFiniteExtent([string]$payload.extentDistanceExpression)
} else {
  $definition.SetToNextExtent()
}

$feature = $componentDefinition.Features.RibFeatures.Add($definition)

if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$effectiveDefinition = $feature.Definition
$effectiveExtentType = if ($extentTypeLabel -eq 'finite') { 'finite' } else { 'to_next' }
$effectiveExtentDistance = if ($effectiveExtentType -eq 'finite') {
  try { [string]$effectiveDefinition.ExtentDistance.Expression } catch { [string]$payload.extentDistanceExpression }
} else {
  $null
}
$effectiveThicknessPlane = if ([int]$effectiveDefinition.GetThicknessPlane() -eq [int][Inventor.RibThicknessPlaneEnum]::kRibThicknessAtRoot) {
  'root'
} else {
  'sketch'
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = [ordered]@{
    name = [string]$feature.Name
    sketchName = [string]$sketch.Name
    entityCount = [int]$entities.Count
    thickness = [string]$effectiveDefinition.Thickness.Expression
    isRib = [bool]$effectiveDefinition.IsRib
    directionReversed = [bool]$effectiveDefinition.DirectionReversed
    thicknessDirection = (Convert-RibThicknessDirectionLabel $effectiveDefinition.ThicknessDirection)
    extentType = $effectiveExtentType
    extentDistance = $effectiveExtentDistance
    extendProfile = [bool]$effectiveDefinition.ExtendProfile
    thicknessPlane = $effectiveThicknessPlane
    bodyCount = [int]$componentDefinition.SurfaceBodies.Count
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function createInventorSlot(
  input: InventorSlotCreateInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; feature: InventorSlotFeatureSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; feature: InventorSlotFeatureSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-PartDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$componentDefinition = $doc.ComponentDefinition
$sketch = Resolve-PlanarSketch $componentDefinition ([string]$payload.sketchName)

if ($null -eq $payload.centerPointIndices -or $payload.centerPointIndices.Count -lt 1) {
  throw 'Debes indicar al menos un centerPointIndices para crear el slot.'
}

$centerPoints = $app.TransientObjects.CreateObjectCollection()
foreach ($pointIndexValue in $payload.centerPointIndices) {
  $pointIndex = [int]$pointIndexValue
  if ($pointIndex -lt 1 -or $pointIndex -gt $sketch.SketchPoints.Count) {
    throw "El point index $pointIndex no existe en el sketch '$([string]$sketch.Name)'."
  }

  $centerPoints.Add($sketch.SketchPoints.Item($pointIndex)) | Out-Null
}

$directionTypeLabel = if ([string]::IsNullOrWhiteSpace($payload.directionType)) { 'horizontal' } else { [string]$payload.directionType }
$directionType = Resolve-DirectionType $directionTypeLabel
$directionEntity = $null
if ($directionTypeLabel -eq 'custom') {
  if ($null -eq $payload.directionEntity) {
    throw 'Debes indicar directionEntity cuando directionType es custom.'
  }

  $directionEntity = Resolve-SketchEntityReference $sketch $payload.directionEntity
}
$rotationValue = if ([string]::IsNullOrWhiteSpace($payload.rotationExpression)) { $null } else { [string]$payload.rotationExpression }
$flipRotation = if ($null -eq $payload.flipRotation) { $false } else { [bool]$payload.flipRotation }

$placementDefinition = $componentDefinition.Features.SlotFeatures.CreateSketchPlacementDefinition(
  $centerPoints,
  $directionType,
  $directionEntity,
  $rotationValue,
  $flipRotation
)

$filletTypeLabel = if ([string]::IsNullOrWhiteSpace($payload.filletType)) { 'fillets' } else { [string]$payload.filletType }
$seatTypeLabel = if ([string]::IsNullOrWhiteSpace($payload.seatType)) { 'none' } else { [string]$payload.seatType }
$definition = $componentDefinition.Features.SlotFeatures.CreateSlotDefinition(
  $placementDefinition,
  (Resolve-SlotFilletType $filletTypeLabel),
  [string]$payload.widthExpression,
  [string]$payload.lengthExpression,
  (Resolve-SeatType $seatTypeLabel),
  $null
)
$definition.CenterMarksType = Resolve-SlotCenterMarksType ([string]$payload.centerMarksType)

switch ($seatTypeLabel.ToLowerInvariant()) {
  'counterbore' {
    if ([string]::IsNullOrWhiteSpace($payload.counterboreWidthExpression) -or [string]::IsNullOrWhiteSpace($payload.counterboreDepthExpression)) {
      throw 'Debes indicar counterboreWidthExpression y counterboreDepthExpression para seatType counterbore.'
    }

    $definition.SetToCounterboreSeat([string]$payload.counterboreWidthExpression, [string]$payload.counterboreDepthExpression)
  }
  'countersink' {
    if ([string]::IsNullOrWhiteSpace($payload.countersinkWidthExpression) -or [string]::IsNullOrWhiteSpace($payload.countersinkAngleExpression)) {
      throw 'Debes indicar countersinkWidthExpression y countersinkAngleExpression para seatType countersink.'
    }

    $definition.SetToCountersinkSeat([string]$payload.countersinkWidthExpression, [string]$payload.countersinkAngleExpression)
  }
  'spotface' {
    if ([string]::IsNullOrWhiteSpace($payload.spotfaceWidthExpression) -or [string]::IsNullOrWhiteSpace($payload.spotfaceDepthExpression)) {
      throw 'Debes indicar spotfaceWidthExpression y spotfaceDepthExpression para seatType spotface.'
    }

    $definition.SetToSpotfaceSeat([string]$payload.spotfaceWidthExpression, [string]$payload.spotfaceDepthExpression)
  }
  default {
    $definition.SetToNoneSeat()
  }
}

$extentTypeLabel = if ([string]::IsNullOrWhiteSpace($payload.extentType)) { 'through_all' } else { [string]$payload.extentType }
$directionLabel = if ([string]::IsNullOrWhiteSpace($payload.direction)) { 'positive' } else { [string]$payload.direction }
if ($extentTypeLabel -eq 'distance') {
  if ([string]::IsNullOrWhiteSpace($payload.distanceExpression)) {
    throw 'Debes indicar distanceExpression cuando extentType es distance.'
  }

  $endMillType = if ([string]::Equals([string]$payload.endMillType, 'angled', [System.StringComparison]::OrdinalIgnoreCase)) {
    [Inventor.SlotEndMillTypeEnum]::kAngledEndMillType
  } else {
    [Inventor.SlotEndMillTypeEnum]::kFlatEndMillType
  }

  $bottomTipAngle = if ([string]::IsNullOrWhiteSpace($payload.bottomTipAngleExpression)) { $null } else { [string]$payload.bottomTipAngleExpression }
  $definition.SetDistanceExtent([string]$payload.distanceExpression, (Resolve-ExtentDirection $directionLabel), $endMillType, $bottomTipAngle)
} else {
  $definition.SetThroughAllExtent((Resolve-ExtentDirection $directionLabel))
}

$feature = $componentDefinition.Features.SlotFeatures.Add($definition)
if (-not [string]::IsNullOrWhiteSpace($payload.featureName)) {
  $feature.Name = [string]$payload.featureName
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  feature = Get-SlotFeatureSummary $feature
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 14 -Compress))
`, 180000);
}

export async function listInventorOccurrenceFaces(
  occurrenceName: string,
  bodyIndex = 1,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    occurrenceName: string;
    bodyIndex: number;
    faces: InventorOccurrenceFaceSummary[];
  }>
> {
  const payload = JSON.stringify({ occurrenceName, bodyIndex });

  return runInventorJson<{
    document: InventorDocumentSummary;
    occurrenceName: string;
    bodyIndex: number;
    faces: InventorOccurrenceFaceSummary[];
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$occurrence = Get-OccurrenceRequired $doc.ComponentDefinition ([string]$payload.occurrenceName)
$bodyIndex = [int]$payload.bodyIndex

if ($occurrence.SurfaceBodies.Count -lt $bodyIndex) {
  throw "La ocurrencia '$($payload.occurrenceName)' no tiene el body index $bodyIndex."
}

$body = $occurrence.SurfaceBodies.Item($bodyIndex)
$faces = @()

for ($i = 1; $i -le $body.Faces.Count; $i++) {
  $faces += Get-FaceSummary ($body.Faces.Item($i)) $i
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  occurrenceName = [string]$payload.occurrenceName
  bodyIndex = $bodyIndex
  faces = $faces
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function listInventorOccurrenceEdges(
  occurrenceName: string,
  bodyIndex = 1,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    occurrenceName: string;
    bodyIndex: number;
    edges: InventorBodyEdgeSummary[];
  }>
> {
  const payload = JSON.stringify({ occurrenceName, bodyIndex });

  return runInventorJson<{
    document: InventorDocumentSummary;
    occurrenceName: string;
    bodyIndex: number;
    edges: InventorBodyEdgeSummary[];
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$occurrence = Get-OccurrenceRequired $doc.ComponentDefinition ([string]$payload.occurrenceName)
$bodyIndex = [int]$payload.bodyIndex

if ($occurrence.SurfaceBodies.Count -lt $bodyIndex) {
  throw "La ocurrencia '$($payload.occurrenceName)' no tiene el body index $bodyIndex."
}

$body = $occurrence.SurfaceBodies.Item($bodyIndex)
$edges = @()

for ($i = 1; $i -le $body.Edges.Count; $i++) {
  $edge = $body.Edges.Item($i)
  $edges += [ordered]@{
    index = $i
    geometryType = [int]$edge.GeometryType
    geometryTypeName = Convert-CurveTypeName $edge.GeometryType
    startPointCm = @(
      [double]$edge.StartVertex.Point.X,
      [double]$edge.StartVertex.Point.Y,
      [double]$edge.StartVertex.Point.Z
    )
    endPointCm = @(
      [double]$edge.StopVertex.Point.X,
      [double]$edge.StopVertex.Point.Y,
      [double]$edge.StopVertex.Point.Z
    )
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  occurrenceName = [string]$payload.occurrenceName
  bodyIndex = $bodyIndex
  edges = $edges
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function addInventorInsertConstraint(
  input: InventorInsertConstraintInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; constraint: InventorInsertConstraintSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; constraint: InventorInsertConstraintSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$assemblyDefinition = $doc.ComponentDefinition
$bodyIndexOne = if ($null -eq $payload.bodyIndexOne) { 1 } else { [int]$payload.bodyIndexOne }
$bodyIndexTwo = if ($null -eq $payload.bodyIndexTwo) { 1 } else { [int]$payload.bodyIndexTwo }
$edgeOne = Get-OccurrenceEdgeRequired $assemblyDefinition ([string]$payload.occurrenceOne) $bodyIndexOne ([int]$payload.edgeIndexOne)
$edgeTwo = Get-OccurrenceEdgeRequired $assemblyDefinition ([string]$payload.occurrenceTwo) $bodyIndexTwo ([int]$payload.edgeIndexTwo)
$offset = if ([string]::IsNullOrWhiteSpace($payload.offsetExpression)) { '0 mm' } else { [string]$payload.offsetExpression }
$axesOpposed = if ($null -eq $payload.axesOpposed) { $false } else { [bool]$payload.axesOpposed }

$edgeOneType = [System.Enum]::GetName([Inventor.CurveTypeEnum], [int]$edgeOne.GeometryType)
$edgeTwoType = [System.Enum]::GetName([Inventor.CurveTypeEnum], [int]$edgeTwo.GeometryType)

if ($edgeOneType -ne 'kCircleCurve' -and $edgeOneType -ne 'kCircularArcCurve') {
  throw "El edge index $([int]$payload.edgeIndexOne) de '$([string]$payload.occurrenceOne)' no es circular."
}

if ($edgeTwoType -ne 'kCircleCurve' -and $edgeTwoType -ne 'kCircularArcCurve') {
  throw "El edge index $([int]$payload.edgeIndexTwo) de '$([string]$payload.occurrenceTwo)' no es circular."
}

$constraint = $assemblyDefinition.Constraints.AddInsertConstraint($edgeOne, $edgeTwo, $axesOpposed, $offset)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  constraint = [ordered]@{
    name = [string]$constraint.Name
    constraintType = 'insert'
    occurrenceOne = [string]$payload.occurrenceOne
    bodyIndexOne = $bodyIndexOne
    edgeIndexOne = [int]$payload.edgeIndexOne
    occurrenceTwo = [string]$payload.occurrenceTwo
    bodyIndexTwo = $bodyIndexTwo
    edgeIndexTwo = [int]$payload.edgeIndexTwo
    offset = $offset
    axesOpposed = $axesOpposed
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function addInventorAngleConstraint(
  input: InventorAngleConstraintInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; constraint: InventorAngleConstraintSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; constraint: InventorAngleConstraintSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$assemblyDefinition = $doc.ComponentDefinition
$bodyIndexOne = if ($null -eq $payload.bodyIndexOne) { 1 } else { [int]$payload.bodyIndexOne }
$bodyIndexTwo = if ($null -eq $payload.bodyIndexTwo) { 1 } else { [int]$payload.bodyIndexTwo }
$faceOne = Get-OccurrenceFaceRequired $assemblyDefinition ([string]$payload.occurrenceOne) $bodyIndexOne ([int]$payload.faceIndexOne)
$faceTwo = Get-OccurrenceFaceRequired $assemblyDefinition ([string]$payload.occurrenceTwo) $bodyIndexTwo ([int]$payload.faceIndexTwo)
$angle = [string]$payload.angleExpression
$solutionTypeLabel = if ([string]::IsNullOrWhiteSpace($payload.solutionType)) { 'directed' } else { [string]$payload.solutionType }

switch ($solutionTypeLabel) {
  'directed' {
    $solutionType = [Inventor.AngleConstraintSolutionTypeEnum]::kDirectedSolution
  }
  'undirected' {
    $solutionType = [Inventor.AngleConstraintSolutionTypeEnum]::kUndirectedSolution
  }
  default {
    throw "Solution type no soportado: $solutionTypeLabel"
  }
}

$constraint = $assemblyDefinition.Constraints.AddAngleConstraint($faceOne, $faceTwo, $angle, $solutionType)
$resolvedSolutionType = Convert-AngleConstraintSolutionTypeLabel $constraint.SolutionType

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  constraint = [ordered]@{
    name = [string]$constraint.Name
    constraintType = 'angle'
    occurrenceOne = [string]$payload.occurrenceOne
    bodyIndexOne = $bodyIndexOne
    faceIndexOne = [int]$payload.faceIndexOne
    occurrenceTwo = [string]$payload.occurrenceTwo
    bodyIndexTwo = $bodyIndexTwo
    faceIndexTwo = [int]$payload.faceIndexTwo
    angle = [string]$constraint.Angle.Expression
    solutionType = if ([string]::IsNullOrWhiteSpace($resolvedSolutionType)) { $solutionTypeLabel } else { $resolvedSolutionType }
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function addInventorTangentConstraint(
  input: InventorTangentConstraintInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; constraint: InventorTangentConstraintSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; constraint: InventorTangentConstraintSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$assemblyDefinition = $doc.ComponentDefinition
$entityOneType = if ([string]::IsNullOrWhiteSpace($payload.entityOneType)) { 'face' } else { [string]$payload.entityOneType }
$bodyIndexOne = if ($null -eq $payload.bodyIndexOne) { 1 } else { [int]$payload.bodyIndexOne }
$bodyIndexTwo = if ($null -eq $payload.bodyIndexTwo) { 1 } else { [int]$payload.bodyIndexTwo }

switch ($entityOneType) {
  'face' {
    $entityOne = Get-OccurrenceFaceRequired $assemblyDefinition ([string]$payload.occurrenceOne) $bodyIndexOne ([int]$payload.entityOneIndex)
  }
  'edge' {
    $entityOne = Get-OccurrenceEdgeRequired $assemblyDefinition ([string]$payload.occurrenceOne) $bodyIndexOne ([int]$payload.entityOneIndex)
  }
  default {
    throw "EntityOne type no soportado: $entityOneType"
  }
}

$edgeTwo = Get-OccurrenceEdgeRequired $assemblyDefinition ([string]$payload.occurrenceTwo) $bodyIndexTwo ([int]$payload.edgeIndexTwo)
$edgeTwoType = [System.Enum]::GetName([Inventor.CurveTypeEnum], [int]$edgeTwo.GeometryType)

if ($edgeTwoType -ne 'kCircleCurve' -and $edgeTwoType -ne 'kCircularArcCurve') {
  throw "El edge index $([int]$payload.edgeIndexTwo) de '$([string]$payload.occurrenceTwo)' no es circular."
}

$insideTangency = if ($null -eq $payload.insideTangency) { $false } else { [bool]$payload.insideTangency }
$offset = if ([string]::IsNullOrWhiteSpace($payload.offsetExpression)) { '0 mm' } else { [string]$payload.offsetExpression }
$constraint = $assemblyDefinition.Constraints.AddTangentConstraint($entityOne, $edgeTwo, $insideTangency, $offset)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  constraint = [ordered]@{
    name = [string]$constraint.Name
    constraintType = 'tangent'
    entityOneType = $entityOneType
    occurrenceOne = [string]$payload.occurrenceOne
    bodyIndexOne = $bodyIndexOne
    entityOneIndex = [int]$payload.entityOneIndex
    occurrenceTwo = [string]$payload.occurrenceTwo
    bodyIndexTwo = $bodyIndexTwo
    edgeIndexTwo = [int]$payload.edgeIndexTwo
    insideTangency = [bool]$constraint.InsideTangency
    offset = [string]$constraint.Offset.Expression
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function addInventorFaceConstraint(
  input: InventorFaceConstraintInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; constraint: InventorConstraintSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; constraint: InventorConstraintSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-AssemblyDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$assemblyDefinition = $doc.ComponentDefinition
$bodyIndexOne = if ($null -eq $payload.bodyIndexOne) { 1 } else { [int]$payload.bodyIndexOne }
$bodyIndexTwo = if ($null -eq $payload.bodyIndexTwo) { 1 } else { [int]$payload.bodyIndexTwo }
$faceOne = Get-OccurrenceFaceRequired $assemblyDefinition ([string]$payload.occurrenceOne) $bodyIndexOne ([int]$payload.faceIndexOne)
$faceTwo = Get-OccurrenceFaceRequired $assemblyDefinition ([string]$payload.occurrenceTwo) $bodyIndexTwo ([int]$payload.faceIndexTwo)
$offset = if ([string]::IsNullOrWhiteSpace($payload.offsetExpression)) { '0 mm' } else { [string]$payload.offsetExpression }
$constraintType = [string]$payload.constraintType

switch ($constraintType) {
  'mate' {
    $constraint = $assemblyDefinition.Constraints.AddMateConstraint($faceOne, $faceTwo, $offset)
  }
  'flush' {
    $constraint = $assemblyDefinition.Constraints.AddFlushConstraint($faceOne, $faceTwo, $offset)
  }
  default {
    throw "Constraint type no soportado: $constraintType"
  }
}

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  constraint = [ordered]@{
    name = [string]$constraint.Name
    constraintType = $constraintType
    occurrenceOne = [string]$payload.occurrenceOne
    faceIndexOne = [int]$payload.faceIndexOne
    occurrenceTwo = [string]$payload.occurrenceTwo
    faceIndexTwo = [int]$payload.faceIndexTwo
    offset = $offset
  }
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}

export async function createInventorProjectedView(
  input: InventorProjectedViewInput,
): Promise<
  InventorCommandResult<{
    drawingDocument: InventorDocumentSummary;
    view: {
      name: string;
      scaleString: string;
      positionCm: [number, number];
      style: InventorDrawingViewStyle;
      parentViewName: string;
    };
    savedDrawingPath: string | null;
  }>
> {
  const normalizedInput = {
    ...input,
    drawingPath: input.drawingPath ? resolveUserPath(input.drawingPath) : undefined,
  };
  const payload = JSON.stringify(normalizedInput);

  return runInventorJson<{
    drawingDocument: InventorDocumentSummary;
    view: {
      name: string;
      scaleString: string;
      positionCm: [number, number];
      style: InventorDrawingViewStyle;
      parentViewName: string;
    };
    savedDrawingPath: string | null;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-DrawingDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$sheet = $doc.ActiveSheet
$parentView = Get-DrawingViewRequired $sheet ([string]$payload.parentViewName)

$position = if ($null -eq $payload.position) { @(250, 150) } else { $payload.position }
$positionUnits = if ([string]::IsNullOrWhiteSpace($payload.positionUnits)) { 'mm' } else { [string]$payload.positionUnits }
$style = if ([string]::IsNullOrWhiteSpace($payload.style)) { 'from_base' } else { [string]$payload.style }
$point = Convert-Point2dToCm $app $position $positionUnits
$view = $sheet.DrawingViews.AddProjectedView($parentView, $point, (Resolve-DrawingViewStyle $style))
$savedDrawingPath = $null

if (-not [string]::IsNullOrWhiteSpace($payload.drawingPath)) {
  $targetPath = [string]$payload.drawingPath
  $directory = Split-Path -Path $targetPath -Parent

  if (-not [string]::IsNullOrWhiteSpace($directory)) {
    New-Item -ItemType Directory -Force -Path $directory | Out-Null
  }

  $doc.SaveAs($targetPath, $false)
  $savedDrawingPath = $targetPath
}

$doc.Activate()

$result = [ordered]@{
  drawingDocument = Get-DocumentSummary $doc
  view = [ordered]@{
    name = [string]$view.Name
    scaleString = [string]$view.ScaleString
    positionCm = @([double]$point.X, [double]$point.Y)
    style = $style
    parentViewName = [string]$payload.parentViewName
  }
  savedDrawingPath = $savedDrawingPath
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 180000);
}

export async function addInventorHoleTable(
  input: InventorHoleTableInput,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; holeTable: InventorHoleTableSummary }>> {
  const payload = JSON.stringify(input);

  return runInventorJson<{ document: InventorDocumentSummary; holeTable: InventorHoleTableSummary }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-DrawingDocumentRequired $app
$payload = ConvertFrom-Json @'
${payload}
'@
$sheet = $doc.ActiveSheet
$view = Get-DrawingViewRequired $sheet ([string]$payload.viewName)
$units = if ([string]::IsNullOrWhiteSpace($payload.positionUnits)) { 'mm' } else { [string]$payload.positionUnits }
$placementPoint = Convert-Point2dToCm $app $payload.placementPoint $units
$style = Resolve-HoleTableStyle $doc.StylesManager (Get-NullableString $payload.styleName)
$includeDrilledHoleFeatures = if ($null -eq $payload.includeDrilledHoleFeatures) { $true } else { [bool]$payload.includeDrilledHoleFeatures }
$includeCounterBoreHoleFeatures = if ($null -eq $payload.includeCounterBoreHoleFeatures) { $true } else { [bool]$payload.includeCounterBoreHoleFeatures }
$includeCounterSinkHoleFeatures = if ($null -eq $payload.includeCounterSinkHoleFeatures) { $true } else { [bool]$payload.includeCounterSinkHoleFeatures }
$includeThreadedHoleFeatures = if ($null -eq $payload.includeThreadedHoleFeatures) { $true } else { [bool]$payload.includeThreadedHoleFeatures }
$includeCircularCuts = if ($null -eq $payload.includeCircularCuts) { $true } else { [bool]$payload.includeCircularCuts }
$includeCentermarks = if ($null -eq $payload.includeCentermarks) { $false } else { [bool]$payload.includeCentermarks }
$includeRecoveredPunchCenters = if ($null -eq $payload.includeRecoveredPunchCenters) { $false } else { [bool]$payload.includeRecoveredPunchCenters }

try {
  $holeTable = $sheet.HoleTables.AddByFeatureType(
    $view,
    $placementPoint,
    $includeDrilledHoleFeatures,
    $includeCounterBoreHoleFeatures,
    $includeCounterSinkHoleFeatures,
    $includeThreadedHoleFeatures,
    $includeCircularCuts,
    $includeCentermarks,
    $includeRecoveredPunchCenters,
    $style,
    $null
  )
} catch {
  throw 'Inventor no pudo crear la hole table. Verifica que la drawing view muestre agujeros o slots anotables en esa orientacion y que el estilo activo soporte los features esperados.'
}

if (-not [string]::IsNullOrWhiteSpace($payload.title)) {
  $holeTable.Title = [string]$payload.title
}
if ($null -ne $payload.showTitle) {
  $holeTable.ShowTitle = [bool]$payload.showTitle
}
$holeTable.IncludeDrilledHoleFeatures = $includeDrilledHoleFeatures
$holeTable.IncludeCounterBoreHoleFeatures = $includeCounterBoreHoleFeatures
$holeTable.IncludeCounterSinkHoleFeatures = $includeCounterSinkHoleFeatures
$holeTable.IncludeThreadedHoleFeatures = $includeThreadedHoleFeatures
$holeTable.IncludeCircularCuts = $includeCircularCuts
$holeTable.IncludeCentermarks = $includeCentermarks
$holeTable.IncludeRecoveredPunchCenters = $includeRecoveredPunchCenters

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  holeTable = Get-HoleTableSummary $holeTable
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 14 -Compress))
`, 180000);
}

export async function createInventorDrawingBaseView(
  input: InventorDrawingBaseViewInput,
): Promise<
  InventorCommandResult<{
    drawingDocument: InventorDocumentSummary;
    modelDocument: InventorDocumentSummary;
    view: {
      name: string;
      scale: number;
      scaleString: string;
      positionCm: [number, number];
      orientation: InventorDrawingViewOrientation;
      style: InventorDrawingViewStyle;
    };
    savedDrawingPath: string | null;
  }>
> {
  const normalizedInput = {
    ...input,
    modelPath: input.modelPath ? resolveUserPath(input.modelPath) : undefined,
    drawingPath: input.drawingPath ? resolveUserPath(input.drawingPath) : undefined,
  };

  const payload = JSON.stringify(normalizedInput);

  return runInventorJson<{
    drawingDocument: InventorDocumentSummary;
    modelDocument: InventorDocumentSummary;
    view: {
      name: string;
      scale: number;
      scaleString: string;
      positionCm: [number, number];
      orientation: InventorDrawingViewOrientation;
      style: InventorDrawingViewStyle;
    };
    savedDrawingPath: string | null;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$payload = ConvertFrom-Json @'
${payload}
'@
$modelDoc = $null

if (-not [string]::IsNullOrWhiteSpace($payload.modelPath)) {
  if (-not (Test-Path -LiteralPath ([string]$payload.modelPath))) {
    throw "No existe el modelo: $($payload.modelPath)"
  }

  $modelDoc = Get-OpenDocumentByPath $app ([string]$payload.modelPath)
  if ($null -eq $modelDoc) {
    $modelDoc = $app.Documents.Open([string]$payload.modelPath, $true)
  }
} else {
  $activeDoc = Get-ActiveDocumentRequired $app

  if (([int]$activeDoc.DocumentType -ne 12290) -and ([int]$activeDoc.DocumentType -ne 12291)) {
    throw 'Debes indicar modelPath o dejar activo un documento de pieza/ensamblaje guardado.'
  }

  if ([string]::IsNullOrWhiteSpace($activeDoc.FullFileName)) {
    throw 'El documento de modelo activo debe estar guardado antes de crear una vista base.'
  }

  $modelDoc = $activeDoc
}

$drawingDoc = if (($app.Documents.Count -gt 0) -and ([int]$app.ActiveDocument.DocumentType -eq 12292)) {
  $app.ActiveDocument
} else {
  $app.Documents.Add([int][Inventor.DocumentTypeEnum]::kDrawingDocumentObject)
}

$sheet = $drawingDoc.ActiveSheet
$position = if ($null -eq $payload.position) { @(200, 150) } else { $payload.position }
$positionUnits = if ([string]::IsNullOrWhiteSpace($payload.positionUnits)) { 'mm' } else { [string]$payload.positionUnits }
$point = Convert-Point2dToCm $app $position $positionUnits
$scale = if ($null -eq $payload.scale) { 1.0 } else { [double]$payload.scale }
$orientation = if ([string]::IsNullOrWhiteSpace($payload.orientation)) { 'front' } else { [string]$payload.orientation }
$style = if ([string]::IsNullOrWhiteSpace($payload.style)) { 'hidden_line_removed' } else { [string]$payload.style }
$view = $sheet.DrawingViews.AddBaseView(
  $modelDoc,
  $point,
  $scale,
  (Resolve-ViewOrientation $orientation),
  (Resolve-DrawingViewStyle $style)
)

$savedDrawingPath = $null
if (-not [string]::IsNullOrWhiteSpace($payload.drawingPath)) {
  $targetPath = [string]$payload.drawingPath
  $directory = Split-Path -Path $targetPath -Parent

  if (-not [string]::IsNullOrWhiteSpace($directory)) {
    New-Item -ItemType Directory -Force -Path $directory | Out-Null
  }

  $drawingDoc.SaveAs($targetPath, $false)
  $savedDrawingPath = $targetPath
}

$drawingDoc.Activate()

$result = [ordered]@{
  drawingDocument = Get-DocumentSummary $drawingDoc
  modelDocument = Get-DocumentSummary $modelDoc
  view = [ordered]@{
    name = [string]$view.Name
    scale = [double]$scale
    scaleString = [string]$view.ScaleString
    positionCm = @([double]$point.X, [double]$point.Y)
    orientation = $orientation
    style = $style
  }
  savedDrawingPath = $savedDrawingPath
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 12 -Compress))
`, 240000);
}

export async function exportInventorActiveDocument(
  format: InventorExportFormat,
  outputPath: string,
): Promise<
  InventorCommandResult<{
    document: InventorDocumentSummary;
    format: InventorExportFormat;
    exportedPath: string;
  }>
> {
  const resolvedOutputPath = resolveUserPath(outputPath).replace(/\\/g, "\\\\");

  return runInventorJson<{
    document: InventorDocumentSummary;
    format: InventorExportFormat;
    exportedPath: string;
  }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-ActiveDocumentRequired $app
$format = "${format}"
$targetPath = "${resolvedOutputPath}"
$directory = Split-Path -Path $targetPath -Parent

if (-not [string]::IsNullOrWhiteSpace($directory)) {
  New-Item -ItemType Directory -Force -Path $directory | Out-Null
}

Assert-FormatCompatible $doc $format
$addin = Resolve-TranslatorAddIn $app $format

if (-not $addin.Activated) {
  $addin.Activate()
}

$context = $app.TransientObjects.CreateTranslationContext()
$context.Type = [Inventor.IOMechanismEnum]::kFileBrowseIOMechanism
$options = $app.TransientObjects.CreateNameValueMap()
$null = $addin.HasSaveCopyAsOptions($doc, $context, $options)
$data = $app.TransientObjects.CreateDataMedium()
$data.FileName = $targetPath
$addin.SaveCopyAs($doc, $context, $options, $data)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  format = $format
  exportedPath = $targetPath
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 240000);
}

export async function saveInventorActiveDocumentAs(
  outputPath: string,
): Promise<InventorCommandResult<{ document: InventorDocumentSummary; savedAs: string }>> {
  const resolvedPath = resolveUserPath(outputPath).replace(/\\/g, "\\\\");

  return runInventorJson<{ document: InventorDocumentSummary; savedAs: string }>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$doc = Get-ActiveDocumentRequired $app
$targetPath = "${resolvedPath}"
$directory = Split-Path -Path $targetPath -Parent

if (-not [string]::IsNullOrWhiteSpace($directory)) {
  New-Item -ItemType Directory -Force -Path $directory | Out-Null
}

$doc.SaveAs($targetPath, $false)

$result = [ordered]@{
  document = Get-DocumentSummary $doc
  savedAs = $targetPath
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`);
}

export async function closeInventorDocument(
  input: InventorCloseDocumentInput,
): Promise<InventorCommandResult<InventorCloseDocumentSummary>> {
  const payload = JSON.stringify({
    documentId: input.documentId ?? null,
    saveChanges: input.saveChanges ?? false,
  });

  return runInventorJson<InventorCloseDocumentSummary>(`
$connection = Connect-Inventor $false $true
$app = $connection.app
$payload = ConvertFrom-Json @'
${payload}
'@
$targetDocumentId = if ([string]::IsNullOrWhiteSpace($payload.documentId)) { $null } else { [string]$payload.documentId }
$saveChanges = if ($null -eq $payload.saveChanges) { $false } else { [bool]$payload.saveChanges }
$doc = if ($null -eq $targetDocumentId) { Get-ActiveDocumentRequired $app } else { Get-OpenDocumentById $app $targetDocumentId }

if ($null -eq $doc) {
  throw "No existe un documento abierto con documentId '$targetDocumentId'."
}

$summary = Get-DocumentSummary $doc
$hasSavedPath = -not [string]::IsNullOrWhiteSpace($doc.FullFileName)

if ((-not $saveChanges) -and $summary.dirty -and $hasSavedPath) {
  throw "El documento '$([string]$doc.DisplayName)' tiene cambios sin guardar. Usa saveChanges=true o guarda primero."
}

if ($saveChanges -and (-not $hasSavedPath) -and $summary.dirty) {
  throw "El documento '$([string]$doc.DisplayName)' no tiene ruta guardada. Usa Save As antes de cerrar con saveChanges=true."
}

$skipSave = (-not ($saveChanges -and $hasSavedPath))
$previousSilentOperation = [bool]$app.SilentOperation
try {
  $app.SilentOperation = $true
  $doc.Close([bool]$skipSave)
} finally {
  $app.SilentOperation = $previousSilentOperation
}
$activeDocument = if ($app.Documents.Count -gt 0) { Get-DocumentSummary $app.ActiveDocument } else { $null }

$result = [ordered]@{
  closedDocument = $summary
  saveChanges = ($saveChanges -and $hasSavedPath)
  remainingDocumentsCount = [int]$app.Documents.Count
  activeDocument = $activeDocument
}

Write-Output ('${JSON_MARKER}' + ($result | ConvertTo-Json -Depth 10 -Compress))
`, 180000);
}
