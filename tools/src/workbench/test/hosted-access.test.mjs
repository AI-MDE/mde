import { keyDigest } from "../src/server/project-keys.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { createHostedAuth } from "../src/server/hosted-auth.mjs";
import { withinRoot } from "../src/server/root-boundary.mjs";

test("root boundary rejects siblings, traversal, symlinks and broken links; allows new children", () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"mde-hosted-"));
  try {
    const root=path.join(dir,"apps"), outside=path.join(dir,"apps-private");
    fs.mkdirSync(root);fs.mkdirSync(outside);
    fs.symlinkSync(outside,path.join(root,"escape"),"dir");
    fs.symlinkSync(path.join(outside,"missing"),path.join(root,"broken"),"dir");
    assert(withinRoot(root,path.join(root,"new","project")));
    assert(!withinRoot(root,outside));
    assert(!withinRoot(root,path.join(root,"..","apps-private")));
    assert(!withinRoot(root,path.join(root,"escape","new")));
    assert(!withinRoot(root,path.join(root,"broken","new")));
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

test("hosted authentication gates routes, issues sessions, rejects cross-origin, expires and logs out", async () => {
  const key="a".repeat(64),origin="https://workbench.example.test";
  let clock=100000;
  const auth=createHostedAuth({projectKeys:[{manifest:"/test/hr/mde.json",digest:keyDigest(key)}],origin,now:()=>clock});
  const server=http.createServer(async(req,res)=>{
    if(!await auth.handle(req,res,new URL(req.url,"http://localhost"))) res.end(auth.projectFor(req));
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const base="http://127.0.0.1:"+server.address().port;
  const get=(route,cookie)=>fetch(base+route,{redirect:"manual",headers:cookie?{cookie}:{}});
  const login=(value,from=origin)=>fetch(base+"/auth/login",{method:"POST",redirect:"manual",headers:{origin:from,"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams({key:value})});
  try {
    assert.equal((await get("/")).status,303);
    for(const route of ["/picker/projects","/api/files","/view/token/file.html","/wizard/create"]) assert.equal((await get(route)).status,401);
    assert.equal((await login(key,"https://evil.example.test")).status,403);
    assert.equal((await login("wrong")).status,401);
    const signed=await login(key);
    assert.equal(signed.status,303);
    const header=signed.headers.get("set-cookie");
    assert.match(header,/Secure; HttpOnly; SameSite=Strict/);
    const cookie=header.split(";")[0];
    assert.equal(await (await get("/?folder=hr",cookie)).text(),"/test/hr/mde.json");
    assert.equal(await (await get("/?folder=insurance",cookie)).text(),"/test/hr/mde.json");
    assert.equal((await fetch(base+"/api/files",{method:"POST",headers:{cookie,origin:"https://evil.example.test"}})).status,403);
    assert.equal((await fetch(base+"/auth/logout",{method:"POST",headers:{cookie,origin},redirect:"manual"})).status,303);
    assert.equal((await get("/api/files",cookie)).status,401);
    const second=(await login(key)).headers.get("set-cookie").split(";")[0];
    clock+=86400001;
    assert.equal((await get("/api/files",second)).status,401);
    for(let i=0;i<8;i++) assert.equal((await login("wrong")).status,401);
    assert.equal((await login(key)).status,429);
  } finally { await new Promise(resolve=>server.close(resolve)); }
});
