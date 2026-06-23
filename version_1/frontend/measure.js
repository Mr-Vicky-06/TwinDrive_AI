import fs from 'fs';
import path from 'path';

// Read glb files and get their size
function getFileSize(filePath) {
  const stats = fs.statSync(filePath);
  console.log(`${path.basename(filePath)}: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);
}

getFileSize('./public/models/active/Vehicle/tesla_p100d.glb');
getFileSize('./public/models/active/Road Infrastructure/road_main.glb');
