const {chromium}=require(process.env.RAVAND_PLAYWRIGHT||'playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const origin='http://localhost:8796', owner='kiankaki';
const rows=new Map(),assets=new Map();
async function db(query,opt={}){
    const params=new URL(origin+'/'+query).searchParams;
    const key=params.get('key')?.slice(3);
    const row=rows.get(key);
    if(opt.method==='POST'){
        const data=JSON.parse(opt.body);rows.set(data.key,data);return [data];
    }
    if(opt.method){
        if(!row||params.get('value->>revision')!=='eq.'+row.value.revision)return [];
        if(opt.method==='DELETE')rows.delete(key);
        else Object.assign(row,JSON.parse(opt.body));
        return [row];
    }
    return params.get('key').startsWith('like.')?[...rows.values()]:row?[row]:[];
}
require.cache[require.resolve('../api/_supabase')]={exports:{db,crypto:require('node:crypto'),getSession:async req=>req.actor?{username:req.actor}:null,getAccountType:async u=>u===owner?'admin':'advisor'}};
require.cache[require.resolve('../lib/chat-files')]={exports:{
    async save(user,dir,id,file){assets.set(id,Buffer.from(file.data,'base64'));return {storagePath:id,type:file.type};},
    async read(file){return assets.get(file.storagePath);},
    async remove(user,paths){paths.forEach(p=>assets.delete(p));}
}};
const handler=require('../lib/showcase');
async function call(actor,query,body,range){
    const result={status:200};
    await handler({actor,query,method:body?'POST':'GET',body,headers:{range,'content-type':'application/json'}},{
        status(n){result.status=n;return this;},setHeader(k,v){if(k==='Content-Type')result.contentType=v;},
        json(data){result.json=data;},send(bytes){result.body=bytes;}
    });
    return result;
}
(async()=>{
    assert.equal((await call(null,{})).status,401);
    assert.equal((await call('advisor',{manage:'1'})).status,403);
    assert.equal((await call('student',{},{})).status,403);
    const browser=await chromium.launch({channel:process.env.RAVAND_BROWSER_CHANNEL||'chrome'});
    const errors=[];
    try{
        async function open(username,width){
            const page=await browser.newPage({viewport:{width,height:900},permissions:['clipboard-read','clipboard-write']});
            page.setDefaultTimeout(6000);
            page.on('pageerror',e=>errors.push(e.message));
            const files=[];
            await page.route('**/*',async r=>{
                const req=r.request(),url=new URL(req.url());
                if(url.origin!==origin)return r.abort();
                const user={username,name:username,accountType:username===owner?'admin':'student'};
                if(url.pathname==='/api/bootstrap')return r.fulfill({json:{user,data:{settings:{sound:false}}}});
                if(url.searchParams.has('showcase')){
                    const params=Object.fromEntries(url.searchParams);
                    if(params.id&&params.part) files.push([params.id,params.part]);
                    return r.fulfill(await call(username,params,req.postDataJSON()));
                }
                if(url.pathname.startsWith('/api/'))return r.fulfill({json:{ok:true,students:[],accountType:user.accountType,studying:10,rivals:4,items:[]}});
                const file=path.resolve(__dirname,'..','.'+(url.pathname==='/'?'/index.html':url.pathname));
                try{await fs.access(file);return await r.fulfill({path:file});}catch{return r.abort();}
            });
            await page.goto(origin,{waitUntil:'domcontentloaded'});
            await page.locator('#view-dashboard.active').waitFor();
            return {page,files};
        }
        const {page}=await open(owner,1440);
        await page.evaluate(()=>App.navigate('admin'));
        await page.locator('.platform-nav button').nth(1).click();
        const form=page.locator('.rv-admin form');
        const image={name:'test.png',mimeType:'image/png',buffer:await page.screenshot()};
        async function save(title,story){
            await form.locator('[name=title]').fill(title);
            if(story)await form.locator('[name=cover]').setInputFiles(image);
            await form.locator('[name=asset]').setInputFiles(image);
            await form.locator('[name=code]').fill('YALDA');
            if(title==='یک خبر تازه')await form.locator('[name=artwork]').check();
            await form.locator('[name=published]').check();
            await form.locator('button[type=submit]').click();
            await form.locator('[role=status]').filter({hasText:'منتشر'}).waitFor();
            await page.waitForFunction(()=>!document.querySelector('.rv-admin').inert);
        }
        await save('استوری امروز',true);
        for(const title of ['شب یلدا','یک خبر تازه']){
            await page.locator('.rv-admin aside .rv-add button').last().click();
            await save(title,false);
        }
        const items=(await call('student',{})).json.items;
        assert.equal(items.length,3);
        assert.ok(!JSON.stringify(items).includes('storagePath'));
        const id=items[0].id;
        for(const width of [375,1440]){
            const {page:p,files}=await open('alice',width);
            await p.locator('.rv-stories button').waitFor();
            await p.waitForFunction(()=>document.querySelector('.rv-stories img')?.naturalWidth>0);
            assert.equal(await p.locator('.ds-hero-heading').isVisible(),false);
            assert(await p.locator('.ds-live').isVisible());
            assert(await p.locator('.ds-actions').isVisible());
            assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
            assert.equal(files.some(([i,k])=>i===id&&k==='asset'),false);
            await p.locator('.rv-banner .rv-code').click();
            assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),'YALDA');
            assert.equal(await p.locator('.rv-banner .rv-arrows').count(),0);
            await p.locator('.rv-next').hover();
            await p.locator('.rv-next').click();
            assert.equal(await p.locator('.rv-artwork img').getAttribute('alt'),'یک خبر تازه');
            await p.mouse.move(1,1);
            await p.locator('.rv-slide:not(.rv-out) .rv-copy strong').waitFor({timeout:9500});
            assert.equal(await p.locator('.rv-slide:not(.rv-out) .rv-copy strong').textContent(),'شب یلدا');
            await p.locator('.rv-stories button').click();
            await p.waitForFunction(()=>document.querySelector('.rv-media img')?.naturalWidth>0);
            assert(files.some(([i,k])=>i===id&&k==='asset'));
            await p.keyboard.press('Escape');
            await p.close();
        }
        const original=items[0];
        assert.equal((await call(owner,{id},{...original,published:false})).status,200);
        assert.equal((await call('alice',{id})).status,404);
        assert.equal((await call(owner,{id},{...original,remove:true})).status,409);
        const draft=(await call(owner,{manage:'1'})).json.items.find(i=>i.id===id);
        assert.equal((await call(owner,{id},{...draft,remove:true})).status,200);
        assert.equal(assets.size,2);
        const sample=Buffer.from('000000186674797069736f6d0000000069736f6d6d703432','hex');
        const cover=[...assets.values()][0].toString('base64');
        const video=(await call(owner,{}, {title:'ویدیو',kind:'story',published:true,priority:0,asset:sample.toString('base64'),cover})).json.item;
        const chunk=await call('alice',{id:video.id},null,'bytes=2-7');
        assert.equal(chunk.status,206);
        assert.deepEqual(chunk.body,sample.subarray(2,8));
        assert.deepEqual(errors,[]);
        console.log('PASS editor, publish, privacy, mobile, desktop, lazy assets, coupon, slides, draft, deletion');
    }catch(error){console.error(errors);throw error;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
