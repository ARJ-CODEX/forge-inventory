
'use strict';
const test=require('node:test');const assert=require('node:assert');const fs=require('fs');const path=require('path');
const root=path.join(__dirname,'..');const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('index: CSP, guide, six links, copyright, no By',()=>{const h=read('src/index.html');assert.match(h,/Content-Security-Policy/);assert.match(h,/script-src 'self'/);assert.match(h,/id="view-guide"/);assert.strictEqual((h.match(/arj-links/g)||[]).length,2);assert.strictEqual((h.match(/https:\/\/github\.com\/ARJ-CODEX/g)||[]).length,2);assert.strictEqual((h.match(/arj-apps\.pages\.dev/g)||[]).length,2);assert.strictEqual((h.match(/arj-donate\.pages\.dev/g)||[]).length,2);assert.strictEqual((h.match(/© A\.R\.J/g)||[]).length,2);assert.ok(!/By A\.R\.J/.test(h));assert.ok(!/<script(?![^>]*src=)/.test(h));assert.ok(!/style=/.test(h),'no inline styles (CSP)');});
test('main: isolation and navigation guard',()=>{const m=read('main.js');assert.match(m,/contextIsolation: true/);assert.match(m,/nodeIntegration: false/);assert.match(m,/sandbox: true/);assert.match(m,/will-navigate/);assert.match(m,/setWindowOpenHandler/);});
test('package and assets',()=>{const p=JSON.parse(read('package.json'));assert.strictEqual(p.version,'1.0.0');assert.deepStrictEqual(p.build.linux.target,['AppImage','deb']);assert.match(read('LICENSE'),/A\.R\.J Proprietary License/);assert.ok(fs.existsSync(path.join(root,'GUIDE.md')));for(const s of [512,256,128,64,48])assert.ok(fs.statSync(path.join(root,'assets','icon-'+s+'.png')).size>500);});
test('renderer: no eval or document.write',()=>{const r=read('src/renderer.js');assert.ok(!/\beval\s*\(/.test(r));assert.ok(!/document\.write/.test(r));});

test('packaging: afterPack normalizes deb permissions 755/644/755 (regression)',async()=>{
 const p=JSON.parse(read('package.json'));
 assert.strictEqual(p.build.afterPack,'scripts/after-pack.js');
 assert.match(p.scripts['dist:linux'],/umask 022/);
 const dir=fs.mkdtempSync(path.join(root,'.afterpack-test-'));
 try{fs.mkdirSync(path.join(dir,'sub'));fs.writeFileSync(path.join(dir,'sub','data.txt'),'x');
  fs.writeFileSync(path.join(dir,'app'),'x');fs.chmodSync(path.join(dir,'app'),0o700);
  fs.chmodSync(dir,0o770);fs.chmodSync(path.join(dir,'sub'),0o770);fs.chmodSync(path.join(dir,'sub','data.txt'),0o660);
  await require('../scripts/after-pack.js').default({appOutDir:dir});
  assert.strictEqual(fs.statSync(dir).mode&0o777,0o755);
  assert.strictEqual(fs.statSync(path.join(dir,'sub')).mode&0o777,0o755);
  assert.strictEqual(fs.statSync(path.join(dir,'sub','data.txt')).mode&0o777,0o644);
  assert.strictEqual(fs.statSync(path.join(dir,'app')).mode&0o777,0o755);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}});
test('main: copy refuses truncation, navigation pinned to index (regression)',()=>{
 const m=read('main.js');
 assert.match(m,/Too large to copy/);assert.ok(!/clipboard\.writeText\(String\([^)]*\)\.slice/.test(m));
 assert.match(m,/url !== indexUrl/);assert.match(m,/sanitizeFilters/);
 assert.ok(!/Pro license|Pro features/.test(read('LICENSE')));});

test('packaging: afterPack keeps chrome-sandbox setuid 4755, dirs/exec 755, data 644 (regression)',async()=>{
 const os=require('os');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'afterpack-'));
 try{fs.mkdirSync(path.join(dir,'sub'));
  fs.writeFileSync(path.join(dir,'chrome-sandbox'),'x');fs.chmodSync(path.join(dir,'chrome-sandbox'),0o755);
  fs.writeFileSync(path.join(dir,'app'),'x');fs.chmodSync(path.join(dir,'app'),0o700);
  fs.writeFileSync(path.join(dir,'sub','data.txt'),'x');fs.chmodSync(path.join(dir,'sub','data.txt'),0o660);
  fs.chmodSync(dir,0o770);fs.chmodSync(path.join(dir,'sub'),0o770);
  await require('../scripts/after-pack.js').default({appOutDir:dir});
  assert.strictEqual(fs.statSync(path.join(dir,'chrome-sandbox')).mode&0o7777,0o4755);
  assert.strictEqual(fs.statSync(dir).mode&0o777,0o755);
  assert.strictEqual(fs.statSync(path.join(dir,'sub')).mode&0o777,0o755);
  assert.strictEqual(fs.statSync(path.join(dir,'app')).mode&0o777,0o755);
  assert.strictEqual(fs.statSync(path.join(dir,'sub','data.txt')).mode&0o777,0o644);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}});

test('styles: [hidden] rule overrides author display (regression)',()=>{assert.match(read('src/styles.css'),/\[hidden\]\{display:none!important\}/);});
