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
