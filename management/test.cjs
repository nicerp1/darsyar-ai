const assert=require('node:assert/strict'),fs=require('fs');
const {chromium}=require(process.env.USERPROFILE+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const db=require('../api/_supabase');
let cms,actor='kiankaki';
const now=Date.now();
let hits=Array.from({length:7},(_,i)=>['site:index','app:dashboard'].map((page,j)=>({key:'im_hits_'+new Date(now+12600000-(6-i)*86400000).toISOString().slice(0,10)+'_'+page,value:{page,n:[30,58,43,60,55,79,91][i]+(j?i*4+21:0)}}))).flat();
Object.assign(db,{
 getAccountType:async u=>u==='kiankaki'?'admin':'student',
 getSession:async()=>actor?{username:actor}:null,
 getDataValue:async(u,k,f)=>cms?structuredClone(cms):f,
 db:async(path,o={})=>{
   if(o.method){const row=JSON.parse(o.body||'null');if(row?.value?.posts)cms=row.value;return [row]}
   if(path.startsWith('profiles'))return Array.from({length:26},(_,i)=>({username:'user'+i,name:'حساب آزمایشی',registered_at:new Date().toISOString()}));
   if(path.includes('im_hits'))return hits;
   return [];
 }
});
const handler=require('../lib/site-management');
async function call(mode,body,post){
 const res={statusCode:200,status(c){this.statusCode=c;return this},setHeader(){},json(v){this.result=v},send(v){this.result=v}};
 await handler({query:{manageSite:mode,post},method:body?'POST':'GET',headers:{'content-type':'application/json'},body},res);
 return res;
}
(async()=>{
actor=null;
assert.equal((await call('page')).statusCode,403);
assert.ok(!(await call('page')).result.includes('Panel.js'));
assert.equal((await call('admin')).statusCode,403);
actor='advisor';assert.equal((await call('page')).statusCode,403);
actor='student';assert.equal((await call('check')).statusCode,403);assert.equal((await call('admin',{action:'role'})).statusCode,403);
actor='kiankaki';
assert.ok((await call('page')).result.includes('Panel.js'));
assert.equal((await call('check')).statusCode,200);
assert.equal((await call('hit',{page:'bad'})).statusCode,400);
const article={action:'post',title:'آزمون',summary:'شرح',body:'<script>bad()</script>',published:false,category:require('../lib/catalog.json').posts[0].category,revision:'0'};
assert.equal((await call('admin',article)).statusCode,200);
assert.equal((await call('admin',article)).statusCode,409);
assert.equal((await call('public')).result.posts.length,14);
const id=cms.posts[0].id;
assert.equal((await call('article',null,id)).statusCode,404);
await call('admin',{...article,id,published:true,revision:cms.revision});
assert.ok((await call('article',null,id)).result.includes('&lt;script&gt;'));
cms=null;
console.log('server checks OK');
const browser=await chromium.launch({channel:'chrome'});
try{
const p=await browser.newPage();p.setDefaultTimeout(5000);
p.on('pageerror',e=>console.log(e.message));
const origin='https://app.test';
await p.route('**/*',async r=>{
 const req=r.request(),url=new URL(req.url()),path=url.pathname;
 if(url.origin!==origin)return r.abort();
 if(path==='/manage/index.html')return r.fulfill({contentType:'text/html; charset=utf-8',body:(await call('page')).result});
 if(path.startsWith('/api/')){
  if(url.searchParams.has('showcase'))return r.fulfill({json:{items:['برنامه‌ریزی','اتاق گروهی','مرور درس'].map((title,i)=>({kind:'story',id:String(i),title,published:true}))}});
  const res=await call(url.searchParams.get('manageSite'),req.postDataJSON());
  return r.fulfill({status:res.statusCode,json:res.result});
 }
 if(path.startsWith('/fonts/')||path.startsWith('/manage/'))return r.fulfill({path:'.'+path});
 return r.abort()
});
const click=name=>p.getByRole('button',{name,exact:true}).click();
for(const width of [1380,390]){
 await p.setViewportSize({width,height:930});
 await p.goto(origin+'/manage/index.html');
 await p.getByText('روند بازدید').waitFor();
 await p.locator('.cb-bars').waitFor();
 await p.waitForTimeout(2700);
 console.log('width',width,await p.evaluate(()=>[document.body.scrollWidth,document.querySelectorAll('.rv-glass').length]));
 await p.screenshot({path:'../../outputs/corbel'+width+'.png',fullPage:true});
 assert.equal(await p.evaluate(()=>document.body.scrollWidth),width);
 await click('۳۰ روز');assert.equal(await p.locator('.cb-bars button').count(),30);
 await click('اپ');await click('لندینگ');await click('همه');
 const [download]=await Promise.all([p.waitForEvent('download'),click('خروجی CSV')]);
 assert.ok(fs.readFileSync(await download.path(),'utf8').includes('عضو جدید'));
 await click('تنظیمات نمایش');await click('پاستلی');
 await p.locator('input[type=number]').fill('2400');await click('بستن');
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('rv-management-display')).goal),2400);
 await click('تغییر حالت رنگ');
 assert.equal(await p.locator('.rv-cb').getAttribute('data-theme'),'light');
 await p.waitForTimeout(600);
 await p.screenshot({path:'../../outputs/light'+width+'.png',fullPage:true});
 await click('تغییر حالت رنگ');await click('تنظیمات نمایش');await click('اقیانوس');await click('بستن');
 if(width===390)await click('منوی مدیریت');
 await click(width===390?'دسته‌بندی‌ها':'رفتن به دسته‌بندی‌ها');await click('دسته جدید');
 await p.locator('dialog[open] input').fill('درس '+width);
 await click('ذخیره تغییرات');await p.getByText('درس '+width,{exact:true}).waitFor();
 await p.keyboard.press('Control+k');await p.locator('dialog[open] input').fill('درس '+width);
 await p.locator('dialog[open]').getByText('درس '+width,{exact:true}).click();await p.keyboard.press('Escape');
 await p.locator('dialog[open]').waitFor({state:'hidden'});
 if(width===390)await click('منوی مدیریت');
 await click('مقالات');await click('مقاله جدید');
 const popup=p.locator('dialog[open]');
 await popup.locator('input').fill('راهنما '+width);
 await popup.locator('textarea').first().fill('خلاصه مقاله');
 await popup.locator('textarea').last().fill('محتوا');
 await click('نمایش در مجله · خیر');await click('ذخیره تغییرات');
 await p.getByText('راهنما '+width,{exact:true}).waitFor();
 assert.equal((await call('public')).result.posts[0].title,'راهنما '+width);
 console.log('UI OK',width)
}
}finally{await browser.close()}
})()