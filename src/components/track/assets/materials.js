import * as THREE from 'three'
import { skipSkyReflectionsWhenMatte } from '../../../utils/matteMaterial'

function createApexMaterials(textures, geometries) {
  return {
    apexVenueFacadeMaterial: textures.apexVenueFacadeTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.apexVenueFacadeTexture,
        roughness: 0.72,
        metalness: 0.08,
        emissive: '#ffffff',
        emissiveMap: textures.apexVenueFacadeTexture,
        emissiveIntensity: 0.18,
        side: THREE.DoubleSide,
      })
      : null,
    apexRaceControlFacadeMaterial: textures.apexRaceControlFacadeTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.apexRaceControlFacadeTexture,
        roughness: 0.72,
        metalness: 0.1,
        emissive: '#ffffff',
        emissiveMap: textures.apexRaceControlFacadeTexture,
        emissiveIntensity: 0.22,
      })
      : null,
    apexRaceControlRoofSurfaceMaterial: textures.apexRaceControlRoofSurfaceTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.apexRaceControlRoofSurfaceTexture,
        roughness: 0.78,
        metalness: 0.18,
        side: THREE.FrontSide,
      })
      : null,
    apexMarshalWindowSurfaceMaterial: textures.apexMarshalWindowSurfaceTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.apexMarshalWindowSurfaceTexture,
        vertexColors: true,
        roughness: 0.38,
        metalness: 0.32,
        emissive: '#ffffff',
        emissiveMap: textures.apexMarshalWindowSurfaceTexture,
        emissiveIntensity: 0.1,
        side: THREE.FrontSide,
      })
      : null,
    apexPitStaffBillboardMaterial: textures.apexPitStaffBillboardTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.apexPitStaffBillboardTexture,
        roughness: 0.94,
        metalness: 0,
        emissive: '#ffffff',
        emissiveMap: textures.apexPitStaffBillboardTexture,
        emissiveIntensity: 0.12,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
      })
      : null,
    apexTentCanopyMaterial: textures.apexTentCanopyTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.apexTentCanopyTexture,
        vertexColors: true,
        roughness: 0.96,
        metalness: 0,
        emissive: '#ffffff',
        emissiveMap: textures.apexTentCanopyTexture,
        emissiveIntensity: 0.08,
        side: THREE.DoubleSide,
      })
      : null,
    apexTowerRingSurfaceMaterial: textures.apexTowerRingSurfaceTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.apexTowerRingSurfaceTexture,
        vertexColors: true,
        roughness: 0.78,
        metalness: 0.12,
        emissive: '#ffffff',
        emissiveMap: textures.apexTowerRingSurfaceTexture,
        emissiveIntensity: 0.06,
        side: THREE.FrontSide,
      })
      : null,
    apexGravelRunoffMaterial: geometries.apexGravelRunoffGeometry && textures.apexGravelRunoffTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.apexGravelRunoffTexture,
        vertexColors: true,
        roughness: 1,
        metalness: 0,
        side: THREE.FrontSide,
      })
      : null,
  }
}

function createHarbourMaterials(textures, geometries) {
  const waterMaterial = textures.openWaterRippleTexture
    ? new THREE.MeshPhysicalMaterial({
      color: '#168da8',
      map: textures.openWaterRippleTexture,
      bumpMap: textures.openWaterRippleTexture,
      bumpScale: 0.045,
      roughnessMap: textures.openWaterRippleTexture,
      emissive: '#06384a',
      emissiveIntensity: 0.24,
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 1,
      clearcoatRoughness: 0.2,
      clearcoatRoughnessMap: textures.openWaterRippleTexture,
      transparent: true,
      opacity: 0.94,
    })
    : null
  if (waterMaterial) waterMaterial.name = 'harbour-open-water-material'

  return {
    tunnelWallMaterial: textures.tunnelWallTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.tunnelWallTexture,
        roughness: 0.82,
        metalness: 0.08,
        emissive: '#a9c3c8',
        emissiveMap: textures.tunnelWallTexture,
        emissiveIntensity: 0.045,
        side: THREE.DoubleSide,
      })
      : null,
    tunnelCeilingPortalMaterial: textures.tunnelCeilingPortalTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.tunnelCeilingPortalTexture,
        roughness: 0.88,
        metalness: 0.14,
        emissive: '#4f5555',
        emissiveMap: textures.tunnelCeilingPortalTexture,
        emissiveIntensity: 0.035,
        side: THREE.DoubleSide,
      })
      : null,
    buildingFacadeMaterial: textures.buildingFacadeTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.buildingFacadeTexture,
        roughness: 0.86,
        metalness: 0.04,
        emissive: '#27343b',
        emissiveMap: textures.buildingFacadeTexture,
        emissiveIntensity: 0.025,
        side: THREE.DoubleSide,
      })
      : null,
    apartmentUpperSurfaceMaterial: textures.apartmentUpperSurfaceTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.apartmentUpperSurfaceTexture,
        roughness: 0.78,
        metalness: 0.04,
        side: THREE.FrontSide,
      })
      : null,
    harbourHairpinIslandSurfaceMaterial: (
      geometries.harbourHairpinIslandSurfaceGeometry && textures.harbourHairpinIslandTexture
    )
      ? new THREE.MeshStandardMaterial({
        map: textures.harbourHairpinIslandTexture,
        vertexColors: true,
        roughness: 1,
        metalness: 0,
        side: THREE.FrontSide,
      })
      : null,
    retainingWallFacadeMaterial: textures.retainingWallFacadeTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.retainingWallFacadeTexture,
        roughness: 0.88,
        metalness: 0.04,
      })
      : null,
    marinaSurfaceMaterial: textures.marinaSurfaceTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.marinaSurfaceTexture,
        roughness: 0.9,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
      : null,
    swimmingPoolSurfaceMaterial: textures.swimmingPoolSurfaceTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.swimmingPoolSurfaceTexture,
        roughness: 0.42,
        metalness: 0.03,
        side: THREE.DoubleSide,
      })
      : null,
    yachtFacadeMaterial: textures.yachtFacadeTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.yachtFacadeTexture,
        roughness: 0.64,
        metalness: 0.05,
        side: THREE.DoubleSide,
      })
      : null,
    yachtUpperSurfaceMaterial: textures.yachtUpperSurfaceTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.yachtUpperSurfaceTexture,
        roughness: 0.64,
        metalness: 0.05,
        vertexColors: true,
        side: THREE.FrontSide,
      })
      : null,
    yachtRigSurfaceMaterial: textures.yachtRigSurfaceTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.yachtRigSurfaceTexture,
        roughness: 0.48,
        metalness: 0.62,
        vertexColors: true,
        side: THREE.FrontSide,
      })
      : null,
    waterMaterial,
  }
}

function createTempleMaterials(textures, geometries) {
  return {
    templeGrassVergeMaterial: geometries.templeGrassVergeGeometry && textures.infieldAlbedoTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.infieldAlbedoTexture,
        vertexColors: true,
        roughness: 1,
        metalness: 0,
        side: THREE.FrontSide,
      })
      : null,
    templeGravelRunoffMaterial: geometries.templeGravelRunoffGeometry && textures.templeGravelRunoffTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.templeGravelRunoffTexture,
        vertexColors: true,
        roughness: 1,
        metalness: 0,
        side: THREE.FrontSide,
      })
      : null,
    treeBillboardMaterial: textures.treeBillboardTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.treeBillboardTexture,
        roughness: 0.94,
        metalness: 0,
        alphaTest: 0.34,
        side: THREE.DoubleSide,
      })
      : null,
    templeVenueFacadeMaterial: textures.templeVenueFacadeTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.templeVenueFacadeTexture,
        roughness: 0.88,
        metalness: 0.04,
        side: THREE.DoubleSide,
      })
      : null,
  }
}

export function createTrackMaterials({ venue, theme }, textures, geometries) {
  const materials = {
    roadMaterial: new THREE.MeshStandardMaterial({
      color: theme.roadColor,
      map: textures.asphaltAlbedoTexture,
      // Lamps need a little sheen to pool on the road at night and in the tunnel.
      roughness: { apex: 0.66, harbour: 0.68 }[venue] ?? 1,
      roughnessMap: textures.asphaltTexture,
      bumpMap: textures.asphaltTexture,
      bumpScale: venue === 'harbour' ? 0.05 : 0.07,
      metalness: 0,
    }),
    barrierMaterial: new THREE.MeshStandardMaterial({
      color: theme.barrierColor ?? '#bec4be',
      roughness: venue === 'harbour' ? 0.28 : 0.44,
      metalness: venue === 'harbour' ? 0.78 : 0.62,
    }),
    barrierGraphicsMaterial: textures.barrierAtlasTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.barrierAtlasTexture,
        roughness: venue === 'apex' ? 0.9 : 0.48,
        metalness: venue === 'apex' ? 0.04 : 0.64,
      })
      : null,
    barrierStructuralSurfaceMaterial: new THREE.MeshStandardMaterial({
      map: textures.barrierStructuralSurfaceTexture,
      vertexColors: true,
      roughness: venue === 'apex' ? 0.9 : 0.48,
      metalness: venue === 'apex' ? 0.04 : 0.64,
      side: THREE.FrontSide,
    }),
    brakingBoardGraphicsMaterial: new THREE.MeshStandardMaterial({
      map: textures.brakingBoardGraphicsTexture,
      roughness: 0.86,
      metalness: 0.02,
      emissive: '#ffffff',
      emissiveMap: textures.brakingBoardGraphicsTexture,
      emissiveIntensity: venue === 'apex' ? 0.18 : 0.025,
    }),
    tracksideOperationsGraphicsMaterial: new THREE.MeshStandardMaterial({
      map: textures.tracksideOperationsGraphicsTexture,
      vertexColors: true,
      roughness: 0.74,
      metalness: 0.12,
      emissive: '#ffffff',
      emissiveMap: textures.tracksideOperationsGraphicsTexture,
      emissiveIntensity: venue === 'apex' ? 0.24 : 0.045,
    }),
    trackLightingGraphicsMaterial: new THREE.MeshStandardMaterial({
      map: textures.trackLightingGraphicsTexture,
      roughness: 0.64,
      metalness: 0.12,
      emissive: '#ffffff',
      emissiveMap: textures.trackLightingGraphicsTexture,
      emissiveIntensity: venue === 'apex'
        ? 0.72
        : venue === 'harbour' ? 0.35 : 0.1,
    }),
    sceneryMaterial: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.18,
    }),
    trackSurfaceWearMaterial: new THREE.MeshStandardMaterial({
      map: textures.trackSurfaceWearTexture,
      alphaMap: textures.trackSurfaceWearOpacityTexture,
      transparent: true,
      // Skid marks blend over the paint, so it must not claim the depth buffer.
      depthWrite: false,
      vertexColors: true,
      roughness: 0.91,
      metalness: 0,
      side: THREE.FrontSide,
    }),
    kerbSurfaceMaterial: new THREE.MeshStandardMaterial({
      map: textures.kerbSurfaceTexture,
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.02,
      side: THREE.FrontSide,
    }),
    crowdPanelMaterial: textures.crowdPanelTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.crowdPanelTexture,
        roughness: 0.96,
        metalness: 0,
        emissive: '#ffffff',
        emissiveMap: textures.crowdPanelTexture,
        emissiveIntensity: venue === 'apex' ? 0.34 : 0.06,
        side: THREE.DoubleSide,
      })
      : null,
    grandstandStructureMaterial: new THREE.MeshStandardMaterial({
      map: textures.grandstandStructureTexture,
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
    pitComplexStructureMaterial: new THREE.MeshStandardMaterial({
      map: textures.pitComplexStructureTexture,
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
    pitGarageFacadeMaterial: textures.pitGarageFacadeTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.pitGarageFacadeTexture,
        roughness: 0.84,
        metalness: 0.08,
        emissive: '#ffffff',
        emissiveMap: textures.pitGarageFacadeTexture,
        emissiveIntensity: venue === 'apex' ? 0.48 : 0.08,
        side: THREE.DoubleSide,
      })
      : null,
    gantryDisplayMaterial: textures.gantryDisplayTexture
      ? new THREE.MeshBasicMaterial({
        map: textures.gantryDisplayTexture,
        side: THREE.DoubleSide,
        toneMapped: false,
      })
      : null,
    gantryStructureSurfaceMaterial: new THREE.MeshStandardMaterial({
      map: textures.gantryStructureSurfaceTexture,
      roughness: 0.68,
      metalness: 0.25,
      emissive: '#ffffff',
      emissiveMap: textures.gantryStructureSurfaceTexture,
      emissiveIntensity: venue === 'apex' ? 0.11 : 0.015,
      side: THREE.FrontSide,
    }),
    ...createApexMaterials(textures, geometries),
    ...createHarbourMaterials(textures, geometries),
    ...createTempleMaterials(textures, geometries),
    palmTreeBillboardMaterial: textures.palmTreeBillboardTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.palmTreeBillboardTexture,
        roughness: 0.94,
        metalness: 0,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
      })
      : null,
    palmTrunkSurfaceMaterial: textures.palmTrunkSurfaceTexture
      ? new THREE.MeshStandardMaterial({
        map: textures.palmTrunkSurfaceTexture,
        roughness: 0.94,
        metalness: 0,
        side: THREE.FrontSide,
      })
      : null,
    fenceMaterial: new THREE.MeshStandardMaterial({
      color: '#c8cfcc',
      map: textures.catchFenceTexture,
      roughness: 0.58,
      metalness: 0.62,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
    }),
    glowMaterial: new THREE.MeshBasicMaterial({
      map: textures.circuitGlowTrimTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.76,
    }),
  }
  for (const material of Object.values(materials)) skipSkyReflectionsWhenMatte(material)
  return materials
}
