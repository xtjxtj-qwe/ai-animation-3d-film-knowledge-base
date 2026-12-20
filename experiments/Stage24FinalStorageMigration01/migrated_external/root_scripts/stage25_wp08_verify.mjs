import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import {execFileSync} from 'node:child_process';
const root='E:/stage25-archive01-verify-wt2';
const m=JSON.parse(fs.readFileSync(path.join(root,'experiments/Stage25OfficialArchive/STAGE25_ARCHIVE_MANIFEST.json'),'utf8'));
let ok=0,bad=0; const mism=[];
for(const f of m.files){ const p=path.join(root,f.path); const b=fs.readFileSync(p); const sha=crypto.createHash('sha256').update(b).digest('hex'); if(b.length===f.bytes&&sha===f.sha256) ok++; else {bad++; if(mism.length<5)mism.push({p:f.path,expBytes:f.bytes,gotBytes:b.length,exp:f.sha256.slice(0,10),got:sha.slice(0,10)});} }
const mf=path.join(root,'experiments/Stage25OfficialArchive/STAGE25_ARCHIVE_MANIFEST.json'); const mb=fs.readFileSync(mf);
const manifest_self={bytes:mb.length,sha256:crypto.createHash('sha256').update(mb).digest('hex')};
function sha(p){const b=fs.readFileSync(path.join(root,p)); return {bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')};}
const assets={
 blend:sha('experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend'),
 dump:sha('experiments/BridgeFoundation01/assets/stage25_model_dump.json'),
 anim:sha('experiments/BridgeFoundation01/renders/stage25/stage25_anim_showcase.mp4'),
 conb:sha('experiments/BridgeFoundation01/renders/stage25/stage25_construction_beam_demo.mp4'),
 asm:sha('experiments/BridgeFoundation01/renders/stage25/stage25_assembly_demo.mp4'),
 gaps:sha('00_Overview/GAPS.md'),
};
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
const diffProtected=git('diff','--name-only','e062df6bbb65f604b4815eb2c83dd9c250714d43','HEAD','--','experiments/BridgeFoundation01/assets','experiments/BridgeFoundation01/renders','experiments/BridgeFoundation01/validation','experiments/BridgeFoundation01/STAGE24_GAPS.md','experiments/BridgeFoundation01/STAGE25_GAPS.md','experiments/BridgeFoundation01/knowledge/stage24','experiments/Stage25IndependentReview','experiments/Stage25IndependentReview02','experiments/Stage25ReviewFix01','00_Overview/GAPS.md');
const commits=git('log','--format=%H %s','e062df6bbb65f604b4815eb2c83dd9c250714d43..HEAD').split('\n');
const gapText=fs.readFileSync(path.join(root,'00_Overview/GAPS.md'),'utf8');
const rows=gapText.split('\n').filter(l=>/^\|\s*GAP-\d+/.test(l));
const open=rows.filter(l=>/\bOPEN\b/.test(l)).length; const closed=rows.filter(l=>/\bCLOSED\b/.test(l)).length;
const gap174=Object.fromEntries([174,175,176,177,178,179,180,181].map(n=>[`GAP-${n}`, new RegExp(`GAP-${n}[^\\n]*OPEN`).test(gapText)]));
const stage24Index=fs.readFileSync(path.join(root,'experiments/BridgeFoundation01/BRDG_01_14_TOTAL_INDEX.md'),'utf8').includes('REVIEW_STATUS_UNVERIFIED');
const stage24Readme=fs.readFileSync(path.join(root,'experiments/BridgeFoundation01/README.md'),'utf8').includes('REVIEW_STATUS_UNVERIFIED');
console.log(JSON.stringify({verify_head:git('rev-parse','HEAD'),remote_head:m.archive_branch+' -> '+git('rev-parse','HEAD'),manifest_files:m.files.length,manifest_hash_ok:ok,manifest_hash_bad:bad,mismatches:mism,manifest_self,archive_commit_sha:m.archive_commit_sha,completion_status:m.completion_status,assets,diffProtected,commits,gaps:{rows:rows.length,open,closed,gap174},stage24Index,stage24Readme},null,2));
