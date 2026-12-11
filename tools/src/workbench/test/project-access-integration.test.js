// Actual hosted Workbench HTTP dispatch, not a stub authentication handler.
import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { makeTestApp } from "./support/test-server.js";
import { issueProjectKey } from "../src/server/project-keys.mjs";
import { startWorkbench } from "../src/server/main.ts";

test("hosted Workbench requires a distinct key for each project", async t=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),"mde-hosted-integration-"));
  const a=makeTestApp({withGit:false}),b=makeTestApp({withGit:false});
  const root=path.join(temp,"projects"),hr=path.join(root,"hr"),insurance=path.join(root,"insurance");
  fs.mkdirSync(root);fs.cpSync(a.appDir,hr,{recursive:true});fs.cpSync(b.appDir,insurance,{recursive:true});
  a.cleanup();b.cleanup();
  fs.writeFileSync(path.join(hr,"report.html"),"<h1>HR report</h1>");
  fs.writeFileSync(path.join(insurance,"report.html"),"<h1>Insurance report</h1>");
  const origin="https://wb.example.test",keys=path.join(temp,"keys.json");
  const vars={MDE_WORKBENCH_PUBLIC_ORIGIN:origin,MDE_WORKBENCH_KEYS_FILE:keys,MDEX_REGISTRY_DIR:path.join(temp,"registry")};
  const previous=Object.fromEntries(Object.keys(vars).map(k=>[k,process.env[k]]));
  Object.assign(process.env,vars);
  const config=path.join(temp,"config.json");
  fs.writeFileSync(config,JSON.stringify({plugins:{logs:false}}));
  const ka=issueProjectKey(hr,root,keys),kb=issueProjectKey(insurance,root,keys);
  let server;
  try {
    server=await startWorkbench({root,secure:true,host:"127.0.0.1",port:"0",config,mode:"knowledge"});
    const base="http://127.0.0.1:"+server.server.address().port;
    const get=(route,cookie)=>fetch(base+route,{redirect:"manual",headers:cookie?{cookie}:{}});
    const login=async key=>{
      const res=await fetch(base+"/auth/login",{method:"POST",headers:{origin},body:new URLSearchParams({key}),redirect:"manual"});
      assert.equal(res.status,303);return res.headers.get("set-cookie").split(";")[0];
    };
    assert.equal((await get("/")).status,303);
    assert.equal((await get("/api/version")).status,401);
    assert.equal((await get("/picker/projects")).status,401);
    const ca=await login(ka.key),cb=await login(kb.key);
    const projectUrl=(folder)=>"/api/version?folder="+encodeURIComponent(folder);
    const pageUrl=(folder)=>"/view/"+Buffer.from(path.join(folder,"mde.json")).toString("base64url")+"/report.html";
    assert.equal((await get(projectUrl(hr),ca)).status,200);
    assert.equal((await get(projectUrl(insurance),cb)).status,200);
    assert.equal((await get(projectUrl(insurance),ca)).status,404);
    assert.equal((await get(projectUrl(hr),cb)).status,404);
    assert.equal((await get(pageUrl(hr),ca)).status,200);
    assert.equal((await get(pageUrl(insurance),ca)).status,404);
    const list=await (await get("/picker/projects",ca)).json();
    assert.equal(list.projects.length,1);assert.equal(list.projects[0].path,path.join(hr,"mde.json"));
    assert.equal(list.canOpen,false);assert.equal(list.canCreate,false);
    assert.equal((await get("/picker/folders",ca)).status,403);
    assert.equal((await get("/new?folder="+encodeURIComponent(insurance),ca)).status,403);
    // A project routing cookie is not an authentication credential.
    const forged=ca+"; mdex-project="+encodeURIComponent(path.join(insurance,"mde.json"));
    const version=await (await get("/api/version",forged)).json();
    // /api/version reports the Workbench config, not the project manifest.
    assert.equal(version.appConfigPath,path.join(hr,"workbench.json"));
    assert.equal((await get("/api/version","mdex-project="+encodeURIComponent(path.join(hr,"mde.json")))).status,401);
  } finally {
    if(server)await server.close();
    for(const [k,v] of Object.entries(previous)) if(v===undefined) delete process.env[k];else process.env[k]=v;
    fs.rmSync(temp,{recursive:true,force:true});
  }
});
