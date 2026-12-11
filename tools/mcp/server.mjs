import http from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { workspace } from './core.mjs';

// Local development only. This process is NOT an OS sandbox.
const { MDE_MCP_ROOT, MDE_MCP_KEY, MDE_MCP_EXPIRES, MDE_MCP_PERMISSIONS='read', MDE_MCP_PORT='3092' } = process.env;
if(process.env.MDE_MCP_ALLOW_TRUSTED_LOCAL_TEST !== 'yes') throw Error('Prototype: only a trusted disposable workspace is supported');
const ws=workspace({root:MDE_MCP_ROOT,key:MDE_MCP_KEY,expires:Date.parse(MDE_MCP_EXPIRES),permissions:MDE_MCP_PERMISSIONS.split(',')});
delete process.env.MDE_MCP_KEY;
const rel=z.string().max(4096), expectedRevision=z.string().optional(), jobId=z.string().uuid();
const definitions=[
  ['bootstrap','Read project bootstrap instructions',{},true],
  ['list','List project directory entries',{path:rel.optional()},true],
  ['read','Read project file and revision',{path:rel},true],
  ['write','Write whole project file',{path:rel,content:z.string(),expectedRevision},false],
  ['delete','Delete project file',{path:rel,expectedRevision},false],
  ['search','Search text with ripgrep; poll returned job ID',{pattern:z.string(),path:rel.optional(),literal:z.boolean().optional()},true],
  ['run','Run approved program in project; poll returned job ID',{program:z.string(),args:z.array(z.string()).optional()},false],
  ['run_status','Read incremental job output and exit status',{jobId,offset:z.number().int().nonnegative().optional()},true],
  ['run_cancel','Cancel a running job',{jobId},false],
  ['status','Read project Goal and Node version',{},true]
];
function createServer(){
  const server=new McpServer({name:'mde-workspace-prototype',version:'0.1.0'});
  for(const [name,description,inputSchema,readOnlyHint] of definitions){
    server.registerTool(name,{description,inputSchema,annotations:{readOnlyHint,destructiveHint:!readOnlyHint}},async args=>{
      try {const result=await ws.call(name,args);console.error(JSON.stringify({tool:name,outcome:'ok',time:new Date().toISOString()}));return {content:[{type:'text',text:JSON.stringify(result)}]};}
      catch(e){console.error(JSON.stringify({tool:name,outcome:'error',time:new Date().toISOString()}));return {isError:true,content:[{type:'text',text:String(e.message)}]};}
    });
  }
  return server;
}
const listener=http.createServer(async(req,res)=>{
  if(req.url!=='/mcp'){res.writeHead(404).end();return;}
  if(req.headers.origin){res.writeHead(403).end();return;}
  if(!ws.authorized(req.headers.authorization)){res.writeHead(401,{'WWW-Authenticate':'Bearer'}).end();return;}
  if(req.method!=='POST'){res.writeHead(405,{'Allow':'POST'}).end();return;}
  let server,transport;
  try{
    let size=0;const chunks=[];
    for await(const chunk of req){size+=chunk.length;if(size>1048576){res.writeHead(413).end();return;}chunks.push(chunk);}
    const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    server=createServer();transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true});
    res.on('close',()=>{void transport.close();void server.close();});
    await server.connect(transport);await transport.handleRequest(req,res,body);
  }catch(e){if(!res.headersSent)res.writeHead(400,{'Content-Type':'application/json'}).end(JSON.stringify({jsonrpc:'2.0',error:{code:-32600,message:'Invalid request'},id:null}));else res.end();}
});
listener.listen(Number(MDE_MCP_PORT),'127.0.0.1',()=>console.error('Local prototype listening on loopback port '+MDE_MCP_PORT));
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{ws.close();listener.close(()=>process.exit(0));});
