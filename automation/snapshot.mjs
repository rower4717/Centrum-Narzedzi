import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {unlockConfig,getReport} from './metrics.mjs';
export async function encryptSnapshot(data,password){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),iterations=600000;
 const secret=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveKey"]);
 const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations,hash:"SHA-256"},secret,{name:"AES-GCM",length:256},false,["encrypt"]);
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify(data)));
 const b64=value=>Buffer.from(value).toString("base64");
 return {version:1,kdf:"PBKDF2-SHA256",iterations,salt:b64(salt),iv:b64(iv),data:b64(ciphertext)};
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
 const password=process.env.PANEL_PASSWORD;
 if(!password||password.length<16)throw Error("Ustaw sekret PANEL_PASSWORD z hasłem panelu (minimum 16 znaków).");
 const config=await unlockConfig(JSON.parse(await readFile("config.enc.json","utf8")),password).catch(()=>{throw Error("PANEL_PASSWORD musi być tym samym hasłem, którym zaszyfrowano konfigurację panelu.");});
 const snapshot=await assembleSnapshot(config,process.env);
 const enc=await encryptSnapshot(snapshot,password);
 await mkdir("dist",{recursive:true});
 for(const name of ["index.html","panel.js","style.css"])await copyFile("automation/"+name,"dist/"+name);
 await copyFile("config.enc.json","dist/config.enc.json");
 await writeFile("dist/stats.enc.json",JSON.stringify(enc));
 await writeFile("dist/.nojekyll","");
 console.log("Zaszyfrowano raport dla "+Object.keys(snapshot.reports).length+" kont; pliki nie zawierają tokenów.");
}
