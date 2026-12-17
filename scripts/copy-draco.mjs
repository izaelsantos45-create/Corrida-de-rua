import fs from 'node:fs';
import path from 'node:path';

const srcDir = path.resolve('node_modules/three/examples/jsm/libs/draco');
const dstDir = path.resolve('public/draco');

if (fs.existsSync(srcDir)) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir)) {
    const srcPath = path.join(srcDir, entry);
    const dstPath = path.join(dstDir, entry);
    if (fs.statSync(srcPath).isFile()) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
  console.log('Draco decoders copied to public/draco/ for 100% offline use.');
} else {
  console.warn('Warning: Three.js draco folder not found at', srcDir);
}
