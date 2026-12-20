import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const root='E:/stage25-archive01-verify-wt';
const m=JSON.parse(fs.readFileSync(path.join(root,'experiments/Stage25OfficialArchive/STAGE25_ARCHIVE_MANIFEST.json'),'utf8'));
let ok=0, bad=0, miss=0; const mism=[];
for(const f of m.files){ const p=path.join(root,f.path); if(!fs.existsSync(p)){miss++; continue;} const b=fs.readFileSync(p); const sha=crypto.createHash('sha256').update(b).digest('hex'); if(b.length===f.bytes && sha===f.sha256) ok++; else {bad++; if(mism.length<8) mism.push({p:f.path,expBytes:f.bytes,gotBytes:b.length,exp:f.sha256.slice(0,12),got:sha.slice(0,12)});} }
const mp=path.join(root,'experiments/Stage25OfficialArchive/STAGE25_ARCHIVE_MANIFEST.json'); const mb=fs.readFileSync(mp); const msha=crypto.createHash('sha256').update(mb).digest('hex');
console.log(JSON.stringify({manifest_files:m.files.length,ok,bad,miss,manifest_self_bytes:mb.length,manifest_self_sha256:msha,mismatches:mism},null,2));
