document.documentElement.dir='rtl'; document.documentElement.lang='ar';
const {useState,useEffect,useMemo,useRef,useContext,createContext}=React;

/* ---------- storage (localStorage with in-memory fallback) ---------- */
const mem={}; let lsFailed=false;
const LS={
  get(k,d){ if(k in mem) return mem[k]; try{const v=localStorage.getItem(k); return v?JSON.parse(v):d}catch(e){return d} },
  set(k,v){ mem[k]=v; try{localStorage.setItem(k,JSON.stringify(v)); return true}catch(e){lsFailed=true; return false} }
};

/* ---------- helpers ---------- */
const toEn=s=>String(s??'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
const num=v=>{const n=parseFloat(toEn(v).replace(/,/g,''));return isFinite(n)?n:0};
const fmt=(n,d=2)=>Number(n||0).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:d});
const uid=()=>Math.random().toString(36).slice(2,10);
const dayMs=864e5;
const UNITS={m2:'م²',lm:'م.ط',qty:'عدد',lump:'مقطوعية'};
const MUNITS=['م²','م.ط','م³','عدد','كجم','طن','كيس','لفة','لتر','مقطوعية'];
const EXP_CATS=['عمالة','مستلزمات تثبيت','نقل ومعدات','مصروفات تشغيلية أخرى'];
const todayISO=()=>new Date().toISOString().slice(0,10);
const dfmt=d=>new Date(d).toLocaleDateString('en-GB');
const tone=m=>m>=20?'good':m>=10?'warn':'bad';
const toneLabel=m=>m>=20?'ممتاز':m>=10?'مقبول':'ضعيف';

/* ---------- 22 Arab countries ---------- */
const C=(c,n,f,d,cur,bank,iban,taxL,tax,cr,city,ph,vat)=>({c,n,f,d,cur,bank,iban,taxL,tax,cr,city,ph,vat});
const COUNTRIES=[
C('SA','السعودية','🇸🇦','966','ر.س','مصرف الراجحي','SA03 8000 0000 6080 1016 7519','الرقم الضريبي (15 رقماً)','300123456700003','1010123456','الرياض - حي العليا','501234567',15),
C('AE','الإمارات','🇦🇪','971','د.إ','بنك الإمارات دبي الوطني','AE07 0331 2345 6789 0123 456','رقم التسجيل الضريبي TRN','100123456700003','CN-1234567','دبي - بر دبي','501234567',5),
C('EG','مصر','🇪🇬','20','ج.م','البنك الأهلي المصري','EG38 0019 0005 0000 0000 2631 8000 2','رقم التسجيل الضريبي','123-456-789','123456','القاهرة - مدينة نصر','1012345678',14),
C('YE','اليمن','🇾🇪','967','ر.ي','بنك الكريمي الإسلامي','YE21 KRMI 0000 0000 3000 1234 56','رقم البطاقة الضريبية','1234567','12345/2020','صنعاء - شارع الستين','771234567',5),
C('KW','الكويت','🇰🇼','965','د.ك','بنك الكويت الوطني','KW81 CBKU 0000 0000 0000 1234 5601 01','رقم الترخيص التجاري','123456','123456','الكويت - شرق','51234567',0),
C('QA','قطر','🇶🇦','974','ر.ق','بنك قطر الوطني QNB','QA58 DOHB 0000 1234 5678 90AB CDEF G','رقم التسجيل الضريبي','12345678901','12345','الدوحة - الدفنة','33123456',0),
C('BH','البحرين','🇧🇭','973','د.ب','بنك البحرين الوطني','BH67 BMAG 0000 1299 1234 56','رقم التسجيل الضريبي','220012345600002','12345-1','المنامة - السيف','36123456',10),
C('OM','عُمان','🇴🇲','968','ر.ع','بنك مسقط','OM81 0180 0000 1299 1234 567','رقم التسجيل الضريبي','OM1100123456','1234567','مسقط - الخوير','91234567',5),
C('JO','الأردن','🇯🇴','962','د.أ','البنك العربي','JO94 CBJO 0010 0000 0000 0131 0003 02','الرقم الضريبي','12345678','123456','عمّان - الشميساني','791234567',16),
C('IQ','العراق','🇮🇶','964','د.ع','مصرف الرافدين','IQ98 NBIQ 8501 2345 6789 012','الرقم الضريبي','1234567890','12345','بغداد - الكرادة','7701234567',0),
C('MA','المغرب','🇲🇦','212','د.م','التجاري وفا بنك','MA64 0117 8000 0001 2345 6789 012','رقم التعريف الموحد ICE','001234567000089','RC 123456','الدار البيضاء - المعاريف','612345678',20),
C('DZ','الجزائر','🇩🇿','213','د.ج','بنك الجزائر الخارجي BEA','DZ58 0002 1000 0111 3000 0007 0','الرقم الجبائي NIF','000123456789012','16/00-1234567B12','الجزائر - حيدرة','551234567',19),
C('TN','تونس','🇹🇳','216','د.ت','بنك تونس العربي الدولي BIAT','TN59 1000 6035 1835 9847 8831','المعرف الجبائي','1234567/A/M/000','B1234562020','تونس - المنزه','20123456',19),
C('LY','ليبيا','🇱🇾','218','د.ل','مصرف الجمهورية','LY83 0020 4800 0020 1001 2036 1','الرقم الضريبي','123456','12345','طرابلس - حي الأندلس','912345678',0),
C('LB','لبنان','🇱🇧','961','ل.ل','بنك عوده','LB62 0999 0000 0001 0019 0122 9114','رقم التسجيل الضريبي','1234567-601','1234567','بيروت - الحمرا','71123456',11),
C('SY','سوريا','🇸🇾','963','ل.س','بنك سوريا الدولي الإسلامي','SY00 0000 0000 0000 0000 0000 00','الرقم الضريبي','12345678901','12345','دمشق - المزة','944123456',0),
C('PS','فلسطين','🇵🇸','970','ش.ج','بنك فلسطين','PS92 PALS 0000 0000 0204 0016 7740','رقم المشتغل المرخص','123456789','12345678','رام الله - الماصيون','599123456',16),
C('SD','السودان','🇸🇩','249','ج.س','بنك الخرطوم','SD21 2901 0501 2340 0100','الرقم الضريبي','12345678','12345','الخرطوم - الرياض','912345678',17),
C('SO','الصومال','🇸🇴','252','ش.ص','بنك سلام الصومالي','SO21 1000 0010 0100 0100 141','رقم التسجيل الضريبي','12345','SO-1234','مقديشو - حمر وين','615123456',0),
C('DJ','جيبوتي','🇩🇯','253','ف.ج','بنك الأعمال الدولي BCIMR','DJ21 0001 0000 0001 5400 0100 186','الرقم الضريبي','1234567','123456','جيبوتي - بلفدير','77123456',10),
C('MR','موريتانيا','🇲🇷','222','أ.م','البنك الموريتاني للتجارة الدولية BMCI','MR13 0002 0001 0100 0012 3456 753','الرقم الضريبي NIF','12345678','12345','نواكشوط - تفرغ زينة','22123456',16),
C('KM','جزر القمر','🇰🇲','269','ف.ق','بنك التنمية في جزر القمر BDC','KM46 0000 5000 0108 0100 0010 0','الرقم الضريبي','1234567','12345','موروني - ماجيكافيني','3212345',10)
];
const CBY=Object.fromEntries(COUNTRIES.map(x=>[x.c,x]));

/* ---------- supabase ---------- */
const CFG=window.MP_CONFIG||{};
const configured=!!(CFG.SUPABASE_URL&&CFG.SUPABASE_ANON_KEY&&!/YOUR/.test(CFG.SUPABASE_URL+CFG.SUPABASE_ANON_KEY)&&window.supabase);
const sb=configured?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY):null;
const isEmail=s=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
const uuid=()=>'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)});
const errAr=e=>{
  const raw=String((e&&e.message)||e||''); const m=raw.toLowerCase();
  if(m.includes('invalid_code')) return 'كود غير صالح لهذا الحساب أو مستخدم من قبل.';
  if(m.includes('signups not allowed')||m.includes('user not found')) return 'لا يوجد حساب بهذه البيانات. أنشئ حساباً جديداً.';
  if(m.includes('rate limit')||m.includes('too many')||m.includes('security purposes')) return 'محاولات كثيرة. انتظر دقيقة ثم أعد المحاولة.';
  if(m.includes('provider')&&m.includes('phone')||m.includes('sms')&&m.includes('not')) return 'تسجيل الجوال غير مفعّل بعد في الخادم. استخدم البريد الإلكتروني.';
  if(m.includes('anonymous')) return 'التجربة المجانية غير مفعّلة في الخادم (Anonymous sign-ins).';
  if(m.includes('expired')||m.includes('invalid')) return 'الرمز غير صحيح أو انتهت صلاحيته.';
  if(m.includes('row-level security')||m.includes('42501')) return 'اشتراكك غير فعّال.';
  if(m.includes('failed to fetch')||m.includes('network')) return 'تعذّر الاتصال بالإنترنت.';
  return 'حدث خطأ: '+raw;
};


/* ---------- app context ---------- */
const Ctx=createContext({});
function copyText(t,toast){
  const ok=()=>toast('تم النسخ ✓');
  const fb=()=>{try{const a=document.createElement('textarea');a.value=t;a.style.position='fixed';a.style.opacity='0';document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();ok()}catch(e){toast('تعذّر النسخ، حدّد النص يدوياً')}};
  try{navigator.clipboard.writeText(t).then(ok,fb)}catch(e){fb()}
}

/* ---------- logo ---------- */
function Logo({size=44,tone='dark'}){
  const id=React.useId().replace(/:/g,'');
  const roof=tone==='light'?'#EAF1FB':tone==='paper'?'#0B192C':'var(--logo)';
  const shade=tone==='light'?'#AFC1DD':tone==='paper'?'#06101F':'var(--logo-shade)';
  return (
  <svg viewBox="130 110 1350 800" height={size} width={size*1.69} role="img" aria-label="شعار مُقاول برو" style={{flex:'none'}}>
    <defs><linearGradient id={'g'+id} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#EA580C"/><stop offset=".55" stopColor="#F59E0B"/><stop offset="1" stopColor="#EA580C"/></linearGradient></defs>
    <path d="M160 562 L773 137 L1322 538 Q1200 512 1076 524 L773 291 L583 424 L412 481 Q280 520 160 562Z" style={{fill:roof}}/>
    <path d="M160 562 L773 251 L1120 520 L1076 524 L773 291 L583 424 L412 481 Q280 520 160 562Z" style={{fill:shade,opacity:.55}}/>
    <path d="M412 481 L583 424 L583 646 Q490 685 412 738Z" style={{fill:roof}}/>
    <g style={{fill:roof}}><rect x="695" y="403" width="68" height="67"/><rect x="782" y="403" width="68" height="67"/><rect x="695" y="488" width="68" height="67"/><rect x="782" y="488" width="68" height="67"/>
    <path d="M1039 265 H1161 V418 L1039 324Z"/></g>
    <path d="M224 881 C520 660 880 530 1130 537 C1290 541 1390 575 1456 606 C1330 575 1190 578 1070 598 C780 650 470 790 224 881Z" fill={'url(#g'+id+')'}/>
    <path d="M224 881 C480 770 800 650 1090 598 C1210 578 1340 575 1456 606 C1330 592 1210 592 1100 614 C800 668 480 802 224 881Z" fill="#EA580C"/>
  </svg>);
}
const Brand=({size=40,tone='dark',textCls=''})=>(
  <div className="flex items-center gap-3"><Logo size={size} tone={tone}/><span className={'fd font-extrabold leading-none '+textCls} style={{fontSize:size*0.62}}>مُقاول برو</span></div>);

/* ---------- tiny UI kit ---------- */
const F=({l,children,cls=''})=><label className={'block '+cls}><span className="lbl">{l}</span>{children}</label>;
const Num=({value,onChange,...r})=><input className="inp tnum" inputMode="decimal" value={value} onChange={e=>onChange(toEn(e.target.value).replace(/[^0-9.]/g,''))} {...r}/>;
const Seg=({value,onChange,options,label,cls=''})=>(
  <div className={'seg '+cls} role="radiogroup" aria-label={label}>{options.map(o=>
    <button key={o.v} type="button" role="radio" aria-checked={value===o.v} onClick={()=>onChange(o.v)}>{o.l}</button>)}</div>);
function Modal({title,onClose,children}){
  useEffect(()=>{const h=e=>e.key==='Escape'&&onClose();window.addEventListener('keydown',h);return()=>window.removeEventListener('keydown',h)},[]);
  return (<div className="modal-bg" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="flex items-center justify-between gap-3 mb-3"><h2 className="text-xl font-bold">{title}</h2>
        <button className="btn btn-g btn-sm" onClick={onClose} aria-label="إغلاق">✕</button></div>{children}</div></div>);
}
function ConfirmBtn({label,confirmLabel='تأكيد الحذف؟',onYes,cls='btn btn-g btn-sm'}){
  const [s,setS]=useState(false);
  useEffect(()=>{if(!s)return;const t=setTimeout(()=>setS(false),3500);return()=>clearTimeout(t)},[s]);
  return <button type="button" className={s?'btn btn-danger btn-sm':cls} onClick={()=>s?onYes():setS(true)}>{s?confirmLabel:label}</button>;
}
const CopyRow=({label,value,mono})=>{const {toast}=useContext(Ctx);return(
  <div className="sub p-3 flex items-center justify-between gap-3">
    <div className="min-w-0"><div className="lbl !mb-0">{label}</div><div className={'font-bold break-all '+(mono?'tnum':'')} dir="ltr" style={{textAlign:'start'}}>{value}</div></div>
    <button className="btn btn-n btn-sm shrink-0" onClick={()=>copyText(value,toast)}>نسخ</button></div>)};

/* ---------- calculations ---------- */
function calc(p){
  const contract=p.items.reduce((s,i)=>s+num(i.qty)*num(i.price),0);
  const supply=p.scope==='supply';
  const matRaw=supply?p.materials.reduce((s,m)=>s+num(m.qty)*num(m.cost),0):0;
  const waste=supply?matRaw*num(p.waste)/100:0;
  const mat=matRaw+waste;
  const exp=p.expenses.reduce((s,e)=>s+num(e.qty)*num(e.price),0);
  const cost=mat+exp, profit=contract-cost, margin=contract>0?profit/contract*100:0;
  return {contract,matRaw,waste,mat,exp,cost,profit,margin};
}
function actual(p){
  const t={purchase:0,expense:0,shortage:0,returns:0,deduction:0,payment:0};
  p.txs.forEach(x=>{const a=num(x.amount); if(x.type==='shortage'){ if(x.dir==='return')t.returns+=a; else t.shortage+=a }else t[x.type]+=a});
  const rev=calc(p).contract-t.deduction, cost=t.purchase+t.expense+t.shortage-t.returns;
  return {...t,rev,cost,profit:rev-cost,remaining:rev-t.payment,margin:rev>0?(rev-cost)/rev*100:0};
}

/* ---------- default data per country ---------- */
function defaultOrg(cc,name,email,phone){
  const c=CBY[cc]||COUNTRIES[0];
  return {name:name||'',cc,tax:'',cr:'',phone:phone||'',email:email||'',city:'',bank:c.bank,iban:''};
}
function blankProject(no,cc){
  const c=CBY[cc]||COUNTRIES[0];
  return {id:uuid(),no,name:'',client:'',clientPhone:'',location:'',status:'تسعير',scope:'supply',created:Date.now(),
    items:[{id:uid(),desc:'',spec:'',unit:'m2',qty:'',price:''}],materials:[],waste:'8',expenses:[],
    vat:String(c.vat),validity:'15',terms:'',txs:[]};
}
function sampleProject(no,cc){
  const p=blankProject(no,cc);
  return {...p,sample:true,name:'تركيب أرضيات بورسلان - فيلا الياسمين',client:'م. عبدالله الحربي',location:(CBY[cc]||COUNTRIES[0]).city,status:'قيد التنفيذ',
    items:[{id:uid(),desc:'توريد وتركيب بورسلان 60×60 سم',spec:'بورسلان درجة أولى، لاصق إسمنتي، فواصل 2 مم، تسليم مع التنظيف',unit:'m2',qty:'220',price:'145'},
           {id:uid(),desc:'توريد وتركيب وزرة (سكيرتنق) بورسلان',spec:'ارتفاع 10 سم، قص وتشطيب الزوايا',unit:'lm',qty:'180',price:'22'}],
    materials:[{id:uid(),name:'بورسلان 60×60',unit:'م²',qty:'240',cost:'78'},{id:uid(),name:'لاصق إسمنتي',unit:'كيس',qty:'55',cost:'21'}],
    expenses:[{id:uid(),cat:'عمالة',name:'فنيو تركيب (عامل/يوم)',qty:'36',price:'120'},{id:uid(),cat:'مستلزمات تثبيت',name:'فواصل وصلبات وأدوات',qty:'1',price:'600'},{id:uid(),cat:'نقل ومعدات',name:'نقل وتحميل',qty:'1',price:'450'}],
    txs:[{id:uid(),type:'payment',date:todayISO(),desc:'دفعة مقدمة 50%',amount:'17930',file:null,dir:''},
         {id:uid(),type:'purchase',date:todayISO(),desc:'فاتورة بورسلان - المورد الرئيسي',amount:'18900',file:null,dir:''},
         {id:uid(),type:'expense',date:todayISO(),desc:'أجور الأسبوع الأول',amount:'1700',file:null,dir:''}]};
}

/* ---------- files (Supabase Storage, private bucket) ---------- */
function readFile(file){
  return new Promise((res,rej)=>{
    if(file.type.startsWith('image/')){
      const fr=new FileReader(); fr.onerror=()=>rej(new Error('read'));
      fr.onload=()=>{const img=new Image(); img.onerror=()=>rej(new Error('img'));
        img.onload=()=>{const r=Math.min(1,1600/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*r));c.height=Math.max(1,Math.round(img.height*r));
          const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);
          c.toBlob(b=>b?res({name:file.name,type:'image/jpeg',blob:b}):rej(new Error('img')),'image/jpeg',0.8)};
        img.src=fr.result};
      fr.readAsDataURL(file);
    } else if(file.type==='application/pdf'){
      if(file.size>5*1024*1024) rej(new Error('big')); else res({name:file.name,type:'application/pdf',blob:file});
    } else rej(new Error('type'));
  });
}
function uploadAttachment(file,userId){
  return readFile(file).then(r=>{
    const path=userId+'/'+uuid()+(r.type==='application/pdf'?'.pdf':'.jpg');
    return sb.storage.from('attachments').upload(path,r.blob,{contentType:r.type}).then(({error})=>{ if(error) throw error; return {name:r.name,type:r.type,path}; });
  });
}
function FilePreview({file,onClose}){
  const [url,setUrl]=useState(''); const [err,setErr]=useState('');
  useEffect(()=>{sb.storage.from('attachments').createSignedUrl(file.path,600).then(({data,error})=>{ if(error||!data) setErr('تعذّر فتح الملف'); else setUrl(data.signedUrl)})},[file.path]);
  return (<Modal title={file.name} onClose={onClose}>
    {err&&<p style={{color:'var(--bad)'}}>{err}</p>}
    {!url&&!err&&<p style={{color:'var(--muted)'}}>جارٍ التحميل…</p>}
    {url&&(file.type==='application/pdf'
      ? <div><iframe title={file.name} src={url} style={{width:'100%',height:'60vh',border:'1px solid var(--line)',borderRadius:10,background:'#fff'}}/><a className="underline font-bold" style={{color:'var(--accent)'}} href={url} target="_blank" rel="noopener noreferrer">فتح الملف في تبويب جديد</a></div>
      : <img src={url} alt={file.name} style={{width:'100%',borderRadius:10}}/>)}
  </Modal>);
}


/* =====================================================================
   AUTH (Supabase Auth: OTP by email / phone, anonymous trial)
   ===================================================================== */
function CountrySelect({value,onChange,id,withDial}){
  return <select id={id} className="inp" value={value} onChange={e=>onChange(e.target.value)}>
    {COUNTRIES.map(c=><option key={c.c} value={c.c}>{c.f} {c.n}{withDial?` (+${c.d})`:''}</option>)}</select>;
}
const OTP_LEN=6;
function OtpBox({target,onVerify,onBack,onResend}){
  const [vals,setVals]=useState(Array(OTP_LEN).fill('')); const [err,setErr]=useState(''); const [busy,setBusy]=useState(false); const [left,setLeft]=useState(60);
  const refs=useRef([]);
  useEffect(()=>{refs.current[0]&&refs.current[0].focus()},[]);
  useEffect(()=>{if(left<=0)return;const t=setTimeout(()=>setLeft(l=>l-1),1000);return()=>clearTimeout(t)},[left]);
  const reset=()=>{setVals(Array(OTP_LEN).fill(''));setTimeout(()=>refs.current[0]&&refs.current[0].focus(),50)};
  const submit=tok=>{setBusy(true);setErr('');onVerify(tok).then(m=>{ if(m){setBusy(false);setErr(m);reset()} })};
  const set=(i,v)=>{
    v=toEn(v).replace(/\D/g,'').slice(-1); const n=[...vals]; n[i]=v; setVals(n); setErr('');
    if(v&&i<OTP_LEN-1) refs.current[i+1].focus();
    if(n.every(x=>x)) submit(n.join(''));
  };
  const key=(i,e)=>{ if(e.key==='Backspace'&&!vals[i]&&i>0) refs.current[i-1].focus() };
  const paste=e=>{const d=toEn(e.clipboardData.getData('text')).replace(/\D/g,'').slice(0,OTP_LEN); if(d.length===OTP_LEN){e.preventDefault();setVals(d.split(''));submit(d)}};
  return (<div className="text-center">
    <h2 className="text-xl font-bold mb-1">أدخل رمز التحقق</h2>
    <p className="mb-4" style={{color:'var(--muted)'}}>أرسلنا رمزاً من {OTP_LEN} أرقام إلى<br/><b dir="ltr" className="tnum">{target}</b></p>
    <div className={'flex justify-center gap-2 mb-3 '+(err?'shake':'')} dir="ltr" onPaste={paste}>
      {vals.map((v,i)=><input key={i} id={'otp'+i} ref={el=>refs.current[i]=el} className="otp tnum" inputMode="numeric" autoComplete="one-time-code" maxLength={1} value={v} disabled={busy} aria-label={'الخانة '+(i+1)} onChange={e=>set(i,e.target.value)} onKeyDown={e=>key(i,e)} style={err?{borderColor:'var(--bad)'}:null}/>)}
    </div>
    {busy&&<p style={{color:'var(--muted)'}}>جارٍ التحقق…</p>}
    {err&&<p className="font-bold mb-2" role="alert" style={{color:'var(--bad)'}}>{err}</p>}
    <div className="flex flex-col items-center gap-2 mt-4">
      <button className="btn btn-g btn-sm" disabled={left>0} onClick={()=>{setLeft(60);reset();onResend()}}>{left>0?`إعادة الإرسال بعد ${left} ثانية`:'إعادة إرسال الرمز'}</button>
      <button className="btn btn-g btn-sm" onClick={onBack}>تعديل البيانات</button>
    </div></div>);
}

function useContactForm(cc){
  const c=CBY[cc]||COUNTRIES[0];
  const [method,setMethod]=useState('phone'); const [contact,setContact]=useState('');
  const digits=toEn(contact).replace(/\D/g,'').replace(/^0+/,'');
  const target=method==='email'?toEn(contact).trim().toLowerCase():'+'+c.d+digits;
  const valid=method==='email'?isEmail(toEn(contact).trim()):digits.length>=7;
  return {c,method,setMethod,contact,setContact,target,valid};
}
function ContactField({cf,err}){
  const {c,method,setMethod,contact,setContact}=cf;
  return (<div>
    <div className="flex items-center justify-between mb-1"><span className="lbl !mb-0">{method==='phone'?'رقم الجوال':'البريد الإلكتروني'}</span>
      <button type="button" className="text-sm font-bold underline" style={{color:'var(--accent)'}} onClick={()=>{setMethod(method==='phone'?'email':'phone');setContact('')}}>{method==='phone'?'استخدام البريد بدلاً من ذلك':'استخدام رقم الجوال بدلاً من ذلك'}</button></div>
    {method==='phone'
      ? <div className="flex gap-2" dir="ltr"><div className="sub flex items-center justify-center px-3 font-bold tnum shrink-0" style={{minWidth:78}}>+{c.d}</div>
          <input id="auth-contact" className="inp tnum" inputMode="tel" dir="ltr" value={contact} onChange={e=>setContact(e.target.value)} placeholder={c.ph}/></div>
      : <input id="auth-contact" className="inp" type="email" dir="ltr" value={contact} onChange={e=>setContact(e.target.value)} placeholder="name@company.com"/>}
  </div>);
}

function AuthFlow({onTrial}){
  const [tab,setTab]=useState('login'); const [cc,setCc]=useState('SA'); const [name,setName]=useState('');
  const cf=useContactForm(cc); const [err,setErr]=useState(''); const [step,setStep]=useState('form'); const [busy,setBusy]=useState(false);
  const trialUsed=!!LS.get('mp_trial_used',false);
  const send=()=>{
    const opts=tab==='register'?{shouldCreateUser:true,data:{name:name.trim(),cc}}:{shouldCreateUser:false};
    return sb.auth.signInWithOtp(cf.method==='email'?{email:cf.target,options:opts}:{phone:cf.target,options:opts}).then(({error})=>error?errAr(error):'');
  };
  const submit=e=>{
    e.preventDefault(); setErr('');
    if(tab==='register'&&!name.trim()){setErr('أدخل اسم المقاول أو المؤسسة.');return}
    if(!cf.valid){setErr(cf.method==='email'?'أدخل بريداً إلكترونياً صحيحاً.':'أدخل رقم جوال صحيحاً (7 أرقام على الأقل).');return}
    setBusy(true); send().then(m=>{setBusy(false); if(m)setErr(m); else setStep('otp')});
  };
  const verify=tok=>sb.auth.verifyOtp(cf.method==='email'?{email:cf.target,token:tok,type:'email'}:{phone:cf.target,token:tok,type:'sms'}).then(({error})=>error?errAr(error):'');
  const startTrial=()=>{setBusy(true);setErr('');onTrial(cc).then(m=>{setBusy(false);if(m)setErr(m)})};
  return (
  <div className="min-h-screen flex flex-col items-center justify-center py-8" style={{paddingBlock:'2rem'}}>
    <div className="w-full" style={{maxWidth:480}}>
      <div className="flex justify-center mb-6"><Brand size={58}/></div>
      <div className="card p-4 sm:p-6">
        {step==='otp'?
          <OtpBox target={cf.target} onVerify={verify} onBack={()=>setStep('form')} onResend={()=>{send().then(m=>m&&setErr(m))}}/>
        :<>
        <Seg value={tab} onChange={v=>{setTab(v);setErr('')}} label="المسار" options={[{v:'login',l:'تسجيل الدخول'},{v:'register',l:'حساب جديد'},{v:'trial',l:'تجربة مجانية'}]}/>
        {tab==='trial'?
          <div className="mt-5">
            <p className="font-bold text-lg mb-1">جرّب مُقاول برو مجاناً لمدة 7 أيام</p>
            <p className="mb-4" style={{color:'var(--muted)'}}>دخول فوري بلا تسجيل. كل الأدوات مفتوحة ويظهر العدّاد التنازلي في الشريط العلوي.</p>
            {trialUsed?<p className="font-bold" style={{color:'var(--warn)'}}>استُخدمت التجربة المجانية على هذا الجهاز. سجّل الدخول أو أنشئ حساباً جديداً.</p>:<>
            <F l="دولة نشاطك (تحدد العملة والبيانات الافتراضية)" cls="mb-4"><CountrySelect id="trial-cc" value={cc} onChange={setCc}/></F>
            {err&&<p className="font-bold mb-2" role="alert" style={{color:'var(--bad)'}}>{err}</p>}
            <button className="btn btn-p w-full" disabled={busy} onClick={startTrial}>{busy?'جارٍ التجهيز…':'ابدأ التجربة المجانية الآن'}</button></>}
          </div>
        :
          <form className="mt-5 grid gap-4" onSubmit={submit} noValidate>
            <F l={tab==='login'?'الدولة (مفتاح الاتصال)':'الدولة العربية'}><CountrySelect id="auth-cc" value={cc} onChange={setCc} withDial/></F>
            {tab==='register'&&<F l="اسم المقاول / المؤسسة"><input id="reg-name" className="inp" value={name} onChange={e=>setName(e.target.value)} placeholder="مثال: مؤسسة البناء الحديث للمقاولات"/></F>}
            <ContactField cf={cf}/>
            {err&&<p className="font-bold" role="alert" style={{color:'var(--bad)'}}>{err}</p>}
            <button className="btn btn-p w-full" type="submit" disabled={busy}>{busy?'جارٍ الإرسال…':tab==='login'?'إرسال رمز التحقق':'إنشاء الحساب وإرسال الرمز'}</button>
          </form>}
        </>}
      </div>
    </div>
  </div>);
}

/* trial user -> permanent account (keeps the same user id and data) */
function LinkContact({cc,onDone,onBack}){
  const [name,setName]=useState(''); const cf=useContactForm(cc); const [err,setErr]=useState(''); const [step,setStep]=useState('form'); const [busy,setBusy]=useState(false);
  const send=()=>sb.auth.updateUser(cf.method==='email'?{email:cf.target}:{phone:cf.target}).then(({error})=>error?errAr(error):'');
  const submit=e=>{e.preventDefault();setErr('');
    if(!name.trim()){setErr('أدخل اسم المقاول أو المؤسسة.');return}
    if(!cf.valid){setErr('أدخل وسيلة تواصل صحيحة.');return}
    setBusy(true);send().then(m=>{setBusy(false);if(m)setErr(m);else setStep('otp')})};
  const verify=tok=>sb.auth.verifyOtp(cf.method==='email'?{email:cf.target,token:tok,type:'email_change'}:{phone:cf.target,token:tok,type:'phone_change'})
    .then(({error})=>{ if(error) return errAr(error); return sb.rpc('set_profile',{p_name:name.trim(),p_cc:cc}).then(()=>{onDone();return ''}) });
  return (<div className="min-h-screen flex items-center justify-center py-8" style={{paddingBlock:'2rem'}}>
    <div className="card p-4 sm:p-6 w-full" style={{maxWidth:480}}>
      <div className="flex justify-center mb-4"><Brand size={42}/></div>
      {step==='otp'?<OtpBox target={cf.target} onVerify={verify} onBack={()=>setStep('form')} onResend={()=>{send().then(m=>m&&setErr(m))}}/>:
      <form className="grid gap-4" onSubmit={submit} noValidate>
        <div><h1 className="text-xl font-extrabold">أنشئ حسابك للاشتراك</h1><p style={{color:'var(--muted)'}}>نربط مشاريعك الحالية بحسابك، ويرتبط كود التفعيل بوسيلة التواصل هذه.</p></div>
        <F l="اسم المقاول / المؤسسة"><input id="lk-name" className="inp" value={name} onChange={e=>setName(e.target.value)}/></F>
        <ContactField cf={cf}/>
        {err&&<p className="font-bold" role="alert" style={{color:'var(--bad)'}}>{err}</p>}
        <button className="btn btn-p" type="submit" disabled={busy}>{busy?'جارٍ الإرسال…':'إرسال رمز التحقق'}</button>
        <button className="btn btn-g" type="button" onClick={onBack}>رجوع</button>
      </form>}
    </div></div>);
}

function SetupNeeded(){
  return (<div className="min-h-screen flex items-center justify-center py-8"><div className="card p-6" style={{maxWidth:520}}>
    <div className="flex justify-center mb-4"><Brand size={46}/></div>
    <h1 className="text-xl font-extrabold mb-2">الموقع يحتاج إعداد الاتصال بالخادم</h1>
    <p style={{color:'var(--muted)'}}>افتح الملف <b dir="ltr">config.js</b> في المستودع وضع فيه <b dir="ltr">SUPABASE_URL</b> و <b dir="ltr">SUPABASE_ANON_KEY</b> من مشروعك في Supabase، ثم أعد النشر. التفاصيل في ملف README.</p>
  </div></div>);
}

/* =====================================================================
   PAYWALL + ADMIN (all checks happen on the server through RPC)
   ===================================================================== */
const ADMIN_DEF={benef:'مؤسسة مُقاول برو',wa:'966500000000',rajhi:'SA03 8000 0000 6080 1016 7519',kuraimi:'3000123456',priceM:99,priceY:999};
const rowToAdmin=d=>({benef:d.benef,wa:d.wa,rajhi:d.rajhi,kuraimi:d.kuraimi,priceM:d.price_m,priceY:d.price_y});
function useAppSettings(){
  const [a,setA]=useState(ADMIN_DEF);
  useEffect(()=>{sb.from('app_settings').select('*').eq('id',1).maybeSingle().then(({data})=>{if(data)setA(rowToAdmin(data))})},[]);
  return [a,setA];
}

function AdminModal({onClose,onFill,defaultContact}){
  const {toast}=useContext(Ctx);
  const [admin,setAdmin]=useAppSettings();
  const [tab,setTab]=useState('gen'); const [ct,setCt]=useState(defaultContact||''); const [days,setDays]=useState(30);
  const [out,setOut]=useState(''); const [recent,setRecent]=useState([]); const [busy,setBusy]=useState(false);
  const loadRecent=()=>sb.from('activation_codes').select('code,days,contact_label,used_at').order('created_at',{ascending:false}).limit(8).then(({data})=>setRecent(data||[]));
  useEffect(()=>{loadRecent()},[]);
  const make=()=>{
    if(!ct.trim()){toast('أدخل رقم الجوال أو البريد أولاً');return}
    setBusy(true);
    sb.rpc('admin_generate_code',{p_contact:ct.trim(),p_days:days}).then(({data,error})=>{setBusy(false); if(error){toast(errAr(error));return} setOut(data);loadRecent()});
  };
  const save=()=>{
    sb.from('app_settings').update({benef:admin.benef,wa:admin.wa,rajhi:admin.rajhi,kuraimi:admin.kuraimi,price_m:num(admin.priceM),price_y:num(admin.priceY)}).eq('id',1)
      .then(({error})=>toast(error?errAr(error):'تم حفظ بيانات الاستقبال ✓'));
  };
  return (<Modal title="لوحة المدير" onClose={onClose}>
    <div className="grid gap-4">
      <Seg value={tab} onChange={setTab} label="أقسام المدير" options={[{v:'gen',l:'توليد كود تفعيل'},{v:'bank',l:'بيانات الاستقبال'}]}/>
      {tab==='gen'?<div className="grid gap-3">
        <F l="جوال أو بريد العميل (كما سجّل به)"><input id="adm-ct" className="inp" dir="ltr" value={ct} onChange={e=>setCt(e.target.value)} placeholder="+966 50 123 4567 أو name@mail.com"/></F>
        <F l="مدة الباقة"><Seg value={days} onChange={setDays} label="المدة" options={[{v:30,l:'شهرية - 30 يوماً'},{v:365,l:'سنوية - 365 يوماً'}]}/></F>
        <button className="btn btn-p" disabled={busy} onClick={make}>توليد الكود</button>
        {out&&<div className="sub p-3 text-center"><div className="lbl">الكود (يصلح لهذا العميل مرة واحدة)</div><div className="fd text-2xl font-extrabold tnum mb-2" dir="ltr">{out}</div>
          <div className="flex gap-2 justify-center flex-wrap"><button className="btn btn-n btn-sm" onClick={()=>copyText(out,toast)}>نسخ الكود</button>
          {onFill&&<button className="btn btn-g btn-sm" onClick={()=>{onFill(out);onClose()}}>تعبئة تلقائية في خانة التفعيل</button>}</div></div>}
        {recent.length>0&&<div><div className="lbl">آخر الأكواد</div>
          <div className="grid gap-1 text-sm" dir="ltr">{recent.map(g=><div key={g.code} className="flex justify-between gap-2 tnum"><b>{g.code}</b><span className="truncate" style={{color:g.used_at?'var(--good)':'var(--muted)'}}>{g.used_at?'مستخدم':g.contact_label}</span></div>)}</div></div>}
      </div>
      :<div className="grid gap-3">
        <F l="اسم المستفيد"><input id="ad-benef" className="inp" value={admin.benef||''} onChange={e=>setAdmin({...admin,benef:e.target.value})}/></F>
        <F l="رقم الواتساب لاستقبال الطلبات (بمفتاح الدولة دون +)"><input id="ad-wa" className="inp tnum" dir="ltr" value={admin.wa||''} onChange={e=>setAdmin({...admin,wa:toEn(e.target.value).replace(/\D/g,'')})}/></F>
        <F l="آيبان مصرف الراجحي (سعودي ودولي)"><input id="ad-rajhi" className="inp tnum" dir="ltr" value={admin.rajhi||''} onChange={e=>setAdmin({...admin,rajhi:e.target.value})}/></F>
        <F l="رقم حساب بنك الكريمي (اليمن)"><input id="ad-kur" className="inp tnum" dir="ltr" value={admin.kuraimi||''} onChange={e=>setAdmin({...admin,kuraimi:e.target.value})}/></F>
        <div className="grid grid-cols-2 gap-3"><F l="سعر الشهري (ر.س)"><Num id="ad-pm" value={String(admin.priceM??'')} onChange={v=>setAdmin({...admin,priceM:v})}/></F>
          <F l="سعر السنوي (ر.س)"><Num id="ad-py" value={String(admin.priceY??'')} onChange={v=>setAdmin({...admin,priceY:v})}/></F></div>
        <button className="btn btn-p" onClick={save}>حفظ</button></div>}
    </div>
  </Modal>);
}

function Paywall({st,onActivated,onLogout,openAdmin}){
  const {toast}=useContext(Ctx);
  const [admin]=useAppSettings();
  const [plan,setPlan]=useState(30); const [code,setCode]=useState(''); const [err,setErr]=useState(''); const [busy,setBusy]=useState(false);
  const cc=st.cc; const c=CBY[cc]||COUNTRIES[0]; const contact=st.contact||''; const name=st.name||'';
  const price=plan===30?admin.priceM:admin.priceY;
  let bank,accL,accV;
  if(cc==='SA'){bank='مصرف الراجحي';accL='آيبان (تحويل محلي)';accV=admin.rajhi}
  else if(cc==='YE'){bank='بنك الكريمي الإسلامي';accL='رقم الحساب';accV=admin.kuraimi}
  else {bank='مصرف الراجحي - حساب دولي';accL='آيبان IBAN الدولي';accV=admin.rajhi}
  const msg=`السلام عليكم، أرسلت مبلغ اشتراك مُقاول برو.\nالاسم: ${name||'-'}\nالتواصل: ${contact||'-'}\nالدولة: ${c.n}\nالباقة: ${plan===30?'شهرية (30 يوماً)':'سنوية (365 يوماً)'}\nالمبلغ: ${fmt(price)} ر.س\nأرجو إرسال كود التفعيل.`;
  const wa=`https://wa.me/${admin.wa}?text=${encodeURIComponent(msg)}`;
  const activate=e=>{
    e.preventDefault(); setErr(''); setBusy(true);
    sb.rpc('redeem_code',{p_code:code.trim().toUpperCase()}).then(({error})=>{setBusy(false); if(error){setErr(errAr(error));return} toast('تم تفعيل الاشتراك ✓'); onActivated()});
  };
  return (
  <div className="min-h-screen py-6 flex flex-col items-center" style={{paddingBlock:'1.5rem'}}>
    <div className="w-full" style={{maxWidth:560}}>
      <div className="flex items-center justify-between gap-3 mb-5"><Brand size={40}/><button className="btn btn-g btn-sm" onClick={onLogout}>خروج</button></div>
      <div className="card p-4 sm:p-6 grid gap-5">
        <div><h1 className="text-2xl font-extrabold">فعّل حسابك لبدء الاستخدام</h1>
          <p style={{color:'var(--muted)'}}>الدفع بالتحويل البنكي المباشر فقط. بعد التحويل تطلب كود التفعيل عبر واتساب وتدخله هنا.</p></div>
        <div><div className="lbl">اختر الباقة</div>
          <div className="grid grid-cols-2 gap-3">
            {[{d:30,t:'شهرية',s:'30 يوماً',p:admin.priceM},{d:365,t:'سنوية',s:'365 يوماً - وفّر أكثر',p:admin.priceY}].map(x=>
              <button key={x.d} type="button" onClick={()=>setPlan(x.d)} aria-pressed={plan===x.d} className="text-start p-3 rounded-xl cursor-pointer"
                style={{background:'var(--surface)',color:'var(--fg)',border:plan===x.d?'2px solid var(--accent)':'2px solid var(--line)'}}>
                <div className="fd font-bold">{x.t}</div><div className="fd text-2xl font-extrabold tnum">{fmt(x.p,0)} <span className="text-sm">ر.س</span></div><div className="text-xs" style={{color:'var(--muted)'}}>{x.s}</div></button>)}
          </div>
          {cc!=='SA'&&<p className="text-xs mt-1" style={{color:'var(--muted)'}}>المبلغ بالريال السعودي أو ما يعادله بعملة بلدك ({c.cur}) وقت التحويل.</p>}</div>
        <div className="grid gap-2"><div className="lbl !mb-0">بيانات التحويل البنكي - {c.n}</div>
          <div className="sub p-3 font-bold">{bank}</div>
          <CopyRow label="اسم المستفيد" value={admin.benef||''}/>
          <CopyRow label={accL} value={accV||''} mono/></div>
        <a className="btn btn-w w-full" href={wa} target="_blank" rel="noopener noreferrer">أرسلت المبلغ — طلب كود التفعيل عبر واتساب</a>
        <form onSubmit={activate} className="grid gap-3 pt-4" style={{borderTop:'1px dashed var(--line)'}}>
          <F l="كود التفعيل"><input id="act-code" className="inp tnum fd font-bold" dir="ltr" value={code} onChange={e=>{setCode(e.target.value.toUpperCase());setErr('')}} placeholder="MP-30D-XXXXXX" style={{textAlign:'center',letterSpacing:'.08em'}}/></F>
          {err&&<p className="font-bold" role="alert" style={{color:'var(--bad)'}}>{err}</p>}
          <button className="btn btn-p" type="submit" disabled={!code.trim()||busy}>{busy?'جارٍ التحقق…':'تفعيل الحساب'}</button>
        </form>
        {st.is_admin&&<button className="btn btn-g btn-sm self-start" onClick={()=>openAdmin(code=>setCode(code),contact)}>🔒 لوحة المدير</button>}
      </div>
    </div>
  </div>);
}

function Expired({onSubscribe,onExit}){
  return (<div className="min-h-screen flex items-center justify-center py-8" style={{paddingBlock:'2rem'}}>
    <div className="card p-6 text-center" style={{maxWidth:480}}>
      <div className="flex justify-center mb-4"><Brand size={46}/></div>
      <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
      <h1 className="text-2xl font-extrabold mb-2">انتهت الفترة التجريبية</h1>
      <p className="mb-5" style={{color:'var(--muted)'}}>مرّت 7 أيام على تجربتك المجانية فقفلنا الموقع. مشاريعك محفوظة وتعود فور تفعيل الاشتراك.</p>
      <div className="grid gap-2"><button className="btn btn-p" onClick={onSubscribe}>اشترك الآن وفعّل حسابك</button><button className="btn btn-g" onClick={onExit}>لدي حساب مسجّل - تسجيل الدخول</button></div>
    </div></div>);
}


/* =====================================================================
   WORKSPACE
   ===================================================================== */
function TrialClock({start,onEnd,offset=0}){
  const [t,setT]=useState(Date.now()+offset);
  useEffect(()=>{const i=setInterval(()=>setT(Date.now()+offset),1000);return()=>clearInterval(i)},[offset]);
  const left=Math.max(0,start+7*dayMs-t); const ended=left<=0;
  useEffect(()=>{if(ended&&onEnd)onEnd()},[ended]);
  const d=Math.floor(left/dayMs),h=Math.floor(left%dayMs/36e5),m=Math.floor(left%36e5/6e4),s=Math.floor(left%6e4/1e3);
  return <span className="tnum font-bold">{d} أيام · {h} ساعة · {m} دقيقة · {s} ث</span>;
}

function OrgModal({org,setOrg,onClose}){
  const c=CBY[org.cc]||COUNTRIES[0];
  const f=k=>e=>setOrg({...org,[k]:e.target.value});
  const changeCountry=nc=>{
    const o=CBY[org.cc]||COUNTRIES[0], n=CBY[nc];
    setOrg({...org,cc:nc,bank:(!org.bank||org.bank===o.bank)?n.bank:org.bank});
  };
  return (<Modal title="هوية المؤسسة" onClose={onClose}>
    <p className="text-sm mb-3" style={{color:'var(--muted)'}}>تظهر هذه البيانات في ترويسة وتذييل عرض السعر الرسمي. تغيير الدولة يحدّث العملة والأمثلة والبنك تلقائياً.</p>
    <div className="grid gap-3">
      <F l="اسم المؤسسة"><input id="org-name" className="inp" value={org.name} onChange={f('name')} placeholder={`مثال: مؤسسة البناء الحديث - ${c.n}`}/></F>
      <div className="grid grid-cols-2 gap-3">
        <F l="الدولة"><CountrySelect id="org-cc" value={org.cc} onChange={changeCountry}/></F>
        <F l="العملة (تلقائية)"><div className="inp flex items-center font-bold" style={{background:'var(--surface2)'}}>{c.cur}</div></F></div>
      <div className="grid sm:grid-cols-2 gap-3">
        <F l={c.taxL}><input id="org-tax" className="inp tnum" dir="ltr" value={org.tax} onChange={f('tax')} placeholder={c.tax}/></F>
        <F l="السجل التجاري"><input id="org-cr" className="inp tnum" dir="ltr" value={org.cr} onChange={f('cr')} placeholder={c.cr}/></F>
        <F l="الهاتف"><input id="org-ph" className="inp tnum" dir="ltr" value={org.phone} onChange={f('phone')} placeholder={'+'+c.d+' '+c.ph}/></F>
        <F l="البريد الإلكتروني"><input id="org-em" className="inp" dir="ltr" value={org.email} onChange={f('email')} placeholder="info@company.com"/></F></div>
      <F l="المدينة / العنوان"><input id="org-city" className="inp" value={org.city} onChange={f('city')} placeholder={c.city}/></F>
      <div className="grid sm:grid-cols-2 gap-3">
        <F l="اسم البنك"><input id="org-bank" className="inp" value={org.bank} onChange={f('bank')} placeholder={c.bank}/></F>
        <F l="الآيبان / رقم الحساب"><input id="org-iban" className="inp tnum" dir="ltr" value={org.iban} onChange={f('iban')} placeholder={c.iban}/></F></div>
      <button className="btn btn-p" onClick={onClose}>تم - يُحفظ تلقائياً</button>
    </div></Modal>);
}

/* ---------- projects list ---------- */
function ProjectsList({data,cur,onNew,onOpen,onManage,onQuote,onDup,onDel}){
  const ps=data.projects;
  const tot=ps.reduce((a,p)=>{const k=calc(p),ac=actual(p);a.contract+=k.contract;a.est+=k.profit;a.act+=ac.profit;a.paid+=ac.payment;return a},{contract:0,est:0,act:0,paid:0});
  const stat=[['عدد المشاريع',ps.length,''],['إجمالي العقود',fmt(tot.contract,0),cur],['الربح التقديري',fmt(tot.est,0),cur],['المحصّل من العملاء',fmt(tot.paid,0),cur]];
  return (<div className="grid gap-4">
    <div className="flex items-center justify-between gap-3 flex-wrap"><h1 className="text-2xl font-extrabold">مشاريعي</h1>
      <button className="btn btn-p" onClick={onNew}>＋ مشروع جديد</button></div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">{stat.map(([k,v,u])=>
      <div key={k} className="card p-3"><div className="lbl !mb-0">{k}</div><div className="fd text-xl font-extrabold tnum">{v} <span className="text-xs font-bold" style={{color:'var(--muted)'}}>{u}</span></div></div>)}</div>
    {ps.length===0&&<div className="card p-8 text-center"><p className="mb-3" style={{color:'var(--muted)'}}>لا توجد مشاريع بعد. ابدأ بمشروع جديد لتسعيره وحساب أرباحه.</p><button className="btn btn-p" onClick={onNew}>＋ مشروع جديد</button></div>}
    <div className="grid md:grid-cols-2 gap-3">
    {ps.map(p=>{const k=calc(p),a=actual(p),has=p.txs.length>0;return(
      <div key={p.id} className="card p-4 grid gap-3 min-w-0">
        <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="font-bold text-lg leading-snug">{p.name||'مشروع بلا اسم'}</h3>
          <div className="text-sm" style={{color:'var(--muted)'}}>{p.client||'عميل غير محدد'}{p.location?' · '+p.location:''}</div></div>
          <div className="flex flex-col items-end gap-1"><span className="pill t-neutral">{p.status}</span>{p.sample&&<span className="pill t-warn">مثال توضيحي</span>}</div></div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="sub p-2"><div className="lbl !mb-0">العقد</div><div className="font-bold tnum text-sm">{fmt(k.contract,0)}</div></div>
          <div className="sub p-2"><div className="lbl !mb-0">الربح التقديري</div><div className="font-bold tnum text-sm">{fmt(k.profit,0)}</div></div>
          <div className="sub p-2"><div className="lbl !mb-0">الهامش</div><span className={'pill t-'+tone(k.margin)}>{fmt(k.margin,1)}%</span></div></div>
        {has&&<div className="text-sm flex justify-between gap-2"><span style={{color:'var(--muted)'}}>الربح الفعلي حتى الآن</span><b className="tnum" style={{color:a.profit>=0?'var(--good)':'var(--bad)'}}>{fmt(a.profit,0)} {cur}</b></div>}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-n btn-sm" onClick={()=>onManage(p.id)}>إدارة المشروع</button>
          <button className="btn btn-g btn-sm" onClick={()=>onOpen(p.id)}>التسعير</button>
          <button className="btn btn-g btn-sm" onClick={()=>onQuote(p.id)}>عرض السعر</button>
          <button className="btn btn-g btn-sm" onClick={()=>onDup(p.id)}>نسخ</button>
          <ConfirmBtn label="حذف" onYes={()=>onDel(p.id)}/></div>
      </div>)})}
    </div></div>);
}

/* ---------- editor / calculator ---------- */
function Section({title,hint,right,children}){return(
  <section className="card p-4 grid gap-3"><div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-bold">{title}</h2>{hint&&<p className="text-sm" style={{color:'var(--muted)'}}>{hint}</p>}</div>{right}</div>{children}</section>)}
const RowHead=({n,onDel})=><div className="flex items-center justify-between mb-2"><span className="pill t-neutral tnum">#{n}</span><button className="btn btn-g btn-sm" onClick={onDel} aria-label="حذف البند">حذف</button></div>;

function Editor({p,up,cur,cc,onManage,onQuote}){
  const k=calc(p), supply=p.scope==='supply'; const c=CBY[cc];
  const L=key=>({add:(o={})=>up({[key]:[...p[key],{id:uid(),...o}]}),upd:(id,pt)=>up({[key]:p[key].map(x=>x.id===id?{...x,...pt}:x)}),del:id=>up({[key]:p[key].filter(x=>x.id!==id)})});
  const I=L('items'),M=L('materials'),E=L('expenses');
  return (<div className="grid gap-4" style={{paddingBottom:120}}>
    <div className="flex items-center justify-between gap-2 flex-wrap"><h1 className="text-2xl font-extrabold">تسعير المشروع</h1>
      <div className="flex gap-2 flex-wrap"><button className="btn btn-g btn-sm" onClick={onManage}>إدارة المشروع</button><button className="btn btn-n btn-sm" onClick={onQuote}>عرض السعر الرسمي</button></div></div>

    <Section title="بيانات المشروع">
      <div className="grid sm:grid-cols-2 gap-3">
        <F l="اسم المشروع"><input id="p-name" className="inp" value={p.name} onChange={e=>up({name:e.target.value})} placeholder="مثال: تشطيب فيلا - حي النرجس"/></F>
        <F l="اسم العميل"><input id="p-client" className="inp" value={p.client} onChange={e=>up({client:e.target.value})} placeholder="اسم العميل أو الشركة"/></F>
        <F l="جوال العميل"><input id="p-cph" className="inp tnum" dir="ltr" value={p.clientPhone} onChange={e=>up({clientPhone:e.target.value})} placeholder={'+'+c.d+' '+c.ph}/></F>
        <F l="موقع المشروع"><input id="p-loc" className="inp" value={p.location} onChange={e=>up({location:e.target.value})} placeholder={c.city}/></F></div>
      <div><span className="lbl">نطاق العمل</span>
        <Seg value={p.scope} onChange={v=>up({scope:v})} label="نطاق العمل" options={[{v:'supply',l:'توريد وتركيب'},{v:'labor',l:'تركيب فقط / أجور ومصنعية'}]}/>
        <p className="text-sm mt-1" style={{color:'var(--muted)'}}>{supply?'تُحسب المواد ونسبة الهالك ضمن التكاليف.':'المواد والهالك مخفية. ركّز على العمالة ومستلزمات التثبيت.'}</p></div>
    </Section>

    <Section title="بنود المقايسة والتسعير للعميل" hint="كل صنف بوحدته وسعره. مجموعها هو قيمة العقد."
      right={<button className="btn btn-p btn-sm" onClick={()=>I.add({desc:'',spec:'',unit:'m2',qty:'',price:''})}>＋ بند</button>}>
      {p.items.length===0&&<p style={{color:'var(--muted)'}}>أضف أول بند للمقايسة.</p>}
      {p.items.map((it,i)=><div key={it.id} className="sub p-3">
        <RowHead n={i+1} onDel={()=>I.del(it.id)}/>
        <div className="grid grid-cols-6 gap-2">
          <F l="وصف البند" cls="col-span-6"><input id={'it-d-'+it.id} className="inp" value={it.desc} onChange={e=>I.upd(it.id,{desc:e.target.value})} placeholder="مثال: توريد وتركيب سيراميك أرضيات"/></F>
          <F l="الوحدة" cls="col-span-3 sm:col-span-2"><select id={'it-u-'+it.id} className="inp" value={it.unit} onChange={e=>I.upd(it.id,{unit:e.target.value})}>{Object.entries(UNITS).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></F>
          <F l="الكمية" cls="col-span-3 sm:col-span-1"><Num id={'it-q-'+it.id} value={it.qty} onChange={v=>I.upd(it.id,{qty:v})} placeholder="0"/></F>
          <F l={`سعر الوحدة (${cur})`} cls="col-span-3 sm:col-span-2"><Num id={'it-p-'+it.id} value={it.price} onChange={v=>I.upd(it.id,{price:v})} placeholder="0"/></F>
          <div className="col-span-3 sm:col-span-1 flex flex-col justify-end"><span className="lbl">الإجمالي</span><div className="fd font-extrabold tnum py-2">{fmt(num(it.qty)*num(it.price))}</div></div>
          <F l="المواصفات (تظهر للعميل في عرض السعر)" cls="col-span-6"><input id={'it-s-'+it.id} className="inp" value={it.spec} onChange={e=>I.upd(it.id,{spec:e.target.value})} placeholder="الخامة، الدرجة، طريقة التنفيذ"/></F>
        </div></div>)}
      <div className="flex justify-between font-bold pt-1"><span>إجمالي قيمة العقد</span><span className="fd tnum">{fmt(k.contract)} {cur}</span></div>
    </Section>

    {supply&&<Section title="جدول المواد" hint="تكلفة شرائك للمواد، وليس سعر البيع للعميل."
      right={<button className="btn btn-p btn-sm" onClick={()=>M.add({name:'',unit:'م²',qty:'',cost:''})}>＋ مادة</button>}>
      {p.materials.length===0&&<p style={{color:'var(--muted)'}}>لم تُضف مواد بعد.</p>}
      {p.materials.map((m,i)=><div key={m.id} className="sub p-3"><RowHead n={i+1} onDel={()=>M.del(m.id)}/>
        <div className="grid grid-cols-6 gap-2">
          <F l="اسم المادة" cls="col-span-6 sm:col-span-3"><input id={'m-n-'+m.id} className="inp" value={m.name} onChange={e=>M.upd(m.id,{name:e.target.value})} placeholder="مثال: لاصق إسمنتي"/></F>
          <F l="الوحدة" cls="col-span-2 sm:col-span-1"><select id={'m-u-'+m.id} className="inp" value={m.unit} onChange={e=>M.upd(m.id,{unit:e.target.value})}>{MUNITS.map(u=><option key={u}>{u}</option>)}</select></F>
          <F l="الكمية" cls="col-span-2 sm:col-span-1"><Num id={'m-q-'+m.id} value={m.qty} onChange={v=>M.upd(m.id,{qty:v})} placeholder="0"/></F>
          <F l="تكلفة الوحدة" cls="col-span-2 sm:col-span-1"><Num id={'m-c-'+m.id} value={m.cost} onChange={v=>M.upd(m.id,{cost:v})} placeholder="0"/></F>
        </div><div className="text-sm mt-2 text-end">الإجمالي: <b className="tnum">{fmt(num(m.qty)*num(m.cost))} {cur}</b></div></div>)}
      <div className="grid grid-cols-2 gap-3 items-end"><F l="نسبة الهالك %"><Num id="p-waste" value={p.waste} onChange={v=>up({waste:v})} placeholder="8"/></F>
        <div className="text-end"><div className="lbl">قيمة الهالك</div><div className="fd font-extrabold tnum py-2">{fmt(k.waste)} {cur}</div></div></div>
      <div className="flex justify-between font-bold"><span>إجمالي المواد مع الهالك</span><span className="fd tnum">{fmt(k.mat)} {cur}</span></div>
    </Section>}

    <Section title={supply?'العمالة والمصاريف التشغيلية':'الأجور والمصنعية ومستلزمات التثبيت'} hint="كمية × سعر الوحدة (مثلاً: 30 يوم عمل × أجر اليوم)."
      right={<button className="btn btn-p btn-sm" onClick={()=>E.add({cat:EXP_CATS[0],name:'',qty:'',price:''})}>＋ مصروف</button>}>
      <div className="flex gap-2 flex-wrap">{EXP_CATS.map(x=><button key={x} className="btn btn-g btn-sm" onClick={()=>E.add({cat:x,name:'',qty:'',price:''})}>＋ {x}</button>)}</div>
      {p.expenses.length===0&&<p style={{color:'var(--muted)'}}>لم تُضف مصاريف بعد.</p>}
      {p.expenses.map((x,i)=><div key={x.id} className="sub p-3"><RowHead n={i+1} onDel={()=>E.del(x.id)}/>
        <div className="grid grid-cols-6 gap-2">
          <F l="التصنيف" cls="col-span-6 sm:col-span-2"><select id={'e-c-'+x.id} className="inp" value={x.cat} onChange={e=>E.upd(x.id,{cat:e.target.value})}>{EXP_CATS.map(u=><option key={u}>{u}</option>)}</select></F>
          <F l="البيان" cls="col-span-6 sm:col-span-4"><input id={'e-n-'+x.id} className="inp" value={x.name} onChange={e=>E.upd(x.id,{name:e.target.value})} placeholder="مثال: عامل تركيب (يوم)"/></F>
          <F l="الكمية / الأيام" cls="col-span-3 sm:col-span-2"><Num id={'e-q-'+x.id} value={x.qty} onChange={v=>E.upd(x.id,{qty:v})} placeholder="0"/></F>
          <F l="السعر" cls="col-span-3 sm:col-span-2"><Num id={'e-p-'+x.id} value={x.price} onChange={v=>E.upd(x.id,{price:v})} placeholder="0"/></F>
          <div className="col-span-6 sm:col-span-2 flex flex-col justify-end"><span className="lbl">الإجمالي</span><div className="fd font-extrabold tnum py-2">{fmt(num(x.qty)*num(x.price))} {cur}</div></div>
        </div></div>)}
      <div className="flex justify-between font-bold"><span>إجمالي المصاريف</span><span className="fd tnum">{fmt(k.exp)} {cur}</span></div>
    </Section>

    <Section title="شروط عرض السعر">
      <div className="grid grid-cols-2 gap-3"><F l={`ضريبة القيمة المضافة % (${c.n})`}><Num id="p-vat" value={p.vat} onChange={v=>up({vat:v})} placeholder="0"/></F>
        <F l="مدة سريان العرض (يوم)"><Num id="p-val" value={p.validity} onChange={v=>up({validity:v})} placeholder="15"/></F></div>
      <F l="الشروط والملاحظات (اتركها فارغة لاستخدام الصياغة الافتراضية)"><textarea id="p-terms" className="inp" value={p.terms} onChange={e=>up({terms:e.target.value})} placeholder={defaultTerms(p,cur)}/></F>
    </Section>

    <div className="sumbar" role="status" aria-live="polite"><div className="grid grid-cols-4 gap-2 text-center" style={{maxWidth:900,marginInline:'auto'}}>
      <div><div className="k">إجمالي العقد</div><div className="v tnum">{fmt(k.contract,0)}</div></div>
      <div><div className="k">إجمالي التكاليف</div><div className="v tnum">{fmt(k.cost,0)}</div></div>
      <div><div className="k">صافي الربح التقديري</div><div className="v tnum" style={{color:k.profit>=0?'#7DE0A0':'#FFA3A3'}}>{fmt(k.profit,0)}</div></div>
      <div><div className="k">هامش الربح</div><span className={'pill tnum t-'+tone(k.margin)} style={{fontSize:'.9rem'}}>{fmt(k.margin,1)}%</span></div></div>
      <div className="text-center" style={{fontSize:'.65rem',opacity:.7}}>الأرقام بعملة {cur} · {toneLabel(k.margin)}</div></div>
  </div>);
}
function defaultTerms(p,cur){
  const base=[`مدة سريان العرض ${p.validity||15} يوماً من تاريخه.`,'الدفعة المقدمة 50% عند التعميد، والباقي حسب مراحل الإنجاز.',p.scope==='supply'?'الأسعار تشمل التوريد والتركيب والعمالة.':'الأسعار أجور مصنعية وتركيب فقط، ولا تشمل توريد المواد.','أي أعمال إضافية خارج المقايسة تُسعَّر بعرض مستقل.'];
  return base.map(x=>'• '+x).join('\n');
}

/* ---------- project management (execution) ---------- */
const TX={purchase:{l:'فاتورة مشتريات مواد',s:'-'},expense:{l:'مصروفات تشغيلية / عمالة',s:'-'},shortage:{l:'نواقص ومرتجعات',s:'±'},deduction:{l:'خصم من العقد',s:'-'},payment:{l:'دفعة محصلة من العميل',s:'+'}};
function Manage({p,up,cur,onEdit,onQuote}){
  const {toast,userId}=useContext(Ctx);
  const k=calc(p),a=actual(p);
  const [f,setF]=useState({type:'purchase',date:todayISO(),desc:'',amount:'',dir:'short',file:null});
  const [busy,setBusy]=useState(false); const [prev,setPrev]=useState(null); const [flt,setFlt]=useState('all'); const fileRef=useRef();
  const pick=e=>{const fl=e.target.files[0]; if(!fl)return; setBusy(true);
    uploadAttachment(fl,userId).then(r=>{setF(s=>({...s,file:r}));setBusy(false)}).catch(er=>{setBusy(false);toast(er.message==='big'?'ملف PDF أكبر من 5 ميغابايت':er.message==='type'?'ارفق صورة أو PDF فقط':'تعذّر رفع الملف: '+errAr(er))}); e.target.value='';};
  const add=e=>{e.preventDefault(); if(num(f.amount)<=0){toast('أدخل مبلغاً صحيحاً');return}
    up({txs:[{id:uid(),type:f.type,date:f.date,desc:f.desc.trim(),amount:f.amount,dir:f.type==='shortage'?f.dir:'',file:f.file},...p.txs]});
    setF({...f,desc:'',amount:'',file:null}); toast('تمت إضافة الحركة ✓')};
  const rows=[
    ['تكلفة المواد',k.mat,a.purchase],
    ['العمالة والمصروفات',k.exp,a.expense],
    ['نواقص ومرتجعات (صافي)',0,a.shortage-a.returns],
  ];
  const diff=a.profit-k.profit;
  const list=p.txs.filter(x=>flt==='all'||x.type===flt);
  return (<div className="grid gap-4">
    <div className="flex items-start justify-between gap-3 flex-wrap"><div className="min-w-0"><h1 className="text-2xl font-extrabold">{p.name||'مشروع بلا اسم'}</h1><p style={{color:'var(--muted)'}}>{p.client||'عميل غير محدد'} · إدارة المشروع أثناء التنفيذ</p></div>
      <div className="flex gap-2 flex-wrap"><button className="btn btn-g btn-sm" onClick={onEdit}>تعديل التسعير</button><button className="btn btn-n btn-sm" onClick={onQuote}>عرض السعر</button></div></div>
    <div><span className="lbl">حالة المشروع</span><Seg value={p.status} onChange={v=>up({status:v})} label="حالة المشروع" options={['تسعير','قيد التنفيذ','مكتمل'].map(v=>({v,l:v}))}/></div>

    <div className="grid md:grid-cols-2 gap-3">
      <div className="card p-4"><div className="lbl">الربح التقديري (من التسعير)</div><div className="fd text-3xl font-extrabold tnum">{fmt(k.profit,0)} <span className="text-base">{cur}</span></div><span className={'pill t-'+tone(k.margin)}>هامش {fmt(k.margin,1)}%</span></div>
      <div className="card p-4"><div className="lbl">الربح الفعلي الحقيقي</div><div className="fd text-3xl font-extrabold tnum" style={{color:a.profit>=0?'var(--good)':'var(--bad)'}}>{fmt(a.profit,0)} <span className="text-base">{cur}</span></div>
        <div className="flex gap-2 flex-wrap items-center"><span className={'pill t-'+tone(a.margin)}>هامش {fmt(a.margin,1)}%</span>
        <span className={'pill '+(diff>=0?'t-good':'t-bad')}>{diff>=0?'أعلى من التقدير بـ ':'أقل من التقدير بـ '}{fmt(Math.abs(diff),0)}</span></div></div></div>

    <section className="card p-4 grid gap-3"><h2 className="text-lg font-bold">مقارنة التقدير بالفعلي</h2>
      <div className="overflow-x-auto"><table className="t tnum"><thead><tr><th>البند</th><th>تقديري</th><th>فعلي</th><th>الفرق</th></tr></thead><tbody>
        <tr><td>قيمة العقد (بعد الخصومات)</td><td>{fmt(k.contract,0)}</td><td>{fmt(a.rev,0)}</td><td style={{color:a.rev-k.contract>=0?'var(--good)':'var(--bad)'}}>{fmt(a.rev-k.contract,0)}</td></tr>
        {rows.map(([n,e,ac])=><tr key={n}><td>{n}</td><td>{fmt(e,0)}</td><td>{fmt(ac,0)}</td><td style={{color:ac-e<=0?'var(--good)':'var(--bad)'}}>{fmt(ac-e,0)}</td></tr>)}
        <tr style={{fontWeight:800}}><td>صافي الربح</td><td>{fmt(k.profit,0)}</td><td>{fmt(a.profit,0)}</td><td style={{color:diff>=0?'var(--good)':'var(--bad)'}}>{fmt(diff,0)}</td></tr></tbody></table></div>
      <div><div className="flex justify-between text-sm mb-1"><span>المحصّل من العميل <b className="tnum">{fmt(a.payment,0)}</b></span><span>المتبقي <b className="tnum">{fmt(a.remaining,0)} {cur}</b></span></div>
        <div className="bar"><i style={{width:Math.max(0,Math.min(100,a.rev>0?a.payment/a.rev*100:0))+'%'}}/></div></div>
    </section>

    <form className="card p-4 grid gap-3" onSubmit={add}><h2 className="text-lg font-bold">إضافة حركة مالية</h2>
      <div className="flex gap-2 flex-wrap">{Object.entries(TX).map(([v,t])=><button type="button" key={v} className={'btn btn-sm '+(f.type===v?'btn-p':'btn-g')} onClick={()=>setF({...f,type:v})}>{t.l}</button>)}</div>
      {f.type==='shortage'&&<Seg value={f.dir} onChange={v=>setF({...f,dir:v})} label="نوع الحركة" options={[{v:'short',l:'نواقص (تكلفة إضافية)'},{v:'return',l:'مرتجع (يُخصم من التكلفة)'}]}/>}
      <div className="grid sm:grid-cols-3 gap-3">
        <F l="التاريخ"><input id="tx-date" className="inp tnum" type="date" value={f.date} onChange={e=>setF({...f,date:e.target.value})}/></F>
        <F l="البيان" cls="sm:col-span-1"><input id="tx-desc" className="inp" value={f.desc} onChange={e=>setF({...f,desc:e.target.value})} placeholder="مثال: فاتورة رقم 1042"/></F>
        <F l={`المبلغ (${cur})`}><Num id="tx-amt" value={f.amount} onChange={v=>setF({...f,amount:v})} placeholder="0"/></F></div>
      <div className="flex items-center gap-3 flex-wrap">
        <input id="tx-file" ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={pick}/>
        <button type="button" className="btn btn-g btn-sm" onClick={()=>fileRef.current.click()}>{busy?'جارٍ التجهيز…':'📎 إرفاق صورة الفاتورة أو PDF'}</button>
        {f.file&&<span className="flex items-center gap-2 text-sm"><button type="button" className="underline font-bold" style={{color:'var(--accent)'}} onClick={()=>setPrev(f.file)}>{f.file.name}</button><button type="button" className="btn btn-g btn-sm" onClick={()=>setF({...f,file:null})} aria-label="إزالة المرفق">✕</button></span>}</div>
      <button className="btn btn-p self-start" type="submit">إضافة الحركة</button></form>

    <section className="card p-4 grid gap-3"><div className="flex items-center justify-between gap-2 flex-wrap"><h2 className="text-lg font-bold">سجل الحركات ({p.txs.length})</h2>
      <select id="tx-flt" className="inp" style={{width:'auto'}} value={flt} onChange={e=>setFlt(e.target.value)} aria-label="تصفية"><option value="all">كل الحركات</option>{Object.entries(TX).map(([v,t])=><option key={v} value={v}>{t.l}</option>)}</select></div>
      {list.length===0&&<p style={{color:'var(--muted)'}}>لا توجد حركات مطابقة.</p>}
      {list.map(x=>{const plus=x.type==='payment'||(x.type==='shortage'&&x.dir==='return');return(
        <div key={x.id} className="sub p-3 flex items-center justify-between gap-3 flex-wrap">
          <div className="min-w-0"><div className="font-bold">{TX[x.type].l}{x.type==='shortage'?(x.dir==='return'?' - مرتجع':' - نواقص'):''}</div>
            <div className="text-sm" style={{color:'var(--muted)'}}>{dfmt(x.date)}{x.desc?' · '+x.desc:''}</div></div>
          <div className="flex items-center gap-2">
            <b className="fd tnum" style={{color:plus?'var(--good)':'var(--bad)'}}>{plus?'+':'−'}{fmt(num(x.amount))}</b>
            {x.file&&<button className="btn btn-g btn-sm" onClick={()=>setPrev(x.file)}>📎 معاينة</button>}
            <ConfirmBtn label="حذف" onYes={()=>{ if(x.file&&x.file.path) sb.storage.from('attachments').remove([x.file.path]); up({txs:p.txs.filter(t=>t.id!==x.id)}) }}/></div></div>)})}
    </section>
    {prev&&<FilePreview file={prev} onClose={()=>setPrev(null)}/>}
  </div>);
}

/* ---------- official quote ---------- */
function Quote({p,org,cur,onBack}){
  const {toast}=useContext(Ctx);
  const c=CBY[org.cc]||COUNTRIES[0]; const k=calc(p);
  const vat=k.contract*num(p.vat)/100, total=k.contract+vat;
  const terms=p.terms.trim()||defaultTerms(p,cur);
  const no=`QT-${new Date(p.created).getFullYear()}-${String(p.no).padStart(3,'0')}`;
  const text=[`عرض سعر رقم ${no}`,org.name||'',`العميل: ${p.client||'-'}`,`المشروع: ${p.name||'-'}`,'',
    ...p.items.map((i,n)=>`${n+1}. ${i.desc||'-'} | ${fmt(num(i.qty))} ${UNITS[i.unit]} × ${fmt(num(i.price))} = ${fmt(num(i.qty)*num(i.price))} ${cur}`),'',
    `الإجمالي قبل الضريبة: ${fmt(k.contract)} ${cur}`,`الضريبة (${p.vat||0}%): ${fmt(vat)} ${cur}`,`الإجمالي النهائي: ${fmt(total)} ${cur}`,'',terms].join('\n');
  let cph=toEn(p.clientPhone).replace(/\D/g,'').replace(/^00/,'').replace(/^0+/,''); if(cph&&!cph.startsWith(c.d)) cph=c.d+cph;
  const wa=`https://wa.me/${cph}?text=${encodeURIComponent(text)}`;
  return (<div className="grid gap-4">
    <div className="noprint flex items-center justify-between gap-2 flex-wrap"><h1 className="text-2xl font-extrabold">عرض السعر الرسمي</h1>
      <div className="flex gap-2 flex-wrap"><button className="btn btn-g btn-sm" onClick={onBack}>رجوع</button>
        <button className="btn btn-n btn-sm" onClick={()=>copyText(text,toast)}>نسخ نص العرض</button>
        {cph&&<a className="btn btn-w btn-sm" href={wa} target="_blank" rel="noopener noreferrer">إرسال للعميل عبر واتساب</a>}</div></div>
    <p className="noprint text-sm" style={{color:'var(--muted)'}}>هذه نسخة العميل: لا تظهر فيها تكاليفك ولا هامش ربحك. للحصول على PDF استخدم أمر الطباعة في المتصفح (Ctrl+P) ثم «حفظ كـ PDF»، وتُطبع الورقة وحدها.</p>
    <div className="paper" id="quote-paper">
      <div className="flex justify-between gap-4 flex-wrap pb-4" style={{borderBottom:'3px solid #F59E0B'}}>
        <div className="min-w-0"><div className="fd font-extrabold" style={{fontSize:24}}>{org.name||'اسم المؤسسة'}</div>
          <div className="muted" style={{fontSize:13}}>{org.city||c.city} · {c.n}</div>
          <div className="muted tnum" style={{fontSize:13}}>{org.phone||('+'+c.d+' '+c.ph)}{org.email?' · '+org.email:''}</div></div>
        <div className="text-end"><div className="ph fd font-bold px-4 py-1 inline-block" style={{borderRadius:4,fontSize:18}}>عرض سعر</div>
          <div className="tnum mt-1" style={{fontSize:13}}>رقم: <b>{no}</b></div><div className="tnum" style={{fontSize:13}}>التاريخ: {dfmt(Date.now())}</div><div className="tnum" style={{fontSize:13}}>صالح لمدة {p.validity||15} يوماً</div></div></div>

      <div className="grid sm:grid-cols-2 gap-3 my-4">
        <div style={{background:'#F2F6FB',padding:12,borderRadius:6}}><div className="muted" style={{fontSize:12}}>السادة / العميل</div><b>{p.client||'-'}</b>{p.clientPhone&&<div className="tnum" dir="ltr" style={{textAlign:'start'}}>{p.clientPhone}</div>}</div>
        <div style={{background:'#F2F6FB',padding:12,borderRadius:6}}><div className="muted" style={{fontSize:12}}>المشروع</div><b>{p.name||'-'}</b>{p.location&&<div>{p.location}</div>}</div></div>

      <div className="overflow-x-auto"><table className="tnum"><thead><tr><th style={{width:36}}>م</th><th>الوصف والمواصفات</th><th>الوحدة</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead><tbody>
        {p.items.map((i,n)=><tr key={i.id}><td>{n+1}</td><td><b>{i.desc||'-'}</b>{i.spec&&<div className="muted" style={{fontSize:12}}>{i.spec}</div>}</td><td>{UNITS[i.unit]}</td><td>{fmt(num(i.qty))}</td><td>{fmt(num(i.price))}</td><td><b>{fmt(num(i.qty)*num(i.price))}</b></td></tr>)}</tbody></table></div>

      <div className="flex justify-end mt-3"><table className="tnum" style={{maxWidth:340}}><tbody>
        <tr><td>الإجمالي قبل الضريبة</td><td className="text-end">{fmt(k.contract)} {cur}</td></tr>
        <tr><td>ضريبة القيمة المضافة ({p.vat||0}%)</td><td className="text-end">{fmt(vat)} {cur}</td></tr>
        <tr className="ph"><td><b>الإجمالي النهائي</b></td><td className="text-end"><b>{fmt(total)} {cur}</b></td></tr></tbody></table></div>

      <div className="mt-4"><b>الشروط والملاحظات</b><div style={{whiteSpace:'pre-line'}} className="muted">{terms}</div></div>
      {(org.bank||org.iban)&&<div className="mt-4" style={{background:'#F2F6FB',padding:12,borderRadius:6}}><b>بيانات التحويل البنكي</b>
        <div>{org.bank} · المستفيد: {org.name||'-'}</div>{org.iban&&<div className="tnum" dir="ltr" style={{textAlign:'start'}}>{org.iban}</div>}</div>}
      <div className="grid grid-cols-2 gap-6 mt-8 text-center muted" style={{fontSize:13}}><div style={{borderTop:'1px solid #9AA9BF',paddingTop:6}}>اعتماد المقاول</div><div style={{borderTop:'1px solid #9AA9BF',paddingTop:6}}>موافقة العميل</div></div>
      <div className="mt-6 pt-3 text-center muted tnum" style={{fontSize:12,borderTop:'1px solid #CBD5E4'}}>
        {org.name||'المؤسسة'}{org.tax?` · ${c.taxL}: ${org.tax}`:''}{org.cr?` · السجل التجاري: ${org.cr}`:''}<br/>صدر عبر مُقاول برو</div>
    </div></div>);
}

/* ---------- workspace shell (data lives in Supabase) ---------- */
function Workspace({st,user,mode,offset,onLogout,onExpire,onSimulate,theme,toggleTheme,openAdmin}){
  const {toast}=useContext(Ctx);
  const [data,setData]=useState(null); const [loadErr,setLoadErr]=useState('');
  const known=useRef({}); const knownSettings=useRef('');
  useEffect(()=>{
    sb.from('projects').select('id,data').then(({data:rows,error})=>{
      if(error){setLoadErr(errAr(error));return}
      const projects=(rows||[]).map(r=>({...r.data,id:r.id})).sort((a,b)=>(b.created||0)-(a.created||0));
      const s=st.settings||{}; const ct=st.contact||''; const em=ct.includes('@');
      const nm=st.name&&st.name!=='تجربة مجانية'?st.name:'';
      const org=s.org||defaultOrg(st.cc||'SA',nm,em?ct:'',em?'':ct);
      let seq=s.seq||(Math.max(0,...projects.map(p=>p.no||0))+1);
      let ps=projects;
      if(!s.seeded&&projects.length===0){ps=[sampleProject(seq,org.cc)];seq+=1}
      projects.forEach(p=>{known.current[p.id]=JSON.stringify(p)});
      knownSettings.current=JSON.stringify(s);
      setData({org,projects:ps,seq});
    });
  },[]);
  useEffect(()=>{
    if(!data) return;
    const t=setTimeout(()=>{
      const jobs=[];
      data.projects.forEach(p=>{const j=JSON.stringify(p); if(known.current[p.id]!==j){known.current[p.id]=j; jobs.push(sb.from('projects').upsert({id:p.id,user_id:user.id,data:p,updated_at:new Date().toISOString()}))}});
      const ids=new Set(data.projects.map(p=>p.id));
      Object.keys(known.current).forEach(id=>{ if(!ids.has(id)){delete known.current[id]; jobs.push(sb.from('projects').delete().eq('id',id))} });
      const sObj={org:data.org,seq:data.seq,seeded:true}; const sj=JSON.stringify(sObj);
      if(sj!==knownSettings.current){knownSettings.current=sj; jobs.push(sb.rpc('save_settings',{p_settings:sObj}))}
      if(!jobs.length) return;
      Promise.all(jobs).then(rs=>{
        const bad=rs.find(r=>r&&r.error);
        if(bad){ known.current={}; knownSettings.current=''; toast('تعذّر الحفظ: '+errAr(bad.error)); onExpire(); }
      });
    },700);
    return()=>clearTimeout(t);
  },[data]);

  const [view,setView]=useState({n:'list'}); const [orgOpen,setOrgOpen]=useState(false);
  if(loadErr) return <div className="py-10 text-center"><p className="font-bold mb-3" style={{color:'var(--bad)'}}>{loadErr}</p><button className="btn btn-n" onClick={()=>location.reload()}>إعادة المحاولة</button></div>;
  if(!data) return <div className="py-16 text-center" style={{color:'var(--muted)'}}>جارٍ تحميل مشاريعك…</div>;
  const org=data.org; const c=CBY[org.cc]||COUNTRIES[0]; const cur=c.cur;
  const proj=view.id?data.projects.find(x=>x.id===view.id):null;
  const up=patch=>setData(d=>({...d,projects:d.projects.map(x=>x.id===view.id?{...x,...(typeof patch==='function'?patch(x):patch)}:x)}));
  const go=(n,id)=>{setView({n,id});window.scrollTo(0,0)};
  const newP=()=>{const p=blankProject(data.seq,org.cc);setData(d=>({...d,seq:d.seq+1,projects:[p,...d.projects]}));go('edit',p.id)};
  const dup=id=>setData(d=>{const s=d.projects.find(x=>x.id===id);const n={...JSON.parse(JSON.stringify(s)),id:uuid(),no:d.seq,name:(s.name||'مشروع')+' (نسخة)',txs:[],sample:false,status:'تسعير',created:Date.now()};return {...d,seq:d.seq+1,projects:[n,...d.projects]}});
  const del=id=>{
    const p=data.projects.find(x=>x.id===id); const paths=(p?p.txs:[]).filter(t=>t.file&&t.file.path).map(t=>t.file.path);
    if(paths.length) sb.storage.from('attachments').remove(paths);
    setData(d=>({...d,projects:d.projects.filter(x=>x.id!==id)}));
  };
  const until=st.until?new Date(st.until).getTime():0;
  const daysLeft=Math.max(0,Math.ceil((until-(Date.now()+offset))/dayMs));
  const trialStart=st.trial_start?new Date(st.trial_start).getTime():0;
  const btnStyle={background:'rgba(255,255,255,.12)',color:'#fff'};
  return (<div>
    <header className="hdr noprint">
      <div className="flex items-center justify-between gap-3 py-2 flex-wrap">
        <button onClick={()=>go('list')} className="cursor-pointer bg-transparent border-0 text-white" aria-label="الرئيسية"><Brand size={34} tone="light"/></button>
        <div className="flex items-center gap-2 flex-wrap">
          {st.is_admin&&<button className="btn btn-sm" style={btnStyle} onClick={()=>openAdmin(null,'')}>🔒 المدير</button>}
          <button className="btn btn-sm" style={btnStyle} onClick={()=>setOrgOpen(true)}>⚙ هوية المؤسسة</button>
          <button className="btn btn-sm" style={btnStyle} onClick={toggleTheme} aria-label="تبديل المظهر">{theme==='dark'?'☀ فاتح':'☾ داكن'}</button>
          {mode==='paid'&&<button className="btn btn-sm" style={btnStyle} onClick={onLogout}>خروج</button>}</div></div>
      <div className="flex items-center justify-between gap-2 flex-wrap pb-2 text-sm" style={{color:'#F7D9A0'}}>
        {mode==='trial'?<><span>⏳ تجربة مجانية — متبقي: <TrialClock start={trialStart} offset={offset} onEnd={onExpire}/></span>
          <button className="btn btn-sm" style={{background:'#F59E0B',color:'#1a1200',minHeight:32}} onClick={onSimulate}>محاكاة انتهاء الأسبوع</button></>
          :<span>✅ اشتراك فعّال — متبقي {daysLeft} يوم · {st.name}</span>}</div>
    </header>
    <main className="py-5" style={{maxWidth:980,marginInline:'auto'}}>
      {view.n==='list'&&<ProjectsList data={data} cur={cur} onNew={newP} onOpen={id=>go('edit',id)} onManage={id=>go('manage',id)} onQuote={id=>go('quote',id)} onDup={dup} onDel={del}/>}
      {view.n!=='list'&&!proj&&<p>المشروع غير موجود. <button className="underline" onClick={()=>go('list')}>العودة</button></p>}
      {view.n==='edit'&&proj&&<><button className="btn btn-g btn-sm mb-3" onClick={()=>go('list')}>→ كل المشاريع</button><Editor p={proj} up={up} cur={cur} cc={org.cc} onManage={()=>go('manage',proj.id)} onQuote={()=>go('quote',proj.id)}/></>}
      {view.n==='manage'&&proj&&<><button className="btn btn-g btn-sm mb-3" onClick={()=>go('list')}>→ كل المشاريع</button><Manage p={proj} up={up} cur={cur} onEdit={()=>go('edit',proj.id)} onQuote={()=>go('quote',proj.id)}/></>}
      {view.n==='quote'&&proj&&<Quote p={proj} org={org} cur={cur} onBack={()=>go('edit',proj.id)}/>}
    </main>
    {orgOpen&&<OrgModal org={org} setOrg={o=>setData(d=>({...d,org:o}))} onClose={()=>setOrgOpen(false)}/>}
  </div>);
}

/* =====================================================================
   ROOT
   ===================================================================== */
function Splash({text='جارٍ التحميل…'}){return <div className="min-h-screen flex items-center justify-center" style={{color:'var(--muted)'}}><div className="text-center"><div className="flex justify-center mb-3"><Brand size={46}/></div>{text}</div></div>}

function App(){
  const [ready,setReady]=useState(false); const [user,setUser]=useState(null);
  const [st,setSt]=useState(null); const [stLoaded,setStLoaded]=useState(false); const [offset,setOffset]=useState(0); const [,setTick]=useState(0);
  const [linking,setLinking]=useState(false); const [admin,setAdmin]=useState(null);
  const [toastMsg,setToastMsg]=useState(''); const [theme,setTheme]=useState(()=>LS.get('mp_theme',null)); const tm=useRef();
  const toast=m=>{setToastMsg(m);clearTimeout(tm.current);tm.current=setTimeout(()=>setToastMsg(''),2600)};
  useEffect(()=>{if(theme){document.documentElement.setAttribute('data-theme',theme);LS.set('mp_theme',theme)}},[theme]);
  const effTheme=theme||(window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  const refresh=()=>sb.rpc('get_status').then(({data})=>{ if(data){setSt(data);setOffset(new Date(data.now).getTime()-Date.now())}else setSt(null); setStLoaded(true) });

  useEffect(()=>{
    if(!sb){setReady(true);return}
    sb.auth.getSession().then(({data})=>{setUser(data.session?data.session.user:null);setReady(true)});
    const {data:sub}=sb.auth.onAuthStateChange((_e,s)=>{setUser(s?s.user:null)});
    return()=>sub.subscription.unsubscribe();
  },[]);
  useEffect(()=>{ if(user){setStLoaded(false);refresh()} else {setSt(null);setStLoaded(true);setLinking(false)} },[user&&user.id,user&&user.is_anonymous]);
  useEffect(()=>{const i=setInterval(()=>setTick(t=>t+1),20000);return()=>clearInterval(i)},[]);

  const logout=()=>{sb.auth.signOut()};
  const onTrial=cc=>sb.auth.signInAnonymously({options:{data:{cc,name:'تجربة مجانية'}}}).then(({error})=>{ if(error) return errAr(error); LS.set('mp_trial_used',true); return '' });
  const simulate=()=>sb.rpc('expire_my_trial').then(()=>refresh());
  const openAdmin=(onFill,contact)=>setAdmin({onFill,contact});

  let mode=null;
  if(st){
    const nowS=Date.now()+offset; const until=st.until?new Date(st.until).getTime():0; const ts=st.trial_start?new Date(st.trial_start).getTime():0;
    mode=until>nowS?'paid':st.anon?(ts&&ts+7*dayMs>nowS?'trial':'expired'):'paywall';
  }
  const th=()=>setTheme(effTheme==='dark'?'light':'dark');
  let body;
  if(!sb) body=<SetupNeeded/>;
  else if(!ready||(user&&!stLoaded)) body=<Splash/>;
  else if(!user) body=<AuthFlow onTrial={onTrial}/>;
  else if(!st) body=<div className="min-h-screen flex items-center justify-center"><div className="card p-6 text-center"><p className="font-bold mb-3">تعذّر تحميل حسابك.</p><div className="flex gap-2 justify-center"><button className="btn btn-n" onClick={refresh}>إعادة المحاولة</button><button className="btn btn-g" onClick={logout}>خروج</button></div></div></div>;
  else if(mode==='trial'||mode==='paid') body=<Workspace key={user.id} st={st} user={user} mode={mode} offset={offset} onLogout={logout} onExpire={refresh} onSimulate={simulate} theme={effTheme} toggleTheme={th} openAdmin={openAdmin}/>;
  else if(mode==='expired') body=linking
    ?<LinkContact cc={st.cc} onDone={()=>{setLinking(false);refresh()}} onBack={()=>setLinking(false)}/>
    :<Expired onSubscribe={()=>setLinking(true)} onExit={logout}/>;
  else body=<Paywall st={st} onActivated={refresh} onLogout={logout} openAdmin={openAdmin}/>;

  return (<Ctx.Provider value={{toast,userId:user&&user.id}}>
    {body}
    {admin&&st&&st.is_admin&&<AdminModal onClose={()=>setAdmin(null)} onFill={admin.onFill} defaultContact={admin.contact}/>}
    {toastMsg&&<div className="toast" role="status"><div>{toastMsg}</div></div>}
  </Ctx.Provider>);
}
ReactDOM.createRoot(document.getElementById('root')).render(<App/>);
