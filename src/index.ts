#!/usr/bin/env node
import "dotenv/config";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { getDefaultMultimodalModel, getMultimodalProvider } from "./openai.js";
import { activateInventorAddIn, addInventorAngleConstraint, addInventorEdgeChamfer, addInventorEdgeFillet, addInventorFaceConstraint, addInventorHoleTable, addInventorInsertConstraint, addInventorJoint, addInventorOccurrence, addInventorSketchAngularDimension, addInventorSketchCoincidentConstraint, addInventorSketchConcentricConstraint, addInventorSketchDimension, addInventorSketchEntities, addInventorSketchEqualLengthConstraint, addInventorSketchFillet, addInventorSketchGroundConstraint, addInventorSketchMidpointToArcConstraint, addInventorSketchPointConstraint, addInventorSketchEqualRadiusConstraint, addInventorSketchLineConstraint, addInventorSketchMidpointConstraint, addInventorSketchSmoothConstraint, addInventorSketchSymmetryConstraint, addInventorSketchTangentConstraint, addInventorTangentConstraint, attachInventorPointCloud, combineInventorBodies, circularPatternInventorFeatures, circularPatternInventorSketch, closeInventorDocument, completeInventor3dFinditCadFlow, analyzeInventorInterference, captureInventorViews, captureInventorSectionViews, configureInventorConstraintLimits, createInventor3dIntersectionCurve, createInventorDeleteFace, createInventorDocument, createInventorCoil, createInventorFaceDraft, createInventorDrawingBaseView, createInventorDrilledHoles, createInventorKnit, createInventorLoft, createInventorMoveFace, createInventorPlanarSketch, createInventorProjectedCutSection, createInventorProjectedView, createInventorReplaceFace, createInventorRib, createInventorShell, createInventorSlot, createInventorSweep, createInventorThicken, createInventorWorkAxis, createInventorWorkPlaneOffset, createInventorWorkPlanePlanePoint, createInventorWorkPlaneThreePoints, createInventorWorkPlaneTwoPlanes, createInventorWorkPoint, deleteInventorSketch, deleteInventorWorkAxis, deleteInventorWorkPlane, deleteInventorWorkPoint, deleteInventorPartFeature, deleteInventorSketchConstraints, deleteInventorSketchDimensions, designWithReviewInventorPart, driveInventorRelationship, editInventorCircularPatternFeature, editInventorFaceDraftFeature, editInventorJoint, editInventorRectangularPatternFeature, editInventorMirrorFeature, editInventorRevolveFeature, editInventorLoftFeature, editInventorSketchCircularPattern, editInventorSketchRectangularPattern, editInventorShellFeature, editInventorSketchArc, editInventorSketchCircle, editInventorSketchControlPointSpline, editInventorSketchDimension, editInventorSketchEllipse, editInventorSketchEllipticalArc, editInventorSketchImage, editInventorSketchLine, editInventorSketchPoint, editInventorSketchSpline, editInventorSketchTextBox, editInventorExtrudeFeature, editInventorSweepFeature, ensureInventorDocument, executeInventorCommand, exportInventorActiveDocument, findInventorVisibleOccurrences, getInventorAssemblyMirrorStatus, getInventorAutodeskAssistantStatus, getInventorContentCenterStatus, getInventorOccurrenceDegreesOfFreedom, importInventorMeshFile, inspectDesktopWindow, inspectInventor3dSketch, inspectInventorSketch, getInventorActiveDocument, getInventorStatus, inspectInventor3dFinditUiPage, inspectInventorActiveDocument, invokeDesktopElement, invokeInventor3dFinditUiAction, listDesktopWindows, listInventor3dSketches, listInventorAddIns, listInventorBodyEdges, listInventorBodyFaces, listInventorAssemblyRelationships, listInventorBodies, listInventorControlDefinitions, listInventorDocuments, listInventorMeshFeatureSets, listInventorOccurrenceEdges, listInventorOccurrenceFaces, listInventorOccurrences, listInventorPartFeatures, listInventorPointClouds, listInventorPropertySets, listInventorSketchConstraints, listInventorSketchDimensions, listInventorSketches, listInventorUserParameters, listInventor3dFinditUiResults, mirrorInventorFeatures, moveInventorSketchObjects, offsetInventorSketchEntities, offsetInventorSketchEntitiesByPoint, openInventor3dFinditUiResult, openInventorAssemblyMirror, openInventorAutodeskAssistant, openInventorContentCenter, openInventorDocument, publishInventorAssemblyToContentCenter, rectangularPatternInventorSketch, rectangularPatternInventorFeatures, renameInventorPartFeature, renameInventorSketch, replaceInventorOccurrenceFromContentCenter, rotateInventorSketchObjects, saveInventorActiveDocumentAs, searchInventor3dFinditUi, setDesktopElementValue, setInventorPartFeatureSuppressed, splitInventorBody, sweepInventorRelationshipMotion, measureInventorMinimumDistance, multimodalReviewInventorPart3d, upsertInventorCustomProperties, upsertInventorUserParameters, validateInventorAssembly, validateInventorPart3d, reviewInventorPart3d, deleteInventorSketchEntities, extrudeInventorSketch, revolveInventorSketch, } from "./inventor.js";
import { analyzeInventorCylindricalFit } from "./inventor.js";
const defaultMultimodalProvider = getMultimodalProvider();
const defaultMultimodalModel = getDefaultMultimodalModel(defaultMultimodalProvider);
const vector3Schema = z.tuple([z.number(), z.number(), z.number()]);
const point2Schema = z.tuple([z.number(), z.number()]);
const inventorLengthUnitsSchema = z.enum(["mm", "cm", "m", "in", "ft"]);
const inventorDocumentSummarySchema = z.object({
    documentId: z.string(),
    name: z.string(),
    fullFileName: z.string().nullable(),
    documentType: z.number(),
    documentTypeName: z.string(),
    dirty: z.boolean(),
    readOnly: z.boolean(),
});
const inventorBoxSummarySchema = z.object({
    minPointCm: vector3Schema,
    maxPointCm: vector3Schema,
});
const inventorApplicationAddInSchema = z.object({
    displayName: z.string().nullable(),
    description: z.string().nullable(),
    classId: z.string().nullable(),
    clientId: z.string().nullable(),
    addInType: z.number().nullable(),
    activated: z.boolean(),
    loadAutomatically: z.boolean().nullable(),
    userUnloadable: z.boolean().nullable(),
    isTranslator: z.boolean(),
    supportsOpen: z.boolean().nullable(),
    supportsSaveCopyAs: z.boolean().nullable(),
    supportsOpenInto: z.string().nullable(),
    supportsImportInto: z.string().nullable(),
});
const inventorControlDefinitionSchema = z.object({
    displayName: z.string().nullable(),
    internalName: z.string().nullable(),
    description: z.string().nullable(),
    clientId: z.string().nullable(),
    builtIn: z.boolean(),
    enabled: z.boolean(),
    classification: z.number().nullable(),
});
const inventorAutodeskAssistantStatusSchema = z.object({
    available: z.boolean(),
    activated: z.boolean(),
    addIn: inventorApplicationAddInSchema.nullable(),
    commands: z.array(inventorControlDefinitionSchema),
    enabledCommandNames: z.array(z.string()),
    recommendedInternalName: z.string().nullable(),
});
const inventorAssemblyMirrorStatusSchema = z.object({
    available: z.boolean(),
    activeDocument: inventorDocumentSummarySchema.nullable(),
    commands: z.array(inventorControlDefinitionSchema),
    enabledCommandNames: z.array(z.string()),
    recommendedInternalName: z.string().nullable(),
    findOtherInternalName: z.string().nullable(),
});
const inventorContentCenterStatusSchema = z.object({
    available: z.boolean(),
    activeDocument: inventorDocumentSummarySchema.nullable(),
    commands: z.array(inventorControlDefinitionSchema),
    enabledCommandNames: z.array(z.string()),
    recommendedPlaceInternalName: z.string().nullable(),
    recommendedPublishAssemblyInternalName: z.string().nullable(),
    recommendedReplaceInternalName: z.string().nullable(),
});
const inventorMeshFeatureSetSchema = z.object({
    index: z.number(),
    name: z.string().nullable(),
    entityCount: z.number(),
    visible: z.boolean(),
    suppressed: z.boolean(),
    healthStatusCode: z.number().nullable(),
    rangeBox: inventorBoxSummarySchema.nullable(),
});
const desktopUiRectangleSchema = z.object({
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
});
const desktopUiWindowSchema = z.object({
    title: z.string().nullable(),
    className: z.string().nullable(),
    automationId: z.string().nullable(),
    processId: z.number(),
    processName: z.string().nullable(),
    nativeWindowHandle: z.number().nullable(),
    controlType: z.string().nullable(),
    isEnabled: z.boolean(),
    isOffscreen: z.boolean(),
    boundingRectangle: desktopUiRectangleSchema.nullable(),
});
const desktopUiElementSchema = z.object({
    index: z.number(),
    name: z.string().nullable(),
    automationId: z.string().nullable(),
    className: z.string().nullable(),
    controlType: z.string().nullable(),
    processId: z.number(),
    processName: z.string().nullable(),
    nativeWindowHandle: z.number().nullable(),
    isEnabled: z.boolean(),
    isOffscreen: z.boolean(),
    boundingRectangle: desktopUiRectangleSchema.nullable(),
    canInvoke: z.boolean(),
    canSetValue: z.boolean(),
    value: z.string().nullable(),
});
const inventor3dFinditUiResultSchema = z.object({
    uiElementIndex: z.number(),
    title: z.string(),
    className: z.string().nullable(),
    controlType: z.string().nullable(),
});
const inventor3dFinditUiSpecSchema = z.object({
    label: z.string(),
    value: z.string(),
    labelUiElementIndex: z.number(),
    valueUiElementIndex: z.number(),
    visible: z.boolean(),
});
const inventor3dFinditUiLinkSchema = z.object({
    uiElementIndex: z.number(),
    title: z.string(),
    url: z.string().nullable(),
    className: z.string().nullable(),
    controlType: z.string().nullable(),
    visible: z.boolean(),
});
const inventor3dFinditUiActionSchema = z.object({
    uiElementIndex: z.number(),
    label: z.string().nullable(),
    actionKind: z.enum(["download", "send_to_cad", "login", "open", "unknown"]),
    className: z.string().nullable(),
    controlType: z.string().nullable(),
    value: z.string().nullable(),
    enabled: z.boolean(),
    visible: z.boolean(),
});
const inventor3dFinditUiPageSchema = z.object({
    window: desktopUiWindowSchema,
    pageTitle: z.string().nullable(),
    pageUrl: z.string().nullable(),
    loginRequired: z.boolean(),
    specs: z.array(inventor3dFinditUiSpecSchema),
    referenceLinks: z.array(inventor3dFinditUiLinkSchema),
    visibleActions: z.array(inventor3dFinditUiActionSchema),
});
const inventor3dFinditCadFlowFileSchema = z.object({
    path: z.string(),
    name: z.string(),
    extension: z.string(),
    length: z.number(),
    lastWriteTimeUtc: z.string(),
});
const inventor3dFinditCadFlowStepSchema = z.object({
    window: desktopUiWindowSchema,
    element: desktopUiElementSchema,
    reason: z.string(),
});
const inventor3dFinditCadFlowSchema = z.object({
    completed: z.boolean(),
    status: z.string(),
    preferredFormat: z.string().nullable(),
    downloadDirectory: z.string(),
    inventorDocumentDetected: z.boolean(),
    observedWindows: z.array(desktopUiWindowSchema),
    invokedSteps: z.array(inventor3dFinditCadFlowStepSchema),
    downloadedFiles: z.array(inventor3dFinditCadFlowFileSchema),
});
const inventor3dFinditSelectedResultSchema = inventor3dFinditUiResultSchema.extend({
    resultNumber: z.number().int().positive(),
});
const inventor3dFinditReferenceFlowSchema = z.object({
    query: z.string(),
    window: desktopUiWindowSchema,
    resultSummary: z.string().nullable(),
    results: z.array(inventor3dFinditUiResultSchema),
    selectedResult: inventor3dFinditSelectedResultSchema.nullable(),
    page: inventor3dFinditUiPageSchema.nullable(),
});
const inventor3dFinditSendToCadSchema = z.object({
    selectedAction: inventor3dFinditUiActionSchema,
    pageBefore: inventor3dFinditUiPageSchema,
    pageAfter: inventor3dFinditUiPageSchema.nullable(),
    cadFlow: inventor3dFinditCadFlowSchema.nullable(),
    openedDownloadedPath: z.string().nullable(),
    openDownloadedError: z.string().nullable(),
    documentsBefore: z.array(inventorDocumentSummarySchema),
    documentsAfter: z.array(inventorDocumentSummarySchema),
    newDocuments: z.array(inventorDocumentSummarySchema),
});
const inventor3dFinditStatusSchema = z.object({
    addIn: inventorApplicationAddInSchema,
    commands: z.array(inventorControlDefinitionSchema),
});
type Inventor3dFinditUiResult = z.infer<typeof inventor3dFinditUiResultSchema>;
type Inventor3dFinditUiAction = z.infer<typeof inventor3dFinditUiActionSchema>;
type Inventor3dFinditUiPage = z.infer<typeof inventor3dFinditUiPageSchema>;
type Inventor3dFinditSelectedResult = z.infer<typeof inventor3dFinditSelectedResultSchema>;
type Inventor3dFinditCadFlow = z.infer<typeof inventor3dFinditCadFlowSchema>;
type InventorDocumentSummary = z.infer<typeof inventorDocumentSummarySchema>;
const inventorUserParameterSchema = z.object({
    name: z.string(),
    expression: z.string(),
    units: z.string(),
    value: z.number(),
    comment: z.string(),
});
const inventorPropertyValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const inventorPropertyEntrySchema = z.object({
    name: z.string(),
    value: inventorPropertyValueSchema,
    valueType: z.string(),
});
const inventorPropertySetSchema = z.object({
    name: z.string(),
    internalName: z.string(),
    properties: z.array(inventorPropertyEntrySchema),
});
const inventorSketchSummarySchema = z.object({
    name: z.string(),
    planeName: z.string(),
    entityCount: z.number(),
    profilesCount: z.number(),
});
const inventorSketchProfilePathSchema = z.object({
    index: z.number(),
    entityCount: z.number(),
    addsMaterial: z.boolean(),
    textBoxPath: z.boolean(),
});
const inventorSketchProfileSchema = z.object({
    index: z.number(),
    pathCount: z.number(),
    entityCount: z.number(),
    addsMaterialPathCount: z.number(),
    removesMaterialPathCount: z.number(),
    textBoxPathCount: z.number(),
    areaCm2: z.number().nullable(),
    perimeterCm: z.number().nullable(),
    centroidCm: point2Schema.nullable(),
    paths: z.array(inventorSketchProfilePathSchema),
});
const inventorProjectedCutLoopSketchSchema = z.object({
    pathIndex: z.number(),
    sketchName: z.string(),
    profileIndex: z.number(),
    entityCount: z.number(),
    areaCm2: z.number().nullable(),
    perimeterCm: z.number().nullable(),
    centroidCm: point2Schema.nullable(),
});
const inventor3dSketchSummarySchema = z.object({
    name: z.string(),
    entityCount: z.number(),
    profileCount: z.number(),
    lineCount: z.number(),
    splineCount: z.number(),
    controlPointSplineCount: z.number(),
    fixedSplineCount: z.number(),
    intersectionCurveCount: z.number(),
});
const inventor3dSketchProfileSchema = z.object({
    index: z.number(),
    pathCount: z.number(),
    closedPathCount: z.number(),
    openPathCount: z.number(),
    allPathsClosed: z.boolean(),
    wireCount: z.number(),
    paths: z.array(z.object({
        index: z.number(),
        closed: z.boolean(),
        entityCount: z.number(),
    })),
});
const inventor3dSketchIntersectionCurveSchema = z.object({
    index: z.number(),
    name: z.string().nullable(),
    sketchEntityCount: z.number(),
});
const inventorLoftReferenceSchema = z.object({
    sketchName: z.string().min(1),
    sketchType: z.enum(["planar", "3d"]).optional(),
    profileIndex: z.number().int().positive().optional(),
});
const inventorSketchLineSchema = z.object({
    index: z.number(),
    construction: z.boolean(),
    startCm: point2Schema,
    endCm: point2Schema,
});
const inventorSketchCircleSchema = z.object({
    index: z.number(),
    construction: z.boolean(),
    centerCm: point2Schema,
    radiusCm: z.number(),
});
const inventorSketchArcSchema = z.object({
    index: z.number(),
    construction: z.boolean(),
    centerCm: point2Schema,
    startCm: point2Schema,
    endCm: point2Schema,
    radiusCm: z.number(),
});
const inventorSketchPointSchema = z.object({
    index: z.number(),
    holeCenter: z.boolean(),
    pointCm: point2Schema,
});
const inventorSketchEllipseSchema = z.object({
    index: z.number(),
    construction: z.boolean(),
    centerCm: point2Schema,
    majorAxisVector: point2Schema,
    majorRadiusCm: z.number(),
    minorRadiusCm: z.number(),
});
const inventorSketchEllipticalArcSchema = z.object({
    index: z.number(),
    construction: z.boolean(),
    centerCm: point2Schema,
    startCm: point2Schema,
    endCm: point2Schema,
    majorAxisVector: point2Schema,
    majorRadiusCm: z.number(),
    minorRadiusCm: z.number(),
    startAngleRadians: z.number(),
    sweepAngleRadians: z.number(),
});
const inventorSketchSplineSchema = z.object({
    index: z.number(),
    construction: z.boolean(),
    closed: z.boolean(),
    fitMethod: z.number(),
    tension: z.number(),
    fitPointsCm: z.array(point2Schema),
});
const inventorSketchControlPointSplineSchema = z.object({
    index: z.number(),
    construction: z.boolean(),
    closed: z.boolean(),
    controlPointsCm: z.array(point2Schema),
});
const inventorSketchTextBoxSchema = z.object({
    index: z.number(),
    text: z.string(),
    formattedText: z.string(),
    fitted: z.boolean(),
    originCm: point2Schema,
    widthCm: z.number(),
    heightCm: z.number(),
    showBoundaries: z.boolean(),
});
const inventorSketchImageSchema = z.object({
    index: z.number(),
    name: z.string(),
    imagePath: z.string().nullable(),
    positionCm: point2Schema,
    widthCm: z.number(),
    heightCm: z.number(),
    visible: z.boolean(),
    linkedToFile: z.boolean(),
    transparent: z.boolean(),
});
const inventorSketchConstraintStatusSchema = z.object({
    code: z.number(),
    name: z.enum(["fully_constrained", "under_constrained", "over_constrained", "unknown"]),
});
const inventorSketchRectangularPatternSchema = z.object({
    index: z.number(),
    elementCount: z.number(),
    xCount: z.number(),
    xSpacingExpression: z.string(),
    yCount: z.number(),
    ySpacingExpression: z.string(),
    naturalXDirection: z.boolean(),
    xDirectionSymmetric: z.boolean(),
    naturalYDirection: z.boolean(),
    yDirectionSymmetric: z.boolean(),
    associative: z.boolean(),
    fitted: z.boolean(),
});
const inventorSketchCircularPatternSchema = z.object({
    index: z.number(),
    elementCount: z.number(),
    count: z.number(),
    angleExpression: z.string(),
    naturalAxisDirection: z.boolean(),
    symmetric: z.boolean(),
    associative: z.boolean(),
    fitted: z.boolean(),
});
const inventorSketchPointReferenceSchema = z.object({
    entityType: z.enum(["line", "circle", "arc", "point"]),
    entityIndex: z.number().int().positive(),
    pointRole: z.enum(["start", "end", "center", "point"]),
});
const inventorSketchEntityReferenceSchema = z.object({
    entityType: z.enum(["line", "circle", "arc", "point"]),
    entityIndex: z.number().int().positive(),
});
const inventorSketchConstraintSchema = z.object({
    index: z.number(),
    constraintType: z.string(),
});
const inventorSketchDimensionSchema = z.object({
    index: z.number(),
    dimensionType: z.string(),
    parameterName: z.string().nullable(),
    expression: z.string().nullable(),
    driven: z.boolean(),
});
const inventorSketchTransformSchema = z.object({
    affectedEntityCount: z.number(),
    createdEntityCount: z.number(),
    copy: z.boolean(),
});
const inventorSketchOffsetSchema = z.object({
    affectedEntityCount: z.number(),
    createdEntityCount: z.number(),
    distanceCm: z.number(),
    naturalOffsetDirection: z.boolean(),
    includeConnectedEntities: z.boolean(),
    createOffsetConstraints: z.boolean(),
});
const inventorSketchOffsetByPointSchema = z.object({
    affectedEntityCount: z.number(),
    createdEntityCount: z.number(),
    offsetPointCm: point2Schema,
    includeConnectedEntities: z.boolean(),
    createOffsetConstraints: z.boolean(),
});
const inventorSketchDimensionInputSchema = z.discriminatedUnion("type", [
    z.object({
        type: z.literal("two_point_distance"),
        sketchName: z.string().min(1),
        pointOne: inventorSketchPointReferenceSchema,
        pointTwo: inventorSketchPointReferenceSchema,
        orientation: z.enum(["aligned", "horizontal", "vertical"]).default("aligned"),
        textPoint: point2Schema,
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        driven: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("three_point_angle"),
        sketchName: z.string().min(1),
        pointOne: inventorSketchPointReferenceSchema,
        pointTwo: inventorSketchPointReferenceSchema,
        pointThree: inventorSketchPointReferenceSchema,
        textPoint: point2Schema,
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        driven: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("circle_radius"),
        sketchName: z.string().min(1),
        circleIndex: z.number().int().positive(),
        textPoint: point2Schema,
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        driven: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("circle_diameter"),
        sketchName: z.string().min(1),
        circleIndex: z.number().int().positive(),
        textPoint: point2Schema,
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        driven: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("offset"),
        sketchName: z.string().min(1),
        lineIndex: z.number().int().positive(),
        entity: inventorSketchEntityReferenceSchema,
        textPoint: point2Schema,
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        linearDiameter: z.boolean().default(false),
        driven: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("tangent_distance"),
        sketchName: z.string().min(1),
        entityOne: inventorSketchEntityReferenceSchema,
        entityTwo: inventorSketchEntityReferenceSchema,
        proximityPointOne: point2Schema,
        proximityPointTwo: point2Schema,
        textPoint: point2Schema,
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        linearDiameter: z.boolean().default(false),
        driven: z.boolean().default(false),
    }),
]);
const inventorOccurrenceSchema = z.object({
    name: z.string(),
    fullFileName: z.string().nullable(),
    documentType: z.number(),
    documentTypeName: z.string(),
    grounded: z.boolean(),
    suppressed: z.boolean(),
    visible: z.boolean(),
    translationCm: vector3Schema,
    transformation: z.array(z.number()).length(16),
    rangeBox: z
        .object({
        minPointCm: vector3Schema,
        maxPointCm: vector3Schema,
    })
        .nullable(),
    preciseRangeBox: z
        .object({
        minPointCm: vector3Schema,
        maxPointCm: vector3Schema,
    })
        .nullable(),
    orientedMinimumRangeBox: z
        .object({
        cornerPointCm: vector3Schema,
        directionOneCm: vector3Schema,
        directionTwoCm: vector3Schema,
        directionThreeCm: vector3Schema,
        lengthOneCm: z.number(),
        lengthTwoCm: z.number(),
        lengthThreeCm: z.number(),
    })
        .nullable(),
});
const inventorAssemblyConstraintInfoSchema = z.object({
    name: z.string(),
    objectTypeCode: z.number(),
    objectTypeName: z.string().nullable(),
    constraintType: z.string(),
    occurrenceOne: z.string().nullable(),
    occurrenceTwo: z.string().nullable(),
    suppressed: z.boolean(),
    visible: z.boolean(),
    healthStatusCode: z.number(),
    healthStatusName: z.string().nullable(),
});
const inventorAssemblyJointInfoSchema = z.object({
    name: z.string(),
    jointTypeCode: z.number(),
    jointTypeName: z.string().nullable(),
    occurrenceOne: z.string().nullable(),
    occurrenceTwo: z.string().nullable(),
    suppressed: z.boolean(),
    visible: z.boolean(),
    locked: z.boolean(),
    healthStatusCode: z.number(),
    healthStatusName: z.string().nullable(),
});
const inventorDrivenRelationshipSchema = z.object({
    relationshipType: z.enum(["constraint", "joint"]),
    name: z.string(),
    kind: z.string().nullable(),
    occurrenceOne: z.string().nullable(),
    occurrenceTwo: z.string().nullable(),
    suppressed: z.boolean(),
    visible: z.boolean(),
    healthStatusCode: z.number(),
    healthStatusName: z.string().nullable(),
});
const inventorJointOriginSchema = z.object({
    occurrenceName: z.string().min(1),
    bodyIndex: z.number().int().positive().default(1),
    entityType: z.enum(["face", "edge"]),
    entityIndex: z.number().int().positive(),
    pointIntent: z.enum(["start", "mid", "end", "center", "axis_start", "axis_mid", "axis_end", "planar_face_center"]).optional(),
    companionEdgeIndex: z.number().int().positive().optional(),
});
const inventorJointSummarySchema = z.object({
    name: z.string(),
    jointType: z.string(),
    occurrenceOne: z.string().nullable(),
    occurrenceTwo: z.string().nullable(),
    visible: z.boolean(),
    suppressed: z.boolean(),
    locked: z.boolean(),
    healthStatusCode: z.number(),
    healthStatusName: z.string().nullable(),
    flipOriginDirection: z.boolean(),
    flipAlignmentDirection: z.boolean(),
    gap: z.string().nullable(),
    linearPosition: z.string().nullable(),
    angularPosition: z.string().nullable(),
    hasLinearPositionStartLimit: z.boolean(),
    linearPositionStartLimit: z.string().nullable(),
    hasLinearPositionEndLimit: z.boolean(),
    linearPositionEndLimit: z.string().nullable(),
    hasAngularPositionLimits: z.boolean(),
    angularPositionStartLimit: z.string().nullable(),
    angularPositionEndLimit: z.string().nullable(),
});
const inventorDriveSettingsSchema = z.object({
    isInitialized: z.boolean(),
    driveType: z.string().nullable(),
    startValue: z.string().nullable(),
    endValue: z.string().nullable(),
    incrementType: z.string().nullable(),
    increment: z.string().nullable(),
    collisionDetection: z.boolean(),
    driveAdaptivity: z.boolean(),
    pauseDelay: z.number(),
    repetitionCount: z.number(),
    repetitionStartEndStart: z.boolean(),
});
const inventorConstraintLimitsSchema = z.object({
    minimumEnabled: z.boolean(),
    minimumExpression: z.string().nullable(),
    maximumEnabled: z.boolean(),
    maximumExpression: z.string().nullable(),
});
const inventorInterferenceSchema = z.object({
    occurrenceOne: z.string(),
    occurrenceTwo: z.string(),
    volumeCm3: z.number(),
    centroidCm: vector3Schema,
    interferenceBody: z
        .object({
        index: z.number(),
        faceCount: z.number(),
        edgeCount: z.number(),
        vertexCount: z.number(),
        volumeCm3: z.number().nullable(),
        })
        .nullable(),
});
const inventorInterferenceAnalysisMethodSchema = z.enum(["single_set", "pair_fallback", "skipped"]);
const inventorInterferenceAnalysisErrorSchema = z.object({
    occurrenceOne: z.string().nullable(),
    occurrenceTwo: z.string().nullable(),
    occurrenceNames: z.array(z.string()),
    stage: z.enum(["all", "pair"]),
    error: z.string(),
});
const inventorCaptureViewNameSchema = z.enum([
    "front",
    "back",
    "left",
    "right",
    "top",
    "bottom",
    "iso_top_right",
    "iso_top_left",
]);
const inventorSectionViewTypeSchema = z.enum(["half", "quarter", "three_quarter"]);
const inventorCapturedViewSchema = z.object({
    view: inventorCaptureViewNameSchema,
    filePath: z.string(),
    width: z.number(),
    height: z.number(),
});
const inventorAssemblyVisibilityViewSchema = z.object({
    view: inventorCaptureViewNameSchema,
    visibleOccurrenceNames: z.array(z.string()),
    hiddenOccurrenceNames: z.array(z.string()),
    visibleCount: z.number(),
    hiddenCount: z.number(),
});
const inventorOccurrenceDofSchema = z.object({
    name: z.string(),
    grounded: z.boolean(),
    suppressed: z.boolean(),
    available: z.boolean(),
    translationDegreesCount: z.number(),
    rotationDegreesCount: z.number(),
    translationVectorsCm: z.array(vector3Schema),
    rotationVectorsCm: z.array(vector3Schema),
    dofCenterCm: vector3Schema.nullable(),
    hasAnyDegreesOfFreedom: z.boolean(),
    error: z.string().nullable(),
});
const inventorMinimumDistanceSchema = z.object({
    occurrenceOne: z.string(),
    occurrenceTwo: z.string(),
    distanceCm: z.number().nullable(),
    status: z.enum(["ok", "coincident_or_touching", "error"]),
    error: z.string().nullable(),
});
const inventorCylindricalFaceReferenceSchema = z.object({
    occurrenceName: z.string(),
    bodyIndex: z.number(),
    faceIndex: z.number(),
    radiusCm: z.number().nullable(),
    basePointCm: vector3Schema.nullable(),
    axisVector: vector3Schema.nullable(),
    surfaceTypeName: z.string().nullable(),
});
const inventorCylindricalFitStatusSchema = z.enum(["fits", "too_tight", "interferes", "not_parallel", "invalid_geometry"]);
const inventorCylindricalFitAnalysisSchema = z.object({
    document: inventorDocumentSummarySchema,
    pin: inventorCylindricalFaceReferenceSchema,
    hole: inventorCylindricalFaceReferenceSchema,
    axisAngleDeg: z.number().nullable(),
    axisOffsetCm: z.number().nullable(),
    nominalRadialClearanceCm: z.number().nullable(),
    minimumRadialClearanceCm: z.number().nullable(),
    nominalDiameterClearanceCm: z.number().nullable(),
    requiredMinimumRadialClearanceCm: z.number(),
    axisToleranceDeg: z.number(),
    status: inventorCylindricalFitStatusSchema,
    warnings: z.array(z.string()),
});
const inventorMotionSweepStepSchema = z.object({
    stepIndex: z.number(),
    currentValue: z.string().nullable(),
    interferenceCount: z.number(),
    minimumDistanceCm: z.number().nullable(),
    minimumDistancePair: z.tuple([z.string(), z.string()]).nullable(),
    nearMisses: z.array(inventorMinimumDistanceSchema),
});
const inventorPartBodyDistanceSchema = z.object({
    bodyOneIndex: z.number(),
    bodyTwoIndex: z.number(),
    distanceCm: z.number().nullable(),
    status: z.enum(["ok", "touching_or_overlapping", "error"]),
    error: z.string().nullable(),
});
const inventorPartBodyValidationSchema = z.object({
    index: z.number(),
    faceCount: z.number(),
    edgeCount: z.number(),
    vertexCount: z.number(),
    volumeCm3: z.number().nullable(),
    rangeBox: z
        .object({
        minPointCm: vector3Schema,
        maxPointCm: vector3Schema,
    })
        .nullable(),
    preciseRangeBox: z
        .object({
        minPointCm: vector3Schema,
        maxPointCm: vector3Schema,
    })
        .nullable(),
    orientedMinimumRangeBox: z
        .object({
        cornerPointCm: vector3Schema,
        directionOneCm: vector3Schema,
        directionTwoCm: vector3Schema,
        directionThreeCm: vector3Schema,
        lengthOneCm: z.number(),
        lengthTwoCm: z.number(),
        lengthThreeCm: z.number(),
    })
        .nullable(),
    volumeRatioToPrimary: z.number().nullable(),
    distanceToPrimaryCm: z.number().nullable(),
    distanceToPrimaryStatus: z.enum(["primary", "ok", "touching_or_overlapping", "error"]).nullable(),
    suspiciousReasons: z.array(z.string()),
});
const inventorPart3dReviewFindingSchema = z.object({
    severity: z.enum(["info", "warning", "critical"]),
    kind: z.enum([
        "multiple_bodies",
        "floating_body",
        "small_body",
        "touching_separate_body",
        "distance_measure_failed",
        "visual_review_required",
        "no_issues_detected",
    ]),
    bodyIndex: z.number().nullable(),
    message: z.string(),
    suggestedAction: z.string().nullable(),
});
const inventorOpenAiUsageSchema = z.object({
    inputTokens: z.number(),
    outputTokens: z.number(),
    totalTokens: z.number(),
});
const inventorPart3dMultimodalFindingSchema = z.object({
    severity: z.enum(["info", "warning", "critical"]),
    confidence: z.enum(["low", "medium", "high"]),
    title: z.string(),
    evidence: z.string(),
    recommendation: z.string().nullable(),
});
const inventorPart3dMultimodalVisualReviewSchema = z.object({
    summary: z.string(),
    overallRisk: z.enum(["low", "medium", "high"]),
    referenceFit: z.enum(["high", "medium", "low", "not_provided"]),
    referenceDeviations: z.array(z.string()),
    implementationGaps: z.array(z.string()),
    visualFindings: z.array(inventorPart3dMultimodalFindingSchema),
    possibleImprovements: z.array(z.string()),
    uncertaintyNotes: z.array(z.string()),
});
const inventorPart3dMultimodalPreparedImageSchema = z.object({
    kind: z.enum(["exterior", "section"]),
    view: inventorCaptureViewNameSchema,
    originalFilePath: z.string(),
    preparedFilePath: z.string(),
    mediaType: z.string(),
    width: z.number(),
    height: z.number(),
});
const inventorPart3dMultimodalReferenceImageSchema = z.object({
    source: z.string(),
    sourceType: z.enum(["local_path", "url"]),
    originalFilePath: z.string(),
    preparedFilePath: z.string(),
    mediaType: z.string(),
});
const inventorPartDesignInspectionSnapshotSchema = z.object({
    sketchCount: z.number(),
    featureCount: z.number(),
    surfaceBodiesCount: z.number(),
    userParameterCount: z.number(),
    namedWorkFeatureCount: z.number(),
});
const inventorDesignReviewDecisionSchema = z.enum(["ready", "needs_revision", "blocked"]);
const inventorDesignReviewMultimodalStatusSchema = z.enum(["used", "skipped", "unavailable", "failed"]);
const inventorPartDesignMultimodalAuditSchema = z.object({
    model: z.string(),
    reviewFocus: z.string().nullable(),
    preparedImages: z.array(inventorPart3dMultimodalPreparedImageSchema),
    referenceImages: z.array(inventorPart3dMultimodalReferenceImageSchema),
    summary: z.string(),
    overallRisk: z.enum(["low", "medium", "high"]),
    referenceFit: z.enum(["high", "medium", "low", "not_provided"]),
    referenceDeviations: z.array(z.string()),
    implementationGaps: z.array(z.string()),
    visualFindings: z.array(inventorPart3dMultimodalFindingSchema),
    possibleImprovements: z.array(z.string()),
    uncertaintyNotes: z.array(z.string()),
    openAiResponseId: z.string().nullable(),
    usage: inventorOpenAiUsageSchema.nullable(),
});
const inventorBodyEdgeSchema = z.object({
    index: z.number(),
    geometryType: z.number(),
    geometryTypeName: z.string().nullable(),
    startPointCm: vector3Schema,
    endPointCm: vector3Schema,
});
const inventorCylinderGeometrySchema = z.object({
    basePointCm: vector3Schema,
    axisVector: vector3Schema,
    radiusCm: z.number(),
});
const inventorSurfaceBodySchema = z.object({
    index: z.number(),
    faceCount: z.number(),
    edgeCount: z.number(),
    vertexCount: z.number(),
    volumeCm3: z.number().nullable(),
});
const inventorOccurrenceFaceSchema = z.object({
    index: z.number(),
    surfaceType: z.number(),
    surfaceTypeName: z.string().nullable(),
    area: z.number(),
    normal: vector3Schema.nullable(),
    cylinder: inventorCylinderGeometrySchema.nullable(),
});
const inventorFaceSchema = inventorOccurrenceFaceSchema;
const inventorWorkPlaneSchema = z.object({
    name: z.string(),
    creationMethod: z.string(),
    referenceNames: z.array(z.string()),
    basePlaneName: z.string().nullable(),
    offset: z.string().nullable(),
});
const inventorWorkPointSchema = z.object({
    name: z.string(),
    locationCm: vector3Schema,
});
const inventorWorkAxisSchema = z.object({
    name: z.string(),
    pointOneName: z.string(),
    pointTwoName: z.string(),
    createdWorkPoints: z.array(z.string()),
});
const inventorPartFeatureListEntrySchema = z.object({
    name: z.string(),
    featureType: z.string(),
    suppressed: z.boolean(),
    healthStatusCode: z.number().nullable(),
    healthStatusName: z.string().nullable(),
    healthError: z.string().nullable(),
    operation: z.string().nullable(),
    bodyCount: z.number().nullable(),
});
const inventorSlotFeatureSummarySchema = z.object({
    name: z.string(),
    sketchName: z.string().nullable(),
    centerPointCount: z.number(),
    widthExpression: z.string().nullable(),
    lengthExpression: z.string().nullable(),
    extentType: z.string().nullable(),
    direction: z.string().nullable(),
    seatType: z.string().nullable(),
    centerMarksType: z.string().nullable(),
    bodyCount: z.number().nullable(),
});
const inventorHoleTableSchema = z.object({
    title: z.string().nullable(),
    parentViewName: z.string().nullable(),
    styleName: z.string().nullable(),
    rowCount: z.number(),
    columnCount: z.number(),
    positionCm: point2Schema,
    showTitle: z.boolean(),
    includeDrilledHoleFeatures: z.boolean(),
    includeCounterBoreHoleFeatures: z.boolean(),
    includeCounterSinkHoleFeatures: z.boolean(),
    includeThreadedHoleFeatures: z.boolean(),
    includeCircularCuts: z.boolean(),
    includeCentermarks: z.boolean(),
    includeRecoveredPunchCenters: z.boolean(),
});
const inventorPointCloudSchema = z.object({
    name: z.string().nullable(),
    sourceFullFileName: z.string().nullable(),
    visible: z.boolean(),
    scale: z.number(),
    density: z.number(),
    maximumPointCount: z.number(),
    displayedPointCount: z.number(),
    totalPointCount: z.number(),
    regionCount: z.number(),
    scanCount: z.number(),
    cropCount: z.number(),
    transform: z.array(z.number()).length(16),
});
const inventorEnsureActionSchema = z.enum(["opened_existing", "reused_active", "created_new"]);
const inventorSketchEntitySchema = z.discriminatedUnion("type", [
    z.object({
        type: z.literal("point"),
        point: point2Schema,
        holeCenter: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("line"),
        start: point2Schema,
        end: point2Schema,
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("rectangle"),
        corner1: point2Schema,
        corner2: point2Schema,
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("two_point_centered_rectangle"),
        center: point2Schema,
        corner: point2Schema,
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("three_point_rectangle"),
        basePointOne: point2Schema,
        basePointTwo: point2Schema,
        heightPoint: point2Schema,
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("circle"),
        center: point2Schema,
        radius: z.number().positive(),
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("three_point_arc"),
        start: point2Schema,
        middle: point2Schema,
        end: point2Schema,
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("center_start_end_arc"),
        center: point2Schema,
        start: point2Schema,
        end: point2Schema,
        counterClockwise: z.boolean().default(false),
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("polygon"),
        sides: z.number().int().min(3),
        center: point2Schema,
        vertex: point2Schema,
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("straight_slot_center_to_center"),
        start: point2Schema,
        end: point2Schema,
        width: z.number().positive(),
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("straight_slot_overall"),
        start: point2Schema,
        end: point2Schema,
        width: z.number().positive(),
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("straight_slot_slot_center"),
        center: point2Schema,
        end: point2Schema,
        width: z.number().positive(),
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("arc_slot_three_point_arc"),
        start: point2Schema,
        middle: point2Schema,
        end: point2Schema,
        width: z.number().positive(),
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("arc_slot_center_point_arc"),
        center: point2Schema,
        start: point2Schema,
        sweepAngleDegrees: z.number(),
        width: z.number().positive(),
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("ellipse"),
        center: point2Schema,
        majorAxisAngleDegrees: z.number(),
        majorRadius: z.number().positive(),
        minorRadius: z.number().positive(),
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("elliptical_arc"),
        center: point2Schema,
        majorAxisAngleDegrees: z.number(),
        majorRadius: z.number().positive(),
        minorRadius: z.number().positive(),
        startAngleDegrees: z.number(),
        sweepAngleDegrees: z.number(),
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("fit_spline"),
        fitPoints: z.array(point2Schema).min(2),
        fitMethod: z.enum(["sweet", "chord_length", "centripetal"]).optional(),
        construction: z.boolean().default(false),
        closed: z.boolean().optional(),
        tension: z.number().optional(),
    }),
    z.object({
        type: z.literal("control_point_spline"),
        controlPoints: z.array(point2Schema).min(2),
        construction: z.boolean().default(false),
    }),
    z.object({
        type: z.literal("text_box_rectangle"),
        corner1: point2Schema,
        corner2: point2Schema,
        text: z.string().min(1),
        formattedText: z.string().optional(),
    }),
    z.object({
        type: z.literal("text_box_fitted"),
        origin: point2Schema,
        text: z.string().min(1),
        formattedText: z.string().optional(),
    }),
    z.object({
        type: z.literal("sketch_image"),
        imagePath: z.string().min(1),
        position: point2Schema,
        linked: z.boolean().default(true),
        width: z.number().positive().optional(),
        height: z.number().positive().optional(),
        visible: z.boolean().optional(),
        transparent: z.boolean().optional(),
        name: z.string().min(1).optional(),
    }),
]);
const server = new McpServer({
    name: "mcp-codex",
    version: "1.23.0",
});
const inventorTempDocumentIds = new Set<string>();
function trackInventorTemporaryDocument(result: {
    action: string;
    requestedPath?: string | null;
    document: { documentId: string };
}) {
    if (result.action === "created_new" && (result.requestedPath == null || result.requestedPath === "")) {
        inventorTempDocumentIds.add(result.document.documentId);
    }
}
function untrackInventorTemporaryDocument(documentId: string | null | undefined) {
    if (!documentId) {
        return;
    }
    inventorTempDocumentIds.delete(documentId);
}
function describeInventorDocumentAction(action: string) {
    switch (action) {
        case "opened_existing":
            return "Documento abierto";
        case "reused_active":
            return "Documento reutilizado";
        case "created_new":
            return "Documento creado";
    }
}
const INVENTOR_3DFINDIT_CLIENT_ID = "{357305CF-EEF0-43AA-8383-B71AE33F4280}";
const INVENTOR_3DFINDIT_COMMANDS = {
    open: "PSOL:CustomUI:CMD:0",
    replace: "PSOL:CustomUI:CMD:1",
    geosearch: "PSOL:CustomUI:CMD:2",
    support: "PSOL:CustomUI:CMD:3",
    info: "PSOL:CustomUI:CMD:4",
} as const;
async function getInventor3dFinditStatus() {
    const [{ result: addInResult }, { result: commandResult }] = await Promise.all([
        listInventorAddIns({ search: "3Dfindit", limit: 10 }),
        listInventorControlDefinitions({ clientId: INVENTOR_3DFINDIT_CLIENT_ID, limit: 50 }),
    ]);
    const addIn = addInResult.addIns.find((entry) => entry.classId === INVENTOR_3DFINDIT_CLIENT_ID || entry.clientId === INVENTOR_3DFINDIT_CLIENT_ID);
    if (!addIn) {
        throw new Error("No encontre el add-in 3Dfindit en la sesion actual de Inventor.");
    }
    return {
        addIn,
        commands: commandResult.commands,
    };
}
async function executeInventor3dFinditCommand(internalName: string) {
    return executeInventorCommand({
        internalName,
        synchronous: false,
        addInClassId: INVENTOR_3DFINDIT_CLIENT_ID,
    });
}
function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
async function ensureInventor3dFinditWindow(timeoutMs = 15000) {
    const existing = await listDesktopWindows({
        processName: "pdllhost",
        search: "3Dfindit",
        limit: 10,
    });
    if (existing.result.windows.some((window) => window.title === "3Dfindit")) {
        return existing.result.windows;
    }
    await executeInventor3dFinditCommand(INVENTOR_3DFINDIT_COMMANDS.open);
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        await sleep(500);
        const current = await listDesktopWindows({
            processName: "pdllhost",
            search: "3Dfindit",
            limit: 10,
        });
        if (current.result.windows.some((window) => window.title === "3Dfindit")) {
            return current.result.windows;
        }
    }
    throw new Error("No pude abrir la ventana de 3Dfindit automaticamente.");
}
async function inspectInventor3dFinditUiPageWithRetry(input?: {
    includeOffscreenSpecs?: boolean;
    includeOffscreenActions?: boolean;
    maxSpecs?: number;
    maxLinks?: number;
    maxActions?: number;
}, attempts = 6, delayMs = 800): Promise<Inventor3dFinditUiPage> {
    let lastPage: Inventor3dFinditUiPage | null = null;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
        const { result } = await inspectInventor3dFinditUiPage(input);
        lastPage = result;
        const hasUsefulContent = result.loginRequired ||
            result.specs.length > 0 ||
            result.referenceLinks.length > 0 ||
            result.visibleActions.length > 0 ||
            result.pageTitle !== null ||
            result.pageUrl !== null;
        if (hasUsefulContent) {
            return result;
        }
        if (attempt < attempts - 1) {
            await sleep(delayMs);
        }
    }
    if (lastPage) {
        return lastPage;
    }
    throw new Error("No pude leer la ficha actual de 3Dfindit.");
}
async function searchInventor3dFinditUiWithRetry(query: string, attempts = 8, delayMs = 900) {
    let lastError: unknown = null;
    let lastResult: Awaited<ReturnType<typeof searchInventor3dFinditUi>>["result"] | null = null;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
        try {
            const { result } = await searchInventor3dFinditUi(query);
            lastResult = result;
            if (result.resultSummary !== null || result.results.length > 0) {
                return result;
            }
            if (attempt < attempts - 1) {
                await sleep(delayMs);
                try {
                    const { result: followUp } = await listInventor3dFinditUiResults();
                    if (followUp.resultSummary !== null || followUp.results.length > 0) {
                        return {
                            query,
                            window: result.window,
                            resultSummary: followUp.resultSummary,
                            results: followUp.results,
                        };
                    }
                }
                catch (error) {
                    lastError = error;
                }
            }
        }
        catch (error) {
            lastError = error;
        }
        if (attempt < attempts - 1) {
            await sleep(delayMs);
        }
    }
    if (lastResult) {
        return lastResult;
    }
    throw lastError instanceof Error ? lastError : new Error("No pude ejecutar la busqueda en la interfaz de 3Dfindit.");
}
function selectInventor3dFinditSearchResult(results: Inventor3dFinditUiResult[], input: {
    resultNumber?: number;
    uiElementIndex?: number;
}): Inventor3dFinditSelectedResult {
    if (results.length === 0) {
        throw new Error("3Dfindit no devolvio resultados visibles para esa busqueda.");
    }
    if (typeof input.uiElementIndex === "number") {
        const matchedIndex = results.findIndex((entry) => entry.uiElementIndex === input.uiElementIndex);
        if (matchedIndex === -1) {
            throw new Error("El uiElementIndex indicado no pertenece a los resultados visibles actuales de 3Dfindit.");
        }
        const matched = results[matchedIndex];
        return {
            ...matched,
            resultNumber: matchedIndex + 1,
        };
    }
    const resultNumber = input.resultNumber ?? 1;
    const selected = results[resultNumber - 1];
    if (!selected) {
        throw new Error(`Solo hay ${results.length} resultados visibles y pediste el numero ${resultNumber}.`);
    }
    return {
        ...selected,
        resultNumber,
    };
}
async function openInventor3dFinditSelectedResult(selectedResult: Inventor3dFinditSelectedResult) {
    try {
        await openInventor3dFinditUiResult(selectedResult.uiElementIndex);
        return;
    }
    catch {
        await invokeDesktopElement({
            title: "3Dfindit",
            processName: "pdllhost",
            name: selectedResult.title,
            className: "gridCardBody",
            controlType: "ControlType.Hyperlink",
            visibleOnly: true,
            action: "invoke",
        });
    }
}
function selectInventor3dFinditCadAction(page: Inventor3dFinditUiPage, input?: {
    uiElementIndex?: number;
    preferredLabel?: string;
    fallbackToDownload?: boolean;
}): Inventor3dFinditUiAction {
    const visibleEnabledActions = page.visibleActions.filter((action) => action.visible && action.enabled);
    const allowedKinds = input?.fallbackToDownload ? ["send_to_cad", "download"] : ["send_to_cad"];
    const candidates = visibleEnabledActions.filter((action) => allowedKinds.includes(action.actionKind));
    if (typeof input?.uiElementIndex === "number") {
        const selected = candidates.find((action) => action.uiElementIndex === input.uiElementIndex);
        if (!selected) {
            throw new Error("El uiElementIndex indicado no corresponde a una accion visible de CAD/descarga en la ficha actual.");
        }
        return selected;
    }
    if (typeof input?.preferredLabel === "string" && input.preferredLabel.trim() !== "") {
        const preferredLabel = input.preferredLabel.trim();
        const exact = candidates.find((action) => typeof action.label === "string" && action.label.localeCompare(preferredLabel, undefined, { sensitivity: "accent" }) === 0);
        if (exact) {
            return exact;
        }
        const partial = candidates.find((action) => typeof action.label === "string" && action.label.toLowerCase().includes(preferredLabel.toLowerCase()));
        if (partial) {
            return partial;
        }
        throw new Error(`No encontre una accion visible con la etiqueta "${preferredLabel}" en la ficha actual.`);
    }
    const sendToCad = candidates.find((action) => action.actionKind === "send_to_cad");
    if (sendToCad) {
        return sendToCad;
    }
    if (input?.fallbackToDownload) {
        const download = candidates.find((action) => action.actionKind === "download");
        if (download) {
            return download;
        }
    }
    if (page.loginRequired) {
        throw new Error("La ficha actual pide login antes de enviar o descargar el modelo desde 3Dfindit.");
    }
    throw new Error("No encontre una accion visible de envio a CAD en la ficha actual.");
}
function selectOpenable3dFinditDownloadedFile(cadFlow: Inventor3dFinditCadFlow | null): string | null {
    if (!cadFlow || cadFlow.downloadedFiles.length === 0) {
        return null;
    }
    const preferredExtensions = [".ipt", ".iam", ".step", ".stp", ".sat", ".iges", ".igs", ".stl", ".obj"];
    for (const extension of preferredExtensions) {
        const match = cadFlow.downloadedFiles.find((file) => file.extension.toLowerCase() === extension);
        if (match) {
            return match.path;
        }
    }
    return null;
}
function findNewInventorDocuments(before: InventorDocumentSummary[], after: InventorDocumentSummary[]): InventorDocumentSummary[] {
    const beforeKeys = new Set(before.map((doc) => doc.documentId || doc.fullFileName || doc.name));
    return after.filter((doc) => !beforeKeys.has(doc.documentId || doc.fullFileName || doc.name));
}
server.registerTool("ping", {
    title: "Ping",
    description: "Verifica que el servidor MCP esta vivo y responde.",
    outputSchema: {
        ok: z.boolean(),
        server: z.string(),
        version: z.string(),
        timestamp: z.string(),
    },
}, async () => {
    const structuredContent = {
        ok: true,
        server: "mcp-codex",
        version: "1.23.0",
        timestamp: new Date().toISOString(),
    };
    return {
        content: [
            {
                type: "text",
                text: `Servidor ${structuredContent.server} activo en ${structuredContent.timestamp}.`,
            },
        ],
        structuredContent,
    };
});
server.registerTool("inventor_status", {
    title: "Inventor Status",
    description: "Conecta por COM a Autodesk Inventor y resume el estado de la sesion activa.",
    outputSchema: {
        version: z.string(),
        visible: z.boolean(),
        startedNewSession: z.boolean(),
        connectedToActiveSession: z.boolean(),
        documentsCount: z.number(),
        activeDocument: z
            .object(inventorDocumentSummarySchema.shape)
            .nullable(),
    },
}, async () => {
    const { result } = await getInventorStatus();
    return {
        content: [
            {
                type: "text",
                text: [
                    `Inventor ${result.version}`,
                    `Visible: ${result.visible}`,
                    `Documentos: ${result.documentsCount}`,
                    `Activo: ${result.activeDocument?.name ?? "(ninguno)"}`,
                ].join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_documents", {
    title: "Inventor List Documents",
    description: "Lista los documentos abiertos actualmente en Inventor.",
    outputSchema: {
        documents: z.array(inventorDocumentSummarySchema),
    },
}, async () => {
    const { result } = await listInventorDocuments();
    return {
        content: [
            {
                type: "text",
                text: result.documents.length === 0
                    ? "No hay documentos abiertos."
                    : result.documents.map((doc) => `${doc.name} (${doc.documentTypeName})`).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_3dfindit_status", {
    title: "Inventor 3Dfindit Status",
    description: "Verifica si el add-in 3Dfindit esta cargado en Inventor y lista los comandos expuestos por la integracion.",
    outputSchema: inventor3dFinditStatusSchema,
}, async () => {
    const structuredContent = await getInventor3dFinditStatus();
    return {
        content: [
            {
                type: "text",
                text: [
                    `Add-in: ${structuredContent.addIn.displayName ?? "3Dfindit"}`,
                    `Activo: ${structuredContent.addIn.activated}`,
                    `Comandos: ${structuredContent.commands.length}`,
                ].join("\n"),
            },
        ],
        structuredContent,
    };
});
server.registerTool("inventor_3dfindit_open", {
    title: "Inventor 3Dfindit Open",
    description: "Abre la integracion principal de 3Dfindit en Inventor para buscar modelos y piezas comerciales.",
    outputSchema: {
        command: inventorControlDefinitionSchema,
        activeDocument: inventorDocumentSummarySchema.nullable(),
    },
}, async () => {
    const { result } = await executeInventor3dFinditCommand(INVENTOR_3DFINDIT_COMMANDS.open);
    return {
        content: [
            {
                type: "text",
                text: "Integracion 3Dfindit abierta.",
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_3dfindit_replace", {
    title: "Inventor 3Dfindit Replace",
    description: "Abre el flujo de 3Dfindit para reemplazar la pieza seleccionada por otra pieza de biblioteca.",
    outputSchema: {
        command: inventorControlDefinitionSchema,
        activeDocument: inventorDocumentSummarySchema.nullable(),
    },
}, async () => {
    const { result } = await executeInventor3dFinditCommand(INVENTOR_3DFINDIT_COMMANDS.replace);
    return {
        content: [
            {
                type: "text",
                text: "Flujo de reemplazo 3Dfindit lanzado.",
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_3dfindit_geosearch", {
    title: "Inventor 3Dfindit Geosearch",
    description: "Lanza la busqueda geometrica de 3Dfindit usando la pieza o ensamblaje activo como referencia.",
    outputSchema: {
        command: inventorControlDefinitionSchema,
        activeDocument: inventorDocumentSummarySchema.nullable(),
    },
}, async () => {
    const { result } = await executeInventor3dFinditCommand(INVENTOR_3DFINDIT_COMMANDS.geosearch);
    return {
        content: [
            {
                type: "text",
                text: "Busqueda geometrica 3Dfindit lanzada.",
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_3dfindit_support", {
    title: "Inventor 3Dfindit Support",
    description: "Abre la pantalla de soporte e informacion del sistema de 3Dfindit.",
    outputSchema: {
        command: inventorControlDefinitionSchema,
        activeDocument: inventorDocumentSummarySchema.nullable(),
    },
}, async () => {
    const { result } = await executeInventor3dFinditCommand(INVENTOR_3DFINDIT_COMMANDS.support);
    return {
        content: [
            {
                type: "text",
                text: "Pantalla de soporte 3Dfindit abierta.",
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_3dfindit_info", {
    title: "Inventor 3Dfindit Info",
    description: "Abre la informacion de la interfaz 3Dfindit cargada en Inventor.",
    outputSchema: {
        command: inventorControlDefinitionSchema,
        activeDocument: inventorDocumentSummarySchema.nullable(),
    },
}, async () => {
    const { result } = await executeInventor3dFinditCommand(INVENTOR_3DFINDIT_COMMANDS.info);
    return {
        content: [
            {
                type: "text",
                text: "Informacion de 3Dfindit abierta.",
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("desktop_list_windows", {
    title: "Desktop List Windows",
    description: "Lista ventanas de escritorio visibles a traves de Windows UI Automation. Util para operar interfaces externas como 3Dfindit.",
    inputSchema: {
        search: z.string().optional(),
        processName: z.string().optional(),
        limit: z.number().int().positive().max(500).default(100),
    },
    outputSchema: {
        windows: z.array(desktopUiWindowSchema),
    },
}, async ({ search, processName, limit = 100 }) => {
    const { result } = await listDesktopWindows({
        search,
        processName,
        limit,
    });
    return {
        content: [
            {
                type: "text",
                text: result.windows.length === 0
                    ? "No se encontraron ventanas para ese filtro."
                    : result.windows
                        .map((window) => `${window.title ?? "(sin titulo)"}${window.processName ? ` [${window.processName}]` : ""}`)
                        .join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("desktop_inspect_window", {
    title: "Desktop Inspect Window",
    description: "Inspecciona controles de una ventana mediante Windows UI Automation para identificar campos, botones y enlaces operables.",
    inputSchema: {
        title: z.string().optional(),
        processName: z.string().optional(),
        nativeWindowHandle: z.number().int().nonnegative().optional(),
        search: z.string().optional(),
        limit: z.number().int().positive().max(1000).default(200),
    },
    outputSchema: {
        window: desktopUiWindowSchema,
        elements: z.array(desktopUiElementSchema),
    },
}, async ({ title, processName, nativeWindowHandle, search, limit = 200 }) => {
    const { result } = await inspectDesktopWindow({
        title,
        processName,
        nativeWindowHandle,
        search,
        limit,
    });
    return {
        content: [
            {
                type: "text",
                text: `Ventana: ${result.window.title ?? "(sin titulo)"}\nElementos: ${result.elements.length}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("desktop_set_element_value", {
    title: "Desktop Set Element Value",
    description: "Escribe texto en un control de escritorio que soporte ValuePattern. Sirve para llenar cajas de busqueda o formularios.",
    inputSchema: {
        title: z.string().optional(),
        processName: z.string().optional(),
        nativeWindowHandle: z.number().int().nonnegative().optional(),
        elementIndex: z.number().int().nonnegative().optional(),
        automationId: z.string().optional(),
        name: z.string().optional(),
        className: z.string().optional(),
        controlType: z.string().optional(),
        visibleOnly: z.boolean().default(true),
        value: z.string().min(1),
        submitWithEnter: z.boolean().default(false),
    },
    outputSchema: {
        window: desktopUiWindowSchema,
        element: desktopUiElementSchema,
        value: z.string(),
    },
}, async ({ title, processName, nativeWindowHandle, elementIndex, automationId, name, className, controlType, visibleOnly = true, value, submitWithEnter = false, }) => {
    const { result } = await setDesktopElementValue({
        title,
        processName,
        nativeWindowHandle,
        elementIndex,
        automationId,
        name,
        className,
        controlType,
        visibleOnly,
        value,
        submitWithEnter,
    });
    return {
        content: [
            {
                type: "text",
                text: `Valor escrito en ${result.element.name ?? result.element.automationId ?? result.element.className ?? "control"}.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("desktop_invoke_element", {
    title: "Desktop Invoke Element",
    description: "Invoca o enfoca un control de escritorio. Permite pulsar botones, enlaces y otros controles accesibles via UI Automation.",
    inputSchema: {
        title: z.string().optional(),
        processName: z.string().optional(),
        nativeWindowHandle: z.number().int().nonnegative().optional(),
        elementIndex: z.number().int().nonnegative().optional(),
        automationId: z.string().optional(),
        name: z.string().optional(),
        className: z.string().optional(),
        controlType: z.string().optional(),
        visibleOnly: z.boolean().default(true),
        action: z.enum(["invoke", "focus", "select", "toggle", "expand", "collapse"]).default("invoke"),
    },
    outputSchema: {
        window: desktopUiWindowSchema,
        element: desktopUiElementSchema,
        action: z.string(),
    },
}, async ({ title, processName, nativeWindowHandle, elementIndex, automationId, name, className, controlType, visibleOnly = true, action = "invoke", }) => {
    const { result } = await invokeDesktopElement({
        title,
        processName,
        nativeWindowHandle,
        elementIndex,
        automationId,
        name,
        className,
        controlType,
        visibleOnly,
        action,
    });
    return {
        content: [
            {
                type: "text",
                text: `Accion ${result.action} ejecutada sobre ${result.element.name ?? result.element.automationId ?? result.element.className ?? "control"}.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_3dfindit_search_ui", {
    title: "Inventor 3Dfindit Search UI",
    description: "Abre 3Dfindit, escribe un texto en la caja de busqueda y dispara la busqueda desde la interfaz.",
    inputSchema: {
        query: z.string().min(1),
    },
    outputSchema: {
        query: z.string(),
        window: desktopUiWindowSchema,
        resultSummary: z.string().nullable(),
        results: z.array(inventor3dFinditUiResultSchema),
    },
}, async ({ query }) => {
    await ensureInventor3dFinditWindow();
    const result = await searchInventor3dFinditUiWithRetry(query);
    return {
        content: [
            {
                type: "text",
                text: result.resultSummary
                    ? `${result.resultSummary}\nPrimeros resultados:\n${result.results.map((entry, index) => `${index + 1}. ${entry.title}`).join("\n")}`
                    : `Busqueda lanzada para "${result.query}". Resultados visibles: ${result.results.length}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_3dfindit_list_ui_results", {
    title: "Inventor 3Dfindit List UI Results",
    description: "Lee los resultados visibles en la ventana actual de 3Dfindit usando UI Automation.",
    outputSchema: {
        window: desktopUiWindowSchema,
        resultSummary: z.string().nullable(),
        results: z.array(inventor3dFinditUiResultSchema),
    },
}, async () => {
    const { result } = await listInventor3dFinditUiResults();
    return {
        content: [
            {
                type: "text",
                text: result.resultSummary
                    ? `${result.resultSummary}\n${result.results.map((entry, index) => `${index + 1}. ${entry.title}`).join("\n")}`
                    : result.results.map((entry, index) => `${index + 1}. ${entry.title}`).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_3dfindit_open_ui_result", {
    title: "Inventor 3Dfindit Open UI Result",
    description: "Abre un resultado visible de 3Dfindit por su uiElementIndex obtenido desde inventor_3dfindit_list_ui_results.",
    inputSchema: {
        uiElementIndex: z.number().int().nonnegative(),
    },
    outputSchema: {
        window: desktopUiWindowSchema,
        element: desktopUiElementSchema,
    },
}, async ({ uiElementIndex }) => {
    const { result } = await openInventor3dFinditUiResult(uiElementIndex);
    return {
        content: [
            {
                type: "text",
                text: `Resultado abierto: ${result.element.name ?? result.element.className ?? uiElementIndex}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_3dfindit_find_reference", {
    title: "Inventor 3Dfindit Find Reference",
    description: "Busca una referencia en 3Dfindit, abre el resultado elegido y devuelve la ficha visible con medidas, referencias y acciones.",
    inputSchema: {
        query: z.string().min(1),
        resultNumber: z.number().int().positive().max(12).default(1),
        uiElementIndex: z.number().int().nonnegative().optional(),
        includeOffscreenSpecs: z.boolean().default(true),
        includeOffscreenActions: z.boolean().default(true),
        maxSpecs: z.number().int().positive().max(200).default(40),
        maxLinks: z.number().int().positive().max(100).default(20),
        maxActions: z.number().int().positive().max(100).default(20),
    },
    outputSchema: inventor3dFinditReferenceFlowSchema,
}, async ({ query, resultNumber = 1, uiElementIndex, includeOffscreenSpecs = true, includeOffscreenActions = true, maxSpecs = 40, maxLinks = 20, maxActions = 20, }) => {
    await ensureInventor3dFinditWindow();
    const searchResult = await searchInventor3dFinditUiWithRetry(query);
    const selectedResult = selectInventor3dFinditSearchResult(searchResult.results, {
        resultNumber,
        uiElementIndex,
    });
    await openInventor3dFinditSelectedResult(selectedResult);
    await sleep(1800);
    const page = await inspectInventor3dFinditUiPageWithRetry({
        includeOffscreenSpecs,
        includeOffscreenActions,
        maxSpecs,
        maxLinks,
        maxActions,
    });
    const structuredContent = {
        query,
        window: searchResult.window,
        resultSummary: searchResult.resultSummary,
        results: searchResult.results,
        selectedResult,
        page,
    };
    const specLines = page.specs.slice(0, 10).map((entry) => `${entry.label}: ${entry.value}`);
    const actionLines = page.visibleActions.slice(0, 6).map((entry) => `${entry.label ?? entry.uiElementIndex} [${entry.actionKind}]`);
    const textParts = [
        searchResult.resultSummary ?? `Resultados visibles: ${searchResult.results.length}`,
        `Referencia elegida: ${selectedResult.resultNumber}. ${selectedResult.title}`,
        page.pageTitle ? `Ficha: ${page.pageTitle}` : null,
        specLines.length > 0 ? `Datos:\n${specLines.join("\n")}` : "No se detectaron datos estructurados en la ficha actual.",
        actionLines.length > 0 ? `Acciones:\n${actionLines.join("\n")}` : null,
        page.loginRequired ? "La ficha actual requiere login para algunas acciones de CAD/descarga." : null,
    ].filter((value) => value !== null);
    return {
        content: [
            {
                type: "text",
                text: textParts.join("\n\n"),
            },
        ],
        structuredContent,
    };
});
server.registerTool("inventor_3dfindit_inspect_ui_page", {
    title: "Inventor 3Dfindit Inspect UI Page",
    description: "Lee la ficha visible actual de 3Dfindit para extraer medidas, referencias y acciones operables como CAD o login.",
    inputSchema: {
        includeOffscreenSpecs: z.boolean().default(true),
        includeOffscreenActions: z.boolean().default(false),
        maxSpecs: z.number().int().positive().max(200).default(40),
        maxLinks: z.number().int().positive().max(100).default(20),
        maxActions: z.number().int().positive().max(100).default(20),
    },
    outputSchema: inventor3dFinditUiPageSchema,
}, async ({ includeOffscreenSpecs = true, includeOffscreenActions = false, maxSpecs = 40, maxLinks = 20, maxActions = 20, }) => {
    await ensureInventor3dFinditWindow();
    const { result } = await inspectInventor3dFinditUiPage({
        includeOffscreenSpecs,
        includeOffscreenActions,
        maxSpecs,
        maxLinks,
        maxActions,
    });
    const specLines = result.specs.slice(0, 12).map((entry) => `${entry.label}: ${entry.value}`);
    const actionLines = result.visibleActions.slice(0, 12).map((entry) => `${entry.uiElementIndex}: ${entry.label ?? "(sin etiqueta)"} [${entry.actionKind}]`);
    const textParts = [
        result.pageTitle ? `Ficha: ${result.pageTitle}` : "Ficha de 3Dfindit inspeccionada.",
        result.pageUrl ?? null,
        result.loginRequired ? "La pagina actual requiere login para continuar con algunas acciones." : null,
        specLines.length > 0 ? `Datos:\n${specLines.join("\n")}` : "No se detectaron filas de medidas o referencias en la tabla visible.",
        actionLines.length > 0 ? `Acciones:\n${actionLines.join("\n")}` : "No se detectaron acciones visibles operables.",
    ].filter((value) => value !== null);
    return {
        content: [
            {
                type: "text",
                text: textParts.join("\n\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_3dfindit_invoke_ui_action", {
    title: "Inventor 3Dfindit Invoke UI Action",
    description: "Dispara una accion visible de la pagina actual de 3Dfindit, como CAD, Send to CAD o un paso de login.",
    inputSchema: {
        uiElementIndex: z.number().int().nonnegative().optional(),
        label: z.string().optional(),
        actionKind: z.enum(["download", "send_to_cad", "login", "open"]).optional(),
        visibleOnly: z.boolean().default(true),
    },
    outputSchema: {
        window: desktopUiWindowSchema,
        action: inventor3dFinditUiActionSchema,
    },
}, async ({ uiElementIndex, label, actionKind, visibleOnly = true }) => {
    if (typeof uiElementIndex !== "number" && typeof label !== "string" && typeof actionKind !== "string") {
        throw new Error("Debes indicar uiElementIndex, label o actionKind.");
    }
    await ensureInventor3dFinditWindow();
    const { result } = await invokeInventor3dFinditUiAction({
        uiElementIndex,
        label,
        actionKind,
        visibleOnly,
    });
    return {
        content: [
            {
                type: "text",
                text: `Accion ejecutada: ${result.action.label ?? result.action.uiElementIndex} [${result.action.actionKind}].`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_3dfindit_send_current_reference_to_cad", {
    title: "Inventor 3Dfindit Send Current Reference To CAD",
    description: "En la ficha actual de 3Dfindit elige la mejor accion visible de envio a CAD/descarga, completa el flujo CAD si aparece y reporta archivos o documentos creados.",
    inputSchema: {
        uiElementIndex: z.number().int().nonnegative().optional(),
        preferredLabel: z.string().optional(),
        fallbackToDownload: z.boolean().default(false),
        preferredFormat: z.string().default("inventor"),
        downloadDirectory: z.string().optional(),
        waitForCadFlow: z.boolean().default(true),
        openDownloadedInInventor: z.boolean().default(true),
        timeoutMs: z.number().int().positive().max(300000).default(90000),
    },
    outputSchema: inventor3dFinditSendToCadSchema,
}, async ({ uiElementIndex, preferredLabel, fallbackToDownload = false, preferredFormat = "inventor", downloadDirectory, waitForCadFlow = true, openDownloadedInInventor = true, timeoutMs = 90000 }) => {
    await ensureInventor3dFinditWindow();
    const { result: documentsBeforeResult } = await listInventorDocuments();
    const pageBefore = await inspectInventor3dFinditUiPageWithRetry({
        includeOffscreenSpecs: false,
        includeOffscreenActions: false,
        maxSpecs: 20,
        maxLinks: 20,
        maxActions: 30,
    });
    const selectedAction = selectInventor3dFinditCadAction(pageBefore, {
        uiElementIndex,
        preferredLabel,
        fallbackToDownload,
    });
    await invokeInventor3dFinditUiAction({
        uiElementIndex: selectedAction.uiElementIndex,
        visibleOnly: true,
    });
    await sleep(1800);
    let cadFlow = null;
    let openedDownloadedPath = null;
    let openDownloadedError = null;
    if (waitForCadFlow) {
        try {
            cadFlow = (await completeInventor3dFinditCadFlow({
                preferredFormat,
                downloadDirectory,
                initialInventorDocumentCount: documentsBeforeResult.documents.length,
                timeoutMs,
            })).result;
        }
        catch (error) {
            cadFlow = {
                completed: false,
                status: error instanceof Error ? error.message : "No pude completar el flujo CAD de 3Dfindit.",
                preferredFormat,
                downloadDirectory: downloadDirectory ?? "",
                inventorDocumentDetected: false,
                observedWindows: [],
                invokedSteps: [],
                downloadedFiles: [],
            };
        }
    }
    if (openDownloadedInInventor) {
        const downloadedPath = selectOpenable3dFinditDownloadedFile(cadFlow);
        if (downloadedPath) {
            try {
                const lowerPath = downloadedPath.toLowerCase();
                if (lowerPath.endsWith(".stl") || lowerPath.endsWith(".obj")) {
                    await importInventorMeshFile(downloadedPath);
                }
                else {
                    await openInventorDocument(downloadedPath);
                }
                openedDownloadedPath = downloadedPath;
            }
            catch (error) {
                openDownloadedError = error instanceof Error ? error.message : "No pude abrir el archivo descargado en Inventor.";
            }
        }
    }
    let pageAfter = null;
    try {
        pageAfter = await inspectInventor3dFinditUiPageWithRetry({
            includeOffscreenSpecs: false,
            includeOffscreenActions: false,
            maxSpecs: 20,
            maxLinks: 20,
            maxActions: 30,
        }, 4, 700);
    }
    catch (error) {
        pageAfter = null;
    }
    const { result: documentsAfterResult } = await listInventorDocuments();
    const documentsBefore = documentsBeforeResult.documents;
    const documentsAfter = documentsAfterResult.documents;
    const newDocuments = findNewInventorDocuments(documentsBefore, documentsAfter);
    const structuredContent = {
        selectedAction,
        pageBefore,
        pageAfter,
        cadFlow,
        openedDownloadedPath,
        openDownloadedError,
        documentsBefore,
        documentsAfter,
        newDocuments,
    };
    const pageAfterText = pageAfter?.loginRequired
        ? "Despues de la accion, 3Dfindit quedo en una pantalla que requiere login."
        : pageAfter?.pageTitle
            ? `Despues de la accion, la ficha visible es: ${pageAfter.pageTitle}`
            : null;
    const cadFlowText = cadFlow
        ? [
            `Flujo CAD: ${cadFlow.status}`,
            cadFlow.downloadedFiles.length > 0 ? `Archivos descargados:\n${cadFlow.downloadedFiles.map((file) => file.path).join("\n")}` : null,
            cadFlow.invokedSteps.length > 0 ? `Pasos UI ejecutados: ${cadFlow.invokedSteps.length}` : null,
        ].filter((value) => value !== null).join("\n")
        : null;
    const newDocumentText = newDocuments.length > 0
        ? `Documentos nuevos en Inventor:\n${newDocuments.map((doc) => doc.name).join("\n")}`
        : "No se detectaron documentos nuevos en Inventor.";
    const openDownloadedText = openDownloadedError
        ? `No pude abrir el archivo descargado en Inventor: ${openDownloadedError}`
        : openedDownloadedPath
            ? `Archivo abierto en Inventor: ${openedDownloadedPath}`
            : null;
    return {
        content: [
            {
                type: "text",
                text: [
                    `Accion ejecutada: ${selectedAction.label ?? selectedAction.uiElementIndex} [${selectedAction.actionKind}]`,
                    cadFlowText,
                    openDownloadedText,
                    newDocumentText,
                    pageAfterText,
                ].filter((value) => value !== null).join("\n\n"),
            },
        ],
        structuredContent,
    };
});
server.registerTool("inventor_list_addins", {
    title: "Inventor List Add-Ins",
    description: "Lista los add-ins instalados en Inventor para detectar extensiones como Mesh Enabler o 3Dfindit.",
    inputSchema: {
        search: z.string().optional(),
        activatedOnly: z.boolean().default(false),
        translatorsOnly: z.boolean().default(false),
        limit: z.number().int().positive().max(500).default(100),
    },
    outputSchema: {
        addIns: z.array(inventorApplicationAddInSchema),
    },
}, async ({ search, activatedOnly = false, translatorsOnly = false, limit = 100 }) => {
    const { result } = await listInventorAddIns({
        search,
        activatedOnly,
        translatorsOnly,
        limit,
    });
    return {
        content: [
            {
                type: "text",
                text: result.addIns.length === 0
                    ? "No se encontraron add-ins para ese filtro."
                    : result.addIns
                        .map((addIn) => `${addIn.displayName ?? addIn.classId ?? "(sin nombre)"}${addIn.activated ? " [activo]" : ""}`)
                        .join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_activate_addin", {
    title: "Inventor Activate Add-In",
    description: "Activa un add-in de Inventor por classId/clientId o por nombre visible.",
    inputSchema: {
        classId: z.string().optional(),
        displayName: z.string().optional(),
    },
    outputSchema: {
        addIn: inventorApplicationAddInSchema,
    },
}, async ({ classId, displayName }) => {
    const { result } = await activateInventorAddIn({
        classId,
        displayName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Add-in activo: ${result.addIn.displayName ?? result.addIn.classId ?? "(sin nombre)"}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_autodesk_assistant_status", {
    title: "Inventor Autodesk Assistant Status",
    description: "Verifica si Autodesk Assistant esta disponible en Inventor 2027+, si el add-in esta activo y que comandos expone la sesion actual.",
    inputSchema: {},
    outputSchema: inventorAutodeskAssistantStatusSchema,
}, async () => {
    const { result } = await getInventorAutodeskAssistantStatus();
    return {
        content: [
            {
                type: "text",
                text: !result.available
                    ? "Autodesk Assistant no aparece disponible en esta sesion de Inventor."
                    : [
                        `Autodesk Assistant ${result.activated ? "activo" : "detectado pero no activo"}.`,
                        result.recommendedInternalName ? `Comando recomendado: ${result.recommendedInternalName}` : null,
                        result.enabledCommandNames.length > 0
                            ? `Comandos habilitados: ${result.enabledCommandNames.join(", ")}`
                            : "No detecte comandos habilitados del Assistant en este contexto.",
                    ].filter((value) => value !== null).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_autodesk_assistant_open", {
    title: "Inventor Autodesk Assistant Open",
    description: "Activa Autodesk Assistant y abre su panel dentro de Inventor. Sirve para usarlo como copiloto contextual, no como backend estructurado del MCP.",
    inputSchema: {
        internalName: z.string().optional(),
        synchronous: z.boolean().default(true),
    },
    outputSchema: {
        addIn: inventorApplicationAddInSchema.nullable(),
        command: inventorControlDefinitionSchema,
        activeDocument: inventorDocumentSummarySchema.nullable(),
        availableCommands: z.array(inventorControlDefinitionSchema),
    },
}, async ({ internalName, synchronous = true }) => {
    const { result } = await openInventorAutodeskAssistant({
        internalName,
        synchronous,
    });
    return {
        content: [
            {
                type: "text",
                text: [
                    `Autodesk Assistant abierto con ${result.command.internalName ?? "(sin internalName)"}.`,
                    result.addIn?.activated ? "Add-in activo." : null,
                ].filter((value) => value !== null).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_assembly_mirror_status", {
    title: "Inventor Assembly Mirror Status",
    description: "Verifica si los comandos de Assembly Mirror estan disponibles en la sesion actual y si el contexto del ensamblaje los deja habilitados.",
    inputSchema: {},
    outputSchema: inventorAssemblyMirrorStatusSchema,
}, async () => {
    const { result } = await getInventorAssemblyMirrorStatus();
    return {
        content: [
            {
                type: "text",
                text: !result.available
                    ? "No detecte comandos de Assembly Mirror en esta sesion."
                    : [
                        result.activeDocument ? `Documento activo: ${result.activeDocument.name} (${result.activeDocument.documentTypeName})` : "Sin documento activo.",
                        result.recommendedInternalName ? `Comando recomendado: ${result.recommendedInternalName}` : null,
                        result.enabledCommandNames.length > 0
                            ? `Comandos habilitados: ${result.enabledCommandNames.join(", ")}`
                            : "Los comandos existen, pero no hay ninguno habilitado con el contexto actual.",
                    ].filter((value) => value !== null).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_assembly_mirror_open", {
    title: "Inventor Assembly Mirror Open",
    description: "Abre el comando nativo de Mirror Components en un ensamblaje. En Inventor 2027 este dialogo incluye las mejoras de asociatividad, exclusiones y placement.",
    inputSchema: {
        internalName: z.string().optional(),
        synchronous: z.boolean().default(false),
    },
    outputSchema: {
        activeDocument: inventorDocumentSummarySchema.nullable(),
        command: inventorControlDefinitionSchema,
        availableCommands: z.array(inventorControlDefinitionSchema),
    },
}, async ({ internalName, synchronous = false }) => {
    const { result } = await openInventorAssemblyMirror({
        internalName,
        synchronous,
    });
    return {
        content: [
            {
                type: "text",
                text: `Assembly Mirror ejecutado con ${result.command.internalName ?? "(sin internalName)"}.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_content_center_status", {
    title: "Inventor Content Center Status",
    description: "Verifica los comandos disponibles de Content Center, incluyendo abrir, publicar ensamblajes y reemplazar componentes desde la biblioteca.",
    inputSchema: {},
    outputSchema: inventorContentCenterStatusSchema,
}, async () => {
    const { result } = await getInventorContentCenterStatus();
    return {
        content: [
            {
                type: "text",
                text: !result.available
                    ? "No detecte comandos de Content Center en esta sesion."
                    : [
                        result.activeDocument ? `Documento activo: ${result.activeDocument.name} (${result.activeDocument.documentTypeName})` : "Sin documento activo.",
                        result.recommendedPlaceInternalName ? `Abrir/insertar: ${result.recommendedPlaceInternalName}` : null,
                        result.recommendedPublishAssemblyInternalName ? `Publicar ensamblaje: ${result.recommendedPublishAssemblyInternalName}` : null,
                        result.recommendedReplaceInternalName ? `Reemplazar desde biblioteca: ${result.recommendedReplaceInternalName}` : null,
                    ].filter((value) => value !== null).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_content_center_open", {
    title: "Inventor Content Center Open",
    description: "Abre el dialogo de Place from Content Center para insertar contenido, incluyendo las bibliotecas con assemblies reutilizables de Inventor 2027.",
    inputSchema: {
        internalName: z.string().optional(),
        synchronous: z.boolean().default(false),
    },
    outputSchema: {
        activeDocument: inventorDocumentSummarySchema.nullable(),
        command: inventorControlDefinitionSchema,
        availableCommands: z.array(inventorControlDefinitionSchema),
    },
}, async ({ internalName, synchronous = false }) => {
    const { result } = await openInventorContentCenter({
        internalName,
        synchronous,
    });
    return {
        content: [
            {
                type: "text",
                text: `Content Center abierto con ${result.command.internalName ?? "(sin internalName)"}.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_content_center_publish_assembly", {
    title: "Inventor Content Center Publish Assembly",
    description: "Abre el flujo nativo para publicar el ensamblaje activo en Content Center, una de las novedades destacadas de Inventor 2027.",
    inputSchema: {
        internalName: z.string().optional(),
        synchronous: z.boolean().default(false),
    },
    outputSchema: {
        activeDocument: inventorDocumentSummarySchema.nullable(),
        command: inventorControlDefinitionSchema,
        availableCommands: z.array(inventorControlDefinitionSchema),
    },
}, async ({ internalName, synchronous = false }) => {
    const { result } = await publishInventorAssemblyToContentCenter({
        internalName,
        synchronous,
    });
    return {
        content: [
            {
                type: "text",
                text: `Publicacion de ensamblaje lanzada con ${result.command.internalName ?? "(sin internalName)"}.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_content_center_replace_component", {
    title: "Inventor Content Center Replace Component",
    description: "Abre el reemplazo desde Content Center para la ocurrencia seleccionada en un ensamblaje.",
    inputSchema: {
        internalName: z.string().optional(),
        synchronous: z.boolean().default(false),
    },
    outputSchema: {
        activeDocument: inventorDocumentSummarySchema.nullable(),
        command: inventorControlDefinitionSchema,
        availableCommands: z.array(inventorControlDefinitionSchema),
    },
}, async ({ internalName, synchronous = false }) => {
    const { result } = await replaceInventorOccurrenceFromContentCenter({
        internalName,
        synchronous,
    });
    return {
        content: [
            {
                type: "text",
                text: `Reemplazo desde Content Center lanzado con ${result.command.internalName ?? "(sin internalName)"}.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_commands", {
    title: "Inventor List Commands",
    description: "Lista comandos de Inventor/ControlDefinitions y permite filtrar por add-in, clientId o texto.",
    inputSchema: {
        search: z.string().optional(),
        clientId: z.string().optional(),
        addInClassId: z.string().optional(),
        addInDisplayName: z.string().optional(),
        builtIn: z.boolean().optional(),
        enabledOnly: z.boolean().default(false),
        limit: z.number().int().positive().max(1000).default(100),
    },
    outputSchema: {
        commands: z.array(inventorControlDefinitionSchema),
    },
}, async ({ search, clientId, addInClassId, addInDisplayName, builtIn, enabledOnly = false, limit = 100, }) => {
    const { result } = await listInventorControlDefinitions({
        search,
        clientId,
        addInClassId,
        addInDisplayName,
        builtIn,
        enabledOnly,
        limit,
    });
    return {
        content: [
            {
                type: "text",
                text: result.commands.length === 0
                    ? "No se encontraron comandos para ese filtro."
                    : result.commands
                        .map((command) => `${command.internalName ?? "(sin internalName)"}${command.displayName ? ` - ${command.displayName}` : ""}`)
                        .join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_execute_command", {
    title: "Inventor Execute Command",
    description: "Ejecuta un comando de Inventor por internalName. Muchos comandos de add-ins dependen del contexto y la seleccion actual.",
    inputSchema: {
        internalName: z.string().min(1),
        synchronous: z.boolean().default(true),
        addInClassId: z.string().optional(),
        addInDisplayName: z.string().optional(),
    },
    outputSchema: {
        command: inventorControlDefinitionSchema,
        activeDocument: inventorDocumentSummarySchema.nullable(),
    },
}, async ({ internalName, synchronous = true, addInClassId, addInDisplayName }) => {
    const { result } = await executeInventorCommand({
        internalName,
        synchronous,
        addInClassId,
        addInDisplayName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Comando ejecutado: ${result.command.internalName ?? internalName}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_ensure_document", {
    title: "Inventor Ensure Document",
    description: "Usa el documento activo si coincide el tipo, abre uno por ruta si se indica, o crea uno nuevo solo si hace falta.",
    inputSchema: {
        documentType: z.enum(["part", "assembly", "drawing"]).default("part"),
        filePath: z.string().optional(),
        forceNew: z.boolean().default(false),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        createdDocument: inventorDocumentSummarySchema,
        visible: z.boolean(),
        action: inventorEnsureActionSchema,
        requestedPath: z.string().nullable(),
    },
}, async ({ documentType = "part", filePath, forceNew = false }) => {
    const { result } = await ensureInventorDocument({
        documentType,
        filePath,
        forceNew,
    });
    trackInventorTemporaryDocument(result);
    return {
        content: [
            {
                type: "text",
                text: `${describeInventorDocumentAction(result.action)}: ${result.document.name} (${result.document.documentTypeName})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_document", {
    title: "Inventor Create Document",
    description: "Reutiliza el documento activo si coincide el tipo, abre uno por ruta si se indica, o crea uno nuevo. Usa forceNew=true solo si realmente necesitas otro documento.",
    inputSchema: {
        documentType: z.enum(["part", "assembly", "drawing"]).default("part"),
        filePath: z.string().optional(),
        forceNew: z.boolean().default(false),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        createdDocument: inventorDocumentSummarySchema,
        visible: z.boolean(),
        action: inventorEnsureActionSchema,
        requestedPath: z.string().nullable(),
    },
}, async ({ documentType = "part", filePath, forceNew = false }) => {
    const { result } = filePath || forceNew
        ? await ensureInventorDocument({
            documentType,
            filePath,
            forceNew,
        })
        : await createInventorDocument(documentType);
    trackInventorTemporaryDocument(result);
    return {
        content: [
            {
                type: "text",
                text: `${describeInventorDocumentAction(result.action)}: ${result.document.name} (${result.document.documentTypeName})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_user_parameters", {
    title: "Inventor List User Parameters",
    description: "Lista los parametros de usuario del documento activo de Inventor.",
    outputSchema: {
        document: inventorDocumentSummarySchema,
        parameters: z.array(z.object({
            name: z.string(),
            expression: z.string(),
            units: z.string(),
            value: z.number(),
            comment: z.string(),
        })),
    },
}, async () => {
    const { result } = await listInventorUserParameters();
    return {
        content: [
            {
                type: "text",
                text: result.parameters.length === 0
                    ? `El documento ${result.document.name} no tiene parametros de usuario.`
                    : result.parameters.map((param) => `${param.name} = ${param.expression}`).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_upsert_user_parameters", {
    title: "Inventor Upsert User Parameters",
    description: "Crea o actualiza parametros de usuario en el documento activo de Inventor.",
    inputSchema: {
        parameters: z
            .array(z.object({
            name: z.string().min(1),
            expression: z.string().min(1),
            units: z.string().optional(),
            comment: z.string().optional(),
        }))
            .min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        updatedParameters: z.array(z.object({
            name: z.string(),
            expression: z.string(),
            units: z.string(),
            value: z.number(),
            comment: z.string(),
        })),
    },
}, async ({ parameters }) => {
    const { result } = await upsertInventorUserParameters(parameters);
    return {
        content: [
            {
                type: "text",
                text: result.updatedParameters.map((param) => `${param.name} = ${param.expression}`).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_save_active_document_as", {
    title: "Inventor Save Active Document As",
    description: "Guarda el documento activo de Inventor en una ruta indicada.",
    inputSchema: {
        outputPath: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        savedAs: z.string(),
    },
}, async ({ outputPath }) => {
    const { result } = await saveInventorActiveDocumentAs(outputPath);
    untrackInventorTemporaryDocument(result.document.documentId);
    return {
        content: [
            {
                type: "text",
                text: `Documento guardado en ${result.savedAs}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_close_document", {
    title: "Inventor Close Document",
    description: "Cierra un documento de Inventor por documentId o el activo si no se indica uno. No descarta cambios guardados del usuario por defecto.",
    inputSchema: {
        documentId: z.string().optional(),
        saveChanges: z.boolean().default(false),
    },
    outputSchema: {
        closedDocument: inventorDocumentSummarySchema,
        saveChanges: z.boolean(),
        remainingDocumentsCount: z.number(),
        activeDocument: inventorDocumentSummarySchema.nullable(),
    },
}, async ({ documentId, saveChanges = false }) => {
    const { result } = await closeInventorDocument({
        documentId,
        saveChanges,
    });
    untrackInventorTemporaryDocument(result.closedDocument.documentId);
    return {
        content: [
            {
                type: "text",
                text: `Documento cerrado: ${result.closedDocument.name}. Restantes: ${result.remainingDocumentsCount}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_close_mcp_temp_documents", {
    title: "Inventor Close MCP Temp Documents",
    description: "Cierra los .ipt temporales creados por el MCP que sigan abiertos, sin tocar documentos abiertos por el usuario.",
    inputSchema: {
        saveChanges: z.boolean().default(false),
    },
    outputSchema: {
        closedDocuments: z.array(inventorDocumentSummarySchema),
        skippedDocumentIds: z.array(z.string()),
        saveChanges: z.boolean(),
        remainingTrackedTempCount: z.number(),
    },
}, async ({ saveChanges = false }) => {
    const closedDocuments = [];
    const skippedDocumentIds = [];
    for (const documentId of [...inventorTempDocumentIds]) {
        try {
            const { result } = await closeInventorDocument({
                documentId,
                saveChanges,
            });
            inventorTempDocumentIds.delete(documentId);
            closedDocuments.push(result.closedDocument);
        }
        catch {
            skippedDocumentIds.push(documentId);
        }
    }
    const structuredContent = {
        closedDocuments,
        skippedDocumentIds,
        saveChanges,
        remainingTrackedTempCount: inventorTempDocumentIds.size,
    };
    return {
        content: [
            {
                type: "text",
                text: closedDocuments.length === 0
                    ? "No habia documentos temporales del MCP para cerrar."
                    : `Temporales cerrados: ${closedDocuments.map((doc) => doc.name).join(", ")}`,
            },
        ],
        structuredContent,
    };
});
server.registerTool("inventor_get_active_document", {
    title: "Inventor Get Active Document",
    description: "Resume el documento activo actual de Inventor.",
    outputSchema: {
        document: inventorDocumentSummarySchema,
    },
}, async () => {
    const { result } = await getInventorActiveDocument();
    return {
        content: [
            {
                type: "text",
                text: `${result.document.name} (${result.document.documentTypeName})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_open_document", {
    title: "Inventor Open Document",
    description: "Abre un archivo existente en Inventor y lo activa.",
    inputSchema: {
        filePath: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
    },
}, async ({ filePath }) => {
    const { result } = await openInventorDocument(filePath);
    untrackInventorTemporaryDocument(result.document.documentId);
    return {
        content: [
            {
                type: "text",
                text: `Documento abierto: ${result.document.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_import_mesh_file", {
    title: "Inventor Import Mesh File",
    description: "Importa un archivo STL u OBJ como malla en Inventor y devuelve el resumen de los MeshFeatureSets detectados.",
    inputSchema: {
        filePath: z.string().min(1),
    },
    outputSchema: {
        sourcePath: z.string(),
        sourceFormat: z.enum(["stl", "obj"]),
        document: inventorDocumentSummarySchema,
        meshFeatureSets: z.array(inventorMeshFeatureSetSchema),
    },
}, async ({ filePath }) => {
    const { result } = await importInventorMeshFile(filePath);
    inventorTempDocumentIds.add(result.document.documentId);
    return {
        content: [
            {
                type: "text",
                text: result.meshFeatureSets.length === 0
                    ? `Malla importada en ${result.document.name}, sin MeshFeatureSets visibles en el resumen.`
                    : `Malla importada en ${result.document.name}. Mesh sets: ${result.meshFeatureSets.length}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_mesh_feature_sets", {
    title: "Inventor List Mesh Feature Sets",
    description: "Lista los MeshFeatureSets del documento de pieza activo para preparar flujos con add-ins como Mesh Enabler.",
    outputSchema: {
        document: inventorDocumentSummarySchema,
        meshFeatureSets: z.array(inventorMeshFeatureSetSchema),
    },
}, async () => {
    const { result } = await listInventorMeshFeatureSets();
    return {
        content: [
            {
                type: "text",
                text: result.meshFeatureSets.length === 0
                    ? `El documento ${result.document.name} no tiene MeshFeatureSets.`
                    : result.meshFeatureSets
                        .map((meshSet) => `${meshSet.index}. ${meshSet.name ?? "(sin nombre)"} - entidades: ${meshSet.entityCount}`)
                        .join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_point_clouds", {
    title: "Inventor List Point Clouds",
    description: "Lista los point clouds adjuntos al documento de pieza o ensamblaje activo, incluyendo densidad, escala y conteos visibles.",
    outputSchema: {
        document: inventorDocumentSummarySchema,
        pointClouds: z.array(inventorPointCloudSchema),
    },
}, async () => {
    const { result } = await listInventorPointClouds();
    return {
        content: [
            {
                type: "text",
                text: result.pointClouds.length === 0
                    ? `El documento ${result.document.name} no tiene point clouds adjuntos.`
                    : result.pointClouds
                        .map((pointCloud) => `${pointCloud.name ?? "(sin nombre)"} - visibles ${pointCloud.displayedPointCount}/${pointCloud.totalPointCount}`)
                        .join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_attach_point_cloud", {
    title: "Inventor Attach Point Cloud",
    description: "Adjunta un point cloud RCP o RCS al documento de pieza o ensamblaje activo y permite ajustar escala, traslacion, visibilidad y densidad inicial.",
    inputSchema: {
        pointCloudPath: z.string().min(1),
        scale: z.number().positive().optional(),
        translation: vector3Schema.optional(),
        units: inventorLengthUnitsSchema.default("mm"),
        visible: z.boolean().optional(),
        density: z.number().int().positive().optional(),
        maximumPointCount: z.number().int().positive().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        pointCloud: inventorPointCloudSchema,
    },
}, async ({ pointCloudPath, scale, translation, units = "mm", visible, density, maximumPointCount, }) => {
    const { result } = await attachInventorPointCloud({
        pointCloudPath,
        scale,
        translation,
        units,
        visible,
        density,
        maximumPointCount,
    });
    return {
        content: [
            {
                type: "text",
                text: `Point cloud adjuntado: ${result.pointCloud.name ?? result.pointCloud.sourceFullFileName ?? pointCloudPath}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_inspect_active_document", {
    title: "Inventor Inspect Active Document",
    description: "Inspecciona el documento activo y devuelve su estructura para decidir si conviene editar, borrar o crear features.",
    outputSchema: {
        document: inventorDocumentSummarySchema,
        propertySets: z.array(inventorPropertySetSchema),
        partDetails: z
            .object({
            workPlanes: z.array(z.object({ name: z.string() })),
            workAxes: z.array(z.object({ name: z.string() })),
            workPoints: z.array(z.object({ name: z.string() })),
            sketches: z.array(inventorSketchSummarySchema),
            extrusions: z.array(z.object({ name: z.string() })),
            revolutions: z.array(z.object({ name: z.string() })),
            sweeps: z.array(z.object({ name: z.string() })),
            lofts: z.array(z.object({ name: z.string() })),
            ribs: z.array(z.object({ name: z.string() })),
            holes: z.array(z.object({ name: z.string() })),
            drafts: z.array(z.object({ name: z.string() })),
            shells: z.array(z.object({ name: z.string() })),
            fillets: z.array(z.object({ name: z.string() })),
            chamfers: z.array(z.object({ name: z.string() })),
            mirrors: z.array(z.object({ name: z.string() })),
            combines: z.array(z.object({ name: z.string() })),
            splits: z.array(z.object({ name: z.string() })),
            coils: z.array(z.object({ name: z.string() })),
            rectangularPatterns: z.array(z.object({ name: z.string() })),
            circularPatterns: z.array(z.object({ name: z.string() })),
            surfaceBodiesCount: z.number(),
            userParameters: z.array(inventorUserParameterSchema),
        })
            .nullable(),
        assemblyDetails: z
            .object({
            occurrences: z.array(inventorOccurrenceSchema),
        })
            .nullable(),
        drawingDetails: z
            .object({
            sheets: z.array(z.object({
                name: z.string(),
                size: z.string(),
                drawingViews: z.array(z.object({
                    name: z.string(),
                    scaleString: z.string(),
                })),
            })),
        })
            .nullable(),
    },
}, async () => {
    const { result } = await inspectInventorActiveDocument();
    return {
        content: [
            {
                type: "text",
                text: [
                    `Documento: ${result.document.name} (${result.document.documentTypeName})`,
                    result.partDetails ? `Sketches: ${result.partDetails.sketches.length}` : null,
                    result.assemblyDetails ? `Occurrences: ${result.assemblyDetails.occurrences.length}` : null,
                    result.drawingDetails ? `Sheets: ${result.drawingDetails.sheets.length}` : null,
                ]
                    .filter(Boolean)
                    .join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_bodies", {
    title: "Inventor List Bodies",
    description: "Lista los surface bodies de la pieza activa con sus conteos y volumen antes de aplicar operaciones 3D como shell, combine o split.",
    outputSchema: {
        document: inventorDocumentSummarySchema,
        bodies: z.array(inventorSurfaceBodySchema),
    },
}, async () => {
    const { result } = await listInventorBodies();
    return {
        content: [
            {
                type: "text",
                text: result.bodies.length === 0
                    ? "La pieza activa no tiene bodies."
                    : result.bodies.map((body) => `Body ${body.index}: ${body.faceCount} faces, ${body.edgeCount} edges`).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_validate_part_3d", {
    title: "Inventor Validate Part 3D",
    description: "Busca inconsistencias 3D en la pieza activa, como bodies flotantes, restos pequenos o continuidad dudosa respecto del cuerpo principal. Sirve como chequeo heuristico, pero no sustituye inventor_design_with_review como gate final cuando el cambio es visual o de silueta.",
    inputSchema: {
        floatingBodyThresholdCm: z.number().positive().default(0.02),
        tinyBodyVolumeRatio: z.number().positive().max(1).default(0.02),
        outputDir: z.string().optional(),
        captureViews: z.boolean().default(false),
        captureSectionViews: z.boolean().default(false),
        sectionType: inventorSectionViewTypeSchema.default("half"),
        sectionPlane: z.enum(["xy", "xz", "yz"]).default("xy"),
        sectionWorkPlaneName: z.string().optional(),
        secondSectionPlane: z.enum(["xy", "xz", "yz"]).optional(),
        secondSectionWorkPlaneName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        bodyCount: z.number(),
        primaryBodyIndex: z.number().nullable(),
        floatingBodyIndices: z.array(z.number()),
        suspiciousBodyIndices: z.array(z.number()),
        bodies: z.array(inventorPartBodyValidationSchema),
        bodyDistances: z.array(inventorPartBodyDistanceSchema),
        warnings: z.array(z.string()),
        outputDir: z.string().nullable(),
        capturedViews: z.array(inventorCapturedViewSchema),
        capturedSectionViews: z.array(inventorCapturedViewSchema),
    },
}, async ({ floatingBodyThresholdCm = 0.02, tinyBodyVolumeRatio = 0.02, outputDir, captureViews = false, captureSectionViews = false, sectionType = "half", sectionPlane = "xy", sectionWorkPlaneName, secondSectionPlane, secondSectionWorkPlaneName, }) => {
    const { result } = await validateInventorPart3d({
        floatingBodyThresholdCm,
        tinyBodyVolumeRatio,
        outputDir,
        captureViews,
        captureSectionViews,
        sectionType,
        sectionPlane,
        sectionWorkPlaneName,
        secondSectionPlane,
        secondSectionWorkPlaneName,
    });
    return {
        content: [
            {
                type: "text",
                text: result.warnings.length === 0
                    ? "No se detectaron inconsistencias 3D evidentes en la pieza."
                    : result.warnings.join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_review_part_3d", {
    title: "Inventor Review Part 3D",
    description: "Ejecuta una revision compuesta de la pieza activa: validacion 3D, evidencia visual opcional y hallazgos priorizados.",
    inputSchema: {
        floatingBodyThresholdCm: z.number().positive().default(0.02),
        tinyBodyVolumeRatio: z.number().positive().max(1).default(0.02),
        outputDir: z.string().optional(),
        captureViews: z.boolean().default(true),
        captureSectionViews: z.boolean().default(true),
        sectionType: inventorSectionViewTypeSchema.default("half"),
        sectionPlane: z.enum(["xy", "xz", "yz"]).default("xy"),
        sectionWorkPlaneName: z.string().optional(),
        secondSectionPlane: z.enum(["xy", "xz", "yz"]).optional(),
        secondSectionWorkPlaneName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        summary: z.string(),
        findings: z.array(inventorPart3dReviewFindingSchema),
        recommendedNextSteps: z.array(z.string()),
        validation: z.object({
            document: inventorDocumentSummarySchema,
            bodyCount: z.number(),
            primaryBodyIndex: z.number().nullable(),
            floatingBodyIndices: z.array(z.number()),
            suspiciousBodyIndices: z.array(z.number()),
            bodies: z.array(inventorPartBodyValidationSchema),
            bodyDistances: z.array(inventorPartBodyDistanceSchema),
            warnings: z.array(z.string()),
            outputDir: z.string().nullable(),
            capturedViews: z.array(inventorCapturedViewSchema),
            capturedSectionViews: z.array(inventorCapturedViewSchema),
        }),
    },
}, async ({ floatingBodyThresholdCm = 0.02, tinyBodyVolumeRatio = 0.02, outputDir, captureViews = true, captureSectionViews = true, sectionType = "half", sectionPlane = "xy", sectionWorkPlaneName, secondSectionPlane, secondSectionWorkPlaneName, }) => {
    const { result } = await reviewInventorPart3d({
        floatingBodyThresholdCm,
        tinyBodyVolumeRatio,
        outputDir,
        captureViews,
        captureSectionViews,
        sectionType,
        sectionPlane,
        sectionWorkPlaneName,
        secondSectionPlane,
        secondSectionWorkPlaneName,
    });
    return {
        content: [
            {
                type: "text",
                text: result.findings.length === 0
                    ? result.summary
                    : `${result.summary}\n${result.findings.map((finding) => `- [${finding.severity}] ${finding.message}`).join("\n")}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_multimodal_review_part_3d", {
    title: "Inventor Multimodal Review Part 3D",
    description: "Ejecuta la revision 3D de la pieza activa, genera vistas y secciones, y luego pide al proveedor multimodal configurado, por defecto Ollama local, una auditoria visual para detectar inconsistencias, mejoras posibles y desajustes contra referencias visuales.",
    inputSchema: {
        floatingBodyThresholdCm: z.number().positive().default(0.02),
        tinyBodyVolumeRatio: z.number().positive().max(1).default(0.02),
        outputDir: z.string().optional(),
        captureViews: z.boolean().default(true),
        captureSectionViews: z.boolean().default(true),
        sectionType: inventorSectionViewTypeSchema.default("half"),
        sectionPlane: z.enum(["xy", "xz", "yz"]).default("xy"),
        sectionWorkPlaneName: z.string().optional(),
        secondSectionPlane: z.enum(["xy", "xz", "yz"]).optional(),
        secondSectionWorkPlaneName: z.string().optional(),
        reviewFocus: z.string().optional(),
        referenceImagePaths: z.array(z.string()).default([]),
        referenceImageUrls: z.array(z.string().url()).default([]),
        model: z.string().default(defaultMultimodalModel),
        maxImages: z.number().int().positive().max(16).default(12),
        maxOutputTokens: z.number().int().positive().max(4000).default(1800),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        model: z.string(),
        reviewFocus: z.string().nullable(),
        outputDir: z.string(),
        preparedImages: z.array(inventorPart3dMultimodalPreparedImageSchema),
        referenceImages: z.array(inventorPart3dMultimodalReferenceImageSchema),
        heuristicReview: z.object({
            document: inventorDocumentSummarySchema,
            summary: z.string(),
            findings: z.array(inventorPart3dReviewFindingSchema),
            recommendedNextSteps: z.array(z.string()),
            validation: z.object({
                document: inventorDocumentSummarySchema,
                bodyCount: z.number(),
                primaryBodyIndex: z.number().nullable(),
                floatingBodyIndices: z.array(z.number()),
                suspiciousBodyIndices: z.array(z.number()),
                bodies: z.array(inventorPartBodyValidationSchema),
                bodyDistances: z.array(inventorPartBodyDistanceSchema),
                warnings: z.array(z.string()),
                outputDir: z.string().nullable(),
                capturedViews: z.array(inventorCapturedViewSchema),
                capturedSectionViews: z.array(inventorCapturedViewSchema),
            }),
        }),
        multimodalReview: inventorPart3dMultimodalVisualReviewSchema,
        combinedRecommendedNextSteps: z.array(z.string()),
        openAiResponseId: z.string().nullable(),
        usage: inventorOpenAiUsageSchema.nullable(),
    },
}, async ({ floatingBodyThresholdCm = 0.02, tinyBodyVolumeRatio = 0.02, outputDir, captureViews = true, captureSectionViews = true, sectionType = "half", sectionPlane = "xy", sectionWorkPlaneName, secondSectionPlane, secondSectionWorkPlaneName, reviewFocus, referenceImagePaths = [], referenceImageUrls = [], model = defaultMultimodalModel, maxImages = 12, maxOutputTokens = 1800, }) => {
    const { result } = await multimodalReviewInventorPart3d({
        floatingBodyThresholdCm,
        tinyBodyVolumeRatio,
        outputDir,
        captureViews,
        captureSectionViews,
        sectionType,
        sectionPlane,
        sectionWorkPlaneName,
        secondSectionPlane,
        secondSectionWorkPlaneName,
        reviewFocus,
        referenceImagePaths,
        referenceImageUrls,
        model,
        maxImages,
        maxOutputTokens,
    });
    const visualFindingsText = result.multimodalReview.visualFindings.length === 0
        ? "Sin hallazgos visuales multimodales."
        : result.multimodalReview.visualFindings
            .map((finding) => `- [${finding.severity}/${finding.confidence}] ${finding.title}: ${finding.evidence}`)
            .join("\n");
    return {
        content: [
            {
                type: "text",
                text: [
                    `Modelo: ${result.model}`,
                    `Resumen visual: ${result.multimodalReview.summary}`,
                    `Ajuste respecto de referencias: ${result.multimodalReview.referenceFit}`,
                    result.multimodalReview.implementationGaps.length > 0
                        ? result.multimodalReview.implementationGaps.map((gap) => `- [gap] ${gap}`).join("\n")
                        : null,
                    visualFindingsText,
                ].join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_design_with_review", {
    title: "Inventor Design With Review",
    description: "Ejecuta un checkpoint estricto de modelado sobre la pieza activa: inspeccion, revision 3D, auditoria multimodal opcional con referencias visuales y una decision explicita sobre si puede seguir o debe corregirse. Debe usarse como ultima verificacion antes de afirmar que una pieza quedo terminada o corregida.",
    inputSchema: {
        stageDescription: z.string().optional(),
        floatingBodyThresholdCm: z.number().positive().default(0.02),
        tinyBodyVolumeRatio: z.number().positive().max(1).default(0.02),
        outputDir: z.string().optional(),
        captureViews: z.boolean().default(true),
        captureSectionViews: z.boolean().default(true),
        sectionType: inventorSectionViewTypeSchema.default("half"),
        sectionPlane: z.enum(["xy", "xz", "yz"]).default("xy"),
        sectionWorkPlaneName: z.string().optional(),
        secondSectionPlane: z.enum(["xy", "xz", "yz"]).optional(),
        secondSectionWorkPlaneName: z.string().optional(),
        useMultimodal: z.boolean().default(true),
        reviewFocus: z.string().optional(),
        referenceImagePaths: z.array(z.string()).default([]),
        referenceImageUrls: z.array(z.string().url()).default([]),
        model: z.string().default(defaultMultimodalModel),
        maxImages: z.number().int().positive().max(16).default(12),
        maxOutputTokens: z.number().int().positive().max(4000).default(1800),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        stageDescription: z.string().nullable(),
        decision: inventorDesignReviewDecisionSchema,
        summary: z.string(),
        inspectionSnapshot: inventorPartDesignInspectionSnapshotSchema,
        multimodalStatus: inventorDesignReviewMultimodalStatusSchema,
        multimodalError: z.string().nullable(),
        blockingReasons: z.array(z.string()),
        cautionReasons: z.array(z.string()),
        recommendedActions: z.array(z.string()),
        heuristicReview: z.object({
            document: inventorDocumentSummarySchema,
            summary: z.string(),
            findings: z.array(inventorPart3dReviewFindingSchema),
            recommendedNextSteps: z.array(z.string()),
            validation: z.object({
                document: inventorDocumentSummarySchema,
                bodyCount: z.number(),
                primaryBodyIndex: z.number().nullable(),
                floatingBodyIndices: z.array(z.number()),
                suspiciousBodyIndices: z.array(z.number()),
                bodies: z.array(inventorPartBodyValidationSchema),
                bodyDistances: z.array(inventorPartBodyDistanceSchema),
                warnings: z.array(z.string()),
                outputDir: z.string().nullable(),
                capturedViews: z.array(inventorCapturedViewSchema),
                capturedSectionViews: z.array(inventorCapturedViewSchema),
            }),
        }),
        multimodalAudit: inventorPartDesignMultimodalAuditSchema.nullable(),
    },
}, async ({ stageDescription, floatingBodyThresholdCm = 0.02, tinyBodyVolumeRatio = 0.02, outputDir, captureViews = true, captureSectionViews = true, sectionType = "half", sectionPlane = "xy", sectionWorkPlaneName, secondSectionPlane, secondSectionWorkPlaneName, useMultimodal = true, reviewFocus, referenceImagePaths = [], referenceImageUrls = [], model = defaultMultimodalModel, maxImages = 12, maxOutputTokens = 1800, }) => {
    const { result } = await designWithReviewInventorPart({
        stageDescription,
        floatingBodyThresholdCm,
        tinyBodyVolumeRatio,
        outputDir,
        captureViews,
        captureSectionViews,
        sectionType,
        sectionPlane,
        sectionWorkPlaneName,
        secondSectionPlane,
        secondSectionWorkPlaneName,
        useMultimodal,
        reviewFocus,
        referenceImagePaths,
        referenceImageUrls,
        model,
        maxImages,
        maxOutputTokens,
    });
    return {
        content: [
            {
                type: "text",
                text: [
                    result.summary,
                    result.blockingReasons.length > 0
                        ? result.blockingReasons.map((reason) => `- [blocked] ${reason}`).join("\n")
                        : null,
                    result.cautionReasons.length > 0
                        ? result.cautionReasons.map((reason) => `- [warning] ${reason}`).join("\n")
                        : null,
                ]
                    .filter(Boolean)
                    .join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_part_features", {
    title: "Inventor List Part Features",
    description: "Lista las features de la pieza activa con tipo, estado suppressed y operacion para ayudar a decidir entre editar, suprimir, borrar o crear.",
    outputSchema: {
        document: inventorDocumentSummarySchema,
        features: z.array(inventorPartFeatureListEntrySchema),
    },
}, async () => {
    const { result } = await listInventorPartFeatures();
    return {
        content: [
            {
                type: "text",
                text: result.features.length === 0
                    ? "La pieza activa no tiene features."
                    : result.features.map((feature) => `${feature.name} [${feature.featureType}]`).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_rename_part_feature", {
    title: "Inventor Rename Part Feature",
    description: "Renombra una feature existente de la pieza activa para que el arbol sea mas estable entre iteraciones.",
    inputSchema: {
        featureName: z.string().min(1),
        newName: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: inventorPartFeatureListEntrySchema,
    },
}, async ({ featureName, newName }) => {
    const { result } = await renameInventorPartFeature({
        featureName,
        newName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Feature renombrada: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_set_part_feature_suppressed", {
    title: "Inventor Set Part Feature Suppressed",
    description: "Suprime o reactiva una feature existente de la pieza activa sin recrear el documento.",
    inputSchema: {
        featureName: z.string().min(1),
        suppressed: z.boolean(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: inventorPartFeatureListEntrySchema,
    },
}, async ({ featureName, suppressed }) => {
    const { result } = await setInventorPartFeatureSuppressed({
        featureName,
        suppressed,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.feature.name}: suppressed=${result.feature.suppressed}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_delete_part_feature", {
    title: "Inventor Delete Part Feature",
    description: "Elimina una feature existente de la pieza activa. Prefiere editar o suprimir primero cuando la iteracion no requiera borrarla.",
    inputSchema: {
        featureName: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        deletedFeatureName: z.string(),
    },
}, async ({ featureName }) => {
    const { result } = await deleteInventorPartFeature({
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Feature eliminada: ${result.deletedFeatureName}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_property_sets", {
    title: "Inventor List Property Sets",
    description: "Lista todas las property sets e iProperties del documento activo.",
    outputSchema: {
        document: inventorDocumentSummarySchema,
        propertySets: z.array(inventorPropertySetSchema),
    },
}, async () => {
    const { result } = await listInventorPropertySets();
    return {
        content: [
            {
                type: "text",
                text: result.propertySets.map((set) => `${set.name}: ${set.properties.length} propiedades`).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_upsert_custom_properties", {
    title: "Inventor Upsert Custom Properties",
    description: "Crea o actualiza propiedades personalizadas en el documento activo.",
    inputSchema: {
        properties: z
            .array(z.object({
            name: z.string().min(1),
            value: inventorPropertyValueSchema,
        }))
            .min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        updatedProperties: z.array(inventorPropertyEntrySchema),
    },
}, async ({ properties }) => {
    const { result } = await upsertInventorCustomProperties(properties);
    return {
        content: [
            {
                type: "text",
                text: result.updatedProperties.map((property) => `${property.name} = ${property.value}`).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_sketches", {
    title: "Inventor List Sketches",
    description: "Lista los sketches de la pieza activa para elegir sobre cual iterar sin crear otro.",
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketches: z.array(inventorSketchSummarySchema),
    },
}, async () => {
    const { result } = await listInventorSketches();
    return {
        content: [
            {
                type: "text",
                text: result.sketches.length === 0
                    ? "La pieza activa no tiene sketches."
                    : result.sketches.map((sketch) => `${sketch.name}: ${sketch.entityCount} entidades`).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_inspect_sketch", {
    title: "Inventor Inspect Sketch",
    description: "Inspecciona un sketch existente y devuelve su diagnostico, curvas, texto, imagenes y patrones para poder editarlo sobre el mismo .ipt.",
    inputSchema: {
        sketchName: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        profiles: z.array(inventorSketchProfileSchema),
        constraintStatus: inventorSketchConstraintStatusSchema,
        points: z.array(inventorSketchPointSchema),
        lines: z.array(inventorSketchLineSchema),
        circles: z.array(inventorSketchCircleSchema),
        arcs: z.array(inventorSketchArcSchema),
        ellipses: z.array(inventorSketchEllipseSchema),
        ellipticalArcs: z.array(inventorSketchEllipticalArcSchema),
        splines: z.array(inventorSketchSplineSchema),
        controlPointSplines: z.array(inventorSketchControlPointSplineSchema),
        textBoxes: z.array(inventorSketchTextBoxSchema),
        sketchImages: z.array(inventorSketchImageSchema),
        rectangularPatterns: z.array(inventorSketchRectangularPatternSchema),
        circularPatterns: z.array(inventorSketchCircularPatternSchema),
    },
}, async ({ sketchName }) => {
    const { result } = await inspectInventorSketch(sketchName);
    const profileSummary = result.profiles.length === 0
        ? "sin perfiles materializados"
        : result.profiles.map((profile) => `p${profile.index}: ${profile.pathCount} paths, area=${profile.areaCm2 ?? "n/a"} cm2`).join("; ");
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: estado=${result.constraintStatus.name}, ${result.points.length} puntos, ${result.lines.length} lineas, ${result.circles.length} circulos, ${result.arcs.length} arcos, ${result.ellipses.length} elipses, ${result.ellipticalArcs.length} arcos elipticos, ${result.splines.length} splines, ${result.controlPointSplines.length} control point splines, ${result.textBoxes.length} textos, ${result.sketchImages.length} imagenes, ${result.rectangularPatterns.length} patrones rectangulares y ${result.circularPatterns.length} patrones circulares. ${profileSummary}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_3d_sketches", {
    title: "Inventor List 3D Sketches",
    description: "Lista los 3D sketches de la pieza activa para reutilizar perfiles 3D, rails y secciones extraidas del cuerpo de referencia.",
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketches: z.array(inventor3dSketchSummarySchema),
    },
}, async () => {
    const { result } = await listInventor3dSketches();
    return {
        content: [
            {
                type: "text",
                text: result.sketches.length === 0
                    ? "La pieza activa no tiene 3D sketches."
                    : result.sketches.map((sketch) => `${sketch.name}: ${sketch.profileCount} profiles3D, ${sketch.intersectionCurveCount} curvas de interseccion`).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_inspect_3d_sketch", {
    title: "Inventor Inspect 3D Sketch",
    description: "Inspecciona un 3D sketch para ver cuantos profiles3D e intersection curves tiene antes de usarlo como rail o seccion de loft.",
    inputSchema: {
        sketchName: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventor3dSketchSummarySchema,
        profiles: z.array(inventor3dSketchProfileSchema),
        intersectionCurves: z.array(inventor3dSketchIntersectionCurveSchema),
    },
}, async ({ sketchName }) => {
    const { result } = await inspectInventor3dSketch(sketchName);
    const profileSummary = result.profiles.length === 0
        ? "sin profiles3D"
        : result.profiles.map((profile) => `p${profile.index}: ${profile.pathCount} paths, ${profile.closedPathCount} cerrados`).join("; ");
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: ${result.sketch.profileCount} profiles3D, ${result.sketch.intersectionCurveCount} curvas de interseccion y ${result.sketch.entityCount} entidades 3D. ${profileSummary}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_3d_intersection_curve", {
    title: "Inventor Create 3D Intersection Curve",
    description: "Crea un 3D sketch a partir de la interseccion entre un body y un work plane para extraer secciones guiadas desde un modelo de referencia.",
    inputSchema: {
        bodyIndex: z.number().int().positive().default(1),
        plane: z.enum(["xy", "xz", "yz"]).default("xy").optional(),
        workPlaneName: z.string().optional(),
        sketchName: z.string().optional(),
        createProfile: z.boolean().default(true).optional(),
        profileMode: z.enum(["auto", "solid", "surface"]).default("auto").optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventor3dSketchSummarySchema,
        bodyIndex: z.number(),
        workPlaneName: z.string(),
        createdProfile: z.boolean(),
        profiles: z.array(inventor3dSketchProfileSchema),
        intersectionCurves: z.array(inventor3dSketchIntersectionCurveSchema),
    },
}, async ({ bodyIndex = 1, plane = "xy", workPlaneName, sketchName, createProfile = true, profileMode = "auto" }) => {
    const { result } = await createInventor3dIntersectionCurve({
        bodyIndex,
        plane,
        workPlaneName,
        sketchName,
        createProfile,
        profileMode,
    });
    return {
        content: [
            {
                type: "text",
                text: `3D sketch creado: ${result.sketch.name} sobre ${result.workPlaneName} con ${result.profiles.length} profiles3D y ${result.intersectionCurves.length} curvas de interseccion`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_projected_cut_section", {
    title: "Inventor Create Projected Cut Section",
    description: "Crea un sketch planar con Project Cut Edges sobre un work plane y materializa perfiles 2D seleccionables por indice para usar luego en lofts.",
    inputSchema: {
        plane: z.enum(["xy", "xz", "yz"]).default("xy").optional(),
        workPlaneName: z.string().optional(),
        sketchName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        workPlaneName: z.string(),
        projectedCutCount: z.number(),
        projectedCutEntityCount: z.number(),
        combinedProfileIndex: z.number().nullable(),
        loopProfileIndices: z.array(z.number()),
        loopSketches: z.array(inventorProjectedCutLoopSketchSchema),
        profiles: z.array(inventorSketchProfileSchema),
    },
}, async ({ plane = "xy", workPlaneName, sketchName }) => {
    const { result } = await createInventorProjectedCutSection({
        plane,
        workPlaneName,
        sketchName,
    });
    const loopSketchSummary = result.loopSketches.length === 0
        ? "sin loop sketches auxiliares"
        : result.loopSketches.map((entry) => `${entry.sketchName}(p${entry.profileIndex})`).join(", ");
    return {
        content: [
            {
                type: "text",
                text: `Seccion planar creada: ${result.sketch.name} sobre ${result.workPlaneName} con ${result.profiles.length} perfiles base. combined=${result.combinedProfileIndex ?? "n/a"}, loopProfiles=${result.loopProfileIndices.join(", ") || "ninguno"}, loopSketches=${loopSketchSummary}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_rename_sketch", {
    title: "Inventor Rename Sketch",
    description: "Renombra un sketch existente para estabilizar las referencias entre iteraciones.",
    inputSchema: {
        sketchName: z.string().min(1),
        newName: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
    },
}, async ({ sketchName, newName }) => {
    const { result } = await renameInventorSketch({
        sketchName,
        newName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Sketch renombrado: ${result.sketch.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_delete_sketch", {
    title: "Inventor Delete Sketch",
    description: "Borra un sketch completo de la pieza activa. Si el sketch esta referenciado por features existentes, Inventor puede rechazar el borrado.",
    inputSchema: {
        name: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        deletedSketchName: z.string(),
    },
}, async ({ name }) => {
    const { result } = await deleteInventorSketch({ name });
    return {
        content: [
            {
                type: "text",
                text: `Sketch borrado: ${result.deletedSketchName}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_planar_sketch", {
    title: "Inventor Create Planar Sketch",
    description: "Crea un sketch 2D en una pieza activa usando puntos, lineas, rectangulos, slots, poligonos, arcos, elipses, splines, texto, imagenes y circulos parametrizados.",
    inputSchema: {
        sketchName: z.string().optional(),
        plane: z.enum(["xy", "xz", "yz"]).default("xy"),
        workPlaneName: z.string().optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        entities: z.array(inventorSketchEntitySchema).min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
    },
}, async ({ sketchName, plane = "xy", workPlaneName, units = "mm", entities }) => {
    const { result } = await createInventorPlanarSketch({
        sketchName,
        plane,
        workPlaneName,
        units,
        entities,
    });
    return {
        content: [
            {
                type: "text",
                text: `Sketch ${result.sketch.name} creado en ${result.sketch.planeName} con ${result.sketch.entityCount} entidades.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_entities", {
    title: "Inventor Add Sketch Entities",
    description: "Agrega puntos, lineas, rectangulos, slots, poligonos, arcos, elipses, splines, texto, imagenes o circulos a un sketch existente del documento activo.",
    inputSchema: {
        sketchName: z.string().min(1),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        entities: z.array(inventorSketchEntitySchema).min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        addedEntityCount: z.number(),
    },
}, async ({ sketchName, units = "mm", entities }) => {
    const { result } = await addInventorSketchEntities({
        sketchName,
        units,
        entities,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: ${result.addedEntityCount} entidades agregadas.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_delete_sketch_entities", {
    title: "Inventor Delete Sketch Entities",
    description: "Borra puntos, lineas, circulos, arcos, elipses, splines, textos e imagenes de un sketch existente usando indices por coleccion, sin recrear el sketch.",
    inputSchema: {
        sketchName: z.string().min(1),
        pointIndices: z.array(z.number().int().positive()).optional(),
        lineIndices: z.array(z.number().int().positive()).optional(),
        circleIndices: z.array(z.number().int().positive()).optional(),
        arcIndices: z.array(z.number().int().positive()).optional(),
        ellipseIndices: z.array(z.number().int().positive()).optional(),
        ellipticalArcIndices: z.array(z.number().int().positive()).optional(),
        splineIndices: z.array(z.number().int().positive()).optional(),
        controlPointSplineIndices: z.array(z.number().int().positive()).optional(),
        textBoxIndices: z.array(z.number().int().positive()).optional(),
        sketchImageIndices: z.array(z.number().int().positive()).optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        deletedPointCount: z.number(),
        deletedLineCount: z.number(),
        deletedCircleCount: z.number(),
        deletedArcCount: z.number(),
        deletedEllipseCount: z.number(),
        deletedEllipticalArcCount: z.number(),
        deletedSplineCount: z.number(),
        deletedControlPointSplineCount: z.number(),
        deletedTextBoxCount: z.number(),
        deletedSketchImageCount: z.number(),
    },
}, async ({ sketchName, pointIndices, lineIndices, circleIndices, arcIndices, ellipseIndices, ellipticalArcIndices, splineIndices, controlPointSplineIndices, textBoxIndices, sketchImageIndices, }) => {
    const { result } = await deleteInventorSketchEntities({
        sketchName,
        pointIndices,
        lineIndices,
        circleIndices,
        arcIndices,
        ellipseIndices,
        ellipticalArcIndices,
        splineIndices,
        controlPointSplineIndices,
        textBoxIndices,
        sketchImageIndices,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: ${result.deletedPointCount} puntos, ${result.deletedLineCount} lineas, ${result.deletedCircleCount} circulos, ${result.deletedArcCount} arcos, ${result.deletedEllipseCount} elipses, ${result.deletedEllipticalArcCount} arcos elipticos, ${result.deletedSplineCount} splines, ${result.deletedControlPointSplineCount} control point splines, ${result.deletedTextBoxCount} textos y ${result.deletedSketchImageCount} imagenes borrados.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sketch_point", {
    title: "Inventor Edit Sketch Point",
    description: "Edita un punto de sketch existente moviendolo o cambiando su estado holeCenter.",
    inputSchema: {
        sketchName: z.string().min(1),
        pointIndex: z.number().int().positive(),
        point: point2Schema.optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        holeCenter: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        point: inventorSketchPointSchema,
    },
}, async ({ sketchName, pointIndex, point, units = "mm", holeCenter }) => {
    const { result } = await editInventorSketchPoint({
        sketchName,
        pointIndex,
        point,
        units,
        holeCenter,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: punto ${result.point.index} editado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sketch_line", {
    title: "Inventor Edit Sketch Line",
    description: "Edita una linea existente dentro de un sketch del documento activo moviendo sus puntos o cambiando construction.",
    inputSchema: {
        sketchName: z.string().min(1),
        lineIndex: z.number().int().positive(),
        start: point2Schema.optional(),
        end: point2Schema.optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        construction: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        line: inventorSketchLineSchema,
    },
}, async ({ sketchName, lineIndex, start, end, units = "mm", construction }) => {
    const { result } = await editInventorSketchLine({
        sketchName,
        lineIndex,
        start,
        end,
        units,
        construction,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: linea ${result.line.index} editada.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sketch_circle", {
    title: "Inventor Edit Sketch Circle",
    description: "Edita un circulo existente dentro de un sketch del documento activo cambiando centro, radio o construction.",
    inputSchema: {
        sketchName: z.string().min(1),
        circleIndex: z.number().int().positive(),
        center: point2Schema.optional(),
        radius: z.number().positive().optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        construction: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        circle: inventorSketchCircleSchema,
    },
}, async ({ sketchName, circleIndex, center, radius, units = "mm", construction }) => {
    const { result } = await editInventorSketchCircle({
        sketchName,
        circleIndex,
        center,
        radius,
        units,
        construction,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: circulo ${result.circle.index} editado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sketch_arc", {
    title: "Inventor Edit Sketch Arc",
    description: "Edita un arco existente dentro de un sketch del documento activo moviendo centro, inicio o fin.",
    inputSchema: {
        sketchName: z.string().min(1),
        arcIndex: z.number().int().positive(),
        center: point2Schema.optional(),
        start: point2Schema.optional(),
        end: point2Schema.optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        construction: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        arc: inventorSketchArcSchema,
    },
}, async ({ sketchName, arcIndex, center, start, end, units = "mm", construction }) => {
    const { result } = await editInventorSketchArc({
        sketchName,
        arcIndex,
        center,
        start,
        end,
        units,
        construction,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: arco ${result.arc.index} editado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sketch_ellipse", {
    title: "Inventor Edit Sketch Ellipse",
    description: "Edita una elipse existente dentro de un sketch del documento activo cambiando centro, radios o construction.",
    inputSchema: {
        sketchName: z.string().min(1),
        ellipseIndex: z.number().int().positive(),
        center: point2Schema.optional(),
        majorRadius: z.number().positive().optional(),
        minorRadius: z.number().positive().optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        construction: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        ellipse: inventorSketchEllipseSchema,
    },
}, async ({ sketchName, ellipseIndex, center, majorRadius, minorRadius, units = "mm", construction }) => {
    const { result } = await editInventorSketchEllipse({
        sketchName,
        ellipseIndex,
        center,
        majorRadius,
        minorRadius,
        units,
        construction,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: elipse ${result.ellipse.index} editada.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sketch_elliptical_arc", {
    title: "Inventor Edit Sketch Elliptical Arc",
    description: "Edita un arco eliptico existente dentro de un sketch del documento activo cambiando centro, radios o construction.",
    inputSchema: {
        sketchName: z.string().min(1),
        ellipticalArcIndex: z.number().int().positive(),
        center: point2Schema.optional(),
        majorRadius: z.number().positive().optional(),
        minorRadius: z.number().positive().optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        construction: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        ellipticalArc: inventorSketchEllipticalArcSchema,
    },
}, async ({ sketchName, ellipticalArcIndex, center, majorRadius, minorRadius, units = "mm", construction }) => {
    const { result } = await editInventorSketchEllipticalArc({
        sketchName,
        ellipticalArcIndex,
        center,
        majorRadius,
        minorRadius,
        units,
        construction,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: arco eliptico ${result.ellipticalArc.index} editado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sketch_spline", {
    title: "Inventor Edit Sketch Spline",
    description: "Edita una fit spline existente dentro de un sketch cambiando construction, closed o tension.",
    inputSchema: {
        sketchName: z.string().min(1),
        splineIndex: z.number().int().positive(),
        construction: z.boolean().optional(),
        closed: z.boolean().optional(),
        tension: z.number().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        spline: inventorSketchSplineSchema,
    },
}, async ({ sketchName, splineIndex, construction, closed, tension }) => {
    const { result } = await editInventorSketchSpline({
        sketchName,
        splineIndex,
        construction,
        closed,
        tension,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: spline ${result.spline.index} editada.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sketch_control_point_spline", {
    title: "Inventor Edit Sketch Control Point Spline",
    description: "Edita una control point spline existente dentro de un sketch cambiando construction.",
    inputSchema: {
        sketchName: z.string().min(1),
        controlPointSplineIndex: z.number().int().positive(),
        construction: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        controlPointSpline: inventorSketchControlPointSplineSchema,
    },
}, async ({ sketchName, controlPointSplineIndex, construction }) => {
    const { result } = await editInventorSketchControlPointSpline({
        sketchName,
        controlPointSplineIndex,
        construction,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: control point spline ${result.controlPointSpline.index} editada.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sketch_text_box", {
    title: "Inventor Edit Sketch Text Box",
    description: "Edita un text box existente dentro de un sketch cambiando texto, origen, tamano o boundaries.",
    inputSchema: {
        sketchName: z.string().min(1),
        textBoxIndex: z.number().int().positive(),
        text: z.string().optional(),
        formattedText: z.string().optional(),
        origin: point2Schema.optional(),
        width: z.number().positive().optional(),
        height: z.number().positive().optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        showBoundaries: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        textBox: inventorSketchTextBoxSchema,
    },
}, async ({ sketchName, textBoxIndex, text, formattedText, origin, width, height, units = "mm", showBoundaries }) => {
    const { result } = await editInventorSketchTextBox({
        sketchName,
        textBoxIndex,
        text,
        formattedText,
        origin,
        width,
        height,
        units,
        showBoundaries,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: text box ${result.textBox.index} editado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sketch_image", {
    title: "Inventor Edit Sketch Image",
    description: "Edita una imagen de sketch existente cambiando posicion, tamano, visibilidad o transparencia.",
    inputSchema: {
        sketchName: z.string().min(1),
        sketchImageIndex: z.number().int().positive(),
        position: point2Schema.optional(),
        width: z.number().positive().optional(),
        height: z.number().positive().optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        visible: z.boolean().optional(),
        transparent: z.boolean().optional(),
        name: z.string().min(1).optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        sketchImage: inventorSketchImageSchema,
    },
}, async ({ sketchName, sketchImageIndex, position, width, height, units = "mm", visible, transparent, name }) => {
    const { result } = await editInventorSketchImage({
        sketchName,
        sketchImageIndex,
        position,
        width,
        height,
        units,
        visible,
        transparent,
        name,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: imagen ${result.sketchImage.index} editada.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_move_sketch_objects", {
    title: "Inventor Move Sketch Objects",
    description: "Mueve entidades 2D existentes dentro de un sketch, opcionalmente copiandolas.",
    inputSchema: {
        sketchName: z.string().min(1),
        entities: z.array(inventorSketchEntityReferenceSchema).min(1),
        vector: point2Schema,
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        copy: z.boolean().default(false),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        transform: inventorSketchTransformSchema,
    },
}, async ({ sketchName, entities, vector, units = "mm", copy = false }) => {
    const { result } = await moveInventorSketchObjects({
        sketchName,
        entities,
        vector,
        units,
        copy,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: ${result.transform.affectedEntityCount} entidades movidas.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_rotate_sketch_objects", {
    title: "Inventor Rotate Sketch Objects",
    description: "Rota entidades 2D existentes dentro de un sketch, opcionalmente copiandolas.",
    inputSchema: {
        sketchName: z.string().min(1),
        entities: z.array(inventorSketchEntityReferenceSchema).min(1),
        center: point2Schema,
        angleDegrees: z.number(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        copy: z.boolean().default(false),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        transform: inventorSketchTransformSchema,
    },
}, async ({ sketchName, entities, center, angleDegrees, units = "mm", copy = false }) => {
    const { result } = await rotateInventorSketchObjects({
        sketchName,
        entities,
        center,
        angleDegrees,
        units,
        copy,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: ${result.transform.affectedEntityCount} entidades rotadas.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_offset_sketch_entities", {
    title: "Inventor Offset Sketch Entities",
    description: "Genera offset 2D de entidades del sketch a una distancia fija.",
    inputSchema: {
        sketchName: z.string().min(1),
        entities: z.array(inventorSketchEntityReferenceSchema).min(1),
        distance: z.number().positive(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        naturalOffsetDirection: z.boolean().default(true),
        includeConnectedEntities: z.boolean().default(false),
        createOffsetConstraints: z.boolean().default(true),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        offset: inventorSketchOffsetSchema,
    },
}, async ({ sketchName, entities, distance, units = "mm", naturalOffsetDirection = true, includeConnectedEntities = false, createOffsetConstraints = true, }) => {
    const { result } = await offsetInventorSketchEntities({
        sketchName,
        entities,
        distance,
        units,
        naturalOffsetDirection,
        includeConnectedEntities,
        createOffsetConstraints,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: offset creado para ${result.offset.affectedEntityCount} entidades.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_offset_sketch_entities_to_point", {
    title: "Inventor Offset Sketch Entities To Point",
    description: "Genera offset 2D de entidades del sketch usando un punto objetivo para definir el lado del offset.",
    inputSchema: {
        sketchName: z.string().min(1),
        entities: z.array(inventorSketchEntityReferenceSchema).min(1),
        offsetPoint: point2Schema,
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        includeConnectedEntities: z.boolean().default(false),
        createOffsetConstraints: z.boolean().default(true),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        offset: inventorSketchOffsetByPointSchema,
    },
}, async ({ sketchName, entities, offsetPoint, units = "mm", includeConnectedEntities = false, createOffsetConstraints = true, }) => {
    const { result } = await offsetInventorSketchEntitiesByPoint({
        sketchName,
        entities,
        offsetPoint,
        units,
        includeConnectedEntities,
        createOffsetConstraints,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: offset por punto creado para ${result.offset.affectedEntityCount} entidades.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_fillet", {
    title: "Inventor Add Sketch Fillet",
    description: "Crea un fillet 2D entre dos lineas existentes del sketch activo.",
    inputSchema: {
        sketchName: z.string().min(1),
        lineIndexOne: z.number().int().positive(),
        lineIndexTwo: z.number().int().positive(),
        nearPointOne: point2Schema,
        nearPointTwo: point2Schema,
        radius: z.number().positive(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        arc: inventorSketchArcSchema,
    },
}, async ({ sketchName, lineIndexOne, lineIndexTwo, nearPointOne, nearPointTwo, radius, units = "mm" }) => {
    const { result } = await addInventorSketchFillet({
        sketchName,
        lineIndexOne,
        lineIndexTwo,
        nearPointOne,
        nearPointTwo,
        radius,
        units,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: fillet 2D creado como arco ${result.arc.index}.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_pattern_sketch_rectangular", {
    title: "Inventor Pattern Sketch Rectangular",
    description: "Crea un patron rectangular dentro de un sketch a partir de entidades 2D existentes.",
    inputSchema: {
        sketchName: z.string().min(1),
        entities: z.array(inventorSketchEntityReferenceSchema).min(1),
        xDirectionEntity: inventorSketchEntityReferenceSchema,
        xCount: z.number().int().min(1),
        xSpacing: z.number().nonnegative(),
        yDirectionEntity: inventorSketchEntityReferenceSchema.optional(),
        yCount: z.number().int().min(1).optional(),
        ySpacing: z.number().nonnegative().optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        naturalXDirection: z.boolean().default(true),
        xDirectionSymmetric: z.boolean().default(false),
        naturalYDirection: z.boolean().default(true),
        yDirectionSymmetric: z.boolean().default(false),
        associative: z.boolean().default(true),
        fitted: z.boolean().default(false),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        pattern: inventorSketchRectangularPatternSchema,
    },
}, async ({ sketchName, entities, xDirectionEntity, xCount, xSpacing, yDirectionEntity, yCount, ySpacing, units = "mm", naturalXDirection = true, xDirectionSymmetric = false, naturalYDirection = true, yDirectionSymmetric = false, associative = true, fitted = false, }) => {
    const { result } = await rectangularPatternInventorSketch({
        sketchName,
        entities,
        xDirectionEntity,
        xCount,
        xSpacing,
        yDirectionEntity,
        yCount,
        ySpacing,
        units,
        naturalXDirection,
        xDirectionSymmetric,
        naturalYDirection,
        yDirectionSymmetric,
        associative,
        fitted,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: patron rectangular ${result.pattern.index} creado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sketch_pattern_rectangular", {
    title: "Inventor Edit Sketch Pattern Rectangular",
    description: "Edita conteos, separaciones y banderas de un patron rectangular existente dentro del sketch.",
    inputSchema: {
        sketchName: z.string().min(1),
        patternIndex: z.number().int().positive(),
        xCount: z.number().int().min(1).optional(),
        xSpacing: z.number().nonnegative().optional(),
        yCount: z.number().int().min(1).optional(),
        ySpacing: z.number().nonnegative().optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        naturalXDirection: z.boolean().optional(),
        xDirectionSymmetric: z.boolean().optional(),
        naturalYDirection: z.boolean().optional(),
        yDirectionSymmetric: z.boolean().optional(),
        associative: z.boolean().optional(),
        fitted: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        pattern: inventorSketchRectangularPatternSchema,
    },
}, async ({ sketchName, patternIndex, xCount, xSpacing, yCount, ySpacing, units = "mm", naturalXDirection, xDirectionSymmetric, naturalYDirection, yDirectionSymmetric, associative, fitted, }) => {
    const { result } = await editInventorSketchRectangularPattern({
        sketchName,
        patternIndex,
        xCount,
        xSpacing,
        yCount,
        ySpacing,
        units,
        naturalXDirection,
        xDirectionSymmetric,
        naturalYDirection,
        yDirectionSymmetric,
        associative,
        fitted,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: patron rectangular ${result.pattern.index} editado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_pattern_sketch_circular", {
    title: "Inventor Pattern Sketch Circular",
    description: "Crea un patron circular dentro de un sketch a partir de entidades 2D existentes.",
    inputSchema: {
        sketchName: z.string().min(1),
        entities: z.array(inventorSketchEntityReferenceSchema).min(1),
        axisEntity: inventorSketchEntityReferenceSchema,
        count: z.number().int().min(1),
        angleDegrees: z.number().default(360),
        naturalAxisDirection: z.boolean().default(true),
        symmetric: z.boolean().default(false),
        associative: z.boolean().default(true),
        fitted: z.boolean().default(false),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        pattern: inventorSketchCircularPatternSchema,
    },
}, async ({ sketchName, entities, axisEntity, count, angleDegrees = 360, naturalAxisDirection = true, symmetric = false, associative = true, fitted = false, }) => {
    const { result } = await circularPatternInventorSketch({
        sketchName,
        entities,
        axisEntity,
        count,
        angleDegrees,
        naturalAxisDirection,
        symmetric,
        associative,
        fitted,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: patron circular ${result.pattern.index} creado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sketch_pattern_circular", {
    title: "Inventor Edit Sketch Pattern Circular",
    description: "Edita conteo, angulo y banderas de un patron circular existente dentro del sketch.",
    inputSchema: {
        sketchName: z.string().min(1),
        patternIndex: z.number().int().positive(),
        count: z.number().int().min(1).optional(),
        angleDegrees: z.number().optional(),
        naturalAxisDirection: z.boolean().optional(),
        symmetric: z.boolean().optional(),
        associative: z.boolean().optional(),
        fitted: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        pattern: inventorSketchCircularPatternSchema,
    },
}, async ({ sketchName, patternIndex, count, angleDegrees, naturalAxisDirection, symmetric, associative, fitted }) => {
    const { result } = await editInventorSketchCircularPattern({
        sketchName,
        patternIndex,
        count,
        angleDegrees,
        naturalAxisDirection,
        symmetric,
        associative,
        fitted,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: patron circular ${result.pattern.index} editado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_sketch_constraints", {
    title: "Inventor List Sketch Constraints",
    description: "Lista los constraints geometricos de un sketch existente para decidir si conviene agregar o borrar alguno.",
    inputSchema: {
        sketchName: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        constraints: z.array(inventorSketchConstraintSchema),
    },
}, async ({ sketchName }) => {
    const { result } = await listInventorSketchConstraints(sketchName);
    return {
        content: [
            {
                type: "text",
                text: result.constraints.length === 0
                    ? `${result.sketch.name}: sin constraints geometricos.`
                    : result.constraints.map((constraint) => `${constraint.index}: ${constraint.constraintType}`).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_line_constraint", {
    title: "Inventor Add Sketch Line Constraint",
    description: "Agrega un constraint horizontal, vertical, parallel, perpendicular o collinear entre lineas del sketch activo.",
    inputSchema: {
        sketchName: z.string().min(1),
        constraintType: z.enum(["horizontal", "vertical", "parallel", "perpendicular", "collinear"]),
        lineIndex: z.number().int().positive().optional(),
        lineIndexOne: z.number().int().positive().optional(),
        lineIndexTwo: z.number().int().positive().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        constraint: inventorSketchConstraintSchema,
    },
}, async ({ sketchName, constraintType, lineIndex, lineIndexOne, lineIndexTwo }) => {
    const { result } = await addInventorSketchLineConstraint({
        sketchName,
        constraintType,
        lineIndex,
        lineIndexOne,
        lineIndexTwo,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: constraint ${result.constraint.constraintType} agregado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_equal_length_constraint", {
    title: "Inventor Add Sketch Equal Length Constraint",
    description: "Iguala la longitud de dos lineas del sketch activo.",
    inputSchema: {
        sketchName: z.string().min(1),
        lineIndexOne: z.number().int().positive(),
        lineIndexTwo: z.number().int().positive(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        constraint: inventorSketchConstraintSchema,
    },
}, async ({ sketchName, lineIndexOne, lineIndexTwo }) => {
    const { result } = await addInventorSketchEqualLengthConstraint({
        sketchName,
        lineIndexOne,
        lineIndexTwo,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: constraint equal_length agregado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_symmetry_constraint", {
    title: "Inventor Add Sketch Symmetry Constraint",
    description: "Agrega simetria entre dos lineas usando una tercera linea como eje dentro del sketch activo.",
    inputSchema: {
        sketchName: z.string().min(1),
        lineIndexOne: z.number().int().positive(),
        lineIndexTwo: z.number().int().positive(),
        symmetryLineIndex: z.number().int().positive(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        constraint: inventorSketchConstraintSchema,
    },
}, async ({ sketchName, lineIndexOne, lineIndexTwo, symmetryLineIndex }) => {
    const { result } = await addInventorSketchSymmetryConstraint({
        sketchName,
        lineIndexOne,
        lineIndexTwo,
        symmetryLineIndex,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: constraint symmetry agregado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_tangent_constraint", {
    title: "Inventor Add Sketch Tangent Constraint",
    description: "Agrega tangencia entre una linea y un circulo, o entre dos circulos del sketch activo.",
    inputSchema: {
        sketchName: z.string().min(1),
        entityOne: inventorSketchEntityReferenceSchema,
        entityTwo: inventorSketchEntityReferenceSchema,
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        constraint: inventorSketchConstraintSchema,
    },
}, async ({ sketchName, entityOne, entityTwo }) => {
    const { result } = await addInventorSketchTangentConstraint({
        sketchName,
        entityOne,
        entityTwo,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: constraint tangent agregado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_concentric_constraint", {
    title: "Inventor Add Sketch Concentric Constraint",
    description: "Agrega concentricidad entre dos circulos del sketch activo.",
    inputSchema: {
        sketchName: z.string().min(1),
        circleIndexOne: z.number().int().positive(),
        circleIndexTwo: z.number().int().positive(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        constraint: inventorSketchConstraintSchema,
    },
}, async ({ sketchName, circleIndexOne, circleIndexTwo }) => {
    const { result } = await addInventorSketchConcentricConstraint({
        sketchName,
        circleIndexOne,
        circleIndexTwo,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: constraint concentric agregado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_equal_radius_constraint", {
    title: "Inventor Add Sketch Equal Radius Constraint",
    description: "Iguala el radio de dos circulos del sketch activo.",
    inputSchema: {
        sketchName: z.string().min(1),
        circleIndexOne: z.number().int().positive(),
        circleIndexTwo: z.number().int().positive(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        constraint: inventorSketchConstraintSchema,
    },
}, async ({ sketchName, circleIndexOne, circleIndexTwo }) => {
    const { result } = await addInventorSketchEqualRadiusConstraint({
        sketchName,
        circleIndexOne,
        circleIndexTwo,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: constraint equal_radius agregado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_coincident_constraint", {
    title: "Inventor Add Sketch Coincident Constraint",
    description: "Une dos puntos de sketch dentro del sketch activo. Para punto con punto usa merge, que es la forma estable en Inventor 2D.",
    inputSchema: {
        sketchName: z.string().min(1),
        pointOne: inventorSketchPointReferenceSchema,
        pointTwo: inventorSketchPointReferenceSchema,
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        constraint: inventorSketchConstraintSchema.nullable(),
        mergeApplied: z.boolean(),
    },
}, async ({ sketchName, pointOne, pointTwo }) => {
    const { result } = await addInventorSketchCoincidentConstraint({
        sketchName,
        pointOne,
        pointTwo,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: puntos unidos.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_midpoint_constraint", {
    title: "Inventor Add Sketch Midpoint Constraint",
    description: "Fija un punto de sketch en el punto medio de una linea existente.",
    inputSchema: {
        sketchName: z.string().min(1),
        point: inventorSketchPointReferenceSchema,
        lineIndex: z.number().int().positive(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        constraint: inventorSketchConstraintSchema,
    },
}, async ({ sketchName, point, lineIndex }) => {
    const { result } = await addInventorSketchMidpointConstraint({
        sketchName,
        point,
        lineIndex,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: constraint midpoint agregado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_point_constraint", {
    title: "Inventor Add Sketch Point Constraint",
    description: "Agrega alineacion horizontal o vertical entre dos puntos del sketch activo.",
    inputSchema: {
        sketchName: z.string().min(1),
        constraintType: z.enum(["horizontal_align", "vertical_align"]),
        pointOne: inventorSketchPointReferenceSchema,
        pointTwo: inventorSketchPointReferenceSchema,
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        constraint: inventorSketchConstraintSchema,
    },
}, async ({ sketchName, constraintType, pointOne, pointTwo }) => {
    const { result } = await addInventorSketchPointConstraint({
        sketchName,
        constraintType,
        pointOne,
        pointTwo,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: constraint ${result.constraint.constraintType} agregado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_ground_constraint", {
    title: "Inventor Add Sketch Ground Constraint",
    description: "Fija una entidad existente del sketch para que no se desplace.",
    inputSchema: {
        sketchName: z.string().min(1),
        entity: inventorSketchEntityReferenceSchema,
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        constraint: inventorSketchConstraintSchema,
    },
}, async ({ sketchName, entity }) => {
    const { result } = await addInventorSketchGroundConstraint({
        sketchName,
        entity,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: constraint ground agregado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_midpoint_to_arc_constraint", {
    title: "Inventor Add Sketch Midpoint To Arc Constraint",
    description: "Fija un punto de sketch en el punto medio de un arco existente.",
    inputSchema: {
        sketchName: z.string().min(1),
        point: inventorSketchPointReferenceSchema,
        arcIndex: z.number().int().positive(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        constraint: inventorSketchConstraintSchema,
    },
}, async ({ sketchName, point, arcIndex }) => {
    const { result } = await addInventorSketchMidpointToArcConstraint({
        sketchName,
        point,
        arcIndex,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: constraint midpoint_to_arc agregado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_smooth_constraint", {
    title: "Inventor Add Sketch Smooth Constraint",
    description: "Agrega continuidad suave entre dos entidades del sketch activo, util para transiciones mas limpias entre curvas.",
    inputSchema: {
        sketchName: z.string().min(1),
        entityOne: inventorSketchEntityReferenceSchema,
        entityTwo: inventorSketchEntityReferenceSchema,
        proximityPoint: point2Schema,
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        constraint: inventorSketchConstraintSchema,
    },
}, async ({ sketchName, entityOne, entityTwo, proximityPoint, units = "mm" }) => {
    const { result } = await addInventorSketchSmoothConstraint({
        sketchName,
        entityOne,
        entityTwo,
        proximityPoint,
        units,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: constraint smooth agregado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_delete_sketch_constraints", {
    title: "Inventor Delete Sketch Constraints",
    description: "Borra constraints geometricos de un sketch por indice para corregir el boceto sin rehacerlo.",
    inputSchema: {
        sketchName: z.string().min(1),
        constraintIndices: z.array(z.number().int().positive()).min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        deletedConstraintCount: z.number(),
    },
}, async ({ sketchName, constraintIndices }) => {
    const { result } = await deleteInventorSketchConstraints({
        sketchName,
        constraintIndices,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: ${result.deletedConstraintCount} constraints borrados.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_sketch_dimensions", {
    title: "Inventor List Sketch Dimensions",
    description: "Lista las cotas de un sketch existente con su parametro y expresion actual.",
    inputSchema: {
        sketchName: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        dimensions: z.array(inventorSketchDimensionSchema),
    },
}, async ({ sketchName }) => {
    const { result } = await listInventorSketchDimensions(sketchName);
    return {
        content: [
            {
                type: "text",
                text: result.dimensions.length === 0
                    ? `${result.sketch.name}: sin cotas.`
                    : result.dimensions.map((dimension) => `${dimension.index}: ${dimension.dimensionType} ${dimension.expression ?? ""} driven=${dimension.driven}`.trim()).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_dimension", {
    title: "Inventor Add Sketch Dimension",
    description: "Agrega una cota de distancia, angulo por tres puntos, offset, radio, diametro o tangencia sobre un sketch existente. Puede crearse como driven.",
    inputSchema: inventorSketchDimensionInputSchema,
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        dimension: inventorSketchDimensionSchema,
    },
}, async (input) => {
    const { result } = await addInventorSketchDimension(input);
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: cota ${result.dimension.dimensionType} creada.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_sketch_angular_dimension", {
    title: "Inventor Add Sketch Angular Dimension",
    description: "Agrega una cota angular entre dos lineas de un sketch existente. Puede crearse como driven.",
    inputSchema: {
        sketchName: z.string().min(1),
        lineIndexOne: z.number().int().positive(),
        lineIndexTwo: z.number().int().positive(),
        textPoint: point2Schema,
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        driven: z.boolean().default(false),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        dimension: inventorSketchDimensionSchema,
    },
}, async ({ sketchName, lineIndexOne, lineIndexTwo, textPoint, units = "mm", driven = false }) => {
    const { result } = await addInventorSketchAngularDimension({
        sketchName,
        lineIndexOne,
        lineIndexTwo,
        textPoint,
        units,
        driven,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: cota angular creada.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sketch_dimension", {
    title: "Inventor Edit Sketch Dimension",
    description: "Edita la expresion, el estado driven o la direccion visual de una cota existente del sketch activo para iterar de forma parametrica.",
    inputSchema: {
        sketchName: z.string().min(1),
        dimensionIndex: z.number().int().positive(),
        expression: z.string().min(1).describe("Ejemplo: 65 mm").optional(),
        driven: z.boolean().optional(),
        flipDirection: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        dimension: inventorSketchDimensionSchema,
    },
}, async ({ sketchName, dimensionIndex, expression, driven, flipDirection }) => {
    const { result } = await editInventorSketchDimension({
        sketchName,
        dimensionIndex,
        expression,
        driven,
        flipDirection,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: cota ${result.dimension.index} actualizada${flipDirection ? " y con direccion invertida" : ""}.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_delete_sketch_dimensions", {
    title: "Inventor Delete Sketch Dimensions",
    description: "Borra cotas de un sketch por indice para corregir restricciones sin rehacer el boceto.",
    inputSchema: {
        sketchName: z.string().min(1),
        dimensionIndices: z.array(z.number().int().positive()).min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        sketch: inventorSketchSummarySchema,
        deletedDimensionCount: z.number(),
    },
}, async ({ sketchName, dimensionIndices }) => {
    const { result } = await deleteInventorSketchDimensions({
        sketchName,
        dimensionIndices,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.sketch.name}: ${result.deletedDimensionCount} cotas borradas.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_work_plane_offset", {
    title: "Inventor Create Work Plane Offset",
    description: "Crea un work plane offset a partir de un plano base o work plane existente.",
    inputSchema: {
        plane: z.enum(["xy", "xz", "yz"]).default("xy"),
        workPlaneName: z.string().optional(),
        offsetExpression: z.string().min(1).describe("Ejemplo: 80 mm"),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        workPlane: inventorWorkPlaneSchema,
    },
}, async ({ plane = "xy", workPlaneName, offsetExpression, featureName }) => {
    const { result } = await createInventorWorkPlaneOffset({
        plane,
        workPlaneName,
        offsetExpression,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Work plane creado: ${result.workPlane.name} (${result.workPlane.offset})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_work_plane_three_points", {
    title: "Inventor Create Work Plane Three Points",
    description: "Crea un work plane a partir de tres puntos 3D en la pieza activa.",
    inputSchema: {
        pointOne: vector3Schema,
        pointTwo: vector3Schema,
        pointThree: vector3Schema,
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        construction: z.boolean().default(false),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        workPlane: inventorWorkPlaneSchema,
    },
}, async ({ pointOne, pointTwo, pointThree, units = "mm", construction = false, featureName }) => {
    const { result } = await createInventorWorkPlaneThreePoints({
        pointOne,
        pointTwo,
        pointThree,
        units,
        construction,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Work plane creado: ${result.workPlane.name} (${result.workPlane.creationMethod})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_work_plane_two_planes", {
    title: "Inventor Create Work Plane Two Planes",
    description: "Crea un work plane a partir de dos planos o work planes existentes.",
    inputSchema: {
        planeOne: z.enum(["xy", "xz", "yz"]).optional(),
        workPlaneOneName: z.string().optional(),
        planeTwo: z.enum(["xy", "xz", "yz"]).optional(),
        workPlaneTwoName: z.string().optional(),
        construction: z.boolean().default(false),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        workPlane: inventorWorkPlaneSchema,
    },
}, async ({ planeOne, workPlaneOneName, planeTwo, workPlaneTwoName, construction = false, featureName }) => {
    const { result } = await createInventorWorkPlaneTwoPlanes({
        planeOne,
        workPlaneOneName,
        planeTwo,
        workPlaneTwoName,
        construction,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Work plane creado: ${result.workPlane.name} (${result.workPlane.creationMethod})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_work_plane_plane_point", {
    title: "Inventor Create Work Plane Plane Point",
    description: "Crea un work plane paralelo a un plano existente y pasado por un punto o work point.",
    inputSchema: {
        plane: z.enum(["xy", "xz", "yz"]).default("xy"),
        workPlaneName: z.string().optional(),
        point: vector3Schema.optional(),
        workPointName: z.string().optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        construction: z.boolean().default(false),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        workPlane: inventorWorkPlaneSchema,
    },
}, async ({ plane = "xy", workPlaneName, point, workPointName, units = "mm", construction = false, featureName }) => {
    const { result } = await createInventorWorkPlanePlanePoint({
        plane,
        workPlaneName,
        point,
        workPointName,
        units,
        construction,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Work plane creado: ${result.workPlane.name} (${result.workPlane.creationMethod})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_delete_work_plane", {
    title: "Inventor Delete Work Plane",
    description: "Borra un work plane creado por el usuario. No permite borrar los planos base XY/XZ/YZ.",
    inputSchema: {
        name: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        deletedWorkPlaneName: z.string(),
    },
}, async ({ name }) => {
    const { result } = await deleteInventorWorkPlane({ name });
    return {
        content: [
            {
                type: "text",
                text: `Work plane borrado: ${result.deletedWorkPlaneName}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_work_point", {
    title: "Inventor Create Work Point",
    description: "Crea un work point fijo en coordenadas 3D dentro de la pieza activa.",
    inputSchema: {
        location: vector3Schema,
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        pointName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        workPoint: inventorWorkPointSchema,
    },
}, async ({ location, units = "mm", pointName }) => {
    const { result } = await createInventorWorkPoint({
        location,
        units,
        pointName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Work point creado: ${result.workPoint.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_delete_work_point", {
    title: "Inventor Delete Work Point",
    description: "Borra un work point creado por el usuario. No permite borrar el punto base del origen.",
    inputSchema: {
        name: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        deletedWorkPointName: z.string(),
    },
}, async ({ name }) => {
    const { result } = await deleteInventorWorkPoint({ name });
    return {
        content: [
            {
                type: "text",
                text: `Work point borrado: ${result.deletedWorkPointName}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_work_axis", {
    title: "Inventor Create Work Axis",
    description: "Crea un work axis a partir de dos work points existentes o de dos coordenadas 3D.",
    inputSchema: {
        pointOne: vector3Schema.optional(),
        pointTwo: vector3Schema.optional(),
        pointOneWorkPointName: z.string().optional(),
        pointTwoWorkPointName: z.string().optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        axisName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        workAxis: inventorWorkAxisSchema,
    },
}, async ({ pointOne, pointTwo, pointOneWorkPointName, pointTwoWorkPointName, units = "mm", axisName, }) => {
    const { result } = await createInventorWorkAxis({
        pointOne,
        pointTwo,
        pointOneWorkPointName,
        pointTwoWorkPointName,
        units,
        axisName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Work axis creado: ${result.workAxis.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_delete_work_axis", {
    title: "Inventor Delete Work Axis",
    description: "Borra un work axis creado por el usuario. No permite borrar los ejes base X/Y/Z.",
    inputSchema: {
        name: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        deletedWorkAxisName: z.string(),
    },
}, async ({ name }) => {
    const { result } = await deleteInventorWorkAxis({ name });
    return {
        content: [
            {
                type: "text",
                text: `Work axis borrado: ${result.deletedWorkAxisName}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_extrude_sketch", {
    title: "Inventor Extrude Sketch",
    description: "Crea una extrusion nueva desde un sketch existente dentro de la pieza activa.",
    inputSchema: {
        sketchName: z.string().min(1),
        profileIndex: z.number().int().positive().default(1),
        distanceExpression: z.string().min(1).describe("Ejemplo: 40 mm"),
        operation: z.enum(["join", "cut", "intersect", "new_body"]).default("new_body"),
        direction: z.enum(["positive", "negative", "symmetric"]).default("positive"),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            operation: z.string(),
            profileIndex: z.number(),
            bodyCount: z.number(),
            extent: z.string(),
            direction: z.string(),
        }),
    },
}, async ({ sketchName, profileIndex = 1, distanceExpression, operation = "new_body", direction = "positive", featureName, }) => {
    const { result } = await extrudeInventorSketch({
        sketchName,
        profileIndex,
        distanceExpression,
        operation,
        direction,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Extrusion creada: ${result.feature.name} (${result.feature.extent})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_extrude_feature", {
    title: "Inventor Edit Extrude Feature",
    description: "Edita una extrusion existente del documento activo sin recrear la pieza. Es especialmente util para iterar distancia y direccion; el cambio de operacion depende de la feature.",
    inputSchema: {
        featureName: z.string().min(1),
        distanceExpression: z.string().min(1).describe("Ejemplo: 35 mm"),
        operation: z.enum(["join", "cut", "intersect", "new_body"]).optional(),
        direction: z.enum(["positive", "negative", "symmetric"]).default("positive"),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            operation: z.string(),
            profileIndex: z.number(),
            bodyCount: z.number(),
            extent: z.string(),
            direction: z.string(),
        }),
    },
}, async ({ featureName, distanceExpression, operation, direction = "positive" }) => {
    const { result } = await editInventorExtrudeFeature({
        featureName,
        distanceExpression,
        operation,
        direction,
    });
    return {
        content: [
            {
                type: "text",
                text: `Extrusion editada: ${result.feature.name} (${result.feature.extent})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_revolve_feature", {
    title: "Inventor Edit Revolve Feature",
    description: "Edita una revolucion existente del documento activo sin recrear la pieza.",
    inputSchema: {
        featureName: z.string().min(1),
        angleExpression: z.string().min(1).describe("Ejemplo: 270 deg"),
        operation: z.enum(["join", "cut", "intersect", "new_body"]).optional(),
        direction: z.enum(["positive", "negative"]).default("positive"),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            operation: z.string(),
            profileIndex: z.number(),
            bodyCount: z.number(),
            extent: z.string(),
            direction: z.string(),
        }),
    },
}, async ({ featureName, angleExpression, operation, direction = "positive" }) => {
    const { result } = await editInventorRevolveFeature({
        featureName,
        angleExpression,
        operation,
        direction,
    });
    return {
        content: [
            {
                type: "text",
                text: `Revolucion editada: ${result.feature.name} (${result.feature.extent})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_revolve_sketch", {
    title: "Inventor Revolve Sketch",
    description: "Genera una revolucion 3D desde un sketch existente usando un work axis.",
    inputSchema: {
        sketchName: z.string().min(1),
        profileIndex: z.number().int().positive().default(1),
        axis: z.string().default("z").describe("x, y, z o nombre de work axis."),
        angleExpression: z.string().default("360 deg"),
        operation: z.enum(["join", "cut", "intersect", "new_body"]).default("new_body"),
        direction: z.enum(["positive", "negative"]).default("positive"),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            operation: z.string(),
            profileIndex: z.number(),
            bodyCount: z.number(),
            extent: z.string(),
            direction: z.string(),
        }),
    },
}, async ({ sketchName, profileIndex = 1, axis = "z", angleExpression = "360 deg", operation = "new_body", direction = "positive", featureName, }) => {
    const { result } = await revolveInventorSketch({
        sketchName,
        profileIndex,
        axis,
        angleExpression,
        operation,
        direction,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Revolucion creada: ${result.feature.name} (${result.feature.extent})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_sweep", {
    title: "Inventor Create Sweep",
    description: "Genera un barrido 3D usando un profile y un path basados en sketches existentes.",
    inputSchema: {
        profileSketchName: z.string().min(1),
        profileIndex: z.number().int().positive().default(1),
        pathSketchName: z.string().min(1),
        pathEntityIndex: z.number().int().positive().default(1),
        operation: z.enum(["join", "cut", "intersect", "new_body"]).default("new_body"),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            operation: z.string(),
            profileSketchName: z.string(),
            profileIndex: z.number(),
            pathSketchName: z.string(),
            pathEntityIndex: z.number(),
            bodyCount: z.number(),
        }),
    },
}, async ({ profileSketchName, profileIndex = 1, pathSketchName, pathEntityIndex = 1, operation = "new_body", featureName, }) => {
    const { result } = await createInventorSweep({
        profileSketchName,
        profileIndex,
        pathSketchName,
        pathEntityIndex,
        operation,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Barrido creado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_sweep_feature", {
    title: "Inventor Edit Sweep Feature",
    description: "Edita profile y path de un barrido existente sin recrear la pieza.",
    inputSchema: {
        featureName: z.string().min(1),
        profileSketchName: z.string().optional(),
        profileIndex: z.number().int().positive().optional(),
        pathSketchName: z.string().optional(),
        pathEntityIndex: z.number().int().positive().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            operation: z.string().nullable(),
            profileSketchName: z.string(),
            profileIndex: z.number(),
            pathSketchName: z.string(),
            pathEntityIndex: z.number(),
            bodyCount: z.number(),
        }),
    },
}, async ({ featureName, profileSketchName, profileIndex, pathSketchName, pathEntityIndex }) => {
    const { result } = await editInventorSweepFeature({
        featureName,
        profileSketchName,
        profileIndex,
        pathSketchName,
        pathEntityIndex,
    });
    return {
        content: [
            {
                type: "text",
                text: `Barrido editado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_loft", {
    title: "Inventor Create Loft",
    description: "Genera una solevacion 3D a partir de dos o mas secciones, con soporte para profiles 2D/3D y rails guia.",
    inputSchema: {
        sectionSketchNames: z.array(z.string().min(1)).min(2).optional(),
        profileIndices: z.array(z.number().int().positive()).optional(),
        sectionReferences: z.array(inventorLoftReferenceSchema).min(2).optional(),
        sectionProfileMode: z.enum(["auto", "solid", "surface"]).default("auto").optional(),
        guideRails: z.array(inventorLoftReferenceSchema).optional(),
        operation: z.enum(["join", "cut", "intersect", "new_body", "surface"]).default("new_body"),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            operation: z.string(),
            sectionCount: z.number(),
            sectionSketchNames: z.array(z.string()),
            sectionSketchTypes: z.array(z.enum(["planar", "3d"])),
            sectionProfileIndices: z.array(z.number()),
            guideRailCount: z.number(),
            guideRailSketchNames: z.array(z.string()),
            guideRailProfileIndices: z.array(z.number()),
            bodyCount: z.number(),
        }),
    },
}, async ({ sectionSketchNames, profileIndices, sectionReferences, sectionProfileMode = "auto", guideRails, operation = "new_body", featureName }) => {
    const { result } = await createInventorLoft({
        sectionSketchNames,
        profileIndices,
        sectionReferences,
        sectionProfileMode,
        guideRails,
        operation,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Solevacion creada: ${result.feature.name} (${result.feature.sectionCount} secciones, ${result.feature.guideRailCount} rails)`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_loft_feature", {
    title: "Inventor Edit Loft Feature",
    description: "Edita las secciones, rails y operacion de una solevacion existente sin recrear la pieza.",
    inputSchema: {
        featureName: z.string().min(1),
        sectionSketchNames: z.array(z.string().min(1)).min(2).optional(),
        profileIndices: z.array(z.number().int().positive()).optional(),
        sectionReferences: z.array(inventorLoftReferenceSchema).min(2).optional(),
        sectionProfileMode: z.enum(["auto", "solid", "surface"]).default("auto").optional(),
        guideRails: z.array(inventorLoftReferenceSchema).optional(),
        operation: z.enum(["join", "cut", "intersect", "new_body", "surface"]).optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            operation: z.string().nullable(),
            sectionCount: z.number(),
            sectionSketchNames: z.array(z.string()),
            sectionSketchTypes: z.array(z.enum(["planar", "3d"])),
            sectionProfileIndices: z.array(z.number()),
            guideRailCount: z.number(),
            guideRailSketchNames: z.array(z.string()),
            guideRailProfileIndices: z.array(z.number()),
            bodyCount: z.number(),
        }),
    },
}, async ({ featureName, sectionSketchNames, profileIndices, sectionReferences, sectionProfileMode = "auto", guideRails, operation }) => {
    const { result } = await editInventorLoftFeature({
        featureName,
        sectionSketchNames,
        profileIndices,
        sectionReferences,
        sectionProfileMode,
        guideRails,
        operation,
    });
    return {
        content: [
            {
                type: "text",
                text: `Solevacion editada: ${result.feature.name} (${result.feature.sectionCount} secciones, ${result.feature.guideRailCount} rails)`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_rib", {
    title: "Inventor Create Rib",
    description: "Crea un rib o web 3D desde entidades de un sketch existente del documento activo. Experimental: Inventor 2026.2 puede fallar con E_FAIL segun la geometria exacta del sketch y del cuerpo.",
    inputSchema: {
        sketchName: z.string().min(1),
        entities: z
            .array(z.object({
            entityType: z.enum(["line", "circle", "arc", "point"]),
            entityIndex: z.number().int().positive(),
        }))
            .min(1),
        thicknessExpression: z.string().min(1).describe("Ejemplo: 3 mm"),
        isRib: z.boolean().default(true),
        directionReversed: z.boolean().default(false),
        thicknessDirection: z.enum(["positive", "negative", "symmetric"]).default("symmetric"),
        extentType: z.enum(["to_next", "finite"]).default("to_next"),
        extentDistanceExpression: z.string().optional().describe("Obligatoria cuando extentType es finite."),
        extendProfile: z.boolean().default(true),
        thicknessPlane: z.enum(["sketch", "root"]).default("sketch"),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            sketchName: z.string(),
            entityCount: z.number(),
            thickness: z.string(),
            isRib: z.boolean(),
            directionReversed: z.boolean(),
            thicknessDirection: z.enum(["positive", "negative", "symmetric"]),
            extentType: z.enum(["to_next", "finite"]),
            extentDistance: z.string().nullable(),
            extendProfile: z.boolean(),
            thicknessPlane: z.enum(["sketch", "root"]),
            bodyCount: z.number(),
        }),
    },
}, async ({ sketchName, entities, thicknessExpression, isRib = true, directionReversed = false, thicknessDirection = "symmetric", extentType = "to_next", extentDistanceExpression, extendProfile = true, thicknessPlane = "sketch", featureName, }) => {
    const { result } = await createInventorRib({
        sketchName,
        entities,
        thicknessExpression,
        isRib,
        directionReversed,
        thicknessDirection,
        extentType,
        extentDistanceExpression,
        extendProfile,
        thicknessPlane,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Rib creado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_slot", {
    title: "Inventor Create Slot",
    description: "Crea slots nativos de Inventor 2027 a partir de puntos de un sketch existente, con soporte para seat, center marks y extents de mecanizado.",
    inputSchema: {
        sketchName: z.string().min(1),
        centerPointIndices: z.array(z.number().int().positive()).min(1),
        widthExpression: z.string().min(1).describe("Ejemplo: 10 mm"),
        lengthExpression: z.string().min(1).describe("Ejemplo: 40 mm"),
        directionType: z.enum(["horizontal", "vertical", "custom"]).default("horizontal"),
        directionEntity: inventorSketchEntityReferenceSchema.optional(),
        rotationExpression: z.string().optional().describe("Ejemplo: 15 deg"),
        flipRotation: z.boolean().default(false),
        filletType: z.enum(["fillets", "sharp_corners"]).default("fillets"),
        seatType: z.enum(["none", "counterbore", "countersink", "spotface"]).default("none"),
        centerMarksType: z.enum(["none", "center_mark", "arc_centers", "length"]).default("center_mark"),
        extentType: z.enum(["through_all", "distance"]).default("through_all"),
        direction: z.enum(["positive", "negative"]).default("positive"),
        distanceExpression: z.string().optional().describe("Obligatoria cuando extentType es distance."),
        endMillType: z.enum(["flat", "angled"]).default("flat"),
        bottomTipAngleExpression: z.string().optional().describe("Solo aplica cuando endMillType es angled."),
        counterboreWidthExpression: z.string().optional(),
        counterboreDepthExpression: z.string().optional(),
        countersinkWidthExpression: z.string().optional(),
        countersinkAngleExpression: z.string().optional(),
        spotfaceWidthExpression: z.string().optional(),
        spotfaceDepthExpression: z.string().optional(),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: inventorSlotFeatureSummarySchema,
    },
}, async ({ sketchName, centerPointIndices, widthExpression, lengthExpression, directionType = "horizontal", directionEntity, rotationExpression, flipRotation = false, filletType = "fillets", seatType = "none", centerMarksType = "center_mark", extentType = "through_all", direction = "positive", distanceExpression, endMillType = "flat", bottomTipAngleExpression, counterboreWidthExpression, counterboreDepthExpression, countersinkWidthExpression, countersinkAngleExpression, spotfaceWidthExpression, spotfaceDepthExpression, featureName, }) => {
    const { result } = await createInventorSlot({
        sketchName,
        centerPointIndices,
        widthExpression,
        lengthExpression,
        directionType,
        directionEntity,
        rotationExpression,
        flipRotation,
        filletType,
        seatType,
        centerMarksType,
        extentType,
        direction,
        distanceExpression,
        endMillType,
        bottomTipAngleExpression,
        counterboreWidthExpression,
        counterboreDepthExpression,
        countersinkWidthExpression,
        countersinkAngleExpression,
        spotfaceWidthExpression,
        spotfaceDepthExpression,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Slot creado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_occurrences", {
    title: "Inventor List Occurrences",
    description: "Lista los componentes insertados en el ensamblaje activo.",
    outputSchema: {
        document: inventorDocumentSummarySchema,
        occurrences: z.array(inventorOccurrenceSchema),
    },
}, async () => {
    const { result } = await listInventorOccurrences();
    return {
        content: [
            {
                type: "text",
                text: result.occurrences.length === 0
                    ? "El ensamblaje activo no tiene ocurrencias."
                    : result.occurrences.map((occurrence) => occurrence.name).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_assembly_relationships", {
    title: "Inventor List Assembly Relationships",
    description: "Lista constraints y joints del ensamblaje activo para entender la logica mecanica del armado.",
    outputSchema: {
        document: inventorDocumentSummarySchema,
        constraints: z.array(inventorAssemblyConstraintInfoSchema),
        joints: z.array(inventorAssemblyJointInfoSchema),
    },
}, async () => {
    const { result } = await listInventorAssemblyRelationships();
    return {
        content: [
            {
                type: "text",
                text: result.constraints.length === 0 && result.joints.length === 0
                    ? "El ensamblaje activo no tiene constraints ni joints."
                    : `Constraints: ${result.constraints.length}\nJoints: ${result.joints.length}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_joint", {
    title: "Inventor Add Joint",
    description: "Crea un joint basico de ensamblaje entre dos origenes geometricos de ocurrencias.",
    inputSchema: {
        jointType: z.enum(["rigid", "revolute", "slider", "cylindrical", "planar", "ball"]),
        originOne: inventorJointOriginSchema,
        originTwo: inventorJointOriginSchema,
        flipOriginDirection: z.boolean().optional(),
        flipAlignmentDirection: z.boolean().optional(),
        visible: z.boolean().optional(),
        jointName: z.string().optional(),
        gapExpression: z.string().optional(),
        linearPositionExpression: z.string().optional(),
        angularPositionExpression: z.string().optional(),
        linearPositionStartLimitExpression: z.string().optional(),
        linearPositionEndLimitExpression: z.string().optional(),
        angularPositionStartLimitExpression: z.string().optional(),
        angularPositionEndLimitExpression: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        joint: inventorJointSummarySchema,
    },
}, async (input) => {
    const { result } = await addInventorJoint(input);
    return {
        content: [
            {
                type: "text",
                text: `Joint creado: ${result.joint.name} (${result.joint.jointType})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_joint", {
    title: "Inventor Edit Joint",
    description: "Edita un joint existente del ensamblaje activo por nombre.",
    inputSchema: {
        jointName: z.string().min(1),
        newName: z.string().optional(),
        visible: z.boolean().optional(),
        suppressed: z.boolean().optional(),
        locked: z.boolean().optional(),
        flipOriginDirection: z.boolean().optional(),
        flipAlignmentDirection: z.boolean().optional(),
        gapExpression: z.string().optional(),
        linearPositionExpression: z.string().optional(),
        angularPositionExpression: z.string().optional(),
        hasLinearPositionStartLimit: z.boolean().optional(),
        linearPositionStartLimitExpression: z.string().optional(),
        hasLinearPositionEndLimit: z.boolean().optional(),
        linearPositionEndLimitExpression: z.string().optional(),
        hasAngularPositionLimits: z.boolean().optional(),
        angularPositionStartLimitExpression: z.string().optional(),
        angularPositionEndLimitExpression: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        joint: inventorJointSummarySchema,
    },
}, async (input) => {
    const { result } = await editInventorJoint(input);
    return {
        content: [
            {
                type: "text",
                text: `Joint editado: ${result.joint.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_drive_relationship", {
    title: "Inventor Drive Relationship",
    description: "Configura y conduce un constraint o joint del ensamblaje activo por nombre para probar recorrido, pasos o animacion simple.",
    inputSchema: {
        relationshipType: z.enum(["constraint", "joint"]).default("constraint"),
        relationshipName: z.string().min(1),
        action: z.enum(["configure_only", "go_to_start", "go_to_end", "step_forward", "step_reverse", "play_forward", "play_reverse"]).default("configure_only"),
        driveType: z.enum(["angle", "angular_position", "linear_position", "offset"]).optional(),
        startValue: z.string().optional(),
        endValue: z.string().optional(),
        incrementType: z.enum(["amount_of_value", "number_of_steps"]).optional(),
        increment: z.string().optional(),
        collisionDetection: z.boolean().optional(),
        driveAdaptivity: z.boolean().optional(),
        pauseDelay: z.number().min(0).optional(),
        repetitionCount: z.number().int().positive().optional(),
        repetitionStartEndStart: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        relationship: inventorDrivenRelationshipSchema,
        driveSettings: inventorDriveSettingsSchema,
        actionPerformed: z.enum(["configure_only", "go_to_start", "go_to_end", "step_forward", "step_reverse", "play_forward", "play_reverse"]),
    },
}, async ({ relationshipType = "constraint", relationshipName, action = "configure_only", driveType, startValue, endValue, incrementType, increment, collisionDetection, driveAdaptivity, pauseDelay, repetitionCount, repetitionStartEndStart, }) => {
    const { result } = await driveInventorRelationship({
        relationshipType,
        relationshipName,
        action,
        driveType,
        startValue,
        endValue,
        incrementType,
        increment,
        collisionDetection,
        driveAdaptivity,
        pauseDelay,
        repetitionCount,
        repetitionStartEndStart,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.relationship.relationshipType} ${result.relationship.name}: accion ${result.actionPerformed}.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_sweep_relationship_motion", {
    title: "Inventor Sweep Relationship Motion",
    description: "Recorre un constraint o joint entre dos valores y mide interferencias y clearances por paso.",
    inputSchema: {
        relationshipType: z.enum(["constraint", "joint"]).default("constraint"),
        relationshipName: z.string().min(1),
        startValue: z.string().min(1),
        endValue: z.string().min(1),
        stepCount: z.number().int().min(2),
        driveType: z.enum(["angle", "angular_position", "linear_position", "offset"]).optional(),
        analyzedOccurrenceNames: z.array(z.string().min(1)).min(2).optional(),
        clearanceThresholdCm: z.number().nonnegative().optional(),
        restoreToStart: z.boolean().default(true),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        relationship: inventorDrivenRelationshipSchema,
        analyzedOccurrenceNames: z.array(z.string()),
        stepCount: z.number(),
        clearanceThresholdCm: z.number().nullable(),
        steps: z.array(inventorMotionSweepStepSchema),
        maxInterferenceCount: z.number(),
        minimumDistanceCm: z.number().nullable(),
        restoredToStart: z.boolean(),
    },
}, async ({ relationshipType = "constraint", relationshipName, startValue, endValue, stepCount, driveType, analyzedOccurrenceNames, clearanceThresholdCm, restoreToStart = true, }) => {
    const { result } = await sweepInventorRelationshipMotion({
        relationshipType,
        relationshipName,
        startValue,
        endValue,
        stepCount,
        driveType,
        analyzedOccurrenceNames,
        clearanceThresholdCm,
        restoreToStart,
    });
    return {
        content: [
            {
                type: "text",
                text: `${result.relationship.relationshipType} ${result.relationship.name}: sweep de ${result.stepCount} pasos completado.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_configure_constraint_limits", {
    title: "Inventor Configure Constraint Limits",
    description: "Configura limites minimo y maximo de un constraint del ensamblaje activo para definir el recorrido permitido.",
    inputSchema: {
        constraintName: z.string().min(1),
        minimumEnabled: z.boolean().optional(),
        minimumExpression: z.string().optional(),
        maximumEnabled: z.boolean().optional(),
        maximumExpression: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        constraint: inventorAssemblyConstraintInfoSchema,
        limits: inventorConstraintLimitsSchema,
    },
}, async ({ constraintName, minimumEnabled, minimumExpression, maximumEnabled, maximumExpression }) => {
    const { result } = await configureInventorConstraintLimits({
        constraintName,
        minimumEnabled,
        minimumExpression,
        maximumEnabled,
        maximumExpression,
    });
    return {
        content: [
            {
                type: "text",
                text: `Constraint ${result.constraint.name}: limites actualizados.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_analyze_interference", {
    title: "Inventor Analyze Interference",
    description: "Analiza interferencias entre ocurrencias del ensamblaje activo y reporta colisiones reales 3D.",
    inputSchema: {
        occurrenceNames: z.array(z.string().min(1)).min(2).optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        analyzedOccurrenceNames: z.array(z.string()),
        interferenceAnalysisMethod: inventorInterferenceAnalysisMethodSchema,
        interferenceAnalysisErrors: z.array(inventorInterferenceAnalysisErrorSchema),
        interferenceCount: z.number(),
        interferences: z.array(inventorInterferenceSchema),
    },
}, async ({ occurrenceNames }) => {
    const { result } = await analyzeInventorInterference(occurrenceNames);
    return {
        content: [
            {
                type: "text",
                text: result.interferenceCount === 0
                    ? result.interferenceAnalysisErrors.length === 0
                        ? "No se detectaron interferencias."
                        : `No se detectaron interferencias, pero hubo ${result.interferenceAnalysisErrors.length} error(es) de analisis.`
                    : result.interferences
                        .map((entry) => `${entry.occurrenceOne} <-> ${entry.occurrenceTwo}: ${entry.volumeCm3.toFixed(6)} cm3`)
                        .join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_get_occurrence_dof", {
    title: "Inventor Get Occurrence DOF",
    description: "Devuelve los grados de libertad remanentes de ocurrencias del ensamblaje activo.",
    inputSchema: {
        occurrenceNames: z.array(z.string().min(1)).min(1).optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        analyzedOccurrenceNames: z.array(z.string()),
        occurrences: z.array(inventorOccurrenceDofSchema),
    },
}, async ({ occurrenceNames }) => {
    const { result } = await getInventorOccurrenceDegreesOfFreedom(occurrenceNames);
    return {
        content: [
            {
                type: "text",
                text: result.occurrences.length === 0
                    ? "No hay ocurrencias para analizar."
                    : result.occurrences
                        .map((entry) => `${entry.name}: T=${entry.translationDegreesCount}, R=${entry.rotationDegreesCount}${entry.available ? "" : `, error=${entry.error}`}`)
                        .join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_measure_min_distance", {
    title: "Inventor Measure Minimum Distance",
    description: "Mide la distancia minima entre dos ocurrencias del ensamblaje activo.",
    inputSchema: {
        occurrenceOneName: z.string().min(1),
        occurrenceTwoName: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        measurement: inventorMinimumDistanceSchema,
    },
}, async ({ occurrenceOneName, occurrenceTwoName }) => {
    const { result } = await measureInventorMinimumDistance(occurrenceOneName, occurrenceTwoName);
    return {
        content: [
            {
                type: "text",
                text: result.measurement.status === "error"
                    ? `No pude medir la distancia: ${result.measurement.error}`
                    : `${result.measurement.occurrenceOne} <-> ${result.measurement.occurrenceTwo}: ${result.measurement.distanceCm ?? 0} cm`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_analyze_cylindrical_fit", {
    title: "Inventor Analyze Cylindrical Fit",
    description: "Comprueba si una cara cilindrica de una ocurrencia encaja en una cara cilindrica de agujero: radios, paralelismo de ejes, offset y holgura.",
    inputSchema: {
        pinOccurrenceName: z.string().min(1),
        pinFaceIndex: z.number().int().positive(),
        holeOccurrenceName: z.string().min(1),
        holeFaceIndex: z.number().int().positive(),
        pinBodyIndex: z.number().int().positive().default(1),
        holeBodyIndex: z.number().int().positive().default(1),
        minimumRadialClearanceCm: z.number().min(0).default(0),
        axisToleranceDeg: z.number().positive().default(1),
    },
    outputSchema: inventorCylindricalFitAnalysisSchema,
}, async ({ pinOccurrenceName, pinFaceIndex, holeOccurrenceName, holeFaceIndex, pinBodyIndex = 1, holeBodyIndex = 1, minimumRadialClearanceCm = 0, axisToleranceDeg = 1, }) => {
    const { result } = await analyzeInventorCylindricalFit({
        pinOccurrenceName,
        pinFaceIndex,
        pinBodyIndex,
        holeOccurrenceName,
        holeFaceIndex,
        holeBodyIndex,
        minimumRadialClearanceCm,
        axisToleranceDeg,
    });
    return {
        content: [
            {
                type: "text",
                text: result.status === "fits"
                    ? `Encaje valido: holgura radial minima ${result.minimumRadialClearanceCm ?? 0} cm.`
                    : [`Estado: ${result.status}.`, ...result.warnings].join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_validate_assembly", {
    title: "Inventor Validate Assembly",
    description: "Ejecuta una validacion compuesta del ensamblaje activo: relaciones, DOF remanentes, interferencias y clearances cortos.",
    inputSchema: {
        occurrenceNames: z.array(z.string().min(1)).min(1).optional(),
        minimumClearanceCm: z.number().positive().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        analyzedOccurrenceNames: z.array(z.string()),
        occurrenceCount: z.number(),
        constraintsCount: z.number(),
        jointsCount: z.number(),
        unhealthyConstraintNames: z.array(z.string()),
        unhealthyJointNames: z.array(z.string()),
        unconstrainedOccurrences: z.array(z.string()),
        floatingOccurrences: z.array(z.string()),
        interferenceAnalysisMethod: inventorInterferenceAnalysisMethodSchema,
        interferenceAnalysisErrors: z.array(inventorInterferenceAnalysisErrorSchema),
        interferenceCount: z.number(),
        interferences: z.array(inventorInterferenceSchema),
        dofReports: z.array(inventorOccurrenceDofSchema),
        nearMisses: z.array(inventorMinimumDistanceSchema),
        minimumClearanceCm: z.number().nullable(),
        warnings: z.array(z.string()),
    },
}, async ({ occurrenceNames, minimumClearanceCm }) => {
    const { result } = await validateInventorAssembly({
        occurrenceNames,
        minimumClearanceCm,
    });
    return {
        content: [
            {
                type: "text",
                text: result.warnings.length === 0
                    ? "Validacion sin hallazgos criticos."
                    : result.warnings.join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_occurrence", {
    title: "Inventor Add Occurrence",
    description: "Inserta una pieza o subensamblaje en el ensamblaje activo con una traslacion precisa.",
    inputSchema: {
        componentPath: z.string().min(1),
        translation: vector3Schema.default([0, 0, 0]),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        grounded: z.boolean().default(true),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        occurrence: inventorOccurrenceSchema,
    },
}, async ({ componentPath, translation = [0, 0, 0], units = "mm", grounded = true }) => {
    const { result } = await addInventorOccurrence({
        componentPath,
        translation,
        units,
        grounded,
    });
    return {
        content: [
            {
                type: "text",
                text: `Ocurrencia insertada: ${result.occurrence.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_capture_views", {
    title: "Inventor Capture Views",
    description: "Captura vistas bitmap del documento activo de Inventor para inspeccion visual multivista.",
    inputSchema: {
        outputDir: z.string().min(1),
        views: z
            .array(inventorCaptureViewNameSchema)
            .min(1)
            .default(["front", "right", "top", "iso_top_right"]),
        width: z.number().int().positive().default(1600),
        height: z.number().int().positive().default(1200),
        fit: z.boolean().default(true),
        perspective: z.boolean().default(false),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        outputDir: z.string(),
        width: z.number(),
        height: z.number(),
        fit: z.boolean(),
        perspective: z.boolean(),
        capturedViews: z.array(inventorCapturedViewSchema),
    },
}, async ({ outputDir, views = ["front", "right", "top", "iso_top_right"], width = 1600, height = 1200, fit = true, perspective = false, }) => {
    const { result } = await captureInventorViews({
        outputDir,
        views,
        width,
        height,
        fit,
        perspective,
    });
    return {
        content: [
            {
                type: "text",
                text: result.capturedViews.length === 0
                    ? "No se capturaron vistas."
                    : result.capturedViews.map((entry) => `${entry.view}: ${entry.filePath}`).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_capture_section_views", {
    title: "Inventor Capture Section Views",
    description: "Captura vistas bitmap con corte/seccion del documento activo para inspeccionar volumen interno en piezas o ensamblajes.",
    inputSchema: {
        outputDir: z.string().min(1),
        sectionType: inventorSectionViewTypeSchema.default("half"),
        plane: z.enum(["xy", "xz", "yz"]).default("xy"),
        workPlaneName: z.string().optional(),
        offset: z.number().optional(),
        offsetUnits: inventorLengthUnitsSchema.default("mm"),
        centerOccurrenceName: z.string().optional(),
        secondPlane: z.enum(["xy", "xz", "yz"]).optional(),
        secondWorkPlaneName: z.string().optional(),
        secondOffset: z.number().optional(),
        secondOffsetUnits: inventorLengthUnitsSchema.default("mm"),
        secondCenterOccurrenceName: z.string().optional(),
        views: z
            .array(inventorCaptureViewNameSchema)
            .min(1)
            .default(["front", "right", "top", "iso_top_right"]),
        width: z.number().int().positive().default(1600),
        height: z.number().int().positive().default(1200),
        fit: z.boolean().default(true),
        perspective: z.boolean().default(false),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        outputDir: z.string(),
        sectionType: inventorSectionViewTypeSchema,
        sectionPlaneName: z.string(),
        secondSectionPlaneName: z.string().nullable(),
        sectionOffsetCm: z.number().nullable(),
        secondSectionOffsetCm: z.number().nullable(),
        temporarySectionPlaneNames: z.array(z.string()),
        width: z.number(),
        height: z.number(),
        fit: z.boolean(),
        perspective: z.boolean(),
        capturedViews: z.array(inventorCapturedViewSchema),
    },
}, async ({ outputDir, sectionType = "half", plane = "xy", workPlaneName, offset, offsetUnits = "mm", centerOccurrenceName, secondPlane, secondWorkPlaneName, secondOffset, secondOffsetUnits = "mm", secondCenterOccurrenceName, views = ["front", "right", "top", "iso_top_right"], width = 1600, height = 1200, fit = true, perspective = false, }) => {
    const { result } = await captureInventorSectionViews({
        outputDir,
        sectionType,
        plane,
        workPlaneName,
        offset,
        offsetUnits,
        centerOccurrenceName,
        secondPlane,
        secondWorkPlaneName,
        secondOffset,
        secondOffsetUnits,
        secondCenterOccurrenceName,
        views,
        width,
        height,
        fit,
        perspective,
    });
    return {
        content: [
            {
                type: "text",
                text: result.capturedViews.length === 0
                    ? "No se capturaron vistas de seccion."
                    : result.capturedViews.map((entry) => `${entry.view}: ${entry.filePath}`).join("\n"),
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_find_visible_occurrences", {
    title: "Inventor Find Visible Occurrences",
    description: "Evalua la visibilidad de ocurrencias del ensamblaje activo desde varias orientaciones para detectar piezas ocultas o internas.",
    inputSchema: {
        occurrenceNames: z.array(z.string().min(1)).min(1).optional(),
        views: z
            .array(inventorCaptureViewNameSchema)
            .min(1)
            .default(["front", "right", "top", "iso_top_right"]),
        percentageVisible: z.number().min(0).max(100).default(5),
        compact: z.boolean().default(true),
        fit: z.boolean().default(true),
        perspective: z.boolean().default(false),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        analyzedOccurrenceNames: z.array(z.string()),
        percentageVisible: z.number(),
        compact: z.boolean(),
        fit: z.boolean(),
        perspective: z.boolean(),
        views: z.array(inventorAssemblyVisibilityViewSchema),
        hiddenInAllViews: z.array(z.string()),
    },
}, async ({ occurrenceNames, views = ["front", "right", "top", "iso_top_right"], percentageVisible = 5, compact = true, fit = true, perspective = false, }) => {
    const { result } = await findInventorVisibleOccurrences({
        occurrenceNames,
        views,
        percentageVisible,
        compact,
        fit,
        perspective,
    });
    return {
        content: [
            {
                type: "text",
                text: result.hiddenInAllViews.length === 0
                    ? "Todas las ocurrencias analizadas son visibles al menos en una vista."
                    : `Ocultas en todas las vistas:\n${result.hiddenInAllViews.join("\n")}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_drawing_base_view", {
    title: "Inventor Create Drawing Base View",
    description: "Crea una vista base 2D en un drawing activo o en uno nuevo a partir de una pieza o ensamblaje guardado.",
    inputSchema: {
        modelPath: z.string().optional(),
        scale: z.number().positive().default(1),
        orientation: z
            .enum(["front", "top", "right", "left", "iso_top_right", "iso_top_left"])
            .default("front"),
        style: z.enum(["hidden_line_removed", "hidden_line", "shaded", "shaded_hidden_line"]).default("hidden_line_removed"),
        position: point2Schema.default([200, 150]),
        positionUnits: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        drawingPath: z.string().optional(),
    },
    outputSchema: {
        drawingDocument: inventorDocumentSummarySchema,
        modelDocument: inventorDocumentSummarySchema,
        view: z.object({
            name: z.string(),
            scale: z.number(),
            scaleString: z.string(),
            positionCm: point2Schema,
            orientation: z.string(),
            style: z.string(),
        }),
        savedDrawingPath: z.string().nullable(),
    },
}, async ({ modelPath, scale = 1, orientation = "front", style = "hidden_line_removed", position = [200, 150], positionUnits = "mm", drawingPath, }) => {
    const { result } = await createInventorDrawingBaseView({
        modelPath,
        scale,
        orientation,
        style,
        position,
        positionUnits,
        drawingPath,
    });
    return {
        content: [
            {
                type: "text",
                text: `Vista creada: ${result.view.name} (${result.view.scaleString})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_export_active_document", {
    title: "Inventor Export Active Document",
    description: "Exporta el documento activo a STEP, STL o PDF segun el tipo de documento.",
    inputSchema: {
        format: z.enum(["step", "stl", "pdf"]),
        outputPath: z.string().min(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        format: z.string(),
        exportedPath: z.string(),
    },
}, async ({ format, outputPath }) => {
    const { result } = await exportInventorActiveDocument(format, outputPath);
    return {
        content: [
            {
                type: "text",
                text: `Exportado ${result.format} en ${result.exportedPath}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_body_edges", {
    title: "Inventor List Body Edges",
    description: "Lista los edges del body indicado en la pieza activa para poder referenciarlos en fillet/chamfer.",
    inputSchema: {
        bodyIndex: z.number().int().positive().default(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        bodyIndex: z.number(),
        edges: z.array(inventorBodyEdgeSchema),
    },
}, async ({ bodyIndex = 1 }) => {
    const { result } = await listInventorBodyEdges(bodyIndex);
    return {
        content: [
            {
                type: "text",
                text: `Body ${result.bodyIndex}: ${result.edges.length} edges`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_body_faces", {
    title: "Inventor List Body Faces",
    description: "Lista las faces del body indicado en la pieza activa para usar shell u otras operaciones.",
    inputSchema: {
        bodyIndex: z.number().int().positive().default(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        bodyIndex: z.number(),
        faces: z.array(inventorFaceSchema),
    },
}, async ({ bodyIndex = 1 }) => {
    const { result } = await listInventorBodyFaces(bodyIndex);
    return {
        content: [
            {
                type: "text",
                text: `Body ${result.bodyIndex}: ${result.faces.length} faces`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_drilled_holes", {
    title: "Inventor Create Drilled Holes",
    description: "Crea agujeros perforados desde puntos 2D sobre un work plane en la pieza activa.",
    inputSchema: {
        sketchName: z.string().optional(),
        plane: z.enum(["xy", "xz", "yz"]).default("xy"),
        workPlaneName: z.string().optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        points: z.array(point2Schema).min(1),
        diameterExpression: z.string().min(1).describe("Ejemplo: 12 mm"),
        depthExpression: z.string().min(1).describe("Ejemplo: 20 mm"),
        direction: z.enum(["positive", "negative"]).default("positive"),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            holeCount: z.number(),
            diameter: z.string(),
            depth: z.string(),
            direction: z.string(),
        }),
    },
}, async ({ sketchName, plane = "xy", workPlaneName, units = "mm", points, diameterExpression, depthExpression, direction = "positive", featureName, }) => {
    const { result } = await createInventorDrilledHoles({
        sketchName,
        plane,
        workPlaneName,
        units,
        points,
        diameterExpression,
        depthExpression,
        direction,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Agujeros creados: ${result.feature.name} (${result.feature.holeCount})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_shell", {
    title: "Inventor Create Shell",
    description: "Aplica un vaciado al body activo, opcionalmente removiendo faces especificadas por indice.",
    inputSchema: {
        bodyIndex: z.number().int().positive().default(1),
        removeFaceIndices: z.array(z.number().int().positive()).optional(),
        thicknessExpression: z.string().min(1).describe("Ejemplo: 2 mm"),
        direction: z.enum(["inside", "outside", "both"]).default("inside"),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            bodyIndex: z.number(),
            removeFaceCount: z.number(),
            thickness: z.string(),
            direction: z.string(),
        }),
    },
}, async ({ bodyIndex = 1, removeFaceIndices, thicknessExpression, direction = "inside", featureName }) => {
    const { result } = await createInventorShell({
        bodyIndex,
        removeFaceIndices,
        thicknessExpression,
        direction,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Vaciado creado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_shell_feature", {
    title: "Inventor Edit Shell Feature",
    description: "Edita espesor y direccion de un shell existente del documento activo.",
    inputSchema: {
        featureName: z.string().min(1),
        thicknessExpression: z.string().min(1).describe("Ejemplo: 3 mm"),
        direction: z.enum(["inside", "outside", "both"]).optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            bodyIndex: z.number(),
            removeFaceCount: z.number(),
            thickness: z.string(),
            direction: z.string(),
        }),
    },
}, async ({ featureName, thicknessExpression, direction }) => {
    const { result } = await editInventorShellFeature({
        featureName,
        thicknessExpression,
        direction,
    });
    return {
        content: [
            {
                type: "text",
                text: `Vaciado editado: ${result.feature.name} (${result.feature.thickness})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_face_draft", {
    title: "Inventor Create Face Draft",
    description: "Aplica draft a faces de la pieza activa usando un plano fijo como referencia.",
    inputSchema: {
        bodyIndex: z.number().int().positive().default(1),
        faceIndices: z.array(z.number().int().positive()).min(1),
        plane: z.enum(["xy", "xz", "yz"]).default("xy"),
        workPlaneName: z.string().optional(),
        draftAngleExpression: z.string().min(1).describe("Ejemplo: 3 deg"),
        directionReversed: z.boolean().default(false),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            bodyIndex: z.number(),
            faceCount: z.number(),
            fixedPlaneName: z.string(),
            angle: z.string(),
            directionReversed: z.boolean(),
        }),
    },
}, async ({ bodyIndex = 1, faceIndices, plane = "xy", workPlaneName, draftAngleExpression, directionReversed = false, featureName, }) => {
    const { result } = await createInventorFaceDraft({
        bodyIndex,
        faceIndices,
        plane,
        workPlaneName,
        draftAngleExpression,
        directionReversed,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Draft creado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_face_draft_feature", {
    title: "Inventor Edit Face Draft Feature",
    description: "Edita angulo y sentido de un draft existente del documento activo.",
    inputSchema: {
        featureName: z.string().min(1),
        draftAngleExpression: z.string().min(1).describe("Ejemplo: 5 deg"),
        directionReversed: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            bodyIndex: z.number(),
            faceCount: z.number(),
            fixedPlaneName: z.string(),
            angle: z.string(),
            directionReversed: z.boolean(),
        }),
    },
}, async ({ featureName, draftAngleExpression, directionReversed }) => {
    const { result } = await editInventorFaceDraftFeature({
        featureName,
        draftAngleExpression,
        directionReversed,
    });
    return {
        content: [
            {
                type: "text",
                text: `Draft editado: ${result.feature.name} (${result.feature.angle})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_thicken", {
    title: "Inventor Create Thicken",
    description: "Genera una thicken feature a partir de faces existentes de la pieza activa.",
    inputSchema: {
        bodyIndex: z.number().int().positive().default(1),
        faceIndices: z.array(z.number().int().positive()).min(1),
        distanceExpression: z.string().min(1).describe("Ejemplo: 2 mm"),
        direction: z.enum(["positive", "negative", "symmetric"]).default("positive"),
        operation: z.enum(["join", "cut", "intersect", "new_body"]).default("new_body"),
        automaticFaceChain: z.boolean().default(true),
        createVerticalSurfaces: z.boolean().default(true),
        automaticBlending: z.boolean().default(true),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            faceCount: z.number(),
            distance: z.string(),
            direction: z.string(),
            operation: z.string().nullable(),
            bodyCount: z.number(),
        }),
    },
}, async ({ bodyIndex = 1, faceIndices, distanceExpression, direction = "positive", operation = "new_body", automaticFaceChain = true, createVerticalSurfaces = true, automaticBlending = true, featureName, }) => {
    const { result } = await createInventorThicken({
        bodyIndex,
        faceIndices,
        distanceExpression,
        direction,
        operation,
        automaticFaceChain,
        createVerticalSurfaces,
        automaticBlending,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Thicken creada: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_knit", {
    title: "Inventor Create Knit",
    description: "Une surface bodies existentes con knit para cerrar o consolidar geometria de superficies.",
    inputSchema: {
        bodyIndices: z.array(z.number().int().positive()).min(1),
        maximumTolerance: z.number().positive().optional(),
        units: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        maintainAsSurface: z.boolean().default(false),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            surfaceCount: z.number(),
            maximumToleranceCm: z.number(),
            maintainAsSurface: z.boolean(),
            bodyCount: z.number(),
        }),
    },
}, async ({ bodyIndices, maximumTolerance, units = "mm", maintainAsSurface = false, featureName }) => {
    const { result } = await createInventorKnit({
        bodyIndices,
        maximumTolerance,
        units,
        maintainAsSurface,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Knit creada: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_move_face", {
    title: "Inventor Move Face",
    description: "Aplica direct edit moviendo faces existentes de la pieza activa.",
    inputSchema: {
        bodyIndex: z.number().int().positive().default(1),
        faceIndices: z.array(z.number().int().positive()).min(1),
        distanceExpression: z.string().min(1).describe("Ejemplo: 1 mm"),
        directionMode: z.enum(["face_normal", "work_axis"]).default("face_normal"),
        direction: z.string().optional(),
        directionReversed: z.boolean().default(false),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            faceCount: z.number(),
            distance: z.string(),
            directionMode: z.enum(["face_normal", "work_axis"]),
            directionReversed: z.boolean(),
            bodyCount: z.number(),
        }),
    },
}, async ({ bodyIndex = 1, faceIndices, distanceExpression, directionMode = "face_normal", direction, directionReversed = false, featureName, }) => {
    const { result } = await createInventorMoveFace({
        bodyIndex,
        faceIndices,
        distanceExpression,
        directionMode,
        direction,
        directionReversed,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Move face creado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_delete_face", {
    title: "Inventor Delete Face",
    description: "Aplica direct edit eliminando faces existentes y opcionalmente curando la geometria restante.",
    inputSchema: {
        bodyIndex: z.number().int().positive().default(1),
        faceIndices: z.array(z.number().int().positive()).min(1),
        heal: z.boolean().default(true),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            faceCount: z.number(),
            heal: z.boolean(),
            bodyCount: z.number(),
        }),
    },
}, async ({ bodyIndex = 1, faceIndices, heal = true, featureName }) => {
    const { result } = await createInventorDeleteFace({
        bodyIndex,
        faceIndices,
        heal,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Delete face creada: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_replace_face", {
    title: "Inventor Replace Face",
    description: "Reemplaza faces existentes por otras faces del documento activo para corregir continuidad o topologia local.",
    inputSchema: {
        existingBodyIndex: z.number().int().positive().default(1),
        existingFaceIndices: z.array(z.number().int().positive()).min(1),
        replacementFaces: z.array(z.object({
            bodyIndex: z.number().int().positive().optional(),
            faceIndex: z.number().int().positive(),
        })).min(1),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            existingFaceCount: z.number(),
            replacementFaceCount: z.number(),
            bodyCount: z.number(),
        }),
    },
}, async ({ existingBodyIndex = 1, existingFaceIndices, replacementFaces, featureName }) => {
    const { result } = await createInventorReplaceFace({
        existingBodyIndex,
        existingFaceIndices,
        replacementFaces,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Replace face creada: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_edge_fillet", {
    title: "Inventor Add Edge Fillet",
    description: "Aplica un fillet a edges especificados por indice sobre el body de la pieza activa.",
    inputSchema: {
        bodyIndex: z.number().int().positive().default(1),
        edgeIndices: z.array(z.number().int().positive()).min(1),
        sizeExpression: z.string().min(1).describe("Ejemplo: 4 mm"),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            edgeCount: z.number(),
            size: z.string(),
        }),
    },
}, async ({ bodyIndex = 1, edgeIndices, sizeExpression, featureName }) => {
    const { result } = await addInventorEdgeFillet({
        bodyIndex,
        edgeIndices,
        sizeExpression,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Fillet creado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_edge_chamfer", {
    title: "Inventor Add Edge Chamfer",
    description: "Aplica un chamfer a edges especificados por indice sobre el body de la pieza activa.",
    inputSchema: {
        bodyIndex: z.number().int().positive().default(1),
        edgeIndices: z.array(z.number().int().positive()).min(1),
        sizeExpression: z.string().min(1).describe("Ejemplo: 2 mm"),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            edgeCount: z.number(),
            size: z.string(),
        }),
    },
}, async ({ bodyIndex = 1, edgeIndices, sizeExpression, featureName }) => {
    const { result } = await addInventorEdgeChamfer({
        bodyIndex,
        edgeIndices,
        sizeExpression,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Chamfer creado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_pattern_features_rectangular", {
    title: "Inventor Pattern Features Rectangular",
    description: "Crea un patron rectangular a partir de features existentes en la pieza activa.",
    inputSchema: {
        featureNames: z.array(z.string().min(1)).min(1),
        xDirection: z.string().default("x"),
        xCount: z.number().int().min(2),
        xSpacingExpression: z.string().min(1),
        yDirection: z.string().optional(),
        yCount: z.number().int().min(1).default(1),
        ySpacingExpression: z.string().optional(),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            featureCount: z.number(),
            xCount: z.number(),
            xSpacing: z.string(),
            yCount: z.number(),
            ySpacing: z.string().nullable(),
        }),
    },
}, async ({ featureNames, xDirection = "x", xCount, xSpacingExpression, yDirection, yCount = 1, ySpacingExpression, featureName, }) => {
    const { result } = await rectangularPatternInventorFeatures({
        featureNames,
        xDirection,
        xCount,
        xSpacingExpression,
        yDirection,
        yCount,
        ySpacingExpression,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Patron creado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_pattern_features_rectangular", {
    title: "Inventor Edit Pattern Features Rectangular",
    description: "Edita conteos, separaciones y computeType de un patron rectangular existente.",
    inputSchema: {
        featureName: z.string().min(1),
        xCount: z.number().int().min(2),
        xSpacingExpression: z.string().min(1),
        yCount: z.number().int().min(1).optional(),
        ySpacingExpression: z.string().optional(),
        computeType: z.enum(["identical", "optimized", "adjust_to_model"]).optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            featureCount: z.number(),
            xCount: z.number(),
            xSpacing: z.string(),
            yCount: z.number(),
            ySpacing: z.string().nullable(),
            computeType: z.enum(["identical", "optimized", "adjust_to_model"]).nullable().optional(),
        }),
    },
}, async ({ featureName, xCount, xSpacingExpression, yCount, ySpacingExpression, computeType }) => {
    const { result } = await editInventorRectangularPatternFeature({
        featureName,
        xCount,
        xSpacingExpression,
        yCount,
        ySpacingExpression,
        computeType,
    });
    return {
        content: [
            {
                type: "text",
                text: `Patron rectangular editado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_pattern_features_circular", {
    title: "Inventor Pattern Features Circular",
    description: "Crea un patron circular a partir de features existentes en la pieza activa.",
    inputSchema: {
        featureNames: z.array(z.string().min(1)).min(1),
        axis: z.string().default("z"),
        count: z.number().int().min(2),
        angleExpression: z.string().default("360 deg"),
        fitWithinAngle: z.boolean().default(true),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            featureCount: z.number(),
            count: z.number(),
            angle: z.string(),
            axis: z.string(),
            fitWithinAngle: z.boolean(),
        }),
    },
}, async ({ featureNames, axis = "z", count, angleExpression = "360 deg", fitWithinAngle = true, featureName }) => {
    const { result } = await circularPatternInventorFeatures({
        featureNames,
        axis,
        count,
        angleExpression,
        fitWithinAngle,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Patron circular creado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_pattern_features_circular", {
    title: "Inventor Edit Pattern Features Circular",
    description: "Edita conteo, angulo, fitWithinAngle y computeType de un patron circular existente.",
    inputSchema: {
        featureName: z.string().min(1),
        count: z.number().int().min(2),
        angleExpression: z.string().optional(),
        fitWithinAngle: z.boolean().optional(),
        computeType: z.enum(["identical", "optimized", "adjust_to_model"]).optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            featureCount: z.number(),
            count: z.number(),
            angle: z.string(),
            axis: z.string(),
            fitWithinAngle: z.boolean(),
            computeType: z.enum(["identical", "optimized", "adjust_to_model"]).nullable().optional(),
        }),
    },
}, async ({ featureName, count, angleExpression, fitWithinAngle, computeType }) => {
    const { result } = await editInventorCircularPatternFeature({
        featureName,
        count,
        angleExpression,
        fitWithinAngle,
        computeType,
    });
    return {
        content: [
            {
                type: "text",
                text: `Patron circular editado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_mirror_features", {
    title: "Inventor Mirror Features",
    description: "Crea un mirror de features existentes respecto de un plano o work plane.",
    inputSchema: {
        featureNames: z.array(z.string().min(1)).min(1),
        plane: z.enum(["xy", "xz", "yz"]).default("yz"),
        workPlaneName: z.string().optional(),
        computeType: z.enum(["identical", "optimized", "adjust_to_model"]).default("identical"),
        operation: z.enum(["join", "cut", "intersect", "new_body"]).default("new_body"),
        removeOriginal: z.boolean().default(false),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            featureCount: z.number(),
            mirrorPlaneName: z.string(),
            computeType: z.string(),
            operation: z.string(),
            removeOriginal: z.boolean(),
        }),
    },
}, async ({ featureNames, plane = "yz", workPlaneName, computeType = "identical", operation = "new_body", removeOriginal = false, featureName, }) => {
    const { result } = await mirrorInventorFeatures({
        featureNames,
        plane,
        workPlaneName,
        computeType,
        operation,
        removeOriginal,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Mirror creado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_edit_mirror_feature", {
    title: "Inventor Edit Mirror Feature",
    description: "Edita plano, computeType, operacion y removeOriginal de un mirror existente.",
    inputSchema: {
        featureName: z.string().min(1),
        plane: z.enum(["xy", "xz", "yz"]).optional(),
        workPlaneName: z.string().optional(),
        computeType: z.enum(["identical", "optimized", "adjust_to_model"]).optional(),
        operation: z.enum(["join", "cut", "intersect", "new_body"]).optional(),
        removeOriginal: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            featureCount: z.number(),
            mirrorPlaneName: z.string(),
            computeType: z.enum(["identical", "optimized", "adjust_to_model"]).nullable().optional(),
            operation: z.string().nullable(),
            removeOriginal: z.boolean(),
        }),
    },
}, async ({ featureName, plane, workPlaneName, computeType, operation, removeOriginal }) => {
    const { result } = await editInventorMirrorFeature({
        featureName,
        plane,
        workPlaneName,
        computeType,
        operation,
        removeOriginal,
    });
    return {
        content: [
            {
                type: "text",
                text: `Mirror editado: ${result.feature.name} (${result.feature.mirrorPlaneName})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_combine_bodies", {
    title: "Inventor Combine Bodies",
    description: "Combina cuerpos solidos existentes usando join, cut o intersect.",
    inputSchema: {
        baseBodyIndex: z.number().int().positive(),
        toolBodyIndices: z.array(z.number().int().positive()).min(1),
        operation: z.enum(["join", "cut", "intersect"]),
        keepToolBodies: z.boolean().default(false),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            baseBodyIndex: z.number(),
            toolBodyCount: z.number(),
            operation: z.string(),
            keepToolBodies: z.boolean(),
            bodyCount: z.number(),
        }),
    },
}, async ({ baseBodyIndex, toolBodyIndices, operation, keepToolBodies = false, featureName }) => {
    const { result } = await combineInventorBodies({
        baseBodyIndex,
        toolBodyIndices,
        operation,
        keepToolBodies,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Combine creado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_split_body", {
    title: "Inventor Split Body",
    description: "Divide un body usando un plano base o work plane existente.",
    inputSchema: {
        bodyIndex: z.number().int().positive().default(1),
        plane: z.enum(["xy", "xz", "yz"]).default("yz"),
        workPlaneName: z.string().optional(),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            bodyIndex: z.number(),
            splitPlaneName: z.string(),
            bodyCount: z.number(),
        }),
    },
}, async ({ bodyIndex = 1, plane = "yz", workPlaneName, featureName }) => {
    const { result } = await splitInventorBody({
        bodyIndex,
        plane,
        workPlaneName,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Split creado: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_coil", {
    title: "Inventor Create Coil",
    description: "Crea una bobina 3D a partir de un perfil de sketch y un eje.",
    inputSchema: {
        sketchName: z.string().min(1),
        profileIndex: z.number().int().positive().default(1),
        axis: z.string().default("z").describe("x, y, z o nombre de work axis."),
        revolutionsExpression: z.string().min(1).describe("Ejemplo: 5"),
        heightExpression: z.string().min(1).describe("Ejemplo: 30 mm"),
        operation: z.enum(["join", "cut", "intersect"]).default("join"),
        clockwiseRotation: z.boolean().default(false),
        axisDirectionReversed: z.boolean().default(false),
        taperAngleExpression: z.string().default("0 deg"),
        featureName: z.string().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        feature: z.object({
            name: z.string(),
            sketchName: z.string(),
            profileIndex: z.number(),
            axis: z.string(),
            revolutions: z.string(),
            height: z.string(),
            operation: z.string(),
            bodyCount: z.number(),
        }),
    },
}, async ({ sketchName, profileIndex = 1, axis = "z", revolutionsExpression, heightExpression, operation = "join", clockwiseRotation = false, axisDirectionReversed = false, taperAngleExpression = "0 deg", featureName, }) => {
    const { result } = await createInventorCoil({
        sketchName,
        profileIndex,
        axis,
        revolutionsExpression,
        heightExpression,
        operation,
        clockwiseRotation,
        axisDirectionReversed,
        taperAngleExpression,
        featureName,
    });
    return {
        content: [
            {
                type: "text",
                text: `Coil creada: ${result.feature.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_occurrence_faces", {
    title: "Inventor List Occurrence Faces",
    description: "Lista las faces de una ocurrencia en el ensamblaje activo para usar constraints de forma precisa.",
    inputSchema: {
        occurrenceName: z.string().min(1),
        bodyIndex: z.number().int().positive().default(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        occurrenceName: z.string(),
        bodyIndex: z.number(),
        faces: z.array(inventorOccurrenceFaceSchema),
    },
}, async ({ occurrenceName, bodyIndex = 1 }) => {
    const { result } = await listInventorOccurrenceFaces(occurrenceName, bodyIndex);
    return {
        content: [
            {
                type: "text",
                text: `${result.occurrenceName}: ${result.faces.length} faces`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_list_occurrence_edges", {
    title: "Inventor List Occurrence Edges",
    description: "Lista los edges de una ocurrencia en el ensamblaje activo para usar inserts u otras referencias mecanicas.",
    inputSchema: {
        occurrenceName: z.string().min(1),
        bodyIndex: z.number().int().positive().default(1),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        occurrenceName: z.string(),
        bodyIndex: z.number(),
        edges: z.array(inventorBodyEdgeSchema),
    },
}, async ({ occurrenceName, bodyIndex = 1 }) => {
    const { result } = await listInventorOccurrenceEdges(occurrenceName, bodyIndex);
    return {
        content: [
            {
                type: "text",
                text: `${result.occurrenceName}: ${result.edges.length} edges`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_face_constraint", {
    title: "Inventor Add Face Constraint",
    description: "Crea un mate o flush entre dos faces de ocurrencias dentro del ensamblaje activo.",
    inputSchema: {
        constraintType: z.enum(["mate", "flush"]),
        occurrenceOne: z.string().min(1),
        bodyIndexOne: z.number().int().positive().default(1),
        faceIndexOne: z.number().int().positive(),
        occurrenceTwo: z.string().min(1),
        bodyIndexTwo: z.number().int().positive().default(1),
        faceIndexTwo: z.number().int().positive(),
        offsetExpression: z.string().default("0 mm"),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        constraint: z.object({
            name: z.string(),
            constraintType: z.string(),
            occurrenceOne: z.string(),
            faceIndexOne: z.number(),
            occurrenceTwo: z.string(),
            faceIndexTwo: z.number(),
            offset: z.string(),
        }),
    },
}, async ({ constraintType, occurrenceOne, bodyIndexOne = 1, faceIndexOne, occurrenceTwo, bodyIndexTwo = 1, faceIndexTwo, offsetExpression = "0 mm", }) => {
    const { result } = await addInventorFaceConstraint({
        constraintType,
        occurrenceOne,
        bodyIndexOne,
        faceIndexOne,
        occurrenceTwo,
        bodyIndexTwo,
        faceIndexTwo,
        offsetExpression,
    });
    return {
        content: [
            {
                type: "text",
                text: `Constraint creada: ${result.constraint.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_insert_constraint", {
    title: "Inventor Add Insert Constraint",
    description: "Crea un insert entre dos edges circulares de ocurrencias dentro del ensamblaje activo.",
    inputSchema: {
        occurrenceOne: z.string().min(1),
        bodyIndexOne: z.number().int().positive().default(1),
        edgeIndexOne: z.number().int().positive(),
        occurrenceTwo: z.string().min(1),
        bodyIndexTwo: z.number().int().positive().default(1),
        edgeIndexTwo: z.number().int().positive(),
        offsetExpression: z.string().default("0 mm"),
        axesOpposed: z.boolean().default(false),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        constraint: z.object({
            name: z.string(),
            constraintType: z.literal("insert"),
            occurrenceOne: z.string(),
            bodyIndexOne: z.number(),
            edgeIndexOne: z.number(),
            occurrenceTwo: z.string(),
            bodyIndexTwo: z.number(),
            edgeIndexTwo: z.number(),
            offset: z.string(),
            axesOpposed: z.boolean(),
        }),
    },
}, async ({ occurrenceOne, bodyIndexOne = 1, edgeIndexOne, occurrenceTwo, bodyIndexTwo = 1, edgeIndexTwo, offsetExpression = "0 mm", axesOpposed = false, }) => {
    const { result } = await addInventorInsertConstraint({
        occurrenceOne,
        bodyIndexOne,
        edgeIndexOne,
        occurrenceTwo,
        bodyIndexTwo,
        edgeIndexTwo,
        offsetExpression,
        axesOpposed,
    });
    return {
        content: [
            {
                type: "text",
                text: `Constraint insert creada: ${result.constraint.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_angle_constraint", {
    title: "Inventor Add Angle Constraint",
    description: "Crea un angle constraint entre dos faces de ocurrencias dentro del ensamblaje activo.",
    inputSchema: {
        occurrenceOne: z.string().min(1),
        bodyIndexOne: z.number().int().positive().default(1),
        faceIndexOne: z.number().int().positive(),
        occurrenceTwo: z.string().min(1),
        bodyIndexTwo: z.number().int().positive().default(1),
        faceIndexTwo: z.number().int().positive(),
        angleExpression: z.string().min(1).describe("Ejemplo: 45 deg"),
        solutionType: z.enum(["directed", "undirected"]).default("directed"),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        constraint: z.object({
            name: z.string(),
            constraintType: z.literal("angle"),
            occurrenceOne: z.string(),
            bodyIndexOne: z.number(),
            faceIndexOne: z.number(),
            occurrenceTwo: z.string(),
            bodyIndexTwo: z.number(),
            faceIndexTwo: z.number(),
            angle: z.string(),
            solutionType: z.string(),
        }),
    },
}, async ({ occurrenceOne, bodyIndexOne = 1, faceIndexOne, occurrenceTwo, bodyIndexTwo = 1, faceIndexTwo, angleExpression, solutionType = "directed", }) => {
    const { result } = await addInventorAngleConstraint({
        occurrenceOne,
        bodyIndexOne,
        faceIndexOne,
        occurrenceTwo,
        bodyIndexTwo,
        faceIndexTwo,
        angleExpression,
        solutionType,
    });
    return {
        content: [
            {
                type: "text",
                text: `Constraint angle creada: ${result.constraint.name} (${result.constraint.angle})`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_tangent_constraint", {
    title: "Inventor Add Tangent Constraint",
    description: "Crea un tangent constraint entre una face o edge y un edge circular de ocurrencias dentro del ensamblaje activo.",
    inputSchema: {
        entityOneType: z.enum(["face", "edge"]).default("face"),
        occurrenceOne: z.string().min(1),
        bodyIndexOne: z.number().int().positive().default(1),
        entityOneIndex: z.number().int().positive(),
        occurrenceTwo: z.string().min(1),
        bodyIndexTwo: z.number().int().positive().default(1),
        edgeIndexTwo: z.number().int().positive(),
        insideTangency: z.boolean().default(false),
        offsetExpression: z.string().default("0 mm"),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        constraint: z.object({
            name: z.string(),
            constraintType: z.literal("tangent"),
            entityOneType: z.enum(["face", "edge"]),
            occurrenceOne: z.string(),
            bodyIndexOne: z.number(),
            entityOneIndex: z.number(),
            occurrenceTwo: z.string(),
            bodyIndexTwo: z.number(),
            edgeIndexTwo: z.number(),
            insideTangency: z.boolean(),
            offset: z.string(),
        }),
    },
}, async ({ entityOneType = "face", occurrenceOne, bodyIndexOne = 1, entityOneIndex, occurrenceTwo, bodyIndexTwo = 1, edgeIndexTwo, insideTangency = false, offsetExpression = "0 mm", }) => {
    const { result } = await addInventorTangentConstraint({
        entityOneType,
        occurrenceOne,
        bodyIndexOne,
        entityOneIndex,
        occurrenceTwo,
        bodyIndexTwo,
        edgeIndexTwo,
        insideTangency,
        offsetExpression,
    });
    return {
        content: [
            {
                type: "text",
                text: `Constraint tangent creada: ${result.constraint.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_create_projected_view", {
    title: "Inventor Create Projected View",
    description: "Crea una projected view a partir de una drawing view existente en la hoja activa.",
    inputSchema: {
        parentViewName: z.string().min(1),
        position: point2Schema.default([350, 150]),
        positionUnits: z.enum(["mm", "cm", "m", "in", "ft"]).default("mm"),
        style: z.enum(["from_base", "hidden_line_removed", "hidden_line", "shaded", "shaded_hidden_line"]).default("from_base"),
        drawingPath: z.string().optional(),
    },
    outputSchema: {
        drawingDocument: inventorDocumentSummarySchema,
        view: z.object({
            name: z.string(),
            scaleString: z.string(),
            positionCm: point2Schema,
            style: z.string(),
            parentViewName: z.string(),
        }),
        savedDrawingPath: z.string().nullable(),
    },
}, async ({ parentViewName, position = [350, 150], positionUnits = "mm", style = "from_base", drawingPath, }) => {
    const { result } = await createInventorProjectedView({
        parentViewName,
        position,
        positionUnits,
        style,
        drawingPath,
    });
    return {
        content: [
            {
                type: "text",
                text: `Projected view creada: ${result.view.name}`,
            },
        ],
        structuredContent: result,
    };
});
server.registerTool("inventor_add_hole_table", {
    title: "Inventor Add Hole Table",
    description: "Crea una hole table sobre una drawing view del plano activo. En Inventor 2027 esto permite aprovechar estilos que incluyen slots en la tabla.",
    inputSchema: {
        viewName: z.string().min(1),
        placementPoint: point2Schema,
        positionUnits: inventorLengthUnitsSchema.default("mm"),
        styleName: z.string().optional(),
        title: z.string().optional(),
        showTitle: z.boolean().optional(),
        includeDrilledHoleFeatures: z.boolean().optional(),
        includeCounterBoreHoleFeatures: z.boolean().optional(),
        includeCounterSinkHoleFeatures: z.boolean().optional(),
        includeThreadedHoleFeatures: z.boolean().optional(),
        includeCircularCuts: z.boolean().optional(),
        includeCentermarks: z.boolean().optional(),
        includeRecoveredPunchCenters: z.boolean().optional(),
    },
    outputSchema: {
        document: inventorDocumentSummarySchema,
        holeTable: inventorHoleTableSchema,
    },
}, async ({ viewName, placementPoint, positionUnits = "mm", styleName, title, showTitle, includeDrilledHoleFeatures, includeCounterBoreHoleFeatures, includeCounterSinkHoleFeatures, includeThreadedHoleFeatures, includeCircularCuts, includeCentermarks, includeRecoveredPunchCenters, }) => {
    const { result } = await addInventorHoleTable({
        viewName,
        placementPoint,
        positionUnits,
        styleName,
        title,
        showTitle,
        includeDrilledHoleFeatures,
        includeCounterBoreHoleFeatures,
        includeCounterSinkHoleFeatures,
        includeThreadedHoleFeatures,
        includeCircularCuts,
        includeCentermarks,
        includeRecoveredPunchCenters,
    });
    return {
        content: [
            {
                type: "text",
                text: `Hole table creada en ${result.holeTable.parentViewName ?? viewName} con ${result.holeTable.rowCount} filas.`,
            },
        ],
        structuredContent: result,
    };
});
server.registerResource("inventor-playbook", "mcp-codex://inventor/playbook", {
    title: "Inventor Playbook",
    description: "Guia operativa para que Codex priorice iteracion sobre el documento activo y elija mejor las tools de Inventor.",
    mimeType: "application/json",
}, async () => {
    return {
        contents: [
            {
                uri: "mcp-codex://inventor/playbook",
                mimeType: "application/json",
                text: JSON.stringify({
                    name: "mcp-codex",
                    version: "1.23.0",
                    policy: {
                        activeDocumentFirst: true,
                        defaultUnitsForNewParts: "mm",
                        iterationRules: [
                            "Empieza con inventor_ensure_document y reutiliza el documento activo cuando sea compatible.",
                            "Antes de crear nuevas features, usa inventor_inspect_active_document, inventor_list_part_features, inventor_list_bodies y, si la pieza es compleja, inventor_validate_part_3d, inventor_review_part_3d, inventor_multimodal_review_part_3d o inventor_design_with_review.",
                            "Si el usuario pide un objeto real, comercial, historico o de estilo reconocible sin suficientes medidas, no inventes dimensiones exactas.",
                            "Antes de modelar un objeto ambiguo, arma una lista minima de dimensiones e interfaces criticas.",
                            "Si faltan medidas criticas, busca fuentes confiables en este orden: fabricante o datasheet, norma tecnica, plano o manual oficial, museo o publicacion especializada, y solo despues referencias secundarias.",
                            "Cuando necesites referencias de modelo, piezas comerciales o geometria guia, intenta primero add-ons integrados en Inventor como 3Dfindit u otros conectores instalados antes de salir a la web.",
                            "Si 3Dfindit esta disponible, prefiere inventor_3dfindit_find_reference, inventor_3dfindit_search_ui o inventor_3dfindit_geosearch antes de investigar en la web abierta.",
                            "Solo pasa a la web si el add-on no devuelve resultados utiles, queda bloqueado por login, no tiene la categoria necesaria o la referencia visible no sirve para el caso.",
                            "Si el usuario ya proporciona un archivo nativo de Inventor como IPT o IAM y abre bien con cuerpos utilizables, esa pasa a ser la referencia principal para modelar o remodelar.",
                            "Si el usuario ya proporciona un archivo local STEP, IGES o SAT, intenta abrirlo con inventor_open_document antes de reconstruir la geometria desde cero, siempre que Inventor pueda traducirlo.",
                            "Si ya existe un IPT o IAM usable de la misma pieza, no vuelvas a preferir STL u OBJ salvo que el usuario pida revisar la malla original por separado.",
                            "No uses fotos sueltas, renders, marketplaces, blogs ni videos de YouTube u otras plataformas como unica base para fijar dimensiones exactas.",
                            "Separa siempre medidas confirmadas de medidas estimadas. Si una medida no confirmada afecta ajuste, interfaz o funcionalidad, deten el modelado o declara el riesgo explicitamente.",
                            "Si el usuario entrega una malla STL u OBJ para guiar forma, no derives la pieza final solo desde la bounding box, una orientacion supuesta o medidas anatomicas genericas.",
                            "Antes de remodelar a partir de una malla, importa la malla, captura vistas y compara su silueta con referenceImagePaths o referenceImageUrls usando inventor_multimodal_review_part_3d o inventor_design_with_review.",
                            "Si la malla no se parece al objetivo, tiene landmarks ambiguos o la revision multimodal marca low referenceFit, detente y reporta que la referencia no es fiable antes de seguir modelando.",
                            "Antes de rehacer un sketch, usa inventor_list_sketches e inventor_inspect_sketch para ver si basta con editarlo.",
                            "Si un sketch auxiliar ya no sirve y no esta referenciado, prefiere inventor_delete_sketch en vez de dejar basura acumulada.",
                            "Si el cambio es geometrico dentro de un boceto, prefiere inventor_add_sketch_entities o inventor_delete_sketch_entities.",
                            "No asumas que todos los detalles deben dibujarse en XY; elige el plano segun la direccion real del relieve, corte o saliente que quieres modelar.",
                            "Si un detalle sobresale de la silueta principal, como labios, aletas, pliegues, orejas, rebordes o picos, prefiere dibujarlo en YZ, XZ o en un work plane auxiliar antes que extruirlo desde la cara frontal por comodidad.",
                            "Si el sketch usa textos o imagenes de referencia, prefiere inspeccionarlos y editarlos antes de borrarlos y recrearlos.",
                            "Si el boceto usa puntos explicitos, slots o offsets guiados, prefiere editar puntos, slots y offsets antes de redibujar perfiles completos.",
                            "Si necesitas ajustar coordenadas de una linea, circulo, arco, elipse o spline ya existente, usa las tools edit de sketch antes de redibujar.",
                            "Si el cambio es un desplazamiento, giro o copia de geometria existente, prefiere inventor_move_sketch_objects o inventor_rotate_sketch_objects.",
                            "Si el boceto necesita paralelas equidistantes, prefiere inventor_offset_sketch_entities o inventor_offset_sketch_entities_to_point antes de copiar lineas a mano.",
                            "Si loft, sweep o transiciones complejas necesitan mejor referencia geometrica, usa inventor_create_work_plane_three_points, inventor_create_work_plane_two_planes o inventor_create_work_plane_plane_point antes de improvisar sketches en planos pobres.",
                            "Para detalles que nacen sobre un cuerpo curvo, define primero un plano de construccion util y dibuja el perfil desde ese plano, en vez de proyectar todo desde la cara de entrada y esperar que una extrusion lo resuelva.",
                            "Si el boceto requiere redondear esquinas 2D, usa inventor_add_sketch_fillet.",
                            "Si ya existe un sketch pattern, prefiere editarlo antes de recrear la misma repeticion en el boceto.",
                            "Si el sketch debe quedar parametrico, usa inventor_list_sketch_constraints o inventor_list_sketch_dimensions antes de agregar o editar restricciones y cotas.",
                            "Para relaciones entre puntos, prefiere point constraints, ground y midpoint_to_arc antes de forzar geometria a mano.",
                            "Si hay circulos o relaciones de tangencia, prefiere los constraints avanzados en vez de mover la geometria a mano.",
                            "Si el sketch requiere simetria, igualdad o cotas de referencia, usa symmetry, equal_length, tangent_distance, offset y dimensiones driven antes de redibujarlo.",
                            "Si el usuario pide una forma suave u organica, como domo, cupula, carcasa redondeada, transicion lisa o silueta fluida, no la aproximes con polilineas salvo que el facetado sea intencional.",
                            "Para perfiles suaves en sketch, prefiere circle, arc, ellipse, elliptical_arc, fit_spline o control_point_spline antes que cadenas de lineas cortas.",
                            "Si una silueta curva ya fue dibujada con muchos segmentos rectos, inspeccionala y reemplazala por arcos o splines antes de extruir, hacer shell o validar el acabado.",
                            "Si la forma es axialmente simetrica, como domos, cupulas, tapas, bulbos o botellas, prefiere revolve a extrude desde perfiles poligonales.",
                            "Si la forma cambia por secciones suaves, como carcasas, morros, transiciones o blends, prefiere loft entre perfiles curvos antes que apilar extrusiones escalonadas.",
                            "Para piezas con paredes suaves, construye primero la forma externa lisa con curvas, revolve, loft o sweep y luego aplica shell cuando convenga.",
                            "Si necesitas continuidad visual entre curvas, agrega tangent, concentric, equal_radius o smooth constraints antes de pasar a 3D.",
                            "Si necesitas guiar una silueta compleja desde una referencia 2D, prefiere sketch_image y curvas editables en el sketch antes que reconstruirla con segmentos rectos.",
                            "Si el detalle cambia la silueta lateral o superior mas que la frontal, crea el sketch en YZ o XZ antes de usar una extrusion frontal que deforme la figura.",
                            "Para labios, aletas, pliegues, capuchones o salientes organicos, considera un perfil en plano lateral y luego loft, sweep, rib o mirror segun corresponda.",
                            "Si usas referencias externas para geometria compleja, prefiere datasheet, blueprint o CAD neutro como STEP, IGES o SAT antes que STL; usa STL solo como referencia visual secundaria porque viene facetado.",
                            "YouTube y otras plataformas de video pueden servir para entender montaje o movimiento, pero no deben usarse como fuente primaria de geometria o dimensiones.",
                            "Si una extrusion ya existe, usa inventor_edit_extrude_feature en lugar de recrear toda la pieza.",
                            "Si una revolucion ya existe, usa inventor_edit_revolve_feature antes de crear otra.",
                            "Si ya existe un barrido, prefiere inventor_edit_sweep_feature antes de crear otro.",
                            "Si ya existe una solevacion, prefiere inventor_edit_loft_feature antes de recrearla.",
                            "Si necesitas nervios estructurales sobre el cuerpo actual, considera inventor_create_rib solo cuando el sketch ya este bien validado; Inventor 2026.2 sigue siendo sensible a esa operacion por COM.",
                            "Si un shell ya existe, usa inventor_edit_shell_feature antes de rehacer el vaciado.",
                            "Si necesitas convertir caras existentes en volumen util, considera inventor_create_thicken antes de reconstruir toda la pieza con nuevos sketches.",
                            "Si necesitas cerrar o consolidar superficies existentes, considera inventor_create_knit antes de rehacer la topologia desde cero.",
                            "Si necesitas una correccion local rapida sobre caras existentes, considera inventor_move_face antes de rehacer el arbol de features.",
                            "Si una correccion local se resuelve eliminando caras defectuosas y curando el resto, considera inventor_delete_face antes de redibujar media pieza.",
                            "Si una correccion local requiere adaptar una zona a otra superficie ya existente, considera inventor_replace_face antes de rehacer varias features aguas arriba.",
                            "Si ya existe un draft, ajusta angulo y sentido con inventor_edit_face_draft_feature antes de recrearlo.",
                            "Si ya existe un patron rectangular o circular, prefiere editarlo con las tools de pattern edit.",
                            "Si ya existe un mirror, prefiere inventor_edit_mirror_feature antes de crear otro.",
                            "Si una feature sobra temporalmente, prefiere inventor_set_part_feature_suppressed antes de borrarla.",
                            "Usa inventor_delete_part_feature solo cuando la feature deba desaparecer del arbol.",
                            "Despues de cambios importantes en una pieza compleja, como extrude, revolve, sweep, loft, rib, shell, mirror, combine, coil o patterns, puedes ejecutar inventor_design_with_review como checkpoint intermedio si el riesgo lo justifica.",
                            "Antes de responder al usuario que una pieza .ipt quedo lista, corregida o terminada, ejecuta siempre inventor_design_with_review como ultima verificacion.",
                            "No uses solo inventor_validate_part_3d, inventor_review_part_3d o capturas sueltas como gate final si el cambio era visual, de silueta o de parecido con una referencia.",
                            "Si inventor_design_with_review devuelve needs_revision o blocked, no reportes exito: corrige primero y vuelve a correrlo antes de cerrar la tarea.",
                            "Antes de dar por terminada una pieza con logica interna, bisagras o roscas, usa inventor_capture_section_views si hace falta evidencia adicional del volumen interno.",
                            "Si quieres una auditoria visual mas abierta sobre inconsistencias o mejoras posibles, usa inventor_multimodal_review_part_3d; por defecto usa Ollama local y tambien admite OpenAI si configuras MULTIMODAL_PROVIDER=openai.",
                            "Si la pieza debe parecer un objeto concreto, un estilo reconocible o una referencia de internet, pasa referenceImageUrls o referenceImagePaths a inventor_multimodal_review_part_3d o inventor_design_with_review para comparar el modelo contra referencias reales.",
                            "Cuando uses investigacion externa para modelar, resume al usuario las fuentes usadas y distingue entre dimensiones confirmadas y estimadas.",
                            "Antes de dar por valido un ensamblaje, confirma el documento activo con inventor_status o inventor_get_active_document si hay varios IPT/IAM abiertos, y revisa inventor_list_assembly_relationships e inventor_analyze_interference.",
                            "Para detectar piezas flotando o subdefinidas, usa inventor_get_occurrence_dof o inventor_validate_assembly.",
                            "Si el ensamblaje necesita movimiento nativo y no solo constraints, crea joints con inventor_add_joint y edita su comportamiento con inventor_edit_joint; hoy admite rigid, revolute, slider, cylindrical, planar y ball.",
                            "Si el mecanismo tiene topes o carrera valida conocida, configura esos limites con inventor_configure_constraint_limits antes de drivear el recorrido.",
                            "Si el ensamblaje tiene movimiento o topologia mecanica, usa inventor_drive_relationship sobre constraints o joints clave para revisar recorrido antes de concluir.",
                            "Si necesitas evidencia de colisiones y clearances a lo largo del recorrido, usa inventor_sweep_relationship_motion en vez de una sola posicion.",
                            "Si necesitas revisar un ajuste puntual entre dos componentes, usa inventor_measure_min_distance.",
                            "Si necesitas confirmar que un pin, gancho cilindrico o eje atraviesa un agujero, lista caras con inventor_list_occurrence_faces y valida radios/ejes/holgura con inventor_analyze_cylindrical_fit; no concluyas encaje solo por cero interferencia.",
                            "Si necesitas inspeccion visual real del volumen o del armado, genera vistas con inventor_capture_views antes de concluir.",
                            "Si necesitas revisar huecos internos, pasadores incompletos o geometria cortada dentro de una pieza, usa inventor_capture_section_views; para detalles desplazados usa offset o centerOccurrenceName en vez de un corte global que no pase por la zona.",
                            "Si sospechas que hay piezas internas u ocultas, usa inventor_find_visible_occurrences para revisar que aparezcan desde varias orientaciones.",
                            "Si creaste work planes, work axes o work points auxiliares y ya no se reutilizaran, borralos con las tools delete correspondientes para no saturar el .ipt.",
                            "Al terminar bloques de validacion o exploracion sobre .ipt temporales creados por el MCP, usa inventor_close_mcp_temp_documents.",
                        ],
                    },
                    supportResources: [
                        "mcp-codex://inventor/intent-templates",
                        "mcp-codex://inventor/reference-policy",
                        "mcp-codex://inventor/benchmark-prompts"
                    ],
                    referencePolicy: {
                        nativeInventorReferenceFormats: ["IPT", "IAM"],
                        meshReferenceWorkflow: [
                            "import_mesh_first",
                            "capture_views_or_sections",
                            "compare_against_user_reference_images",
                            "stop_if_reference_fit_is_low_or_orientation_is_ambiguous",
                            "only_then_remodel_clean_geometry"
                        ],
                        modelReferenceSearchOrder: [
                            "inventor_addon_search",
                            "official_manufacturer_web_or_cad_portal",
                            "secondary_certified_supplier_portal",
                            "general_web_research"
                        ],
                        addonFirstTools: [
                            "inventor_3dfindit_find_reference",
                            "inventor_3dfindit_search_ui",
                            "inventor_3dfindit_geosearch",
                            "inventor_list_addins"
                        ],
                        addonFallbackConditions: [
                            "no_visible_results",
                            "login_blocking_required_action",
                            "result_not_relevant_or_not_usable",
                            "addon_not_installed_or_not_active"
                        ],
                        primaryReferenceSources: [
                            "official_manufacturer_datasheet",
                            "official_manufacturer_cad",
                            "official_manual_or_drawing",
                            "engineering_standard"
                        ],
                        secondaryReferenceSources: [
                            "TraceParts_supplier_certified",
                            "3DContentCentral_supplier_certified",
                            "museum_or_specialist_reference"
                        ],
                        blockedAsPrimarySources: [
                            "YouTube",
                            "video_platforms",
                            "GrabCAD_user_uploads",
                            "CGTrader_marketplace",
                            "marketplace_photos",
                            "render_only_images"
                        ],
                        ifLocalNeutralCadProvided: "open_with_inventor_open_document_first",
                        ifLocalInventorNativeProvided: "open_with_inventor_open_document_first_and_prefer_as_primary_reference",
                        preferredCadFormats: ["STEP", "IGES", "SAT"],
                        secondaryCadFormats: ["STL"]
                    },
                    shapeHeuristics: [
                        {
                            intent: "formas_suaves_y_organicas",
                            avoid: ["line", "rectangle", "polygon", "extrude_from_segmented_profile"],
                            prefer2d: ["circle", "three_point_arc", "center_start_end_arc", "ellipse", "elliptical_arc", "fit_spline", "control_point_spline"],
                            prefer3d: ["inventor_revolve_sketch", "inventor_create_loft", "inventor_create_sweep", "inventor_create_shell"],
                            constraints: ["inventor_add_sketch_tangent_constraint", "inventor_add_sketch_concentric_constraint", "inventor_add_sketch_equal_radius_constraint", "inventor_add_sketch_smooth_constraint"],
                            notes: [
                                "No aproximar domos, cupulas o blends suaves con cadenas de lineas salvo que el facetado sea deseado.",
                                "Si la forma es de revolucion, usar revolve con perfil curvo antes que extrude.",
                                "Si la forma cambia por secciones, usar loft entre perfiles curvos antes que escalones extruidos.",
                                "Aplicar shell despues de obtener la forma suave principal, no antes."
                            ]
                        },
                        {
                            intent: "detalles_sobresalientes_en_otro_plano",
                            triggers: ["labios", "reborde", "aleta", "oreja", "capucha", "pliegue", "saliente", "detalle lateral"],
                            avoid: ["always_sketch_on_xy", "front_face_extrude_by_default", "project_everything_to_entry_face"],
                            preferSketchPlanes: ["yz", "xz", "work_plane_auxiliary"],
                            prefer3d: ["inventor_extrude_sketch", "inventor_create_loft", "inventor_create_sweep", "inventor_create_rib", "inventor_mirror_features"],
                            preferReferences: ["inventor_create_work_plane_plane_point", "inventor_create_work_plane_three_points", "inventor_create_work_plane_two_planes"],
                            notes: [
                                "Elegir el plano por la direccion del relieve o de la silueta que cambia, no por comodidad.",
                                "Si el detalle nace de una forma curva, crear primero un work plane util antes de dibujar el perfil.",
                                "Si el detalle es simetrico, modelar un lado bien y luego espejarlo."
                            ]
                        },
                        {
                            intent: "referencias_externas_para_formas_curvas",
                            preferReferences: ["datasheet", "blueprint", "orthographic_images", "sketch_image", "STEP", "IGES", "SAT"],
                            avoidAsPrimaryGeometrySource: ["STL", "YouTube", "video_platforms"],
                            notes: [
                                "STL sirve como referencia visual secundaria, no como base exacta para geometria lisa porque ya viene facetado.",
                                "Si no hay CAD neutro, usar imagenes ortograficas o sketch_image para reconstruir curvas limpias en sketch.",
                                "No usar YouTube ni otros videos como fuente primaria de dimensiones o geometria."
                            ]
                        },
                        {
                            intent: "malla_ai_o_scan_como_guia",
                            preferReferences: ["referenceImagePaths", "referenceImageUrls", "inventor_import_mesh_file", "inventor_capture_views", "inventor_multimodal_review_part_3d"],
                            avoid: ["derive_shape_from_bounding_box_only", "generic_web_dimensions_as_primary_shape_driver", "continue_when_reference_fit_is_low"],
                            notes: [
                                "Una malla OBJ o STL de IA sirve como guia visual provisional, no como prueba de forma correcta por si sola.",
                                "Antes de remodelar, valida que la malla importada realmente se parezca al objetivo usando vistas capturadas y referencias visuales del usuario.",
                                "Si la orientacion o los landmarks de la malla siguen ambiguos, detenerse y reportar la limitacion."
                            ]
                        }
                    ],
                    inspectionTools: [
                        "inventor_get_active_document",
                        "inventor_inspect_active_document",
                        "inventor_list_occurrences",
                        "inventor_list_assembly_relationships",
                        "inventor_analyze_interference",
                        "inventor_get_occurrence_dof",
                        "inventor_measure_min_distance",
                        "inventor_analyze_cylindrical_fit",
                        "inventor_validate_assembly",
                        "inventor_sweep_relationship_motion",
                        "inventor_capture_views",
                        "inventor_capture_section_views",
                        "inventor_find_visible_occurrences",
                        "inventor_list_bodies",
                        "inventor_validate_part_3d",
                        "inventor_review_part_3d",
                        "inventor_multimodal_review_part_3d",
                        "inventor_design_with_review",
                        "inventor_list_part_features",
                        "inventor_list_sketches",
                        "inventor_inspect_sketch",
                        "inventor_delete_sketch",
                        "inventor_list_sketch_constraints",
                        "inventor_list_sketch_dimensions",
                        "inventor_list_body_faces",
                        "inventor_list_body_edges",
                        "inventor_list_occurrence_faces",
                        "inventor_list_occurrence_edges",
                    ],
                    editTools: [
                        "inventor_rename_sketch",
                        "inventor_delete_sketch",
                        "inventor_add_sketch_entities",
                        "inventor_delete_sketch_entities",
                        "inventor_edit_sketch_point",
                        "inventor_edit_sketch_line",
                        "inventor_edit_sketch_circle",
                        "inventor_edit_sketch_arc",
                        "inventor_edit_sketch_ellipse",
                        "inventor_edit_sketch_elliptical_arc",
                        "inventor_edit_sketch_spline",
                        "inventor_edit_sketch_control_point_spline",
                        "inventor_edit_sketch_text_box",
                        "inventor_edit_sketch_image",
                        "inventor_move_sketch_objects",
                        "inventor_rotate_sketch_objects",
                        "inventor_offset_sketch_entities",
                        "inventor_offset_sketch_entities_to_point",
                        "inventor_add_sketch_fillet",
                        "inventor_pattern_sketch_rectangular",
                        "inventor_edit_sketch_pattern_rectangular",
                        "inventor_pattern_sketch_circular",
                        "inventor_edit_sketch_pattern_circular",
                        "inventor_add_sketch_line_constraint",
                        "inventor_add_sketch_point_constraint",
                        "inventor_add_sketch_ground_constraint",
                        "inventor_add_sketch_equal_length_constraint",
                        "inventor_add_sketch_symmetry_constraint",
                        "inventor_add_sketch_tangent_constraint",
                        "inventor_add_sketch_concentric_constraint",
                        "inventor_add_sketch_equal_radius_constraint",
                        "inventor_add_sketch_coincident_constraint",
                        "inventor_add_sketch_midpoint_constraint",
                        "inventor_add_sketch_midpoint_to_arc_constraint",
                        "inventor_add_sketch_smooth_constraint",
                        "inventor_delete_sketch_constraints",
                        "inventor_add_sketch_dimension",
                        "inventor_add_sketch_angular_dimension",
                        "inventor_edit_sketch_dimension",
                        "inventor_delete_sketch_dimensions",
                        "inventor_upsert_user_parameters",
                        "inventor_rename_part_feature",
                        "inventor_set_part_feature_suppressed",
                        "inventor_delete_part_feature",
                        "inventor_delete_work_plane",
                        "inventor_delete_work_axis",
                        "inventor_delete_work_point",
                        "inventor_edit_extrude_feature",
                        "inventor_edit_revolve_feature",
                        "inventor_edit_sweep_feature",
                        "inventor_edit_loft_feature",
                        "inventor_edit_shell_feature",
                        "inventor_edit_face_draft_feature",
                        "inventor_edit_pattern_features_rectangular",
                        "inventor_edit_pattern_features_circular",
                        "inventor_edit_mirror_feature",
                        "inventor_edit_joint",
                        "inventor_configure_constraint_limits",
                        "inventor_move_face",
                        "inventor_delete_face",
                        "inventor_replace_face",
                        "inventor_drive_relationship",
                        "inventor_close_document",
                        "inventor_close_mcp_temp_documents",
                    ],
                    creationTools: [
                        "inventor_create_planar_sketch",
                        "inventor_create_projected_cut_section",
                        "inventor_create_work_plane_offset",
                        "inventor_create_work_plane_three_points",
                        "inventor_create_work_plane_two_planes",
                        "inventor_create_work_plane_plane_point",
                        "inventor_create_work_point",
                        "inventor_create_work_axis",
                        "inventor_extrude_sketch",
                        "inventor_revolve_sketch",
                        "inventor_create_sweep",
                        "inventor_create_loft",
                        "inventor_create_rib",
                        "inventor_create_drilled_holes",
                        "inventor_create_shell",
                        "inventor_create_face_draft",
                        "inventor_create_thicken",
                        "inventor_create_knit",
                        "inventor_add_edge_fillet",
                        "inventor_add_edge_chamfer",
                        "inventor_pattern_features_rectangular",
                        "inventor_pattern_features_circular",
                        "inventor_mirror_features",
                        "inventor_combine_bodies",
                        "inventor_split_body",
                        "inventor_create_coil",
                        "inventor_add_joint",
                        "inventor_add_insert_constraint",
                        "inventor_add_angle_constraint",
                        "inventor_add_tangent_constraint",
                    ],
                    backlog3d: [
                        "sheet metal tools",
                        "surface tools",
                        "advanced work features",
                        "derive/import/decal",
                        "direct edit tools",
                        "iLogic automation",
                    ],
                }, null, 2),
            },
        ],
    };
});
server.registerResource("inventor-intent-templates", "mcp-codex://inventor/intent-templates", {
    title: "Inventor Intent Templates",
    description: "Plantillas de estrategia por intencion para modelado en Inventor.",
    mimeType: "application/json",
}, async () => {
    return {
        contents: [
            {
                uri: "mcp-codex://inventor/intent-templates",
                mimeType: "application/json",
                text: JSON.stringify({
                    templates: [
                        {
                            id: "domo_cupula",
                            triggers: ["domo", "cupula", "cúpula", "casquete", "tapa redondeada"],
                            strategy: {
                                prefer2d: ["three_point_arc", "center_start_end_arc", "ellipse", "fit_spline"],
                                prefer3d: ["inventor_revolve_sketch", "inventor_create_shell"],
                                avoid: ["line_chain", "polygonal_profile", "extrude_from_segmented_profile"],
                                notes: [
                                    "Si la seccion es radialmente simetrica, construir un perfil curvo y usar revolve.",
                                    "Aplicar shell despues de obtener la forma suave principal."
                                ]
                            }
                        },
                        {
                            id: "botella_revolucion",
                            triggers: ["botella", "frasco", "envase", "bulbo", "boquilla suave"],
                            strategy: {
                                prefer2d: ["fit_spline", "ellipse", "arc"],
                                prefer3d: ["inventor_revolve_sketch", "inventor_create_shell"],
                                avoid: ["stacked_extrusions", "segmented_side_profile"],
                                notes: [
                                    "Separar cuello, hombro y cuerpo en un solo perfil curvo continuo.",
                                    "Usar smooth o tangent constraints si el perfil se arma por tramos."
                                ]
                            }
                        },
                        {
                            id: "carcasa_blend_suave",
                            triggers: ["carcasa", "housing", "morro", "transicion suave", "blend", "cuerpo organico"],
                            strategy: {
                                prefer2d: ["ellipse", "fit_spline", "control_point_spline"],
                                prefer3d: ["inventor_create_loft", "inventor_create_sweep", "inventor_create_shell"],
                                preferReferences: ["inventor_create_work_plane_three_points", "inventor_create_work_plane_plane_point"],
                                avoid: ["stepped_extrusions", "boxy_boolean_first"],
                                notes: [
                                    "Crear secciones limpias en work planes bien ubicados.",
                                    "Usar loft entre perfiles curvos antes de hacer shell o detalles."
                                ]
                            }
                        },
                        {
                            id: "detalle_sobresaliente_ortogonal",
                            triggers: ["labio", "labios", "reborde", "pliegue", "oreja", "aleta", "detalle que sobresale", "capucha"],
                            strategy: {
                                preferSketchPlanes: ["yz", "xz", "work_plane_auxiliary"],
                                prefer2d: ["fit_spline", "control_point_spline", "ellipse", "arc"],
                                prefer3d: ["inventor_extrude_sketch", "inventor_create_loft", "inventor_create_sweep", "inventor_create_rib", "inventor_mirror_features"],
                                preferReferences: ["inventor_create_work_plane_plane_point", "inventor_create_work_plane_three_points", "inventor_create_work_plane_two_planes"],
                                avoid: ["xy_only", "front_face_extrude_for_side_profile", "flattening_detail_to_entry_plane"],
                                notes: [
                                    "Elegir el sketch en el plano que mejor describa el perfil del detalle.",
                                    "Si el detalle cambia la silueta lateral, dibujarlo en YZ o XZ y luego generar volumen.",
                                    "Si el detalle nace sobre un cuerpo curvo, crear un work plane auxiliar antes de dibujarlo."
                                ]
                            }
                        },
                        {
                            id: "mecanismo_slider_crank",
                            triggers: ["biela-manivela", "slider-crank", "mecanismo", "recorrido", "cinematica"],
                            strategy: {
                                preferAssembly: ["inventor_add_joint", "inventor_edit_joint", "inventor_configure_constraint_limits", "inventor_sweep_relationship_motion"],
                                avoid: ["validate_only_static", "mate_only_without_motion_check"],
                                notes: [
                                    "Crear joints o constraints con carrera definida.",
                                    "Barrido de movimiento obligatorio antes de declarar exito."
                                ]
                            }
                        },
                        {
                            id: "pieza_estandar_referenciada",
                            triggers: ["tornillo", "rodamiento", "motor", "cilindro", "valvula", "componente comercial"],
                            strategy: {
                                preferReferences: ["manufacturer_datasheet", "manufacturer_cad", "STEP", "IGES", "SAT"],
                                secondaryReferences: ["TraceParts_supplier_certified", "3DContentCentral_supplier_certified"],
                                avoidAsPrimary: ["YouTube", "GrabCAD_user_uploads", "CGTrader_marketplace", "STL"],
                                notes: [
                                    "No inventar dimensiones criticas si existe fuente oficial.",
                                    "Separar dimensiones confirmadas y estimadas antes de modelar."
                                ]
                            }
                        }
                    ]
                }, null, 2),
            },
        ],
    };
});
server.registerResource("inventor-reference-policy", "mcp-codex://inventor/reference-policy", {
    title: "Inventor Reference Policy",
    description: "Politica de calidad y prioridad de referencias para modelado en Inventor.",
    mimeType: "application/json",
}, async () => {
    return {
        contents: [
            {
                uri: "mcp-codex://inventor/reference-policy",
                mimeType: "application/json",
                text: JSON.stringify({
                    qualityTiers: {
                        primary: [
                            "official manufacturer datasheet",
                            "official manufacturer technical drawing",
                            "official manufacturer CAD",
                            "engineering standard"
                        ],
                        secondary: [
                            "TraceParts supplier-certified CAD",
                            "3D ContentCentral supplier-certified CAD",
                            "specialist measured references"
                        ],
                        tertiary: [
                            "GrabCAD user uploads",
                            "CGTrader marketplace",
                            "marketplace photos",
                            "blogs",
                            "renders"
                        ]
                    },
                    meshReferenceWorkflow: [
                        "Import the mesh first",
                        "Capture orthographic or section views",
                        "Compare against user reference images before remodeling",
                        "Stop if the shape match is weak or the orientation remains ambiguous"
                    ],
                    nativeInventorReferenceFormats: ["IPT", "IAM"],
                    modelReferenceSearchOrder: [
                        "Inventor add-ons first, especially 3Dfindit or other installed supplier connectors",
                        "official manufacturer web or CAD portal",
                        "secondary certified supplier portal",
                        "general web research"
                    ],
                    addonFallbackConditions: [
                        "no useful visible results",
                        "blocking login or gated download",
                        "reference found but not suitable for the requested geometry or use case",
                        "required add-on missing or inactive"
                    ],
                    preferredFormats: ["STEP", "IGES", "SAT"],
                    secondaryFormats: ["STL"],
                    disallowedAsPrimaryGeometryOrDimensionalSource: ["YouTube", "video platforms"],
                    notes: [
                        "Para referencias de modelo o piezas comerciales, primero intenta las integraciones dentro de Inventor antes de buscar en la web.",
                        "Si ya tienes un IPT o IAM utilizable de la pieza, usalo como referencia principal antes que cualquier STL u OBJ de la misma fuente.",
                        "OBJ y STL sirven como guia visual secundaria; el problema suele ser el flujo de validacion de forma, no el formato en si.",
                        "STL puede servir como guia visual secundaria, pero no como base primaria para geometria lisa.",
                        "YouTube sirve para entender movimiento o montaje, no para fijar dimensiones exactas."
                    ]
                }, null, 2),
            },
        ],
    };
});
server.registerResource("inventor-benchmark-prompts", "mcp-codex://inventor/benchmark-prompts", {
    title: "Inventor Benchmark Prompts",
    description: "Casos de prueba recomendados para validar estrategia de modelado y seleccion de tools.",
    mimeType: "application/json",
}, async () => {
    return {
        contents: [
            {
                uri: "mcp-codex://inventor/benchmark-prompts",
                mimeType: "application/json",
                text: JSON.stringify({
                    suite: [
                        {
                            id: "smooth_dome",
                            prompt: "crea un domo liso con paredes uniformes",
                            shouldUse: ["arc_or_spline_profile", "inventor_revolve_sketch", "inventor_create_shell"],
                            shouldAvoid: ["segmented_lines", "inventor_extrude_sketch_from_polygonal_profile"],
                            passCriteria: ["no visible faceting in section profile", "final review passes"]
                        },
                        {
                            id: "bottle",
                            prompt: "modela una botella lisa con cuello y hombro suaves",
                            shouldUse: ["fit_spline", "inventor_revolve_sketch", "inventor_create_shell"],
                            shouldAvoid: ["stacked_extrusions"],
                            passCriteria: ["continuous silhouette", "reasonable wall continuity"]
                        },
                        {
                            id: "soft_housing",
                            prompt: "crea una carcasa redondeada con transicion suave entre frente y tapa",
                            shouldUse: ["inventor_create_work_plane_plane_point", "inventor_create_loft", "inventor_create_shell"],
                            shouldAvoid: ["boxy extrusions only"],
                            passCriteria: ["curved sections", "no stepped transition"]
                        },
                        {
                            id: "protruding_side_detail",
                            prompt: "agrega unos labios o rebordes que sobresalen de un cuerpo base curvo",
                            shouldUse: ["yz_or_xz_sketch", "inventor_create_work_plane_plane_point_or_three_points", "inventor_create_3d_intersection_curve_or_inventor_create_projected_cut_section", "inventor_create_loft_or_sweep_or_rib"],
                            shouldAvoid: ["xy_only", "front_face_extrude_of_side_profile"],
                            passCriteria: ["detail follows intended side silhouette", "feature is not flattened into entry face"]
                        },
                        {
                            id: "slider_crank",
                            prompt: "arma un mecanismo biela-manivela y valida su recorrido",
                            shouldUse: ["inventor_add_joint", "inventor_sweep_relationship_motion"],
                            shouldAvoid: ["static validation only"],
                            passCriteria: ["motion sweep completed", "clearance/interference report available"]
                        },
                        {
                            id: "standard_part_reference",
                            prompt: "modela un cilindro neumatico comercial con referencias confiables",
                            shouldUse: ["official references", "confirmed_vs_estimated_dimensions"],
                            shouldAvoid: ["YouTube", "marketplace-only dimensions"],
                            passCriteria: ["sources reported", "critical dimensions traced to primary or secondary certified references"]
                        }
                    ]
                }, null, 2),
            },
        ],
    };
});
server.registerPrompt(
    "inventor-playbook",
    {
        title: "Inventor Playbook",
        description: "Reglas operativas de modelado para Autodesk Inventor. Cargalo al inicio de sesion para que el asistente las aplique durante toda la conversacion.",
    },
    async () => ({
        messages: [
            {
                role: "user" as const,
                content: {
                    type: "text" as const,
                    text: `# Inventor Playbook — Reglas de sesion

Estas reglas se aplican a TODAS las operaciones de Inventor en esta sesion.

## 1. Documento activo primero
- Empieza SIEMPRE con inventor_ensure_document. Reutiliza el documento activo compatible. Solo crea uno nuevo si no existe ninguno del tipo correcto.
- NUNCA uses inventor_create_document con forceNew=true salvo que el usuario lo pida explicitamente.
- Antes de cualquier feature: inventor_inspect_active_document + inventor_list_part_features + inventor_list_bodies.

## 2. Inspeccion antes de crear
- Antes de crear un sketch nuevo: inventor_list_sketches + inventor_inspect_sketch para ver si basta editarlo.
- Antes de rehacer una feature: usa las tools edit (inventor_edit_extrude_feature, inventor_edit_revolve_feature, etc.).
- Antes de borrar algo: prefiere inventor_set_part_feature_suppressed.
- Si un sketch auxiliar ya no sirve: inventor_delete_sketch.

## 3. Dimensiones
- Si el usuario pide un objeto real sin suficientes medidas, NO inventes dimensiones. Pide las criticas antes de modelar.
- Separa siempre medidas confirmadas de estimadas. Si una estimada afecta ajuste o interfaz, declara el riesgo.
- Fuentes en orden: fabricante/datasheet > norma tecnica > plano oficial > publicacion especializada.
- No uses YouTube, renders, marketplaces ni blogs como fuente primaria de dimensiones.
- Para referencias de modelo o geometria guia, intenta primero add-ons integrados en Inventor como 3Dfindit o conectores equivalentes.
- Solo pasa a la web si el add-on no encuentra nada util, queda bloqueado por login o devuelve referencias que no sirven para el caso.
- Si el usuario ya entrega un archivo nativo de Inventor como .ipt o .iam que abre bien y contiene cuerpos utilizables, esa pasa a ser la referencia principal.
- Si existe un .ipt/.iam usable, no vuelvas a preferir STL/OBJ de la misma pieza salvo que el usuario pida revisar la malla original.
- Si la referencia externa llega como STL, OBJ o malla generada por IA, usala como guia visual de forma, no como fuente primaria de cotas exactas.
- NO fijes una forma final solo a partir de la bounding box, la orientacion supuesta o medidas anatomicas genericas sacadas de la web.
- Si el usuario entrega una malla STL/OBJ para guiar forma, primero importa la malla, captura vistas y valida que se parezca al objetivo antes de remodelar.
- Si la malla no coincide visualmente con la referencia o su orientacion sigue ambigua, detente y reporta el problema en vez de improvisar geometria.

## 4. Formas organicas y curvas
- NUNCA aproximes domos, cupulas o blends con cadenas de lineas rectas.
- Para formas axialmente simetricas (domos, tapas, botellas): usa inventor_revolve_sketch con perfil curvo.
- Para formas que cambian por secciones (carcasas, morros): usa inventor_create_loft entre perfiles curvos.
- Si ya existe un body de referencia usable y la forma tiene labios, cavidades o relieves suaves: primero extrae secciones con inventor_create_3d_intersection_curve.
- Si la interseccion 3D deja loops ambiguos o multiples paths dificiles de elegir, crea una seccion planar con inventor_create_projected_cut_section para obtener perfiles 2D seleccionables por indice.
- Para labios o relieves organicos, prefiere loft por secciones y, si hace falta controlar el borde, usa guideRails en vez de cilindros o extrusiones simples.
- Si inspeccionas un 3D sketch y ves paths abiertos o no planares, no fuerces un loft solido: usa inventor_create_loft con operation=surface o rehace la seccion para cerrarla.
- Si un 3D sketch devuelve multiples paths ambiguos, asume riesgo alto de fallo en el loft y aisla mejor la seccion antes de seguir.
- Para paredes suaves: construye la forma externa lisa (revolve/loft/sweep) y luego aplica shell.
- Perfiles 2D suaves: circle, arc, ellipse, fit_spline, control_point_spline — NO cadenas de lineas.
- Si una silueta ya tiene segmentos rectos, reemplazalos por arcos/splines antes de extruir.

## 5. Planos de sketch
- No todo va en XY. Elige el plano segun la direccion real del relieve.
- Detalles que sobresalen lateralmente (labios, aletas, rebordes): sketch en YZ, XZ o work plane auxiliar.
- Para detalles sobre cuerpos curvos: define primero un work plane util.

## 6. Gate de calidad final
- Antes de declarar una pieza terminada, ejecuta SIEMPRE inventor_design_with_review.
- Si devuelve needs_revision o blocked: corrige y vuelve a correrlo. No reportes exito hasta que pase.
- No uses solo inventor_validate_part_3d o capturas sueltas como gate final si el cambio era visual.

## 7. Ensamblajes
- Antes de dar por valido: confirma documento activo si hay varios abiertos, luego inventor_list_assembly_relationships + inventor_analyze_interference.
- Para piezas flotantes: inventor_get_occurrence_dof o inventor_validate_assembly.
- Para movimiento: inventor_drive_relationship sobre constraints o joints clave.
- Para encaje pin/agujero: inventor_list_occurrence_faces + inventor_analyze_cylindrical_fit; cero interferencia no prueba encaje.

## 8. Limpieza
- Al terminar, borra work planes/axes/points auxiliares que no se reutilicen.
- Cierra .ipt temporales del MCP con inventor_close_mcp_temp_documents.`,
                },
            },
        ],
    })
);

async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("mcp-codex listo en stdio");
}
main().catch((error) => {
    console.error("Error iniciando mcp-codex:", error);
    process.exit(1);
});
