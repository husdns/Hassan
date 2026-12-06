/* =====================================================================
   أرشيف الواجبات + النسخ الاحتياطي + استرجاع الواجبات المفقودة
   - الواجب يظهر للطلاب 14 يوماً ثم يبقى هنا بشكل دائم في قاعدة البيانات نفسها (furat/homeworks)
   - لا شيء هنا يحذف تلقائياً. الحذف النهائي: المدير فقط، يدوياً.
   - كل استرجاع يكتب فقط إذا كان الواجب غير موجود (transaction)، فلا يُستبدل أي واجب حالي.
   ===================================================================== */
const ARCH={old:[], lastKey:null, done:false, loading:false, opened:false};
const BK={list:null, src:null, missing:[]};
const RESCUE_CUTOFF=Date.UTC(2026,11,6,21,0); /* منتصف ليل 7 كانون الأول بتوقيت بغداد: ما قبله فقط يُسترجع من ذاكرة الأجهزة */
const RESCUE_UNTIL=Date.UTC(2027,0,20);
LZ.hwa=()=>archAll();

function archAll(){
  const m=new Map();
  ARCH.old.forEach(h=>m.set(h.id,h));
  hwRaw.filter(h=>!hwActive(h)).forEach(h=>m.set(h.id,h));
  return [...m.values()].sort((a,b)=>(+b.ts||0)-(+a.ts||0));
}
const ymd=t=>{ const d=new Date(+t||0); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const fmtDay=t=>{ try{ return new Date(+t).toLocaleDateString('ar-IQ',{weekday:'long',year:'numeric',month:'long',day:'numeric'}); }catch(_){ return ymd(t); } };
const withTimeout=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error('لم يتأكد الحفظ في قاعدة البيانات (الاتصال ضعيف). تحقق ثم أعد المحاولة.')),ms))]);

/* تحميل الأرشيف على صفحات من الأحدث إلى الأقدم (بالمفتاح، دون حاجة لفهرس) */
async function archLoadPage(){
  if(ARCH.done||ARCH.loading||!isAdmin()) return; ARCH.loading=true; archMeta();
  try{
    const end=ARCH.lastKey||hwCut;
    const s=await R('homeworks').orderByKey().endBefore(end).limitToLast(100).once('value');
    const a=toArr(s); a.sort((x,y)=>x.id<y.id?-1:1);
    if(a.length) ARCH.lastKey=a[0].id;
    const have=new Set(ARCH.old.map(x=>x.id)); a.forEach(h=>{ if(!have.has(h.id)) ARCH.old.push(h); });
    if(a.length<100) ARCH.done=true;
  }catch(e){ dbErr(e); }
  finally{ ARCH.loading=false; archFillLists(); renderArch(); }
}
async function archLoadAll(){ while(!ARCH.done&&isAdmin()){ const n=ARCH.old.length; await archLoadPage(); if(ARCH.old.length===n&&!ARCH.done) break; } }

function archOpen(){
  if(!isAdmin()) return;
  if(!ARCH.opened){ ARCH.opened=true; $('aClass').innerHTML='<option value="">كل الشعب</option>'+CLASSES.map(c=>`<option>${c}</option>`).join(''); archLoadPage(); }
  renderArch(); bkLoadList();
}
function archOnLive(){ if(ARCH.opened) renderArch(); }
function archFillLists(){
  const all=archAll();
  const t=[...new Set(all.map(h=>h.pname).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));
  const cur=$('aTeacher').value;
  $('aTeacher').innerHTML='<option value="">كل المدرسين</option>'+t.map(n=>`<option${n===cur?' selected':''}>${esc(n)}</option>`).join('');
  $('aSubjL').innerHTML=[...new Set(all.map(h=>String(h.subject||'').trim()).filter(Boolean))].map(n=>`<option value="${esc(n)}">`).join('');
}
const archFiltered=()=>!!($('aStage').value||$('aClass').value||$('aSubj').value.trim()||$('aTeacher').value||$('aFrom').value||$('aTo').value||$('aQ').value.trim());
let archT=0;
function archInput(){ clearTimeout(archT); archT=setTimeout(()=>{ if(archFiltered()&&!ARCH.done) archLoadAll(); renderArch(); },180); }
function archMeta(extra){
  const el=$('archMeta'); if(!el) return;
  el.textContent=ARCH.loading?'جارٍ تحميل الأرشيف من قاعدة البيانات…':(extra||'');
}
const norm=v=>String(v||'').replace(/[إأآا]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[ًٌٍَُِّْـ]/g,'').toLowerCase().trim();
function renderArch(){
  const f=$('archFeed'); if(!f||!isAdmin()) return;
  const st=$('aStage').value, cl=$('aClass').value, su=norm($('aSubj').value), te=$('aTeacher').value, fr=$('aFrom').value, to=$('aTo').value, q=norm($('aQ').value);
  let l=archAll();
  if(st) l=l.filter(h=>String(h.classType||'').startsWith(st));
  if(cl) l=l.filter(h=>h.classType===cl);
  if(su) l=l.filter(h=>norm(h.subject).includes(su));
  if(te) l=l.filter(h=>h.pname===te);
  if(fr) l=l.filter(h=>ymd(h.ts)>=fr);
  if(to) l=l.filter(h=>ymd(h.ts)<=to);
  if(q) l=l.filter(h=>[h.subject,h.details,h.pname,h.classType].some(v=>norm(v).includes(q)));
  archMeta((archFiltered()?'النتائج: ':'في الأرشيف: ')+l.length+' واجب'+(ARCH.done?'':' (حُمّل الأحدث فقط)'));
  $('archMore').classList.toggle('hidden',ARCH.done||ARCH.loading);
  if(!l.length){ f._h=null; f.innerHTML=ARCH.loading?SKEL(2):EMPTY('fa-box-archive',archFiltered()?'لا توجد نتائج':'الأرشيف فارغ حالياً',archFiltered()?'غيّر عوامل البحث أو امسحها.':'الواجبات التي يمضي عليها 14 يوماً تنتقل إلى هنا تلقائياً وتبقى محفوظة.'); return; }
  const html=l.slice(0,120).map(h=>`
    <div class="item hw arch-it" data-aid="${esc(h.id)}">
      <div class="who"><img alt="" src="${avatarOf(h.pid)}"><div><div style="font-weight:700;color:var(--navy);font-size:.88rem">مادة ${esc(h.subject)} - ${esc(h.pname||'المدرس')}</div><div style="font-size:.78rem;color:var(--mut)">الشعبة: ${esc(h.classType)} • نُشر ${esc(fmtDay(h.ts))}</div></div></div>
      ${h.hid?`<span class="arch-tag">${h.rec?'مسترجع من نسخة جهاز — بانتظار مراجعتك':'أخفاه '+esc(h.hidBy||'المدرس')+' من قائمة الطلاب'}</span>`:''}${h.from?'<span class="arch-tag">نسخة أُعيد نشرها</span>':''}
      <p style="white-space:pre-line;margin-bottom:.4rem">${esc(h.details)}</p>${mediaHtml(h,'hwa')}
      <div class="arch-acts">
        <button type="button" class="ab" data-a="restore" data-id="${esc(h.id)}"><i class="fa-solid fa-box-open"></i> استعادة للواجبات النشطة</button>
        <button type="button" class="ab" data-a="repost" data-id="${esc(h.id)}"><i class="fa-solid fa-repeat"></i> إعادة نشر مع إشعار</button>
        ${isMgr()?`<button type="button" class="ab danger" data-a="purge" data-id="${esc(h.id)}"><i class="fa-solid fa-trash"></i> حذف نهائي</button>`:''}
      </div>
    </div>`).join('')+(l.length>120?`<div class="arch-meta">يُعرض أحدث 120 نتيجة من ${l.length}. استخدم البحث لتضييق النتائج.</div>`:'');
  if(setHtml(f,html)) lazyImgs(f);
}

/* نسخة جديدة من واجب قديم بتاريخ نشر جديد؛ الأصل يبقى في الأرشيف كما هو دون أي تغيير */
async function hwCopy(h,push){
  const o={}; ['classType','subject','details','images','video','pdf','audio','pid','pname'].forEach(k=>{ if(h[k]!==undefined&&h[k]!==null) o[k]=h[k]; });
  o.ts=Math.round(srvNow()); o.from=h.id;
  const key=R('homeworks').push().key;
  await withTimeout(R('homeworks/'+key).set(o),30000);
  if(push) sendPush('واجب جديد - '+o.classType,'مادة '+(o.subject||''),o.classType);
  return key;
}
document.addEventListener('click',async e=>{
  const b=e.target.closest&&e.target.closest('#archFeed .ab'); if(!b||!isAdmin()) return;
  const h=archAll().find(x=>x.id===b.dataset.id); if(!h) return;
  const det=String(h.details||h.subject||'').slice(0,80)+' • '+(h.classType||'');
  b.disabled=true;
  try{
    if(b.dataset.a==='restore'){
      if(h.hid&&Date.now()+srvOff-(+h.ts||0)<=HW_TTL){
        await withTimeout(R('homeworks/'+h.id).update({hid:null,hidBy:null,rec:null}),30000); h.hid=null; h.rec=null;
      } else {
        if(!confirm('مضى على هذا الواجب أكثر من 14 يوماً. ستُنشر نسخة منه بتاريخ اليوم (بدون إشعار) وتبقى النسخة الأصلية في الأرشيف. متابعة؟')) return;
        await hwCopy(h,false);
      }
      logAct('استعادة','homeworks',det); toast('تمت استعادة الواجب إلى الواجبات النشطة');
    } else if(b.dataset.a==='repost'){
      if(!confirm('إعادة نشر هذا الواجب بتاريخ اليوم وإرسال إشعار لطلاب '+(h.classType||'الشعبة')+'؟')) return;
      await hwCopy(h,true); logAct('إعادة نشر','homeworks',det); toast('تم نشر الواجب من جديد');
    } else if(b.dataset.a==='purge'){
      if(!isMgr()) return;
      if(!confirm('حذف هذا الواجب نهائياً من قاعدة البيانات؟ لا يمكن التراجع إلا من نسخة احتياطية.')) return;
      await archLoadAll();
      await withTimeout(R('homeworks/'+h.id).remove(),30000);
      R('views/homeworks/'+h.id).remove().catch(()=>{});
      /* الملفات المرفوعة تُحذف فقط إن لم يستخدمها واجب آخر (نسخة مُعاد نشرها مثلاً) */
      const others=[...archAll(),...hwRaw].filter(x=>x.id!==h.id), used=new Set(others.flatMap(fileKeys));
      deleteFiles(fileKeys(h).filter(k=>!used.has(k)));
      ARCH.old=ARCH.old.filter(x=>x.id!==h.id);
      logAct('حذف نهائي','homeworks',det); toast('تم حذف الواجب نهائياً');
    }
    renderArch();
  }catch(err){ toast('تعذّر تنفيذ العملية: '+err.message); }
  finally{ b.disabled=false; }
});

/* ===== النسخ الاحتياطي ===== */
/* أي جهاز يفتح الموقع يطلب نسخة اليوم مرة واحدة؛ الخادم ينشئها فقط إن لم تكن موجودة */
function bkDaily(){
  try{
    const d=ymd(srvNow()); if(localStorage.getItem('furat_bk_day')===d) return;
    fetch('/hw-backup',{method:'POST'}).then(r=>r.json()).then(j=>{ if(j&&j.ok) localStorage.setItem('furat_bk_day',d); }).catch(()=>{});
  }catch(_){}
}
setTimeout(bkDaily,9000);

async function bkApi(path,extra){
  const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid:me&&me.id,ph:me&&me.passHash,...(extra||{})})});
  const t=await r.text(); let j; try{ j=JSON.parse(t); }catch(_){ throw new Error(r.status===404?'خدمة النسخ غير منشورة على الخادم بعد':'ردّ غير متوقع من الخادم ('+r.status+')'); }
  if(!r.ok) throw new Error(j&&j.error==='R2_OFF'?'تخزين R2 غير مفعّل في Cloudflare':j&&j.error==='unauthorized'?'للمدير والمعاون فقط':(j&&j.error)||('خطأ '+r.status));
  return j;
}
async function bkLoadList(){
  const el=$('bkList'); if(!el||!isAdmin()) return;
  el.innerHTML='<div class="arch-meta">جارٍ جلب قائمة النسخ…</div>';
  try{
    const j=await bkApi('/hw-backups'); BK.list=j.list||[];
    el.innerHTML=BK.list.length?BK.list.slice(0,60).map(b=>`<div class="bk-row"><span><b>${esc(b.key.slice(5,15))}</b> • ${b.count} واجب • ${(b.size/1024).toFixed(0)} KB</span><button type="button" class="ab" data-bk="${esc(b.key)}"><i class="fa-solid fa-rotate-left"></i> فحص واسترجاع</button></div>`).join(''):'<div class="arch-meta">لا توجد نسخ بعد. أول نسخة تُنشأ تلقائياً عند أول زيارة للموقع اليوم.</div>';
  }catch(e){ el.innerHTML=`<div class="arch-meta">تعذّر جلب النسخ من الخادم: ${esc(e.message)}. يمكنك دائماً تنزيل نسخة على جهازك.</div>`; }
}
async function bkNow(btn){
  btn.disabled=true;
  try{ const r=await fetch('/hw-backup',{method:'POST'}); const j=await r.json().catch(()=>({}));
    if(!r.ok||!j.ok) throw new Error(j.error==='R2_OFF'?'تخزين R2 غير مفعّل في Cloudflare':(j.error||'خطأ '+r.status));
    toast(j.created?'تم إنشاء نسخة اليوم ('+j.count+' واجب)':'نسخة اليوم موجودة مسبقاً'); bkLoadList();
  }catch(e){ toast('تعذّر إنشاء النسخة: '+e.message); }
  finally{ btn.disabled=false; }
}
async function bkDownload(btn){
  btn.disabled=true;
  try{
    const s=await withTimeout(R('homeworks').once('value'),60000), v=s.val()||{};
    const blob=new Blob([JSON.stringify(v)],{type:'application/json'}), a=document.createElement('a');
    a.href=URL.createObjectURL(blob); a.download='furat-homeworks-'+ymd(srvNow())+'.json'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000); toast('تم تنزيل نسخة فيها '+Object.keys(v).length+' واجب');
  }catch(e){ toast('تعذّر التنزيل: '+e.message); }
  finally{ btn.disabled=false; }
}
/* مقارنة نسخة بقاعدة البيانات: نعرض فقط الواجبات غير الموجودة حالياً */
async function bkInspect(obj,label){
  const box=$('bkPreview'); box.innerHTML='<div class="arch-meta">جارٍ المقارنة مع قاعدة البيانات…</div>';
  if(!obj||typeof obj!=='object'||Array.isArray(obj)){ box.innerHTML='<div class="arch-meta">الملف ليس نسخة واجبات صالحة.</div>'; return; }
  const ents=Object.entries(obj).filter(([k,o])=>/^[-\w]{10,40}$/.test(k)&&o&&typeof o==='object'&&o.classType&&o.ts);
  const miss=[];
  for(const [k,o] of ents){ try{ const s=await R('homeworks/'+k).once('value'); if(!s.exists()) miss.push([k,o]); }catch(e){ box.innerHTML='<div class="arch-meta">تعذّر الاتصال بقاعدة البيانات.</div>'; return; } }
  BK.missing=miss;
  box.innerHTML=`<div class="bk-sum"><b>${esc(label)}</b>: ${ents.length} واجب في النسخة، منها <b>${miss.length}</b> غير موجود حالياً في قاعدة البيانات.</div>`+
    (miss.length?miss.slice(0,40).map(([k,o])=>`<div class="bk-row"><span>${esc(o.subject||'')} • ${esc(o.classType)} • ${esc(ymd(o.ts))}</span></div>`).join('')+
    `<button type="button" class="bp" id="bkRestore" style="margin-top:.7rem"><i class="fa-solid fa-box-open"></i> استرجاع ${miss.length} واجب مفقود (دون تغيير الموجود)</button>`:'');
}
async function bkRestoreMissing(btn){
  if(!isAdmin()||!BK.missing.length) return; btn.disabled=true; let ok=0, fail=0;
  for(const [k,o] of BK.missing){
    try{ const r=await withTimeout(R('homeworks/'+k).transaction(cur=>cur===null?o:undefined),30000); if(r.committed) ok++; }
    catch(_){ fail++; }
  }
  logAct('استرجاع نسخة','homeworks',ok+' واجب'); BK.missing=[];
  $('bkPreview').innerHTML=`<div class="bk-sum">تم استرجاع ${ok} واجب${fail?' • فشل '+fail+' (أعد المحاولة)':''}. الواجبات المسترجعة التي مضى عليها 14 يوماً تظهر في الأرشيف.</div>`;
  ARCH.old=[]; ARCH.lastKey=null; ARCH.done=false; archLoadPage();
  toast(fail?'اكتمل الاسترجاع جزئياً':'تم الاسترجاع');
}
document.addEventListener('click',async e=>{
  const t=e.target.closest&&e.target.closest('#bkCard button'); if(!t||!isAdmin()) return;
  if(t.id==='bkNow') bkNow(t);
  else if(t.id==='bkDl') bkDownload(t);
  else if(t.id==='bkUp') $('bkFile').click();
  else if(t.id==='bkRestore') bkRestoreMissing(t);
  else if(t.dataset.bk){ t.disabled=true; try{ const j=await bkApi('/hw-backup-get',{key:t.dataset.bk}); await bkInspect(j,'نسخة '+t.dataset.bk.slice(5,15)); }catch(err){ toast('تعذّر قراءة النسخة: '+err.message); } finally{ t.disabled=false; } }
});
document.addEventListener('change',e=>{
  if(e.target.id!=='bkFile'||!isAdmin()) return; const f=e.target.files[0]; e.target.value=''; if(!f) return;
  f.text().then(t=>{ let o; try{ o=JSON.parse(t); }catch(_){ toast('الملف ليس JSON صالحاً'); return; } bkInspect(o,f.name); });
});

/* ===== استرجاع الواجبات التي حُذفت تلقائياً بالنظام القديم =====
   كل جهاز يحتفظ بنسخة محلية من آخر واجبات رآها. الأجهزة التي لم تُفتح منذ الحذف ما زالت تحملها.
   عند أول فتح بعد التحديث: كل واجب في تلك النسخة غير موجود في قاعدة البيانات، ولم يُسجَّل حذفه يدوياً، يُعاد كما هو.
   ما قبل بداية سجل الإجراءات (لا نعرف إن حُذف يدوياً) يُعاد مخفياً في الأرشيف ليراجعه المدير. */
async function hwRescue(){
  try{
    if(localStorage.getItem('furat_rescue_v1')||srvNow()>RESCUE_UNTIL) return;
    await rescueStash();
    const items=(await idb.get('kv','hws_rescue'))||[];
    const cand=items.filter(h=>h&&h.id&&h.classType&&h.ts&&+h.ts<RESCUE_CUTOFF);
    if(!cand.length){ localStorage.setItem('furat_rescue_v1',String(Date.now())); idb.del('kv','hws_rescue').catch(()=>{}); return; }
    const ls=toArr(await R('logs').once('value'));
    const logStart=Math.min(...ls.map(x=>+x.ts||Infinity));
    const dels=ls.filter(x=>x.act==='حذف'&&x.kind==='homeworks').map(x=>norm(x.detail));
    let n=0;
    for(const h of cand){
      const ex=await R('homeworks/'+h.id).once('value'); if(ex.exists()) continue;
      const head=norm(String(h.details||h.subject||'').replace(/\s+/g,' ').slice(0,60));
      if(head&&dels.some(d=>d.startsWith(head))) continue; /* حذفه صاحبه يدوياً: لا نعيده */
      const o={}; Object.keys(h).forEach(k=>{ if(k!=='id') o[k]=h[k]; });
      if(!(+h.ts>=logStart)){ o.hid=Math.round(srvNow()); o.hidBy='استرجاع تلقائي'; o.rec=o.hid; }
      const r=await R('homeworks/'+h.id).transaction(cur=>cur===null?o:undefined);
      if(r.committed) n++;
    }
    localStorage.setItem('furat_rescue_v1',String(Date.now())); idb.del('kv','hws_rescue').catch(()=>{});
    if(n){ if(me) logAct('استرجاع تلقائي','homeworks',n+' واجب من نسخة هذا الجهاز'); if(me) toast('تم استرجاع '+n+' واجب مفقود من نسخة هذا الجهاز'); }
  }catch(e){ console.warn('rescue',e); }
}
(function waitRescue(){
  if(connected===true&&srvOk&&live.hws) hwRescue(); else setTimeout(waitRescue,2500);
})();
