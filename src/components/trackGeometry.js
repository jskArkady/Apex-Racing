// Public entry point for track meshes, collision surfaces and layouts.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ROAD_WIDTH } from './track/geometry/layout.js'
import { addBrakingBoards } from './track/geometry/brakingBoards.js'
import { addStartGantry } from './track/geometry/gantries.js'
import { addGrandstands } from './track/geometry/grandstands.js'
import { addPitComplex } from './track/geometry/pits.js'
import { addBroadcastCameras, addTracksideInfrastructure } from './track/geometry/trackside.js'
import { addApexLandmarks, addApexSignature } from './track/venues/apex.js'
import { addHarbourSignature } from './track/venues/harbour.js'
import { addSilverstoneSignature } from './track/venues/silverstone.js'
import { addTempleSignature } from './track/venues/temple.js'

export {
  ROAD_WIDTH,
  SURFACE_SEGMENTS,
  LOW_DETAIL_SURFACE_SEGMENTS,
  INFIELD_ALBEDO_REPEAT,
  START_GANTRY_PROGRESS,
  START_LIGHT_LATERALS,
  START_LIGHT_ROW_LEVELS,
  START_SIGNAL_BODY,
  BROADCAST_CAMERA_PROGRESS,
  TRACKSIDE_OPERATIONS_BODY_LAYOUTS,
  BROADCAST_CAMERA_SUPPORT_LAYOUT,
  TRACKSIDE_BARRIER_POST_LAYOUT,
  FLOODLIGHT_COUNT,
  SURFACE_LEVELS,
  PIT_COMPLEX_STRUCTURE_LAYOUTS,
  GANTRY_DISPLAY_LAYOUTS,
  GANTRY_ACCENT_CARRIER_LAYOUTS,
  MARSHAL_POST_PROGRESS,
  MAJOR_CORNER_PROGRESS,
} from './track/geometry/layout.js'
export * from './track/geometry/road.js'
export * from './track/geometry/barriers.js'
export * from './track/geometry/kerbs.js'
export * from './track/geometry/markings.js'
export * from './track/geometry/runoff.js'
export {
  GRANDSTAND_ACCENT_CANOPY,
  GRANDSTAND_ROOF_RIB,
  GRANDSTAND_LAYOUTS,
  createCrowdPanelGeometry,
  createGrandstandStructureGeometry,
} from './track/geometry/grandstands.js'
export {
  PIT_GARAGE_FACADE_LAYOUTS,
  PIT_GARAGE_GLASS_LAYOUTS,
  createPitGarageFacadeGeometry,
  createPitComplexStructureGeometry,
} from './track/geometry/pits.js'
export {
  GANTRY_STRUCTURE_VARIANTS,
  createGantryDisplayGeometry,
  getGantryStructureLayout,
  createGantryStructureSurfaceGeometry,
} from './track/geometry/gantries.js'
export {
  BRAKING_BOARD_LABELS,
  BRAKING_BOARD_WORLD_SCALE,
  BRAKING_BOARD_PANEL,
  getBrakingBoardLayout,
  getBrakingBoardGraphicsLayout,
  createBrakingBoardGraphicsGeometry,
} from './track/geometry/brakingBoards.js'
export {
  TRACKSIDE_OPERATIONS_VARIANTS,
  getTracksideOperationsGraphicsLayout,
  createTracksideOperationsGraphicsGeometry,
} from './track/geometry/trackside.js'
export * from './track/geometry/lighting.js'
export * from './track/geometry/palms.js'
export * from './track/venues/apexLayout.js'
export {
  createApexTentCanopyGeometry,
  createApexPitStaffBillboardGeometry,
  getApexRaceControlFacadeLayout,
  createApexRaceControlFacadeGeometry,
  createApexRaceControlRoofSurfaceGeometry,
  createApexMarshalWindowSurfaceGeometry,
  createApexVenueFacadeGeometry,
  createApexTowerRingSurfaceGeometry,
} from './track/venues/apex.js'
export {
  HARBOUR_TUNNEL_ROOF_CENTER_Y,
  HARBOUR_TUNNEL_ROOF_HEIGHT,
  HARBOUR_TUNNEL_ROOF_UNDERSIDE,
  HARBOUR_TUNNEL_START_PROGRESS,
  HARBOUR_TUNNEL_END_PROGRESS,
  HARBOUR_TUNNEL_MAX_PANEL_SPACING,
  HARBOUR_TUNNEL_PANEL_OVERLAP,
  HARBOUR_TUNNEL_LIGHT_COUNT,
  HARBOUR_TUNNEL_LIGHT_HEIGHT,
  HARBOUR_TUNNEL_LINER_INNER_OFFSET,
  HARBOUR_TUNNEL_LIGHT_FIXTURE,
  HARBOUR_TUNNEL_STRUCTURAL_RIB,
  HARBOUR_WATER,
  HARBOUR_WATER_SURFACE_Y,
  HARBOUR_MARINA_LAYOUT,
  HARBOUR_YACHT_LAYOUT,
  HARBOUR_SWIMMING_POOL_PANELS,
  HARBOUR_RETAINING_WALL_LAYOUT,
  getHarbourTunnelLayout,
  getHarbourTunnelLightingLayout,
} from './track/venues/harbourLayout.js'
export * from './track/venues/harbourTunnel.js'
export * from './track/venues/harbourMarina.js'
export {
  HARBOUR_APARTMENT_UPPER_SURFACE_VARIANTS,
  HARBOUR_HAIRPIN_ISLAND_LAYOUT,
  HARBOUR_BUILDINGS,
  createHarbourHairpinIslandSurfaceGeometry,
  createHarbourBuildingFacadeGeometry,
  createHarbourApartmentUpperSurfaceGeometry,
} from './track/venues/harbour.js'
export * from './track/venues/templeLayout.js'
export {
  TEMPLE_TURF_WORLD_TILE_SIZE,
  createTempleVenueFacadeGeometry,
  TEMPLE_TREE_LAYOUT,
  createTempleTreeBillboardGeometry,
  createTempleGrassVergeGeometry,
} from './track/venues/temple.js'

function addVenueSignature(parts, curve, venue, roadWidth = ROAD_WIDTH) {
  if (venue === 'silverstone') {
    addSilverstoneSignature(parts, curve)
  } else if (venue === 'harbour') {
    addHarbourSignature(parts, curve, roadWidth)
  } else if (venue === 'temple') {
    addTempleSignature(parts, curve, roadWidth)
  } else {
    addApexSignature(parts, curve)
  }
}

export function createCircuitSceneryGeometry(curve, venue = 'apex', roadWidth = ROAD_WIDTH) {
  const parts = []

  addStartGantry(parts, curve, roadWidth)
  if (venue === 'apex') addApexLandmarks(parts, curve, roadWidth)
  addBroadcastCameras(parts, curve, roadWidth)
  addBrakingBoards(parts, curve, venue, roadWidth)
  addTracksideInfrastructure(parts, curve, venue, roadWidth)
  if (venue === 'apex') {
    addPitComplex(parts, curve)
    addGrandstands(parts, curve)
  }
  addVenueSignature(parts, curve, venue, roadWidth)

  const merged = mergeGeometries(parts)
  for (const geometry of parts) geometry.dispose()
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return merged
}
