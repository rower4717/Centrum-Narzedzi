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
 if(!token){out.notes.push("Bez tokenu: tylko projekty publiczne. Limity prywatne niedostępne.");return out;}
 try{
  const queue=repos.filter(r=>r.private).map(r=>r.full_name);let bytes=0;
  async function worker(){while(queue.length){const repo=queue.shift(),items=await paginate("/repos/"+repo+"/actions/artifacts",token,"artifacts",fetcher);bytes+=items.filter(a=>!a.expired).reduce((n,a)=>n+Number(a.size_in_bytes),0);}}
  await Promise.all(Array.from({length:Math.min(4,queue.length)},worker));
  out.artifacts=formatBytes(bytes)+(limits.artifact?" / "+formatBytes(limits.artifact):"");if(limits.artifact)out.remaining=formatBytes(Math.max(0,limits.artifact-bytes));
 }catch(e){out.notes.push("Artefakty: niepełny dostęp do Actions.");}
 try{
  const date=new Date(),{usageItems:items}=await api("/users/"+encodeURIComponent(login)+"/settings/billing/usage/summary?year="+date.getUTCFullYear()+"&month="+(date.getUTCMonth()+1),token,fetcher);
  if(!Array.isArray(items))throw Error("Brak raportu rozliczeń.");
  const compute=items.filter(i=>i.product.toLowerCase().includes("actions")&&["minute","minutes"].includes(i.unitType.toLowerCase()));
  if(limits.compute&&(compute.length||!items.some(i=>i.product.toLowerCase().includes("actions"))))out.compute=Math.max(0,limits.compute-compute.reduce((n,i)=>n+Number(i.grossAmount),0)).toFixed(2)+" USD";
  const lfs=items.filter(i=>(i.product+" "+i.sku).toLowerCase().replace("large file storage","lfs").includes("lfs")&&i.sku.toLowerCase().includes("storage"));
  const units={};for(const item of lfs)units[item.unitType]=(units[item.unitType]||0)+Number(item.grossQuantity);
  if(lfs.length)out.lfs=Object.entries(units).map(([u,v])=>v.toFixed(2)+" "+u).join(" / ");
  if(limits.lfs&&Object.keys(units).length===1){const[u,v]=Object.entries(units)[0];if(["gb-month","gb-months","gigabyte-month","gigabyte-months"].includes(u.toLowerCase().replaceAll(" ","")))out.lfsRemaining=Math.max(0,limits.lfs-v).toFixed(2)+" GB-mies.";}
 }catch(e){out.notes.push("Rozliczenia: wymagany dostęp Plan: read i obsługiwany raport billing.");}
 return out;
}
function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
function addLink(name,url,cls){const node=el("a",cls,name),parsed=new URL(url);if(!["http:","https:"].includes(parsed.protocol)||parsed.username||parsed.password)throw Error("Nieprawidłowy adres.");node.href=parsed.href;node.target="_blank";node.rel="noopener noreferrer";return node;}
function metric(parent,label,value){const d=el("div");d.append(el("small",null,label),el("strong",null,value));parent.append(d);}
function accountCard(account,sessionID,isCurrent){
 const login=account.login;if(!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(login))return null;
 let token="",generation=0,timer=null;
 const card=el("article","card account"),head=el("div","account-head"),body=el("div","metrics"),notes=el("div"),controls=el("div","controls");
 head.append(addLink(login,"https://github.com/"+login),el("span","tag","GitHub"));
 const plan=el("select");plan.setAttribute("aria-label","Plan GitHub");for(const[v,x]of Object.entries(plans)){const o=el("option",null,x.label);o.value=v;plan.append(o);}plan.value=account.plan in plans?account.plan:"unknown";
 const input=el("input");input.type="password";input.placeholder="Token GitHub (tylko odczyt)";input.autocomplete="off";input.setAttribute("aria-label","Token GitHub "+login);
 const refresh=el("button","quiet","Odśwież"),reset=el("button","quiet","Usuń token");refresh.type=reset.type="button";
 const foot=el("div","account-foot");foot.append(addLink("Rozliczenia GitHub ↗","https://github.com/settings/billing"));controls.append(plan,input,refresh,reset);card.append(head,body,notes,controls,foot);
 async function update(){const current=++generation;refresh.disabled=true;refresh.textContent="Pobieranie…";notes.replaceChildren();const report=await getReport(login,plan.value,token);
  if(!isCurrent(sessionID)||current!==generation)return;body.replaceChildren();
  metric(body,"Repozytoria · "+report.scope,report.repo);metric(body,"Artefakty prywatne",report.artifacts);metric(body,"Szac. zapas na artefakty",report.remaining);metric(body,"Szac. saldo kompilacji",report.compute);metric(body,"Git LFS · użycie",report.lfs);metric(body,"Git LFS · pozostało",report.lfsRemaining);
  for(const note of report.notes)notes.append(el("p","warning",note));refresh.disabled=false;refresh.textContent="Odśwież";clearTimeout(timer);timer=setTimeout(()=>{if(isCurrent(sessionID))update();},900000);
 }
 refresh.addEventListener("click",()=>{if(input.value){token=input.value.trim();input.value="";}update();});reset.addEventListener("click",()=>{token="";input.value="";update();});plan.addEventListener("change",update);update();
 return{card,dispose:()=>{token="";input.value="";generation++;clearTimeout(timer);}};
}
if(typeof document!=="undefined"){
 const lockscreen=document.querySelector("#lockscreen"),dash=document.querySelector("#dashboard"),form=document.querySelector("#unlock"),password=document.querySelector("#password"),error=document.querySelector("#login-error");let sessionID=0,disposers=[];
 const lock=()=>{sessionID++;disposers.forEach(d=>d());disposers=[];dash.hidden=true;lockscreen.hidden=false;document.querySelector("#accounts").replaceChildren();document.querySelector("#projects").replaceChildren();document.querySelector("#edit").removeAttribute("href");password.value="";error.textContent="";password.focus();};
 document.querySelector("#lock").addEventListener("click",lock);
 form.addEventListener("submit",async event=>{event.preventDefault();const button=form.querySelector("button");button.disabled=true;error.textContent="";
  try{const response=await fetch("./config.enc.json",{cache:"no-store"});if(!response.ok)throw Error("Brak konfiguracji.");const config=await unlockConfig(await response.json(),password.value);password.value="";
   const id=++sessionID,accounts=document.querySelector("#accounts"),projects=document.querySelector("#projects");accounts.replaceChildren();projects.replaceChildren();
   for(const account of config.accounts){const x=accountCard(account,id,val=>val===sessionID);if(x){accounts.append(x.card);disposers.push(x.dispose);}}
   const groups=new Map();for(const p of config.links){const group=p.category||"Pozostałe";if(!groups.has(group))groups.set(group,[]);groups.get(group).push(p);}
   for(const[group,entries]of groups){const list=el("div","linklist");for(const p of entries){const row=el("article","project"),a=addLink(p.name,p.url,"project-button");a.append(el("span",null,"↗"));row.append(a,el("p",null,p.description));list.append(row);}projects.append(el("h3",null,group),list);}
   const edit=document.querySelector("#edit");if(config.editUrl){const url=new URL(config.editUrl);if(url.protocol==="https:"&&url.hostname==="github.com"){edit.href=url.href;edit.hidden=false;}else edit.hidden=true;}else edit.hidden=true;lockscreen.hidden=true;dash.hidden=false;
  }catch(e){lock();error.textContent="Nie udało się odblokować. Sprawdź hasło i publikację panelu.";}finally{button.disabled=false;}
 });
}
