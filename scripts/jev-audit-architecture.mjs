#!/usr/bin/env node
// Prototype: MDE architecture target audit using Jev System One.
// Node 18+. Provide real evidence; Jev does not browse files or run tests.
// Example: node scripts/jev-audit-architecture.mjs --repo . --evidence specs/architecture/overview.md --dry-run
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
const args=process.argv.slice(2);
const opts={repo:'.',evidence:[],scope:'Architecture audit',out:'evidence/jev-architecture.json',dryRun:false};
for(let i=0;i<args.length;i++){
 const a=args[i];
 if(a==='--dry-run'){opts.dryRun=true;continue;}
 if(!['--repo','--evidence','--scope','--out'].includes(a))throw Error('Unknown argument: '+a);
 const v=args[++i];if(!v)throw Error('Missing value for '+a);
 if(a==='--evidence')opts.evidence.push(v);else opts[a.slice(2)]=v;
}
if(!opts.evidence.length)throw Error('Specify at least one --evidence file');
const root=path.resolve(opts.repo);
function safe(p){const full=path.resolve(root,p);if(full!==root&&!full.startsWith(root+path.sep))throw Error('Outside repo: '+p);return full;}
const target='method/targets/audit/architecture.md';
const audit=await readFile(safe(target),'utf8');
const checklist=audit.split('\n').filter(x=>/^\s*- (?:Does|Do|Is|Are|Has|Have|Can|Was|Were)\b/i.test(x)).map(x=>x.trim().slice(2));
if(!checklist.length||checklist.length>20)throw Error('Expected 1–20 questions; found '+checklist.length);
const evidence=[];
for(const p of opts.evidence){const content=await readFile(safe(p),'utf8');if(content.length>15000)throw Error('File exceeds 15k characters: '+p);evidence.push({path:p,content});}
const questions=Object.fromEntries(checklist.map((q,i)=>['check_'+String(i+1).padStart(2,'0'),{type:'choice',instructions:'Based only on supplied evidence, judge: '+q.slice(0,850),criteria:{genuine:'Specific supplied evidence establishes this requirement',fake:'Specific supplied evidence contradicts it or shows nominal compliance',not_exercised:'Insufficient evidence to judge'}}]));
const state=JSON.stringify({target:'architecture',scope:opts.scope,instructions:'Independent audit. Missing evidence means not_exercised. Do not invent witnesses.',evidence});
if(state.length>90000)throw Error('Evidence exceeds prototype context limit');
const payload={model:process.env.JEV_MODEL||'jev-1.13.0',state,questions};
if(opts.dryRun){console.log(JSON.stringify({target,checklist,payload},null,2));process.exit(0);}
const key=process.env.TYPESAFE_API_KEY||process.env.JEV_API_KEY;
if(!key)throw Error('Set TYPESAFE_API_KEY or JEV_API_KEY');
const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
let response;
try{response=await fetch(process.env.JEV_ENDPOINT||'https://api.typesafe.ai/v1/systemone',{method:'POST',signal:controller.signal,headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(payload)});}finally{clearTimeout(timer);}
if(!response.ok)throw Error('Jev HTTP '+response.status+': '+(await response.text()).slice(0,600));
const raw=await response.json(),answers=raw.answers||raw.data?.answers;
if(!answers||typeof answers!=='object')throw Error('Unexpected Jev response: missing answers');
const findings=checklist.map((concern,i)=>({id:'check_'+String(i+1).padStart(2,'0'),concern,answer:answers['check_'+String(i+1).padStart(2,'0')]??null,witness:null,severity:null,fix:null}));
const report={target:'architecture',scope:opts.scope,auditedAt:new Date().toISOString(),model:raw.model||payload.model,evidenceFiles:opts.evidence,findings,rawResponse:raw,status:'PROVISIONAL: independent witness corroboration required'};
const out=safe(opts.out);await mkdir(path.dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2)+'\n');
console.log('Provisional Jev audit written: '+out);
