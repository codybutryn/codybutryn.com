// STL and 3MF files, and the zip both of them travel in. Made in the browser.
import { joined, size } from './shape.js';

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? n >>> 1 ^ 0xEDB88320 : n >>> 1; return n >>> 0; });
const crc = b => { let c = -1; for (let i = 0; i < b.length; i++) c = c >>> 8 ^ CRC[(c ^ b[i]) & 255]; return (c ^ -1) >>> 0; };
const text = s => new TextEncoder().encode(s);

async function squeeze(b) {
  if (!window.CompressionStream) return null;
  try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch { return null; }
}
export async function zip(files) {
  const parts = [], dir = [], t = new Date(), stamp = t.getHours() << 11 | t.getMinutes() << 5 | t.getSeconds() >> 1, day = t.getFullYear() - 1980 << 9 | t.getMonth() + 1 << 5 | t.getDate();
  let at = 0;
  for (const [name, data] of files) {
    const n = text(name), small = await squeeze(data), body = small || data, head = new DataView(new ArrayBuffer(30)), sum = crc(data);
    head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(6, 0x800, true); head.setUint16(8, small ? 8 : 0, true); head.setUint16(10, stamp, true); head.setUint16(12, day, true);
    head.setUint32(14, sum, true); head.setUint32(18, body.length, true); head.setUint32(22, data.length, true); head.setUint16(26, n.length, true);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true);
    new Uint8Array(c.buffer).set(new Uint8Array(head.buffer, 4, 26), 6);
    c.setUint32(42, at, true);
    parts.push(head.buffer, n, body); dir.push(c.buffer, n);
    at += 30 + n.length + body.length;
  }
  const long = dir.reduce((s, x) => s + x.byteLength, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, long, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...dir, end.buffer], { type: 'application/zip' });
}

export function stl(solid) {
  const m = solid.getMesh(), p = m.vertProperties, k = m.numProp, tri = m.triVerts, count = tri.length / 3, v = new DataView(new ArrayBuffer(84 + count * 50));
  v.setUint32(80, count, true);
  for (let i = 0; i < count; i++) {
    const c = [0, 1, 2].map(j => { const o = tri[i * 3 + j] * k; return [p[o], p[o + 1], p[o + 2]]; }), a = c[1].map((x, j) => x - c[0][j]), b = c[2].map((x, j) => x - c[0][j]);
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n) || 1;
    [n.map(x => x / l), ...c].flat().forEach((x, j) => v.setFloat32(84 + i * 50 + j * 4, x, true));
  }
  return new Uint8Array(v.buffer);
}

export async function stlZip(pieces, title, notes) {
  const files = pieces.map(p => { return [`${p.name.toLowerCase().replace(/ /g, '-')}.stl`, stl(joined(p))]; });
  return zip([...files, ['read-me.txt', text(notes)]]);
}

const xml = s => String(s).replace(/[<>&"]/g, c => `&#${c.charCodeAt(0)};`);
export async function threeMf(pieces, colors, title) {
  const keys = [...new Set(pieces.flatMap(p => p.bodies.map(b => b.color)))];
  let id = 2, x = 0, objects = '', items = '';
  for (const p of pieces) {
    const parts = [];
    for (const b of p.bodies) {
      const m = b.solid.getMesh(), v = m.vertProperties, k = m.numProp, t = m.triVerts, vs = [], ts = [];
      for (let i = 0; i < v.length; i += k) vs.push(`<vertex x="${+v[i].toFixed(4)}" y="${+v[i + 1].toFixed(4)}" z="${+v[i + 2].toFixed(4)}"/>`);
      for (let i = 0; i < t.length; i += 3) ts.push(`<triangle v1="${t[i]}" v2="${t[i + 1]}" v3="${t[i + 2]}"/>`);
      objects += `<object id="${id}" name="${xml(p.name)} ${b.color}" type="model" pid="1" pindex="${keys.indexOf(b.color)}"><mesh><vertices>${vs.join('')}</vertices><triangles>${ts.join('')}</triangles></mesh></object>`;
      parts.push(id++);
    }
    objects += `<object id="${id}" name="${xml(p.name)}" type="model"><components>${parts.map(i => `<component objectid="${i}"/>`).join('')}</components></object>`;
    const s = size(p);
    x -= s.lo[0];
    items += `<item objectid="${id++}" transform="1 0 0 0 1 0 0 0 1 ${x.toFixed(2)} ${(-s.lo[1]).toFixed(2)} 0"/>`;
    x += s.hi[0] + 8;
  }
  const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${xml(title)}</metadata><metadata name="Designer">First Contact, codybutryn.com</metadata><resources><basematerials id="1">${keys.map(k => `<base name="${k}" displaycolor="${colors[k].toUpperCase()}FF"/>`).join('')}</basematerials>${objects}</resources><build>${items}</build></model>`;
  return zip([
    ['[Content_Types].xml', text('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')],
    ['_rels/.rels', text('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')],
    ['3D/3dmodel.model', text(model)],
  ]);
}
