// Usage: npm run download-product-images [-- --force]
// 1) Downloads every image listed in scripts/szkc-real-product-image-sources.csv into
//    scripts/real-product-images/<product id>.<jpg|png|webp>   (the file type is detected from the file itself)
// 2) Writes supabase/set-image-urls.sql, which points each product at its file in the Supabase Storage
//    bucket "product-images". Upload the downloaded files to that bucket yourself (dashboard -> Storage),
//    at the bucket root, keeping the file names. Then run set-image-urls.sql in the SQL editor.
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const csvPath = join(here, 'szkc-real-product-image-sources.csv');
const outDir = join(here, 'real-product-images');
const sqlPath = join(here, '..', 'supabase', 'set-image-urls.sql');
const force = process.argv.includes('--force');
const MAX_BYTES = 5 * 1024 * 1024; // the bucket limit
const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');

// ---- tiny CSV parser (handles quotes, commas inside quotes, BOM, CRLF) ----
function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const [head, ...body] = rows.filter(r => r.some(v => v.trim()));
  return body.map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

// detect the real image type from the first bytes
function detect(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 12 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP') return 'webp';
  return null;
}
const exists = p => access(p).then(() => true, () => false);

async function download(row) {
  const origin = (() => { try { return new URL(row.source_page).origin + '/'; } catch { return undefined; } })();
  let lastError = 'unknown error';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(row.source_url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(30000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
          Accept: 'image/jpeg,image/png,image/webp', // no AVIF: Supabase bucket and the store don't accept it
          ...(origin ? { Referer: origin } : {}),
        },
      });
      if (!res.ok) { lastError = `HTTP ${res.status}`; if (res.status < 500 && res.status !== 429) break; }
      else {
        const buf = Buffer.from(await res.arrayBuffer());
        const ext = detect(buf);
        if (!ext) return { error: `not a JPG/PNG/WebP image (content-type: ${res.headers.get('content-type') ?? 'unknown'})` };
        if (buf.length > MAX_BYTES) return { error: `file is ${(buf.length / 1048576).toFixed(1)} MB, over the 5 MB limit; use a smaller image` };
        return { buf, ext };
      }
    } catch (e) { lastError = e?.name === 'TimeoutError' ? 'timed out' : String(e?.cause?.code ?? e?.message ?? e); }
    await new Promise(r => setTimeout(r, 800 * attempt));
  }
  return { error: lastError };
}

const rows = parseCsv(await readFile(csvPath, 'utf8')).filter(r => r.id && r.source_url);
await mkdir(outDir, { recursive: true });

const files = new Map(); // id -> file name
const failures = [];
let next = 0;
async function worker() {
  while (next < rows.length) {
    const row = rows[next++];
    const have = ['jpg', 'png', 'webp'].map(e => `${row.id}.${e}`);
    let existing;
    if (!force) for (const f of have) if (await exists(join(outDir, f))) { existing = f; break; }
    if (existing) { files.set(row.id, existing); console.log(`• ${row.id}: already downloaded (${existing})`); continue; }
    const r = await download(row);
    if (r.error) { failures.push({ id: row.id, url: row.source_url, error: r.error }); console.error(`✗ ${row.id}: ${r.error}`); continue; }
    const name = `${row.id}.${r.ext}`;
    await writeFile(join(outDir, name), r.buf);
    files.set(row.id, name);
    console.log(`✓ ${row.id}: ${name} (${Math.round(r.buf.length / 1024)} KB)`);
  }
}
await Promise.all(Array.from({ length: 4 }, worker));

// ---- SQL that points each product at its uploaded file ----
if (files.size) {
  const base = `${supabaseUrl || 'https://YOUR-PROJECT.supabase.co'}/storage/v1/object/public/product-images`;
  const lines = [...files].sort(([a], [b]) => a.localeCompare(b)).map(([id, f]) =>
    `update public.musical_products set image_url = '${base}/${f}' where id = '${id.replace(/'/g, "''")}';`);
  await writeFile(sqlPath, `-- Run AFTER uploading the files in scripts/real-product-images/ to the "product-images" bucket (bucket root).\n${lines.join('\n')}\n`);
  console.log(`\nWrote supabase/set-image-urls.sql (${files.size} products).`);
  if (!supabaseUrl) console.log('NEXT_PUBLIC_SUPABASE_URL was not set: replace YOUR-PROJECT in that file, or add it to .env.local and run again.');
}
console.log(`\nDone: ${files.size} images ready in scripts/real-product-images/, ${failures.length} failed.`);
if (failures.length) {
  console.log('\nFailed (download these by hand and save them in that folder as <id>.jpg / .png / .webp, then run this again):');
  for (const f of failures) console.log(`  ${f.id}: ${f.error}\n    ${f.url}`);
}
process.exit(failures.length ? 1 : 0);
