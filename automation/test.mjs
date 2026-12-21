import test from 'node:test';
import assert from 'node:assert/strict';
import {encryptSnapshot,assembleSnapshot} from './snapshot.mjs';
import {unlockConfig,getReport} from './metrics.mjs';
test("Szyfrowanie raportu nie ujawnia danych",async()=>{
 const password="long-test-password-1234", data={reports:{test:{repo:"3 GB"}}};
 const enc=await encryptSnapshot(data,password);
 assert(!JSON.stringify(enc).includes("3 GB"));
 assert.deepEqual(await unlockConfig(enc,password),data);
 await assert.rejects(unlockConfig(enc,"wrong"));
});
test("Oddzielne sekrety kont, bez konieczności logowania na komputerze",async()=>{
 const sent=[];
 const config={accounts:[{login:"rower4717",plan:"unknown"},{login:"ToPola0",plan:"unknown"}]};
 const snap=await assembleSnapshot(config,{GH_TOKEN_ROWER4717:"secret1",GH_TOKEN_TOPOLA0:"secret2"},async(...args)=>{sent.push(args);return {repo:"1 MB"};});
 assert.deepEqual(sent,[["rower4717","free","secret1"],["ToPola0","unknown","secret2"]]);
 assert(!JSON.stringify(snap).includes("secret1"));
});
test("Metryki pozwalają obliczyć plan na każdym PC",async()=>{
 const fake=async(url,options)=>{
  assert.equal(options.headers.Authorization,"Bearer demo");
  let result;
  if(url.endsWith("/user"))result={login:"rower4717"};
  else if(url.includes("/user/repos"))result=[{owner:{login:"rower4717"},private:true,size:1000,full_name:"rower4717/demo"}];
  else if(url.includes("/actions/artifacts"))result={artifacts:[{expired:false,size_in_bytes:100000000}]};
  else if(url.includes("/billing/usage"))result={usageItems:[{product:"Actions",sku:"actions_linux",unitType:"minutes",grossAmount:3},{product:"Git LFS",sku:"git_lfs_storage",unitType:"GB-month",grossQuantity:2}]};
  else throw Error(url);
  return{ok:true,json:async()=>result};
 };
 const r=await getReport("rower4717","free","demo",fake);
 assert.equal(r.artifactBytes,100000000);assert.equal(r.computeGross,3);assert.equal(r.lfsStorage,2);assert(!JSON.stringify(r).includes("demo"));
});
