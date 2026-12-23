// Set RAVAND_PLAYWRIGHT to the installed Playwright module path if it is not installed in the project.
const { chromium } = require(process.env.RAVAND_PLAYWRIGHT || 'playwright');
const api=require('../api/_supabase');
const rows=new Map();
const key=(u,k)=>u+'/'+k;
const get=(u,k,d)=>rows.get(key(u,k))??d;
const mocks={
    getSession:req=>({username:req.name}),
    getAccountType:u=>u==='coach'?'advisor':'student',
    getLinkedStudents:u=>get(u,'linked_students',[]),
    findStudentAdvisor:u=>get('coach','linked_students',[]).includes(u)?{username:'coach'}:null,
    getDataValue:get,
    db:(path,opts)=>{
        if(!opts&&path.includes('key=like.im_coach_invite_')){
            const u=new URL('https://local/'+path).searchParams.get('username').slice(3);
            return [...rows].filter(([k])=>k.startsWith(u+'/im_coach_invite_')).map(([,value])=>({value}));
        }
        if(!opts&&path.startsWith('profiles?username=eq.bob&'))return [{username:'bob'}];
        if(!opts)return path.startsWith('profiles?username=eq.parent&')?[{username:'parent'}]:[];
        if(opts.method==='DELETE'){
            const q=new URL('https://local/'+path).searchParams;
            rows.delete(q.get('username').slice(3)+'/'+q.get('key').slice(3));
            return [];
        }
        const row=JSON.parse(opts.body);
        if(Array.isArray(row)){
            for(const r of row)rows.set(key(r.username,r.key),r.value);
            return row;
        }
        const params=new URL('https://local/'+path).searchParams;
        const id=key(row.username||params.get('username').slice(3),row.key||params.get('key').slice(3));
        if(opts.method==='PATCH'&&params.get('value->>revision')!=='eq.'+rows.get(id).revision)return [];
        rows.set(id,structuredClone(row.value));
        return [row];
    }
};
const original={...api};
Object.assign(api,mocks);
const handler=require('../lib/coaching');
const management=require('../api/admin-students');
Object.assign(api,original);

const { readFile } = require('node:fs/promises');
const path = require('node:path');
const assert = require('node:assert/strict');
const origin = 'http://localhost:8796';
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const schedule = Array.from({length:7},()=>({tasks:[{id:'math',subject:'مرور ریاضی',durationMinutes:25,status:'pending'}]}));

async function client(browser, username, viewport, testData = {}) {
    const phone = viewport.width <= 720;
    const context=await browser.newContext({viewport,hasTouch:phone,isMobile:phone,reducedMotion:phone?'reduce':'no-preference'});
    const page=await context.newPage(), errors=[];
    page.setDefaultTimeout(8000);
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',async route=>{
        const url=new URL(route.request().url());
        if (url.origin!==origin) return route.abort();
        if (url.pathname==='/api/bootstrap') return route.fulfill({json:{user:{username,name:username,avatar:'avatar:2',accountType:username==='coach'?'advisor':'student'},data:{settings:{sound:false},schedule:structuredClone(schedule),...testData}}});
        if(url.pathname==='/api/admin-students'){
            let status,json;
            await (url.searchParams.has('coaching')?handler:management)({name:username,headers:route.request().headers(),method:route.request().method(),query:Object.fromEntries(url.searchParams),body:route.request().postDataJSON()},
                {setHeader(){},status(code){status=code;return this},json(value){json=value}});
            return route.fulfill({status,json});
        }
        if (url.pathname==='/api/data') {
            const {key,value}=route.request().postDataJSON(); testData[key]=value;
            return route.fulfill({json:{ok:true}});
        }
        if (url.pathname.startsWith('/api/')) return route.fulfill({json:{ok:true,items:[]}});
        const file=path.resolve(__dirname,'..','.'+(url.pathname==='/'?'/index.html':url.pathname));
        try { return route.fulfill({body:await readFile(file),contentType:mime[path.extname(file)] || 'application/octet-stream'}); }
        catch { return route.fulfill({status:404}); }
    });
    return {context,page,errors};
}
(async()=>{
    rows.set('coach/linked_students',['alice']);
    const browser=await chromium.launch({channel:process.env.RAVAND_BROWSER_CHANNEL||'chrome'});
    try{
        async function open(username,width){
            const {page,errors}=await client(browser,username,{width,height:850});
            await page.goto(origin,{waitUntil:'domcontentloaded'});
            await page.locator(username==='coach'?'#view-coaching.active':'#view-dashboard.active').waitFor();
            if(username==='coach'){
                assert.equal(await page.locator('#nav-admin').isVisible(),false);
                await page.locator('#view-coaching [data-do=invite]').click();
                await page.locator('.cw-manage input').waitFor();
            }else{
                await page.locator('.cw-entry [data-do=session]').click();
                const booking=page.locator('form[data-action=booking]');
                await booking.locator('[name=title]').fill('مشاوره درسی');
                const future=new Date(Date.now()+2*86400000).toISOString().slice(0,16);
                await booking.locator('[name=start]').fill(future);
                await booking.locator('button').click();
                await page.locator('#view-coaching article').filter({hasText:'مشاوره درسی'}).waitFor();
            }
            const view=page.locator('#view-coaching');
            await view.locator('[data-ref="invoice"]').click();
            assert.deepEqual(errors,[]);
            return view;
        }
        const coach=await open('coach',1400);
        await coach.locator('[data-do=invite]').click();
        await coach.locator('.cw-manage input').fill('@bob');
        await coach.locator('.cw-manage button').click();
        await coach.locator('.cw-manage small').filter({hasText:'bob'}).waitFor();
        const invited=await client(browser,'bob',{width:360,height:800});
        await invited.page.goto(origin);
        await invited.page.locator('.cw-entry button').filter({hasText:'پذیرش'}).click();
        await invited.page.locator('[data-do=accept]').click();
        await invited.page.locator('.cw-short [data-ref=planner]').click();
        await invited.page.locator('.cp-week').waitFor();
        assert.deepEqual(invited.errors,[]);
        await invited.context.close();
        console.log('PASS advisor invitation and first mobile student connection');
        await coach.locator('[name=title]').fill('ماه اول');
        await coach.locator('[name=amount]').fill('300000');
        await coach.locator('[name=days]').fill('30');
        await coach.locator('form[data-action=invoice] [type=submit]').click();
        await coach.locator('article').filter({hasText:'ماه اول'}).waitFor();
        await coach.locator('[data-ref="analysis"]').click();
        await coach.locator('[data-ref="trend"]').click();
        await coach.getByText(/برای تحلیل، ابتدا/).waitFor();
        await coach.locator('[data-ref="invoice"]').click();
        const student=await open('alice',375);
        await student.locator('[data-do=pay]').click();
        await student.getByText(/پرداخت آزمایشی ثبت شد/).waitFor();
        await coach.locator('[data-do=reload]').click();
        await coach.getByText(/پرداخت آزمایشی ثبت شد/).waitFor();
        await coach.locator('nav [data-ref=session]').click();
        await coach.locator('[data-do=confirm]').first().click();
        await coach.getByText('تأیید شده',{exact:true}).waitFor();
        await coach.locator('nav [data-ref=planner]').click();
        await coach.locator('.cp-editor [name=subject]').fill('فیزیک');
        await coach.locator('.cp-editor [name=tests]').fill('15');
        await coach.locator('.cp-editor [type=submit]').click();
        await coach.locator('.cp-new').dragTo(coach.locator('[data-day="2"]'));
        await coach.locator('[data-day="2"] .cp-new').waitFor();
        coach.page().on('dialog',d=>d.accept('الگوی من'));
        await coach.locator('[data-plan=save]').click();
        await coach.locator('[data-plan=load]').waitFor();
        await coach.locator('[data-plan=publish]').click();
        await coach.locator('.cw-plan [role=status]').filter({hasText:'منتشر شد'}).waitFor();
        await student.locator('[data-ref=planner]').click();
        await student.locator('[data-day="2"] .cp-old').filter({hasText:'فیزیک'}).waitFor();
        assert.equal(await student.locator('[data-plan=publish]').count(),0);
        console.log('PASS weekly planner, drag, template, publish, student view');
        for(const view of [student,coach])assert(await view.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        for(const [name,view] of [['desktop',coach],['mobile',student]]){
            await view.locator('[data-ref=home]').click();
            await view.locator('.cw-metrics article').first().waitFor();
            if(process.env.COACH_SCREENSHOTS){
                await view.page().waitForTimeout(500);
                await view.page().screenshot({path:process.env.COACH_SCREENSHOTS+'/'+name+'.png'});
            }
        }
        await coach.locator('[data-ref=exam]').click();
        for(const [name,value] of Object.entries({title:'فیزیک',total:'30',correct:'20',wrong:'3',score:'5500',target:'6000'}))
            await coach.locator('form[data-action=exam] [name='+name+']').fill(value);
        await coach.locator('form[data-action=exam] [name=taskId]').selectOption({index:1});
        await coach.locator('form[data-action=exam] [type=submit]').click();
        await coach.locator('[data-do=remedy]').first().click();
        await coach.locator('.cp-editor [name=subject]').waitFor();
        assert.equal(await coach.locator('.cp-editor [name=subject]').inputValue(),'مرور فیزیک');
        console.log('PASS coaching desktop and mobile simulated payment');
    }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
