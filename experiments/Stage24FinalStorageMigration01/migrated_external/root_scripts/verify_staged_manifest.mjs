import fs from 'node:fs'; import crypto from 'node:crypto'; import {execFileSync} from 'node:child_process';
const root='E:/stage25-archive01-wt'; const m=JSON.parse(fs.readFileSync(root+'/experiments/Stage25OfficialArchive/STAGE25_ARCHIVE_MANIFEST.json','utf8'));
let ok=0,bad=0; const mism=[];
for(const f of m.files){ const buf=execFileSync('git',['show',`:${f.path}`],{cwd:root,maxBuffer:134217728}); const sha=crypto.createHash('sha256').update(buf).digest('hex'); if(buf.length===f.bytes&&sha===f.sha256) ok++; else {bad++; if(mism.length<5)mism.push({p:f.path,expBytes:f.bytes,gotBytes:buf.length,exp:f.sha256.slice(0,10),got:sha.slice(0,10)});} }
console.log(JSON.stringify({manifest_files:m.files.length,ok,bad,mism},null,2));
