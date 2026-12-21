import test from 'node:test';
import assert from 'node:assert/strict';
import {encryptSnapshot,assembleSnapshot} from './snapshot.mjs';
import {getReport} from './metrics.mjs';
import {readFile} from 'node:fs/promises';
const browserCode=await readFile(new URL('./panel.js',import.meta.url),'utf8');
const {decryptSnapshot}=await import("data:text/javascript;base64,"+Buffer.from(browserCode).toString("base64"));
test("Raport zaszyfrowany kluczem publicznym, odczyt tylko kluczem prywatnym",async()=>{
 const keys=await crypto.subtle.generateKey({name:"RSA-OAEP",modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:"SHA-256"},true,["encrypt","decrypt"]);
 const spki=await crypto.subtle.exportKey("spki",keys.publicKey),pkcs8=await crypto.subtle.exportKey("pkcs8",keys.privateKey);
 const id=Buffer.from(await crypto.subtle.digest("SHA-256",spki)).toString("hex");
 const pub={version:1,algorithm:"RSA-OAEP-SHA256",keyId:id,publicKey:Buffer.from(spki).toString("base64")};
 const config={statsKeyId:id,statsPrivateKey:Buffer.from(pkcs8).toString("base64")};
 const payload={reports:{test:{repo:"3 GB"}}};
 const enc=await encryptSnapshot(payload,pub);assert(!JSON.stringify(enc).includes("3 GB"));
 assert.deepEqual(await decryptSnapshot(enc,config),payload);
 await assert.rejects(decryptSnapshot(enc,{...config,statsKeyId:"other"}));
 const changed=Buffer.from(enc.data,"base64");changed[0]^=1;await assert.rejects(decryptSnapshot({...enc,data:changed.toString("base64")},config));
});
test("Oddzielne sekrety kont, bez logowania na komputerze",async()=>{
 const sent=[],config={accounts:[{login:"rower4717",plan:"unknown"},{login:"ToPola0",plan:"unknown"}]};
 const snap=await assembleSnapshot(config,{GH_TOKEN_ROWER4717:"secret1",GH_TOKEN_TOPOLA0:"secret2"},async(...args)=>{sent.push(args);return {repo:"1 MB"};});
 assert.deepEqual(sent,[["rower4717","free","secret1"],["ToPola0","unknown","secret2"]]);assert(!JSON.stringify(snap).includes("secret1"));
});
test("Metryki pozwalają obliczyć plan na każdym PC",async()=>{
 const fake=async(url,options)=>{
  assert.equal(options.headers.Authorization,"Bearer demo");let result;
  if(url.endsWith("/user"))result={login:"rower4717"};
  else if(url.includes("/user/repos"))result=[{owner:{login:"rower4717"},private:true,size:1000,full_name:"rower4717/demo"}];
  else if(url.includes("/actions/artifacts"))result={artifacts:[{expired:false,size_in_bytes:100000000}]};
  else if(url.includes("/billing/usage"))result={usageItems:[{product:"Actions",sku:"actions_linux",unitType:"minutes",grossAmount:3},{product:"Git LFS",sku:"git_lfs_storage",unitType:"GB-month",grossQuantity:2}]};
  else throw Error(url);return{ok:true,json:async()=>result};
 };
 const r=await getReport("rower4717","free","demo",fake);
 assert.equal(r.artifactBytes,100000000);assert.equal(r.computeGross,3);assert.equal(r.lfsStorage,2);assert(!JSON.stringify(r).includes("demo"));
});
