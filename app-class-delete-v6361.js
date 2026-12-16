import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {URL,KEY} from './config.js';
const $=s=>document.querySelector(s), main=$('#main'), status=$('#status');
if (!URL.startsWith("https://")) throw new Error("Supabase URL 格式錯誤");
if (!KEY.startsWith("sb_publishable_")) throw new Error("請使用 Supabase Publishable Key");
const db=createClient(URL,KEY); let rates=[], classes=[]; let profile, records=[], bookings=[], people=[], page='home';
const names={home:"首頁",classes:'班級基本資料',plans:'課程／期別管理',bios:'教練介紹',courses:'課程',venues:'場地',prices:'價格',coupons:'優惠券管理',myCoupons:'我的優惠券',announcements:'公告',images:'圖片',finance:'收支',salary:'薪資',settings:'系統設定',profiles:'學員／教練',bookings:'報名審核',reports:'報表',attendance:'電子打卡／出勤',requests:'補登／請假',payroll:'薪資月結',credits:'剩餘堂數'};
const fields={courses:['name','venue','start','price','capacity','coach','minutes'],venues:['name','address'],prices:['name','price'],coupons:['name','code','percent','from','until','scope','minSessions','limit','stack'],announcements:['name','content'],images:['name','url'],finance:['name','type','amount','date'],salary:['name','hours','rate','month'],settings:['name','coachDays','makeupMonths','makeupMax','unlimitedLeave','approval','terms','reviewDay','payDay','noticeHours']};

const labels = {
    level: '程度',
    name: '名稱',
    venue: '場地',
    start: '上課時間',
    price: '價格',
    capacity: '名額',
    coach: '授課教練',
    minutes: '分鐘',
    rate: '鐘點費',
    address: '地址',
    discount: '舊折抵金額',
    code: '優惠碼',
    percent: '折扣百分比（85 = 85折）',
    from: '開始日期',
    until: '截止日期',
    scope: '適用課程',
    minSessions: '最低堂數',
    limit: '使用上限（0＝不限）',
    stack: '允許疊加',
    content: '內容',
    url: '圖片網址',
    type: '收入／支出',
    amount: '金額',
    date: '日期',
    hours: '時數',
    month: '月份',
    coachDays: '教練提前請假天數',
    makeupMonths: '補課月數',
    makeupMax: '補課上限',
    unlimitedLeave: '不限請假',
    approval: '補課審核',
    terms: '同意上課須知',
    reviewDay: '核對日',
    payDay: '匯款日',
    noticeHours: '課前通知小時'
};
const numeric=new Set(['percent','minSessions','limit','price','capacity','minutes','rate','discount','amount','hours','coachDays','makeupMonths','makeupMax','reviewDay','payDay','noticeHours']); const bool=new Set(['stack','unlimitedLeave','approval','terms']);
function el(tag,text,parent=main){let x=document.createElement(tag);x.textContent=text;parent.append(x);return x}function button(text,fn,parent=main){let b=el('button',text,parent);b.type='button';b.onclick=()=>run(fn);return b}function check(r){if(r.error)throw r.error;return r.data}async function run(fn){try{await fn();status.textContent='操作完成'}catch(e){status.textContent=e.message||String(e)}}
function theme(){document.body.classList.toggle('light',localStorage.getItem('yuseTheme')==='light')}theme();$('#theme').onclick=()=>{localStorage.setItem('yuseTheme',document.body.classList.contains('light')?'dark':'light');theme()};
async function load(){let u=check(await db.auth.getUser()).user;if(!u)return;profile=check(await db.from('profiles').select('*').eq('id',u.id).single());records=check(await db.from('records').select('*'));bookings=check(await db.from('bookings').select('*'));people=profile.role==='admin'?check(await db.from('profiles').select('*')):[];rates=profile.role==='student'?[]:check(await db.from('v61_coach_rates').select('*'));classes=profile.role==='admin'?check(await db.from('v631_classes').select('*').order('sort_order').order('name')):[];coachNames=check(await db.rpc('v632_coach_names'));$('#auth').hidden=true;draw()}
function editor(kind,r){let f=el('form','');for(let k of fields[kind]){let l=el('label',labels[k]||k,f);if(kind==='courses'&&k==='name'){const sel=classSelect(l,r?.data?.name);sel.name=k;sel.onchange=()=>{const c=classes.find(x=>x.name===sel.value);if(c){for(const [key,val] of Object.entries({venue:c.venue,coach:c.coach,capacity:c.capacity,minutes:c.minutes,price:c.single_price}))if(f.elements[key]&&key!=='coach')setChoice(f.elements[key],val);setDropinCoachOptions(f.elements.coach,isDropin(sel.value),c.coach);}};continue}if(kind==='courses'&&k==='venue'){const sel=venueSelect(l,r?.data?.venue);sel.name=k;continue}if(k==='scope'){let sel=el('select','',l);sel.name=k;sel.multiple=true;for(const c of records.filter(x=>x.kind==='courses')){let o=el('option',c.data.name+' '+c.data.start,sel);o.value=c.id;o.selected=(r?.data?.scope||'').split(',').includes(c.id)}continue}if(k==='coach'){let sel=el('select','',l);sel.name=k;sel.required=true;el('option','請選擇教練',sel).value='';for(const c of people.filter(p=>p.role==='coach'))el('option',c.name||'未命名教練 '+c.id.slice(0,8),sel).value=c.id;if(kind==='courses')setDropinCoachOptions(sel,isDropin(r?.data?.name),r?.data?.coach);else sel.value=r?.data?.coach||'';continue}let i=el('input','',l);i.name=k;i.type=bool.has(k)?'checkbox':numeric.has(k)?'number':['from','until','date'].includes(k)?'date':k==='start'?'datetime-local':k==='month'?'month':'text';if(bool.has(k))i.checked=r?.data[k]??false;else i.value=r?.data[k]??({minSessions:1,limit:0,percent:100}[k]??'');if(k==='start'&&r?.data?.start)i.value=taipeiLocal(r.data.start);if(numeric.has(k)){i.min='0';i.step='any';i.required=true}}let b=el('button','儲存',f);b.type='submit';f.onsubmit=e=>{e.preventDefault();run(async()=>{let data={...(r?.data||{})};for(let k of fields[kind]){let i=f.elements[k];data[k]=k==='scope'?[...i.selectedOptions].map(o=>o.value).join(','):bool.has(k)?i.checked:numeric.has(k)?Number(i.value):i.value}if(kind==='courses'){if(data.coach===NO_COACH&&isDropin(data.name))data.coach=null;else if(!data.coach||data.coach===NO_COACH)throw Error('請選擇授課教練');data.start=data.start?data.start+':00+08:00':'';const c=classes.find(x=>x.name===data.name);if(c){data.class_id=c.id;data.level=c.level;if(c.private_ratio){data.capacity=c.capacity;data.private_ratio=c.private_ratio;data.billing_mode=c.billing_mode;}}}if(kind==='coupons'){data.mode='percent';data.code=data.code.trim().toUpperCase();if(!/^[A-Z0-9_-]{1,40}$/.test(data.code)||data.percent<1||data.percent>100||!Number.isInteger(data.minSessions)||data.minSessions<1||!Number.isInteger(data.limit)||data.limit<0||(data.from&&data.until&&data.from>data.until))throw Error('優惠設定不合法');if(records.some(x=>x.kind==='coupons'&&x.id!==r?.id&&x.data.code?.toUpperCase()===data.code))throw Error('優惠碼已存在');}if(kind==='courses'&&(!data.name||(!data.coach&&!isDropin(data.name))||!Number.isFinite(Date.parse(data.start))||data.capacity<1||!Number.isInteger(data.capacity)||!Number.isInteger(data.price)))throw Error('課程資料不合法');check(await (r?db.from('records').update({data}).eq('id',r.id):db.from('records').insert({kind,data})));await load()})}}
function draw(){main.replaceChildren();let nav=$('#nav');nav.replaceChildren();let admin=profile.role==='admin';el('span',roleText(profile.role),nav);button('登出',async()=>{await db.auth.signOut();location.reload()},nav);button('同步最新資料',load,nav);const allowed=admin?Object.keys(names).filter(k=>!['images','prices','courses','myCoupons'].includes(k)):profile.role==='coach'?['home','bios','courses','announcements','images','bookings','attendance','requests','payroll']:['home','bios','plans','myCoupons','announcements','images','bookings','credits'];
button('首頁',()=>{page='home';draw()},nav);if(page!=='home')button('返回功能選單',()=>{page='home';draw()},nav);el('h2',page==='bookings'?(admin?'訂單／繳費審核':'我的報名'):names[page]||page);if(page==='home'){dashboard(allowed);return;}if(page==='coupons'&&admin){couponsDraw().catch(e=>status.textContent=e.message);return;}if(page==='myCoupons'&&profile.role==='student'){myCouponsDraw().catch(e=>status.textContent=e.message);return;}if(page==='bookings'){ordersDraw();return;}if(page==='classes'&&admin){classesDraw();return;}if(page==='bios'){biosDraw().catch(e=>status.textContent=e.message);return;}if(page==='plans'){plansDraw().catch(e=>status.textContent=e.message);return;}if(['attendance','requests','payroll','credits'].includes(page)){v6draw(page).catch(e=>status.textContent=e.message);return;}if(page==='profiles'&&admin){for(let p of people){let box=el('section','');el('p',p.id,box);let name=el('input','',box);name.value=p.name;let role=el('select','',box);for(let v of ['student','coach','admin']){let o=el('option',v,role);o.value=v}role.value=p.role;if(p.role==='coach'){let l=el('label','固定鐘點費（元／小時）',box),i=el('input','',l);i.type='number';i.min='0';i.max='1000000';i.step='0.01';i.value=rates.find(x=>x.coach===p.id)?.rate??'';button('儲存鐘點費',async()=>{if(!i.value.trim()||!i.checkValidity())throw Error('請輸入有效鐘點費');check(await db.rpc('v61_set_rate',{cid:p.id,amount:Number(i.value)}));await load()},box)}button('儲存',async()=>{check(await db.from('profiles').update({name:name.value,role:role.value}).eq('id',p.id));await load()},box)}return}if(page==='reports'&&admin){el('p','已核帳收入 NT$ '+bookings.filter(b=>['paid','leave','makeup_pending','present'].includes(b.status)).reduce((s,b)=>s+b.price,0));button('匯出 CSV（Excel 可開啟）',()=>{let rows=[['id','student','course','status','price'],...bookings.map(b=>[b.id,b.student,b.course,b.status,b.price])];let a=document.createElement('a');a.href=globalThis.URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.join(',')).join('\n')],{type:'text/csv'}));a.download='bookings.csv';a.click();globalThis.URL.revokeObjectURL(a.href)});return}for(let r of records.filter(r=>r.kind===page&&(admin||r.data.active!==false))){let box=el('section','');el('h3',r.data.name||page,box);for(let [k,v] of Object.entries(r.data))if(k!=='name'&&k!=='active'&&(admin||['venue','start','price','capacity','coach','minutes','level','content','url','address'].includes(k)))el('p',(labels[k]||k)+'：'+(k === 'coach'
    ? (v ? (coachNames.find(p => p.id === v)?.name || '未設定姓名') : '無授課教練')
    : k === 'start'
        ? fmt(v)
        : v),box);if(page==='salary')el('p','試算：NT$ '+Number(r.data.hours||0)*Number(r.data.rate||0),box);if(page==='images'){try{let u=new globalThis.URL(r.data.url);if(u.protocol==='https:'){let im=el('img','',box);im.src=u.href;im.alt=r.data.name;im.style.maxWidth='100%'}}catch{}}if(admin){button('編輯',()=>editor(page,r),box);if(['courses','coupons'].includes(page)){el('p',r.data.active===false?'已停用':'啟用中',box);button(r.data.active===false?'重新啟用':'停用',async()=>{if(!confirm('確定變更狀態？'))return;check(await db.rpc('yuse_set_active',{rid:r.id,enabled:r.data.active===false}));await load()},box)}if(page!=='settings'){const del=button('刪除',async()=>{if(!confirm('確定永久刪除 '+(r.data.name||page)+'？'))return;check(await db.rpc('yuse_delete_record',{rid:r.id}));await load()},box);del.classList.add('danger')}}if(page==='courses'&&profile.role==='student'){let l=el('label','加入本次報名',box),i=el('input','',l);i.type='checkbox';i.dataset.course=r.id;}}if(admin&&fields[page]&&page!=='settings')button('新增',()=>editor(page));}
$('#login').onsubmit=e=>{e.preventDefault();run(async()=>{let f=new FormData(e.target);check(await db.auth.signInWithPassword({email:f.get('email'),password:f.get('password')}));await load()})};if(URL.includes('YOUR_PROJECT'))status.textContent='請先設定 config.js 的 Supabase URL 與公開金鑰';else db.auth.getSession().then(r=>{if(r.data.session)run(load)});setInterval(()=>{if(profile&&!['plans','classes','bookings','bios','coupons','myCoupons'].includes(page)&&!main.querySelector('[data-course]:checked')&&!main.querySelector('form')&&!main.querySelector('input:focus')&&!main.querySelector('select:focus'))load().catch(()=>{})},30000);
const fmt = t => t
    ? new Date(t).toLocaleString('zh-TW', {
        timeZone: 'Asia/Taipei',
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
    })
    : '--';
const rpc=async(op,cid,p={})=>check(await db.rpc('v6_action',{op,cid,p}));
function exportRows(name,rows){const safe=v=>'"'+String(v??'').replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')+'"';const a=document.createElement('a');a.href=globalThis.URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download=name+'.csv';a.click();setTimeout(()=>globalThis.URL.revokeObjectURL(a.href),1000)}
async function v6draw(view){const admin=profile.role==='admin';const root=el('div','');const a=check(await db.from('v6_attendance').select('*'));const req=check(await db.from('v6_requests').select('*'));const courses=records.filter(r=>r.kind==='courses');const title=id=>courses.find(c=>c.id===id)?.data.name||id;const coach=id=>people.find(p=>p.id===id)?.name||id;const act=(label,op,cid,p,box)=>button(label,async()=>{await rpc(op,cid,typeof p==='function'?p():p);await load()},box);
if(view==='credits'){el('p','剩餘堂數以已付款、尚未簽到的單堂報名紀錄計算。',root);el('p','剩餘：'+bookings.filter(b=>['paid','leave','makeup_pending'].includes(b.status)).length+' 堂',root);return}
if(view==='attendance'){const coachCourses=courses.filter(c=>!!c.data.coach||a.some(x=>x.course===c.id));if(!coachCourses.some(c=>admin||c.data.coach===profile.id))el('p','目前沒有可顯示的課程',root);for(const c of coachCourses.filter(c=>admin||c.data.coach===profile.id)){const b=el('section','',root), x=a.find(x=>x.course===c.id);el('h3',c.data.name,b);el('p',fmt(c.data.start),b);el('p','上課 '+fmt(x?.clock_in)+'｜下課 '+fmt(x?.clock_out),b);if(x){const late=Math.max(0,Math.floor((new Date(x.clock_in)-new Date(x.started))/60000));const early=x.clock_out?Math.max(0,Math.floor((new Date(x.started).getTime()+x.minutes*60000-new Date(x.clock_out))/60000)):0;el('p',`遲到 ${late} 分鐘／早退 ${early} 分鐘`,b)}if(admin){button('產生 QR（10分鐘）',async()=>{const z=await rpc('code',c.id);const payload=JSON.stringify({course:c.id,token:z.token});const qr=await import('https://esm.sh/qrcode@1.5.4');const im=el('img','',b);im.src=await (qr.default||qr).toDataURL(payload);el('p',payload,b)},b);if(x?.clock_out&&!x.settled){const i=el('input','',b);i.type='number';i.min=0;i.value=x.approved_minutes??x.minutes;act('核准計薪分鐘','approve',c.id,()=>({minutes:Number(i.value)}),b)}}else{if(!x)act('上課打卡','in',c.id,{},b);else if(!x.clock_out)act('下課打卡','out',c.id,{},b);button('掃描 QR 打卡',async()=>{const file=el('input','',b);file.type='file';file.accept='image/*';file.setAttribute('capture','environment');file.onchange=()=>run(async()=>{const bitmap=await createImageBitmap(file.files[0]);const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);const {data,width,height}=ctx.getImageData(0,0,canvas.width,canvas.height);const {default:decode}=await import('https://esm.sh/jsqr@1.4.0');const result=decode(data,width,height);if(!result)throw Error('無法辨識 QR');const q=JSON.parse(result.data);if(q.course!==c.id||!q.token)throw Error('QR 課程不符');await rpc(x?'out':'in',c.id,{token:q.token});await load()});file.click()},b)}}return}
if(view==='requests'){if(!req.length)el('p','目前沒有申請紀錄',root);if(!admin){for(const c of courses.filter(c=>c.data.coach===profile.id)){const b=el('section','',root);el('h3',c.data.name+' '+fmt(c.data.start),b);const reason=el('input','',b);reason.placeholder='申請原因';const i=el('input','',b),o=el('input','',b);i.type=o.type='datetime-local';act('請假申請','leave',c.id,()=>({reason:reason.value}),b);act('補登申請（填上下課時間）','correction',c.id,()=>({reason:reason.value,in:i.value?new Date(i.value).toISOString():null,out:o.value?new Date(o.value).toISOString():null}),b)}}for(const q of req){const b=el('section','',root);el('p',title(q.course)+'｜'+q.kind+'｜'+q.state+'｜'+q.reason,b);el('p',fmt(q.proposed_in)+' ~ '+fmt(q.proposed_out),b);if(admin&&q.state==='pending'){const sel=el('select','',b);el('option','選擇代課教練',sel).value='';for(const p of people.filter(p=>p.role==='coach'&&p.id!==q.coach))el('option',p.name||p.id,sel).value=p.id;act('核准','review',null,()=>({id:q.id,approve:true,substitute:sel.value}),b);act('駁回','review',null,{id:q.id,approve:false},b)}}return}
if(view==='payroll'){if(!admin)el('p','目前固定鐘點費：'+(rates.find(x=>x.coach===profile.id)?.rate??'尚未設定'),root);const month=el('input','',root);month.type='month';month.value=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}).slice(0,7);const panel=el('div','',root);const filtered=()=>a.filter(x=>new Date(x.started).toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'}).startsWith(month.value));const amount=x=>Math.round((x.approved_minutes??0)*x.rate/60);function render(){panel.replaceChildren();const rows=filtered();el('h3','核准薪資 NT$ '+rows.reduce((s,x)=>s+amount(x),0),panel);for(const x of rows)el('p',`${title(x.course)}｜${coach(x.coach)}｜${x.approved_minutes??'待核准'} 分鐘｜NT$ ${amount(x)}｜${x.settled?'已月結':'未月結'}`,panel)}month.onchange=render;render();button('匯出出勤與薪資 CSV（Excel）',()=>exportRows('YUSE-'+month.value,[['課程','教練','上課','下課','核准分鐘','鐘點費','金額','月結'],...filtered().map(x=>[title(x.course),coach(x.coach),fmt(x.clock_in),fmt(x.clock_out),x.approved_minutes,x.rate,amount(x),x.settled])]),root);if(admin)act('結算選定月份','settle',null,()=>({month:month.value}),root)} }



async function plansDraw(){
const admin=profile.role==='admin', root=el('div',''), plans=check(await db.rpc('v635_plans'));
const courses=records.filter(x=>x.kind==='courses');
function input(parent,label,value='',type='text'){const l=el('label',label,parent),i=el('input','',l);i.type=type;i.value=value;return i}
if(admin){const listing=el('details','',root);el('summary','既有課程日期管理',listing);for(const c of courses){const b=el('section','',listing);el('p',c.data.name+'｜'+fmt(c.data.start),b);button('編輯日期／課程',()=>editor('courses',c),b);button(c.data.active===false?'恢復招生':'停止招生',async()=>{check(await db.from('records').update({data:{...c.data,active:c.data.active===false}}).eq('id',c.id));await load()},b);}const f=el('form','',root);el('h3','批次建立固定日期課程',f);const name=classSelect(el('label','班級名稱',f)),venue=venueSelect(el('label','場地',f)),tm=input(f,'開始時間','13:00','time'),endTime=input(f,'結束時間','15:00','time'),price=input(f,'單堂原價','800','number'),capacity=input(f,'名額','6','number');
tm.required=endTime.required=true;tm.step=endTime.step='60';
let preferredMinutes=120;
tm.onchange=()=>{endTime.value=endFromDuration(tm.value,preferredMinutes);};
endTime.onchange=()=>{const n=clockMinutes(endTime.value)-clockMinutes(tm.value);if(Number.isInteger(n)&&n>0)preferredMinutes=n;};
const coach=el('select','',el('label','授課教練',f));el('option','請選擇教練',coach).value='';for(const c of people.filter(x=>x.role==='coach'))el('option',c.name||c.id,coach).value=c.id;const dates=el('div','',f);function addDate(){const row=el('div','',dates);input(row,isDropin(name.value)?'臨打日期':'上課日期','','date');button('移除日期',()=>row.remove(),row)}addDate();button('新增日期',addDate,f);name.onchange=()=>{const dropin=isDropin(name.value);price.parentElement.firstChild.textContent=dropin?'單次臨打費':'單堂原價';for(const i of dates.querySelectorAll('input[type=date]'))i.parentElement.firstChild.textContent=dropin?'臨打日期':'上課日期';const c=classes.find(x=>x.name===name.value);setDropinCoachOptions(coach,dropin,c?.coach);if(c){setChoice(venue,c.venue);preferredMinutes=Number(c.minutes);if(!Number.isInteger(preferredMinutes)||preferredMinutes<=0)preferredMinutes=120;endTime.value=endFromDuration(tm.value,preferredMinutes);price.value=c.single_price;capacity.value=c.capacity;}};if(name.value)name.onchange();button('批次建立',async()=>{const ds=[...dates.querySelectorAll('input')].map(x=>x.value);const noCoach=isDropin(name.value)&&coach.value===NO_COACH;if(!name.value||!venue.value||(!noCoach&&(!coach.value||coach.value===NO_COACH))||!tm.value)throw Error('請完成班級、場地、教練及時間');const calculatedMinutes=durationFromTimes(tm.value,endTime.value);if(!ds.every(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)))throw Error('日期格式錯誤');if(!confirm('建立 '+ds.length+' 堂？'))return;check(await db.rpc(noCoach?'v6361_create_dropin_courses':'v63_create_courses',{d:{class_id:classes.find(x=>x.name===name.value)?.id,level:classes.find(x=>x.name===name.value)?.level,private_ratio:classes.find(x=>x.name===name.value)?.private_ratio||null,billing_mode:classes.find(x=>x.name===name.value)?.billing_mode||null,name:name.value,venue:venue.value,minutes:calculatedMinutes,price:Number(price.value),capacity:classes.find(x=>x.name===name.value)?.private_ratio?classes.find(x=>x.name===name.value).capacity:Number(capacity.value),coach:noCoach?null:coach.value},dates:ds,tm:tm.value}));await load()},f);f.onsubmit=e=>e.preventDefault();
function editDropin(p){return renderDropinForm(root,plans,courses,p)}
function editGroup(p){const f=el('form','',root);el('h3','團體班期別設定',f);const cls=classSelect(el('label','班級名稱',f),p?.class_name,'group-nodropin');const term=input(f,'期別順序（正整數）',p?.v635_term||1,'number');const price=input(f,'單堂費用',p?.v635_unit??650,'number');const flags=[1,4,8].map(n=>{const i=input(f,({1:'開放單堂',4:'開放一期4堂',8:'開放兩期8堂'})[n],'','checkbox');i.checked=p?.v635_modes?.includes(n)??true;return [n,i]});const active=input(f,'開放報名','','checkbox');active.checked=p?.active??true;const list=el('div','',f);let boxes=[];function refresh(){list.replaceChildren();boxes=[];const c=classes.find(x=>x.name===cls.value);if(c?.private_ratio){button('改用個別班設定',()=>{f.remove();editPrivate(p)},list);return}for(const x of courses.filter(x=>x.data.class_id===c?.id||x.data.name===cls.value).sort((a,b)=>Date.parse(a.data.start)-Date.parse(b.data.start))){const i=input(list,fmt(x.data.start),'','checkbox');i.value=x.id;i.checked=p?.courses.includes(x.id)||false;boxes.push(i)}}cls.onchange=()=>{price.value=classes.find(x=>x.name===cls.value)?.single_price??650;refresh()};refresh();button('儲存期別',async()=>{const c=classes.find(x=>x.name===cls.value);if(!c||c.private_ratio||(isDropin(c.name)&&!isDropin(p?.class_name)))throw Error('請選團體班；臨打團請使用新增臨打團');check(await db.rpc('v635_save',{pid:p?.id||null,cid:c.id,seq:Number(term.value),unit:Number(price.value),modes:flags.filter(x=>x[1].checked).map(x=>x[0]),dates:boxes.filter(x=>x.checked).map(x=>x.value),enabled:active.checked}));await load()},f);button('取消',()=>f.remove(),f);f.onsubmit=e=>e.preventDefault()}
function edit(p){if(isDropinPlan(p))return editDropin(p);if(!privateCategory(classes.find(c=>c.id===p?.class_id||c.name===p?.class_name)))return editGroup(p);return editPrivate(p)}
function editPrivate(p){
 const f=el('form','',root);f.className='private-editor';el('h3',p?'編輯個別班方案':'新增個別班課程／方案',f);
 const cls=classSelect(el('label','個別班名稱',f),p?.class_name,'private');if(p)cls.disabled=true;
 const notice=el('p','',f);
 if(!classes.some(c=>c.active&&privateCategory(c))&&!p)el('p','目前沒有啟用的個別班，請先到班級基本資料新增或啟用兒童／成人個別班。',f);
 const name=input(f,'方案名稱',p?.name||'單堂個別教學');
 const term=input(f,'期別／方案標籤',p?.term||'單堂');
 const oldMode=p?(p.selection_mode==='legacy'?(p.single?'single':'legacyFixed'):p.selection_mode):'single';
 const selection=choice(el('label','日期選擇方式',f),['single','free','fixed','count',...(oldMode==='legacyFixed'?['legacyFixed']:[])],oldMode);
 const modeLabels={single:'單堂任選（每次報名一堂）',free:'自由選擇日期（依每堂費用）',fixed:'固定全部日期（整期方案）',count:'指定堂數（依每堂費用）',legacyFixed:'原有固定期別'};
 for(const o of selection.options)if(o.value)o.textContent=modeLabels[o.value];
 const price=input(f,'方案費用',p?.price??0,'number');price.min=0;price.step=1;
 const required=input(f,'指定堂數',p?.required_count||1,'number');required.min=1;required.max=50;required.step=1;
 const cross=input(f,'允許跨期','','checkbox');cross.checked=p?.cross_term??true;
 const active=input(f,'開放報名','','checkbox');active.checked=p?.active??true;
 const list=el('fieldset','',f);el('legend','勾選既有課程日期',list);
 const listBody=el('div','',list);let boxes=[];
 const add=el('fieldset','',f);el('legend','新增課程日期（選填）',add);
 const venue=venueSelect(el('label','上課場地',add)),coach=el('select','',el('label','授課教練',add));el('option','請選擇',coach).value='';
 for(const c of people.filter(x=>x.role==='coach'))el('option',c.name||c.id,coach).value=c.id;
 const tm=input(add,'開始時間','13:00','time'),mins=input(add,'課程分鐘','120','number'),unit=input(add,'新日期每堂費用','0','number');
 mins.min=1;mins.step=1;unit.min=0;unit.step=1;
 const dates=el('div','',add);
 button('新增上課日期',()=>{const row=el('div','',dates);input(row,'上課日期','','date');button('移除',()=>row.remove(),row)},add);
 const selected=()=>boxes.filter(b=>b.checked).map(b=>b.value);
 const valid=c=>c?.private_ratio>=1&&c?.private_ratio<=3&&['group','person'].includes(c.billing_mode)&&['兒童個別班','成人個別班'].includes(c.category);
 function modeRefresh(){const m=selection.value;required.parentElement.hidden=m!=='count';price.parentElement.hidden=['free','count'].includes(m);price.parentElement.firstChild.textContent=m==='single'?'單堂方案費用':'整個方案費用';}
 function refresh(defaults){
  const c=classes.find(x=>x.name===cls.value);
  notice.textContent=!c?'請選擇個別班':!valid(c)?'此班尚未完成教學方式／收費方式設定，請回班級基本資料編輯並儲存。':'1對'+c.private_ratio+'｜'+(c.billing_mode==='person'?'每人收費':'整班收費')+'｜預設每堂 '+money(c.single_price);
  if(c){setChoice(venue,c.venue);setChoice(coach,c.coach);mins.value=c.minutes;unit.value=c.single_price;if(defaults&&!p)price.value=c.single_price}
  listBody.replaceChildren();boxes=[];
  if(c)for(const x of courses.filter(x=>x.data.class_id===c.id||(!x.data.class_id&&x.data.name===c.name)).sort((a,b)=>Date.parse(a.data.start)-Date.parse(b.data.start))){
   const l=el('label','',listBody);l.className='coupon-check';const i=el('input','',l);i.type='checkbox';i.value=x.id;i.checked=!!p?.courses.includes(x.id);boxes.push(i);
   el('span',fmt(x.data.start)+'｜'+(x.data.venue||'')+'｜'+money(x.data.price)+(x.data.active===false?'（已停招）':''),l);
  }
  if(!boxes.length)el('p','沒有既有日期，可在下方新增日期。',listBody);
  save.disabled=!valid(c);modeRefresh();
 }
 cls.onchange=()=>refresh(true);selection.onchange=modeRefresh;
 const save=button('儲存個別班課程與方案',async()=>{
  const c=classes.find(x=>x.name===cls.value);if(!valid(c))throw Error('請先完成個別班基本資料設定');
  const newDates=[...dates.querySelectorAll('input')].map(x=>x.value);
  if(newDates.some(x=>!x)||new Set(newDates).size!==newDates.length)throw Error('請填寫所有日期，且不可重複');
  const ids=selected(),n=ids.length+newDates.length;if(n<1||n>50)throw Error('請勾選或新增1至50個上課日期');
  const m=selection.value;const count=m==='count'?Number(required.value):1;
  if(!name.value.trim()||!term.value.trim()||!m||!Number.isInteger(count)||count<1||count>n)throw Error('請完成方案名稱、期別與堂數');
  const amount=['free','count'].includes(m)?0:Number(price.value);if(!Number.isInteger(amount)||amount<0)throw Error('請輸入有效費用');
  if(newDates.length&&(!venue.value||!coach.value||!tm.value||!Number.isInteger(Number(mins.value))||Number(mins.value)<1||!Number.isInteger(Number(unit.value))||Number(unit.value)<0))throw Error('請完成新日期的場地、教練、時間與費用');
  save.disabled=true;try{
   check(await db.rpc('v6361_save_private',{pid:p?.id||null,cid:c.id,scheme:{name:name.value,term:term.value,price:amount,single:m==='single',selection_mode:['single','legacyFixed'].includes(m)?'legacy':m,required_count:count,cross_term:cross.checked,active:active.checked},selected:ids,new_dates:newDates,start_time:tm.value||null,venue:venue.value||null,coach:coach.value||null,minutes:Number(mins.value),unit:Number(unit.value)}));await load();
  }finally{save.disabled=false}
 },f);
 button('取消',()=>f.remove(),f);f.onsubmit=e=>e.preventDefault();
 if(!p){const first=classes.find(c=>c.active&&privateCategory(c));if(first)cls.value=first.name}
 refresh(!p);f.scrollIntoView({block:'start',behavior:'smooth'});
}
button('新增團體班期別',()=>editGroup(),root);button('新增個別班方案',()=>editPrivate(),root);button('新增臨打團',()=>editDropin(),root);for(const p of plans){const b=el('section','',root);
if(isDropinPlan(p)){
 const c=courses.find(x=>x.id===p.courses[0]), cap=c?.data.capacity??'—', n=countDropinBookings(p.courses[0]);
 el('h3','臨打團｜'+fmt(c?.data.start),b);
 el('p',c?.data.venue||'',b);
 const state=!c?'找不到日期':!p.active||c.data.active===false?'停止報名':Date.parse(c?.data.start)<=Date.now()?'已結束':'開放報名';
 el('p',state+'｜已報名 '+n+'／'+cap+' 人｜'+money(p.v635_unit??p.price),b);
}else{el('h3',p.class_name+'｜'+p.term+'｜'+p.name,b);el('p',`${p.active?'開放':'停用'}｜${p.single?1:p.courses.length} 堂｜${p.v635_private&&['free','count'].includes(p.selection_mode)?'按所選日期費用計算':'NT$ '+p.price}`,b);}button(isDropinPlan(p)?'編輯臨打團':'編輯方案',()=>edit(p),b);button('出勤總表 CSV',()=>exportRows(p.name,[['學員','日期','狀態','金額'],...bookings.filter(x=>p.courses.includes(x.course)).map(x=>[people.find(y=>y.id===x.student)?.name||x.student,fmt(courses.find(c=>c.id===x.course)?.data.start),x.status,x.price])]),b)}return}
groupPlans(root,plans,courses);
}

const NO_COACH = '__yuse_no_coach__';
function isDropin(name){return String(name??'').trim()==='臨打團'}
function isDropinPlan(p){return !!p&&isDropin(p.class_name)&&p.term==='單次臨打'&&p.single===true&&p.courses?.length===1}
function countDropinBookings(id){return bookings.filter(b=>b.course===id&&!['leave','cancelled'].includes(b.status)).length}
function renderDropinForm(root,plans,courses,p){
 const f=el('form','',root);el('h3',p?'編輯臨打團':'新增臨打團',f);
 f.onsubmit=e=>e.preventDefault();
 const fields=(label,value,type)=>{const i=el('input','',el('label',label,f));i.type=type;i.value=value;return i;};
 const cl=classes.find(c=>isDropin(c.name)&&!privateCategory(c));
 if(!cl){el('p','請先在班級基本資料建立「臨打團」。',f);button('取消',()=>f.remove(),f);return f}
 const current=p?.courses?.[0];
 const dateOptions=courses.filter(c=>(c.id===current||(!p&&cl.active&&(c.data.class_id===cl.id||(!c.data.class_id&&isDropin(c.data.name)))&&Date.parse(c.data.start)>Date.now()&&!plans.some(q=>q.courses?.includes(c.id))))).sort((a,b)=>Date.parse(a.data.start)-Date.parse(b.data.start));
 if(!dateOptions.length){
  el('p',p?'找不到原臨打日期。':'請先在上方批次建立臨打日期；已有方案的日期請使用編輯。',f);
  button('取消',()=>f.remove(),f);return f;
 }
 const dates=el('div','',f);el('p',p?'臨打日期':'選擇臨打日期（可複選，各日期獨立報名）',dates);
 let picks=[];
 for(const c of dateOptions){
  const l=el('label',fmt(c.data.start)+'｜'+(c.data.venue||''),dates),i=el('input','',l);i.type='checkbox';i.value=c.id;i.checked=!!p;i.disabled=!!p;
  el('small',' 已報名 '+countDropinBookings(c.id)+'／'+c.data.capacity+' 人',l);picks.push(i);
 }
 const initial=dateOptions.find(c=>c.id===current)||dateOptions[0];
 const cap=fields('報名人數（名額上限）',initial.data.capacity??cl.capacity,'number');cap.min='1';cap.step='1';cap.required=true;
 const fee=fields('臨打費用（每人／次）',p?.v635_unit??p?.price??initial.data.price??cl.single_price,'number');fee.min='0';fee.step='1';fee.required=true;
 const open=fields('開放報名','','checkbox');open.checked=p?!!p.active&&initial.data.active!==false:true;
 const hint=el('p',p?'名額不可低於已報名人數。':'所選日期將使用相同名額及費用，每個日期仍獨立控管。',f);
 const selected=()=>picks.filter(i=>i.checked).map(i=>i.value);
 if(!p){for(const i of picks)i.onchange=()=>{const ids=selected();if(ids.length===1&&i.checked){const c=dateOptions.find(x=>x.id===i.value);cap.value=c.data.capacity??cl.capacity;fee.value=c.data.price??cl.single_price;}hint.textContent='已選 '+ids.length+' 個臨打日期；每個日期獨立報名。';};}
 const save=button('儲存臨打團',async()=>{
  const ids=selected(),amount=Number(fee.value),limit=Number(cap.value);
  if(!ids.length)throw Error('請選擇臨打日期');
  if(ids.length>50)throw Error('每次最多設定50個日期');
  if(!Number.isInteger(limit)||limit<1||String(cap.value).trim()==='')throw Error('報名人數須為正整數');
  if(!Number.isInteger(amount)||amount<0||String(fee.value).trim()==='')throw Error('臨打費用須為非負整數');
  if(ids.some(id=>countDropinBookings(id)>limit))throw Error('報名人數不可低於已報名人數');
  save.disabled=true;
  try{check(await db.rpc('v6361_save_dropin_plan',{p_plan:p?.id||null,p_dates:ids,p_capacity:limit,p_fee:amount,p_enabled:open.checked}));await load();}finally{save.disabled=false;}
 },f);
 button('取消',()=>f.remove(),f);return f;
}
function renderDropinBookings(root,plans,courses){
 const items=plans.filter(p=>isDropinPlan(p)&&p.active).map(p=>({p,c:courses.find(c=>c.id===p.courses[0])})).filter(({c})=>c&&c.data.active!==false&&Date.parse(c.data.start)>Date.now()).sort((a,b)=>Date.parse(a.c.data.start)-Date.parse(b.c.data.start));
 if(!items.length)return;
 const b=el('section','',root);el('h3','臨打團',b);
 const select=el('select','',el('label','臨打日期',b));el('option','請選擇臨打日期',select).value='';
 for(const {p,c} of items){const taken=bookings.some(x=>x.course===c.id);const end=endFromDuration(taipeiLocal(c.data.start).slice(11),c.data.minutes);const o=el('option',fmt(c.data.start)+(end?'－'+end:'')+'｜'+c.data.venue+'｜'+money(p.v635_unit??p.price)+(taken?'（已報名）':''),select);o.value=p.id;o.disabled=taken;}
 select.value='';
 const detail=el('p','請選擇臨打日期',b);
 select.onchange=()=>{const item=items.find(x=>x.p.id===select.value);detail.textContent=item?'名額上限 '+item.c.data.capacity+' 人｜臨打費用 '+money(item.p.v635_unit??item.p.price):'請選擇臨打日期';};
 couponBooking(b,()=>{const item=items.find(x=>x.p.id===select.value);if(!item||bookings.some(x=>x.course===item.c.id))throw Error('請選擇尚未報名的臨打日期');return {plan_id:item.p.id,selected_ids:[item.c.id]};});
}
function setDropinCoachOptions(select,dropin,preferred=select.value){
  const option=Array.from(select.options).find(o=>o.value===NO_COACH);
  if(dropin&&!option){const o=el('option','無授課教練',select);o.value=NO_COACH;}
  if(!dropin&&option)option.remove();
  const valid=Array.from(select.options).some(o=>o.value===String(preferred??''));
  select.value=preferred&&valid&&!(preferred===NO_COACH&&!dropin)?preferred:(dropin?NO_COACH:'');
}
function clockMinutes(v){
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v)))return NaN;
  const [h,m]=v.split(':').map(Number);
  return h*60+m;
}
function durationFromTimes(start,end){
  const duration=clockMinutes(end)-clockMinutes(start);
  if(!Number.isInteger(duration)||duration<=0)throw Error('請選擇有效的開始及結束時間，結束時間必須晚於開始時間（同一天）');
  return duration;
}
function endFromDuration(start,duration){
  const end=clockMinutes(start)+Number(duration);
  if(!Number.isInteger(end)||end<0||end>=1440||!Number.isInteger(Number(duration))||Number(duration)<=0)return '';
  return String(Math.floor(end/60)).padStart(2,'0')+':'+String(end%60).padStart(2,'0');
}
function choice(parent,values,current=''){const s=el('select','',parent);el('option','請選擇',s).value='';for(const v of [...new Set([...values,...(current?[current]:[])])])el('option',v,s).value=v;s.value=current||'';return s}
function setChoice(s,v){if(v==null)v='';if(s.tagName==='SELECT'&&v&&!Array.from(s.options).some(o=>o.value===String(v)))el('option',String(v),s).value=v;s.value=v}
function privateCategory(c){return ['兒童個別班','成人個別班'].includes(c?.category)||!!c?.private_ratio}
function classSelect(parent,current='',kind='all'){return choice(parent,classes.filter(c=>c.active&&(kind==='all'||(kind==='private'?privateCategory(c):!privateCategory(c)&&(kind!=='group-nodropin'||!isDropin(c.name))))).map(c=>c.name),current)}
function venueSelect(parent,current=''){return choice(parent,records.filter(r=>r.kind==='venues'&&r.data.active!==false).map(r=>r.data.name),current)}
function taipeiLocal(v){const d=new Date(v);if(!Number.isFinite(d.getTime()))return '';return new Date(d.getTime()+8*3600000).toISOString().slice(0,16)}
function classesDraw(){const root=el('div','');function edit(c){const f=el('form','',root);el('h3',c?'編輯班級':'新增班級',f);const controls={};function field(k,label,def,type='text'){const i=el('input','',el('label',label,f));i.type=type;i.value=c?.[k]??def;i.required=true;if(type==='number'){i.min='0';i.step='1'}controls[k]=i;return i}field('name','班級名稱','');controls.category=choice(el('label','班級分類',f),['兒童','成人','兒童個別班','成人個別班','幼兒','私人','臨打','其他'],c?.category||'兒童');controls.level=choice(el('label','程度',f),['初學','基礎','初中階','中階','進階','不限'],c?.level||'基礎');controls.venue=venueSelect(el('label','預設場地',f),c?.venue);const coach=el('select','',el('label','預設教練',f));el('option','請選擇',coach).value='';for(const p of people.filter(p=>p.role==='coach'))el('option',p.name||p.id,coach).value=p.id;setChoice(coach,c?.coach);controls.coach=coach;for(const [k,l,d] of [['capacity','名額',6],['sessions','每期堂數',4],['minutes','分鐘',120],['single_price','單堂費用',800],['term_price','一期費用',3200],['double_price','兩期費用',6400],['sort_order','排序',0]])field(k,l,d,'number');const ratio=choice(el('label','教學方式',f),['1對1','1對2','1對3'], '1對'+(c?.private_ratio||1));const billing=choice(el('label','收費方式',f),['整班收費','每人收費'],c?.billing_mode==='person'?'每人收費':'整班收費');function togglePrivate(){const priv=['兒童個別班','成人個別班'].includes(controls.category.value);for(const k of ['capacity','sessions','term_price','double_price']){controls[k].parentElement.hidden=priv||k!=='capacity';controls[k].required=!priv&&k==='capacity';}ratio.parentElement.hidden=!priv;billing.parentElement.hidden=!priv;controls.single_price.parentElement.firstChild.textContent=priv?'每堂費用（依收費方式）':'單堂費用';}controls.category.onchange=togglePrivate;togglePrivate();const active=el('input','',el('label','啟用',f));active.type='checkbox';active.checked=c?.active??true;const b=el('button','儲存班級',f);b.type='submit';f.onsubmit=e=>{e.preventDefault();run(async()=>{const data={active:active.checked};for(const [k,i] of Object.entries(controls))data[k]=i.type==='number'?Number(i.value):i.value.trim();data.coach=data.coach||null;const priv=['兒童個別班','成人個別班'].includes(data.category);data.private_ratio=priv?Number(ratio.value.slice(-1)):null;data.billing_mode=priv?(billing.value==='每人收費'?'person':'group'):null;if(!priv){data.sessions=4;data.term_price=data.single_price*4;data.double_price=data.single_price*8;}if(priv){data.capacity=data.billing_mode==='group'?1:data.private_ratio;data.sessions=1;data.term_price=c?.term_price??data.single_price;data.double_price=c?.double_price??data.single_price;}if(!data.name||!data.category||!data.level||!data.venue||!data.coach)throw Error('請填寫班級名稱並選擇場地與教練');check(await(c?db.from('v631_classes').update(data).eq('id',c.id):db.from('v631_classes').insert(data)));await load()})};button('取消',()=>f.remove(),f)}button('新增班級',()=>edit(),root);for(const c of classes){const b=el('section','',root);el('h3',c.name,b);el('p',`${c.active?'啟用':'停用'}｜${c.category}｜${c.level}｜${c.private_ratio?'1對'+c.private_ratio+'｜'+(c.billing_mode==='person'?'每人收費':'整班收費'):c.sessions+'堂／期'}｜${c.venue||'待設定'}`,b);button('編輯',()=>edit(c),b);button(c.active?'停用':'啟用',async()=>{check(await db.from('v631_classes').update({active:!c.active}).eq('id',c.id));await load()},b);addClassDeleteButton(c,b)}}
function addClassDeleteButton(c,parent){
 const del=el('button','刪除',parent);del.type='button';del.className='danger';
 const feedback=el('p','',parent);feedback.hidden=true;feedback.setAttribute('role','status');
 del.onclick=async()=>{
  feedback.hidden=true;feedback.textContent='';
  const linked=records.some(r=>r.kind==='courses'&&(r.data?.class_id===c.id||String(r.data?.name??'').trim()===String(c.name??'').trim()));
  if(linked){const message='此班級已有課程日期，不能永久刪除。可使用停用保留歷史資料。';feedback.textContent=message;feedback.hidden=false;status.textContent=message;return;}
  if(!confirm('確定永久刪除班級「'+c.name+'」？僅未被使用的班級可刪除，其他資料不會連帶刪除。'))return;
  del.disabled=true;
  try{
   check(await db.rpc('v6361_delete_class',{p_class:c.id}));
   await load();
   status.textContent='班級已刪除';
  }catch(e){
   const message=e.message||String(e);
   feedback.hidden=false;feedback.textContent=message;status.textContent=message;
  }finally{del.disabled=false;}
 };
 return del;
}

let coachNames=[];
const roleText=x=>({admin:'管理員',student:'學員',coach:'教練'}[x]||x);
const stateText=x=>({pending:'待繳費',reported:'待核帳',paid:'已繳費',leave:'已請假',makeup_pending:'補課審核中',present:'已出席',cancelled:'已取消'}[x]||x);
function dashboard(allowed){const grid=el('div','');grid.className='metrics';const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'});const cs=records.filter(r=>r.kind==='courses'&&r.data.active!==false&&r.data.start&&new Date(r.data.start).toLocaleDateString('sv-SE',{timeZone:'Asia/Taipei'})===today&&(profile.role!=='coach'||r.data.coach===profile.id));for(const [label,value] of [['今日課程',profile.role==='student'?bookings.filter(b=>cs.some(c=>c.id===b.course)).length:cs.length],['待核帳訂單',new Set(bookings.filter(b=>b.status==='reported').map(b=>b.v632_order||b.id)).size],['已出席堂數',bookings.filter(b=>b.status==='present').length]]){const x=el('article','',grid);el('small',label,x);el('h2',String(value),x)}for(const [label,keys] of [['課程及招生管理',['classes','plans','courses','venues','coupons','myCoupons','announcements','images']],['學員及教練管理',['profiles','bios','bookings','attendance','requests','credits']],['財務及系統管理',['finance','salary','payroll','reports','settings']]]){const ks=keys.filter(k=>allowed.includes(k));if(!ks.length)continue;el('h3',label);const g=el('div','');g.className='menu-grid';for(const k of ks){const b=button(k==='bookings'?(profile.role==='admin'?'訂單／繳費審核':'我的報名'):names[k],()=>{page=k;draw()},g);b.className='menu-card'}}}
function groupPlans(root,plans,courses){renderDropinBookings(root,plans,courses);group635(root,plans.filter(p=>!isDropinPlan(p)),courses);plans=plans.filter(p=>p.v635_private===true);const groups=new Map();for(const p of plans.filter(p=>p.active)){const c=courses.find(c=>c.id===p.courses[0]);const key=JSON.stringify([p.class_id||p.class_name,c?.data.venue,c?.data.coach,c?.data.start?taipeiLocal(c.data.start).slice(11):'',c?.data.minutes]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p)}for(const ps of groups.values()){const b=el('section','',root),c=courses.find(c=>c.id===ps[0].courses[0]);el('h3',ps[0].class_name,b);el('p',c?.data.venue||'',b);button(coachNames.find(x=>x.id===c?.data.coach)?.name||'教練介紹',()=>{page='bios';draw()},b);const pick=el('select','',el('label','報名方案',b));for(const p of ps)el('option',p.term+'｜'+p.name,pick).value=p.id;const detail=el('div','',b),result=el('p','',b);let boxes=[];const selected=()=>boxes.filter(x=>x.checked).map(x=>x.value);function estimate(){const p=ps.find(x=>x.id===pick.value);const ids=selected();const total=p.selection_mode==='legacy'&&p.single?ids.length*p.price:['free','count'].includes(p.selection_mode)?ids.reduce((n,id)=>n+Number(courses.find(c=>c.id===id)?.data.price||0),0):ids.length===p.courses.length?p.price:0;result.textContent=ids.length+' 堂｜預估 NT$ '+total+'（優惠以試算為準）'}function refresh(){detail.replaceChildren();boxes=[];const p=ps.find(x=>x.id===pick.value);for(const id of p.courses){const c=courses.find(x=>x.id===id);if(!c)continue;const l=el('label',fmt(c.data.start)+'｜NT$ '+c.data.price,detail),i=el('input','',l);i.type='checkbox';i.value=id;i.disabled=c.data.active===false||Date.parse(c.data.start)<=Date.now()||bookings.some(b=>b.course===id);if(i.disabled)l.append('（不可報名）');i.onchange=()=>{if(p.selection_mode==='legacy'&&p.single&&i.checked)boxes.forEach(x=>{if(x!==i)x.checked=false});estimate()};boxes.push(i)}if(!(p.selection_mode==='legacy'&&p.single))button('選取本方案全部日期',()=>{boxes.forEach(i=>i.checked=!i.disabled);estimate()},detail);button('清除',()=>{boxes.forEach(i=>i.checked=false);estimate()},detail);estimate()}pick.onchange=refresh;refresh();couponBooking(b,()=>({plan_id:pick.value,selected_ids:selected()}))}if(!groups.size)el('p','目前沒有開放方案',root)}
async function biosDraw(){const root=el('div',''),pub=check(await db.rpc('v634_public_bios'));for(const b of pub){const box=el('section','',root),d=b.content;el('h3',d.name||'教練',box);if(d.photo){const r=await db.storage.from('v634-coaches').createSignedUrl(d.photo,300);if(!r.error){const im=el('img','',box);im.src=r.data.signedUrl;im.style.maxWidth='180px';im.alt='教練照片'}}for(const k of ['title','cert','experience','competition','specialty','intro'])if(d[k])el('p',d[k],box)}if(profile.role==='student')return;const rows=check(await db.from('v634_bios').select('*'));for(const c of (profile.role==='admin'?people.filter(p=>p.role==='coach'):[profile])){const row=rows.find(r=>r.coach===c.id),box=el('section','',root);el('h3',c.name||'教練',box);el('p',row?.pending?'待審核':'介紹設定',box);const inputs={};for(const [k,label] of Object.entries({name:'公開姓名',title:'職稱',cert:'證照',experience:'教學經歷',competition:'比賽經歷',specialty:'教學專長',intro:'個人介紹'})){const i=el('textarea','',el('label',label,box));i.value=row?.draft?.[k]??(k==='name'?c.name||'':'');inputs[k]=i}const file=el('input','',el('label','照片（經本人同意）',box));file.type='file';file.accept='image/jpeg,image/png,image/webp';const order=el('input','',el('label','排序',box));order.type='number';order.value=row?.sort_order||0;const act=async(action)=>{let d=Object.fromEntries(Object.entries(inputs).map(([k,i])=>[k,i.value]));d.photo=row?.draft?.photo||'';if(action==='save'&&file.files[0]){const f=file.files[0];if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5242880)throw Error('照片格式或大小不符');d.photo=c.id+'/'+crypto.randomUUID()+'.'+({'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[f.type]);check(await db.storage.from('v634-coaches').upload(d.photo,f))}check(await db.rpc('v634_bio_save',{cid:c.id,content:d,ordering:Number(order.value),action}));await load()};button('儲存並送審',()=>act('save'),box);if(profile.role==='admin'){button('核准公開已儲存版本',()=>act('publish'),box);button('隱藏介紹',()=>act('hide'),box)}}}
function ordersDraw(){const admin=profile.role==='admin';const groups=new Map();for(const b of bookings){const k=b.v632_order||b.id;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(b)}for(const [id,bs] of groups){const box=el('section','');const grouped=!!bs[0].v632_order;el('h3',records.find(r=>r.id===bs[0].course)?.data.name||'課程訂單',box);el('small','訂單 '+id.slice(0,8)+'｜'+bs.length+' 堂',box);if(admin)el('p','學員：'+(people.find(p=>p.id===bs[0].student)?.name||'未設定姓名'),box);el('p','原價 NT$ '+bs.reduce((a,b)=>a+(b.original_price??b.price),0)+'｜應繳 NT$ '+bs.reduce((a,b)=>a+b.price,0),box);const applied=Array.isArray(bs[0].coupon_snapshot)?bs[0].coupon_snapshot:[];if(applied.length)el('p','使用優惠：'+applied.map(c=>c.name||c.code||'優惠券').join('、')+'｜折抵 NT$ '+bs.reduce((a,b)=>a+(b.original_price??b.price)-b.price,0),box);if(grouped&&profile.role==='student'&&bs.every(b=>b.status==='pending'&&b.student===profile.id)){const i=el('input','',box);i.placeholder='轉帳末五碼';i.maxLength=5;button('整筆繳費回報',async()=>{check(await db.rpc('v632_payment',{oid:id,op:'report',digits:i.value}));await load()},box)}if(admin&&grouped&&bs.every(b=>b.status==='reported')){el('p','轉帳末五碼：'+(bs[0].tail||'—'),box);button('整筆核帳',async()=>{check(await db.rpc('v632_payment',{oid:id,op:'pay'}));await load()},box)}if(admin&&bs.every(b=>b.status==='pending'&&!b.tail)){const del=button('刪除訂單',async()=>{if(!confirm('確定刪除這筆未回報繳費的訂單及全部 '+bs.length+' 堂報名？新版優惠券會返還；訂單刪除後無法復原。'))return;del.disabled=true;try{check(await db.rpc('v632_delete_order',{target_id:id,is_group:grouped}));await load()}finally{del.disabled=false}},box);del.className='danger-order'}const details=el('details','',box);el('summary','課程日期與出勤明細',details);for(const b of bs){const box=el('article','',details);el('p',fmt(records.find(r=>r.id===b.course)?.data.start)+'｜'+stateText(b.status)+'｜NT$ '+b.price,box);let act=(label,action,tail5=null)=>button(label,async()=>{check(await db.rpc('transition',{bid:b.id,action,tail5}));await load()},box);if(!b.v632_order&&b.status==='pending'&&b.student===profile.id){let i=el('input','',box);i.placeholder='轉帳末五碼';button('回報',async()=>{check(await db.rpc('transition',{bid:b.id,action:'report',tail5:i.value}));await load()},box)}if(!b.v632_order&&admin&&b.status==='reported')act('核帳','pay');if(b.student===profile.id&&b.status==='paid')act('請假','leave');if(profile.role!=='student'&&b.status==='paid')act('簽到','attend');if(b.student===profile.id&&b.status==='leave'){let s=el('select','',box);for(let r of records.filter(r=>r.kind==='courses'&&r.data.active!==false)){let o=el('option',r.data.name+' '+r.data.start,s);o.value=r.id}button('申請補課',async()=>{check(await db.rpc('makeup',{bid:b.id,cid:s.value}));await load()},box)}if(admin&&b.status==='makeup_pending')button('核准補課',async()=>{check(await db.rpc('approve_makeup',{bid:b.id}));await load()},box)}}}

function group635(root,plans,courses){const groups=new Map();for(const p of plans.filter(p=>p.active&&p.v635_term&&!p.v635_private)){if(!groups.has(p.class_id))groups.set(p.class_id,[]);groups.get(p.class_id).push(p)}for(const ps of groups.values()){ps.sort((a,b)=>a.v635_term-b.v635_term);const b=el('section','',root);el('h3',ps[0].class_name,b);const c=courses.find(x=>x.id===ps[0].courses[0]);el('p',c?.data.venue||'',b);if(c&&!c.data.coach&&isDropin(ps[0].class_name))el('p','無授課教練',b);else button(coachNames.find(x=>x.id===c?.data.coach)?.name||'教練介紹',()=>{page='bios';draw()},b);const mode=choice(el('label','報名方案',b),['單堂','一期4堂','兩期8堂'],'單堂');const panel=el('div','',b),result=el('p','',b);let opts=[];function refresh(){panel.replaceChildren();opts=[];const n=({'單堂':1,'一期4堂':4,'兩期8堂':8})[mode.value];for(const p of ps.filter(x=>(x.v635_modes||[]).includes(n))){const next=ps.find(x=>x.v635_term===p.v635_term+1&&(x.v635_modes||[]).includes(8)&&x.v635_unit===p.v635_unit);if(n===8&&!next)continue;const sets=n===1?p.courses.map(id=>[id]):[n===4?p.courses:[...p.courses,...next.courses]];for(const ids of sets){const l=el('label',n===1?'單堂':`第${p.v635_term}期${n===8?'＋第'+next.v635_term+'期':''}`,panel);const i=el('input','',l);i.type='radio';i.name='v635-'+p.class_id;i.disabled=ids.some(id=>{const x=courses.find(c=>c.id===id);return !x||x.data.active===false||Date.parse(x.data.start)<=Date.now()||bookings.some(b=>b.course===id)});for(const id of ids)el('p',fmt(courses.find(x=>x.id===id)?.data.start),l);opts.push({i,p,ids,n});i.onchange=()=>result.textContent=n+'堂｜原價 NT$ '+n*p.v635_unit;}}result.textContent='請選擇日期或期別'}mode.onchange=refresh;refresh();couponBooking(b,()=>{const o=opts.find(x=>x.i.checked);if(!o)throw Error('請選擇日期或期別');return {plan_id:o.p.id,selected_ids:o.ids}})}}

/* V6.3.6 — server-verified coupon checkout */
const couponDelivery={code:'優惠碼',auto:'自動套用',select:'學員自選',assigned:'指定學員'};
const couponAudience={all:'全部學員',new:'新生',returning:'舊生續報'};
const money=n=>'NT$ '+Number(n||0).toLocaleString('zh-TW');
function discountText(c){return c.mode==='percent'?Number(c.value)+'% 應付（'+Number(c.value)/10+' 折）':'折抵 '+money(c.value)}
function couponBooking(parent,getSelection){
 const panel=el('div','',parent);panel.className='coupon-checkout';
 el('h3','報名優惠',panel);
 const code=el('input','',el('label','優惠碼（選填）',panel));code.placeholder='輸入優惠碼';code.maxLength=40;code.autocapitalize='characters';
 const info=el('p','選擇日期／期別後試算，系統會列出符合資格的優惠券。每筆限一張。',panel);
 const select=el('select','',el('label','優惠券選擇',panel));select.disabled=true;
 const totals=el('div','',panel);totals.className='coupon-totals';
 const agree=el('input','',el('label','我已閱讀並同意上課須知',panel));agree.type='checkbox';
 let quote=null,signature=null;
 function args(){const sel=getSelection();if(!sel.selected_ids.length)throw Error('請選擇上課日期');return {...sel,code:code.value.trim()||null}}
 function currentSignature(a){return JSON.stringify([a.plan_id,[...a.selected_ids].sort(),a.code?.toUpperCase()||''])}
 function invalidate(){quote=null;signature=null;select.disabled=true;select.replaceChildren();totals.replaceChildren();submit.disabled=true;info.textContent='請重新試算符合資格的優惠券。'}
 function display(){
  if(!quote)return;
  const id=select.value==='auto'?quote.coupon_id:select.value==='none'?null:select.value;
  const c=quote.options.find(x=>x.id===id);const discount=c?.discount||0;
  totals.replaceChildren();el('p','原價：'+money(quote.original),totals);el('p','折抵：'+money(discount)+(c?'｜'+c.name:''),totals);el('h3','應付：'+money(quote.original-discount),totals);
  return {id:c?.id||null,total:quote.original-discount};
 }
 const quoteBtn=button('試算優惠',async()=>{quoteBtn.disabled=true;invalidate();try{
  const a=args();const sig=currentSignature(a);
  const q=check(await db.rpc('v636_book',{...a,chosen:null,use_auto:true,agreed:false,expected:null,expected_coupon:null}));
  if(sig!==currentSignature(args()))throw Error('報名選項已變更，請重新試算');
  quote=q;signature=sig;select.replaceChildren();
  el('option','自動套用最優惠'+(q.coupons[0]?'（'+q.coupons[0].name+'）':'（無自動優惠）'),select).value='auto';
  el('option','不使用優惠券',select).value='none';
  for(const c of q.options)el('option',c.name+'｜折抵 '+money(c.discount),select).value=c.id;
  select.disabled=false;select.value='auto';submit.disabled=false;
  info.textContent=q.sessions+' 堂｜'+q.options.length+' 張符合條件的優惠券';
  display();
 }finally{quoteBtn.disabled=false}},panel);
 select.onchange=display;
 const submit=button('確認報名',async()=>{if(!quote)throw Error('請先試算');if(!agree.checked)throw Error('請先同意上課須知');
  const a=args();if(currentSignature(a)!==signature){invalidate();throw Error('報名選項已變更，請重新試算')}
  const chosen=display();if(!confirm(quote.sessions+' 堂，應付 '+money(chosen.total)+'，確認報名？'))return;
  submit.disabled=true;quoteBtn.disabled=true;
  try{check(await db.rpc('v636_book',{...a,chosen:select.value==='auto'?null:chosen.id,use_auto:select.value==='auto',agreed:true,expected:chosen.total,expected_coupon:chosen.id}));await load()}catch(e){invalidate();throw e}finally{quoteBtn.disabled=false}
 },panel);submit.disabled=true;
 code.addEventListener('input',invalidate);
 parent.addEventListener('change',e=>{if(!panel.contains(e.target))invalidate()});
}

async function couponsDraw(){
 const root=el('div','');const list=check(await db.from('v636_coupons').select('*').order('created_at',{ascending:false}));const usage=check(await db.from('v636_redemptions').select('*').order('created_at',{ascending:false}));
 const legacyCounts=check(await db.rpc('v636_legacy_counts'));
 const nameOf=id=>people.find(p=>p.id===id)?.name||'未命名學員';
 const className=id=>classes.find(c=>c.id===id)?.name||'既有班級';
 const editorRoot=el('div','',root);
 function form(c){
  editorRoot.replaceChildren();const f=el('form','',editorRoot);f.className='coupon-editor';el('h3',c?'編輯優惠券':'新增優惠券',f);
  const field=(label,key,type='text',fallback='')=>{const i=el('input','',el('label',label,f));i.type=type;i.value=c?.[key]??fallback;return i};
  const choose=(label,options,val)=>{const s=el('select','',el('label',label,f));for(const [v,t] of Object.entries(options))el('option',t,s).value=v;s.value=val;return s};
  const name=field('優惠名稱','name');name.required=true;name.maxLength=120;
  const method=choose('發放方式',couponDelivery,c?.delivery||'code');
  const code=field('優惠碼（優惠碼方式必填；其他可留空）','code');code.maxLength=40;code.pattern='[A-Za-z0-9_-]{1,40}';
  const mode=choose('優惠類型',{percent:'百分比折扣（85 = 85折）',fixed:'固定金額折抵（元）'},c?.mode||'percent');
  const val=field('折扣數值','value','number',85);val.required=true;
  const modeRefresh=()=>{val.min=mode.value==='percent'?'0.01':'1';val.max=mode.value==='percent'?'100':'100000000';val.step=mode.value==='percent'?'0.01':'1'};mode.onchange=modeRefresh;modeRefresh();
  const audience=choose('使用對象',couponAudience,c?.audience||'all');
  const start=field('生效日（選填）','starts_on','date'),end=field('截止日（含當日，選填）','ends_on','date');
  function number(label,key,def,min){const i=field(label,key,'number',def);i.required=true;i.min=String(min);i.step='1';return i}
  const min=number('最低報名堂數','min_sessions',1,1);min.max=50;
  const exact=field('指定堂數（逗號分隔，如 4,8；空白不限）','session_counts','text',(c?.session_counts||[]).join(','));exact.value=(c?.session_counts||[]).join(',');
  const limit=number('總使用次數上限（0 = 不限）','total_limit',0,0),personal=number('每名學員使用上限（0 = 不限）','student_limit',1,0);
  const classPanel=el('details','',f);classPanel.open=true;el('summary','適用班級（不勾選＝所有班級）',classPanel);
  const checks=(parent,items,selected,label)=>items.map(item=>{const l=el('label','',parent);l.className='coupon-check';const i=el('input','',l);i.type='checkbox';i.value=item.id;i.checked=selected.includes(item.id);el('span',label(item),l);return i});
  const cls=checks(classPanel,classes,c?.class_ids||[],x=>x.name+(x.active?'':'（已停用）'));
  const studentsPanel=el('details','',f);studentsPanel.open=method.value==='assigned';el('summary','指定發放學員（僅指定學員方式生效）',studentsPanel);
  const filter=el('input','',studentsPanel);filter.placeholder='搜尋學員姓名';const studentList=el('div','',studentsPanel);studentList.className='coupon-students';
  const students=checks(studentList,people.filter(p=>p.role==='student'),c?.students||[],x=>(x.name||'未命名')+' · '+x.id.slice(0,8));
  filter.oninput=()=>students.forEach(i=>i.parentElement.hidden=!i.parentElement.textContent.toLowerCase().includes(filter.value.toLowerCase()));
  method.onchange=()=>{code.required=method.value==='code';studentsPanel.open=method.value==='assigned'};method.onchange();
  const active=el('input','',el('label','啟用優惠券',f));active.type='checkbox';active.checked=c?.active??true;
  let clearLegacy=null;if(c?.legacy_scope?.length){el('p','此券仍有舊版指定課程日期限制；可保留，或勾選下方改為本次班級／堂數限制。',f);clearLegacy=el('input','',el('label','移除舊版指定日期限制',f));clearLegacy.type='checkbox'}
  const save=el('button','儲存優惠券',f);save.type='submit';
  button('取消',()=>editorRoot.replaceChildren(),f);
  f.onsubmit=e=>{e.preventDefault();run(async()=>{
    const counts=exact.value.trim()?exact.value.split(/[,，]/).map(x=>Number(x.trim())):[];
    if(counts.some(n=>!Number.isInteger(n)||n<1||n>50))throw Error('指定堂數須為1至50的整數');
    const studentsChosen=students.filter(i=>i.checked).map(i=>i.value);if(method.value==='assigned'&&!studentsChosen.length)throw Error('請至少勾選一位學員');
    if(start.value&&end.value&&start.value>end.value)throw Error('截止日不得早於生效日');
    save.disabled=true;try{check(await db.rpc('v636_save_coupon',{cid:c?.id||null,payload:{name:name.value,code:code.value||null,mode:mode.value,value:Number(val.value),delivery:method.value,audience:audience.value,active:active.checked,starts_on:start.value||null,ends_on:end.value||null,class_ids:cls.filter(i=>i.checked).map(i=>i.value),session_counts:[...new Set(counts)],min_sessions:Number(min.value),total_limit:Number(limit.value),student_limit:Number(personal.value),students:studentsChosen,clear_legacy_scope:!!clearLegacy?.checked}}));await load()}finally{save.disabled=false}
  })};
  f.scrollIntoView({block:'start',behavior:'smooth'});
 }
 button('新增優惠券',()=>form(),root);
 el('p','每筆訂單限用一張。自動優惠以符合條件的最高折抵金額為優先。',root);
 for(const c of list){const b=el('section','',root);el('h3',c.name,b);el('p',discountText(c)+'｜'+couponDelivery[c.delivery]+'｜'+couponAudience[c.audience]+'｜'+(c.active?'啟用':'停用'),b);if(c.code)el('p','優惠碼：'+c.code,b);
  el('p','有效期間：'+(c.starts_on||'不限')+' ～ '+(c.ends_on||'不限'),b);
  el('p','班級：'+(c.class_ids.map(className).join('、')||'全部')+'｜堂數：至少 '+c.min_sessions+' 堂'+(c.session_counts.length?'，指定 '+c.session_counts.join('、')+' 堂':''),b);
  if(c.delivery==='assigned')el('p','指定學員：'+c.students.map(nameOf).join('、'),b);
  const rows=usage.filter(x=>x.coupon_id===c.id);el('p','新版有效使用 '+rows.filter(x=>!x.returned_at).length+' 次／總上限 '+(c.total_limit||'不限')+'；歷史使用 '+(legacyCounts.find(x=>x.id===c.id)?.count||0)+' 次；已返還 '+rows.filter(x=>x.returned_at).length+' 次'+(c.legacy_scope.length?'｜另有舊日期限制':''),b);
  button('編輯／發放',()=>form(c),b);
  button(c.active?'停用':'重新啟用',async()=>{if(!confirm('確定變更優惠券狀態？'))return;check(await db.rpc('v636_save_coupon',{cid:c.id,payload:{...c,active:!c.active}}));await load()},b);
 }
 const old=records.filter(r=>r.kind==='coupons'&&!list.some(c=>c.id===r.id));if(old.length){const box=el('section','',root);el('h3','未轉入的舊優惠券（原資料保留）',box);el('p','舊固定金額、無效或重複優惠碼需由管理員重新建立。',box);for(const r of old)el('p',(r.data.name||'未命名')+'｜'+(r.data.code||'無代碼'),box)}
 const log=el('section','',root);el('h3','優惠券使用紀錄（V6.3.6 起）',log);
 if(!usage.length)el('p','尚無新版優惠使用紀錄',log);
 for(const r of usage){const b=el('article','',log);el('p',r.coupon_snapshot.name+'｜'+nameOf(r.student)+'｜折抵 '+money(r.discount),b);el('small',fmt(r.created_at)+'｜訂單 '+r.order_id.slice(0,8)+'｜'+(r.returned_at?'已返還 '+fmt(r.returned_at):'已使用'),b)}
 button('匯出優惠使用紀錄 CSV',()=>exportRows('YUSE_優惠券使用紀錄',[['訂單','優惠','學員','折抵','使用日期','返還日期'],...usage.map(r=>[r.order_id,r.coupon_snapshot.name,nameOf(r.student),r.discount,r.created_at,r.returned_at||''])]),log);
}
async function myCouponsDraw(){
 const root=el('div','');const list=check(await db.rpc('v636_my_coupons'));const usage=check(await db.from('v636_redemptions').select('*').eq('student',profile.id).order('created_at',{ascending:false}));
 el('p','可用優惠券會依實際選擇的班級與堂數再次確認。優惠碼請於報名時輸入。',root);
 if(!list.length)el('p','目前沒有可領用或自動優惠券。',root);
 for(const c of list){const b=el('section','',root);el('h3',c.name,b);el('p',discountText(c)+'｜'+couponDelivery[c.delivery],b);el('p','有效至：'+(c.ends_on||'不限')+'｜最低 '+c.min_sessions+' 堂'+(c.session_counts.length?'｜限 '+c.session_counts.join('、')+' 堂':''),b);el('p','適用班級：'+(c.classes.join('、')||'全部')+(c.legacy_restricted?'（另有日期限制）':''),b);button('前往課程報名',()=>{page='plans';draw()},b)}
 el('h3','我的兌換紀錄',root);if(!usage.length)el('p','尚無使用紀錄',root);
 for(const r of usage){const b=el('section','',root);el('p',r.coupon_snapshot.name+'｜折抵 '+money(r.discount),b);el('small',fmt(r.created_at)+'｜'+(r.returned_at?'已返還，能否再用依目前資格':'已使用'),b)}
}
