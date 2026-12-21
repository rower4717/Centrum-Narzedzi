import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const root=new URL('./mp3/',import.meta.url);
test('MP3: kodowanie do stereo ze zgodną liczbą próbek, pauza 0 lub 2 s',async()=>{
 let response;
 const ctx=vm.createContext({Blob,console,self:{postMessage(m){response=m;}}});
 ctx.importScripts=p=>vm.runInContext(fs.readFileSync(new URL(p,root),'utf8'),ctx);
 vm.runInContext(fs.readFileSync(new URL('encoder.worker.js',root),'utf8'),ctx);
 let id=0;
 function send(type,data={}){response=null;ctx.self.onmessage({data:{id:++id,type,...data}});assert.equal(response.id,id);assert(!response.error,response.error);return response;}
 function sine(n,f){let a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=.25*Math.sin(2*Math.PI*f*i/44100);return a;}
 for(const gap of [0,2]){
  send('start',{bitrate:192});const a=sine(66150,440),b=sine(55125,880);
  send('pcm',{left:a.slice(0,55296),right:null});send('pcm',{left:a.slice(55296),right:null});
  if(gap)send('silence',{samples:44100*gap});
  send('pcm',{left:b,right:b});const res=send('finish');
  assert.equal(res.frames,121275+44100*gap);assert(res.blob.size>1000);
  const bytes=new Uint8Array(await res.blob.arrayBuffer());assert.equal(bytes[0],255);assert.equal(bytes[1]&224,224);
 }
});
