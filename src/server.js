import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { checkDocuments } from "./checker.js";
const here = dirname(fileURLToPath(import.meta.url));
const json=(res,c,b)=>{res.writeHead(c,{"content-type":"application/json; charset=utf-8"});res.end(JSON.stringify(b));};
const body=req=>new Promise((resolve,reject)=>{let s="";req.on("data",d=>{s+=d;if(s.length>1e6)reject(new Error("body too large"));});req.on("end",()=>{try{resolve(s?JSON.parse(s):{});}catch{reject(new Error("invalid JSON"));}});});
export function createApp(){return createServer(async(req,res)=>{try{
 const url=new URL(req.url,"http://localhost"),p=url.pathname;
 if(p==="/"&&req.method==="GET"){res.writeHead(200,{"content-type":"text/html; charset=utf-8"});return res.end(readFileSync(join(here,"..","public","index.html"),"utf8"));}
 if(p==="/api/health")return json(res,200,{ok:true,service:"exportdoc-copilot",version:"0.2.0",mode:"shadow-only"});
 if(p==="/api/auth/me")return json(res,200,{authenticated:false,mode:"stub",message:"Accounts coming soon. Checks work without sign-in; history is local to your browser."});
 if(p==="/api/check"&&req.method==="POST"){const b=await body(req);return json(res,200,checkDocuments(b.invoice,b.packingList,b.billOfLading,b.options||{}));}
 if(p==="/api/samples"&&req.method==="GET"){const load=n=>JSON.parse(readFileSync(join(here,"..","samples",n),"utf8"));return json(res,200,{matching:{invoice:load("invoice.json"),packingList:load("packing-list.json"),billOfLading:load("bill-of-lading.json")},mismatch:{invoice:load("invoice.json"),packingList:load("packing-list.mismatch.json"),billOfLading:load("bill-of-lading.mismatch.json")}});}
 return json(res,404,{error:"not found"});
}catch(e){return json(res,400,{error:e.message});}});}
const server=createApp();
export default server;
if(import.meta.url===`file://${process.argv[1]}`){const port=Number(process.env.PORT||8788);server.listen(port,process.env.HOST||"127.0.0.1",()=>console.log(`ExportDoc Copilot (shadow) -> http://127.0.0.1:${port}`));}
