import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { issueProjectKey, loadProjectKeys, projectAllows } from "../src/server/project-keys.mjs";
import { createHostedAuth } from "../src/server/hosted-auth.mjs";
test("two keys, independent folder access, rotation and no sibling access",async t=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),"mde-project-auth-"));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const root=path.join(temp,"projects"),file=path.join(temp,"keys.json");
  const hr=path.join(root,"hr"),claims=path.join(root,"claims");
  for(const folder of [hr,claims]) {fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,"mde.json"),"{}");}
  const a=issueProjectKey(hr,root,file),b=issueProjectKey(claims,root,file);
  assert.notEqual(a.key,b.key);
  assert(!fs.readFileSync(file,"utf8").includes(a.key));
  assert.throws(()=>issueProjectKey(hr,root,path.join(root,"keys.json")));
  const auth=createHostedAuth({projectKeys:loadProjectKeys(root,()=>true,file),origin:"https://wb.example.test"});
  const server=http.createServer(async(req,res)=>{
    const url=new URL(req.url,"https://wb.example.test");
    if(await auth.handle(req,res,url))return;
    const manifest=auth.projectFor(req),requested=url.searchParams.get("folder");
    if(!manifest || (requested && !projectAllows(manifest,requested))){res.statusCode=403;res.end("denied");return;}
    res.end(manifest);
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  t.after(()=>{server.closeAllConnections();server.close();});
  const base="http://127.0.0.1:"+server.address().port;
  const login=async key=>{const r=await fetch(base+"/auth/login",{method:"POST",headers:{origin:"https://wb.example.test"},body:new URLSearchParams({key}),redirect:"manual"});assert.equal(r.status,303);return r.headers.get("set-cookie").split(";")[0];};
  const ca=await login(a.key),cb=await login(b.key);
  const get=(cookie,folder)=>fetch(base+"/api/files?folder="+encodeURIComponent(folder),{headers:{cookie}});
  assert.equal(await (await get(ca,hr)).text(),a.manifest);
  assert.equal((await get(ca,claims)).status,403);
  assert.equal((await get(cb,hr)).status,403);
  assert.equal(await (await get(cb,claims)).text(),b.manifest);
  const alias=path.join(root,"alias");fs.symlinkSync(claims,alias,"dir");assert(!projectAllows(a.manifest,alias));
  const rotated=issueProjectKey(hr,root,file);assert.notEqual(rotated.key,a.key);
  assert.equal(loadProjectKeys(root,()=>true,file).length,2);
  assert(!fs.readFileSync(file,"utf8").includes(a.key));
});
