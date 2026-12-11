import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { spawn } from 'node:child_process';

const digest = s => createHash('sha256').update(s).digest();
const revision = s => digest(s).toString('hex');
const LIMIT = 262144;
export function workspace({ root, key, expires, permissions = ['read','write','execute'], programs = ['mde','node','npm','npx','git','rg','grep'], timeout = 120000 }) {
  root = fs.realpathSync(root);
  if (!fs.statSync(root).isDirectory() || !key || key.length < 32 || !Number.isFinite(expires)) throw Error('Invalid workspace configuration');
  const keyHash = digest(key), jobs = new Map();
  const authorized = header => Date.now() < expires && typeof header === 'string' && header.startsWith('Bearer ') && timingSafeEqual(digest(header.slice(7)), keyHash);
  function file(rel = '.') {
    if (typeof rel !== 'string' || path.isAbsolute(rel) || rel.split(/[\\/]/).includes('..') || rel.includes('\\')) throw Error('Path outside workspace');
    const parts = rel.split('/').filter(p => p && p !== '.');
    let current = root;
    for (const part of parts) {
      current = path.join(current, part);
      try { const st = fs.lstatSync(current); if (st.isSymbolicLink() || (!st.isDirectory() && (!st.isFile() || st.nlink !== 1))) throw Error('Unsafe file'); }
      catch (e) { if (e.code !== 'ENOENT') throw e; }
    }
    return current;
  }
  function text(rel) { const p = file(rel); if (fs.statSync(p).size > LIMIT) throw Error('File too large'); return fs.readFileSync(p,'utf8'); }
  function mutable(rel) { const p = file(rel); const r = path.relative(root,p); if (!r || /^(?:evidence|\.git)(?:\/|$)/.test(r)) throw Error('Protected path'); return p; }
  function check(p, expected) { if (expected !== undefined && (!fs.existsSync(p) || revision(fs.readFileSync(p)) !== expected)) throw Error('Revision conflict'); }
  function launch(program,args) {
    if (!programs.includes(program) || !Array.isArray(args) || args.some(a => typeof a !== 'string' || a.length > 8192) || args.length > 100) throw Error('Program or arguments not allowed');
    if (jobs.size >= 64) { for (const [id,j] of jobs) { if (j.status !== 'running') { jobs.delete(id); break; } } }
    if (jobs.size >= 64 || [...jobs.values()].filter(j=>j.status==='running').length >= 2) throw Error('Job limit');
    const jobId = randomUUID(), j = {status:'running',output:'',truncated:false,exitCode:null}; jobs.set(jobId,j);
    const child = spawn(program,args,{cwd:root,shell:false,detached:true,env:{PATH:process.env.PATH,HOME:root,LANG:'C.UTF-8'},stdio:['ignore','pipe','pipe']});
    const append = (stream,chunk) => { const s = '['+stream+'] '+chunk.toString(); j.output += s.slice(0,Math.max(0,LIMIT-j.output.length)); if(j.output.length>=LIMIT) j.truncated=true; };
    child.stdout.on('data',c=>append('stdout',c)); child.stderr.on('data',c=>append('stderr',c));
    let reason;
    const stop = why => { if(j.status!=='running') return; reason=why; if(child.pid) { try { process.kill(-child.pid,'SIGKILL'); } catch {} } };
    j.stop=stop;
    const timer=setTimeout(()=>stop('timed_out'),timeout); timer.unref();
    child.on('error',e=>{append('error',Buffer.from(e.message));j.status='failed';clearTimeout(timer);});
    child.on('close',(code,signal)=>{clearTimeout(timer);j.exitCode=code;j.signal=signal;j.status=reason??(code===0?'completed':'failed');});
    return {jobId,status:j.status};
  }
  async function call(name,a={}) {
    if(Date.now()>=expires) throw Error('Expired');
    const scope = ['write','delete'].includes(name)?'write':['run','run_cancel'].includes(name)?'execute':'read';
    if(!permissions.includes(scope)) throw Error('Permission denied');
    switch(name) {
      case 'bootstrap': return {content:text('bootstrap.md')};
      case 'list': return {entries:fs.readdirSync(file(a.path),{withFileTypes:true}).slice(0,1000).map(d=>({name:d.name,type:d.isDirectory()?'directory':d.isFile()?'file':'other'}))};
      case 'read': {const content=text(a.path);return {content,revision:revision(content)};}
      case 'write': {const p=mutable(a.path);if(typeof a.content!=='string'||Buffer.byteLength(a.content)>LIMIT)throw Error('Invalid content');check(p,a.expectedRevision);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,a.content,{flag:'w'});return {revision:revision(a.content)};}
      case 'delete': {const p=mutable(a.path);check(p,a.expectedRevision);fs.unlinkSync(p);return {deleted:true};}
      case 'search': {if(typeof a.pattern!=='string'||!a.pattern||a.pattern.length>1024)throw Error('Invalid pattern'); const target=file(a.path);return launch('rg',['--no-heading','--line-number','--color','never','--max-count','100',...(a.literal===false?[]:['--fixed-strings']),'--',a.pattern,target]);}
      case 'run': return launch(a.program,a.args??[]);
      case 'run_status': {const j=jobs.get(a.jobId);if(!j)throw Error('Unknown job');const offset=a.offset??0;if(!Number.isSafeInteger(offset)||offset<0||offset>j.output.length)throw Error('Invalid offset');const output=j.output.slice(offset,offset+32768);return {status:j.status,exitCode:j.exitCode,signal:j.signal,output,nextOffset:offset+output.length,truncated:j.truncated};}
      case 'run_cancel': {const j=jobs.get(a.jobId);if(!j)throw Error('Unknown job');j.stop('cancelled');return {status:j.status};}
      case 'status': return {node:process.version,goal:fs.existsSync(file('work/goal.md'))?text('work/goal.md'):null};
      default: throw Error('Unknown tool');
    }
  }
  return {authorized,call,close:()=>{for(const j of jobs.values())j.stop('cancelled');}};
}
