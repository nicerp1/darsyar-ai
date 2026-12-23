// Set RAVAND_PLAYWRIGHT to the installed Playwright module path if it is not installed in the project.
const { chromium } = require(process.env.RAVAND_PLAYWRIGHT || 'playwright');
const api=require('../api/_supabase');
const rows=new Map();
const key=(u,k)=>u+'/'+k;
const get=(u,k,d)=>rows.get(key(u,k))??d;
const people=['alice','sara','sina','mahsa'].map((username,i)=>({username,name:['مهسا رضایی','سارا احمدی','سینا حسینی','نگین محمدی'][i],grade:['دوازدهم تجربی','یازدهم ریاضی','دهم انسانی','دوازدهم ریاضی'][i],avatar:'avatar:'+(i+1)}));
const mocks={
    getSession:req=>({username:req.name}),
    getAccountType:u=>u==='coach'?'advisor':'student',
    getLinkedStudents:u=>get(u,'linked_students',[]),
    findStudentAdvisor:u=>get('coach','linked_students',[]).includes(u)?{username:'coach'}:null,
    getDataValue:get,
    db:(path,opts)=>{
        if(!opts&&path.includes('key=eq.schedule&select=value,updated_at')){
            const value=rows.get('alice/schedule');
            return value?[{value:structuredClone(value),updated_at:'2026-01-01'}]:[];
        }
        if(!opts&&path.startsWith('profiles?username=in.'))return people;
        if(!opts&&path.startsWith('app_data?username=in.')){
            return people.flatMap(({username},idx)=>{
            const times=[[2,4,3,6,2,4,3],[2,1,0,2,0,0,0],[0,2,1,2,3,4,2],[0,0,3,4,1,2,3]][idx];
            const at=Date.now()-60000*(15+idx*22);
            const base=[{username,key:'im_coach_log_coach',value:{events:[{title:['بررسی تست‌های زیست','رفع اشکال ریاضی','جمع‌بندی فصل اول','برنامهٔ فردا'][idx],at,type:['feedback','exam','session','booking'][idx],start:idx>1?Date.now()+idx*3600000:undefined}]}},
                {username,key:'schedule',value:Array.from({length:7},(_,d)=>({tasks:[{subject:'درس',durationMinutes:60,status:d<[5,1,7,3][idx]?'completed':'pending'}]}))}];
            if(!idx)base.push({username,key:'im_coach_live',value:{advisor:'coach',at}},{username,key:'im_coach_pulse',value:{advisor:'coach',at:Date.now(),start:at,end:Date.now()+60000,status:'focus',subject:'زیست‌شناسی'}});
            const data=times.map((hours,i)=>({hours,date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(Date.now()-(6-i)*86400000)}));
            return base.concat({username,key:'study_history',value:data});
        });

        }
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
        if(opts.method==='PATCH'&&!id.endsWith('/schedule')&&params.get('value->>revision')!=='eq.'+rows.get(id).revision)return [];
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
    page.setDefaultTimeout(20000);
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
    await page.route('**/*',async route=>{
        const url=new URL(route.request().url());
        if (url.origin!==origin) return route.abort();
        if (url.pathname==='/api/bootstrap') return route.fulfill({json:{user:{username,name:username==='coach'?'کیان کاکی':username,avatar:'avatar:2',accountType:username==='coach'?'advisor':'student'},data:{settings:{sound:false},schedule:structuredClone(schedule),...testData}}});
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
    rows.set('coach/linked_students',people.map(p=>p.username));
    const browser=await chromium.launch({channel:process.env.RAVAND_BROWSER_CHANNEL||'chrome'});
    try{
        async function open(username,width){
            const {page,errors}=await client(browser,username,{width,height:850});
            let resume;
            const pending=new Promise(resolve=>resume=resolve);
            await page.route('**/api/bootstrap*',async route=>{await pending;await route.fallback()});
            await page.goto(origin,{waitUntil:'domcontentloaded'});
            await page.locator('#rv-boot img').waitFor();
            await page.locator('#rv-boot img').evaluate(img=>img.decode());
            resume();
            await page.locator('#rv-boot').waitFor({state:'detached'});
            await page.locator(username==='coach'?'#rv-coach-workspace .rvcoach-kpis':'#view-dashboard.active').waitFor();
            if(username==='coach'){
                assert.equal(await page.locator('#nav-admin').isVisible(),false);
                await page.addStyleTag({content:'.ad-body,.ad-card,#adv {display:none!important}'});
                await page.locator('#rv-coach-workspace .rvcoach-kpis').waitFor();
                if(process.env.COACH_SCREENSHOTS){
                    for(const w of [1600,390,820,1400]){
                        await page.setViewportSize({width:w,height:w===1600?940:850});
                        await page.waitForTimeout(1200);
                        assert(await page.locator('.content-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
                        await page.screenshot({path:process.env.COACH_SCREENSHOTS+'/desk'+w+'.png'});
                    }
                }
                const hub=page.locator('#rv-coach-workspace');
                assert(await page.locator('#sidebar').isVisible());
                assert(await page.locator('.top-header').isVisible());
                await hub.locator('[data-act=builder]').click();
                await hub.locator('.rvcoach-builder [data-act=main]').click();
                await hub.locator('[data-act=updates]').click();
                await hub.locator('.rvcoach-body [data-act=main]').click();
                await hub.locator('.rvcoach-agenda').click();
                await page.locator('#sidebar [data-advisor-route=main]').click();
                await hub.locator('[data-filter=span]').selectOption('30');
                assert.equal(await hub.locator('.rvcoach-rank').count(),4);
                await hub.locator('.rvcoach-search input').fill('سینا');
                await hub.locator('.rvcoach-search .rvcoach-row').click();
                await page.locator('#view-coaching header h2').filter({hasText:'سینا'}).waitFor();
                await page.locator('#sidebar [data-advisor-route=main]').click();
                await hub.locator('[data-filter=range]').selectOption('30');
                assert.equal(await hub.locator('.rvcoach-plot circle').count(),60);
                await hub.locator('[data-filter=mode]').selectOption('plan');
                assert.equal(await hub.locator('.rvcoach-plot circle').count(),14);
                await page.locator('#sidebar [data-advisor-route=students]').click();
                await hub.locator('#rvcoach-find').fill('zzzz');
                assert.equal(await hub.locator('.rvcoach-person').count(),0);
                await hub.locator('#rvcoach-find').fill('مهسا');
                assert.equal(await hub.locator('.rvcoach-person').count(),1);
                await page.locator('#sidebar [data-advisor-route=stats]').click();
                await hub.locator('[data-filter=target]').selectOption('alice');
                await page.emulateMedia({media:'print'});
                assert(!await page.locator('#sidebar').isVisible());
                assert(await hub.locator('.rvcoach-extra').isVisible());
                await page.emulateMedia({media:'screen'});
                await page.locator('#sidebar [data-advisor-route=tasks]').click();
                await hub.locator('[data-act=new]').click();
                await hub.locator('[name=title]').fill('پیگیری آزمون');
                await hub.locator('[name=due]').fill(new Date(Date.now()+86400000).toISOString().slice(0,16));
                await hub.locator('dialog .rvcoach-primary').click();
                await hub.locator('[data-act=toggle]').click();
                await hub.locator('.rvcoach-rem.done').waitFor();
                await page.locator('#sidebar [data-advisor-route=main]').click();
                await page.locator('#rv-coach-workspace .rvcoach-tiles [data-act=invite]').click();
                console.log('PASS consultant charts, directory, private reminders');
                await page.locator('.cw-manage input').waitFor();
            }else{
                assert.equal(await page.locator('.cw-entry').count(),0); await page.locator('#nav-coaching').evaluate(el=>el.click()); await page.locator('.cw-short [data-ref=session]').click();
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
        await invited.page.locator('#view-dashboard.active').waitFor(); await invited.page.locator('#nav-coaching').evaluate(el=>el.click());
        await invited.page.locator('[data-do=accept]').click();
        await invited.page.locator('.cw-short [data-ref=planner]').click();
        await invited.page.locator('.cp-week').waitFor();
        assert.deepEqual(invited.errors,[]);
        await invited.context.close();
        console.log('PASS advisor invitation and first mobile student connection');
        await coach.locator('.cw-bar select').first().selectOption('alice');
        await coach.locator('header h2').filter({hasText:'مهسا'}).waitFor();
        await coach.locator('[name=title]').fill('ماه اول');
        await coach.locator('[name=amount]').fill('300000');
        await coach.locator('[name=days]').fill('30');
        await coach.locator('form[data-action=invoice] [type=submit]').click();
        await coach.locator('article').filter({hasText:'ماه اول'}).waitFor();
        await coach.locator('[data-ref="analysis"]').click();
        await coach.locator('[data-ref="trend"]').click();
        await coach.getByText(/پاسخ دریافت نشد/).waitFor();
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
        await coach.locator('[data-plan=published]').first().click();
        await coach.locator('.cp-dialog [name=durationMinutes]').fill('85');
        await coach.locator('.cp-dialog [type=submit]').click();
        await coach.locator('.cp-old').filter({hasText:'۸۵'}).waitFor();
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
