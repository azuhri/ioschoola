// Rebuild the downloadable GLB pack from the same mesh definitions used by the classroom renderer.
import { build } from 'esbuild';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const result = await build({
  stdin: {
    contents:
      "export {catalog} from './src/studio/catalog';export {modelFaces} from './src/studio/models';",
    resolveDir: root,
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
});
const { catalog, modelFaces } = await import(
  'data:text/javascript;base64,' +
    Buffer.from(result.outputFiles[0].contents).toString('base64')
);
function pad(b, value = 0) {
  return Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, value)]);
}
function chunk(data, tag) {
  const h = Buffer.alloc(8);
  h.writeUInt32LE(data.length);
  h.write(tag, 4, 'ascii');
  return Buffer.concat([h, data]);
}
const srgb = (n) =>
  n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4;
function glb(asset) {
  const vertices = [],
    normals = [],
    colors = [];
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (const f of modelFaces(asset.id)) {
    const v = f.v.map(([x, y, z]) => [x * 0.1, z * 0.1, -y * 0.1]),
      h = parseInt(f.color.slice(1), 16),
      color = [srgb(h >> 16), srgb((h >> 8) & 255), srgb(h & 255)];
    for (let i = 1; i < v.length - 1; i++) {
      const a = v[0],
        b = v[i],
        c = v[i + 1],
        u = b.map((x, j) => x - a[j]),
        w = c.map((x, j) => x - a[j]);
      const normal = [
          u[1] * w[2] - u[2] * w[1],
          u[2] * w[0] - u[0] * w[2],
          u[0] * w[1] - u[1] * w[0],
        ],
        l = Math.hypot(...normal);
      if (l < 1e-8) continue;
      for (const point of [a, b, c]) {
        vertices.push(...point);
        normals.push(...normal.map((n) => n / l));
        colors.push(...color);
        for (let k = 0; k < 3; k++) {
          min[k] = Math.min(min[k], point[k]);
          max[k] = Math.max(max[k], point[k]);
        }
      }
    }
  }
  const blocks = [vertices, normals, colors].map((arr) =>
    Buffer.from(Float32Array.from(arr).buffer),
  );
  const binary = Buffer.concat(blocks);
  const doc = {
    asset: { version: '2.0', generator: 'io.schoola Studio' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: asset.label }],
    meshes: [
      {
        name: asset.label,
        primitives: [
          { attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, material: 0 },
        ],
      },
    ],
    materials: [
      {
        name: 'Warna model',
        doubleSided: true,
        pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.86 },
      },
    ],
    buffers: [{ byteLength: binary.length }],
    bufferViews: blocks.map((b, i) => ({
      buffer: 0,
      byteOffset: i * blocks[0].length,
      byteLength: b.length,
      target: 34962,
    })),
    accessors: blocks.map((_, i) => ({
      bufferView: i,
      componentType: 5126,
      count: vertices.length / 3,
      type: 'VEC3',
      ...(i === 0 ? { min, max } : {}),
    })),
  };
  const json = chunk(pad(Buffer.from(JSON.stringify(doc)), 32), 'JSON'),
    bin = chunk(pad(binary), 'BIN\x00');
  const header = Buffer.alloc(12);
  header.write('glTF');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + json.length + bin.length, 8);
  return Buffer.concat([header, json, bin]);
}
function crc32(buffer) {
  let crc = -1;
  for (const byte of buffer) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (-(crc & 1) & 0xedb88320);
  }
  return (crc ^ -1) >>> 0;
}
const entries = catalog.map((a) => [a.id + '.glb', glb(a)]);
entries.push([
  'README.txt',
  Buffer.from(
    'io.schoola — Katalog Aset 3D\n\n10 model glTF 2.0 biner dengan warna vertex, satuan meter, sumbu Y ke atas, dan titik asal di tengah dasar objek. Model ini memakai geometri yang sama dengan katalog Studio Mitra. Buka di Blender, Three.js, Godot, atau penampil glTF.\n\n' +
      catalog.map((a) => a.id + '.glb — ' + a.label).join('\n') +
      '\n\nLisensi MIT. Lihat atribusi di LICENSE.txt.\n',
  ),
]);
const { readFileSync } = await import('node:fs');
entries.push(['LICENSE.txt', readFileSync(resolve(root, 'LICENSE'))]);
const local = [],
  directory = [];
let offset = 0;
for (const [name, b] of entries) {
  const f = Buffer.from(name),
    def = deflateRawSync(b),
    crc = crc32(b);
  const h = Buffer.alloc(30);
  h.writeUInt32LE(0x04034b50);
  h.writeUInt16LE(20, 4);
  h.writeUInt16LE(8, 8);
  h.writeUInt16LE(0x21, 12);
  h.writeUInt32LE(crc, 14);
  h.writeUInt32LE(def.length, 18);
  h.writeUInt32LE(b.length, 22);
  h.writeUInt16LE(f.length, 26);
  local.push(h, f, def);
  const c = Buffer.alloc(46);
  c.writeUInt32LE(0x02014b50);
  c.writeUInt16LE(20, 4);
  c.writeUInt16LE(20, 6);
  c.writeUInt16LE(8, 10);
  c.writeUInt16LE(0x21, 14);
  c.writeUInt32LE(crc, 16);
  c.writeUInt32LE(def.length, 20);
  c.writeUInt32LE(b.length, 24);
  c.writeUInt16LE(f.length, 28);
  c.writeUInt32LE(offset, 42);
  directory.push(c, f);
  offset += h.length + f.length + def.length;
}
const tail = Buffer.alloc(22),
  central = Buffer.concat(directory);
tail.writeUInt32LE(0x06054b50);
tail.writeUInt16LE(entries.length, 8);
tail.writeUInt16LE(entries.length, 10);
tail.writeUInt32LE(central.length, 12);
tail.writeUInt32LE(offset, 16);
const out = resolve(root, 'src/studio/assets/Aset-3D-io.schoola.zip');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, Buffer.concat([...local, central, tail]));
console.log(out);
