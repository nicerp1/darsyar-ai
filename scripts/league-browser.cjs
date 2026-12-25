// Set RAVAND_PLAYWRIGHT to the installed Playwright module path if it is not installed in the project.
const { chromium } = require(process.env.RAVAND_PLAYWRIGHT || 'playwright');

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
        if (url.pathname==='/api/bootstrap') return route.fulfill({json:{user:{username,name:'کیان',level:3,xp:900,avatar:'avatar:2',accountType:'student'},data:{settings:{sound:false},schedule:structuredClone(schedule),...testData}}});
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
const names=['نگار احمدی','پارسا رضایی','نازنین مرادی','سینا کاویانی','کیان','زهرا موسوی','آریا صادقی','نسترن دانش‌آموز پایه دوازدهم'];
const leaderboard=names.map((name,i)=>({name,username:'student'+i,avatar:'avatar:'+(i%6+1),level:3,xp:900,rank:i+1,seasonPoints:1255-i*96,isFriend:i===1,isMe:i===4}));
leaderboard[0].username='';
const model={leaderboard,profile:leaderboard[4],friends:[leaderboard[1]],requests:[leaderboard[6]],settings:{leagueVisible:true,showGrade:true}};
(async()=>{
 const browser=await chromium.launch({channel:process.env.RAVAND_BROWSER_CHANNEL||'chrome'});
 try{
 for(const width of [1440,390,320]){
 const {page,context,errors}=await client(browser,'student4',{width,height:960});
 page.on('pageerror',e=>console.error(e.message));
 await page.route('**/api/social**',r=>r.fulfill({json:model}));
 await page.goto(origin,{waitUntil:'domcontentloaded'});
 await page.locator('#view-dashboard.active').waitFor();
 await page.evaluate(w=>{App.navigate('gamification');document.documentElement.dataset.theme=w===1440?'dark':'light'},width);
 await page.locator('.lg-line').first().waitFor();
 await page.waitForTimeout(600);
 const ui=page.locator('#lgx');
 console.log(width,await ui.evaluate(el=>[el.clientWidth,el.scrollWidth]));
 if(process.env.LEAGUE_PREVIEW){await page.setViewportSize({width,height:1650}); await ui.screenshot({style:'body *:not(:has(#lgx)):not(#lgx):not(#lgx *){visibility:hidden!important}',path:'../../outputs/league'+width+'.png'}); await page.setViewportSize({width,height:960});}
 assert(await ui.evaluate(el=>el.clientWidth>=el.scrollWidth));
 await page.locator('#lg-search').fill('نگار');
 assert.equal(await page.locator('.lg-line').count(),1);
 assert.equal(await page.locator('.lg-line [data-profile]').count(),0);
 assert.equal(await page.locator('.lg-line .lg-face svg').count(),1);
 await page.locator('[data-act=mine]').click();
 await page.locator('[data-scope=friends]').click();
 assert.equal(await page.locator('.lg-line').count(),2);
 await page.locator('button[data-tab=friends]').click();
 await page.locator('#lgx-user').waitFor();
 assert(await ui.evaluate(el=>el.clientWidth>=el.scrollWidth));
 const request=page.waitForRequest(r=>r.url().includes('/api/social')&&r.method()==='POST');
 await page.locator('#lgx-user').fill('@example');
 await page.locator('#lgx-add button').click();
 assert.equal((await request).postDataJSON().username,'example');
 await page.locator('button[data-tab=settings]').click();
 assert(await ui.evaluate(el=>el.clientWidth>=el.scrollWidth));
 await page.locator('#lgx-grade').waitFor();
 assert.equal(await page.locator('#lgx-visible').isChecked(),true);
 await page.locator('#lgx-visible').uncheck();
 await page.locator('#lgx-bio').fill('آزمون');
 const saved=page.waitForRequest(r=>r.url().includes('/api/social')&&r.method()==='POST');
 await page.locator('[data-act=save]').click();
 assert.equal((await saved).postDataJSON().leagueVisible,false);
 assert.equal((await saved).postDataJSON().bio,'آزمون');
 await page.locator('[data-act=save]:enabled').waitFor();
 await page.locator('button[data-tab=league]').click();
 await page.locator('[data-act=study]:visible').first().click();
 await page.locator('#view-study-rooms.active').waitFor();
 assert.deepEqual(errors,[]);
 await context.close();
 }
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
