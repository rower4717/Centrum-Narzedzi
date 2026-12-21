const API="https://api.github.com";
const plans={unknown:{label:"Nieustalony"},free:{label:"Free",artifact:500000000,compute:12,lfs:10},pro:{label:"Pro",artifact:1000000000,compute:18,lfs:10}};
const b64=v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0));
export async function unlockConfig(bundle,password){
 if(bundle.version!==1||bundle.kdf!=="PBKDF2-SHA256"||bundle.iterations!==600000)throw Error("Nieobsługiwany format.");
 const secret=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveKey"]);
 const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt:b64(bundle.salt),iterations:bundle.iterations,hash:"SHA-256"},secret,{name:"AES-GCM",length:256},false,["decrypt"]);
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:b64(bundle.iv)},key,b64(bundle.data))));
}
export function formatBytes(n){if(n==null)return"—";for(const [u,d]of[["GB",1e9],["MB",1e6],["kB",1e3]])if(n>=d)return(n/d).toFixed(2)+" "+u;return n+" B";}
export async function api(path,token="",fetcher=fetch){
 if(!path.startsWith("/")||path.startsWith("//"))throw Error("Nieprawidłowa ścieżka API.");
 const headers={Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2026-03-10"};if(token)headers.Authorization="Bearer "+token;
 const response=await fetcher(API+path,{headers,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error("GitHub API: HTTP "+response.status);return response.json();
}
export async function paginate(path,token,field,fetcher=fetch){
 let out=[];for(let page=1;page<=100;page++){const data=await api(path+(path.includes("?")?"&":"?")+"per_page=100&page="+page,token,fetcher);const items=field?data[field]:data;if(!Array.isArray(items))throw Error("Nieprawidłowy raport GitHub.");out.push(...items);if(items.length<100)return out;}throw Error("Przekroczono limit stronicowania.");
}
export async function getReport(login,plan,token="",fetcher=fetch){
 const limits=plans[plan]||plans.unknown;
 const out={repo:"—",artifacts:"—",remaining:"—",compute:"—",lfs:"—",lfsRemaining:"—",notes:[],scope:token?"Token":"Publiczne"};let repos;
 try{
  if(token){const me=await api("/user",token,fetcher);if(me.login.toLowerCase()!==login.toLowerCase())throw Error("Token należy do innego konta.");
   repos=(await paginate("/user/repos?affiliation=owner&visibility=all",token,null,fetcher)).filter(r=>r.owner.login.toLowerCase()===login.toLowerCase());out.scope="Widoczne dla tokenu";
  }else repos=await paginate("/users/"+encodeURIComponent(login)+"/repos","",null,fetcher);
  out.repo=repos.length+" · "+formatBytes(repos.reduce((n,r)=>n+Number(r.size||0)*1024,0));
 }catch(e){out.notes.push(e.message);return out;}
 if(!token){out.notes.push("Brak skonfigurowanego sekretu konta: dostępne tylko projekty publiczne.");return out;}
 try{
  const queue=repos.filter(r=>r.private).map(r=>r.full_name);let bytes=0;
  async function worker(){while(queue.length){const repo=queue.shift(),items=await paginate("/repos/"+repo+"/actions/artifacts",token,"artifacts",fetcher);bytes+=items.filter(a=>!a.expired).reduce((n,a)=>n+Number(a.size_in_bytes),0);}}
  await Promise.all(Array.from({length:Math.min(4,queue.length)},worker));
  out.artifactBytes=bytes;out.artifacts=formatBytes(bytes)+(limits.artifact?" / "+formatBytes(limits.artifact):"");if(limits.artifact)out.remaining=formatBytes(Math.max(0,limits.artifact-bytes));
 }catch(e){out.notes.push("Artefakty: niepełny dostęp do Actions.");}
 try{
  const date=new Date(),{usageItems:items}=await api("/users/"+encodeURIComponent(login)+"/settings/billing/usage/summary?year="+date.getUTCFullYear()+"&month="+(date.getUTCMonth()+1),token,fetcher);
  if(!Array.isArray(items))throw Error("Brak raportu rozliczeń.");
  const compute=items.filter(i=>i.product.toLowerCase().includes("actions")&&["minute","minutes"].includes(i.unitType.toLowerCase()));
  if(compute.length||!items.some(i=>i.product.toLowerCase().includes("actions"))){out.computeGross=compute.reduce((n,i)=>n+Number(i.grossAmount),0);if(limits.compute)out.compute=Math.max(0,limits.compute-out.computeGross).toFixed(2)+" USD";}
  const lfs=items.filter(i=>(i.product+" "+i.sku).toLowerCase().replace("large file storage","lfs").includes("lfs")&&i.sku.toLowerCase().includes("storage"));
  const units={};for(const item of lfs)units[item.unitType]=(units[item.unitType]||0)+Number(item.grossQuantity);
  if(lfs.length)out.lfs=Object.entries(units).map(([u,v])=>v.toFixed(2)+" "+u).join(" / ");
  if(Object.keys(units).length===1){const[u,v]=Object.entries(units)[0];if(["gb-month","gb-months","gigabyte-month","gigabyte-months"].includes(u.toLowerCase().replaceAll(" ",""))){out.lfsStorage=v;if(limits.lfs)out.lfsRemaining=Math.max(0,limits.lfs-v).toFixed(2)+" GB-mies.";}}
 }catch(e){out.notes.push("Rozliczenia: wymagany dostęp Plan: read i obsługiwany raport billing.");}
 return out;
}
