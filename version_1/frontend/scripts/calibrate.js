import fs from 'fs';
import path from 'path';
import { NodeIO } from '@gltf-transform/core';
import { getBounds } from '@gltf-transform/functions';

const io = new NodeIO();

const targetDimensions = {
  'vehicle_tesla_p100d.glb': { type: 'length', value: 5.0 }, // ~5m long (Z axis if aligned, or X axis)
  'school_building.glb': { type: 'width', value: 15.0 }, // ~12-18m wide
  'school_zone_sign.glb': { type: 'height', value: 2.0 }, // typical sign height
  'traffic_light.glb': { type: 'height', value: 5.0 }, // ~5m tall
  'bus_stop.glb': { type: 'width', value: 3.0 }, // ~3m wide
  'tree.glb': { type: 'height', value: 7.0 }, // ~6-8m tall
  'street_light.glb': { type: 'height', value: 7.0 }, // ~6-8m tall
  'road_main.glb': { type: 'width', value: 7.0 }, // ~3.5m per lane, two lanes = 7m
  'pedestrian_character.glb': { type: 'height', value: 1.8 } // ~1.8m tall
};

const paths = [
  'public/models/active/Environment/school_building.glb',
  'public/models/active/Road Infrastructure/school_zone_sign.glb',
  'public/models/active/Road Infrastructure/traffic_light.glb',
  'public/models/active/Environment/bus_stop.glb',
  'public/models/active/Environment/tree.glb',
  'public/models/active/Road Infrastructure/street_light.glb',
  'public/models/active/Road Infrastructure/road_main.glb',
  'public/models/vehicles/vehicle_tesla_p100d.glb',
  'public/models/active/Pedestrian/pedestrian_character.glb'
];

async function run() {
  console.log('# Calibration Report\n');
  
  for (const p of paths) {
    const fullPath = path.resolve(process.cwd(), p);
    if (!fs.existsSync(fullPath)) {
      console.log(`- **${path.basename(p)}**: Not found at ${p}`);
      continue;
    }

    const document = await io.read(fullPath);
    const scene = document.getRoot().getDefaultScene() || document.getRoot().listScenes()[0];
    
    // Compute bounds
    const bbox = getBounds(scene);
    
    const sizeX = bbox.max[0] - bbox.min[0];
    const sizeY = bbox.max[1] - bbox.min[1];
    const sizeZ = bbox.max[2] - bbox.min[2];
    
    const centerX = (bbox.max[0] + bbox.min[0]) / 2;
    const centerY = (bbox.max[1] + bbox.min[1]) / 2;
    const centerZ = (bbox.max[2] + bbox.min[2]) / 2;
    
    const filename = path.basename(p);
    const target = targetDimensions[filename];
    
    let recScale = 1.0;
    if (target) {
      if (target.type === 'length') {
        // assume length is the longest horizontal dimension
        const length = Math.max(sizeX, sizeZ);
        recScale = target.value / length;
      } else if (target.type === 'width') {
        // assume width is the shorter horizontal dimension or specific X/Z depending on model
        const width = Math.min(sizeX, sizeZ) > 0.1 ? Math.min(sizeX, sizeZ) : Math.max(sizeX, sizeZ);
        // Better: For road, Z is length, X is width. We'll just use X for bus stop / building.
        recScale = target.value / sizeX;
      } else if (target.type === 'height') {
        recScale = target.value / sizeY;
      }
    }
    
    console.log(`### Asset: ${filename}`);
    console.log(`- **Original Size**: X: ${sizeX.toFixed(3)}, Y: ${sizeY.toFixed(3)}, Z: ${sizeZ.toFixed(3)}`);
    console.log(`- **Bounding Box Min**: [${bbox.min.map(n=>n.toFixed(3)).join(', ')}]`);
    console.log(`- **Bounding Box Max**: [${bbox.max.map(n=>n.toFixed(3)).join(', ')}]`);
    console.log(`- **Center Point**: [${centerX.toFixed(3)}, ${centerY.toFixed(3)}, ${centerZ.toFixed(3)}]`);
    console.log(`- **Recommended Target**: ${target ? `${target.value}m (${target.type})` : 'N/A'}`);
    console.log(`- **Recommended Scale Factor**: ${recScale.toFixed(5)}`);
    // Ground offset: if min Y is not 0, we need to shift it up/down, keeping scale in mind.
    // However, usually we apply scale first, then shift.
    // If we scale the mesh, the new min Y is bbox.min[1] * recScale.
    // So to ground it, we need an offset of - (bbox.min[1] * recScale).
    const groundOffset = - (bbox.min[1] * recScale);
    console.log(`- **Recommended Ground Offset (Y)**: ${groundOffset.toFixed(3)}m`);
    console.log('\n---\n');
  }
}

run().catch(err => console.error(err));
