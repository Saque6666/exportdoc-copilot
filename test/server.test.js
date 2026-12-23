import test from "node:test"; import assert from "node:assert/strict";
import { readFileSync } from "node:fs"; import { createApp } from "../src/server.js";
test("HTTP: health, UI, samples, check mismatch", async () => {
  const srv = createApp(); await new Promise(r=>srv.listen(0,"127.0.0.1",r));
  const base=`http://127.0.0.1:${srv.address().port}`;
  try{
    assert.equal((await (await fetch(base+"/api/health")).json()).ok,true);
    assert.match(await (await fetch(base+"/")).text(),/ExportDoc Copilot/);
    const load=n=>JSON.parse(readFileSync(new URL("../samples/"+n,import.meta.url),"utf8"));
    const r=await (await fetch(base+"/api/check",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({invoice:load("invoice.json"),packingList:load("packing-list.mismatch.json"),billOfLading:load("bill-of-lading.mismatch.json")})})).json();
    assert.equal(r.ok,false); assert.ok(r.summary.errors>0);
  } finally { srv.close(); }
});
test("UX: wizard UI markers, auth stub, wizard-shaped payload passes", async () => {
  const srv = createApp(); await new Promise(r=>srv.listen(0,"127.0.0.1",r));
  const base=`http://127.0.0.1:${srv.address().port}`;
  try{
    const html=await (await fetch(base+"/")).text();
    for(const m of ["How do you want to start","Try the clean sample","Try the sample with mistakes","Recent checks","Sign in","Shadow prototype","local storage","Review & result","Must fix","How to fix"]) assert.ok(html.includes(m), "missing UI marker: "+m);
    assert.ok(!html.includes("Commercial invoice JSON"), "old JSON-first UI must be gone");
    const auth=await (await fetch(base+"/api/auth/me")).json();
    assert.equal(auth.authenticated,false); assert.equal(auth.mode,"stub");
    // Payload exactly as the labelled forms build it (numbers as numbers, nested parties)
    const doc=(extra)=>({invoiceNumber:"INV-1",description:"Men's leather shoes",hsCode:"6403.99",
      consignee:{name:"Rotterdam Footwear BV",country:"Netherlands"},totalCartons:100,...extra});
    const r=await (await fetch(base+"/api/check",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({
      invoice:doc({exporter:{name:"Ambur Leather Exports Pvt. Ltd."},totalQuantity:1200,quantityUnit:"pairs",netWeightKg:960,grossWeightKg:1080,currency:"USD",totalValue:22200}),
      packingList:doc({exporter:{name:"Ambur Leather Exports Private Limited"},totalQuantity:1200,quantityUnit:"pairs",netWeightKg:960,grossWeightKg:1080}),
      billOfLading:doc({shipper:{name:"Ambur Leather Exports Pvt Ltd"},grossWeightKg:1080})})})).json();
    assert.equal(r.ok,true,JSON.stringify(r.issues)); assert.equal(r.score,100);
    const bad=await fetch(base+"/api/check",{method:"POST",headers:{"content-type":"application/json"},body:"{not json"});
    assert.equal(bad.status,400);
  } finally { srv.close(); }
});
