importScripts("vendor/lame.min.js");
let encoder, blocks, frames;
const RATE=44100, BLOCK=1152;
function encoded(data){if(data.length)blocks.push(new Uint8Array(data));}
function int16(float){const out=new Int16Array(float.length);for(let i=0;i<float.length;i++){const v=Math.max(-1,Math.min(1,float[i]));out[i]=v<0?v*32768:v*32767;}return out;}
function encode(l,r){for(let i=0;i<l.length;i+=BLOCK){encoded(encoder.encodeBuffer(l.subarray(i,i+BLOCK),r.subarray(i,i+BLOCK)));}frames+=l.length;}
self.onmessage=({data:m})=>{try{
 switch(m.type){
  case "start":if(![128,192,256,320].includes(m.bitrate))throw Error("Nieprawidłowa jakość.");encoder=new lamejs.Mp3Encoder(2,RATE,m.bitrate);blocks=[];frames=0;break;
  case "pcm":{const l=int16(m.left),r=m.right?int16(m.right):l;encode(l,r);break;}
  case "silence":{const total=m.samples;if(!Number.isInteger(total)||total<0||total>RATE*60)throw Error("Nieprawidłowa pauza.");const zero=new Int16Array(BLOCK);for(let n=total;n>0;n-=BLOCK){const part=zero.subarray(0,Math.min(n,BLOCK));encode(part,part);}break;}
  case "finish":{encoded(encoder.flush());const blob=new Blob(blocks,{type:"audio/mpeg"});self.postMessage({id:m.id,blob,frames});encoder=null;blocks=null;return;}
  default:throw Error("Nieznana operacja.");
 }
 self.postMessage({id:m.id,frames});
}catch(e){self.postMessage({id:m.id,error:e.message||String(e)});}};
