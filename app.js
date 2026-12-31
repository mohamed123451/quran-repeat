'use strict';
const names='الفاتحة|البقرة|آل عمران|النساء|المائدة|الأنعام|الأعراف|الأنفال|التوبة|يونس|هود|يوسف|الرعد|إبراهيم|الحجر|النحل|الإسراء|الكهف|مريم|طه|الأنبياء|الحج|المؤمنون|النور|الفرقان|الشعراء|النمل|القصص|العنكبوت|الروم|لقمان|السجدة|الأحزاب|سبأ|فاطر|يس|الصافات|ص|الزمر|غافر|فصلت|الشورى|الزخرف|الدخان|الجاثية|الأحقاف|محمد|الفتح|الحجرات|ق|الذاريات|الطور|النجم|القمر|الرحمن|الواقعة|الحديد|المجادلة|الحشر|الممتحنة|الصف|الجمعة|المنافقون|التغابن|الطلاق|التحريم|الملك|القلم|الحاقة|المعارج|نوح|الجن|المزمل|المدثر|القيامة|الإنسان|المرسلات|النبأ|النازعات|عبس|التكوير|الانفطار|المطففين|الانشقاق|البروج|الطارق|الأعلى|الغاشية|الفجر|البلد|الشمس|الليل|الضحى|الشرح|التين|العلق|القدر|البينة|الزلزلة|العاديات|القارعة|التكاثر|العصر|الهمزة|الفيل|قريش|الماعون|الكوثر|الكافرون|النصر|المسد|الإخلاص|الفلق|الناس'.split('|');
const lengths=[7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
// Count tracks total plays (the first play counts as one). Infinity is supported for either mode.
function advance(index,iteration,end,limit,each){
  if(each){if(iteration<limit)return {index,iteration:iteration+1,done:false};if(index<end)return {index:index+1,iteration:1,done:false};return {index,iteration,done:true};}
  if(index<end)return {index:index+1,iteration,done:false};
  if(iteration<limit)return {index:null,iteration:iteration+1,done:false};
  return {index,iteration,done:true};
}
if(typeof module!=='undefined')module.exports={advance,names,lengths};
if(typeof document!=='undefined'){
const $=id=>document.getElementById(id),audio=$('audio');
const fmt=n=>Number(n).toLocaleString('ar-EG',{useGrouping:false});
let data=[],loaded=0,request=0,controller,each=false,unlimited=true,index=0,iteration=1,phase='idle',retryKind='load',session=0;
let storageReady=false, offlineLookup=new Map(), offlineRefresh=0;
let prepared=null,objectURL=null,preparing=null,legacy=false,nativeSingle=false;
const legacyNote='التشغيل بالوضع العادي؛ قد يتوقف الصوت عند قفل الشاشة.';
const start=()=>Number($('from').value)||1,end=()=>Number($('to').value)||1,limit=()=>unlimited?Infinity:Math.max(1,Math.min(999,Math.floor(Number($('count').value)||1)));
const store=()=>{try{localStorage.setItem('quran-repeat-v1',JSON.stringify({surah:Number($('surah').value),from:start(),to:end(),each,unlimited,count:limit()===Infinity?Number($('count').value):limit()}))}catch{}};
let saved={};try{saved=JSON.parse(localStorage.getItem('quran-repeat-v1')||'{}')||{}}catch{}
names.forEach((name,i)=>$('surah').add(new Option(`${fmt(i+1)}. ${name}`,i+1)));
$('surah').value=String(Math.min(114,Math.max(1,Number(saved.surah)||1)));
function fillRanges(a=1,b=5){const total=lengths[Number($('surah').value)-1];for(const el of [$('from'),$('to')]){el.replaceChildren();for(let i=1;i<=total;i++)el.add(new Option(fmt(i),i));}$('from').value=String(Math.min(total,Math.max(1,a)));$('to').value=String(Math.min(total,Math.max(start(),b)));}
fillRanges(Number(saved.from)||1,Number(saved.to)||5);each=!!saved.each;unlimited=saved.unlimited!==false;$('count').value=String(Math.max(1,Math.min(999,Number(saved.count)||3)));
function status(text,error=false){$('status').textContent=text;$('status').classList.toggle('error',error);}
function modeUI(){for(const [id,v] of [['group',!each],['single',each],['infinite',unlimited],['finite',!unlimited]])$(id).setAttribute('aria-pressed',String(v));$('countRow').hidden=unlimited;$('modeHint').hidden=!(unlimited&&each);}
function render(){const ready=loaded===Number($('surah').value)&&data.length>0;const active=['playing','buffering','preparing'].includes(phase);$('surahLabel').textContent='سورة '+names[Number($('surah').value)-1];$('ayahLabel').textContent='الآية '+fmt(index+1);$('verse').classList.toggle('empty',!ready);$('verse').textContent=ready?(data[index]?.text||''):(phase==='error'?'تعذر تحميل الآيات. تحقق من الاتصال بالإنترنت.':'يتم تحميل الآيات…');$('position').textContent=`الآية ${fmt(Math.max(1,index-start()+2))} من ${fmt(end()-start()+1)}`;$('repeat').textContent=`${each?'تكرار الآية':'تكرار المقطع'} ${unlimited?'∞':fmt(iteration)+' / '+fmt(limit())}`;$('playLabel').textContent=phase==='preparing'?'إلغاء التجهيز':active?'إيقاف مؤقت':phase==='paused'?'متابعة الاستماع':'ابدأ الاستماع';$('playIcon').innerHTML=active?'<path d="M6 4h4v16H6zm8 0h4v16h-4z"/>':'<path d="M7 4l14 8-14 8z"/>';$('play').disabled=!ready;$('prev').disabled=!ready||index<=start()-1;$('next').disabled=!ready||index>=end()-1;$('stop').disabled=!ready||(['idle','loading'].includes(phase)&&index===start()-1);}
function syncTimeline(){
  if(!prepared||!Number.isFinite(audio.currentTime))return;
  const now=prepared.at(audio.currentTime);
  if(now.index!==index||now.iteration!==iteration){index=now.index;iteration=now.iteration;render();updateMedia();}
}
function progress(){syncTimeline();const p=audio.duration&&Number.isFinite(audio.duration)?Math.max(0,Math.min(100,audio.currentTime/audio.duration*100)):0;$('bar').style.width=p+'%';$('bar').parentElement.setAttribute('aria-valuenow',String(Math.round(p)));}
function clearSource(){
  if(preparing){preparing.abort();preparing=null;}
  audio.pause();audio.loop=false;audio.removeAttribute('src');audio.load();
  if(objectURL){URL.revokeObjectURL(objectURL);objectURL=null;}
  prepared=null;legacy=false;nativeSingle=false;
}
function reset(keepError=false){session++;clearSource();index=start()-1;iteration=1;phase='idle';$('bar').style.width='0%';$('retry').hidden=true;if(!keepError)status('');render();}
async function load(){if(controller)controller.abort();controller=new AbortController();const id=++request,n=Number($('surah').value);data=[];loaded=0;offlineLookup.clear();refreshOffline();reset();phase='loading';status('جاري تحميل الآيات…');render();try{const res=await OfflineQuran.text(`https://api.alquran.cloud/v1/surah/${n}/quran-uthmani`,controller.signal);if(!res.ok)throw Error('Network');const body=await res.json();const ayahs=body.data?.ayahs;if(!Array.isArray(ayahs)||ayahs.length!==lengths[n-1]||ayahs.some((a,i)=>a.numberInSurah!==i+1||!a.text))throw Error('Invalid data');if(id!==request)return;data=ayahs.map(a=>({...a,audio:`https://everyayah.com/data/mahmoud_ali_al_banna_32kbps/${String(n).padStart(3,'0')}${String(a.numberInSurah).padStart(3,'0')}.mp3`}));loaded=n;refreshOffline();phase='idle';status('');render();}catch(err){if(id!==request||err.name==='AbortError')return;phase='error';status('تعذر تحميل الآيات. حاول مرة أخرى.',true);retryKind='load';$('retry').hidden=false;render();}}
function updateMedia(){if('mediaSession' in navigator&&'MediaMetadata' in window){try{navigator.mediaSession.metadata=new MediaMetadata({title:`سورة ${names[loaded-1]} - الآية ${index+1}`,artist:'محمود علي البنا',album:'تكرار القرآن'});navigator.mediaSession.playbackState=audio.paused?'paused':'playing';}catch{}}}
function failPlayback(message='تعذر تشغيل التلاوة. تحقق من الإنترنت واضغط متابعة.'){phase='paused';status(message,true);retryKind='play';$('retry').hidden=false;render();}
function verseSource(ayah){const saved=offlineLookup.get(ayah.audio);return saved?.local&&navigator.serviceWorker?.controller?OfflineQuran.key(ayah.audio):ayah.audio;}
async function startSource(marker){
  phase='buffering';status(legacy?legacyNote:'جاري تشغيل التلاوة…');render();updateMedia();
  try{await audio.play();if(marker!==session)return;phase='playing';status(legacy?legacyNote:'');render();updateMedia();}
  catch(err){if(marker!==session)return;if(err?.name==='NotAllowedError'&&prepared){phase='paused';status('المقطع جاهز. اضغط متابعة الاستماع لبدء التشغيل.');render();return;}
    if(prepared){await useLegacy(marker);return;}failPlayback();}
}
async function useLegacy(marker){
  if(marker!==session)return;
  clearSource();legacy=true;nativeSingle=unlimited&&each;audio.loop=nativeSingle;
  if(!data[index])return;
  audio.src=verseSource(data[index]);$('bar').style.width='0%';await startSource(marker);
}
async function playCurrent(newSource=true){
  if(!data[index])return;
  const marker=++session;
  $('retry').hidden=true;
  if(!newSource&&audio.getAttribute('src')){await startSource(marker);return;}
  const wantedIndex=index;
  clearSource();
  // A single indefinitely repeated verse never needs a JS transition.
  if(unlimited&&(each||start()===end())){nativeSingle=true;audio.loop=true;audio.src=verseSource(data[index]);await startSource(marker);return;}
  phase='preparing';render();
  const ctrl=new AbortController();preparing=ctrl;
  try{
    const tracks=[];const verses=data.slice(start()-1,end());
    for(let i=0;i<verses.length;i++){
      status(`جاري تجهيز المقطع المتصل: ${fmt(i+1)} من ${fmt(verses.length)} آية…`);
      const bytes=await OfflineQuran.readAudio(verses[i].audio,ctrl.signal);
      if(marker!==session||ctrl.signal.aborted)return;
      tracks.push(ContinuousAudio.parse(bytes));
    }
    if(marker!==session)return;
    prepared=ContinuousAudio.assemble(tracks,{each,count:limit(),firstIndex:start()-1});
    objectURL=URL.createObjectURL(prepared.blob);audio.src=objectURL;audio.loop=prepared.loop;
    const target=prepared.seek(wantedIndex,1);
    if(target>0){try{audio.currentTime=target;}catch{audio.addEventListener('loadedmetadata',()=>{if(marker===session)audio.currentTime=target;},{once:true});}}
    preparing=null;await startSource(marker);
  }catch(err){if(marker!==session||ctrl.signal.aborted)return;preparing=null;console.warn('Continuous playback unavailable:',err);await useLegacy(marker);}
}
function togglePlay(){
  if(phase==='preparing'){reset();updateMedia();return;}
  if(['playing','buffering'].includes(phase)){session++;audio.pause();phase='paused';status(legacy?legacyNote:'');render();updateMedia();}
  else if(phase==='paused'){playCurrent(!!audio.error||!audio.getAttribute('src'));}
  else{if(phase==='complete'){index=start()-1;iteration=1;}playCurrent(true);}
}
function jump(delta){
  const next=index+delta;if(next<start()-1||next>end()-1)return;
  const active=['playing','buffering','preparing'].includes(phase);
  if(prepared){
    const target=prepared.seek(next,each?1:iteration);
    if(target!==null){if(phase==='complete')phase='paused';audio.currentTime=target;index=next;if(each)iteration=1;progress();render();updateMedia();return;}
  }
  session++;clearSource();index=next;iteration=1;phase='idle';progress();status('');render();if(active)playCurrent();
}
audio.addEventListener('ended',()=>{
  if(!['playing','buffering'].includes(phase))return;
  if(prepared){phase='complete';status('تم الانتهاء من التكرار المحدد.');render();updateMedia();return;}
  if(nativeSingle)return;
  const result=advance(index,iteration,end()-1,limit(),each);
  if(result.done){phase='complete';status('تم الانتهاء من التكرار المحدد.');render();updateMedia();return;}
  index=result.index??start()-1;iteration=result.iteration;const marker=++session;useLegacy(marker);
});
audio.addEventListener('timeupdate',progress);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)progress();});
audio.addEventListener('waiting',()=>{if(phase==='playing')status(legacy?legacyNote:'جاري تحميل التلاوة…');});
audio.addEventListener('playing',()=>{if(phase==='playing'||phase==='buffering')status(legacy?legacyNote:'');});
audio.addEventListener('error',()=>{if(!audio.error||!audio.getAttribute('src')||!['playing','buffering'].includes(phase))return;if(prepared){const marker=++session;useLegacy(marker);}else failPlayback();});
$('play').addEventListener('click',togglePlay);$('prev').onclick=()=>jump(-1);$('next').onclick=()=>jump(1);$('stop').onclick=()=>{reset();updateMedia();};$('retry').onclick=()=>retryKind==='load'?load():playCurrent(!!audio.error||!audio.getAttribute('src'));
$('surah').onchange=()=>{fillRanges();store();load();};$('from').onchange=()=>{if(end()<start())$('to').value=String(start());reset();store();refreshOffline();};$('to').onchange=()=>{if(end()<start())$('from').value=String(end());reset();store();refreshOffline();};
function setMode(isEach,isUnlimited){each=isEach;unlimited=isUnlimited;modeUI();reset();store();} $('group').onclick=()=>setMode(false,unlimited);$('single').onclick=()=>setMode(true,unlimited);$('infinite').onclick=()=>setMode(each,true);$('finite').onclick=()=>setMode(each,false);$('count').onchange=()=>{$('count').value=String(limit());reset();store();};
if('mediaSession' in navigator){for(const [action,handler] of [['play',()=>{if(!['playing','buffering','preparing'].includes(phase))togglePlay();}],['pause',()=>{if(['playing','buffering','preparing'].includes(phase))togglePlay();}],['nexttrack',()=>jump(1)],['previoustrack',()=>jump(-1)],['stop',()=>reset()]]){try{navigator.mediaSession.setActionHandler(action,handler);}catch{}}}
function selectedAudio(){return data.slice(start()-1,end()).map(a=>a.audio);}
async function refreshOffline(){
  const marker=++offlineRefresh,urls=selectedAudio(),all=data.map(a=>a.audio);
  const [items,count]=await Promise.all([OfflineQuran.entries(all),OfflineQuran.count()]);
  if(marker!==offlineRefresh)return;
  offlineLookup=new Map(items.map(item=>[item.url,item]));
  $('offlineCount').textContent=`الآيات المحملة على الجهاز: ${fmt(count)}`;
  $('deleteAudio').disabled=!count||OfflineQuran.downloading;
  if(OfflineQuran.downloading)return;
  const saved=urls.filter(u=>{const item=offlineLookup.get(u);return item?.local||item?.opaque;}).length;
  const full=urls.length>0&&saved===urls.length;
  $('download').disabled=!storageReady||!urls.length||full||!navigator.onLine;
  $('downloadLabel').textContent=full?'✓ المقطع محمّل للاستماع بدون إنترنت':saved?'استكمال تحميل المقطع':'تحميل للاستماع بدون إنترنت';
  if(!OfflineQuran.available)$('offlineInfo').textContent='هذا المتصفح لا يدعم التخزين بدون إنترنت.';
  else if(!storageReady)$('offlineInfo').textContent='جاري تجهيز الحفظ على الجهاز…';
  else if(full)$('offlineInfo').textContent=`تم حفظ ${fmt(saved)} آية. يمكنك الاستماع بدون إنترنت.`;
  else if(!navigator.onLine)$('offlineInfo').textContent=`أنت بدون إنترنت. المحمّل من المقطع: ${fmt(saved)} من ${fmt(urls.length)}.`;
  else $('offlineInfo').textContent=saved?`تم تحميل ${fmt(saved)} من ${fmt(urls.length)} آية.`:'احفظ الآيات المحددة على جهازك للاستماع إليها لاحقًا.';
}
async function startOffline(){
  storageReady=await OfflineQuran.init();
  if(!storageReady){$('offlineInfo').textContent='لم يتم تجهيز التخزين. افتح التطبيق في متصفح يدعم حفظ المواقع ثم أعد تحميل الصفحة.';return;}
  await refreshOffline();
}
$('download').onclick=async()=>{
  if(OfflineQuran.downloading){OfflineQuran.cancel();$('downloadLabel').textContent='جاري إلغاء التحميل…';$('download').disabled=true;return;}
  const urls=selectedAudio();if(!urls.length||!storageReady)return;
  const count=urls.length,n=loaded;
  const controls=['surah','from','to'];controls.forEach(id=>$(id).disabled=true);
  $('deleteAudio').disabled=true;$('downloadProgress').hidden=false;$('downloadBar').max=count;$('downloadBar').value=0;$('downloadLabel').textContent='إلغاء التحميل';$('offlineInfo').textContent='جاري تحميل المقطع…';
  let message='';
  try{
    await OfflineQuran.saveText(`https://api.alquran.cloud/v1/surah/${n}/quran-uthmani`,data);
    const result=await OfflineQuran.download(urls,(done,total)=>{$('downloadBar').value=done;$('offlineInfo').textContent=`جاري التحميل: ${fmt(done)} من ${fmt(total)} آية`});
    if(result?.cancelled)message='تم إيقاف التحميل. الآيات المكتملة محفوظة على الجهاز.';
    else {try{await navigator.storage?.persist?.();}catch{}}
  }catch(error){message=error?.name==='QuotaExceededError'?'مساحة التخزين غير كافية. احذف بعض التحميلات وحاول مجددًا.':'تعذّر إكمال التحميل. تأكد من الاتصال بالإنترنت وحاول مجددًا.';}
  finally{controls.forEach(id=>$(id).disabled=false);$('downloadProgress').hidden=true;await refreshOffline();if(message)$('offlineInfo').textContent=message;}
};
$('deleteAudio').onclick=async()=>{if(!confirm('هل تريد حذف كل التلاوات المحمّلة على هذا الجهاز؟'))return;reset();try{await OfflineQuran.remove();await refreshOffline();}catch{$('offlineInfo').textContent='تعذر حذف التحميلات.';}};
window.addEventListener('online',refreshOffline);window.addEventListener('offline',refreshOffline);
modeUI();load();startOffline();
}


