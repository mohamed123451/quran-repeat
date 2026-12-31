'use strict';
// Join complete MPEG Layer III frames, without decoding or changing the recitation.
// Per-file ID3 and seek/duration headers must not be embedded in the joined stream.
const ContinuousAudio=(()=>{
  const rates=[44100,48000,32000], br1=[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],br2=[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
  function header(b,p){
    if(p+4>b.length||b[p]!==255||(b[p+1]&224)!==224)return null;
    const v=(b[p+1]>>3)&3,layer=(b[p+1]>>1)&3,br=b[p+2]>>4,sr=(b[p+2]>>2)&3;
    if(v===1||layer!==1||br===0||br===15||sr===3)return null;
    const rate=rates[sr]/(v===3?1:v===2?2:4),bitrate=(v===3?br1:br2)[br],samples=v===3?1152:576;
    const size=Math.floor((v===3?144000:72000)*bitrate/rate)+((b[p+2]>>1)&1);
    return {size,rate,samples,version:v,mono:(b[p+3]>>6)===3,crc:(b[p+1]&1)===0};
  }
  const tag=(b,p,s)=>[...s].every((c,i)=>b[p+i]===c.charCodeAt(0));
  function parse(input){
    const b=new Uint8Array(input);let p=0,stop=b.length;
    if(tag(b,0,'ID3')&&b.length>=10){const n=(b[6]<<21)|(b[7]<<14)|(b[8]<<7)|b[9];p=10+n+((b[5]&16)?10:0);}
    if(stop>=128&&tag(b,stop-128,'TAG'))stop-=128;
    // APE tags and zero padding may follow the audio stream. Do not include them.
    let first=null,begin=p,finish=p,frames=0,samples=0;
    while(p+4<=stop){
      const h=header(b,p);if(!h||p+h.size>stop)break;
      if(first&&(h.rate!==first.rate||h.version!==first.version||h.mono!==first.mono))throw Error('Incompatible MP3 frames');
      if(!first)first=h;
      const side=h.version===3?(h.mono?17:32):(h.mono?9:17),xing=p+4+(h.crc?2:0)+side;
      const metadata=frames===0&&(tag(b,xing,'Xing')||tag(b,xing,'Info')||tag(b,p+36,'VBRI'));
      if(metadata){begin=p+h.size;}else{samples+=h.samples;finish=p+h.size;}
      frames++;p+=h.size;
    }
    if(!first||!samples||finish<=begin)throw Error('No complete MP3 audio');
    if(p<stop&&!tag(b,p,'APETAGEX')&&!tag(b,p,'ID3')&&!b.subarray(p,stop).every(x=>x===0))throw Error('Unexpected MP3 bytes');
    return {bytes:b.subarray(begin,finish),duration:samples/first.rate,format:`${first.version}/${first.rate}/${first.mono}`};
  }
  function repeated(blob,n){return new Blob(Array(n).fill(blob),{type:'audio/mpeg'});}
  function assemble(tracks,{each=false,count=Infinity,firstIndex=0}={}){
    if(!tracks.length)throw Error('No tracks');
    if(tracks.some(t=>t.format!==tracks[0].format))throw Error('Incompatible MP3 files');
    const finite=Number.isFinite(count),n=finite?Math.max(1,Math.floor(count)):1;
    const totalBytes=tracks.reduce((sum,t)=>sum+t.bytes.byteLength,0)*n;
    // Avoid building an unreasonably large media object on a phone.
    if(totalBytes>200*1024*1024)throw Error('Session too large');
    const base=tracks.map(t=>new Blob([t.bytes],{type:'audio/mpeg'}));
    const offsets=[0];for(const t of tracks)offsets.push(offsets.at(-1)+t.duration*(each?n:1));
    const cycle=offsets.at(-1),blob=each?new Blob(base.map(b=>repeated(b,n)),{type:'audio/mpeg'}):repeated(new Blob(base,{type:'audio/mpeg'}),n);
    function at(time){
      const max=each?cycle:cycle*n;
      let t=Math.max(0,Math.min(time,Math.max(0,max-0.000001)));
      const iteration=each?1:Math.min(n,Math.floor(t/cycle)+1);
      if(!each)t-=cycle*(iteration-1);
      let lo=0,hi=tracks.length-1;while(lo<hi){let mid=(lo+hi+1)>>1;if(offsets[mid]<=t)lo=mid;else hi=mid-1;}
      return {index:firstIndex+lo,iteration:each?Math.min(n,Math.floor((t-offsets[lo])/tracks[lo].duration)+1):iteration};
    }
    function seek(index,iteration=1){const i=index-firstIndex;if(i<0||i>=tracks.length)return null;return offsets[i]+(each?tracks[i].duration*(Math.max(1,Math.min(n,iteration))-1):cycle*(Math.max(1,Math.min(n,iteration))-1));}
    return {blob,at,seek,duration:each?cycle:cycle*n,loop:!finite,firstIndex,lastIndex:firstIndex+tracks.length-1};
  }
  return {parse,assemble,header};
})();
if(typeof module!=='undefined')module.exports=ContinuousAudio;
