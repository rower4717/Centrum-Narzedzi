
const plans={unknown:{label:"Nieustalony"},free:{label:"Free",artifact:500000000,compute:12,lfs:10},pro:{label:"Pro",artifact:1000000000,compute:18,lfs:10}};
const b64=v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0));
export async function unlockConfig(bundle,password){
 if(bundle.version!==1||bundle.kdf!=="PBKDF2-SHA256"||bundle.iterations!==600000)throw Error("Nieobsługiwany format.");
 const secret=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveKey"]);
 const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt:b64(bundle.salt),iterations:bundle.iterations,hash:"SHA-256"},secret,{name:"AES-GCM",length:256},false,["decrypt"]);
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:b64(bundle.iv)},key,b64(bundle.data))));
}
export async function decryptSnapshot(bundle,config) {
 if(bundle.version!==2||bundle.algorithm!=="RSA-OAEP-AES-256-GCM"||bundle.keyId!==config.statsKeyId)throw Error("Raport został zaszyfrowany innym kluczem.");
 const priv=await crypto.subtle.importKey("pkcs8",b64(config.statsPrivateKey),{name:"RSA-OAEP",hash:"SHA-256"},false,["decrypt"]);
 const raw=await crypto.subtle.decrypt({name:"RSA-OAEP"},priv,b64(bundle.wrapped));
 const key=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"]);
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:b64(bundle.iv)},key,b64(bundle.data))));
}
function formatBytes(n){if(n==null)return"—";for(const [u,d]of[["GB",1e9],["MB",1e6],["kB",1e3]])if(n>=d)return(n/d).toFixed(2)+" "+u;return n+" B";}
function el(tag,cls,text){const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;}
function addLink(name,url,cls){const node=el("a",cls,name),parsed=new URL(url);if(!["http:","https:"].includes(parsed.protocol)||parsed.username||parsed.password)throw Error("Nieprawidłowy adres.");node.href=parsed.href;node.target="_blank";node.rel="noopener noreferrer";return node;}
function metric(parent,label,value){const d=el("div");d.append(el("small",null,label),el("strong",null,value));parent.append(d);}
function accountCard(account,entry){
 const login=account.login;if(!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/.test(login))return null;
 const card=el("article","card account"),head=el("div","account-head"),body=el("div","metrics"),notes=el("div"),controls=el("div","controls"),report=entry?.report||{};
 head.append(addLink(login,"https://github.com/"+login),el("span","tag","GitHub"));
 const plan=el("select");plan.setAttribute("aria-label","Plan GitHub "+login);for(const[v,x]of Object.entries(plans)){const o=el("option",null,x.label);o.value=v;plan.append(o);}const selected=entry?.plan||account.plan;plan.value=selected in plans?selected:"unknown";
 const foot=el("div","account-foot");foot.append(addLink("Rozliczenia GitHub ↗","https://github.com/settings/billing"));controls.append(plan);card.append(head,body,notes,controls,foot);
 function render(){
  const limit=plans[plan.value]||plans.unknown;
  body.replaceChildren();metric(body,"Repozytoria · "+(report.scope||"niezsynchronizowane"),report.repo||"—");
  metric(body,"Artefakty prywatne",report.artifactBytes==null?"—":formatBytes(report.artifactBytes)+(limit.artifact?" / "+formatBytes(limit.artifact):""));
  metric(body,"Szac. zapas na artefakty",report.artifactBytes==null||!limit.artifact?"—":formatBytes(Math.max(0,limit.artifact-report.artifactBytes)));
  metric(body,"Szac. saldo kompilacji",report.computeGross==null||!limit.compute?"—":Math.max(0,limit.compute-report.computeGross).toFixed(2)+" USD");
  metric(body,"Git LFS · użycie",report.lfs||"—");
  metric(body,"Git LFS · pozostało",report.lfsStorage==null||!limit.lfs?"—":Math.max(0,limit.lfs-report.lfsStorage).toFixed(2)+" GB-mies.");
  notes.replaceChildren();for(const note of report.notes||[])notes.append(el("p","warning",note));
  if(!entry)notes.append(el("p","warning","Oczekuje na pierwszą synchronizację GitHub."));
 }
 plan.addEventListener("change",render);render();return card;
}
if(typeof document!=="undefined"){
 const lockscreen=document.querySelector("#lockscreen"),dash=document.querySelector("#dashboard"),form=document.querySelector("#unlock"),password=document.querySelector("#password"),error=document.querySelector("#login-error");
 const lock=()=>{dash.hidden=true;lockscreen.hidden=false;document.querySelector("#accounts").replaceChildren();document.querySelector("#projects").replaceChildren();document.querySelector("#updated").textContent="";document.querySelector("#edit").removeAttribute("href");password.value="";error.textContent="";password.focus();};
 document.querySelector("#lock").addEventListener("click",lock);
 form.addEventListener("submit",async event=>{event.preventDefault();const button=form.querySelector("button");button.disabled=true;error.textContent="";
  try{const response=await fetch("./config.enc.json",{cache:"no-store"});if(!response.ok)throw Error("Brak konfiguracji.");const config=await unlockConfig(await response.json(),password.value);
   let stats=null;try{const r=await fetch("./stats.enc.json",{cache:"no-store"});if(r.ok)stats=await decryptSnapshot(await r.json(),config);}catch{}password.value="";
   const accounts=document.querySelector("#accounts"),projects=document.querySelector("#projects");accounts.replaceChildren();projects.replaceChildren();
   document.querySelector("#updated").textContent=stats?.updated?"Ostatnia synchronizacja: "+new Date(stats.updated).toLocaleString("pl-PL",{timeZone:"Europe/Warsaw"})+" · automatycznie co 3 godziny":"Oczekuje na pierwszą synchronizację.";
   for(const account of config.accounts){const x=accountCard(account,stats?.reports?.[account.login]);if(x)accounts.append(x);}
   const builtin={name:"Łączenie MP3",description:"Połącz utwory MP3 w dowolnej kolejności z regulowaną pauzą.",url:new URL("./mp3/",document.baseURI).href,category:"Narzędzia"};
   const groups=new Map();for(const p of [...config.links,builtin]){const group=p.category||"Pozostałe";if(!groups.has(group))groups.set(group,[]);groups.get(group).push(p);}
   for(const[group,entries]of groups){const list=el("div","linklist");for(const p of entries){const row=el("article","project"),a=addLink(p.name,p.url,"project-button");a.append(el("span",null,"↗"));row.append(a,el("p",null,p.description));list.append(row);}projects.append(el("h3",null,group),list);}
   const edit=document.querySelector("#edit");if(config.editUrl){const url=new URL(config.editUrl);if(url.protocol==="https:"&&url.hostname==="github.com"){edit.href=url.href;edit.hidden=false;}else edit.hidden=true;}else edit.hidden=true;lockscreen.hidden=true;dash.hidden=false;
  }catch(e){lock();error.textContent="Nie udało się odblokować. Sprawdź hasło i publikację panelu.";}finally{button.disabled=false;}
 });
}
