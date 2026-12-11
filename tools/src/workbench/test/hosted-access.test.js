import { keyDigest } from "../src/server/project-keys.mjs";
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { withinRoot } from '../src/server/root-boundary.mjs';
import { createHostedAuth } from '../src/server/hosted-auth.mjs';

const key='test-only-key-'.repeat(4), origin='https://workbench.example.test';
async function harness(t) {
  let clock=1000;
  const auth=createHostedAuth({projectKeys:[{manifest:"/test/hr/mde.json",digest:keyDigest(key)}],origin,now:()=>clock});
  const server=http.createServer(async(req,res)=>{
    if(!await auth.handle(req,res,new URL(req.url,origin))) res.end(auth.projectFor(req));
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  t.after(()=>{server.closeAllConnections();server.close();});
  const call=(route,opts={})=>fetch('http://127.0.0.1:'+server.address().port+route,{redirect:'manual',...opts});
  const login=async(k=key)=>call('/auth/login',{method:'POST',headers:{origin},body:new URLSearchParams({key:k})});
  const session=async()=>{const r=await login();assert.equal(r.status,303);return r.headers.get('set-cookie').split(';')[0];};
  return {call,login,session,advance:ms=>clock+=ms};
}
test('root confines existing and new paths, rejects symlink escapes',t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mde-hosted-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const root=path.join(dir,'apps'), outside=path.join(dir,'other');fs.mkdirSync(root);fs.mkdirSync(outside);
  fs.symlinkSync(outside,path.join(root,'escape'));fs.symlinkSync(path.join(dir,'missing'),path.join(root,'broken'));
  assert(withinRoot(root,path.join(root,'new','project')));
  assert(!withinRoot(root,outside));assert(!withinRoot(root,path.join(root,'escape','new')));assert(!withinRoot(root,path.join(root,'broken','new')));
});
test('all unauthorized project routes refused',async t=>{
  const {call}=await harness(t);
  assert.equal((await call('/')).status,303);
  for(const route of ['/api/version','/picker/projects','/raw/file','/view/project/index.html','/ai/ask-stream']) assert.equal((await call(route)).status,401);
});
test('session remains bound to one project, logout invalidates it',async t=>{
  const {call,session}=await harness(t);const cookie=await session();
  for(const folder of ['one','two']) assert.equal(await (await call('/?folder='+folder,{headers:{cookie}})).text(),'/test/hr/mde.json');
  assert.equal((await call('/auth/logout',{method:'POST',headers:{cookie,origin}})).status,303);
  assert.equal((await call('/api/version',{headers:{cookie}})).status,401);
});
test('wrong key and excessive attempts refused',async t=>{
  const {login,advance}=await harness(t);for(let i=0;i<8;i++)assert.equal((await login('wrong')).status,401);
  assert.equal((await login()).status,429);advance(60001);assert.equal((await login()).status,303);
});
test('session expiry and cross-origin operations refused',async t=>{
  const {call,session,advance}=await harness(t);const cookie=await session();
  assert.equal((await call('/api/edit',{method:'POST',headers:{cookie,origin:'https://other.example'}})).status,403);
  assert.equal((await call('/api/edit',{method:'POST',headers:{cookie}})).status,403);
  advance(86400001);assert.equal((await call('/api/version',{headers:{cookie}})).status,401);
});
