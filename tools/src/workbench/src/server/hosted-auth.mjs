import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
const digest = value => createHash("sha256").update(value).digest();
const SESSION_MS=24*60*60*1000;
const COOKIE="__Host-mde-workbench";
const loginHtml='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Workbench sign in</title><main style="max-width:28rem;margin:4rem auto;padding:1rem;font:16px system-ui"><h1>MDE Workbench</h1><form method="post" action="/auth/login"><label for="key">Access key</label><br><input id="key" name="key" type="password" required autocomplete="current-password" style="width:100%;padding:10px;box-sizing:border-box"><p><button type="submit">Sign in</button></p></form></main></html>';
export function createHostedAuth({key,origin,now=Date.now}) {
  if(typeof key!=="string" || key.length<32) throw Error("Workbench key must have at least 32 characters");
  const publicUrl=new URL(origin);
  if(publicUrl.protocol!=="https:" || publicUrl.origin!==origin || publicUrl.username || publicUrl.password) throw Error("MDE_WORKBENCH_PUBLIC_ORIGIN must be a dedicated HTTPS origin");
  const secret=digest(key);
  const sessions=new Map();
  let failures=0,windowStart=now();
  const cookieValue=req=>String(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(COOKIE+"="))?.slice(COOKIE.length+1)||"";
  function send(res,code,text,type="text/plain; charset=utf-8"){
    res.writeHead(code,{"content-type":type,"cache-control":"no-store"});res.end(text);
  }
  const redirect=(res,to)=>{res.writeHead(303,{location:to,"cache-control":"no-store"});res.end();};
  async function handle(req,res,url){
    res.setHeader("cache-control","no-store");
    const method=req.method||"GET", site=req.headers["sec-fetch-site"];
    // Reject cross-origin browser requests even when runtime CORS is enabled.
    if((site && !["same-origin","none"].includes(site)) || (req.headers.origin && req.headers.origin!==origin) || (!["GET","HEAD"].includes(method) && req.headers.origin!==origin)){
      send(res,403,"Cross-origin request refused");return true;
    }
    const id=digest(cookieValue(req)).toString("hex");
    const valid=(sessions.get(id)||0)>now();
    if(url.pathname==="/auth/login" && method==="GET"){
      if(valid) redirect(res,"/picker");else send(res,200,loginHtml,"text/html; charset=utf-8");return true;
    }
    if(url.pathname==="/auth/login" && method==="POST"){
      if(now()-windowStart>=60000){failures=0;windowStart=now();}
      if(failures>=8){send(res,429,"Too many attempts. Try again in one minute.");return true;}
      let size=0;const chunks=[];
      for await(const chunk of req){size+=chunk.length;if(size>4096){send(res,413,"Request too large");return true;}chunks.push(chunk);}
      const given=new URLSearchParams(Buffer.concat(chunks).toString()).get("key")||"";
      if(!timingSafeEqual(digest(given),secret)){failures++;send(res,401,"Incorrect access key. Return to sign in.");return true;}
      failures=0;
      for(const [token,expiry] of sessions) if(expiry<=now()) sessions.delete(token);
      if(sessions.size>=100){send(res,429,"Session limit reached");return true;}
      sessions.delete(id);
      const token=randomBytes(32).toString("hex");sessions.set(digest(token).toString("hex"),now()+SESSION_MS);
      res.setHeader("set-cookie",COOKIE+"="+token+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=86400");
      redirect(res,"/picker");return true;
    }
    if(url.pathname==="/auth/logout" && method==="POST"){
      sessions.delete(id);res.setHeader("set-cookie",COOKIE+"=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0");
      redirect(res,"/auth/login");return true;
    }
    if(!valid){
      if(method==="GET" && (url.pathname==="/" || url.pathname==="/index.html" || url.pathname==="/picker" || url.pathname==="/new")) redirect(res,"/auth/login");
      else send(res,401,"Workbench authentication required");
      return true;
    }
    return false;
  }
  return {handle};
}
