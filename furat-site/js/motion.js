/* =====================================================================
   إعدادية الفرات للبنين — طبقة الحركة
   مؤشر التبويبات، انتقالات View Transitions، بطاقة الإشعار، القصاصات الذهبية،
   الإضاءة التفاعلية، وتصغير الرأس. تعتمد على دوال app.js (tab, toast, esc, buzz).
   ===================================================================== */
/* مؤشر ذهبي ينزلق بين تبويبات الشريط السفلي */
function luxInd(){
  const nav=document.querySelector('.nav'); if(!nav) return;
  let ind=nav.querySelector('.nav-ind');
  if(!ind){ ind=document.createElement('i'); ind.className='nav-ind'; nav.appendChild(ind); nav.classList.add('has-ind'); }
  const on=nav.querySelector('.ni.on');
  if(!on||on.offsetParent===null){ ind.style.opacity='0'; return; }
  /* يعمل أفقياً (شريط سفلي) وعمودياً (شريط جانبي على الشاشات الكبيرة) */
  ind.style.opacity='1'; ind.style.width=on.offsetWidth+'px'; ind.style.height=on.offsetHeight+'px'; ind.style.transform='translate('+on.offsetLeft+'px,'+on.offsetTop+'px)';
}
{
  const _tab0=tab;
  tab=function(id,btn){
    /* بلا View Transition: كانت تلتقط صورة للصفحة كاملة في كل تبديل وتسبب تقطيعاً على الهواتف.
       انتقال .sec في CSS (transform + opacity) يكفي ويبقى على GPU */
    const from=curTab; _tab0(id,btn); luxInd();
    /* التبويب الجديد يبدأ من أوله: إن كان المستخدم نازلاً في الصفحة نرجعه لبداية المحتوى فوراً */
    if(id!==from){ const mn=$('main'), y=mn?mn.getBoundingClientRect().top+scrollY-8:0;
      if(scrollY>y){ const H=document.documentElement, sb=H.style.scrollBehavior; H.style.scrollBehavior='auto'; scrollTo(0,y); H.style.scrollBehavior=sb; } }
  };
}
addEventListener('resize',()=>luxInd());
try{ new MutationObserver(()=>luxInd()).observe(document.querySelector('.nav'),{subtree:true,attributes:true,attributeFilter:['class']}); }catch(_){}
requestAnimationFrame(luxInd); setTimeout(luxInd,600);

/* تبديل الوضع الليلي بموجة دائرية تنطلق من الزر */
function luxTheme(){
  const b=$('themeBtn');
  if(!document.startViewTransition||RM()||!b) return toggleTheme();
  const r=b.getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2, R=Math.hypot(Math.max(cx,innerWidth-cx),Math.max(cy,innerHeight-cy));
  const H=document.documentElement; H.classList.add('vt-theme');
  const vt=document.startViewTransition(()=>{ toggleTheme(); });
  vt.finished.finally(()=>H.classList.remove('vt-theme'));
  vt.ready.then(()=>document.documentElement.animate({clipPath:['circle(0px at '+cx+'px '+cy+'px)','circle('+R+'px at '+cx+'px '+cy+'px)']},{duration:560,easing:'cubic-bezier(.77,0,.175,1)',pseudoElement:'::view-transition-new(root)'})).catch(()=>{});
}

/* نغمة جرس خفيفة (بعد أول لمسة فقط بسبب سياسات المتصفح) */
let LXA=null;
addEventListener('pointerdown',()=>{ try{ if(!LXA) LXA=new (window.AudioContext||window.webkitAudioContext)(); if(LXA.state==='suspended') LXA.resume(); }catch(_){} },{passive:true});
function lxChime(){
  try{ if(!LXA||LXA.state!=='running') return; const t=LXA.currentTime;
    [[1318.5,0],[1760,.12]].forEach(([f,d])=>{ const o=LXA.createOscillator(), g=LXA.createGain(); o.type='sine'; o.frequency.value=f; g.gain.setValueAtTime(0,t+d); g.gain.linearRampToValueAtTime(.07,t+d+.015); g.gain.exponentialRampToValueAtTime(.0001,t+d+.9); o.connect(g).connect(LXA.destination); o.start(t+d); o.stop(t+d+1); });
  }catch(_){}
}

/* بطاقة الإشعار الفاخرة داخل التطبيق */
const LXN={q:[],busy:false,t:null,liveAt:0};
function luxNotify(title,body,opt){ LXN.q.push(Object.assign({title:title,body:body},opt||{})); if(!LXN.busy) lxnNext(); }
function luxLive(title,kicker,body,icon,tb){ LXN.liveAt=Date.now(); luxNotify(title,body,{kicker:kicker,icon:icon,tab:tb}); }
function lxnNext(){
  const n=LXN.q.shift(); if(!n){ LXN.busy=false; return; } LXN.busy=true;
  let el=$('lxn'); if(!el){ el=document.createElement('div'); el.id='lxn'; el.setAttribute('role','status'); el.setAttribute('aria-live','polite'); document.body.appendChild(el); }
  const dur=n.dur||6500;
  el.innerHTML='<div class="lxn-c"><div class="lxn-ic"><i class="fa-solid '+(n.icon||'fa-bell')+'"></i></div><div class="lxn-b"><div class="lxn-k">'+esc(n.kicker||'إشعار جديد')+' • الآن</div><div class="lxn-t">'+esc(n.title)+'</div>'+(n.body?'<div class="lxn-m">'+esc(n.body)+'</div>':'')+'</div><button type="button" class="lxn-x" aria-label="إغلاق"><i class="fa-solid fa-xmark"></i></button><i class="lxn-pg" style="animation-duration:'+dur+'ms"></i></div>';
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  if(!n.quiet){ buzz('ok'); lxChime(); }
  let closed=false;
  const close=()=>{ if(closed) return; closed=true; clearTimeout(LXN.t); el.classList.remove('on'); setTimeout(lxnNext,480); };
  const c=el.querySelector('.lxn-c'); let y0=null;
  c.onclick=e=>{ if(!e.target.closest('.lxn-x')&&n.tab&&$(n.tab)) tab(n.tab); close(); };
  c.onpointerdown=e=>{ y0=e.clientY; };
  c.onpointerup=e=>{ if(y0!==null&&e.clientY-y0<-25){ e.preventDefault(); close(); } y0=null; };
  LXN.t=setTimeout(close,dur);
}

/* قصاصات ذهبية احتفالية عند النجاح */
function luxConfetti(){
  if(RM()) return;
  const cv=document.createElement('canvas'); cv.className='lx-conf'; document.body.appendChild(cv);
  const D=Math.min(devicePixelRatio||1,1.5), W=innerWidth, H=innerHeight, x=cv.getContext('2d');
  cv.width=W*D; cv.height=H*D; x.scale(D,D);
  const C=['#D4AF37','#F3E5AB','#FFF7D6','#B8922A','#E9C964'], P=[];
  for(let i=0;i<70;i++){ const a=-Math.PI/2+(Math.random()-.5)*2.2, v=6+Math.random()*9; P.push({x:W/2,y:70,vx:Math.cos(a)*v,vy:Math.sin(a)*v*.8,w:5+Math.random()*6,h:3+Math.random()*5,r:Math.random()*6,vr:(Math.random()-.5)*.35,c:C[i%C.length],l:1}); }
  const t0=performance.now();
  (function fr(t){
    x.clearRect(0,0,W,H); let alive=false;
    for(const p of P){ p.vy+=.28; p.vx*=.985; p.vy*=.985; p.x+=p.vx; p.y+=p.vy; p.r+=p.vr; p.l=Math.max(0,1-(t-t0)/2300);
      if(p.y<H+20&&p.l>0){ alive=true; x.save(); x.globalAlpha=p.l; x.translate(p.x,p.y); x.rotate(p.r); x.scale(1,Math.cos(p.r*2)); x.fillStyle=p.c; x.fillRect(-p.w/2,-p.h/2,p.w,p.h); x.restore(); } }
    if(alive) requestAnimationFrame(fr); else cv.remove();
  })(t0);
}
/* الاحتفال للنشر فقط، لا لكل رسالة نجاح */
{ const _toast0=toast; toast=function(m){ _toast0(m); if(/تم النشر|تم نشر/.test(String(m))) luxConfetti(); }; }

/* إضاءة تتبع المؤشر على البطاقات + ميلان ثلاثي الأبعاد للإعلانات المثبّتة (للفأرة) */
document.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||RM()||!e.target.closest) return;
  const c=e.target.closest('.pcard'); if(!c) return;
  const r=c.getBoundingClientRect(), px=(e.clientX-r.left)/r.width-.5, py=(e.clientY-r.top)/r.height-.5;
  c.style.transform='perspective(800px) rotateY('+(px*10)+'deg) rotateX('+(-py*8)+'deg) translateY(-4px)';
},{passive:true});
document.addEventListener('pointerout',e=>{ const c=e.target.closest&&e.target.closest('.pcard'); if(c&&!c.contains(e.relatedTarget)) c.style.transform=''; },{passive:true});

/* الرأس يصغر بنعومة عند التمرير (مع هامش يمنع الارتجاف عند الحد) */
{
  const H=document.documentElement; let tk=false;
  const upd=()=>{ tk=false; const y=scrollY; if(y>48) H.classList.add('hdr-s'); else if(y<8) H.classList.remove('hdr-s'); };
  /* الرأس لم يعد ثابتاً، فلا حاجة لمراقبة التمرير */
  void upd; void tk;
}

/* الرابط يعكس التبويب الحالي (#hw ...) فيبقى بعد التحديث ويمكن مشاركته */
{
  const MAP={news:'tabNews',hw:'tabHw',grades:'tabGrades',sched:'tabSched',staff:'tabStaff'}, REV={};
  Object.keys(MAP).forEach(k=>{ REV[MAP[k]]=k; });
  const _t1=tab;
  tab=function(id,btn){ _t1(id,btn); try{ history.replaceState(null,'','#'+(REV[id]||'news')); }catch(_){} };
  const fromHash=()=>{ const id=MAP[location.hash.slice(1)]; if(id&&id!=='tabStaff'&&id!==curTab&&$(id)) tab(id); };
  addEventListener('hashchange',fromHash); setTimeout(fromHash,0);
}

/* أيقونات الزخرفة مخفية عن قارئات الشاشة (تُطبَّق أيضاً على كل ما يُرسم لاحقاً) */
{
  const mark=()=>document.querySelectorAll('i[class*="fa-"]:not([aria-hidden])').forEach(i=>i.setAttribute('aria-hidden','true'));
  mark(); let q=0;
  new MutationObserver(()=>{ if(!q) q=requestAnimationFrame(()=>{ q=0; mark(); }); }).observe(document.body,{childList:true,subtree:true});
}

/* لوحة المفاتيح: Esc يغلق النافذة العلوية، وTab يدور داخلها */
document.addEventListener('keydown',e=>{
  const open=[...document.querySelectorAll('.modal:not(.hidden):not(.closing)')], m=open[open.length-1];
  if(e.key==='Escape'){
    const lb=$('lb'); if(lb&&!lb.classList.contains('hidden')){ closeLb(); return; }
    if(m){ if(m.id==='classM'&&$('classX')&&$('classX').classList.contains('hidden')) return; hide(m.id); return; }
    if(TOUR&&TOUR.on) tourEnd();
  } else if(e.key==='Tab'&&m){
    const f=[...m.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]):not([type=file]),select,textarea')].filter(x=>x.offsetParent!==null);
    if(!f.length) return;
    const a=f[0], z=f[f.length-1], cur=document.activeElement, box=m.querySelector('.mb');
    if(e.shiftKey&&(cur===a||cur===box)){ e.preventDefault(); z.focus(); }
    else if(!e.shiftKey&&cur===z){ e.preventDefault(); a.focus(); }
  }
});

/* عدّاد متحرك لأرقام الإحصائيات: يبدأ من القيمة السابقة لا من الصفر، فيُظهر التغيّر فقط */
{
  const prev=new Map();
  const count=box=>{
    box.querySelectorAll('.stl>b:last-child,.stl>span:last-child').forEach((el,i)=>{
      if(el.children.length) return; const s=el.textContent.trim(); if(!/^\d+$/.test(s)) return;
      const to=+s, from=prev.has(i)?prev.get(i):0; prev.set(i,to);
      if(from===to||RM()) return;
      const t0=performance.now(), d=Math.min(900,350+Math.abs(to-from)*40);
      el.textContent=from;
      (function f(t){ const k=Math.min(1,(t-t0)/d), e=1-Math.pow(1-k,4); el.textContent=Math.round(from+(to-from)*e); if(k<1) requestAnimationFrame(f); })(t0);
    });
  };
  const _rs=renderStats;
  renderStats=function(){ _rs.apply(this,arguments); const b=$('statsBox'); if(b&&b.offsetParent!==null) count(b); };
}

/* أول فتح فقط: دخول متتابع للمحتوى بعد شاشة الافتتاح، ثم لا يتكرر عند التنقل */
{
  const H=document.documentElement;
  const go=()=>{ H.classList.add('first'); setTimeout(()=>H.classList.remove('first'),1400); };
  if(H.classList.contains('lx-enter')) go();
  else new MutationObserver((_,o)=>{ if(H.classList.contains('lx-enter')){ o.disconnect(); go(); } }).observe(H,{attributes:true,attributeFilter:['class']});
}

/* الخبر أو الواجب الذي يصل مباشرة يدخل وحده ويومض مرة؛ البحث والتصفية لا يحرّكان شيئاً */
{
  const SRC={news:()=>newsAll,homeworks:()=>hws,grades:()=>gradesAll}, known={};
  const mark=k=>{
    const ids=new Set((SRC[k]()||[]).map(x=>x.id)), prev=known[k]; known[k]=ids;
    if(!prev||!prev.size) return;
    document.querySelectorAll('.item[data-vk="'+k+'"]').forEach(el=>{ if(!prev.has(el.dataset.vid)) el.classList.add('is-new'); });
  };
  [['renderNews','news'],['renderHw','homeworks'],['renderGrades','grades']].forEach(([fn,k])=>{
    const o=window[fn]; if(typeof o!=='function') return;
    window[fn]=function(){ const r=o.apply(this,arguments); try{ mark(k); }catch(_){} return r; };
  });
}

/* الورقة السفلية تُسحب للأسفل لإغلاقها (من المقبض أو شريط العنوان)، وترتد بنابض إن لم تُسحب كفاية */
{
  let st=null;
  document.addEventListener('pointerdown',e=>{
    if(!matchMedia('(max-width:640px)').matches||!e.target.closest) return;
    const mb=e.target.closest('.modal .mb'); if(!mb||e.target.closest('button,input,select,textarea,a,label')) return;
    if(e.clientY-mb.getBoundingClientRect().top>72) return;
    const m=mb.closest('.modal'); if(m.id==='classM'&&$('classX')&&$('classX').classList.contains('hidden')) return;
    st={mb,m,y0:e.clientY,t0:performance.now(),dy:0,id:e.pointerId}; mb.classList.add('dragging');
    try{ mb.setPointerCapture(e.pointerId); }catch(_){}
  });
  document.addEventListener('pointermove',e=>{
    if(!st||e.pointerId!==st.id) return;
    let dy=e.clientY-st.y0; if(dy<0) dy=-Math.pow(-dy,.6); /* مقاومة عند السحب للأعلى */
    st.dy=dy; st.mb.style.transform='translateY('+dy+'px)';
  },{passive:true});
  const end=e=>{
    if(!st||e.pointerId!==st.id) return; const {mb,m,dy,t0}=st; st=null; mb.classList.remove('dragging');
    const v=dy/Math.max(1,performance.now()-t0);
    if(dy>120||(dy>36&&v>.55)){ buzz('tick'); hide(m.id); setTimeout(()=>{ mb.style.transform=''; },300); }
    else{ mb.classList.add('snap'); requestAnimationFrame(()=>{ mb.style.transform=''; }); setTimeout(()=>mb.classList.remove('snap'),460); }
  };
  document.addEventListener('pointerup',end); document.addEventListener('pointercancel',end);
}

/* صورة مشتركة: الصورة المضغوطة تكبر من مكانها نفسه إلى العارض (FLIP)، وتعود إليه عند الإغلاق */
{
  let src=null;
  document.addEventListener('click',e=>{ const z=e.target.closest&&e.target.closest('.zoomable'); if(z) src=z; },true);
  const fly=(img,from,dir)=>{
    const a=from.getBoundingClientRect(), b=img.getBoundingClientRect();
    if(!a.width||!b.width) return null;
    const sx=a.width/b.width, sy=a.height/b.height,
          dx=(a.left+a.width/2)-(b.left+b.width/2), dy=(a.top+a.height/2)-(b.top+b.height/2);
    const k=[{transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`,borderRadius:'12px'},{transform:'none',borderRadius:'0'}];
    return img.animate(dir>0?k:k.reverse(),{duration:dir>0?460:300,easing:dir>0?'cubic-bezier(.32,.72,0,1)':'cubic-bezier(.23,1,.32,1)',fill:'both'});
  };
  if(typeof openLb==='function'){
    const o=openLb;
    window.openLb=openLb=function(s){
      const from=src; src=null; o.apply(this,arguments);
      const img=$('lbImg'); if(!img||!from||RM()||!from.isConnected) return;
      img.style.animation='none';
      const go=()=>{ const an=fly(img,from,1); if(an) an.onfinish=()=>an.cancel(); from.style.visibility='hidden'; img._from=from;
        setTimeout(()=>{ if($('lb').classList.contains('hidden')) from.style.visibility=''; },470); };
      img.complete&&img.naturalWidth?go():img.addEventListener('load',go,{once:true});
    };
  }
  if(typeof closeLb==='function'){
    const c=closeLb;
    window.closeLb=closeLb=function(){
      const img=$('lbImg'); if(img&&img._closing) return;
      const from=img&&img._from; if(img) img._from=null;
      const done=()=>{ if(from) from.style.visibility=''; if(img) img.style.animation=''; };
      const zoomed=img&&img.style.transform&&!/translate\(0px, ?0px\) scale\(1\)/.test(img.style.transform);
      if(!from||RM()||!from.isConnected||zoomed){ c.apply(this,arguments); done(); return; }
      const an=fly(img,from,-1); if(!an){ c.apply(this,arguments); done(); return; }
      img._closing=true;
      $('lb').style.transition='background-color 300ms'; $('lb').style.backgroundColor='rgba(0,0,0,0)';
      an.onfinish=()=>{ img._closing=false; c(); an.cancel(); $('lb').style.backgroundColor=''; $('lb').style.transition=''; done(); };
    };
  }
}

/* «اقرأ المزيد»: النصوص الطويلة فقط تُطوى بزر حقيقي، وتتمدد بسلاسة؛ حالة الفتح تبقى بعد تحديث البيانات */
{
  const open=new Set();
  const clamp=root=>{
    root.querySelectorAll('.item p[style*="pre-line"]:not([data-cl])').forEach(p=>{
      const t=p.textContent||'', lines=t.split('\n').length;
      if(t.length<360&&lines<8) return;
      const it=p.closest('.item'), id=it&&(it.dataset.vk+':'+it.dataset.vid); p.dataset.cl='1';
      const b=document.createElement('button'); b.type='button'; b.className='more-btn';
      const set=on=>{ p.classList.toggle('clamped',!on); b.setAttribute('aria-expanded',on); b.innerHTML=(on?'عرض أقل':'اقرأ المزيد')+' <i class="fa-solid fa-chevron-down"></i>'; };
      set(open.has(id)); p.after(b);
      b.addEventListener('click',()=>{
        const on=p.classList.contains('clamped'); if(id){ on?open.add(id):open.delete(id); }
        if(RM()){ set(on); return; }
        const h0=p.offsetHeight; set(on); const h1=p.offsetHeight;
        p.animate([{height:h0+'px'},{height:h1+'px'}],{duration:on?420:300,easing:'cubic-bezier(.32,.72,0,1)'});
      });
    });
  };
  ['renderNews','renderHw','renderGrades'].forEach(fn=>{
    const o=window[fn]; if(typeof o!=='function') return;
    window[fn]=function(){ const r=o.apply(this,arguments); try{ clamp(document); }catch(_){} return r; };
  });
}
