"use strict";
const $=id=>document.getElementById(id);
const RATE=44100, CHUNK=1152*48;
let tracks=[],nextTrack=1,dragId=null,job=null,resultUrl=null;
const controls=["files","drop","clear","pause","quality","filename","merge"];
const seconds=n=>{if(!Number.isFinite(n))return "—";const s=Math.round(n),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return (h?h+":"+String(m).padStart(2,"0"):m)+":"+String(s%60).padStart(2,"0");};
const size=n=>n>=1e6?(n/1e6).toFixed(2)+" MB":(n/1000).toFixed(0)+" kB";
function getPause(){const n=$("pause").valueAsNumber;return Number.isFinite(n)&&n>=0&&n<=60?n:null;}
function setError(id,msg=""){const e=$(id);e.textContent=msg;e.hidden=!msg;}
function discardResult(){if(resultUrl)URL.revokeObjectURL(resultUrl);resultUrl=null;$("download").removeAttribute("href");$("result").hidden=true;}
function updateSummary(){
 const all=tracks.length&&tracks.every(t=>Number.isFinite(t.duration)),t=all?tracks.reduce((n,x)=>n+x.duration,0):NaN,p=getPause(),gap=p===null?NaN:Math.max(0,tracks.length-1)*p;
 $("track-time").textContent=seconds(t);$("pause-time").textContent=seconds(gap);$("total-time").textContent=seconds(t+gap);
 $("merge").disabled=!!job||tracks.length<2||p===null;
 $("count").textContent=tracks.length===1?"1 plik":tracks.length+" plików";
 $("empty").hidden=tracks.length!==0;$("clear").disabled=!!job||!tracks.length;
 for(const b of $("presets").querySelectorAll("button")){b.classList.toggle("selected",p===Number(b.dataset.pause));b.disabled=!!job;}
}
function button(label,title,action,disabled=false,remove=false){const b=document.createElement("button");b.type="button";b.className="icon-btn"+(remove?" remove":"");b.textContent=label;b.title=title;b.setAttribute("aria-label",title);b.disabled=disabled||!!job;b.addEventListener("click",action);return b;}
function rearrange(from,to){if(job||from===to||from<0||to<0||from>=tracks.length||to>=tracks.length)return;const [t]=tracks.splice(from,1);tracks.splice(to,0,t);discardResult();render();}
function render(){
 $("list").replaceChildren();
 tracks.forEach((t,i)=>{
  const row=document.createElement("li");row.className="track";row.draggable=!job;
  const no=document.createElement("span");no.className="track-no";no.textContent=i+1;
  const name=document.createElement("div");name.className="track-name";name.textContent=t.file.name;
  const meta=document.createElement("small");meta.textContent=(Number.isFinite(t.duration)?seconds(t.duration)+" · ":"")+size(t.file.size);name.append(meta);
  const actions=document.createElement("div");actions.className="track-actions";
  actions.append(button("↑","Przesuń w górę: "+t.file.name,()=>rearrange(i,i-1),i===0),button("↓","Przesuń w dół: "+t.file.name,()=>rearrange(i,i+1),i===tracks.length-1),button("×","Usuń: "+t.file.name,()=>{tracks=tracks.filter(x=>x.id!==t.id);discardResult();render();},false,true));
  row.append(no,name,actions);$("list").append(row);
  row.addEventListener("dragstart",e=>{if(job){e.preventDefault();return;}dragId=t.id;e.dataTransfer.setData("text/plain",String(t.id));e.dataTransfer.effectAllowed="move";row.classList.add("dragging");});
  row.addEventListener("dragover",e=>{if(dragId!==null&&dragId!==t.id&&!job){e.preventDefault();e.dataTransfer.dropEffect="move";row.classList.add("drag-over");}});
  row.addEventListener("dragleave",()=>row.classList.remove("drag-over"));
  row.addEventListener("drop",e=>{if(dragId!==null){e.preventDefault();rearrange(tracks.findIndex(x=>x.id===dragId),i);dragId=null;}});
  row.addEventListener("dragend",()=>{dragId=null;document.querySelectorAll(".track").forEach(x=>x.classList.remove("dragging","drag-over"));});
 });
 updateSummary();
}
function duration(t){
 const a=new Audio(),url=URL.createObjectURL(t.file);let timer;
 const done=()=>{clearTimeout(timer);a.onloadedmetadata=a.onerror=null;a.removeAttribute("src");a.load();URL.revokeObjectURL(url);if(tracks.includes(t)&&!job)render();};
 a.onloadedmetadata=()=>{if(Number.isFinite(a.duration))t.duration=a.duration;done();};a.onerror=done;timer=setTimeout(done,15000);a.preload="metadata";a.src=url;
}
function addFiles(files){if(job)return;setError("list-error");let rejected=0;for(const f of files){if(!/\.mp3$/i.test(f.name)||!f.size){rejected++;continue;}const t={id:nextTrack++,file:f,duration:NaN};tracks.push(t);duration(t);}if(rejected)setError("list-error","Pominięto pliki, które nie są nagraniami MP3 lub są puste.");discardResult();render();}
$("drop").addEventListener("click",()=>$("files").click());
$("files").addEventListener("change",()=>{addFiles($("files").files);$("files").value="";});
$("drop").addEventListener("dragover",e=>{e.preventDefault();if(!job)$("drop").classList.add("over");});
$("drop").addEventListener("dragleave",()=>$("drop").classList.remove("over"));
$("drop").addEventListener("drop",e=>{e.preventDefault();$("drop").classList.remove("over");addFiles(e.dataTransfer.files);});
document.addEventListener("dragover",e=>{if(Array.from(e.dataTransfer.types).includes("Files"))e.preventDefault();});
document.addEventListener("drop",e=>{if(Array.from(e.dataTransfer.types).includes("Files"))e.preventDefault();});
$("clear").addEventListener("click",()=>{tracks=[];discardResult();setError("list-error");render();});
$("pause").addEventListener("input",()=>{discardResult();updateSummary();});
$("presets").addEventListener("click",e=>{if(e.target.dataset.pause!==undefined){$("pause").value=e.target.dataset.pause;discardResult();updateSummary();}});
$("quality").addEventListener("change",discardResult);$("filename").addEventListener("input",discardResult);
function filename(){const s=$("filename").value.trim().replace(/\.mp3$/i,"").replace(/[<>:"/\\|?*\x00-\x1f]/g,"_").replace(/[. ]+$/g,"");return(s||"polaczone-utwory")+".mp3";}
function showProgress(i,text){const value=Math.max(0,Math.min(.99,i));$("progress").value=value;$("percent").textContent=Math.floor(value*100)+"%";$("status").textContent=text;}
function createJob(){
 const worker=new Worker("encoder.worker.js");let id=0,pending=null;
 const j={worker,aborted:false,send(type,data={},transfer=[]){if(j.aborted)return Promise.reject(Error("Anulowano"));return new Promise((resolve,reject)=>{pending={id:++id,resolve,reject};try{worker.postMessage({id,type,...data},transfer);}catch(e){pending=null;reject(e);}});},abort(){j.aborted=true;worker.terminate();if(pending){pending.reject(Error("Anulowano"));pending=null;}}};
 worker.onmessage=({data})=>{if(pending&&data.id===pending.id){const p=pending;pending=null;data.error?p.reject(Error(data.error)):p.resolve(data);}};
 worker.onerror=e=>{if(pending){pending.reject(Error(e.message||"Nie udało się uruchomić kodera."));pending=null;}};
 return j;
}
function toggleBusy(busy){for(const id of controls)$(id).disabled=busy;$("progress-box").hidden=!busy;render();}
$("cancel").addEventListener("click",()=>{if(job){job.abort();$("status").textContent="Anulowanie…";$("cancel").disabled=true;}});
$("merge").addEventListener("click",async()=>{
 if(job||tracks.length<2)return;const p=getPause();if(p===null)return;
 discardResult();setError("error");
 const list=[...tracks],bitrate=Number($("quality").value),name=filename(),gap=Math.round(p*RATE);
 let ctx,j,activeTrack="";
 try{
  ctx=new OfflineAudioContext(2,1,RATE);j=createJob();job=j;$("cancel").disabled=false;toggleBusy(true);showProgress(0,"Uruchamianie kodera…");
  await j.send("start",{bitrate});
  const known=list.every(t=>Number.isFinite(t.duration)),estimate=known?list.reduce((s,t)=>s+t.duration*RATE,0)+gap*(list.length-1):0;let complete=0;
  for(let i=0;i<list.length;i++){
   if(j.aborted)throw Error("Anulowano");activeTrack=list[i].file.name;
   showProgress(estimate?complete/estimate:i/list.length,"Odczyt "+(i+1)+"/"+list.length+" · "+activeTrack);
   let audio;try{audio=await ctx.decodeAudioData(await list[i].file.arrayBuffer());}catch{throw Error("Nie można odczytać MP3: "+activeTrack);}
   if(j.aborted)throw Error("Anulowano");if(!audio.length)throw Error("Puste nagranie: "+activeTrack);
   list[i].duration=audio.duration;const left=audio.getChannelData(0),right=audio.numberOfChannels>1?audio.getChannelData(1):null;
   for(let pos=0;pos<audio.length;pos+=CHUNK){
    if(j.aborted)throw Error("Anulowano");
    const l=left.slice(pos,pos+CHUNK),r=right?right.slice(pos,pos+CHUNK):null;
    await j.send("pcm",{left:l,right:r},r?[l.buffer,r.buffer]:[l.buffer]);
    complete+=l.length||Math.min(CHUNK,audio.length-pos);
    showProgress(estimate?complete/estimate:(i+Math.min(1,(pos+CHUNK)/audio.length))/list.length,"Kodowanie "+(i+1)+"/"+list.length+" · "+activeTrack);
   }
   if(i<list.length-1&&gap){await j.send("silence",{samples:gap});complete+=gap;}
  }
  showProgress(.99,"Zapisywanie pliku…");
  const res=await j.send("finish");if(j.aborted)throw Error("Anulowano");
  if(!res.blob?.size)throw Error("Koder nie zwrócił pliku.");
  resultUrl=URL.createObjectURL(res.blob);$("download").href=resultUrl;$("download").download=name;$("result-info").textContent=name+" · "+seconds(res.frames/RATE)+" · "+size(res.blob.size);$("result").hidden=false;
 }catch(e){if(!j?.aborted)setError("error",e.message||"Nie udało się połączyć nagrań.");}
 finally{j?.worker.terminate();job=null;toggleBusy(false);}
});
render();
