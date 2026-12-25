const {db,getSession,getAccountType,getDataValue,crypto}=require('../api/_supabase');
const catalog=require('./catalog.json');
const owner='kiankaki', key='im_editor_v1', base='app_data?username=eq.'+owner+'&key=';
const day=ms=>new Date(ms+12600000).toISOString().slice(0,10);
const uuid=/^[a-f0-9-]{36}$/;
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const clean=(value,n,required=false)=>{
  const s=typeof value==='string'?value.trim():'';
  if(s.length>n||(required&&!s))fail(400,'متن خالی یا بیش از حد طولانی است.');
  return s;
};
const initial={revision:'0',posts:catalog.posts,categories:[...new Set(catalog.posts.map(p=>p.category))],headline:'',note:''};
const read=()=>getDataValue(owner,key,structuredClone(initial));
const write=(method,data)=>({method,body:JSON.stringify(data)});
async function collect(path){
  const all=[];
  for(;;){
    const rows=await db(path+'&limit=500&offset='+all.length);
    all.push(...rows);if(rows.length<500)return all;
  }
}
async function count(page){
  const index=catalog.pages.indexOf(page);
  if(index<0){
    if(!/^post:[a-f0-9-]{36}$/.test(page)||!(await read()).posts.some(p=>p.published&&'post:'+p.id===page))fail(400,'صفحه معتبر نیست.');
  }
  const id='im_hits_'+day(Date.now())+'_'+(index<0?page.slice(5):page);
  const path=base+'eq.'+encodeURIComponent(id);
  for(let i=0;i<5;i++){
    const current=(await db(path+'&select=value'))[0]?.value;
    const updated_at=new Date().toISOString();
    if(!current){
      const rows=await db('app_data?on_conflict=username,key',{...write('POST',{username:owner,key:id,value:{page,n:1},updated_at}),prefer:'resolution=ignore-duplicates,return=representation'});
      if(rows?.length)return;
    }else if((await db(path+'&value->>n=eq.'+current.n,write('PATCH',{value:{page,n:current.n+1},updated_at}))).length)return;
  }
  fail(503,'ثبت بازدید انجام نشد.');
}
async function dashboard(){
  const days=Array.from({length:60},(_,i)=>day(Date.now()-(59-i)*86400000));
  const [cms,users,roles,news,hits]=await Promise.all([
    read(),collect('profiles?select=username,name,grade,registered_at&order=username.asc'),
    collect('app_data?key=eq.account_type&select=username,value&order=username.asc'),
    db(base+'like.news_*&select=value&order=updated_at.desc&limit=20'),
    collect(base+'like.im_hits_*&key=gte.im_hits_'+days[0]+'&select=key,value&order=key.asc')
  ]);
  const advisors=new Set(roles.filter(r=>r.value==="advisor").map(r=>r.username));
  return {cms,days,users:users.map(u=>({...u,role:u.username===owner?'admin':advisors.has(u.username)?'advisor':'student'})),
    news:news.map(n=>n.value),pages:catalog.pages,hits:hits.map(r=>({...r.value,date:r.key.slice(8,18)}))};
}
async function update(b){
  const cms=await read();
  if(b.revision!==cms.revision)fail(409,'نسخه تازه‌تری وجود دارد. صفحه را تازه کن.');
  if(b.action==='landing'){
    cms.headline=clean(b.headline,95);cms.note=clean(b.note,150);
  }else if(b.action==='category'){
    const name=clean(b.title,42,!b.remove),old=b.old;
    if(old&&!cms.categories.includes(old))fail(404,'دسته پیدا نشد.');
    if(b.remove){
      if(!old||cms.posts.some(p=>p.category===old))fail(400,'ابتدا مقاله‌ها را به دسته دیگری منتقل کن.');
      cms.categories=cms.categories.filter(x=>x!==old);
    }else{
      if(cms.categories.includes(name))fail(400,'نام تکراری است.');
      if(old){cms.categories=cms.categories.map(x=>x===old?name:x);cms.posts.forEach(p=>{if(p.category===old)p.category=name})}
      else cms.categories.push(name);
    }
  }else if(b.action==='post'){
    const old=cms.posts.find(p=>p.id===b.id);
    if(b.id&&!old)fail(404,'مقاله پیدا نشد.');
    if(b.remove){
      if(!old||old.builtin)fail(400,'مقاله اصلی فقط از فهرست مخفی می‌شود.');
      cms.posts=cms.posts.filter(p=>p!==old);
    }else{
      if(!cms.categories.includes(b.category)||typeof b.published!=='boolean')fail(400,'دسته یا وضعیت را بررسی کن.');
      const post={id:old?.id||crypto.randomUUID(),builtin:!!old?.builtin,title:clean(b.title,160,true),summary:clean(b.summary,450,true),
        category:b.category,published:b.published,body:old?.builtin?'':clean(b.body,24000,true)};
      if(old)Object.assign(old,post);else cms.posts.unshift(post);
    }
  }else fail(400,'عملیات نامعتبر است.');
  cms.revision=crypto.randomUUID();
  if(Buffer.byteLength(JSON.stringify(cms))>1800000)fail(413,'حجم محتوای مجله بیش از حد مجاز است.');
  const row={value:cms,updated_at:new Date().toISOString()};
  if(b.revision==='0')await db('app_data',write('POST',{...row,username:owner,key}));
  else if(!(await db(base+'eq.'+key+'&value->>revision=eq.'+b.revision,write('PATCH',row))).length)fail(409,'فهرست تغییر کرده است.');
}
const escape=s=>s.replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');
  try{
    const mode=req.query.manageSite,b=req.body||{};
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Vary','Cookie');
    if(!['page','public','article','hit','admin','check'].includes(mode))fail(404,'مسیر معتبر نیست.');
    if(mode==='public'&&req.method==='GET'){
      const {posts,headline,note}=await read();
      return res.json({headline,note,posts:posts.filter(p=>p.published).map(({body,...p})=>p)});
    }
    if(mode==='article'&&req.method==='GET'){
      const id=req.query.post;
      const p=uuid.test(id)&&(await read()).posts.find(x=>x.id===id&&x.published&&!x.builtin);
      if(!p)return res.status(404).send('مقاله پیدا نشد.');
      res.setHeader('Content-Type','text/html; charset=utf-8');
      const title=escape(p.title);
      return res.send(`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | روند</title><link rel="canonical" href="https://ravandstudy.ir/mag/${id}"><meta name="description" content="${escape(p.summary)}"><link rel="stylesheet" href="/fonts/kalameh.css"><style>body{font:19px/2 Kalameh,sans-serif;max-width:740px;padding:5vw;margin:auto;color:#14264c;overflow-wrap:anywhere}a{color:#075adb}h1{line-height:1.55}article{white-space:pre-wrap}</style><body><a href="/articles">مجله روند</a> / ${escape(p.category)}<h1>${title}</h1><p>${escape(p.summary)}</p><article>${escape(p.body)}</article><p><a href="https://app.ravandstudy.ir/">ورود به روند</a></p><script defer src="/site-feed.js" data-page="post:${id}"></script></body></html>`);
    }
    if(mode!=='page'&&req.headers['sec-fetch-site']==='cross-site')fail(403,'دسترسی غیرمجاز');
    if(req.method==='POST'&&(!req.headers['content-type']?.startsWith('application/json')||
      (req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)))fail(403,'مبدأ نامعتبر است.');
    if(mode==='hit'&&req.method==='POST'){
      await count(clean(b.page,52,true));return res.json({ok:true});
    }
    if(!['page','admin','check'].includes(mode))fail(405,'روش نامعتبر است.');
    const actor=await getSession(req,'username');
    const allowed=actor?.username===owner && await getAccountType(actor.username)==='admin';
    if(mode==='page' && req.method==='GET')return require('./manage-page')(res,allowed);
    if(!allowed)fail(403,'با حساب مدیر اصلی در اپ وارد شو.');
    if(mode==='check')return res.json({ok:true});
    if(mode!=='admin')fail(405,'روش نامعتبر است.');
    if(req.method==='GET')return res.json(await dashboard());
    if(req.method!=='POST')fail(405,'روش نامعتبر است.');
    if(b.action==='role'){
      if(!['student','advisor'].includes(b.role)||!/^[-a-z0-9_.]{3,40}$/.test(b.username)||b.username===owner)fail(400,'حساب معتبر نیست.');
      const user=encodeURIComponent(b.username);
      if(!(await db('profiles?username=eq.'+user+'&select=username')).length)fail(404,'حساب پیدا نشد.');
      if(b.role==='student'&&(await getDataValue(b.username,'linked_students',[]))?.length)fail(409,'ابتدا دانش‌آموزان مشاور را جدا کن.');
      await db('app_data?on_conflict=username,key',{...write('POST',{username:b.username,key:'account_type',value:b.role,updated_at:new Date().toISOString()}),prefer:'resolution=merge-duplicates,return=minimal'});
    }else if(b.action==='withdraw'){
      if(!/^news_[a-f0-9-]{36}$/.test(b.id))fail(400,'شناسه معتبر نیست.');
      await db(base+'eq.'+b.id,{method:'DELETE'});
    }else await update(b);
    return res.json({ok:true});
  }catch(e){return res.status(e.status||500).json({error:e.status?e.message:'ارتباط با پایگاه داده انجام نشد.'})}
};
