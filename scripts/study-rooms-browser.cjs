// Set RAVAND_PLAYWRIGHT to the installed Playwright module path if it is not installed in the project.
const { chromium } = require(process.env.RAVAND_PLAYWRIGHT || 'playwright');
const { call } = require('./study-rooms-test.cjs');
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
        if (url.pathname==='/api/bootstrap') return route.fulfill({json:{user:{username,name:username,avatar:'avatar:2',accountType:'student'},data:{settings:{sound:false},schedule:structuredClone(schedule),...testData}}});
        if (url.pathname==='/api/community' && url.searchParams.has('rooms')) {
            const {action,...data}=route.request().postDataJSON();
            const result=await call(username,action,data);
            return route.fulfill({status:result.status,json:result.body});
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
const open = async page => {
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    await page.locator('#view-dashboard.active').waitFor();
    await page.locator('.ds-live').click();
    await page.locator('#view-study-rooms.active').waitFor();
};
const press = (page,id) => page.locator(`#view-study-rooms button[data-sr="${id}"]:visible`).first().click();

(async()=>{
    const browser=await chromium.launch({channel:process.env.RAVAND_BROWSER_CHANNEL || 'msedge'});
    try {
        const data = {};
        const a=await client(browser,'alice',{width:1440,height:930},data);
        await open(a.page);
        await press(a.page,'create');
        await a.page.locator('[name="name"]').fill('کتابخانه شب');
        await a.page.locator('[data-form="create"] button[type="submit"]').click();
        await press(a.page,'focus-view');
        await a.page.locator('.sr-session').waitFor();
        await press(a.page,'more');
        await press(a.page,'share');
        const url=await a.page.locator('#sr-link').inputValue();
        assert.match(url,/#room=.{36}\.[0-9a-f]{48}$/);
        await press(a.page,'dismiss');
        const [id,invite]=url.split('#room=')[1].split('.');
        assert.equal((await call('carol','join',{id,invite})).status,200);
        assert.equal((await call('carol','leave',{id})).status,200);
        const b=await client(browser,'bob',{width:375,height:667});
        await b.page.goto(url,{waitUntil:'domcontentloaded'});
        await b.page.locator('.ra-person').filter({hasText:'carol'}).getByText('آفلاین',{exact:true}).waitFor();
        assert.equal(await b.page.locator('.ra-person .is-online').count(),2);
        const deck=b.page.locator('.ra-deck');
        const styleForm=b.page.locator('[data-form="member-style"]');
        assert.equal(await deck.evaluate(el=>el.matches('.has-banner,.has-pattern')),false);
        await press(b.page,'member-settings');
        assert.equal(await styleForm.locator('input[type=checkbox]:checked').count(),0);
        const saveStyle=async()=>{
            await styleForm.locator('[type=submit]').click();
            await styleForm.waitFor({state:'hidden'});
        };
        const choice=id=>styleForm.locator('[data-choice="'+id+'"]');
        assert(await styleForm.locator('[value=today]').isChecked());
        await styleForm.locator('[value=week]').check();
        await choice('dusk').click();
        await styleForm.locator('[name=pattern]').check();
        await saveStyle();
        await b.page.locator('.ra-deck.has-banner.has-pattern').waitFor();
        const wallpaper=theme=>b.page.evaluate(value=>{
            document.documentElement.dataset.theme=value;
            return getComputedStyle(document.getElementById('view-study-rooms'),'::before').backgroundColor;
        },theme);
        assert.equal(await wallpaper('dark'),'rgb(255, 255, 255)');
        assert.equal(await wallpaper('light'),'rgb(36, 32, 56)');
        await press(b.page,'member-settings');
        assert.equal(await choice('dusk').getAttribute('aria-pressed'),'true');
        assert(await styleForm.locator('[value=week]').isChecked());
        await styleForm.locator('[value=seconds]').check();
        await choice('twilight').click();
        if(process.env.RAVAND_ARENA_PREVIEW){
            await b.page.waitForTimeout(300);
            await b.page.locator('.sr-dialog').screenshot({path:'../../outputs/room-style.png'});
        }
        await saveStyle();
        const scene=deck.locator('.ra-scene');
        assert.match(await scene.evaluate(el=>el.style.backgroundImage),/twilight.webp/);
        await press(b.page,'member-settings');
        assert(await styleForm.locator('[value=seconds]').isChecked());
        const upload=styleForm.locator('[type=file]');
        await upload.setInputFiles({name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('bad')});
        await styleForm.locator('[role=alert]').waitFor();
        await upload.setInputFiles('images/study-rooms/dusk.webp');
        await styleForm.locator('[data-choice=photo][aria-pressed=true]').waitFor();
        await styleForm.locator('[name=shade]').fill('60');
        await saveStyle();
        assert(await scene.evaluate(el=>el.style.backgroundImage.includes('data:image/')));
        await press(b.page,'member-settings');
        assert.equal(await styleForm.locator('[name=shade]').inputValue(),'60');
        await styleForm.locator('[data-remove]').click();
        await styleForm.locator('[type=color]').fill('#ffffff');
        await saveStyle();
        await b.page.locator('.ra-deck.has-pattern:not(.has-banner) .ra-light-bg').waitFor();
        await press(b.page,'member-settings');
        assert.equal(await styleForm.locator('[data-remove]').isVisible(),false);
        await styleForm.locator('[data-color]').first().click();
        await saveStyle();
        const find=deck.getByRole('searchbox');
        await find.fill('carol');
        assert.equal(await deck.locator('.ra-person:visible').count(),1);
        await find.fill('');
        await press(b.page,'online-only');
        assert.equal(await deck.locator('.ra-person:visible').count(),2);
        await press(b.page,'rank');
        assert.equal(await deck.locator('.ra-person:visible').count(),3);
        assert.equal(await deck.locator('.ra-person[data-online=false]:visible').count(),1);
        if(process.env.RAVAND_ARENA_PREVIEW){
            await b.page.setViewportSize({width:390,height:950});await b.page.waitForTimeout(450);
            await deck.screenshot({path:'../../outputs/arena-rank.png'});
        }
        await press(b.page,'seats');
        await press(b.page,'online-only');
        assert.equal(await deck.locator('.ra-person:visible').count(),3);
        if(process.env.RAVAND_ARENA_PREVIEW){
            await b.page.setViewportSize({width:390,height:900});
            await b.page.waitForTimeout(500);
            await deck.screenshot({path:'../../outputs/arena-phone.png'});
            await b.page.setViewportSize({width:320,height:740});
            assert(await deck.evaluate(el=>el.scrollWidth<=el.clientWidth));
            await b.page.setViewportSize({width:375,height:667});
        }
        if(process.env.RAVAND_ROSTER_SCREENSHOT) {
            await b.page.locator('.ra-people').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
            await b.page.locator('.ra-people').screenshot({path:process.env.RAVAND_ROSTER_SCREENSHOT});
        }
        await deck.locator('.ra-scene').click({position:{x:24,y:26}});
        await b.page.locator('.sr-session').waitFor();
        await press(a.page,'start');
        await a.page.getByText('در حال مطالعه',{exact:true}).first().waitFor();
        await b.page.locator('.sr-session').getByText('هم‌زمان با اتاق',{exact:true}).waitFor();
        const seconds=text=>text.replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).split(':').reduce((x,y)=>x*60+Number(y),0);
        assert(Math.abs(seconds(await a.page.locator('.sr-time').innerText())-seconds(await b.page.locator('.sr-time').innerText()))<=1);
        assert.equal(await b.page.locator('[data-sr="solo"]').count(),0);
        await press(b.page,'settings');
        assert.equal(await styleForm.count(),0);
        assert.equal(await b.page.locator('[data-form="prefs"]').count(),1);
        await press(b.page,'solo');
        await b.page.waitForFunction(()=>document.querySelector('[data-sr="solo"]').getAttribute('aria-pressed')==='true');
        await press(b.page,'dismiss');
        await b.page.getByRole('button',{name:'شروع تایمر من'}).waitFor();
        await press(b.page,'soloStart');
        await b.page.getByRole('button',{name:'مکث',exact:true}).waitFor();
        await press(b.page,'soloPause');
        await b.page.getByRole('button',{name:'ادامه',exact:true}).waitFor();
        assert((await a.page.locator('.sr-time').innerText()).startsWith('۳۹'));
        const toggle = (page,name) => page.locator(`.sr-stage button[data-sr="${name}"]`);
        const isOpen = async (page,name) => await toggle(page,name).getAttribute('aria-expanded')==='true';
        assert.equal(await a.page.locator('.sr-current-task').innerText(),'مطالعه آزاد');
        assert.equal(await isOpen(a.page,'members'),true);
        assert.equal(await b.page.locator('.sr-faces .sr-avatar:visible').count(),2);
        await press(a.page,'members');
        assert.equal(await isOpen(a.page,'members'),false);
        await press(a.page,'members');
        await a.page.locator('.sr-current-task').click();
        await press(a.page,'pick');
        await a.page.waitForFunction(()=>document.querySelector('.sr-current-task').title==='مرور ریاضی');
        assert.equal(await isOpen(a.page,'members'),true);
        await press(a.page,'settings');
        assert.equal(await a.page.locator('.sr-themes img').count(),4);
        await a.page.locator('input[value="rain"]').check();
        await a.page.locator('[name="tick"]').check();
        await a.page.locator('[data-form="prefs"] button[type="submit"]').click();
        await a.page.waitForFunction(()=>document.querySelector('#view-study-rooms').dataset.themeRoom==='rain');
        assert.equal(data.study_room_preferences.tick,true);
        if (!await isOpen(a.page,'members')) await press(a.page,'members');
        await press(b.page,'members');
        assert.equal(await isOpen(b.page,'members'),true);
        await b.page.locator('.sr-current-task').click();
        assert.equal(await isOpen(b.page,'members'),false);
        await b.page.keyboard.press('Escape');
        assert.equal(await b.page.locator('.sr-dialog').isVisible(),false);
        await press(b.page,'directory');
        await b.page.locator('#sr-directory').waitFor();
        await press(b.page,'close-directory');
        assert.equal(await b.page.locator('#sr-directory').isVisible(),false);
        const art = await b.page.locator('.sr-stage').evaluate(el=>getComputedStyle(el,'::before').backgroundImage);
        assert.match(art,/library-phone\.webp/);
        assert.equal(await b.page.evaluate(async src=>(await fetch(src)).ok,art.slice(5,-2)),true);
        const firstFold = await b.page.evaluate(()=>{
            const button = document.querySelector('.sr-current-task').getBoundingClientRect();
            const nav = document.querySelector('.studio-mobile-nav').getBoundingClientRect();
            return button.bottom <= Math.min(innerHeight, nav.height ? nav.top : innerHeight);
        });
        assert.equal(firstFold,true,'phone drawer controls fit above site navigation');
        if (process.env.RAVAND_ROOM_MOBILE_SCREENSHOT) await b.page.screenshot({path:process.env.RAVAND_ROOM_MOBILE_SCREENSHOT});
        await b.page.evaluate(()=>{ document.getElementById('view-study-rooms').requestFullscreen=undefined; });
        await press(b.page,'fullscreen');
        assert.equal(await b.page.locator('[data-sr="fullscreen"]').getAttribute('aria-pressed'),'true');
        await b.page.keyboard.press('Escape');
        assert.equal(await b.page.locator('[data-sr="fullscreen"]').getAttribute('aria-pressed'),'false');
        assert.equal(await b.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        await b.page.setViewportSize({width:667,height:375});
        await press(b.page,'members');
        assert.equal(await isOpen(b.page,'members'),true);
        await b.page.keyboard.press('Escape');
        assert.equal(await b.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
        assert.deepEqual([...a.errors,...b.errors],[]);
        if (process.env.RAVAND_ROOM_SCREENSHOT) await a.page.locator('#view-study-rooms').screenshot({path:process.env.RAVAND_ROOM_SCREENSHOT});
        console.log('PASS: shared and personal timers, task selection, desktop and mobile drawers, portrait artwork, landscape, fullscreen fallback');
    } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
