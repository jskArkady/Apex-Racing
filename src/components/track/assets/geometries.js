import {
  BARRIER_SEGMENTS,
  createApexGravelRunoffGeometry,
  createApexPitStaffBillboardGeometry,
  createApexMarshalWindowSurfaceGeometry,
  createApexRaceControlFacadeGeometry,
  createApexRaceControlRoofSurfaceGeometry,
  createApexTentCanopyGeometry,
  createApexTowerRingSurfaceGeometry,
  createApexVenueFacadeGeometry,
  createBarrierGraphicsGeometry,
  createBarrierGeometry,
  createBarrierStructuralSurfaceGeometry,
  createBrakingBoardGraphicsGeometry,
  createCatchFenceGeometry,
  createCircuitSceneryGeometry,
  createCircuitGlowGeometry,
  createCrowdPanelGeometry,
  createGantryDisplayGeometry,
  createGantryStructureSurfaceGeometry,
  createGrandstandStructureGeometry,
  createHarbourApartmentUpperSurfaceGeometry,
  createHarbourBuildingFacadeGeometry,
  createHarbourHairpinIslandSurfaceGeometry,
  createHarbourMarinaSurfaceGeometry,
  createHarbourRetainingWallFacadeGeometry,
  createHarbourSwimmingPoolSurfaceGeometry,
  createHarbourTunnelCeilingPortalGeometry,
  createHarbourTunnelWallGeometry,
  createHarbourYachtFacadeGeometry,
  createHarbourYachtRigSurfaceGeometry,
  createHarbourYachtUpperSurfaceGeometry,
  createKerbSurfaceGeometry,
  createPitComplexStructureGeometry,
  createPitGarageFacadeGeometry,
  createPalmTreeBillboardGeometry,
  createPalmTrunkSurfaceGeometry,
  createRoadColliderGeometry,
  createRoadGeometry,
  createTempleGrassVergeGeometry,
  createTempleGravelRunoffGeometry,
  createTempleTreeBillboardGeometry,
  createTempleVenueFacadeGeometry,
  createTrackLightingGraphicsGeometry,
  createTrackSurfaceWearGeometry,
  createTracksideOperationsGraphicsGeometry,
  ROAD_SEGMENTS,
} from '../../trackGeometry.js'

function createApexGeometries(curve, roadWidth, enabled) {
  return {
    apexVenueFacadeGeometry: enabled ? createApexVenueFacadeGeometry(curve) : null,
    apexRaceControlFacadeGeometry: enabled
      ? createApexRaceControlFacadeGeometry(curve, roadWidth)
      : null,
    apexRaceControlRoofSurfaceGeometry: enabled
      ? createApexRaceControlRoofSurfaceGeometry(curve, roadWidth)
      : null,
    apexMarshalWindowSurfaceGeometry: enabled
      ? createApexMarshalWindowSurfaceGeometry(curve, roadWidth)
      : null,
    apexPitStaffBillboardGeometry: enabled ? createApexPitStaffBillboardGeometry(curve) : null,
    apexTentCanopyGeometry: enabled ? createApexTentCanopyGeometry(curve) : null,
    apexTowerRingSurfaceGeometry: enabled ? createApexTowerRingSurfaceGeometry(curve) : null,
    apexGravelRunoffGeometry: enabled ? createApexGravelRunoffGeometry(curve, roadWidth) : null,
  }
}

function createHarbourGeometries(curve, roadWidth, enabled) {
  return {
    tunnelWallGeometry: enabled ? createHarbourTunnelWallGeometry(curve, roadWidth) : null,
    tunnelCeilingPortalGeometry: enabled
      ? createHarbourTunnelCeilingPortalGeometry(curve, roadWidth)
      : null,
    buildingFacadeGeometry: enabled ? createHarbourBuildingFacadeGeometry(curve) : null,
    apartmentUpperSurfaceGeometry: enabled ? createHarbourApartmentUpperSurfaceGeometry(curve) : null,
    harbourHairpinIslandSurfaceGeometry: enabled
      ? createHarbourHairpinIslandSurfaceGeometry(curve)
      : null,
    retainingWallFacadeGeometry: enabled
      ? createHarbourRetainingWallFacadeGeometry(curve, roadWidth)
      : null,
    marinaSurfaceGeometry: enabled ? createHarbourMarinaSurfaceGeometry() : null,
    swimmingPoolSurfaceGeometry: enabled ? createHarbourSwimmingPoolSurfaceGeometry() : null,
    yachtFacadeGeometry: enabled ? createHarbourYachtFacadeGeometry() : null,
    yachtUpperSurfaceGeometry: enabled ? createHarbourYachtUpperSurfaceGeometry() : null,
    yachtRigSurfaceGeometry: enabled ? createHarbourYachtRigSurfaceGeometry() : null,
  }
}

function createTempleGeometries(curve, roadWidth, enabled) {
  return {
    treeBillboardGeometry: enabled ? createTempleTreeBillboardGeometry(curve) : null,
    templeGrassVergeGeometry: enabled ? createTempleGrassVergeGeometry(curve, roadWidth) : null,
    templeGravelRunoffGeometry: enabled ? createTempleGravelRunoffGeometry(curve, roadWidth) : null,
    templeVenueFacadeGeometry: enabled ? createTempleVenueFacadeGeometry(curve, roadWidth) : null,
  }
}

export function createTrackGeometries({ curve, length, venue }, roadWidth) {
  const roadSamples = Math.max(ROAD_SEGMENTS, Math.ceil(length / 3.5))
  const barrierSamples = Math.max(BARRIER_SEGMENTS, Math.ceil(length / 4.25))
  const palms = venue === 'apex' || venue === 'harbour'

  return {
    roadGeometry: createRoadGeometry(curve, roadSamples, roadWidth),
    roadColliderGeometry: createRoadColliderGeometry(curve, roadSamples, roadWidth),
    barrierGeometry: createBarrierGeometry(curve, barrierSamples, roadWidth),
    barrierGraphicsGeometry: createBarrierGraphicsGeometry(curve, barrierSamples, roadWidth),
    barrierStructuralSurfaceGeometry: createBarrierStructuralSurfaceGeometry(curve, venue, barrierSamples, roadWidth),
    brakingBoardGraphicsGeometry: createBrakingBoardGraphicsGeometry(curve, venue, roadWidth),
    tracksideOperationsGraphicsGeometry: createTracksideOperationsGraphicsGeometry(curve, venue, roadWidth),
    trackLightingGraphicsGeometry: createTrackLightingGraphicsGeometry(curve, venue, roadWidth),
    sceneryGeometry: createCircuitSceneryGeometry(curve, venue, roadWidth),
    trackSurfaceWearGeometry: createTrackSurfaceWearGeometry(curve, venue, roadWidth),
    kerbSurfaceGeometry: createKerbSurfaceGeometry(curve, venue, roadWidth),
    crowdPanelGeometry: createCrowdPanelGeometry(curve, venue),
    grandstandStructureGeometry: createGrandstandStructureGeometry(curve, venue),
    pitComplexStructureGeometry: createPitComplexStructureGeometry(curve, venue, roadWidth),
    pitGarageFacadeGeometry: createPitGarageFacadeGeometry(curve, venue),
    gantryDisplayGeometry: createGantryDisplayGeometry(curve, venue),
    gantryStructureSurfaceGeometry: createGantryStructureSurfaceGeometry(curve, venue, roadWidth),
    ...createApexGeometries(curve, roadWidth, venue === 'apex'),
    ...createHarbourGeometries(curve, roadWidth, venue === 'harbour'),
    ...createTempleGeometries(curve, roadWidth, venue === 'temple'),
    palmTreeBillboardGeometry: palms ? createPalmTreeBillboardGeometry(curve, venue) : null,
    palmTrunkSurfaceGeometry: palms ? createPalmTrunkSurfaceGeometry(curve, venue) : null,
    glowGeometry: createCircuitGlowGeometry(curve, venue, roadWidth),
    catchFenceGeometry: createCatchFenceGeometry(curve, Math.ceil(length / 10), roadWidth),
  }
}
