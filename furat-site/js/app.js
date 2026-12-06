/* =====================================================================
   إعدادية الفرات للبنين — منطق التطبيق
   (سكربت عادي وليس module: الدوال عامة لأن أزرار HTML تستدعيها مباشرة)
   ===================================================================== */
/* ===== الإعدادات ===== */
const ONESIGNAL_APP_ID = "278e16ac-df8a-433d-b55c-9d0cc628355a";
const CLASSES = ["رابع علمي","رابع أدبي","خامس علمي","خامس أدبي","سادس أدبي","سادس علمي"];
const SECS = {"رابع علمي":"أبجده","رابع أدبي":"أب","خامس علمي":"أبج","خامس أدبي":"أب","سادس أدبي":"أب","سادس علمي":"أب"};

firebase.initializeApp({ databaseURL: "https://euphrates-124eb-default-rtdb.firebaseio.com", projectId: "euphrates-124eb" });
const db = firebase.database(), R = p => db.ref('furat/' + p);

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PH = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='%231E3E62'/%3E%3Ccircle cx='20' cy='15' r='7' fill='%23F3E5AB'/%3E%3Cpath d='M6 40a14 14 0 0128 0z' fill='%23F3E5AB'/%3E%3C/svg%3E";
let users = [], news = [], hws = [], me = null, seenNews = null, seenHw = null, tagged = false, usersSig = null;
const live = {}, bootTs = Date.now();
const OLD = 60*864e5; /* عمر الأخبار والدرجات قبل الحذف التلقائي: 60 يوماً (الواجبات لا تُحذف تلقائياً أبداً) */
/* ===== الواجبات: تظهر للطلاب 14 يوماً ثم تنتقل للأرشيف وتبقى في قاعدة البيانات بشكل دائم ===== */
const HW_DAYS=14, HW_TTL=HW_DAYS*864e5;
/* الوقت يُصحَّح بوقت خادم Firebase: ساعة هاتف خاطئة لا تُخفي واجباً ولا تحذف شيئاً */
let srvOff=0, srvOk=false; const srvNow=()=>Date.now()+srvOff;
const PCH='-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';
/* مفاتيح push في Firebase تبدأ بوقت الإنشاء؛ هذا يحوّل وقتاً إلى بادئة مفتاح لجلب نطاق زمني دون فهرس */
const keyAt=t=>{ let k=''; t=Math.max(0,Math.floor(t)); for(let i=0;i<8;i++){ k=PCH.charAt(t%64)+k; t=Math.floor(t/64); } return k; };
const hwActive=h=>!!h&&!h.hid&&srvNow()-(+h.ts||0)<=HW_TTL;
const isMgr=()=>!!me&&me.role==='manager';

/* ===== v2: غير المقروء + الشارات + لوحة الترحيب + هياكل التحميل ===== */
const seenMem=new Set(), sKey=(k,id)=>'furat_s_'+k+'_'+id;
const isSeen=(k,id)=>{ if(seenMem.has(k+':'+id)) return true; try{ return !!(localStorage.getItem(sKey(k,id))||localStorage.getItem('furat_v_'+k+'_'+id)); }catch(_){ return false; } };
const newTag=(k,id)=>(!me&&!isSeen(k,id))?'<span class="newtag" data-nt="'+k+':'+id+'">جديد</span>':'';
function markSeen(k,id){
  if(me||!id) return; const key=k+':'+id; if(seenMem.has(key)) return; seenMem.add(key);
  try{ localStorage.setItem(sKey(k,id),'1'); }catch(_){}
  setTimeout(()=>{ document.querySelectorAll('[data-nt="'+key+'"]').forEach(t=>{ t.classList.add('gone'); setTimeout(()=>t.remove(),450); }); updateBadges(); },1300);
}
const loading=k=>!live[k]&&Date.now()-bootTs<15000;
const SKEL=(n=3)=>Array.from({length:n},(_,i)=>`<div class="item skel" aria-hidden="true" style="animation-delay:${i*.08}s"><div class="who"><i class="sk c"></i><div style="flex:1"><i class="sk l w40" style="margin-top:.2rem"></i><i class="sk l w25" style="margin-bottom:.2rem"></i></div></div><i class="sk l"></i><i class="sk l w80"></i>${i%2?'':'<i class="sk img"></i>'}</div>`).join('');
const EMPTY=(ic,t,s)=>`<div class="empty"><div class="empty-ic" aria-hidden="true"><i class="fa-solid ${ic}"></i></div><b>${t}</b>${s?`<small>${s}</small>`:''}</div>`;
const ERRST=what=>`<div class="empty err" role="alert"><div class="empty-ic" aria-hidden="true"><i class="fa-solid fa-wifi"></i></div><b>تعذّر تحميل ${what}</b><small>تحقق من اتصالك بالإنترنت ثم أعد المحاولة. لن يضيع شيء من بياناتك.</small><button type="button" class="bp" onclick="location.reload()"><i class="fa-solid fa-rotate-left"></i> إعادة المحاولة</button></div>`;
const arN=(n,s,d,f,m)=>n===1?s:n===2?d:n<=10?n+' '+f:n+' '+m;
function unreadCounts(){
  if(me) return null;
  return {
    n:news.filter(n=>(n.pinned||Date.now()-n.ts<=OLD)&&newsVisible(n)&&!isSeen('news',n.id)).length,
    h:myClass?hws.filter(h=>h.classType===myClass&&!isSeen('homeworks',h.id)).length:0
  };
}
function setBadge(id,n){
  const b=$(id); if(!b) return;
  if(n<=0){ b.classList.add('hidden'); b.dataset.v='0'; return; }
  if(b.dataset.v!==String(n)){ b.textContent=n>9?'9+':n; b.dataset.v=String(n); b.style.animation='none'; void b.offsetWidth; b.style.animation=''; }
  b.classList.remove('hidden');
}
function renderWelcome(c){
  const w=$('welcome'); if(!w) return;
  const hr=new Date().getHours(), gr=hr<12?'صباح الخير':hr<18?'طاب يومك':'مساء الخير';
  const chip=(ic,t,on)=>`<span class="wchip${on?' on':''}"><i class="fa-solid ${ic}"></i>${t}</span>`;
  let h='', sm=gr, chips='';
  if(me){
    const role={manager:'المدير',vice:'المعاون',teacher:'المدرس'}[me.role]||'المدرس';
    h='أهلاً بـ'+role+' '+me.name+''; sm=gr+' • ملخص نشاط اليوم';
    const td=x=>new Date(x.ts).toDateString()===new Date().toDateString();
    const a=news.filter(td).length, b=hws.filter(td).length;
    chips=chip('fa-newspaper',a?arN(a,'خبر واحد اليوم','خبران اليوم','أخبار اليوم','خبراً اليوم'):'لا أخبار اليوم',a>0)+chip('fa-book-bookmark',b?arN(b,'واجب واحد اليوم','واجبان اليوم','واجبات اليوم','واجباً اليوم'):'لا واجبات اليوم',b>0);
  } else {
    h=myClass?'أهلاً بطالب '+myClass:'أهلاً بك في إعدادية الفرات';
    if(!live.news&&!news.length&&loading('news')) chips='<span class="wchip"><i class="sk"></i></span><span class="wchip"><i class="sk"></i></span>';
    else {
      c=c||unreadCounts();
      chips=chip('fa-newspaper',c.n?arN(c.n,'خبر جديد','خبران جديدان','أخبار جديدة','خبراً جديداً'):'لا أخبار جديدة',c.n>0);
      chips+=myClass?chip('fa-book-bookmark',c.h?arN(c.h,'واجب جديد','واجبان جديدان','واجبات جديدة','واجباً جديداً'):'لا واجبات جديدة',c.h>0):'<button type="button" class="wchip on" onclick="openClass()"><i class="fa-solid fa-graduation-cap"></i>اختر صفك لتصلك واجباتك</button>';
    }
  }
  $('welH').innerHTML='<i class="fa-solid fa-hand-sparkles" style="color:var(--lgold);font-size:.8em;margin-inline-end:.4rem"></i>'+esc(h); $('welSm').textContent=sm; $('welChips').innerHTML=chips;
}
function updateBadges(){ try{ const c=unreadCounts(); setBadge('bdgNews',c?c.n:0); setBadge('bdgHw',c?c.h:0); renderWelcome(c); }catch(e){ console.error(e); } }
const schedBadges=()=>{ clearTimeout(schedBadges.t); schedBadges.t=setTimeout(updateBadges,30); };
['newsFeed','hwFeed','grFeed'].forEach(i=>{ const e=$(i); if(e) e.innerHTML=SKEL(3); });
setTimeout(()=>{ try{ renderAll(); }catch(_){} },15300);
let newsAll=[], gradesAll=[], views={}, viewsOn=false, online={}, devices={}, statsOn=false, logsAll=[], logsOn=false, logsPurged=false;
const DEV = (()=>{ try{ let d=localStorage.getItem('furat_dev'); if(!d){ d='d'+Math.random().toString(36).slice(2,10)+Date.now().toString(36); localStorage.setItem('furat_dev',d); } return d; }catch(_){ return 'd'+Math.random().toString(36).slice(2,10); } })();
const saveSession=()=>{ try{ localStorage.setItem('furat_session',JSON.stringify({id:me.id,name:me.name,username:me.username,role:me.role,ph:me.passHash})); }catch(_){} };
let myClass = localStorage.getItem('furat_class') || '';
const setClassTag=()=>{ if(myClass){ try{ OneSignalDeferred.push(os=>os.User.addTag('class',myClass)); }catch(_){} } };
const dropClassTag=()=>{ try{ OneSignalDeferred.push(os=>os.User.removeTag('class')); }catch(_){} };
function updateChip(){ const c=$('classChip'); c.classList.toggle('hidden',!!me); c.innerHTML='<i class="fa-solid fa-graduation-cap"></i> <span>صفي: '+esc(myClass||'اختر')+'</span>'; nfUpdate(); }
function openClass(){ $('classX').classList.toggle('hidden',!myClass); show('classM'); }
function pickClass(c){
  myClass=c; localStorage.setItem('furat_class',c); hide('classM');
  $('hFilter').value=c; $('sFilter').value=c; fillSec(); $('gFilter').value=c; renderHw(); renderSched(); renderGrades(); renderNews(); updateChip();
  if(!me){ setClassTag(); presence(); }
  buzz('ok'); toast('تم تحديد صفك: '+c+'. ستصلك إشعارات صفك فقط');
  if(!me) setTimeout(()=>tourWait(0),1200);
}

const RM = () => { try{ return matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(_){ return false; } };
const show = id => {
  const e=$(id); if(!e) return; clearTimeout(e._ht); e.classList.remove('closing','hidden');
  const mb=e.classList.contains('modal')&&e.querySelector('.mb');
  if(mb){ mb.setAttribute('role','dialog'); mb.setAttribute('aria-modal','true'); mb.tabIndex=-1; e._ret=document.activeElement;
    requestAnimationFrame(()=>{ try{ mb.focus({preventScroll:true}); }catch(_){} }); } /* التركيز على النافذة نفسها لا على حقل، حتى لا تنبثق لوحة المفاتيح */
};
/* النوافذ المنبثقة تخرج بحركة قصيرة قبل الإخفاء */
const hide = id => {
  const e=$(id); if(!e) return;
  if(e.classList.contains('modal')&&!e.classList.contains('hidden')&&!RM()){
    clearTimeout(e._ht); e.classList.add('closing');
    e._ht=setTimeout(()=>{ e.classList.add('hidden'); e.classList.remove('closing'); },200);
  } else e.classList.add('hidden');
  const r=e._ret; if(r&&r.focus&&document.contains(r)&&r.offsetParent!==null){ try{ r.focus({preventScroll:true}); }catch(_){} } e._ret=null;
};
let tt;
/* ===== اهتزاز خفيف (أندرويد) ===== */
const HAP={tap:8,tick:[12],ok:[16,50,22],warn:[40,60,40],pin:[10,35,18]};
function buzz(k){ try{ if(!navigator.vibrate||matchMedia('(prefers-reduced-motion: reduce)').matches) return; navigator.vibrate(HAP[k]||HAP.tap); }catch(_){} }
document.addEventListener('pointerdown',e=>{ if(e.pointerType==='mouse') return; const b=e.target.closest&&e.target.closest('.ni,.lbtn,.bp,.pinb,.pcard,.wchip,.pdfbtn'); if(b&&!b.disabled) buzz('tap'); },{passive:true});
function toast(m){
  m=String(m); const bad=/تعذّر|فشل|خطأ|محظور|لا يُسمح|بلغ/.test(m), ok=!bad&&/(^|\s)تم|حُفظ|أهلاً/.test(m);
  if(bad) buzz('warn'); const t=$('toast'); t.dataset.k=bad?'bad':ok?'ok':'info';
  t.innerHTML='<i class="fa-solid '+(bad?'fa-circle-exclamation':ok?'fa-circle-check':'fa-circle-info')+'" aria-hidden="true"></i><span>'+esc(m)+'</span>'; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); clearTimeout(tt); tt=setTimeout(()=>t.classList.remove('show'),4000); }
const okName = s => !/[\s,\-\.]/.test(s);
const isAdmin = () => me && (me.role==='manager' || me.role==='vice');
const canDel = o => me && (isAdmin() || o.pid === me.id);
/* الصورة الرمزية تُحوَّل مرة واحدة إلى رابط blob قصير بدل تكرار base64 داخل كل منشور */
const AVC=new Map();
function avatarOf(pid){
  const a=(users.find(u=>u.id===pid)||{}).avatar; if(!a) return PH;
  if(a.slice(0,5)!=='data:') return a;
  const c=AVC.get(pid); if(c&&c.s===a) return c.u;
  try{
    const i=a.indexOf(','), bin=atob(a.slice(i+1)), u8=new Uint8Array(bin.length);
    for(let k=0;k<bin.length;k++) u8[k]=bin.charCodeAt(k);
    const u=URL.createObjectURL(new Blob([u8],{type:a.slice(5,i).split(';')[0]||'image/jpeg'}));
    if(c) URL.revokeObjectURL(c.u); AVC.set(pid,{s:a,u}); return u;
  }catch(_){ return a; }
}
/* كتابة الكاش المحلي مؤجَّلة ومدمجة لتجنّب نسخ ميغابايتات الصور عند كل تحديث */
const cacheTimers={};
function cacheSetD(k,v){ clearTimeout(cacheTimers[k]); cacheTimers[k]=setTimeout(()=>cacheSet(k,v),2500); }
/* رسم القائمة فقط إذا تغيّر محتواها فعلاً (يمنع وميض الحركات وإعادة بناء الصور) */
function setHtml(el,h){ if(el._h===h) return false; el._h=h; el.innerHTML=h; return true; }


/* ===== حماية كلمات المرور (PBKDF2 + ملح لكل مستخدم) ===== */
const MINPASS = 4;
const toHex = b => [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function hashPass(pass, salt){
  if(!(window.crypto && crypto.subtle)) throw new Error('المتصفح لا يدعم التشفير. افتح الموقع عبر رابط https.');
  const enc=new TextEncoder();
  const k=await crypto.subtle.importKey('raw',enc.encode(pass),'PBKDF2',false,['deriveBits']);
  return toHex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:100000},k,256));
}
async function makeCred(pass){ const salt=toHex(crypto.getRandomValues(new Uint8Array(16))); return {salt,passHash:await hashPass(pass,salt)}; }
async function migrateLegacy(){
  for(const u of users){
    if(typeof u.password==='string' && u.password && !u.passHash){
      try{ const c=await makeCred(u.password); await R('users/'+u.id).update({...c,password:null}); }catch(e){ console.warn('migrate',e); }
    }
  }
}

/* ===== التخزين المحلي (IndexedDB) للعمل بدون إنترنت ===== */
const idb=(()=>{
  let p; const open=()=>p||(p=new Promise((res,rej)=>{ const r=indexedDB.open('furat-offline',1);
    r.onupgradeneeded=()=>{ r.result.createObjectStore('kv'); r.result.createObjectStore('outbox'); };
    r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }));
  const tx=async(store,mode,fn)=>{ const d=await open(); return new Promise((res,rej)=>{ const t=d.transaction(store,mode), rq=fn(t.objectStore(store)); t.oncomplete=()=>res(rq&&rq.result); t.onerror=t.onabort=()=>rej(t.error); }); };
  return { get:(s,k)=>tx(s,'readonly',o=>o.get(k)), set:(s,k,v)=>tx(s,'readwrite',o=>o.put(v,k)), del:(s,k)=>tx(s,'readwrite',o=>o.delete(k)), all:s=>tx(s,'readonly',o=>o.getAll()) };
})();
/* قبل أول كتابة فوق نسخة الواجبات المحلية: نحفظ النسخة القديمة جانباً لاسترجاع ما حذفه النظام القديم (انظر hwarchive.js) */
let _stash=null;
function rescueStash(){ return _stash||(_stash=(async()=>{ try{ if(localStorage.getItem('furat_rescue_v1')) return; const old=await idb.get('kv','hws'), had=await idb.get('kv','hws_rescue'); if(old&&old.length&&!had) await idb.set('kv','hws_rescue',old); }catch(_){} })()); }
rescueStash();
const cacheSet=(k,v)=>(k==='hws'?rescueStash():Promise.resolve()).then(()=>idb.set('kv',k,v)).catch(()=>{});
const cacheGet=k=>idb.get('kv',k).catch(()=>undefined);

/* ===== حالة الاتصال + طابور النشر بدون إنترنت ===== */
let connected=null, pending=0, flushing=false;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function netUI(){
  const off=!navigator.onLine || (connected===false && Date.now()-bootTs>6000);
  let t='';
  if(off) t='أنت بدون إنترنت — تُعرض آخر البيانات المحفوظة'+(pending?` • ${pending} بانتظار النشر`:'');
  else if(pending) t=`جارٍ إرسال ${pending} منشور محفوظ على جهازك…`;
  const b=$('netBar'); b.textContent=t; b.classList.toggle('hidden',!t); b.style.background=off?'#B45309':'#1E3E62';
}
async function refreshPending(){ try{ pending=(await idb.all('outbox')).length; }catch(_){ pending=0; } netUI(); }
async function submitPost(kind, o, pushInfo){
  const key=R(kind).push().key, item={key,kind,o,pushInfo:pushInfo||null};
  const queue=async why=>{
    try{ await idb.set('outbox',key,item); }catch(e){ throw new Error('تعذّر حفظ المنشور على الجهاز'); }
    await refreshPending(); toast(''+why+' — حُفظ على جهازك وسيُنشر تلقائياً عند عودة الإنترنت'); return 'queued';
  };
  if(!navigator.onLine || connected!==true) return queue('لا يوجد اتصال');
  try{ await Promise.race([R(kind+'/'+key).set(o), sleep(45000).then(()=>{ throw new Error('timeout'); })]); }
  catch(e){ if(e.message==='timeout') return queue('الاتصال ضعيف'); throw e; }
  if(pushInfo) sendPush(...pushInfo);
  return 'ok';
}
async function flushOutbox(){
  if(flushing) return; flushing=true;
  try{
    const items=(await idb.all('outbox')).sort((a,b)=>a.o.ts-b.o.ts);
    for(const it of items){
      try{ await R(it.kind+'/'+it.key).set(it.o); await idb.del('outbox',it.key); if(it.pushInfo&&me) sendPush(...it.pushInfo); toast('تم نشر منشور كان بانتظار الإنترنت'); }
      catch(e){ console.warn('flush',e); break; }
    }
  }catch(e){ console.warn(e); }
  finally{ flushing=false; await refreshPending(); }
}

/* ===== ضغط الصور والملفات ===== */
function compress(file, max=1100, q=.75){
  return new Promise((res,rej)=>{
    const fr=new FileReader();
    fr.onerror=rej;
    fr.onload=()=>{ const im=new Image(); im.onerror=rej; im.onload=()=>{
      const k=Math.min(1,max/Math.max(im.width,im.height));
      const c=document.createElement('canvas'); c.width=im.width*k; c.height=im.height*k;
      c.getContext('2d').drawImage(im,0,0,c.width,c.height); res(c.toDataURL('image/jpeg',q));
    }; im.src=fr.result; };
    fr.readAsDataURL(file);
  });
}
const readFile = f => new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(f); });

/* ===== قاعدة البيانات (كل قسم في مسار مستقل) ===== */
const toArr = s => Object.entries(s.val()||{}).map(([id,o])=>({...o,id}));
let dbErrAt=0;
function dbErr(e){
  console.error(e);
  if(Date.now()-dbErrAt<10000) return; dbErrAt=Date.now();
  const msg='تعذّر الاتصال بقاعدة البيانات: '+e.message;
  if(typeof luxNotify==='function') luxNotify('تعذّر الاتصال بقاعدة البيانات','تحقق من الإنترنت. إن استمرت المشكلة فراجع قواعد Firebase Realtime Database.',{icon:'fa-triangle-exclamation',kicker:'الاتصال',dur:9000});
  else alert(msg+'\nتأكد أن Rules في Firebase Realtime Database تسمح بالقراءة والكتابة.');
}

let seeding=false;
async function seedUsers(){
  try{
    const old=(await db.ref('furat_school_data/users').once('value')).val();
    const arr=old?Object.values(old).filter(Boolean):[];
    if(arr.length){
      for(const u of arr){ const {id,password,...rest}=u; const c=password?await makeCred(String(password)):{}; await R('users/'+(id||'u_'+Math.random().toString(36).slice(2,9))).set({avatar:'',...rest,...c}); }
      toast('تم نقل الحسابات القديمة');
    } else {
      const c=await makeCred('123');
      await R('users/u_mgr').set({name:'المدير العام',username:'مدير',...c,role:'manager',avatar:''});
      toast('الحساب الافتراضي: مدير / 123 — غيّر كلمة السر فوراً');
    }
  }catch(e){ seeding=false; dbErr(e); }
}
R('users').on('value', s => {
  live.users=true; const prevSig=usersSig; users = toArr(s);
  usersSig=users.map(u=>[u.id,u.name,u.username,u.role,(u.avatar||'').length,u.passHash||''].join('|')).join(';');
  cacheSetD('users', users.map(({id,name,username,role,avatar})=>({id,name,username,role,avatar})));
  if(!s.exists() && !seeding){ seeding=true; seedUsers(); }
  if(me && s.exists()){ const f=users.find(u=>u.id===me.id); if(!f||!f.passHash||f.passHash!==me.passHash){ logout(true); return; } me=f; if(usersSig!==prevSig){ saveSession(); applySession(); } }
  if(usersSig!==prevSig) renderAll();
}, dbErr);

const LIM={news:80,homeworks:150,grades:60};
R('news').limitToLast(LIM.news).on('value', s => {
  live.news=true; const a = toArr(s).sort((x,y)=>y.ts-x.ts);
  if(seenNews){ const n=a.find(x=>!seenNews.has(x.id) && !me && (!x.classType||x.classType==='الكل'||x.classType===myClass)); if(n) luxLive('خبر جديد',n.classType&&n.classType!=='الكل'?'لصف '+n.classType:'لجميع الطلاب',String(n.content||'').slice(0,90),'fa-bullhorn','tabNews'); }
  seenNews = new Set(a.map(x=>x.id)); newsAll = a; news = a; cacheSetD('news',a); purgeOld(); renderNews();
}, dbErr);

let hwRef=null, hwCut='', hwRaw=[];
function subHw(){
  const cut=keyAt(srvNow()-HW_TTL-2*864e5); if(hwRef&&cut===hwCut) return;
  if(hwRef) hwRef.off(); hwCut=cut;
  hwRef=R('homeworks').orderByKey().startAt(cut).limitToLast(LIM.homeworks);
  hwRef.on('value', onHw, dbErr);
}
function onHw(s){
  live.hws=true; hwRaw=toArr(s);
  hws = hwRaw.filter(hwActive).sort((x,y)=>y.ts-x.ts);
  if(seenHw&&!me&&myClass){ const n=hws.find(x=>!seenHw.has(x.id)&&x.classType===myClass); if(n) luxLive('واجب جديد','مادة '+(n.subject||''),String(n.details||'').slice(0,90),'fa-book-bookmark','tabHw'); }
  seenHw=new Set(hws.map(x=>x.id));
  cacheSetD('hws',hws); renderHw(); if(typeof archOnLive==='function') archOnLive();
}
db.ref('.info/serverTimeOffset').on('value',s=>{ const o=+s.val()||0, moved=Math.abs(o-srvOff)>36e5; srvOff=o; srvOk=true; if(moved){ subHw(); if(hwRaw.length){ hws=hwRaw.filter(hwActive).sort((x,y)=>y.ts-x.ts); renderHw(); } } });
subHw();
/* كل 10 دقائق: ما تجاوز 14 يوماً يخرج من القائمة النشطة (يبقى في الأرشيف) */
setInterval(()=>{ subHw(); const n=hwRaw.filter(hwActive).sort((x,y)=>y.ts-x.ts); if(n.length!==hws.length){ hws=n; renderHw(); } },6e5);

/* ===== الواجهة ===== */
$('nClass').innerHTML = $('hClass').innerHTML = $('hFilter').innerHTML = $('sFilter').innerHTML = $('gClass').innerHTML = $('gFilter').innerHTML = CLASSES.map(c=>`<option>${c}</option>`).join('');

const TAB_ORDER=['tabNews','tabHw','tabGrades','tabSched','tabStaff']; let curTab='tabNews';
function tab(id, btn){
  const dir=Math.sign(TAB_ORDER.indexOf(id)-TAB_ORDER.indexOf(curTab)); curTab=id;
  document.querySelectorAll('.sec').forEach(e=>e.classList.add('hidden'));
  document.querySelectorAll('.ni').forEach(e=>e.classList.remove('on'));
  const s=$(id); s.style.setProperty('--dx',(-dir*34)+'px'); s.classList.remove('hidden'); s.style.animation='none'; void s.offsetWidth; s.style.animation='';
  (btn || [...document.querySelectorAll('.ni')].find(b=>b.getAttribute('onclick').includes(id)))?.classList.add('on');
  if(id==='tabStaff'){ renderStaff(); if(typeof archOpen==='function') archOpen(); }
  if(id==='tabSched') renderSched();
}

function applySession(){
  hide('loginBtn'); show('badge');
  $('bName').textContent=me.name; $('bAv').src=me.avatar||PH;
  const r={manager:['مدير','#16335a'],vice:['معاون','#B45309'],teacher:['مدرس','var(--navy2)']}[me.role]||['مدرس','var(--navy2)'];
  $('bRole').textContent=r[0]; $('bRole').style.background=r[1];
  show('newsBox'); show('hwBox'); show('grBox');
  hide('classM'); setTimeout(()=>{ if(!TOUR.on) tourWait(0); },900); updateChip(); startViews(); startStats(); startLogs(); purgeOld(); setNewsFilter();
  try{ R('online/'+DEV).remove(); R('devices/'+DEV).remove(); }catch(_){}
  if(!tagged){ tagged=true; dropClassTag(); }
  $('navStaff').classList.toggle('hidden', !isAdmin());
  renderAll();
}
function renderAll(){ renderNews(); renderHw(); renderGrades(); renderStaff(); renderSched(); renderStats(); renderLogs(); }

async function login(e){
  e.preventDefault();
  if(!live.users) return alert('تسجيل الدخول يحتاج اتصالاً بالإنترنت وتحميل البيانات. تحقق من الاتصال ثم أعد المحاولة.');
  const lock=+localStorage.getItem('furat_lock')||0;
  if(Date.now()<lock) return alert('محاولات خاطئة كثيرة. انتظر '+Math.ceil((lock-Date.now())/1000)+' ثانية ثم أعد المحاولة.');
  const u=$('lUser').value.trim(), p=$('lPass').value.trim(), f=users.find(x=>x.username===u);
  let ok=false, cred=null;
  try{
    if(f && f.passHash){ const h=await hashPass(p,f.salt); ok=(h===f.passHash); cred={salt:f.salt,passHash:f.passHash}; }
    else if(f && typeof f.password==='string' && f.password===p){ ok=true; cred=await makeCred(p); }
    else await hashPass(p,'x');
  }catch(err){ return alert(err.message); }
  if(!ok){
    const n=(+localStorage.getItem('furat_fails')||0)+1;
    if(n>=5){ localStorage.setItem('furat_lock',String(Date.now()+30000)); localStorage.setItem('furat_fails','0'); }
    else localStorage.setItem('furat_fails',String(n));
    return alert('اسم المستخدم أو كلمة السر غير صحيحة!');
  }
  localStorage.setItem('furat_fails','0');
  const wasLegacy=!f.passHash;
  me={...f,...cred}; delete me.password; saveSession();
  if(wasLegacy){ try{ await R('users/'+f.id).update({...cred,password:null}); }catch(err){ dbErr(err); } }
  hide('loginM'); e.target.reset();
  applySession(); buzz('ok'); toast(`أهلاً بك يا ${f.name}`);
  if(isAdmin()) tab('tabStaff');
  migrateLegacy();
}
function logout(silent){
  me=null; localStorage.removeItem('furat_session'); tagged=false; updateChip(); presence(); if(myClass) setClassTag(); else openClass();
  setNewsFilter(); hide('badge'); show('loginBtn'); hide('newsBox'); hide('hwBox'); hide('grBox'); hide('navStaff');
  tab('tabNews'); renderAll(); if(!silent) toast('تم تسجيل الخروج');
}

/* ===== الأخبار ===== */
const PDFS={n:null,h:null}, PDFMAP={};
const LZ={news:()=>news,homeworks:()=>hws,grades:()=>grades};
function lzLoad(im){ const it=(LZ[im.dataset.lk]?LZ[im.dataset.lk]():[]).find(x=>x.id===im.dataset.lid), s=it&&it.images&&it.images[+im.dataset.ln]; if(s){ im.alt='صورة'; im.src=s; } }
const lzio='IntersectionObserver' in window?new IntersectionObserver(es=>es.forEach(en=>{ if(en.isIntersecting){ lzio.unobserve(en.target); lzLoad(en.target); } }),{rootMargin:'500px'}):null;
function lazyImgs(root){ root.querySelectorAll('img.lz:not([src])').forEach(im=>lzio?lzio.observe(im):lzLoad(im)); }
/* ===== التسجيل الصوتي ===== */
var AUDMAP={},VR={},VPA=null,VPID=null,VPSPD=1;
function fmtT(s){s=Math.max(0,Math.round(s||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function vpBars(id){let s=0;String(id).split('').forEach(c=>s=(s*31+c.charCodeAt(0))>>>0);let b='';for(let i=0;i<36;i++){s=(s*1664525+1013904223)>>>0;b+='<i style="height:'+(22+(s>>>8)%70)+'%"></i>';}return b;}
function vpHtml(id,a){AUDMAP[id]=a;return '<div class="vp" data-id="'+esc(id)+'"><button type="button" class="vpb" aria-label="تشغيل"><i class="fa-solid fa-play"></i></button><div class="vpw">'+vpBars(id)+'</div><div class="vpm"><span class="vpt">'+fmtT(a.dur)+'</span><button type="button" class="vps">'+(VPSPD===1.5?'1.5':VPSPD)+'×</button></div></div>';}
function audioHtml(o){const a=o&&o.audio;if(!a||!(a.url||a.data))return '';return '<div class="vpwrap"><div class="vpl"><i class="fa-solid fa-microphone"></i> رسالة صوتية</div>'+vpHtml('a'+o.id,{src:a.url||a.data,dur:a.dur})+'</div>';}
function vpUi(){
  document.querySelectorAll('.vp').forEach(el=>{
    const on=el.dataset.id===VPID&&VPA, a=AUDMAP[el.dataset.id]||{}, pl=!!(on&&!VPA.paused);
    el.classList.toggle('pl',pl); el.querySelector('.vpb i').className='fa-solid '+(pl?'fa-pause':'fa-play');
    const tot=a.dur||(on&&isFinite(VPA.duration)?VPA.duration:0), cur=on?VPA.currentTime:0, n=tot?Math.round(cur/tot*36):0;
    el.querySelectorAll('.vpw i').forEach((b,i)=>b.classList.toggle('on',on&&i<n));
    el.querySelector('.vpt').textContent=on&&cur>0?fmtT(cur):fmtT(tot);
  });
}
function vpStop(){if(VPA){VPA.pause();VPA=null;}VPID=null;vpUi();}
function vpToggle(id,a){
  if(VPID===id&&VPA){VPA.paused?VPA.play().catch(()=>{}):VPA.pause();return;}
  vpStop(); VPID=id; VPA=new Audio(a.src); VPA.playbackRate=VPSPD; VPA.preload='auto';
  ['play','pause','timeupdate'].forEach(ev=>VPA.addEventListener(ev,vpUi));
  VPA.addEventListener('ended',()=>{VPID=null;VPA=null;vpUi();});
  VPA.addEventListener('error',()=>{toast('تعذّر تشغيل الصوت');vpStop();});
  VPA.play().catch(()=>toast('تعذّر تشغيل الصوت'));
}
document.addEventListener('click',e=>{
  const vp=e.target.closest('.vp'); if(!vp) return;
  const id=vp.dataset.id,a=AUDMAP[id]; if(!a) return;
  if(e.target.closest('.vps')){VPSPD=VPSPD===1?1.5:VPSPD===1.5?2:1;if(VPA)VPA.playbackRate=VPSPD;document.querySelectorAll('.vps').forEach(x=>x.textContent=(VPSPD===1.5?'1.5':VPSPD)+'×');return;}
  const w=e.target.closest('.vpw');
  if(w&&VPID===id&&VPA){const r=w.getBoundingClientRect(),t=a.dur||VPA.duration;if(t&&isFinite(t)){VPA.currentTime=Math.min(t-.05,Math.max(0,(e.clientX-r.left)/r.width*t));vpUi();}return;}
  vpToggle(id,a);
});
const VRMAX=300;
function vrBox(k){return document.querySelector('.vrec[data-k="'+k+'"]');}
function vrRender(k){
  const box=vrBox(k); if(!box) return; const v=VR[k]; const lab='<label><i class="fa-solid fa-microphone"></i> رسالة صوتية (اختياري، حتى 5 دقائق):</label>';
  if(v&&v.mr){box.innerHTML=lab+'<div class="vrbox rec"><span class="vrdot"></span><b class="vrt">0:00</b><div class="vrlv">'+'<i></i>'.repeat(18)+'</div><button type="button" class="vrstop" onclick="vrStop(\''+k+'\')"><i class="fa-solid fa-stop"></i> إنهاء</button><button type="button" class="vrx" onclick="vrCancel(\''+k+'\')" title="إلغاء"></button></div>';}
  else if(v&&v.file){box.innerHTML=lab+'<div class="vrbox">'+vpHtml('p'+k,{src:v.url,dur:v.dur})+'<button type="button" class="vrx" onclick="vrClear(\''+k+'\')" title="حذف التسجيل"><i class="fa-solid fa-trash"></i></button></div>';}
  else{box.innerHTML=lab+'<button type="button" class="bp vrstart" style="max-width:260px;background:var(--navy2)" onclick="vrStart(\''+k+'\')"><i class="fa-solid fa-microphone"></i> ابدأ التسجيل</button>';}
}
async function vrStart(k){
  if(!window.MediaRecorder||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia) return toast('هذا المتصفح لا يدعم التسجيل الصوتي');
  vpStop(); let st;
  try{st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});}
  catch(_){return toast('اسمح للتطبيق باستخدام المايكروفون أولاً');}
  const mt=['audio/webm;codecs=opus','audio/mp4','audio/webm','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t))||'';
  let mr; try{mr=new MediaRecorder(st,mt?{mimeType:mt,audioBitsPerSecond:32000}:{audioBitsPerSecond:32000});}catch(_){st.getTracks().forEach(t=>t.stop());return toast('تعذّر بدء التسجيل');}
  const ch=[],t0=Date.now(),s={mr,cancel:false}; VR[k]=s;
  let ac,an,buf; try{ac=new (window.AudioContext||window.webkitAudioContext)();an=ac.createAnalyser();an.fftSize=64;ac.createMediaStreamSource(st).connect(an);buf=new Uint8Array(an.frequencyBinCount);}catch(_){}
  s.tm=setInterval(()=>{
    const sec=(Date.now()-t0)/1000,box=vrBox(k); if(box){const t=box.querySelector('.vrt');if(t)t.textContent=fmtT(sec);
      if(an){an.getByteFrequencyData(buf);box.querySelectorAll('.vrlv i').forEach((b,i)=>b.style.height=Math.max(12,buf[i%buf.length]/255*100)+'%');}}
    if(sec>=VRMAX){toast('بلغ التسجيل الحد الأقصى (5 دقائق)');vrStop(k);}
  },120);
  mr.ondataavailable=e=>{if(e.data&&e.data.size)ch.push(e.data);};
  mr.onstop=()=>{
    clearInterval(s.tm); st.getTracks().forEach(t=>t.stop()); try{ac&&ac.close();}catch(_){}
    const dur=(Date.now()-t0)/1000;
    if(s.cancel||VR[k]!==s){return;}
    if(dur<1||!ch.length){delete VR[k];vrRender(k);return toast('التسجيل قصير جداً');}
    const base=(mr.mimeType||mt||'audio/webm').split(';')[0], ext=base.includes('mp4')?'m4a':base.includes('ogg')?'ogg':'webm';
    const blob=new Blob(ch,{type:base});
    VR[k]={file:new File([blob],'voice-'+Date.now()+'.'+ext,{type:base}),dur:Math.round(dur),url:URL.createObjectURL(blob)};
    buzz('ok'); vrRender(k);
  };
  mr.start(250); buzz('tick'); vrRender(k);
}
function vrStop(k){const s=VR[k];if(s&&s.mr&&s.mr.state!=='inactive')s.mr.stop();}
function vrCancel(k){const s=VR[k];if(!s)return;s.cancel=true;if(s.mr&&s.mr.state!=='inactive')s.mr.stop();clearInterval(s.tm);delete VR[k];vrRender(k);}
function vrClear(k){const s=VR[k];if(s&&s.url)URL.revokeObjectURL(s.url);if(VPID==='p'+k)vpStop();delete VR[k];vrRender(k);}
async function vrUpload(k,btn){
  const v=VR[k]; if(!v||!v.file) return null;
  const u=await storeBig(v.file,btn,2*1024*1024);
  return u.startsWith('/f/')?{url:u,dur:v.dur}:{data:u,dur:v.dur};
}
['n','h','g'].forEach(vrRender);

function mediaHtml(o,k){
  let pdf='';
  if(o.pdf&&(o.pdf.data||o.pdf.url)){ PDFMAP[o.id]=o.pdf; pdf=`<div class="pdfrow"><span><i class="fa-solid fa-file-pdf"></i> ${esc(o.pdf.name||'ملف PDF')}</span><button type="button" class="pdfbtn" data-act="open" data-id="${o.id}">فتح</button><button type="button" class="pdfbtn" data-act="dl" data-id="${o.id}">تحميل</button></div>`; }
  return `<div class="media">${(o.images||[]).map((i,n)=>i.length<400?`<img class="zoomable" src="${esc(i)}" alt="صورة" loading="lazy" decoding="async">`:`<img class="zoomable lz" data-lk="${k}" data-lid="${o.id}" data-ln="${n}" alt="" decoding="async">`).join('')}${o.video?`<video controls playsinline preload="metadata" src="${o.video}"></video>`:''}</div>${pdf}${audioHtml(o)}`;
}
function openPdf(id,dl){
  const p=PDFMAP[id]; if(!p) return;
  if(p.url){
    if(!dl){ if(window.open(p.url,'_blank')) return; }
    const a=document.createElement('a'); a.href=p.url; a.download=p.name||'file.pdf'; document.body.appendChild(a); a.click(); a.remove(); return;
  }
  try{
    const b64=p.data.split(',')[1]||'', bin=atob(b64), u8=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++) u8[i]=bin.charCodeAt(i);
    const url=URL.createObjectURL(new Blob([u8],{type:'application/pdf'}));
    if(!dl){ const w=window.open(url,'_blank'); if(w) return; }
    const a=document.createElement('a'); a.href=url; a.download=p.name||'file.pdf'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch(_){ toast('تعذّر فتح الملف'); }
}
function renderPdf(k){ $(k+'PdfName').innerHTML=PDFS[k]?`<i class="fa-solid fa-file-pdf"></i> ${esc(PDFS[k].name)} (<bdi>${(PDFS[k].file.size/1048576).toFixed(1)}&nbsp;MB</bdi>) <button type="button" onclick="PDFS['${k}']=null;renderPdf('${k}')" title="إزالة" aria-label="إزالة الملف"><i class="fa-solid fa-xmark"></i></button>`:''; }
['n','h'].forEach(k=>{ $(k+'Pdf').onchange=e=>{
  const f=e.target.files[0]; e.target.value=''; if(!f) return;
  if(f.type!=='application/pdf'&&!/\.pdf$/i.test(f.name)) return toast('الملف المختار ليس PDF');
  if(f.size>25*1024*1024) return alert('ملف PDF أكبر من 25MB.');
  PDFS[k]={name:f.name.slice(0,80),file:f}; renderPdf(k);
}; });
const newsVisible=n=>{ const c=n.classType||'الكل'; if(me){ const f=$('nFilter').value||'ALL'; return f==='ALL'||(f==='الكل'?c==='الكل':c===f); } return c==='الكل'||c===myClass; };
function setNewsFilter(){
  const sel=$('nFilter'), keep=sel.value;
  sel.classList.toggle('hidden',!me);
  sel.innerHTML='<option value="ALL">كل الأخبار (عرض الإدارة)</option><option value="الكل">المرسلة للجميع</option>'+CLASSES.map(c=>`<option>${c}</option>`).join('');
  if(keep) sel.value=keep;
}
let pinSig='';
function renderPinStrip(){
  const wrap=$('pinWrap'), box=$('pinStrip'); if(!wrap||!box) return;
  const p=news.filter(n=>n.pinned&&newsVisible(n)).sort((a,b)=>b.ts-a.ts);
  const sig=p.map(n=>[n.id,n.ts,n.edited||0,String(n.content||'').length,(n.images||[]).length,n.classType||''].join('|')).join(';');
  if(sig===pinSig) return; pinSig=sig;
  wrap.classList.toggle('hidden',!p.length); if(!p.length){ box.innerHTML=''; return; }
  $('pinCnt').textContent=p.length;
  box.innerHTML=p.map(n=>{ const img=(n.images||[])[0], cls=(n.classType&&n.classType!=='الكل')?esc(n.classType):'للجميع';
    return `<div class="pcard${img?' hasimg':''}" data-id="${n.id}">${img?(img.length<400?`<img class="pimg" src="${esc(img)}" alt="" loading="lazy" decoding="async">`:`<img class="pimg lz" data-lk="news" data-lid="${n.id}" data-ln="0" alt="" decoding="async">`):''}<span class="ptag"><i class="fa-solid fa-thumbtack"></i> ${cls}</span><div class="ptxt">${esc(n.content||'')}</div><div class="pmeta"><span>${esc(n.pname||'الإدارة')}</span><span>${new Date(n.ts).toLocaleDateString('ar-IQ-u-nu-latn')}</span></div></div>`; }).join('');
  $('pinDots').innerHTML=p.length>1?p.map((_,i)=>`<i class="${i?'':'on'}"></i>`).join(''):'';
  box.scrollLeft=0; lazyImgs(box);
}
(function(){ const box=$('pinStrip'); if(!box) return;
  box.addEventListener('click',e=>{ const c=e.target.closest('.pcard'); if(!c) return;
    const find=()=>document.querySelector('#newsFeed .item[data-vid="'+c.dataset.id+'"]'); let el=find();
    if(!el){ $('qNews').value=''; renderNews(); el=find(); }
    if(el){ el.scrollIntoView({behavior:'smooth',block:'center'}); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); setTimeout(()=>el.classList.remove('flash'),1600); } });
  let raf=0; box.addEventListener('scroll',()=>{ cancelAnimationFrame(raf); raf=requestAnimationFrame(()=>{
    const cs=[...box.children]; if(!cs.length) return; const mid=box.getBoundingClientRect().left+box.clientWidth/2;
    let best=0,bd=1e9; cs.forEach((c,i)=>{ const r=c.getBoundingClientRect(), d=Math.abs(r.left+r.width/2-mid); if(d<bd){ bd=d; best=i; } });
    document.querySelectorAll('#pinDots i').forEach((d,i)=>d.classList.toggle('on',i===best)); }); },{passive:true});
})();
function renderNews(){
  const f=$('newsFeed'), q=($('qNews').value||'').trim().toLowerCase();
  schedBadges(); renderPinStrip(); if(!news.length&&loading('news')){ f.innerHTML=SKEL(3); f._h=null; return; }
  let l=news.filter(n=>(n.pinned||Date.now()-n.ts<=OLD)&&newsVisible(n));
  if(q) l=l.filter(n=>String(n.content||'').toLowerCase().includes(q)||String(n.pname||'').toLowerCase().includes(q));
  l=[...l].sort((x,y)=>(y.pinned?1:0)-(x.pinned?1:0)||y.ts-x.ts);
  if(!l.length){ f._h=null; f.innerHTML=(!live.news&&!q&&!loading('news'))?ERRST('الأخبار'):(q?EMPTY('fa-magnifying-glass','لا توجد نتائج','جرّب كلمات أخرى في البحث.'):EMPTY('fa-newspaper','لا توجد أخبار حالياً','عند نشر خبر جديد سيظهر هنا فوراً.')); return; }
  const html = l.map((n,i)=>`
    <div class="item${n.pinned?' pinned':''}" data-vk="news" data-vid="${n.id}" style="animation-delay:${Math.min(i,8)*.07}s">
      ${newTag('news',n.id)}
      ${canDel(n)?`<button class="del" data-t="news" data-id="${n.id}"><i class="fa-solid fa-trash"></i> حذف</button>`:''}
      ${canDel(n)?`<button class="edb" data-t="news" data-id="${n.id}"><i class="fa-solid fa-pen"></i> تعديل</button>`:''}
      ${isAdmin()?`<button class="pinb" data-id="${n.id}" data-p="${n.pinned?1:0}">${n.pinned?'إلغاء التثبيت':'<i class="fa-solid fa-thumbtack"></i> تثبيت'}</button>`:''}
      ${n.pinned?'<div class="pinbadge"><i class="fa-solid fa-thumbtack"></i> خبر مثبّت</div>':''}
      <div class="pinbadge" style="background:${(n.classType&&n.classType!=='الكل')?'var(--navy2)':'var(--gold)'};color:${(n.classType&&n.classType!=='الكل')?'#fff':'#0B192C'}">${(n.classType&&n.classType!=='الكل')?'<i class="fa-solid fa-graduation-cap"></i> '+esc(n.classType):'<i class="fa-solid fa-bullhorn"></i> للجميع'}</div>
      <div class="who"><img alt="" src="${avatarOf(n.pid)}"><div><div style="font-weight:700;color:var(--navy);font-size:.9rem">${esc(n.pname||'الإدارة')}</div><div style="font-size:.78rem;color:var(--mut)">${new Date(n.ts).toLocaleDateString('ar-IQ-u-nu-latn')}</div></div></div>
      <p style="white-space:pre-line">${esc(n.content)}</p>${mediaHtml(n,'news')}${viewsBadge('news',n.id)}${n.edited?'<span class="vw"><i class="fa-solid fa-pen"></i> معدّل</span>':''}
    </div>`).join('');
  if(setHtml(f,html)) lazyImgs(f);
  watch();
}

/* ===== عدّاد المشاهدات (طالب فريد = جهاز فريد؛ مشاهدات الكادر لا تُحتسب) ===== */
const vc=(k,id)=>Object.keys(((views[k]||{})[id])||{}).length;
const viewsBadge=(k,id)=>me?`<span class="vw" data-vb="${k}:${id}"><i class="fa-regular fa-eye"></i> <span>${vc(k,id)}</span></span>`:'';
function updViews(){ document.querySelectorAll('[data-vb]').forEach(el=>{ const [k,id]=el.dataset.vb.split(':'); const n=el.querySelector('span'); if(n) n.textContent=vc(k,id); else el.textContent=vc(k,id); }); }
function startViews(){ if(viewsOn) return; viewsOn=true; R('views').on('value',s=>{ views=s.val()||{}; updViews(); renderStats(); },()=>{}); }
const vio = 'IntersectionObserver' in window ? new IntersectionObserver(es=>es.forEach(en=>{
  if(!en.isIntersecting||!(en.intersectionRatio>=.5||en.intersectionRect.height>=innerHeight*.45)) return; vio.unobserve(en.target); markSeen(en.target.dataset.vk,en.target.dataset.vid); markView(en.target.dataset.vk,en.target.dataset.vid);
}),{threshold:[0,.1,.25,.5,.75]}) : null;
function watch(){ if(me||!vio) return; document.querySelectorAll('[data-vk]').forEach(el=>vio.observe(el)); }
function markView(k,id){
  if(me||!id||!navigator.onLine) return;
  const key='furat_v_'+k+'_'+id; try{ if(localStorage.getItem(key)) return; }catch(_){}
  R('views/'+k+'/'+id+'/'+DEV).set(1).then(()=>{ try{ localStorage.setItem(key,'1'); }catch(_){} }).catch(()=>{});
}

/* ===== تعديل المنشورات: النص + حذف صور محددة أو كلها ===== */
let EI=null;
const EF={news:'content',homeworks:'details',grades:'note'};
const itemOf=(t,id)=>({news:newsAll,homeworks:hws,grades:gradesAll}[t]||[]).find(x=>x.id===id);
function openEditItem(t,id){
  const it=itemOf(t,id); if(!it||!canDel(it)) return;
  EI={t,id,imgs:[...(it.images||[])],video:it.video||'',pdf:it.pdf||null,oldVideo:it.video||'',oldPdf:it.pdf||null,audio:it.audio||null,oldAudio:it.audio||null,oldText:it[EF[t]]||'',oldN:(it.images||[]).length};
  $('eiTitle').innerHTML='<i class="fa-solid fa-pen-to-square"></i> '+{news:'تعديل الخبر',homeworks:'تعديل الواجب',grades:'تعديل الدرجات'}[t];
  $('eiText').value=EI.oldText; $('eiAll').classList.toggle('hidden',t==='grades');
  eiRender(); show('editItemM');
}
function eiRender(){
  $('eiImgs').innerHTML=EI.imgs.length?EI.imgs.map((src,i)=>`<div><img class="zoomable" src="${src}" alt="صورة"><button type="button" onclick="eiDelImg(${i})" title="حذف هذه الصورة" aria-label="حذف هذه الصورة"><i class="fa-solid fa-xmark"></i></button></div>`).join(''):'<span style="color:var(--mut);font-size:.85rem">لا توجد صور.</span>';
  if(EI.t!=='grades') $('eiAll').classList.toggle('hidden',!EI.imgs.length);
  let x='';
  if(EI.video) x+='<div class="pdfrow"><span><i class="fa-solid fa-film"></i> فيديو مرفق</span><button type="button" class="pdfbtn" style="background:var(--red)" onclick="EI.video=\'\';eiRender()">حذف الفيديو</button></div>';
  if(EI.pdf) x+='<div class="pdfrow"><span><i class="fa-solid fa-file-pdf"></i> '+esc(EI.pdf.name||'ملف PDF')+'</span><button type="button" class="pdfbtn" style="background:var(--red)" onclick="EI.pdf=null;eiRender()">حذف الملف</button></div>';
  if(EI.audio) x+='<div class="pdfrow"><span><i class="fa-solid fa-microphone"></i> رسالة صوتية</span><button type="button" class="pdfbtn" style="background:var(--red)" onclick="EI.audio=null;eiRender()">حذف الصوت</button></div>';
  $('eiExtra').innerHTML=x;
}
function eiDelImg(i){
  if(EI.t==='grades'&&EI.imgs.length<=1) return toast('يجب أن تبقى صورة واحدة على الأقل. لحذف الدرجات كلها استخدم زر «حذف».');
  EI.imgs.splice(i,1); eiRender();
}
function eiClear(){ if(EI.imgs.length&&confirm('حذف كل الصور من هذا المنشور؟')){ EI.imgs=[]; eiRender(); } }
async function saveItemEdit(e){
  e.preventDefault(); if(!EI) return;
  const it=itemOf(EI.t,EI.id); if(!it||!canDel(it)){ hide('editItemM'); return; }
  const text=$('eiText').value.trim();
  if(EI.t!=='grades'&&!text) return toast('اكتب النص أولاً');
  if(EI.t==='grades'&&!EI.imgs.length) return toast('يجب أن تبقى صورة واحدة على الأقل');
  const removedImgs=EI.oldN-EI.imgs.length, vidGone=EI.oldVideo&&!EI.video, pdfGone=EI.oldPdf&&!EI.pdf, audGone=EI.oldAudio&&!EI.audio;
  if(text===EI.oldText&&!removedImgs&&!vidGone&&!pdfGone&&!audGone){ hide('editItemM'); return toast('لم يتغير شيء'); }
  const upd={edited:Date.now()};
  upd[EF[EI.t]]=text||null;
  if(removedImgs) upd.images=EI.imgs.length?EI.imgs:null;
  if(vidGone) upd.video=null;
  if(pdfGone) upd.pdf=null; if(audGone) upd.audio=null;
  const b=$('eiSave'); b.disabled=true;
  try{
    await R(EI.t+'/'+EI.id).update(upd);
    const gone=[]; if(vidGone) gone.push(...fileKeys({video:EI.oldVideo})); if(pdfGone) gone.push(...fileKeys({pdf:EI.oldPdf})); if(audGone) gone.push(...fileKeys({audio:EI.oldAudio}));
    if(gone.length) deleteFiles(gone);
    const parts=[]; if(text!==EI.oldText) parts.push('تعديل النص'); if(removedImgs) parts.push('حذف '+removedImgs+' صورة'); if(vidGone) parts.push('حذف الفيديو'); if(pdfGone) parts.push('حذف الملف'); if(audGone) parts.push('حذف الصوت');
    logAct('تعديل',EI.t,String(text||it[EF[EI.t]]||'').slice(0,60)+' ['+parts.join('، ')+']'+(it.pname&&it.pid!==me.id?' (ناشره: '+it.pname+')':''));
    hide('editItemM'); buzz('ok'); toast('تم حفظ التعديل'); EI=null;
  }catch(err){ dbErr(err); }
  finally{ b.disabled=false; }
}

/* ===== سجل الإجراءات ===== */
const KLBL={news:'خبر',homeworks:'واجب',grades:'درجات',users:'حساب كادر',schedule:'الجدول'}, ACOL={'حذف':'#B91C1C','نشر':'#2E8B57','تثبيت':'#B8860B','إلغاء تثبيت':'#6B7280','إضافة':'#1E3E62','تعديل':'#1E3E62'};
function logAct(act,kind,detail){
  if(!me) return;
  try{ R('logs').push({ts:Date.now(),uid:me.id,name:me.name,role:me.role,act,kind:kind||'',detail:String(detail||'').replace(/\s+/g,' ').slice(0,150)}).catch(()=>{}); }catch(_){}
}
function startLogs(){ if(logsOn||!isAdmin()) return; logsOn=true; R('logs').limitToLast(300).on('value',s=>{ logsAll=toArr(s).sort((a,b)=>b.ts-a.ts); renderLogs(); },()=>{}); }
function renderLogs(){
  const b=$('logBox'); if(!b||!isAdmin()) return;
  const k=$('logKind').value, q=($('qLog').value||'').trim().toLowerCase();
  const l=logsAll.filter(x=>(!k||x.kind===k)&&(!q||[x.name,x.detail,x.act].some(v=>String(v||'').toLowerCase().includes(q)))).slice(0,150);
  b.innerHTML=l.length?l.map(x=>`<div class="logrow"><b>${esc(x.name)}</b><span class="la" style="background:${ACOL[x.act]||'#1E3E62'}">${esc(x.act)}</span>${esc(KLBL[x.kind]||x.kind)}${x.detail?`<div>${esc(x.detail)}</div>`:''}<small>${new Date(x.ts).toLocaleString('ar-IQ-u-nu-latn')}</small></div>`).join(''):'<p style="text-align:center;color:var(--mut);padding:1rem">لا توجد سجلات.</p>';
}

/* ===== الحضور والإحصائيات (الجهاز = طالب، ولا يُحتسب جهاز الكادر) ===== */
function presence(){
  if(me||!connected) return;
  const o={cls:myClass||'',ts:Date.now()}, r=R('online/'+DEV);
  try{ r.onDisconnect().remove().then(()=>r.set(o)).catch(()=>{}); R('devices/'+DEV).set(o).catch(()=>{}); }catch(_){}
}
function startStats(){
  if(statsOn||!isAdmin()) return; statsOn=true;
  R('online').on('value',s=>{ online=s.val()||{}; renderStats(); },()=>{});
  R('devices').on('value',s=>{ devices=s.val()||{}; renderStats(); },()=>{});
}
function renderStats(){
  const b=$('statsBox'); if(!b||!isAdmin()) return;
  const dv=Object.entries(devices).map(([id,o])=>({id,cls:o.cls||''})), on=Object.entries(online).map(([id,o])=>({id,cls:o.cls||''}));
  const cnt=(a,c)=>a.filter(x=>x.cls===c).length;
  let h=`<div class="stl"><b><i class="live-dot" aria-hidden="true"></i> المتصلون الآن</b><b>${on.length}</b></div><div class="stl"><b><i class="fa-solid fa-mobile-screen"></i> الأجهزة المسجّلة (طلاب)</b><b>${dv.length}</b></div>`;
  h+='<div class="sth">حسب الصف (متصل / مسجّل)</div>'+CLASSES.map(c=>`<div class="stl"><span>${c}</span><span>${cnt(on,c)} / ${cnt(dv,c)}</span></div>`).join('');
  const nc=cnt(dv,''); if(nc) h+=`<div class="stl"><span>بدون صف محدد</span><span>${cnt(on,'')} / ${nc}</span></div>`;
  const top=newsAll.map(n=>({n,c:vc('news',n.id)})).filter(x=>x.c>0).sort((a,b)=>b.c-a.c).slice(0,5);
  h+='<div class="sth"><i class="fa-solid fa-chart-line"></i> أكثر الأخبار مشاهدة</div>'+(top.length?top.map(x=>`<div class="stl"><span>${esc(String(x.n.content||'').slice(0,50))}…</span><b><i class="fa-regular fa-eye"></i> ${x.c}</b></div>`).join(''):'<div style="color:var(--mut);font-size:.85rem">لا توجد مشاهدات بعد.</div>');
  const pin=newsAll.filter(n=>n.pinned);
  h+='<div class="sth"><i class="fa-solid fa-thumbtack"></i> الإعلانات المثبّتة: من لم يطّلع عليها</div>';
  h+=pin.length?pin.map(n=>{
    const c=n.classType||'الكل', targets=dv.filter(d=>c==='الكل'||d.cls===c), seen=(views.news&&views.news[n.id])||{}, un=targets.filter(d=>!seen[d.id]).length, ok=targets.length-un, pc=targets.length?Math.round(ok/targets.length*100):0;
    return `<div style="margin-bottom:.7rem"><div class="stl" style="border:0"><span>${esc(String(n.content||'').slice(0,50))}… <small>(${c==='الكل'?'للجميع':esc(c)})</small></span><b>${ok}/${targets.length}</b></div><div class="stbar"><i style="width:${pc}%"></i></div><small style="color:var(--mut)">لم يطّلع: ${un} جهاز</small></div>`;
  }).join(''):'<div style="color:var(--mut);font-size:.85rem">ثبّت خبراً من قائمة الأخبار ليظهر هنا.</div>';
  h+='<div style="font-size:.78rem;color:var(--mut);margin-top:.7rem">الأرقام تقريبية: كل جهاز يُحتسب طالباً واحداً، ومن لم يفتح التطبيق بعد لا يظهر.</div>';
  b.innerHTML=h;
}

/* ===== حذف تلقائي للأخبار والدرجات والمواعيد القديمة (يعمل عند دخول المدير/المعاون) ===== */
let purging=false, sweptOld=false;
function purgeOld(){
  if(!isAdmin()||purging||!srvOk) return; purging=true; const now=srvNow(), jobs=[];
  newsAll.filter(x=>!x.pinned&&now-x.ts>OLD).forEach(x=>{ jobs.push(R('news/'+x.id).remove(),R('views/news/'+x.id).remove()); deleteFiles(fileKeys(x)); });
  gradesAll.filter(x=>now-x.ts>OLD).forEach(x=>jobs.push(R('grades/'+x.id).remove(),R('views/grades/'+x.id).remove()));
  Object.entries(devices).filter(([,o])=>now-(o.ts||0)>90*864e5).forEach(([id])=>jobs.push(R('devices/'+id).remove()));
  if(!logsPurged){ logsPurged=true; R('logs').orderByChild('ts').endAt(now-OLD).once('value').then(sn=>sn.forEach(c=>{ c.ref.remove(); })).catch(()=>{}); }
  if(!sweptOld){ sweptOld=true;
    /* القوائم محدودة بآخر العناصر، لذا نفحص أقدم 25 خبراً/درجة مرة واحدة لحذف ما تجاوز 60 يوماً — الواجبات مستثناة: تُؤرشف ولا تُحذف */
    ['news','grades'].forEach(k=>R(k).limitToFirst(25).once('value').then(sn=>sn.forEach(c=>{
      const o=c.val()||{}; if(o.pinned||!o.ts||now-o.ts<=OLD) return;
      c.ref.remove(); R('views/'+k+'/'+c.key).remove().catch(()=>{}); deleteFiles(fileKeys(o));
    })).catch(()=>{}));
  }
  Promise.allSettled(jobs).finally(()=>{ purging=false; });
}

/* ===== التقاط/اختيار صور (أخبار + واجبات + صورة الكادر) ===== */
const PICS={n:[],h:[]}; let sAvData='';
function renderPics(k){
  $(k+'Thumbs').innerHTML=PICS[k].map((src,i)=>`<div><img class="zoomable" src="${src}" alt="صورة"><button type="button" onclick="picDel('${k}',${i})" title="حذف" aria-label="حذف الصورة"><i class="fa-solid fa-xmark"></i></button></div>`).join('');
}
function picDel(k,i){ PICS[k].splice(i,1); renderPics(k); }
async function addPics(k,files){
  for(const f of files){
    if(PICS[k].length>=8){ toast('الحد الأقصى 8 صور'); break; }
    try{ PICS[k].push(await compress(f)); }catch(_){ toast('تعذّر قراءة إحدى الصور'); }
  }
  renderPics(k);
}
['n','h'].forEach(k=>{ $(k+'Cam').onchange=$(k+'Pick').onchange=async e=>{ await addPics(k,[...e.target.files]); e.target.value=''; }; });
$('sAv').onchange=$('sCam').onchange=async e=>{
  const f=e.target.files[0]; e.target.value='';
  if(f){ try{ sAvData=await compress(f,200); const p=$('sPrev'); p.src=sAvData; p.classList.remove('hidden'); }catch(_){ toast('تعذّر قراءة الصورة'); } }
};

/* ===== رفع الملفات الكبيرة إلى Cloudflare R2 عبر الـ Worker ===== */
const VMAX=90*1024*1024;
const MIMEFIX=f=>{ if(f.type) return f.type; const e=(f.name.split('.').pop()||'').toLowerCase(); return ({mp4:'video/mp4',mov:'video/quicktime',webm:'video/webm','3gp':'video/3gpp',mkv:'video/x-matroska',pdf:'application/pdf'})[e]||''; };
function uploadR2(file,onProg){
  return new Promise((res,rej)=>{
    const x=new XMLHttpRequest(); x.open('POST','/upload');
    x.setRequestHeader('X-Uid',me.id); x.setRequestHeader('X-Ph',me.passHash);
    x.setRequestHeader('X-Name',encodeURIComponent(file.name));
    x.setRequestHeader('Content-Type',MIMEFIX(file));
    x.upload.onprogress=e=>{ if(e.lengthComputable&&onProg) onProg(Math.round(e.loaded/e.total*100)); };
    x.onload=()=>{ let j={}; try{ j=JSON.parse(x.responseText); }catch(_){}
      if(x.status===200&&j.url) res(j.url); else { const er=new Error(j.error||('خطأ '+x.status)); er.code=x.status; rej(er); } };
    x.onerror=()=>{ const er=new Error('انقطع الاتصال أثناء الرفع'); er.code=0; rej(er); };
    x.send(file);
  });
}
/* يرجع رابط R2؛ وإن لم يكن R2 مفعّلاً يخزّن الملف الصغير داخل القاعدة كما كان */
async function storeBig(file,btn,inlineMax){
  const old=btn.innerHTML;
  try{
    if(navigator.onLine && connected!==false){
      try{ return await uploadR2(file,pc=>{ btn.textContent='رفع '+pc+'%'; }); }
      catch(e){ if(e.code!==501&&e.code!==404&&e.code!==0) throw e; }
    }
    if(file.size<=inlineMax) return await readFile(file);
    throw new Error('تعذّر رفع الملف الكبير. تأكد من الإنترنت ومن تفعيل R2.');
  }finally{ btn.innerHTML=old; }
}
const fileKeys=o=>[o&&o.video, o&&o.pdf&&o.pdf.url, o&&o.audio&&o.audio.url].filter(u=>typeof u==='string'&&u.startsWith('/f/')).map(u=>u.slice(3));
function deleteFiles(keys){
  if(!me||!keys.length) return;
  keys.forEach(key=>{ fetch('/delete-file',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:me.id,ph:me.passHash,key})}).catch(()=>{}); });
}

async function publish(kind, data, pk, vid, btn, label, pushInfo){
  if(!me) return;
  btn.disabled=true; btn.classList.add('busy');
  try{
    const v=vid.files[0];
    if(v && v.size>VMAX){ alert('الفيديو أكبر من 90MB'); return false; }
    const images=[...PICS[pk]];
    const video=v?await storeBig(v,btn,4*1024*1024):null;
    const o={...data,ts:Math.round(srvNow()),pid:me.id,pname:me.name};
    if(images.length) o.images=images; if(video) o.video=video;
    if(PDFS[pk]){ const pf=PDFS[pk], u=await storeBig(pf.file,btn,1.5*1024*1024); o.pdf=u.startsWith('/f/')?{name:pf.name,url:u}:{name:pf.name,data:u}; }
    const au=await vrUpload(pk,btn); if(au) o.audio=au;
    const r=await submitPost(kind,o,pushInfo);
    PICS[pk]=[]; renderPics(pk); vid.value=''; PDFS[pk]=null; renderPdf(pk); vrClear(pk);
    logAct('نشر',kind,(data.content||data.subject||'')+(data.classType&&data.classType!=='الكل'?' • '+data.classType:' • للجميع')+(o.pdf?' [PDF]':'')+(o.audio?' [صوت]':''));
    if(r==='ok'){ buzz('ok'); toast('تم النشر بنجاح'+(label?' '+label:'')); } else buzz('tick');
    return true;
  }catch(err){ alert('فشل النشر: '+err.message); return false; }
  finally{ btn.disabled=false; btn.classList.remove('busy'); }
}
async function pubNews(e,mode){
  const content=$('nText').value.trim();
  if(!content) return toast('اكتب نص الخبر أولاً');
  const classType = mode==='all' ? 'الكل' : $('nClass').value;
  if(mode!=='all' && !classType) return toast('اختر الصف أولاً');
  const btn=e.currentTarget||e.target.closest('button');
  const title = mode==='all' ? 'خبر جديد من إعدادية الفرات' : 'خبر جديد - '+classType;
  if(await publish('news',{content,classType},'n',$('nVid'),btn,'',[title, content.slice(0,100), mode==='all'?undefined:classType])){
    $('nText').value=''; $('nFilter').value=classType==='الكل'?'الكل':classType; renderNews();
  }
}

/* ===== الواجبات ===== */
function hwLeft(h){ const d=Math.ceil((HW_TTL-(srvNow()-(+h.ts||0)))/864e5); return d<=1?'ينتقل إلى الأرشيف خلال يوم':'يبقى ظاهراً '+d+' يوماً ثم يُؤرشف'; }
function renderHw(){
  const c=$('hFilter').value||CLASSES[0], q=($('qHw').value||'').trim().toLowerCase(), f=$('hwFeed');
  schedBadges(); if(!hws.length&&loading('hws')){ f.innerHTML=SKEL(3); f._h=null; return; }
  let l=hws.filter(h=>h.classType===c);
  if(q) l=l.filter(h=>[h.subject,h.details,h.pname].some(v=>String(v||'').toLowerCase().includes(q)));
  if(!l.length){ f._h=null; f.innerHTML=(!live.hws&&!q&&!loading('hws'))?ERRST('الواجبات'):(q?EMPTY('fa-magnifying-glass','لا توجد نتائج','جرّب كلمات أخرى في البحث.'):EMPTY('fa-book-open','لا توجد واجبات لهذه الشعبة','ستظهر الواجبات هنا عندما ينشرها المدرسون.')); return; }
  const html = l.map((h,i)=>`
    <div class="item hw" data-vk="homeworks" data-vid="${h.id}" style="animation-delay:${Math.min(i,8)*.07}s">
      ${newTag('homeworks',h.id)}
      ${canDel(h)?(isMgr()?`<button class="del" data-t="homeworks" data-id="${h.id}"><i class="fa-solid fa-trash"></i> حذف</button>`:`<button class="del" data-t="homeworks" data-id="${h.id}"><i class="fa-solid fa-box-archive"></i> أرشفة</button>`):''}
      ${canDel(h)?`<button class="edb" data-t="homeworks" data-id="${h.id}"><i class="fa-solid fa-pen"></i> تعديل</button>`:''}
      <div class="who"><img alt="" src="${avatarOf(h.pid)}"><div><div style="font-weight:700;color:var(--navy);font-size:.88rem">مادة ${esc(h.subject)} - ${esc(h.pname||'المدرس')}</div><div style="font-size:.78rem;color:var(--mut)">شعبة: ${esc(h.classType)}</div></div></div>
      <p style="white-space:pre-line;margin-bottom:.4rem">${esc(h.details)}</p>${mediaHtml(h,'homeworks')}
      <span class="ttl-note"><i class="fa-regular fa-clock"></i> ${hwLeft(h)}</span>${viewsBadge('homeworks',h.id)}${h.edited?'<span class="vw"><i class="fa-solid fa-pen"></i> معدّل</span>':''}
    </div>`).join('');
  if(setHtml(f,html)) lazyImgs(f);
  watch();
}
/* حذف واجب: المدرس/المعاون ينقله للأرشيف فقط؛ المدير وحده يحذف نهائياً (والمرفقات تبقى لأن نسخاً مؤرشفة قد تستخدمها) */
function hwRemove(id,it,det){
  if(isMgr()){
    R('homeworks/'+id).remove().then(()=>{ R('views/homeworks/'+id).remove().catch(()=>{}); logAct('حذف','homeworks',det); toast('تم حذف الواجب نهائياً'); }).catch(dbErr);
  } else {
    R('homeworks/'+id).update({hid:Math.round(srvNow()),hidBy:me.name||''}).then(()=>{ logAct('أرشفة','homeworks',det); toast('تم نقل الواجب إلى الأرشيف'); }).catch(dbErr);
  }
}
async function pubHw(e){
  e.preventDefault();
  const classType=$('hClass').value, subject=$('hSubj').value.trim(), details=$('hText').value.trim();
  if(await publish('homeworks',{classType,subject,details},'h',$('hVid'),e.target.querySelector('button'),'',['واجب جديد - '+classType, 'مادة '+subject, classType])){
    $('hSubj').value=''; $('hText').value=''; $('hFilter').value=classType; renderHw();
  }
}

/* ===== الحذف (يعمل مباشرة بدون إعادة تسجيل دخول) ===== */
document.addEventListener('click', e=>{
  const d=e.target.closest('.del');
  const ed=e.target.closest('.edb');
  if(ed){ openEditItem(ed.dataset.t,ed.dataset.id); return; }
  const pb=e.target.closest('.pdfbtn');
  if(pb){ openPdf(pb.dataset.id,pb.dataset.act==='dl'); return; }
  if(d){ if(confirm(d.dataset.t==='homeworks'&&!isMgr()?'إخفاء هذا الواجب عن الطلاب ونقله إلى الأرشيف؟ (الحذف النهائي للمدير فقط)':'هل تريد الحذف؟')){
      const t=d.dataset.t, id=d.dataset.id, it=({news:newsAll,homeworks:hws,grades:gradesAll}[t]||[]).find(x=>x.id===id)||{};
      const det=String(it.content||it.details||it.subject||'').slice(0,80)+(it.pname&&it.pid!==(me&&me.id)?' (ناشره: '+it.pname+')':'');
      if(t==='homeworks'){ hwRemove(id,it,det); return; }
      R(t+'/'+id).remove().then(()=>{ deleteFiles(fileKeys(it)); R('views/'+t+'/'+id).remove().catch(()=>{}); logAct('حذف',t,det); toast('تم الحذف'); }).catch(dbErr);
    } return; }
  const pn=e.target.closest('.pinb');
  if(pn){ if(!isAdmin()) return; const was=pn.dataset.p==='1'; const nn=newsAll.find(x=>x.id===pn.dataset.id)||{}; R('news/'+pn.dataset.id).update({pinned:was?null:true}).then(()=>{ logAct(was?'إلغاء تثبيت':'تثبيت','news',String(nn.content||'').slice(0,80)); buzz('pin'); toast(was?'أُلغي التثبيت':'تم تثبيت الخبر في الأعلى'); }).catch(dbErr); return; }
  if(e.target.classList.contains('zoomable')) openLb(e.target.src);
});

/* ===== إدارة الكادر ===== */
function renderStaff(){
  const b=$('staffBody'); if(!b||!isAdmin()){ if(b) b.innerHTML=''; return; }
  const T={manager:'مدير',vice:'معاون',teacher:'مدرس'};
  b.innerHTML = users.map(s=>`<tr>
    <td><img class="tb-av" alt="" src="${s.avatar||PH}"></td>
    <td><b>${esc(s.name)}</b></td>
    <td><span class="role-chip r-${s.role||'teacher'}">${T[s.role]||'مدرس'}</span></td>
    <td>${esc(s.username)}</td>
    <td><button type="button" class="tb-act" onclick="openEdit('${s.id}')" aria-label="تعديل حساب ${esc(s.name)}" title="تعديل"><i class="fa-solid fa-pen"></i></button>
    ${(s.role!=='manager'||me.role==='manager')&&s.id!==me.id?` <button type="button" class="tb-act danger" onclick="delStaff('${s.id}')" aria-label="حذف حساب ${esc(s.name)}" title="حذف"><i class="fa-solid fa-trash-can"></i></button>`:''}</td></tr>`).join('');
}
async function addStaff(e){
  e.preventDefault();
  if(!isAdmin()) return alert('فقط المدير والمعاون يستطيعان إضافة كادر!');
  const username=$('sUser').value.trim(), pass=$('sPass').value.trim();
  if(!okName(username)) return alert('لا يُسمح بمسافة أو شارحة أو فاصلة في اسم المستخدم!');
  if(users.some(u=>u.username===username)) return alert('اسم المستخدم مستخدم مسبقاً!');
  if(pass.length<MINPASS) return alert('كلمة السر يجب ألا تقل عن '+MINPASS+' أحرف');
  if($('sRole').value==='manager' && me.role!=='manager') return alert('فقط المدير يستطيع إنشاء حساب مدير!');
  try{
    const c=await makeCred(pass);
    await R('users').push().set({name:$('sName').value.trim(),role:$('sRole').value,username,...c,avatar:sAvData||''});
    logAct('إضافة','users',$('sName').value.trim()+' ('+$('sRole').value+')');
    e.target.reset(); sAvData=''; $('sPrev').classList.add('hidden'); toast('تم إنشاء الحساب');
  }catch(err){ alert(err.message); }
}
function openEdit(id){
  const s=users.find(u=>u.id===id); if(!s) return;
  if(s.role==='manager' && me.role!=='manager' && id!==me.id) return alert('فقط المدير يستطيع تعديل حساب المدير!');
  $('eId').value=id; $('eName').value=s.name; $('eUser').value=s.username; $('ePass').value=''; $('eRole').value=s.role; show('editM');
}
async function saveEdit(e){
  e.preventDefault();
  const id=$('eId').value, username=$('eUser').value.trim(), np=$('ePass').value.trim(), role=$('eRole').value;
  const t=users.find(u=>u.id===id);
  if(me.role!=='manager' && ((t&&t.role==='manager'&&id!==me.id) || role==='manager' && (!t||t.role!=='manager'))) return alert('فقط المدير يستطيع هذا الإجراء!');
  if(!okName(username)) return alert('لا يُسمح بمسافة أو شارحة أو فاصلة في اسم المستخدم!');
  if(users.some(u=>u.username===username&&u.id!==id)) return alert('اسم المستخدم مستخدم مسبقاً!');
  const upd={name:$('eName').value.trim(),username,role};
  try{
    if(np){
      if(np.length<MINPASS) return alert('كلمة السر يجب ألا تقل عن '+MINPASS+' أحرف');
      Object.assign(upd,await makeCred(np)); upd.password=null;
      if(id===me.id){ me.passHash=upd.passHash; me.salt=upd.salt; saveSession(); }
    }
    await R('users/'+id).update(upd);
    logAct('تعديل','users',upd.name+(np?' (تغيير كلمة السر)':''));
    hide('editM'); toast('تم الحفظ');
  }catch(err){ alert(err.message); }
}
function delStaff(id){ const u=users.find(x=>x.id===id); if(confirm('حذف هذا الحساب؟')) R('users/'+id).remove().then(()=>{ logAct('حذف','users',u?u.name:id); toast('تم الحذف'); }); }

/* ===== البروفايل ===== */
let newAv=null;
function openProfile(){ $('pName').value=me.name; $('pPass').value=''; $('pPrev').src=me.avatar||PH; newAv=null; show('profM'); }
$('pAv').onchange=$('pCam').onchange=async e=>{ const f=e.target.files[0]; if(f){ try{ newAv=await compress(f,200); $('pPrev').src=newAv; }catch(_){ toast('تعذّر قراءة الصورة'); } } e.target.value=''; };
async function saveProfile(e){
  e.preventDefault();
  const u={name:$('pName').value.trim()}, np=$('pPass').value.trim(); if(newAv) u.avatar=newAv;
  try{
    if(np){
      if(np.length<MINPASS) return alert('كلمة السر يجب ألا تقل عن '+MINPASS+' أحرف');
      Object.assign(u,await makeCred(np)); u.password=null; me.passHash=u.passHash; me.salt=u.salt;
    }
    me.name=u.name; saveSession();
    await R('users/'+me.id).update(u); hide('profM'); buzz('ok'); toast('تم تحديث البروفايل');
  }catch(err){ alert(err.message); }
}

/* ===== زر تشغيل/إيقاف الإشعارات (للطلاب فقط؛ يختفي عند تسجيل دخول الكادر) ===== */
const NF={os:null,st:'default'};
function nfUpdate(){
  const b=$('notifBtn'); if(!b) return;
  b.classList.toggle('hidden',!!me); if(me) return;
  let st='default';
  if(!('Notification' in window)||!('serviceWorker' in navigator)) st='unsupported';
  else if(Notification.permission==='denied') st='denied';
  else if(Notification.permission==='granted'){ let on=true; try{ if(NF.os) on=!!NF.os.User.PushSubscription.optedIn; }catch(_){} st=on?'on':'off'; }
  NF.st=st;
  const M={on:['nb-on','fa-bell','الإشعارات مفعّلة — اضغط للإيقاف'],off:['nb-off','fa-bell-slash','الإشعارات متوقفة — اضغط للتفعيل'],default:['nb-warn','fa-bell','فعّل الإشعارات لتصلك أخبار صفك'],denied:['nb-bad','fa-bell-slash','الإشعارات محظورة من المتصفح'],unsupported:['nb-off','fa-bell-slash','المتصفح لا يدعم الإشعارات']}[st];
  b.className='lbtn ic '+M[0]; b.title=M[2]; b.setAttribute('aria-label',M[2]); b.innerHTML='<i class="fa-solid '+M[1]+'"></i>';
}
const inApp=()=>{ try{ return matchMedia('(display-mode: standalone)').matches||matchMedia('(display-mode: fullscreen)').matches||matchMedia('(display-mode: minimal-ui)').matches||document.referrer.startsWith('android-app://')||navigator.standalone===true; }catch(_){ return false; } };
const nfAndroid=()=>/Android/i.test(navigator.userAgent);
function openInChrome(){
  const u=new URL(location.href); u.searchParams.set('push','1');
  location.href='intent://'+u.host+u.pathname+u.search+'#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent(u.href)+';end';
}
function nfAskChrome(msg){
  if(confirm(msg+'\n\nسنفتح الموقع في Chrome لتفعيل الإشعارات مرة واحدة فقط، ثم ارجع للتطبيق وستجدها مفعّلة. متابعة؟')) openInChrome();
}
async function nfClick(){
  if(me) return; nfUpdate();
  const os=NF.os, app=inApp(), droid=nfAndroid();
  if(NF.st==='unsupported'){
    if(droid) return nfAskChrome('هذه النافذة لا تدعم تفعيل الإشعارات مباشرة.');
    return alert('هذا المتصفح لا يدعم الإشعارات.\nعلى الآيفون: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»، وافتح الموقع من الأيقونة.');
  }
  if(NF.st==='denied'){
    if(app&&droid) return nfAskChrome('تعذّر تفعيل الإشعارات داخل التطبيق.');
    return alert('الإشعارات محظورة لهذا الموقع.\nلتفعيلها: اضغط على القفل أو النقاط ⋮ بجانب رابط الموقع ← إعدادات الموقع ← الإشعارات ← السماح، ثم أعد تحميل الصفحة.');
  }
  if(!os) return toast('انتظر لحظة حتى تجهز خدمة الإشعارات ثم أعد المحاولة');
  try{
    if(NF.st==='on'){ if(confirm('إيقاف إشعارات هذا الجهاز؟ لن تصلك أخبار صفك وواجباته.')){ await os.User.PushSubscription.optOut(); buzz('tick'); toast('أُوقفت الإشعارات'); } }
    else{
      if(!myClass){ openClass(); toast('اختر صفك أولاً لتصلك إشعاراته'); }
      if(Notification.permission!=='granted') await os.Notifications.requestPermission();
      if(Notification.permission==='granted'){ await os.User.PushSubscription.optIn(); setClassTag(); buzz('ok'); luxNotify('تم تفعيل الإشعارات','ستصلك أخبار '+(myClass||'صفك')+' وواجباته فوراً',{icon:'fa-bell',kicker:'الإشعارات'}); luxConfetti(); }
      else if(app&&droid){ nfUpdate(); return nfAskChrome('لم يظهر طلب الإذن داخل التطبيق.'); }
    }
  }catch(e){ console.warn('nf',e); toast('تعذّر تغيير حالة الإشعارات'); }
  nfUpdate();
}
/* عند الفتح من التطبيق عبر Chrome: زر واحد لتفعيل الإشعارات ثم العودة */
(function(){
  const q=new URLSearchParams(location.search); if(q.get('push')!=='1') return;
  q.delete('push'); try{ history.replaceState(null,'',location.pathname+(q.toString()?'?'+q.toString():'')+location.hash); }catch(_){}
  if(inApp()) return;
  setTimeout(()=>{
    if(me) return;
    const b=document.createElement('button'); b.id='pushGo'; b.className='bp';
    b.style.cssText='position:fixed;left:6%;right:6%;top:42%;z-index:6800;font-size:1.1rem;padding:1.2rem;box-shadow:0 12px 40px rgba(0,0,0,.5);width:auto';
    b.innerHTML='<i class="fa-solid fa-bell"></i> اضغط هنا لتفعيل الإشعارات';
    b.onclick=async()=>{ await nfClick(); if(Notification.permission==='granted'){ b.remove(); alert('تم تفعيل الإشعارات\nارجع الآن إلى التطبيق، وستجدها مفعّلة.'); } };
    document.body.appendChild(b);
  },1800);
})();
OneSignalDeferred.push(os=>{
  NF.os=os; nfUpdate();
  try{
    os.Notifications.addEventListener('permissionChange',()=>nfUpdate());
    os.User.PushSubscription.addEventListener('change',()=>{ nfUpdate(); if(!me) setClassTag(); });
    os.Notifications.addEventListener('foregroundWillDisplay',e=>{
      if(document.visibilityState!=='visible') return;
      try{ e.preventDefault(); }catch(_){}
      const n=e.notification||{};
      if(Date.now()-LXN.liveAt<15000) return; /* ظهر بالفعل من التحديث المباشر */
      const t=String(n.title||'إشعار جديد'), tb=/واجب/.test(t)?'tabHw':/درجات/.test(t)?'tabGrades':'tabNews';
      luxNotify(t,String(n.body||''),{icon:tb==='tabHw'?'fa-book-bookmark':tb==='tabGrades'?'fa-clipboard-list':'fa-bell',tab:tb});
    });
  }catch(_){}
  if(!me) setClassTag();
});

/* ===== إشعارات OneSignal ===== */
async function sendPush(title, body, classType, sendAfter){
  if(!me) return;
  try{
    const r=await fetch('/send-push',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:me.id,ph:me.passHash,title,body,classType,sendAfter})});
    const txt=await r.text(); let j={}; try{ j=JSON.parse(txt); }catch(_){}
    const errs=Array.isArray(j.errors)?j.errors.join(' '):(j.errors?JSON.stringify(j.errors):'');
    if(!r.ok||(!j.id&&errs)){
      console.warn('push failed',r.status,txt);
      const why=r.status===401?'انتهت جلستك، سجّل الدخول من جديد':/subscribed|recipients/i.test(errs)?'لا يوجد طلاب مشتركون بالإشعارات في هذا الصف بعد':r.status===500&&/REST_KEY/.test(txt)?'مفتاح OneSignal غير مضبوط في الخادم':'خطأ من خدمة الإشعارات ('+r.status+')';
      luxNotify('نُشر المنشور لكن لم يُرسل الإشعار',why,{icon:'fa-triangle-exclamation',kicker:'الإشعارات',dur:7000});
    } else luxNotify('أُرسل الإشعار للطلاب',(classType?'طلاب '+classType:'جميع الطلاب')+(j.recipients?' • '+j.recipients+' جهاز':''),{icon:'fa-paper-plane',kicker:'الإشعارات',dur:4500,quiet:true});
  }catch(err){ console.warn('push',err); luxNotify('تعذّر إرسال الإشعار','تحقق من الاتصال بالإنترنت',{icon:'fa-triangle-exclamation',kicker:'الإشعارات'}); }
}

/* ===== الجدول الأسبوعي ===== */
const DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس'], PER=['الأولى','الثانية','الثالثة','الرابعة','الخامسة','السادسة','السابعة'];
let sched={}, editSched=false;
function fillSec(){ const c=$('sFilter').value||CLASSES[0]; $('sSec').innerHTML=[...SECS[c]].map(x=>`<option>${x}</option>`).join(''); }
function schedKey(){ const c=$('sFilter').value||CLASSES[0]; return c+' '+($('sSec').value||SECS[c][0]); }
fillSec();
R('schedule').on('value', s=>{ live.sched=true; sched=s.val()||{}; cacheSetD('sched',sched); renderSched(); }, dbErr);
function renderSched(){
  const box=$('schedBox'); if(!box) return;
  const k=schedKey(), d=sched[k]||{}, today=new Date().getDay();
  const ed=editSched&&isAdmin();
  $('sEditBtn').classList.toggle('hidden',!isAdmin()); $('sSaveBtn').classList.toggle('hidden',!ed);
  $('sEditBtn').innerHTML=ed?'<i class="fa-solid fa-xmark"></i> إلغاء التعديل':'<i class="fa-solid fa-pen"></i> تعديل الجدول';
  let last=-1; PER.forEach((_,p)=>DAYS.forEach((_,j)=>{ if(d[j+'_'+p]) last=p; }));
  if(!ed && last<0){ box.innerHTML=EMPTY('fa-calendar-week','لم يُنشر جدول هذه الشعبة بعد','سيظهر هنا بمجرد نشره من الإدارة.'); return; }
  const rows=ed?PER.length:last+1;
  box.innerHTML='<table><thead><tr><th>الحصة</th>'+DAYS.map((x,j)=>`<th class="${j===today?'today':''}">${x}</th>`).join('')+'</tr></thead><tbody>'+
    PER.slice(0,rows).map((n,p)=>`<tr class="srow" style="animation-delay:${p*.06}s"><td><b>${n}</b></td>`+DAYS.map((x,j)=>{
      const v=d[j+'_'+p]||'';
      return `<td class="${j===today?'today':''}">`+(ed?`<input class="fc sc" data-k="${j}_${p}" value="${esc(v)}" placeholder="—">`:(esc(v)||'—'))+'</td>';
    }).join('')+'</tr>').join('')+'</tbody></table>';
}
function toggleSchedEdit(){ editSched=!editSched; renderSched(); }
async function saveSched(){
  if(!isAdmin()) return;
  const k=schedKey(), o={};
  document.querySelectorAll('.sc').forEach(x=>{ const v=x.value.trim(); if(v) o[x.dataset.k]=v; });
  try{ await R('schedule/'+k).set(Object.keys(o).length?o:null); editSched=false; logAct('تعديل','schedule',k); buzz('ok'); toast('تم حفظ الجدول'); }catch(e){ dbErr(e); }
}

/* ===== درجات الامتحانات ===== */
let grades=[], gImgs=[];
R('grades').limitToLast(LIM.grades).on('value', s=>{ live.grades=true; grades=toArr(s).sort((x,y)=>y.ts-x.ts); gradesAll=grades; cacheSetD('grades',grades); purgeOld(); renderGrades(); }, dbErr);
function renderGrades(){
  const f=$('grFeed'); if(!f) return;
  if(!grades.length&&loading('grades')){ f.innerHTML=SKEL(3); f._h=null; return; }
  const c=$('gFilter').value||CLASSES[0], l=grades.filter(g=>g.classType===c&&Date.now()-g.ts<=OLD);
  if(!l.length){ f._h=null; f.innerHTML=(!live.grades&&!loading('grades'))?ERRST('الدرجات'):EMPTY('fa-clipboard-list','لا توجد درجات منشورة لهذا الصف','ستظهر هنا درجات الامتحانات عند نشرها.'); return; }
  const html=l.map((g,i)=>`
    <div class="item gr" data-vk="grades" data-vid="${g.id}" style="animation-delay:${Math.min(i,8)*.07}s">
      ${newTag('grades',g.id)}
      ${canDel(g)?`<button class="del" data-t="grades" data-id="${g.id}"><i class="fa-solid fa-trash"></i> حذف</button>`:''}
      ${canDel(g)?`<button class="edb" data-t="grades" data-id="${g.id}"><i class="fa-solid fa-pen"></i> تعديل</button>`:''}
      <div class="who"><img alt="" src="${avatarOf(g.pid)}"><div><div style="font-weight:700;color:var(--navy);font-size:.9rem">مادة ${esc(g.subject)}${g.title?' — '+esc(g.title):''}</div><div style="font-size:.78rem;color:var(--mut)">${esc(g.classType)} • ${esc(g.pname||'المدرس')} • ${new Date(g.ts).toLocaleDateString('ar-IQ-u-nu-latn')}</div></div></div>
      ${g.note?`<p style="white-space:pre-line">${esc(g.note)}</p>`:''}${mediaHtml(g,'grades')}${viewsBadge('grades',g.id)}${g.edited?'<span class="vw"><i class="fa-solid fa-pen"></i> معدّل</span>':''}
    </div>`).join('');
  if(setHtml(f,html)) lazyImgs(f);
  watch();
}
function renderThumbs(){
  $('gThumbs').innerHTML=gImgs.map((src,i)=>`<div><img class="zoomable" src="${src}" alt="درجات"><button type="button" onclick="gDel(${i})" title="حذف" aria-label="حذف الصورة"><i class="fa-solid fa-xmark"></i></button></div>`).join('');
}
function gDel(i){ gImgs.splice(i,1); renderThumbs(); }
async function addGradeImgs(files){
  for(const f of files){
    if(gImgs.length>=8){ toast('الحد الأقصى 8 صور'); break; }
    try{ gImgs.push(await compress(f,1800,.8)); }catch(_){ toast('تعذّر قراءة إحدى الصور'); }
  }
  renderThumbs();
}
$('gCam').onchange=$('gPick').onchange=async e=>{ await addGradeImgs([...e.target.files]); e.target.value=''; };
async function pubGrade(e){
  e.preventDefault(); if(!me) return;
  if(!gImgs.length) return alert('التقط صورة الدرجات أو اخترها من المعرض أولاً');
  const classType=$('gClass').value, subject=$('gSubj').value.trim(), title=$('gTitle').value.trim(), note=$('gNote').value.trim(), btn=$('gBtn');
  btn.disabled=true; btn.classList.add('busy');
  try{
    const o={classType,subject,title,note,images:gImgs,ts:Date.now(),pid:me.id,pname:me.name};
    const au=await vrUpload('g',btn); if(au) o.audio=au;
    const r=await submitPost('grades',o,['درجات جديدة - '+classType,'مادة '+subject+(title?' • '+title:''),classType]);
    gImgs=[]; renderThumbs(); vrClear('g'); $('gSubj').value=''; $('gTitle').value=''; $('gNote').value=''; $('gFilter').value=classType; renderGrades();
    logAct('نشر','grades',subject+(title?' • '+title:'')+' • '+classType);
    if(r==='ok'){ buzz('ok'); toast('تم نشر الدرجات'); } else buzz('tick');
  }catch(err){ alert('فشل النشر: '+err.message); }
  finally{ btn.disabled=false; btn.classList.remove('busy'); }
}

/* ===== تثبيت الصفحة: لا تكبير ولا تصغير إلا داخل عارض الصور ===== */
['gesturestart','gesturechange','gestureend'].forEach(ev=>document.addEventListener(ev,e=>{ if(!e.target.closest||!e.target.closest('#lb')) e.preventDefault(); },{passive:false}));

/* ===== عارض الصور (تكبير/تصغير/سحب/قرصة) ===== */
let S=1,X=0,Y=0; const P=new Map(); let d0=0,s0=1; const img=$('lbImg');
const ap=()=>img.style.transform=`translate(${X}px,${Y}px) scale(${S})`;
function openLb(src){ img.src=src; resetZ(); show('lb'); document.body.style.overflow='hidden'; }
async function saveImg(){
  const src=img.src; if(!src) return;
  const iOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const anchor=(href,name)=>{ const a=document.createElement('a'); a.href=href; a.download=name; a.rel='noopener'; document.body.appendChild(a); a.click(); a.remove(); };
  try{
    const blob=await (await fetch(src)).blob();
    const type=blob.type||'image/jpeg', ext=(type.split('/')[1]||'jpg').replace('jpeg','jpg').replace(/\+.*/,'');
    const name='furat-'+Date.now()+'.'+ext, f=new File([blob],name,{type});
    if(iOS){
      /* آيفون: المتصفح لا يسمح بالحفظ المباشر، الطريقة الوحيدة: ورقة المشاركة ← «حفظ الصورة» */
      if(navigator.canShare&&navigator.canShare({files:[f]})){ toast('اختر «حفظ الصورة» ليُحفظ في الصور'); await navigator.share({files:[f]}); return; }
    }
    const u=URL.createObjectURL(blob); anchor(u,name); setTimeout(()=>URL.revokeObjectURL(u),30000);
    toast('تم حفظ الصورة — تجدها في المعرض (ألبوم Download)');
  }catch(e){
    if(e&&e.name==='AbortError') return;
    try{ anchor(src,'furat-'+Date.now()+'.jpg'); toast('جارٍ حفظ الصورة'); }catch(_){ toast('تعذّر حفظ الصورة'); }
  }
}
function closeLb(){ hide('lb'); document.body.style.overflow=''; }
function zoom(d){ S=Math.min(6,Math.max(1,S+d)); if(S===1){X=Y=0;} ap(); }
function resetZ(){ S=1;X=Y=0;ap(); }
const dist=()=>{ const [a,b]=[...P.values()]; return Math.hypot(a[0]-b[0],a[1]-b[1]); };
img.onpointerdown=e=>{ img.setPointerCapture(e.pointerId); P.set(e.pointerId,[e.clientX,e.clientY]); if(P.size===2){ d0=dist(); s0=S; } };
img.onpointermove=e=>{ const o=P.get(e.pointerId); if(!o) return; P.set(e.pointerId,[e.clientX,e.clientY]);
  if(P.size===2){ S=Math.min(6,Math.max(1,s0*dist()/d0)); } else if(S>1){ X+=e.clientX-o[0]; Y+=e.clientY-o[1]; } ap(); };
img.onpointerup=img.onpointercancel=e=>P.delete(e.pointerId);
img.ondblclick=()=>{ S>1?resetZ():(S=2.5,ap()); };
$('lb').addEventListener('wheel',e=>{ e.preventDefault(); zoom(e.deltaY<0?.25:-.25); },{passive:false});
$('lb').addEventListener('click',e=>{ if(e.target.id==='lb') closeLb(); });
document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeLb(); });
try{ const sv=JSON.parse(localStorage.getItem('furat_session')||'null'); if(sv&&sv.id&&sv.ph){ me={id:sv.id,name:sv.name,username:sv.username,role:sv.role,passHash:sv.ph}; applySession(); } else if(sv){ localStorage.removeItem('furat_session'); } }catch(_){}
$('classList').innerHTML=CLASSES.map(c=>`<button class="bp" style="margin-bottom:.6rem" data-c="${c}" onclick="pickClass(this.dataset.c)">${c}</button>`).join('');
if(myClass){ $('hFilter').value=myClass; $('sFilter').value=myClass; fillSec(); $('gFilter').value=myClass; renderSched(); }
updateChip();
if(!me){ if(myClass) setClassTag(); else openClass(); }
if(navigator.storage&&navigator.storage.persist) navigator.storage.persist();

/* ===== الوضع الليلي + الحركات ===== */
function setTheme(t){
  document.documentElement.setAttribute('data-theme',t);
  try{ localStorage.setItem('furat_theme',t); }catch(_){}
  const i=$('themeBtn').firstElementChild; i.className='fa-solid '+(t==='dark'?'fa-sun':'fa-moon');
  i.style.animation='none'; void i.offsetWidth; i.style.animation='icon-swap .3s cubic-bezier(.2,0,0,1)';
  document.querySelector('meta[name=theme-color]').content=t==='dark'?'#0A1220':'#0E1B2C';
}
const toggleTheme=()=>buzz('tick')||setTheme(document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark');
$('themeBtn').firstElementChild.className='fa-solid '+(document.documentElement.getAttribute('data-theme')==='dark'?'fa-sun':'fa-moon');
document.addEventListener('pointerdown',e=>{
  const b=e.target.closest('.bp,.lbtn,.ni'); if(!b) return;
  const r=b.getBoundingClientRect(), z=Math.max(r.width,r.height), sp=document.createElement('span');
  sp.className='rip'; sp.style.cssText=`width:${z}px;height:${z}px;left:${e.clientX-r.left-z/2}px;top:${e.clientY-r.top-z/2}px`;
  b.appendChild(sp); setTimeout(()=>sp.remove(),600);
});
(function(){
  const t0=Date.now();
  (function chk(){ if(Date.now()-t0>=4200||live.news||news.length) LUX.done(); else setTimeout(chk,120); })();
})();

/* ===== الشرح التعريفي خطوة بخطوة (طالب / مدرس / إدارة) ===== */
const TOUR={on:false,i:0,steps:[],hl:null};
const tourRole=()=>!me?'student':(me.role==='teacher'?'teacher':'admin');
const NAVI=i=>'.nav .ni:nth-child('+i+')';
function tourSteps(){
  const r=tourRole();
  if(r==='student') return [
    {t:'👋 أهلاً بك في تطبيق إعدادية الفرات',d:'هذا تطبيق مدرستك: فيه أخبار صفك وواجباته ودرجاته وجدوله، وتصلك إشعارات عند نشر أي جديد.\nسنعرّفك عليه في دقيقة واحدة. اضغط «التالي».',tab:'tabNews'},
    {t:'🎓 صفك',d:'هذا الزر يعرض صفك. كل ما يظهر لك من أخبار وواجبات ودرجات وجدول هو لصفك أنت.\nإن اخترت صفاً خطأ اضغط عليه وغيّره.\nلا تحتاج حساباً ولا كلمة سر.',sel:'#classChip'},
    {t:'🔔 الإشعارات',d:'اضغط الجرس ثم «سماح» لتصلك إشعارات فورية عند نشر خبر أو واجب لصفك.\nالأخضر: مفعّلة\nالبرتقالي: لم تُفعَّل بعد\nالأحمر: محظورة من إعدادات المتصفح\nيمكنك إيقافها أو تشغيلها بالضغط عليه.',sel:'#notifBtn'},
    {t:'📰 الأخبار',d:'إعلانات المدرسة تظهر هنا.\nالخبر المثبّت يبقى في الأعلى.\n«للجميع» يعني لكل الطلاب، واسم الصف يعني لصفك فقط.\nاضغط على أي صورة لتكبيرها، وللملفات أزرار «فتح» و«تحميل».',tab:'tabNews',sel:NAVI(1)},
    {t:'📚 الواجبات',d:'واجبات صفك مع المادة واسم المدرس.\nيُحذف كل واجب تلقائياً بعد شهرين، فاطّلع عليه قبل ذلك.\nاستخدم شريط البحث للوصول إلى مادة معيّنة.',tab:'tabHw',sel:NAVI(2)},
    {t:'📝 الدرجات',d:'صور أوراق درجات امتحاناتك.\nاضغط على الصورة لتكبيرها ثم قرّبها بإصبعين. تُحذف الدرجات بعد 60 يوماً.',tab:'tabGrades',sel:NAVI(3)},
    {t:'📅 الجدول',d:'جدول الحصص الأسبوعي لصفك.\nيمكنك اختيار صف آخر من القائمة لتشاهد جدوله.',tab:'tabSched',sel:NAVI(4)},
    {t:'🌙 الوضع الليلي',d:'بدّل بين الوضع الفاتح والداكن حسب راحة عينيك.',tab:'tabNews',sel:'#themeBtn'},
    {t:'🔐 زر «تسجيل»',d:'هذا الزر للمدرسين والإدارة فقط. أنت كطالب لا تحتاجه.',sel:'#loginBtn'},
    {t:'✅ أنت جاهز',d:'تابع أخبار صفك وواجباته من هنا.\nتستطيع إعادة هذا الشرح في أي وقت بالضغط على زر علامة الاستفهام في الأعلى.'}
  ];
  const admin=r==='admin', nm=me.name||'', who=admin?(me.role==='manager'?'المدير':'المعاون'):'المدرس';
  const S=[
    {t:'👋 أهلاً '+who+' '+nm,d:admin?'سنشرح لك كيف تنشر الأخبار والواجبات والدرجات، وكيف تدير الحسابات وتراقب الإحصائيات والسجل.\nاضغط «التالي».':'سنشرح لك كيف تنشر الأخبار والواجبات والدرجات للطلاب خطوة بخطوة.\nاضغط «التالي».',tab:'tabNews'},
    {t:'👤 حسابك',d:'هنا اسمك ورتبتك.\nزر القلم يغيّر اسمك وصورتك وكلمة السر.\nوبجانبه زر الخروج.\nملاحظة: الإشعارات تصل للطلاب فقط، فلا تصلك إشعارات الطلاب وأنت مسجّل دخولك، وهذا طبيعي.',sel:'#badge'},
    {t:'📰 نشر خبر',d:'١) اكتب نص الخبر.\n٢) أرفق عند الحاجة: التقاط صورة أو من المعرض، أو فيديو (حتى 90MB)، أو ملف PDF.\n٣) اختر الصف من القائمة ثم «نشر للصف المحدد»، أو اضغط «نشر للجميع » ليصل لكل الصفوف.\nيصل الطلاب إشعار تلقائي.',tab:'tabNews',sel:'#newsBox'}
  ];
  if(admin) S.push({t:'📌 تثبيت الأخبار',d:'على كل خبر يظهر لك زر «تثبيت». الخبر المثبّت يبقى في الأعلى ولا يُحذف تلقائياً، ومناسب للإعلانات المهمة.\nولك حذف أي خبر أو واجب لأي مدرس.',tab:'tabNews',sel:'#newsFeed'});
  S.push(
    {t:'🔎 عرض الأخبار',d:'فوق الأخبار قائمة تصفية: كل الأخبار، أو المرسلة للجميع، أو صف معيّن. وتحتها شريط بحث.\nتحت كل خبر ترى عدد المشاهدات، ويمكنك تعديل خبرك بزر «تعديل» (تصحيح النص أو حذف صورة محددة أو كل الصور)، أو حذفه بزر «حذف».',tab:'tabNews',sel:'#nFilter'},
    {t:'📚 نشر واجب',d:'اختر الصف، اكتب المادة وتفاصيل الواجب، وأرفق صوراً أو فيديو أو PDF، ثم اضغط نشر.\nيصل إشعار لطلاب هذا الصف فقط، ويُحذف الواجب تلقائياً بعد شهرين.',tab:'tabHw',sel:'#hwBox'},
    {t:'📝 نشر الدرجات',d:'اختر الصف والمادة، واكتب عنوان الامتحان (اختياري).\nثم «التقاط صورة» لورقة الدرجات أو «من المعرض» (حتى 8 صور)، وأضف ملاحظة إن أردت، ثم «نشر الدرجات».\nتُحذف بعد 60 يوماً.',tab:'tabGrades',sel:'#grBox'}
  );
  if(admin){ S.push(
    {t:'📅 تعديل الجدول',d:'اختر الصف ثم اضغط «تعديل الجدول»، عدّل الحصص، ثم «حفظ الجدول».\nالتعديل من صلاحية المدير والمعاون فقط.',tab:'tabSched',sel:'#sEditBtn'},
    {t:'👨‍🏫 إدارة الكادر',d:'في تبويب «إدارة»: جدول الكادر لتعديل الحسابات أو حذفها، وأسفله نموذج «إضافة كادر جديد» (الاسم، اسم المستخدم، كلمة السر، الرتبة، الصورة).',tab:'tabStaff',sel:'#navStaff'},
    {t:'📊 الإحصائيات',d:'المتصلون الآن، وأعداد الأجهزة لكل صف، وأكثر الأخبار مشاهدة، ومن لم يطّلع على الأخبار المثبّتة.',tab:'tabStaff',sel:'#statsBox'},
    {t:'📜 سجل الإجراءات',d:'يسجّل من نشر أو حذف أو عدّل ومتى، مع بحث وتصفية. مفيد لمعرفة ما حدث عند الخطأ.',tab:'tabStaff',sel:'#logBox'}
  ); } else S.push({t:'📅 الجدول',d:'الجدول الأسبوعي لكل صف للاطلاع. تعديله من صلاحية المدير والمعاون.',tab:'tabSched',sel:'#schedBox'});
  S.push({t:'✅ انتهينا',d:'تستطيع إعادة هذا الشرح في أي وقت بالضغط على زر علامة الاستفهام في الأعلى.',tab:'tabNews'});
  return S;
}
function tourClear(){ if(TOUR.hl){ TOUR.hl.classList.remove('tour-hl'); TOUR.hl=null; } }
const TOUR_ICO={'👋':'fa-hand-sparkles','🎓':'fa-graduation-cap','🔔':'fa-bell','📰':'fa-newspaper','📚':'fa-book-bookmark','📝':'fa-clipboard-list','📅':'fa-calendar-week','🌙':'fa-moon','🔐':'fa-key','✅':'fa-circle-check','👤':'fa-circle-user','📌':'fa-thumbtack','🔎':'fa-magnifying-glass','👨‍🏫':'fa-chalkboard-user','📊':'fa-chart-simple','📜':'fa-clock-rotate-left'};
function tourTitleHtml(t){ const m=String(t).match(/^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}\uFE0F?)*)\s*/u); if(!m) return esc(t); return '<i class="fa-solid '+(TOUR_ICO[m[1]]||TOUR_ICO[m[1].replace(/\uFE0F/g,'')]||'fa-circle-info')+'" style="color:var(--gold);margin-inline-end:.4rem"></i>'+esc(String(t).slice(m[0].length)); }
function tourShow(){
  const st=TOUR.steps[TOUR.i]; if(!st) return tourEnd();
  tourClear();
  if(st.tab) tab(st.tab);
  const el=st.sel?document.querySelector(st.sel):null, ok=el&&(el.offsetParent!==null||getComputedStyle(el).position==='fixed');
  $('tTitle').innerHTML=tourTitleHtml(st.t); $('tText').textContent=st.d;
  $('tProg').textContent='الخطوة '+(TOUR.i+1)+' من '+TOUR.steps.length;
  $('tDots').innerHTML=TOUR.steps.map((_,k)=>'<i class="'+(k===TOUR.i?'on':'')+'"></i>').join('');
  $('tPrev').style.visibility=TOUR.i?'visible':'hidden';
  $('tNext').textContent=TOUR.i===TOUR.steps.length-1?'فهمت':'التالي';
  const inNav=ok&&el.closest('.nav');
  $('tour').className=inNav?'top':'bottom';
  if(ok){ el.classList.add('tour-hl'); TOUR.hl=el;
    if(!inNav&&!el.closest('header')){ el.scrollIntoView({block:'start'}); window.scrollBy(0,-92); } else if(el.closest('header')) window.scrollTo(0,0); }
  else window.scrollTo(0,0);
}
function tourGo(n){ TOUR.i+=n; if(TOUR.i>=TOUR.steps.length) return tourEnd(); if(TOUR.i<0) TOUR.i=0; tourShow(); }
function tourEnd(){
  try{ localStorage.setItem('furat_tour_'+tourRole(),'1'); }catch(_){}
  tourClear(); TOUR.on=false; $('tour').classList.add('hidden'); tab('tabNews');
}
function startTour(force){
  if(TOUR.on&&!force) return false;
  if(!force){ try{ if(localStorage.getItem('furat_tour_'+tourRole())) return false; }catch(_){} }
  if(document.querySelector('.modal:not(.hidden)')||$('lux')) return false;
  TOUR.steps=tourSteps(); TOUR.i=0; TOUR.on=true; $('tour').classList.remove('hidden'); tourShow(); return true;
}
function tourWait(n){
  n=n||0; try{ if(localStorage.getItem('furat_tour_'+tourRole())) return; }catch(_){}
  if(startTour(false)) return;
  if(n<60&&!TOUR.on) setTimeout(()=>tourWait(n+1),1500);
}

/* ===== تشغيل وضع العمل بدون إنترنت ===== */
setTimeout(()=>tourWait(0),3600);
db.ref('.info/connected').on('value',s=>{ connected=!!s.val(); netUI(); if(connected){ flushOutbox(); presence(); } });
addEventListener('online',()=>{ netUI(); });
addEventListener('offline',netUI);
setTimeout(netUI,6200);
refreshPending();
(async function loadCache(){
  const [u,n,h,sc,g]=await Promise.all(['users','news','hws','sched','grades'].map(cacheGet));
  if(u&&!live.users){ users=u; if(me){ const f=u.find(x=>x.id===me.id); if(f){ me.avatar=f.avatar; me.name=f.name; me.role=f.role; applySession(); } } }
  if(n&&!live.news) news=n;
  if(h&&!live.hws) hws=h.filter(hwActive);
  if(sc&&!live.sched) sched=sc;
  if(g&&!live.grades) grades=g;
  renderAll();
})();
if('serviceWorker' in navigator){ addEventListener('load',()=>navigator.serviceWorker.register('/OneSignalSDKWorker.js').catch(()=>{})); }

/* ===== كلمة اليوم: آية / حديث / حكمة تتغير يومياً ===== */
const DQ=[
['آية','﴿وَقُل رَّبِّ زِدْنِي عِلْمًا﴾','سورة طه • 114'],
['آية','﴿يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ﴾','سورة المجادلة • 11'],
['آية','﴿هَلْ يَسْتَوِي الَّذِينَ يَعْلَمُونَ وَالَّذِينَ لَا يَعْلَمُونَ﴾','سورة الزمر • 9'],
['آية','﴿اقْرَأْ بِاسْمِ رَبِّكَ الَّذِي خَلَقَ﴾','سورة العلق • 1'],
['آية','﴿فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا﴾','سورة الشرح • 5-6'],
['آية','﴿وَأَن لَّيْسَ لِلْإِنسَانِ إِلَّا مَا سَعَىٰ﴾','سورة النجم • 39'],
['آية','﴿إِنَّ اللَّهَ لَا يُغَيِّرُ مَا بِقَوْمٍ حَتَّىٰ يُغَيِّرُوا مَا بِأَنفُسِهِمْ﴾','سورة الرعد • 11'],
['آية','﴿وَقُلِ اعْمَلُوا فَسَيَرَى اللَّهُ عَمَلَكُمْ وَرَسُولُهُ وَالْمُؤْمِنُونَ﴾','سورة التوبة • 105'],
['آية','﴿إِنَّمَا يَخْشَى اللَّهَ مِنْ عِبَادِهِ الْعُلَمَاءُ﴾','سورة فاطر • 28'],
['آية','﴿وَاصْبِرْ فَإِنَّ اللَّهَ لَا يُضِيعُ أَجْرَ الْمُحْسِنِينَ﴾','سورة هود • 115'],
['آية','﴿وَلَا تَهِنُوا وَلَا تَحْزَنُوا وَأَنتُمُ الْأَعْلَوْنَ إِن كُنتُم مُّؤْمِنِينَ﴾','سورة آل عمران • 139'],
['آية','﴿إِنَّ اللَّهَ مَعَ الصَّابِرِينَ﴾','سورة البقرة • 153'],
['آية','﴿وَقُولُوا لِلنَّاسِ حُسْنًا﴾','سورة البقرة • 83'],
['آية','﴿وَتَعَاوَنُوا عَلَى الْبِرِّ وَالتَّقْوَىٰ﴾','سورة المائدة • 2'],
['آية','﴿إِنَّ اللَّهَ يَأْمُرُ بِالْعَدْلِ وَالْإِحْسَانِ﴾','سورة النحل • 90'],
['آية','﴿وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ﴾','سورة الطلاق • 3'],
['آية','﴿فَاسْتَبِقُوا الْخَيْرَاتِ﴾','سورة البقرة • 148'],
['آية','﴿رَبِّ اشْرَحْ لِي صَدْرِي ۝ وَيَسِّرْ لِي أَمْرِي﴾','سورة طه • 25-26'],
['حديث','«طلب العلم فريضة على كل مسلم»','رواه ابن ماجه'],
['حديث','«من سلك طريقاً يلتمس فيه علماً سهّل الله له به طريقاً إلى الجنة»','رواه مسلم'],
['حديث','«خيركم من تعلّم القرآن وعلّمه»','رواه البخاري'],
['حديث','«إنما الأعمال بالنيات»','متفق عليه'],
['حديث','«الكلمة الطيبة صدقة»','متفق عليه'],
['حديث','«تبسّمك في وجه أخيك صدقة»','رواه الترمذي'],
['حديث','«المؤمن للمؤمن كالبنيان يشدّ بعضه بعضاً»','متفق عليه'],
['حديث','«لا يؤمن أحدكم حتى يحبّ لأخيه ما يحبّ لنفسه»','متفق عليه'],
['حديث','«الدين النصيحة»','رواه مسلم'],
['حديث','«احرص على ما ينفعك واستعن بالله ولا تعجز»','رواه مسلم'],
['حديث','«بلّغوا عني ولو آية»','رواه البخاري'],
['حكمة','العلم نور والجهل ظلام.',''],
['حكمة','من جدّ وجد، ومن زرع حصد.',''],
['حكمة','الوقت كالسيف، إن لم تقطعه قطعك.',''],
['حكمة','قيمة كل امرئ ما يحسنه.','منسوبة للإمام علي (ع)'],
['حكمة','الصبر مفتاح الفرج.',''],
['حكمة','رحلة الألف ميل تبدأ بخطوة.',''],
['حكمة','لا تؤجّل عمل اليوم إلى الغد.',''],
['حكمة','خير الكلام ما قلّ ودلّ.',''],
['حكمة','اجتهد اليوم لتفتخر غداً.',''],
['حكمة','القراءة غذاء العقل.',''],
['حكمة','الاحترام يُكسب ولا يُطلب.',''],
['حكمة','النجاح رحلة وليس محطة.',''],
['حكمة','ما ضاع حقّ وراءه مطالب.',''],
['حكمة','الأمانة أساس الثقة.',''],
['حكمة','العقل السليم في الجسم السليم.','']
];
let dqDay='';
function renderDQ(){
  const e=$('dq'); if(!e) return; const n=new Date(), key=n.getFullYear()+'-'+n.getMonth()+'-'+n.getDate();
  if(key===dqDay) return; dqDay=key;
  const i=Math.floor(Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())/864e5)%DQ.length, q=DQ[i];
  const ic={'آية':'fa-book-quran','حديث':'fa-scroll','حكمة':'fa-lightbulb'}[q[0]];
  let dt=''; try{ dt=n.toLocaleDateString('ar-IQ-u-nu-latn',{weekday:'long',day:'numeric',month:'long'}); }catch(_){}
  e.innerHTML='<div class="dq-ic"><i class="fa-solid '+ic+'"></i></div><div class="dq-b"><div class="dq-k"><b>'+q[0]+' اليوم</b><span>'+esc(dt)+'</span></div><div class="dq-t">'+esc(q[1])+'</div>'+(q[2]?'<div class="dq-s">'+esc(q[2])+'</div>':'')+'</div>';
}
renderDQ(); setInterval(renderDQ,60000); document.addEventListener('visibilitychange',renderDQ);

/* ===== تصدير الجداول والدرجات (PDF / Excel) بترويسة المدرسة ===== */
const SCHOOL='إعدادية الفرات للبنين', LIBS={
  h2c:'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js',
  pdf:'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  xl:'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'}, _lp={};
const loadLib=u=>_lp[u]||(_lp[u]=new Promise((ok,no)=>{ const t=document.createElement('script'); t.src=u; t.onload=ok; t.onerror=()=>{ delete _lp[u]; no(new Error('تعذّر تحميل أداة التصدير، تأكد من الاتصال بالإنترنت')); }; document.head.appendChild(t); }));
const fname=n=>(n+' - '+SCHOOL).replace(/[\\/:*?"<>|]/g,'-');
const xDate=()=>new Date().toLocaleDateString('ar-IQ-u-nu-latn',{year:'numeric',month:'long',day:'numeric'});
const XLOGO='<svg viewBox="0 0 200 200"><path d="M100 30L130 85 100 100 70 85Z" fill="#D4AF37"/><path d="M70 105L100 120 130 105 150 135 100 160 50 135Z" fill="#F3E5AB"/><path d="M40 168H160V174H40Z" fill="#F3E5AB"/></svg>';
function sheetHtml(title,sub,head,rows,wide){
  return '<div class="xh">'+XLOGO+'<div><h1>'+SCHOOL+'</h1><p>النظام التعليمي والإداري</p></div></div>'+
   '<div class="xt"><h2>'+esc(title)+'</h2><span>'+esc(sub)+'</span></div>'+
   '<table><thead><tr>'+head.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+
   '<div class="xf">صدر بتاريخ '+xDate()+' • '+SCHOOL+'</div>';
}
async function savePdf(html,wide,name){
  await Promise.all([loadLib(LIBS.h2c),loadLib(LIBS.pdf)]);
  try{ await document.fonts.ready; }catch(_){}
  const el=$('xsheet'); el.className=wide?'':'port'; el.innerHTML=html;
  try{
    const cv=await html2canvas(el,{scale:2,backgroundColor:'#fff',useCORS:true});
    const pdf=new jspdf.jsPDF({orientation:wide?'l':'p',unit:'mm',format:'a4'}), W=pdf.internal.pageSize.getWidth(), H=pdf.internal.pageSize.getHeight();
    const ih=cv.height*W/cv.width, img=cv.toDataURL('image/jpeg',.92); let y=0;
    pdf.addImage(img,'JPEG',0,0,W,ih);
    while(ih-(y+=H)>2){ pdf.addPage(); pdf.addImage(img,'JPEG',0,-y,W,ih); }
    pdf.save(fname(name)+'.pdf');
  } finally { el.innerHTML=''; }
}
async function saveXlsx(title,sub,head,rows,name,widths){
  await loadLib(LIBS.xl);
  const n=head.length, aoa=[[SCHOOL],['النظام التعليمي والإداري'],[title+(sub?' — '+sub:'')],['تاريخ الإصدار: '+xDate()],[],head,...rows];
  const ws=XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges']=[0,1,2,3].map(r=>({s:{r,c:0},e:{r,c:n-1}}));
  ws['!cols']=widths.map(w=>({wch:w})); ws['!views']=[{RTL:true}];
  const wb=XLSX.utils.book_new(); wb.Workbook={Views:[{RTL:true}]};
  XLSX.utils.book_append_sheet(wb,ws,String(title).slice(0,28).replace(/[\\/?*[\]:]/g,' ')||'ورقة1');
  XLSX.writeFile(wb,fname(name)+'.xlsx');
}
async function runExport(btn,fn){
  const old=btn.innerHTML; btn.disabled=true; btn.innerHTML='<span class="ld" aria-hidden="true"><b></b><b></b><b></b></span> جارٍ التجهيز…';
  try{ await fn(); toast('تم التصدير'); }catch(e){ console.error(e); toast(e.message||'فشل التصدير'); }
  finally{ btn.disabled=false; btn.innerHTML=old; }
}
function exportSched(kind,btn){
  const k=schedKey(), d=sched[k]||{}; let last=-1; PER.forEach((_,p)=>DAYS.forEach((_,j)=>{ if(d[j+'_'+p]) last=p; }));
  if(last<0) return toast('لا يوجد جدول منشور لهذه الشعبة لتصديره');
  const head=['الحصة',...DAYS], rows=PER.slice(0,last+1).map((n,p)=>[n,...DAYS.map((_,j)=>d[j+'_'+p]||'—')]), title='الجدول الأسبوعي', sub='الصف والشعبة: '+k;
  runExport(btn,()=>kind==='pdf'?savePdf(sheetHtml(title,sub,head,rows),true,title+' '+k):saveXlsx(title,sub,head,rows,title+' '+k,[12,...DAYS.map(()=>20)]));
}
function exportGrades(kind,btn){
  const c=$('gFilter').value||CLASSES[0], l=grades.filter(g=>g.classType===c&&Date.now()-g.ts<=OLD);
  if(!l.length) return toast('لا توجد درجات منشورة لهذا الصف لتصديرها');
  const head=['#','المادة','عنوان الامتحان','المدرس','التاريخ','عدد الأوراق','ملاحظة'], title='سجل درجات الامتحانات', sub='الصف: '+c,
    rows=l.map((g,i)=>[String(i+1),g.subject||'',g.title||'—',g.pname||'المدرس',new Date(g.ts).toLocaleDateString('ar-IQ-u-nu-latn'),String((g.images||[]).length||''),g.note||'—']);
  runExport(btn,()=>kind==='pdf'?savePdf(sheetHtml(title,sub,head,rows),false,title+' '+c):saveXlsx(title,sub,head,rows,title+' '+c,[5,18,24,18,14,12,40]));
}
