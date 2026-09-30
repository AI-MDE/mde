#!/usr/bin/env node
/**
 * Reusable MDEX pre-build skeleton verifier.
 *
 * Run from an application folder:
 *   node ../../mde/tools/scripts/verify-skeleton.mjs
 *
 * Optional:
 *   node .../verify-skeleton.mjs --app ./sample3/app
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const arg = process.argv.indexOf('--app');
const appDir = path.resolve(arg >= 0 ? process.argv[arg + 1] : process.cwd());
const pkgPath = path.join(appDir, 'package.json');
const wait = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const record = (name, ok, detail='') => { results.push({name,ok,detail}); console.log(`${ok?'✓':'✗'} ${name}${detail?' — '+detail:''}`); };

if (!fs.existsSync(pkgPath)) {
  console.error(`No package.json found in ${appDir}`);
  process.exit(2);
}
const pkg = JSON.parse(fs.readFileSync(pkgPath,'utf8'));
const cfg = pkg.mdex?.skeleton ?? {};
const healthUrl = cfg.healthUrl ?? 'http://127.0.0.1:3000/api/health';
const statusUrl = cfg.statusUrl ?? 'http://127.0.0.1:3000/api/status';
const frontendUrl = cfg.frontendUrl ?? 'http://127.0.0.1:5173/health';
const startupCommand = cfg.startupCommand ?? 'npm run dev';

function run(name, command, args=[]) {
  const r=spawnSync(command,args,{cwd:appDir,stdio:'pipe',encoding:'utf8',shell:process.platform==='win32'});
  record(name,r.status===0,(r.stderr||r.stdout||'').trim().split('\n').slice(-1)[0]||'ok');
  return r.status===0;
}
async function probe(name,url,predicate){
  try { const r=await fetch(url); const body=await r.text(); let json; try{json=JSON.parse(body)}catch{}
    const ok=r.ok && (!predicate || predicate(json,body));
    record(name,ok,`${r.status} ${json?.status??''}`.trim()); return ok;
  } catch(e){record(name,false,e.message);return false}
}
async function retry(fn,attempts=30){for(let i=0;i<attempts;i++){try{if(await fn(true))return true}catch{} await wait(1000)}return false}

console.log(`MDEX pre-build verification: ${appDir}\n`);
run('Dependencies install','npm',['install']);
if (pkg.scripts?.build) run('Application builds','npm',['run','build']);
if (pkg.scripts?.['test:smoke']) run('Static smoke tests','npm',['run','test:smoke']);

console.log(`Starting skeleton with: ${startupCommand}`);
const child=spawn(startupCommand,{cwd:appDir,shell:true,stdio:['ignore','pipe','pipe'],env:{...process.env}});
child.stdout.on('data',()=>{});
child.stderr.on('data',()=>{});

try {
  const healthReady=await retry(async()=>{try{const r=await fetch(healthUrl);return r.ok}catch{return false}});
  if(!healthReady) record('Backend starts',false,'health endpoint did not become reachable');
  else {
    record('Backend starts',true);
    await probe('Health endpoint',healthUrl,j=>j?.status==='ok');
    await probe('Database readiness',statusUrl,j=>j?.status==='ready' && j?.database?.connected===true);
  }
  const frontReady=await retry(async()=>{try{const r=await fetch(frontendUrl);return r.ok}catch{return false}},15);
  record('Frontend starts / reaches page',frontReady,frontReady?frontendUrl:'frontend not reachable');
} finally {
  child.kill('SIGTERM');
}

console.log('\nPre-build gate');
for(const r of results) console.log(`  ${r.ok?'PASS':'FAIL'}  ${r.name}`);
const failed=results.filter(r=>!r.ok);
console.log(failed.length?'\nSKELETON NOT VERIFIED':'\nSKELETON VERIFIED — ready for business build');
process.exit(failed.length?1:0);
