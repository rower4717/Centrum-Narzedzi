import {mkdir,readFile,writeFile,copyFile,cp} from 'node:fs/promises';
import {resolve} from 'node:path';
import {getReport} from './metrics.mjs';
export async function encryptSnapshot(data,descriptor){
 if(descriptor.version!==1||descriptor.algorithm!=="RSA-OAEP-SHA256")throw Error("Nieobsługiwany klucz statystyk.");
 const der=Buffer.from(descriptor.publicKey,"base64"),id=Buffer.from(await crypto.subtle.digest("SHA-256",der)).toString("hex");
 if(id!==descriptor.keyId)throw Error("Niezgodny identyfikator klucza publicznego.");
 const pub=await crypto.subtle.importKey("spki",der,{name:"RSA-OAEP",hash:"SHA-256"},false,["encrypt"]);
 const aes=await crypto.subtle.generateKey({name:"AES-GCM",length:256},true,["encrypt"]);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const wrapped=await crypto.subtle.encrypt({name:"RSA-OAEP"},pub,await crypto.subtle.exportKey("raw",aes));
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv},aes,new TextEncoder().encode(JSON.stringify(data)));
 const b64=value=>Buffer.from(value).toString("base64");
 return{version:2,algorithm:"RSA-OAEP-AES-256-GCM",keyId:id,wrapped:b64(wrapped),iv:b64(iv),data:b64(ciphertext)};
}
export async function assembleSnapshot(config,env,reporter=getReport){
 const reports={};
 for(const account of config.accounts){
  if(!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(account.login))continue;
  const name="GH_TOKEN_"+account.login.toUpperCase().replaceAll("-","_");
  const token=(env[name]||"").trim();
  const plan=account.plan==="unknown"&&account.login.toLowerCase()==="rower4717"?"free":account.plan;
  reports[account.login]={plan,report:await reporter(account.login,plan,token)};
 }
 return{updated:new Date().toISOString(),reports};
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(new URL(import.meta.url).pathname)){
 const key=JSON.parse(await readFile("stats-key.json","utf8"));
 const accounts=(process.env.GH_ACCOUNTS||"").split(",").map(login=>({login:login.trim(),plan:"unknown"})).filter(a=>a.login);
 const snapshot=await assembleSnapshot({accounts},process.env);
 const enc=await encryptSnapshot(snapshot,key);
 await mkdir("dist",{recursive:true});
 for(const name of ["index.html","panel.js","style.css"])await copyFile("automation/"+name,"dist/"+name);
 await cp("automation/mp3","dist/mp3",{recursive:true});
 await copyFile("config.enc.json","dist/config.enc.json");
 await writeFile("dist/stats.enc.json",JSON.stringify(enc));
 await writeFile("dist/.nojekyll","");
 console.log("Zaszyfrowano raport dla "+Object.keys(snapshot.reports).length+" kont; pliki nie zawierają tokenów.");
}
