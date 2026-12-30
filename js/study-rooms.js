/* Study rooms: shared server clock, with a per-member timer and a private plan. */
const StudyRooms = (() => {
    const themes = { library: 'کتابخانه شب', rain: 'پنجره بارانی', cafe: 'کافه دنج', forest: 'کلبه جنگلی' };
    const labels = { idle: 'آماده برای شروع', focus: 'در حال مطالعه', break: 'در حال استراحت', paused: 'متوقف' };
    const reactions = { ready: 'آماده‌ام', nice: 'آفرین', wave: 'سلام' };
    const defaults = { theme: 'room', tick: false, volume: 35, chime: true, contrast: false, minimal: false, directory: true, focus: 40, rest: 10 };
    function readPrefs() {
        const saved = Storage.get('study_room_preferences', {}) || {};
        const bounded = (key,min,max) => Number.isInteger(saved[key]) && saved[key]>=min && saved[key]<=max ? saved[key] : defaults[key];
        return { ...defaults, theme:Object.hasOwn(themes,saved.theme) ? saved.theme : 'room', tick:saved.tick===true, volume:bounded('volume',0,100), chime:saved.chime!==false,
            contrast:saved.contrast===true, minimal:saved.minimal===true, directory:saved.directory!==false, focus:bounded('focus',5,120), rest:bounded('rest',1,30) };
    }
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
    const digits = v => String(v).replace(/[0-9]/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
    const extra = {
        cup:'<path d="M6 4h12v5a6 6 0 0 1-12 0zM6 6H2q0 6 5 6m11-6h4q0 6-5 6m-5 3v5m-4 0h8"/>',
        exitRoom:'<path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m5-13 5 5-5 5m5-5H9"/>',
        find:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
        enlarge:'<path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6"/>',
        roomChat:'<path d="M21 11.5a9 9 0 0 1-13 8L3 21l1.5-5A9 9 0 1 1 21 11.5Z"/><path d="M8 10h8m-8 4h5"/>',
        roomSend:'<path d="M3 12 21 3l-5 18-5-7-8-2Zm8 2L21 3"/>',
        roomClose:'<path d="m6 6 12 12M6 18 18 6"/>',
        settings: '<circle cx="12" cy="12" r="3"/><path d="M20 12a8 8 0 0 0-.3-2l1.3-1.3-2-3.4-1.8.5a8 8 0 0 0-3.4-2L13.3 2h-2.6l-.5 1.8a8 8 0 0 0-3.4 2L5 5.3 3 8.7 4.3 10a8 8 0 0 0 0 4L3 15.3l2 3.4 1.8-.5a8 8 0 0 0 3.4 2l.5 1.8h2.6l.5-1.8a8 8 0 0 0 3.4-2l1.8.5 2-3.4-1.3-1.3a8 8 0 0 0 .3-2Z"/>',
        lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',
        globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
        panel:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16m7-11-3 3 3 3"/>',
        link:'<path d="M9 15l6-6M8 16l-1 1a3 3 0 0 1-4-4l5-5a3 3 0 0 1 4 0m0 8a3 3 0 0 0 4 0l5-5a3 3 0 0 0-4-4l-1 1"/>',
        more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
        chevron:'<path d="m7 10 5 5 5-5"/>'
    };
    const ico = n => extra[n] ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${extra[n]}</svg>` : WebStudio.icon(n);
    const button = (action, label, glyph, cls='') => `<button type="button" class="sr-btn ${cls}" data-sr="${action}">${glyph ? ico(glyph) : ''}<span>${label}</span></button>`;
    const iconButton = (action, label, glyph, attributes = '') => `<button type="button" class="sr-btn sr-icon" data-sr="${action}" aria-label="${label}" title="${label}" ${attributes}>${ico(glyph)}</button>`;
    const drawer = (action, label, glyph, content) => `<aside class="sr-drawer sr-${action}" aria-label="${label}">
        <button type="button" class="sr-btn sr-drawer-tab" data-sr="${action}" aria-label="${label}" aria-controls="sr-${action}" aria-expanded="false" title="${label}">
            ${ico(glyph)}<span>${label}</span>${action === 'members' ? '<span class="sr-faces" aria-hidden="true"></span>' : ''}<b class="sr-count" dir="ltr"></b><span class="sr-drawer-chevron">${ico('chevron')}</span>
        </button>
        <div id="sr-${action}" class="sr-drawer-body" inert><h2 class="sr-drawer-title">${label}</h2>${content}</div>
    </aside>`;
    const $ = (selector, parent = root) => parent.querySelector(selector);
    const user = () => Storage.getCurrentUser()?.username;
    const day = () => (new Date().getDay() + 1) % 7;
    const hours = seconds => seconds === null ? 'زمان خصوصی' : seconds < 60 ? (seconds ? 'کمتر از ۱ دقیقه' : '۰ دقیقه') : seconds < 3600 ? `${digits(Math.floor(seconds/60))} دقیقه` : `${digits(Math.floor(seconds/3600))} ساعت و ${digits(Math.floor(seconds%3600/60))} دقیقه`;
    let root, owner, prefs, active = false, token = 0, snapshot, rooms, offset = 0, filter = 'public', busy = false, polling = false, ticker, interval, sound, lastSecond = -1, lastPhase, lastList = 0, suspend = Promise.resolve();
    const fragments = {};
    const compact = matchMedia('(max-width: 900px)');
    const openDrawers = new Set();
    let directoryOpen = null, lastBackground = 0, pendingRefresh=false, historyAt=0;
    function retryPending(){
        if(active && pendingRefresh && !busy && !polling){
            pendingRefresh=false;
            void refresh(true);
        }
    }

    function setHtml(selector, html) {
        if (fragments[selector] !== html) { $(selector).innerHTML = html; fragments[selector] = html; }
    }
    function hasInvite() { return location.hash.startsWith('#room='); }
    function inviteFromHash() {
        if (!hasInvite()) return null;
        const match = location.hash.match(/^#room=([0-9a-f-]{36})(?:\.([0-9a-f]{48}))?$/i);
        history.replaceState(history.state, '', location.pathname + location.search);
        return match ? { id: match[1], invite: match[2] } : null;
    }
    async function request(action, data = {}, keepalive = false) {
        const account = user();
        const wasHidden=document.hidden;
        const response = await fetch('/api/community?rooms=1', { method:'POST', credentials:'same-origin', cache:'no-store', keepalive, signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(15000):undefined, headers:{'Content-Type':'application/json'}, body:JSON.stringify({ action, expectedUser:account, background:document.hidden, ...data }) });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw Object.assign(Error(result.error || 'ارتباط با اتاق برقرار نشد.'), { status:response.status });
        if (account && account === user() && Array.isArray(result.history) && result.now>=historyAt) {
            historyAt=result.now;
            Storage.applyServerData({room_study_history:result.history});
        }
        // A foreground request may have finished after the visibility beacon.
        if(active && !wasHidden && document.hidden && result.room) pendingRefresh=true;
        return result;
    }
    function defaultDrawers() {
        openDrawers.clear();
        if (!compact.matches && !prefs.minimal) openDrawers.add('members');
    }
    let rosterAt=0;
    function presence(p) {
        const online=p.online!==false;
        const activity=online?(labels[p.phase]||labels.idle):'خارج از جلسه';
        return `<small class="sr-presence-label ${online?'is-online':''}">${online?'آنلاین':'آفلاین'}${p.concealed?' · پنهان':''}</small><small>${activity}</small>`;
    }
    function accept(response) {
        const sameRoom=snapshot?.room.id===response.room.id;
        const activeIds=new Set(response.people.map(p=>p.id));
        if(response.alumni)rosterAt=Date.now();
        else if(sameRoom){
            response.alumni=snapshot.people.filter(p=>p.online===false&&!activeIds.has(p.id));
            if(snapshot.people.some(p=>!activeIds.has(p.id)&&p.online!==false)){rosterAt=0;pendingRefresh=true;}
        }
        response.people=[...response.people,...(response.alumni||[]).filter(p=>!activeIds.has(p.id))]
            .sort((a,b)=>Number(b.online!==false)-Number(a.online!==false)||Number(b.phase==='focus')-Number(a.phase==='focus'));

        if (snapshot?.room.id !== response.room.id) {
            directoryOpen = false;
            defaultDrawers();
        }
        if (snapshot?.room.id === response.room.id && !document.hidden) {
            const diff = response.people.filter(p=>p.online!==false).length - snapshot.people.filter(p=>p.online!==false).length;
            if (diff) toast(digits(Math.abs(diff)) + (diff > 0 ? ' نفر به اتاق پیوستند' : ' نفر از اتاق خارج شدند'));
        }
        if(snapshot?.room.id!==response.room.id)arenaTab='seats';
        snapshot = response;pendingTask=undefined;
        offset = response.now - Date.now();
        status('');
        paint();
    }
    function status(message) { if (root) $('.ra-note').textContent = $('.sr-notice').textContent = message; }
    function toast(message) { Utils.showToast(message, 'info'); }
    let chat;
    let onlineOnly=false, arenaTab='all', search='', pendingTask, arenaFocus=false;
    const allTasks = () => Schedule.getOwnDays().flatMap((d,i)=>(d.tasks||[]).map(t=>({...t,day:d.day,index:i})));
    const taskById = id => id && allTasks().find(t=>String(t.id)===String(id));
    function setTask(task){
        pendingTask=task ? String(task.id) : null;
        if(active && snapshot) return act('task',{taskId:pendingTask});
    }
    function chooseTask(){
        const tasks=allTasks().filter(t=>t.status!=='completed').sort((a,b)=>(a.index-day()+7)%7-(b.index-day()+7)%7);
        show('انتخاب تسک از برنامه', '<div class="ra-pick">'+button('pick-free','مطالعه آزاد','book')+tasks.map(t=>`<button type="button" class="sr-btn" data-sr="pick" data-id="${esc(t.id)}">${esc(t.subject)} · ${esc(t.day)} · ${digits(t.durationMinutes)} دقیقه</button>`).join('')+'</div>');
    }
    const periods={today:'روزانه',week:'هفتگی',seconds:'کل زمان'};
    function memberPeriod(){
        const key=Storage.get('study_room_member_style',{})?.period;
        return Object.hasOwn(periods,key)?key:'today';
    }
    const periodTime=(p,key)=>p.seconds===null?null:(p[key]??0);
    function periodLabel(person,key){
        if(!person)return hours(0);
        const seconds=periodTime(person,key);
        if(seconds===null||!person[key+'Pending'])return hours(seconds);
        return seconds?hours(seconds)+' ثبت قطعی':'در انتظار تأیید';
    }
    function renderArena(){
        if(!root || !$('.ra-panel'))return;
        const r=snapshot?.room;
        if(!r){arenaFocus=false;if(!['mine','all'].includes(arenaTab))arenaTab='all';
            for(const b of root.querySelectorAll('.ra-filter button')) b.setAttribute('aria-pressed',String(b.dataset.sr===arenaTab));}
        root.classList.toggle('ra-open',!arenaFocus);
        $('.ra-panel').hidden=arenaFocus;
        $('.ra-back').hidden=!arenaFocus;
        $('.ra-filter').hidden=!!r;
        const chosen=taskById(snapshot?.taskId || pendingTask);
        const taskText=chosen ? esc(chosen.subject) : 'مطالعه آزاد';
        const picker = $('.sr-current-task');
        const label = chosen?.subject || 'مطالعه آزاد';
        if (picker.title !== label) {
            picker.title = label;
            picker.querySelector('bdi').textContent = label;
            picker.setAttribute('aria-label', 'انتخاب تسک، ' + label);
        }
        const taskButton=`<button data-sr="task-menu" class="ra-pill" aria-label="انتخاب تسک">${ico('book')}${taskText} ⌄</button>`;
        if(!r){
            const halls=rooms?[...(rooms.halls||[]),...rooms.public]:[];
            const list=(arenaTab==='mine'?(rooms?.private||[]):halls);
            const matches=list.filter(room=>room.name.includes(search));
            setHtml('.ra-top',`<div><small>سالن مطالعه</small><h2>همراه هم درس بخونیم</h2><p>${digits(halls.reduce((n,h)=>n+h.members,0))} نفر در اتاق‌های عمومی</p></div><div class="ra-row">${taskButton}${button('create','ساخت اتاق','plus','primary')}${button('join-link','ورود با لینک','link')}</div>`);
            setHtml('.ra-content',`<div class="ra-grid">${matches.map((h,i)=>`<button data-sr="join" data-id="${esc(h.id)}" class="ra-card ra-${h.theme}" ${h.members>=h.capacity?'disabled':''}>
                <span class="ra-row"><b>${esc(h.name)}</b><small>${labels[h.phase]}</small></span>
                <span class="ra-row"><span>${digits(h.focus)} دقیقه تمرکز · ${digits(h.rest)} استراحت</span><strong>${digits(h.members)} از ${digits(h.capacity)} نفر</strong></span>
                <span class="ra-enter">${h.members>=h.capacity?'ظرفیت تکمیل':'ورود به اتاق ←'}</span></button>`).join('')}</div>${matches.length?'':rooms?'اتاقی پیدا نشد.':'در حال دریافت اتاق‌ها…'}`);
            return;
        }
        const period=memberPeriod();
        const people=snapshot.people.map(p=>({...p,seconds:periodTime(p,period)})),online=people.filter(p=>p.online!==false);
        const ranked=[...people].sort((a,b)=>(b.seconds??-1)-(a.seconds??-1));
        const onBoard=arenaTab==='rank';
        const first=!$('.ra-deck')||$('.ra-deck').dataset.room!==r.id;
        if(first){
            onlineOnly=false;
            delete fragments['.ra-content'];
            setHtml('.ra-top','');
            setHtml('.ra-content',`<section class="ra-deck" data-room="${esc(r.id)}">
              <header class="ra-head">
                <div class="ra-heading"><h2 dir="auto">${esc(r.name)}</h2><div class="ra-meta"></div></div>
                <div class="ra-tools">
                  ${button('panel-chat','گفت‌وگو','roomChat','ra-talk')}
                  ${iconButton('member-settings','تنظیمات نمای اعضا','settings','aria-haspopup="dialog"')}
                  ${iconButton('more','گزینه‌های اتاق','more')}
                  ${iconButton('hall-leave','خروج از اتاق','exitRoom')}
                </div>
              </header>
              <section class="ra-scene" aria-label="جلسه مطالعه">
                <button type="button" class="ra-time" data-sr="focus-view" title="باز کردن صفحه تایمر">
                  <span class="ra-clock-state"></span><strong dir="ltr"></strong>
                  <span class="ra-expand">${ico('enlarge')}نمای تمرکز</span>
                </button>
                <div class="ra-session-tools">
                  <button type="button" class="ra-task" data-sr="task-menu" aria-label="انتخاب تسک">${ico('book')}<bdi></bdi>${ico('chevron')}</button>
                  <span class="ra-duration"></span><div class="ra-actions"></div>
                </div>
                <div class="ra-meter" aria-hidden="true"><i></i></div>
              </section>
              <div class="ra-switches">
                <div class="ra-pages">${button('seats','اعضا','people')}${button('rank','رتبه‌بندی','cup')}<i></i></div>
                <div class="ra-find">
                  <label>${ico('find')}<input type="search" placeholder="جست‌وجوی اعضا" aria-label="جست‌وجوی اعضا"></label>
                  <button type="button" data-sr="online-only"><i></i>فقط آنلاین</button>
                </div>
              </div>
              <button type="button" class="ra-fix-time" data-sr="recover-day" hidden>تأیید زمان قبلی من در این اتاق</button><p class="ra-rank-note" hidden>مجموع مطالعه در این اتاق · اعضای آنلاین و آفلاین</p>
              <div class="ra-people"></div>
              <p class="ra-no-results" role="status" hidden></p>
            </section>`);
            $('.ra-find input').oninput=filterPeople;
            applyMemberStyle();
            delete fragments['.ra-meta'];
        }
        $('.ra-heading h2').textContent=r.name;
        setHtml('.ra-meta',ico(r.visibility==='private'?'lock':'globe')+(r.visibility==='private'?'خصوصی':'عمومی')+
            ' · '+digits(people.length)+' عضو <span><i></i>'+digits(online.length)+' آنلاین</span>');

        $('.ra-task bdi').textContent=label;
        $('.ra-task').title=label;
        $('.ra-duration').textContent=chosen?'زمان این تسک: '+hours(snapshot.taskSeconds||0):'مطالعهٔ من: '+periodLabel(people.find(p=>p.self),period);
        const deck=$('.ra-deck');
        const changed=deck.dataset.page!==arenaTab;
        deck.dataset.page=arenaTab;
        for(const tab of ['seats','rank'])$('.ra-pages [data-sr="'+tab+'"]').setAttribute('aria-pressed',String(tab===arenaTab));
        $('.ra-rank-note').hidden=false;
        $('.ra-rank-note').textContent=(onBoard?'رتبه‌بندی':'زمان مطالعه در این اتاق')+' · '+({today:'امروز',week:'این هفته',seconds:'کل زمان'})[period];
        $('.ra-fix-time').hidden=period==='seconds'||!snapshot.pendingDays?.length;
        if(people.some(p=>p[period+'Pending']))$('.ra-rank-note').textContent+=' · فقط زمان ثبت‌شده برای همین اتاق در رتبه حساب می‌شود.';
        $('[data-sr="online-only"]').hidden=onBoard;
        $('[data-sr="online-only"]').setAttribute('aria-pressed',String(onlineOnly));
        const grid=$('.ra-people');
        const cards=new Map([...grid.children].map(c=>[c.dataset.user,c]));
        const list=onBoard?ranked:people;
        const ranks=new Map();
        list.forEach((p,index)=>{
            if(onBoard&&p.seconds>0&&!ranks.has(p.seconds))ranks.set(p.seconds,index+1);
            const rank=onBoard&&p.seconds>0?(ranks.get(p.seconds)||0):0;
            let el=cards.get(p.id);
            cards.delete(p.id);
            if(!el){
                el=document.createElement('article');
                el.className='ra-person'+(p.self?' is-me':'');
                el.dataset.user=p.id;
            }
            const signature=[onBoard,p.name,p.online,p.phase,p.concealed,rank,periodLabel(p,period),snapshot.canManageRoster].join('|');
            if(el._signature!==signature||el._avatar!==p.avatar){
                el.dataset.rank=String(rank);
                el.dataset.online=String(p.online!==false);
                el.innerHTML=`${snapshot.canManageRoster&&!p.self?'<button class="sr-person-more" type="button" aria-label="مدیریت '+esc(p.name)+'" data-sr="person" data-id="'+esc(p.id)+'">'+ico('more')+'</button>':''}
                ${onBoard?'<b class="ra-place" aria-label="'+(rank?'رتبه '+digits(rank):'بدون رتبه')+'">'+(rank?digits(rank):'–')+'</b>':''}${avatar(p)}<strong dir="auto">${esc(p.name)}${p.self?' (تو)':''}</strong>
                ${presence(p)}<span>${periodLabel(p,period)}</span>`;
                el._signature=signature;
                el._avatar=p.avatar;
            }
            if(grid.children[index]!==el)grid.insertBefore(el,grid.children[index]||null);
        });
        cards.forEach(el=>el.remove());
        filterPeople();
        if(changed&&!arenaFocus&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
            grid.animate([{opacity:.3,transform:'translateY(7px)'},{opacity:1,transform:'none'}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'});
        }
        syncArena();
    }
    function filterPeople(){
        const normalize=v=>v.replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s‌]/g,'').toLowerCase();
        const q=normalize($('.ra-find input').value);
        let count=0;
        for(const el of $('.ra-people').children){
            el.hidden=(arenaTab!=='rank'&&onlineOnly&&el.dataset.online==='false')||
                (!!q&&!normalize(el.querySelector('strong').textContent).includes(q));
            if(!el.hidden)count++;
        }
        $('.ra-no-results').hidden=!!count;
        $('.ra-no-results').textContent=q?'عضوی با این نام پیدا نشد.':arenaTab==='rank'?'هنوز زمان عمومی ثبت نشده است.':'عضو آنلاینی نیست.';
    }
    function syncArena(){
        const time=$('.ra-time strong'),controls=$('.ra-actions');
        if(!time||!controls)return;
        if(time.textContent!==$('.sr-time').textContent)time.textContent=$('.sr-time').textContent;
        const state=root.dataset.phase;
        const caption=(snapshot.mode==='solo'?'تایمر شخصی':'تایمر گروهی')+' · '+(labels[state]||labels.idle);
        if($('.ra-clock-state').textContent!==caption)$('.ra-clock-state').textContent=caption;
        const progress=Number($('.sr-progress').style.strokeDashoffset)||0;
        $('.ra-meter i').style.transform='scaleX('+Math.min(1,progress/100)+')';
        const html=$('.sr-timer-actions').innerHTML;
        if(controls.innerHTML!==html)controls.innerHTML=html;
    }
    function focusView(open){
        arenaFocus=true;
        directoryOpen=false;
        openDrawers.clear();
        if(open)openDrawers.add(open);
        else defaultDrawers();
        renderArena();paintPanels();
    }
    function mount() {
        root = document.getElementById('view-study-rooms');
        root.innerHTML = `<div class="sr-layout">
            <section class="sr-stage" aria-labelledby="sr-title">
                <header class="sr-header">
                    <div class="sr-title"><h1 id="sr-title">اتاق مطالعه</h1><div class="sr-room-label"></div></div>
                    <div class="sr-tools sr-tools-left">
                        ${iconButton('directory','فهرست اتاق‌ها','panel','aria-controls="sr-directory" aria-expanded="false"')}
                        ${iconButton('fullscreen','تمام‌صفحه','expand','aria-pressed="false"')}
                    </div>
                    <div class="sr-tools sr-tools-right">
                        ${iconButton('settings','تنظیمات نمای تمرکز','settings','aria-haspopup="dialog"')}
                        ${iconButton('more','گزینه‌های اتاق','more','aria-haspopup="dialog" hidden')}
                    </div>
                </header>
                <button class="ra-back" data-sr="back-board" hidden>بازگشت به اعضا ←</button><p class="sr-notice" role="status"></p>
                <div class="sr-lobby"><div class="sr-lobby-mark">${ico('book')}</div><h2>کنار هم، با تمرکز</h2><p>به جمعی بپیوند یا اتاق خودت را بساز.</p><small class="sr-live"></small><div>${button('show-public','اتاق‌های عمومی','globe','primary')}${button('create','ساخت اتاق','plus')}</div></div>
                <div class="sr-session" hidden>
                    <div class="sr-ring"><svg viewBox="0 0 240 240" aria-hidden="true"><circle class="sr-ticks" cx="120" cy="120" r="99" pathLength="60"/><circle cx="120" cy="120" r="110"/><circle class="sr-progress" cx="120" cy="120" r="110" pathLength="100"/></svg><div><p class="sr-phase" aria-live="polite">زمان تمرکز</p><strong class="sr-time" dir="ltr" role="timer">۵۰:۰۰</strong><small class="sr-rhythm"></small></div></div>
                    <div class="sr-timer-actions"></div>
                    <div class="sr-summary"><span class="sr-mode-label"></span><span class="sr-total"></span></div>
                </div>
                <div class="sr-dimmer" aria-hidden="true"></div>
                <div class="sr-drawers" hidden>
                    ${drawer('chat','گفت‌وگو','roomChat',RoomChat.template(ico))}
                    <div class="sr-drawer sr-task-slot"><button type="button" class="sr-btn sr-drawer-tab sr-current-task" data-sr="task-menu" aria-haspopup="dialog">${ico('book')}<bdi></bdi>${ico('chevron')}</button></div>
                    ${drawer('members','اعضای اتاق','people','<div class="sr-member-list"></div><div class="sr-reactions"></div>')}
                </div>
                <aside id="sr-directory" class="sr-directory" aria-label="فهرست اتاق‌ها" inert>
                    <header><h2>اتاق‌ها</h2>${iconButton('close-directory','بستن فهرست اتاق‌ها','close')}</header>
                    <div class="sr-switch"><button type="button" data-sr="public" aria-pressed="true">${ico('globe')} عمومی</button><button type="button" data-sr="private" aria-pressed="false">${ico('lock')} خصوصی</button></div>
                    <div class="sr-room-list"></div>
                    ${button('create','ساخت اتاق','plus','primary')}
                    ${button('join-link','ورود با لینک دعوت','link')}
                </aside>
            </section>
            <section class="ra-panel"><div class="ra-top"></div><div class="ra-filter ra-row"><input type="search" placeholder="جست‌وجوی اتاق" aria-label="جست‌وجوی اتاق"><button data-sr="all" aria-pressed="true">عمومی</button><button data-sr="mine" aria-pressed="false">خصوصی</button></div><div class="ra-content"></div><p role="status" class="ra-note"></p></section><dialog class="sr-dialog" aria-labelledby="sr-dialog-title"></dialog>
        </div>`;
        $('.ra-filter input').oninput=e=>{search=e.target.value.trim();renderArena()};
        chat = RoomChat.mount({root, request, user, ico, esc, digits, avatar});
        root.addEventListener('click', clicked);
        root.addEventListener('submit', submitted);
        document.addEventListener('fullscreenchange', () => {
            if (root && !document.fullscreenElement && !root.classList.contains('sr-expanded')) syncFullscreen();
        });
        document.addEventListener('keydown', e => {
            if (!active || e.key !== 'Escape' || $('.sr-dialog').open || e.defaultPrevented) return;
            if (directoryIsOpen() || openDrawers.size) closePanels(true);
            else if (root.classList.contains('sr-expanded')) setExpanded(false);
        });
        compact.addEventListener('change', () => {
            if (!active) return;
            closePanels(true);
            if (snapshot) { defaultDrawers(); paintPanels(); }
        });
        const backgroundPulse=()=>{
            if(!active||!snapshot?.room)return;
            lastBackground=Date.now();
            suspend=request('pulse',{id:snapshot.room.id,background:true},true).catch(()=>{lastBackground=0;});
        };
        // Blur can precede suspension; send before the page is frozen.
        addEventListener('blur', backgroundPulse);
        addEventListener('focus',()=>{if(active&&!document.hidden)void refresh(true);});
        document.addEventListener('freeze',backgroundPulse);
        document.addEventListener('visibilitychange', () => {
            if (!active) return;
            if (document.hidden) { if(Date.now()-lastBackground>1000)backgroundPulse(); }
            else if (!document.hidden) void refresh(true);
        });
        addEventListener('pageshow', event => { if (event.persisted && active) void refresh(true); });
        addEventListener('online', () => { if (active) void refresh(true); });
        addEventListener('offline', () => { if (active) status('ارتباط قطع شد؛ با برگشت اینترنت زمان همگام می‌شود.'); });
    }
    function setPressed(action, value) { const el = $(`[data-sr="${action}"]`); if (el) el.setAttribute('aria-pressed', String(value)); }
    const directoryIsOpen = () => directoryOpen ?? (!snapshot && !compact.matches && prefs.directory);
    function paintPanels() {
        const directory = directoryIsOpen();
        root.classList.toggle('sr-directory-open', directory);
        $('#sr-directory').inert = !directory;
        $('[data-sr="directory"]').setAttribute('aria-expanded', String(directory));
        $('.sr-header').inert = compact.matches && directory;
        $('.sr-drawers').inert = compact.matches && directory;
        for (const name of ['members','chat']) {
            const expanded = Boolean(snapshot && !prefs.minimal && openDrawers.has(name));
            const toggle = $(`[data-sr="${name}"]`);
            toggle.setAttribute('aria-expanded', String(expanded));
            $(`#sr-${name}`).inert = !expanded;
        }
        chat.sync(active && !prefs.minimal ? snapshot : null, openDrawers.has('chat'));
        const panelOpen = directory || Boolean(snapshot && !prefs.minimal && openDrawers.size);
        root.classList.toggle('sr-panel-open', panelOpen);
        $('.sr-lobby').inert = $('.sr-session').inert = compact.matches && panelOpen;
    }
    function closePanels(restoreFocus = false) {
        const last = directoryIsOpen() ? 'directory' : [...openDrawers].at(-1);
        directoryOpen = false;
        openDrawers.clear();
        paintPanels();
        if (restoreFocus && last) {
            const toggle = $(`[data-sr="${last}"]`);
            if (!toggle.hidden && !toggle.closest('[hidden]')) toggle.focus({preventScroll:true});
        }
    }
    function paintPrefs() {
        const theme = prefs.theme === 'room' ? snapshot?.room.theme || 'library' : prefs.theme;
        root.dataset.themeRoom = Object.hasOwn(themes, theme) ? theme : 'library';
        root.classList.toggle('sr-contrast', Boolean(prefs.contrast));
        $('.sr-drawers').hidden = !snapshot || prefs.minimal;
        if (prefs.minimal) openDrawers.clear();
        paintPanels();
    }
    function paintDirectory() {
        setPressed('public', filter === 'public');
        setPressed('private', filter === 'private');
        const list = filter==='public'?[...(rooms?.halls||[]),...(rooms?.public||[])]:rooms?.private||[];
        renderArena();
        const online = (rooms?.public || []).reduce((n,r) => n + r.members, 0);
        $('.sr-live').textContent = online ? digits(online) + ' نفر در اتاق‌های عمومی' : '';
        setHtml('.sr-room-list', list.length ? list.map(room => `<button class="sr-room ${room.id === snapshot?.room.id ? 'selected' : ''}" type="button" data-sr="join" data-id="${esc(room.id)}"><span class="sr-room-icon">${ico(room.visibility === 'private' ? 'lock' : 'book')}</span><span><strong dir="auto">${esc(room.name)}</strong><small>${labels[room.phase]} · ${digits(room.members)} نفر</small></span><span class="sr-room-arrow">${ico('arrow')}</span></button>`).join('') : `<p class="sr-empty">${rooms ? (filter === 'public' ? 'هنوز اتاق عمومی باز نیست.' : 'اتاق خصوصی‌ای در فهرستت نیست.') : 'در حال دریافت اتاق‌ها…'}</p>`);
    }
    // A run keeps its original anchor. Advancing a cycle never needs a browser tick.
    function currentCycle(run, now) {
        if (!run?.repeat) return run;
        const length = run.restEnd - run.start;
        const at = run.paused || now;
        if (length <= 0 || at < run.restEnd) return run;
        const shift = Math.floor((at - run.start) / length) * length;
        return {...run,start:run.start+shift,focusEnd:run.focusEnd+shift,restEnd:run.restEnd+shift};
    }
    function phase(run, now) {
        if (run?.paused) return 'paused';
        if (!run || now >= (run.stoppedAt ?? Infinity)) return 'idle';
        const cycle = currentCycle(run,now);
        if(now >= cycle.restEnd) return 'idle';
        return now < cycle.focusEnd ? 'focus' : 'break';
    }
        function displayClock() {
        if (!snapshot) return;
        const solo = snapshot.mode === 'solo', room = snapshot.room;
        const now = Date.now() + offset;
        const run=currentCycle(solo?snapshot.solo:room.run,now);
        const state = phase(run, now), stop = run?.paused || now;
        const isBreak = state === 'break' || (state === 'paused' && stop >= run.focusEnd);
        const base = (solo ? prefs.focus : room.focus) * 60000;
        const total = (state === 'idle' ? base : isBreak ? run.restEnd - run.focusEnd : run.focusEnd - run.start) || 1;
        const time = state === 'idle' ? base : Math.max(0, (isBreak ? run.restEnd : run.focusEnd) - stop);
        const secs = Math.ceil(time / 1000);
        const text = digits(`${String(Math.floor(secs/60)).padStart(2,'0')}:${String(secs%60).padStart(2,'0')}`);
        if ($('.sr-time').textContent !== text) $('.sr-time').textContent = text;
        const phaseLabel = state === 'paused' ? labels.paused : (isBreak ? 'زمان استراحت' : 'زمان تمرکز');
        if ($('.sr-phase').textContent !== phaseLabel) $('.sr-phase').textContent = phaseLabel;
        $('.sr-progress').style.strokeDashoffset = String(100 - (Math.min(1, time / total) * 100));
        root.classList.toggle('sr-break', isBreak);
        if (root.dataset.phase !== state) root.dataset.phase = state;
        if (lastSecond !== secs || lastPhase !== state) $('.sr-rhythm').textContent = digits(`${solo ? prefs.focus : room.focus} دقیقه مطالعه · ${solo ? prefs.rest : room.rest} استراحت`);
        let controls = '';
        if (solo) controls = state === 'idle' ? button('soloStart','شروع تایمر من','play','primary') :
            (state === 'paused' ? button('soloResume','ادامه','play','primary') : button('soloPause','مکث','pause')) + button('soloReset','پایان تایمر','stop');
        else if (snapshot.host) controls = state === 'idle' ? button('start','شروع جلسه گروهی','play','primary') : button('end','پایان جلسه','stop');
        else controls = `<span class="sr-caption">${state === 'idle' ? 'منتظر شروع جلسه توسط میزبان' : 'هم‌زمان با اتاق'}</span>`;
        setHtml('.sr-timer-actions', controls); syncArena();
        setHtml('.sr-reactions', room.visibility === 'public' && phase(room.run, now) !== 'focus' ? Object.entries(reactions).map(([k, l]) => `<button type="button" class="sr-btn" data-sr="react" data-id="${k}">${l}</button>`).join('') : '');
        if (lastPhase !== state && lastPhase && (lastPhase === 'focus' || lastPhase === 'break') && prefs.chime && document.visibilityState === 'visible') beep('end');
        if (lastSecond !== secs && state === 'focus' && prefs.tick && document.visibilityState === 'visible') beep('tick', secs % 2);
        lastPhase = state; lastSecond = secs;
    }
    function avatar(person) {
        const face = person.avatar && window.ProfileStudio ? ProfileStudio.avatarHTML(person.avatar) : esc(person.name.trim().slice(0,1));
        return `<span class="sr-avatar ${esc(person.online===false?"offline":person.phase)}" aria-hidden="true" title="${esc(person.name)}">${face}<i></i></span>`;
    }
    function paint() {
        if (!root) return;
        paintPrefs(); paintDirectory();
        const room = snapshot?.room;
        $('.sr-lobby').hidden = Boolean(room);
        $('.sr-session').hidden = !room;
        $('[data-sr="more"]').hidden = !room;
        setHtml('.sr-room-label', room ? `<h2 dir="auto">${esc(room.name)}</h2><span class="sr-badge ${room.phase}"><i></i>${labels[room.phase]}</span>` : '');
        if (!room) { root.classList.remove('sr-break'); delete root.dataset.phase; return; }
        setPressed('group', snapshot.mode === 'group'); setPressed('solo', snapshot.mode === 'solo');
        $('.sr-mode-label').textContent = snapshot.mode === 'solo' ? 'تایمر شخصی' : 'تایمر گروهی';
        $('[data-sr="members"] .sr-count').textContent = digits(snapshot.people.length);
        setHtml('.sr-faces', snapshot.people.filter(p=>p.online!==false).slice(0, 5).map(avatar).join(''));
        $('.sr-total').textContent = 'مطالعهٔ من در اتاق · ' + hours(snapshot.people.find(p => p.self)?.seconds ?? 0);
        setHtml('.sr-member-list', snapshot.people.map(person => {
            const name = esc(person.name);
            return `<article class="sr-person">${avatar(person)}
                <div class="sr-person-details"><strong dir="auto">${name}${person.self ? ' (تو)' : ''}</strong><small title="زمان مطالعه در این اتاق">${periodLabel(person,memberPeriod())}</small>${presence(person)}${person.reaction ? `<span class="sr-reaction">${reactions[person.reaction]}</span>` : ''}</div>
                ${person.self || (person.online===false&&!snapshot.canManageRoster) ? '' : `<button type="button" data-sr="person" data-id="${esc(person.id)}" class="sr-person-more" aria-label="گزینه‌های ${name}">${ico('more')}</button>`}</article>`;
        }).join('') || '<p class="sr-empty">هنوز کسی در اتاق نیست.</p>');
        displayClock();
    }
    async function refresh(force = false) {
        if (!active) return;
        if (polling || busy) { if(force)pendingRefresh=true; return; }
        if (!force && document.hidden && (!snapshot || Date.now() - lastBackground < 60000)) return;
        if (document.hidden) lastBackground = Date.now();
        const epoch = token;
        polling = true;
        try {
            await suspend;
            if (!active || epoch !== token) return;
            if (snapshot) {
                const current = await request('pulse', { id:snapshot.room.id, roster:force||Date.now()-rosterAt>=30000 });
                if (!active || epoch!==token) return;
                accept(current);
            }
            if (!document.hidden && (force || Date.now() - lastList > 18000)) {
                const result = await request('list');
                if (!active || epoch !== token) return;
                status(''); rooms = result; lastList = Date.now(); paintDirectory();
                if (!snapshot && result.current) {
                    const resumed = await request('pulse', {id:result.current,roster:true});
                    if (active && epoch === token) {const taskId=pendingTask;accept(resumed);if(taskId!==undefined)await act('task',{taskId});}
                    return;
                }
            }

        } catch (e) {
            if (!active || epoch !== token) return;
            if (e.status === 404) { snapshot = null; paint(); }
            status(e.status ? e.message : 'در حال اتصال دوباره به اتاق…');
        } finally { polling = false; retryPending(); }
    }
    async function act(action, data = {}) {
        if (busy || polling && action === 'pulse') return;
        const epoch = ++token;
        busy = true;
        try {
            if(['join','create'].includes(action)&&window.Pomodoro?.coachingState().status!=='idle'){
                if(!confirm('تایمر فردی متوقف و زمان آن ثبت شود تا وارد اتاق شوی؟'))return;
                Pomodoro.pauseTimer();
                await Pomodoro.refresh();
            }
            const result = await request(action, { id:snapshot?.room.id, ...(['join','create'].includes(action)?{taskId:pendingTask}:{}), ...data });
            if (epoch !== token || !active) return;
            if (result.room) accept(result);
            else if (action === 'leave' || action === 'close') { void window.Pomodoro?.refresh(); snapshot = null; openDrawers.clear(); directoryOpen = null; paint(); }
            status('');
            if (['join','create','settings','leave','close'].includes(action)) lastList = 0;
            return result;
        } catch (e) { if (epoch === token && active) { status(e.message); toast(e.message); } }
        finally { busy = false; retryPending(); }
    }
    async function enter() {
        if (!root) mount();
        if (owner !== user()) { historyAt=0;arenaTab='all';search='';$('.ra-filter input').value='';owner = user(); snapshot = rooms = null; filter = 'public'; prefs = readPrefs(); }
        if (active) return;
        window.Pomodoro?.pauseTimer();
        active = true; token++; lastList = 0; directoryOpen = null; defaultDrawers(); paint();
        if (!rooms) status('در حال دریافت اتاق‌ها…');
        const invite = inviteFromHash();
        if (invite) await act('join', invite);
        if (!active) return;
        await refresh(true);
        if (!active) return;
        interval = setInterval(refresh, 7000);
        ticker = setInterval(() => { if (!document.hidden) displayClock(); }, 250);
    }
    function exit() {
        if (!active) return;
        active = false; pendingRefresh=false; token++; clearInterval(interval); clearInterval(ticker);
        chat?.sync(null, false);
        arenaFocus=false;
        if (snapshot && user()) suspend = request('suspend', {id:snapshot.room.id}, true).catch(()=>{});
        if ($('.sr-dialog').open) $('.sr-dialog').close();
        if (document.fullscreenElement === root) void document.exitFullscreen?.().catch(()=>{});
        setExpanded(false);
        lastPhase = undefined; lastSecond = -1;
    }
    function reset() { exit(); pendingTask=undefined;arenaFocus=false; owner = null; snapshot = rooms = null; }
    function beep(type, alternate = 0) {
        if (!sound || sound.state !== 'running') return;
        if (Number(prefs.volume) <= 0) return;
        const at=sound.currentTime, node=sound.createOscillator(), gain=sound.createGain();
        node.type = type === 'tick' ? 'triangle' : 'sine';
        node.frequency.value = type === 'tick' ? (alternate ? 720 : 520) : 660;
        gain.gain.setValueAtTime(Math.max(.001, Math.min(100, Number(prefs.volume)||0)/100 * (type === 'tick' ? .085 : .17)), at);
        gain.gain.exponentialRampToValueAtTime(.001, at + (type === 'tick' ? .038 : .35));
        node.connect(gain); gain.connect(sound.destination); node.start(at); node.stop(at + (type === 'tick' ? .04 : .36));
    }
    function unlockAudio() {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (Context) { try { sound ||= new Context(); void sound.resume().catch(()=>{}); } catch {} }
    }
    function syncFullscreen() {
        const on = document.fullscreenElement === root || root.classList.contains('sr-expanded');
        const button = $('[data-sr="fullscreen"]');
        button.setAttribute('aria-pressed', String(on));
        button.setAttribute('aria-label', on ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه');
        button.title = on ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه';
    }
    function setExpanded(on) {
        root.classList.toggle('sr-expanded', on);
        document.body.classList.toggle('sr-lock', on);
        const shell = document.getElementById('app-main-layout');
        for (const sibling of shell?.querySelectorAll('#sidebar,.top-header,.studio-mobile-nav') || []) {
            if (on && !sibling.inert) { sibling.inert = true; sibling.dataset.roomInert = 'true'; }
            else if (!on && sibling.dataset.roomInert) { sibling.inert = false; delete sibling.dataset.roomInert; }
        }
        const bottomNav = document.querySelector('body > .studio-mobile-nav');
        if (on && bottomNav && !bottomNav.inert) { bottomNav.inert = true; bottomNav.dataset.roomInert = 'true'; }
        if (!on && bottomNav?.dataset.roomInert) { bottomNav.inert = false; delete bottomNav.dataset.roomInert; }
        syncFullscreen();
    }
    async function fullscreen() {
        if (document.fullscreenElement === root) { await document.exitFullscreen(); syncFullscreen(); return; }
        if (root.classList.contains('sr-expanded')) { setExpanded(false); return; }
        if (root.requestFullscreen) { try { await root.requestFullscreen(); syncFullscreen(); return; } catch {} }
        setExpanded(true);
    }
    const dialog = () => $('.sr-dialog');
    function show(title, content) {
        const box = dialog();
        box.innerHTML = `<header><h2 id="sr-dialog-title">${title}</h2><button type="button" data-sr="dismiss" class="sr-btn sr-icon" aria-label="بستن">${ico('close')}</button></header>${content}`;
        if (!box.open) box.showModal();
        else $('[autofocus], [data-sr="dismiss"]', box).focus({preventScroll:true});
    }
    const number = (name, label, min, max, value) => `<label>${label}<input name="${name}" type="number" min="${min}" max="${max}" value="${value}" required></label>`;
    const check = (name, label, value) => `<label class="sr-toggle"><span>${label}</span><input name="${name}" type="checkbox" ${value ? 'checked' : ''}></label>`;
    const memberStyleKey='study_room_member_style';
    const swatches={'#403860':'بنفش','#25477b':'آبی','#185960':'فیروزه‌ای','#245442':'سبز','#773950':'زرشکی','#854634':'آجری','#252839':'سرمه‌ای'};
    const scenes={dusk:'تخت جمشید',twilight:'غروب شهر'};
    function readMemberStyle(){
        const s=Storage.get(memberStyleKey,{})||{};
        const photo=typeof s.photo==='string' && s.photo.length<230000 && /^data:image\/(webp|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(s.photo)?s.photo:'';
        return {
            mode:Object.hasOwn(scenes,s.mode)||s.mode==='photo'&&photo?s.mode:s.banner===true?'dusk':'color',
            color:/^#[0-9a-f]{6}$/i.test(s.color)?s.color:'#403860',
            shade:Number.isInteger(s.shade)?Math.max(15,Math.min(80,s.shade)):35,
            position:Number.isInteger(s.position)?Math.max(0,Math.min(100,s.position)):55,
            photo,pattern:s.pattern===true
        };
    }
    function paintBanner(el,s){
        const image=s.mode==='photo'?s.photo:Object.hasOwn(scenes,s.mode)?'images/study-rooms/'+s.mode+'.webp':'';
        const rgb=[1,3,5].map(i=>parseInt(s.color.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        el.classList.toggle('ra-light-bg',!image&&rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.18);
        el.style.backgroundColor=s.color;
        el.style.backgroundImage=image?'linear-gradient(rgb(10 8 34 / '+s.shade+'%),rgb(10 8 34 / '+s.shade+'%)),url("'+image+'")':'none';
        el.style.backgroundPosition='22% '+s.position+'%';
        el.style.backgroundSize='cover';
    }
    function applyMemberStyle(){
        const deck=$('.ra-deck');
        if(!deck)return;
        const s=readMemberStyle();
        deck.classList.toggle('has-banner',s.mode!=='color');
        deck.classList.toggle('has-pattern',s.pattern);
        paintBanner($('.ra-scene',deck),s);
    }
    async function prepareBanner(file){
        if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>10*1024*1024)
            throw Error('عکس JPG، PNG یا WebP تا ۱۰ مگابایت انتخاب کن.');
        const image=new Image(),url=URL.createObjectURL(file);
        try{
            image.src=url;
            await image.decode();
            const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
            for(const max of [1600,1200,900,640]){
                const ratio=Math.min(1,max/image.naturalWidth,max*.75/image.naturalHeight);
                canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));
                canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
                ctx.fillStyle='#252839';
                ctx.fillRect(0,0,canvas.width,canvas.height);
                ctx.drawImage(image,0,0,canvas.width,canvas.height);
                let data=canvas.toDataURL('image/webp',.81);
                if(!data.startsWith('data:image/webp;'))data=canvas.toDataURL('image/jpeg',.78);
                if(data.length<230000)return data;
            }
        }catch{throw Error('عکس باز نشد. یک فایل سالم انتخاب کن.');}
        finally{URL.revokeObjectURL(url);}
        throw Error('این عکس بیش از حد حجیم است. عکس کوچک‌تری انتخاب کن.');
    }
    function memberSettings(){
        const s=readMemberStyle();
        show('ظاهر نمای اعضا', `<form data-form="member-style" class="ra-editor">
            <div class="ra-preview"><small>پیش‌نمایش بنر</small><strong dir="ltr">۴۰:۰۰</strong></div>
            <fieldset class="ra-period"><legend>زمان مطالعهٔ اعضا در این اتاق</legend>
                ${Object.entries(periods).map(([key,title])=>`<label><input type="radio" name="period" value="${key}" ${memberPeriod()===key?'checked':''}><span>${title}</span></label>`).join('')}
            </fieldset>
            <b>تصویر بنر</b>
            <div class="ra-gallery">
              ${Object.entries(scenes).map(([id,title])=>`<button type="button" data-choice="${id}" style="background-image:url('images/study-rooms/${id}.webp')"><span>${title}</span></button>`).join('')}
              <button type="button" data-choice="photo"><span>عکس من</span></button>
            </div>
            <input hidden type="file" accept="image/jpeg,image/png,image/webp">
            <div class="ra-upload"><button type="button" data-upload>＋ بارگذاری عکس</button><button type="button" data-remove>حذف عکس</button><small>تا ۱۰ مگابایت</small></div>
            <small role="alert" hidden></small>
            <b>رنگ ساده</b>
            <div class="ra-colors">
              ${Object.entries(swatches).map(([color,name])=>`<button type="button" data-color="${color}" aria-label="${name}" title="${name}" style="background:${color}"></button>`).join('')}
              <label title="رنگ دلخواه"><input type="color" aria-label="رنگ دلخواه"></label>
            </div>
            <div class="ra-tune">
              <label>تیرگی<input type="range" min="15" max="80" name="shade" dir="ltr"><output></output></label>
              <label>جای تصویر<input type="range" min="0" max="100" name="position" dir="ltr"><output></output></label>
            </div>
            ${check('pattern','<i class="ra-sample ra-stationery" aria-hidden="true"></i>نقش‌های پس‌زمینه',s.pattern)}
            <footer><button type="submit" class="sr-btn primary">ذخیره تغییرات</button><button type="button" data-reset>پیش‌فرض</button></footer>
        </form>`);
        const form=$('.ra-editor'),field=q=>$(q,form),file=field('[type=file]'),color=field('[type=color]'),alert=field('[role=alert]');
        form.bannerDraft=s;
        function preview(){
            paintBanner(field('.ra-preview'),s);
            for(const b of form.querySelectorAll('[data-choice]')) b.setAttribute('aria-pressed',String(b.dataset.choice===s.mode));
            for(const b of form.querySelectorAll('[data-color]')) b.setAttribute('aria-pressed',String(s.mode==='color'&&b.dataset.color===s.color));
            color.value=s.color;
            color.parentElement.classList.toggle('selected',s.mode==='color'&&!Object.hasOwn(swatches,s.color));
            field('[data-choice=photo]').classList.toggle('ra-empty-photo',!s.photo);
            field('[data-choice=photo]').style.backgroundImage=s.photo?'url("'+s.photo+'")':'none';
            field('[data-remove]').hidden=!s.photo;
            field('[data-upload]').textContent=s.photo?'تعویض عکس':'＋ بارگذاری عکس';
            field('.ra-tune').hidden=s.mode==='color';
            for(const input of form.querySelectorAll('[type=range]')){
                input.value=s[input.name];
                input.nextElementSibling.textContent=digits(input.value)+'٪';
            }
        }
        form.onclick=e=>{
            const b=e.target.closest('button');
            if(!b||form.dataset.loading)return;
            if(b.hasAttribute('data-upload')||b.dataset.choice==='photo'&&!s.photo)return file.click();
            if(b.dataset.choice)s.mode=b.dataset.choice;
            else if(b.dataset.color){s.mode='color';s.color=b.dataset.color;}
            else if(b.hasAttribute('data-remove')){s.photo='';if(s.mode==='photo')s.mode='color';}
            else if(b.hasAttribute('data-reset')){
                Object.assign(s,{color:'#403860',mode:'color',shade:35,position:55});
                field('[name=pattern]').checked=false;field('[value=today]').checked=true;
            }else return;
            alert.hidden=true;
            preview();
        };
        form.oninput=e=>{
            if(e.target===color){s.mode='color';s.color=color.value;}
            else if(e.target.type==='range')s[e.target.name]=Number(e.target.value);
            else return;
            preview();
        };
        file.onchange=async()=>{
            if(!file.files.length)return;
            const save=field('[type=submit]');
            form.dataset.loading='true';save.disabled=true;alert.hidden=true;
            field('[data-upload]').textContent='در حال آماده‌سازی…';
            try{s.photo=await prepareBanner(file.files[0]);s.mode='photo';}
            catch(err){alert.textContent=err.message;alert.hidden=false;}
            finally{file.value='';delete form.dataset.loading;save.disabled=false;preview();}
        };
        preview();
    }
    function settings() {
        const room = snapshot?.room;
        show('تنظیمات نمای تمرکز', `<form data-form="prefs">
            ${room ? `<fieldset><legend>حالت تایمر</legend><div class="sr-switch">
                <button type="button" data-sr="group" aria-pressed="${snapshot.mode === 'group'}">${ico('people')} هم‌زمان با گروه</button>
                <button type="button" data-sr="solo" aria-pressed="${snapshot.mode === 'solo'}">${ico('timer')} تایمر شخصی</button>
            </div></fieldset>` : ''}
            <fieldset><legend>ظاهر اتاق</legend><div class="sr-themes">${Object.entries(themes).map(([id, name]) => `<label><input type="radio" name="theme" value="${id}" ${prefs.theme===id?'checked':''}><picture><source media="(max-width: 900px) and (orientation: portrait)" srcset="images/study-rooms/${id}-phone-thumb.webp"><img src="images/study-rooms/${id}-thumb.webp" alt="" width="320" height="180"></picture><span>${name}</span></label>`).join('')}</div>
            <label class="sr-toggle"><span>پس‌زمینهٔ پیش‌فرض اتاق</span><input type="radio" name="theme" value="room" ${prefs.theme==='room'?'checked':''}></label>
            ${check('contrast','تیره‌تر کردن پس‌زمینه برای خوانایی',prefs.contrast)}${check('minimal','نمای خلوت (پنهان کردن اعضا و هدف‌ها)',prefs.minimal)}</fieldset>
            <ambient-sounds></ambient-sounds>
            <fieldset><legend>صدا و تایمر شخصی</legend>${check('tick','صدای تیک‌تاک',prefs.tick)}${check('chime','صدای پایان بازه',prefs.chime)}<label>بلندی صدا<input type="range" name="volume" min="0" max="100" value="${Number(prefs.volume)||0}"></label>
            <div class="sr-fields">${number('focus','مطالعه (دقیقه)',5,120,prefs.focus)}${number('rest','استراحت (دقیقه)',1,30,prefs.rest)}</div></fieldset>
            ${room ? `<fieldset><legend>حریم خصوصی</legend>${check('privateTime','زمان مطالعه‌ام را به اعضا نشان نده',snapshot.hidden)}</fieldset>` : ''}
            <button type="submit" class="sr-btn primary">ذخیره تنظیمات من</button>
            ${snapshot?.host ? button('host','تنظیمات میزبان','settings') : ''}
        </form>`);
    }
    function roomForm(edit = false) {
        const r = edit ? snapshot.room : null;
        show(edit ? 'مدیریت اتاق' : 'ساخت اتاق مطالعه', `<form data-form="${edit?'host':'create'}"><label>نام اتاق<input name="name" minlength="2" maxlength="60" value="${esc(r?.name)}" required></label>
        ${edit ? '' : '<label>نوع اتاق<select name="visibility"><option value="private">خصوصی، با دعوت</option><option value="public">عمومی، قابل مشاهده برای همه</option></select></label>'}
        <label>پس‌زمینهٔ پیش‌فرض<select name="theme">${Object.entries(themes).map(([id,label])=>`<option value="${id}" ${r?.theme===id?'selected':''}>${label}</option>`).join('')}</select></label>
        <div class="sr-fields">${number('focus','مطالعه (دقیقه)',5,120,r?.focus || 40)}${number('rest','استراحت (دقیقه)',1,30,r?.rest || 10)}${number('capacity','ظرفیت اتاق',2,32,r?.capacity || 12)}</div>
        <button type="submit" class="sr-btn primary">${edit?'ذخیره تنظیمات اتاق':'ساخت اتاق'}</button>
        ${edit ? `<div class="sr-secondary-actions">${r.visibility === 'private' ? button('invite','تعویض لینک دعوت','link') : ''}${button('close-room','بستن اتاق','stop','danger')}</div>` : ''}
        </form>`);
    }
    function share() {
        const id = snapshot.room.id, key = snapshot.room.visibility === 'private' ? snapshot.invite : '';
        const url = new URL(location.pathname, window.DarsyarPlatform?.apiOrigin || location.origin);
        url.hash = 'room=' + id + (key ? '.' + key : '');
        show('دعوت دوستان', `<p>لینک را برای دوستانت بفرست. برای ورود باید وارد حساب روند باشند.</p><input type="url" id="sr-link" aria-label="لینک دعوت" dir="ltr" readonly value="${esc(url.href)}">${button('copy','کپی لینک','link','primary')}`);
    }
    async function clicked(event) {
        if (event.target.matches('.sr-dimmer')) { closePanels(true); return; }
        const b = event.target.closest('button[data-sr]') || event.target.closest('.ra-scene')?.querySelector('.ra-time');
        if (!b) return;
        unlockAudio();
        const action = b.dataset.sr, id = b.dataset.id;
        switch (action) {
            case 'task-menu': if (compact.matches) closePanels(); chooseTask();return;
            case 'pick': case 'pick-free': dialog().close();await setTask(taskById(id));renderArena();return;
            case 'all': case 'mine':
                arenaTab=action;
                $('.ra-filter [data-sr="all"]').setAttribute('aria-pressed',String(action==='all'));
                $('.ra-filter [data-sr="mine"]').setAttribute('aria-pressed',String(action==='mine'));
                renderArena();return;
            case 'online-only':
                onlineOnly=!onlineOnly;b.setAttribute('aria-pressed',String(onlineOnly));filterPeople();return;
            case 'rank': case 'seats':arenaTab=action;renderArena();return;
            case 'focus-view':focusView();return;
            case 'panel-chat':
                if(prefs.minimal){toast('برای نمایش پنل‌ها، حالت مینیمال را در تنظیمات خاموش کن.');return;}
                focusView(action.slice(6));return;
            case 'back-board':if(document.fullscreenElement===root)await document.exitFullscreen();setExpanded(false);arenaFocus=false;closePanels();renderArena();return;
            case 'hall-leave':await act('leave');return;
            case 'directory': case 'close-directory': {
                directoryOpen = action === 'directory' && !directoryIsOpen();
                openDrawers.clear();
                paintPanels();
                $(`[data-sr="${directoryOpen ? 'close-directory' : 'directory'}"]`).focus({preventScroll:true});
                if (!snapshot && !compact.matches) {
                    prefs.directory = directoryOpen;
                    void Storage.saveConfirmed('study_room_preferences', prefs).catch(e=>status(e.message));
                }
                return;
            }
            case 'show-public':
                directoryOpen = true; filter = 'public'; paint();
                $('[data-sr="close-directory"]').focus({preventScroll:true});
                return;
            case 'members': case 'chat':
                if (openDrawers.has(action)) openDrawers.delete(action);
                else {
                    if (compact.matches) openDrawers.clear();
                    openDrawers.add(action);
                }
                directoryOpen = false;
                paintPanels();
                return;
            case 'public': case 'private': filter=action; paintDirectory(); return;
            case 'recover-day':
                show('تأیید زمان در '+esc(snapshot.room.name),snapshot.pendingDays.map(row=>{
                    const date=new Intl.DateTimeFormat('fa-IR',{day:'numeric',month:'long',timeZone:'Asia/Tehran'}).format(new Date(row.date+'T12:00Z'));
                    return `<form data-form="assign-day" data-max="${row.max}" data-date="${row.date}" data-remaining="${row.remaining}">
                    <p>${date} · ${hours(Math.floor(row.remaining/1000))} مطالعهٔ قبلی بین اتاق‌ها تفکیک نشده. فقط سهم این اتاق را تأیید کن. این کار مجموع مطالعه‌ات را تغییر نمی‌دهد.</p>
                    ${row.max>=60000?number('minutes','سهم این اتاق به دقیقه',1,Math.floor(row.max/60000),Math.floor(row.max/60000)):''}
                    <button class="sr-btn primary" type="submit">تأیید برای این اتاق</button></form>`;
                }).join(''));
                return;
            case 'member-settings': memberSettings(); return;
            case 'settings': settings(); return;
            case 'host': roomForm(true); return;
            case 'create': roomForm(); return;
            case 'dismiss': dialog().close(); return;
            case 'fullscreen': try { await fullscreen(); } catch(e) { status(e.message); } return;
            case 'more':
                show('گزینه‌های اتاق', `<div class="sr-room-options">
                    ${snapshot.room.visibility === 'public' || snapshot.host ? button('share','دعوت دوستان','link') : ''}
                    ${snapshot.host ? button('host','مدیریت اتاق','settings') : ''}
                    ${button('leave','خروج از اتاق',null,'danger')}
                </div>`);
                return;
            case 'share': share(); return;
            case 'copy': try { await navigator.clipboard.writeText($('#sr-link').value); toast('لینک کپی شد.'); } catch { $('#sr-link').select(); toast('لینک را دستی کپی کن.'); } return;
            case 'join-link': show('ورود با دعوت', '<form data-form="invite"><label>لینک دعوت<input name="link" type="url" required dir="ltr" placeholder="https://…"></label><button class="sr-btn primary" type="submit">ورود به اتاق</button></form>'); return;
            case 'join': return RavandPending.run(b, () => act('join',{id}));
            case 'group': case 'solo':
                if (snapshot.mode !== action) { lastPhase=undefined; await act('mode',{mode:action}); } return;
            case 'soloStart': return RavandPending.run(b, () => act(action,{focus:Number(prefs.focus),rest:Number(prefs.rest)}));
            case 'soloPause': case 'soloResume': case 'soloReset': case 'start': case 'end': return RavandPending.run(b, () => act(action));
            case 'leave': if (await act(action)) { dialog().close(); $('[data-sr="directory"]').focus(); } return;
            case 'invite': if (confirm('لینک‌های قبلی برای اعضای جدید دیگر معتبر نیستند. ادامه می‌دهی؟') && await act('invite')) share(); return;
            case 'close-room': if (confirm('اتاق برای همه بسته شود؟') && await act('close')) dialog().close(); return;
            case 'react': await act('react',{kind:id}); return;
            case 'person': {
                const person=snapshot.people.find(p=>p.id===id);
                if (!person || person.self) return;
                const manage=snapshot.canManageRoster?
                    '<button type="button" class="sr-btn" data-sr="'+(person.concealed?'restoreMember':'hideMember')+'" data-id="'+esc(id)+'">'+(person.concealed?'نمایش دوباره برای همه':'پنهان کردن برای همه')+'</button>'+
                    '<button type="button" class="sr-btn danger" data-sr="removeMember" data-id="'+esc(id)+'">حذف از فهرست اعضا</button>':'';
                if(person.online===false){
                    show(esc(person.name),manage+'<p>این عضو آفلاین است.</p>');
                    return;
                }
                show(esc(person.name), `${manage}<form data-form="report"><input type="hidden" name="target" value="${esc(id)}"><label>دلیل گزارش<select name="reason"><option>رفتار نامناسب</option><option>مزاحمت</option><option>نام یا محتوای نامناسب</option></select></label><button class="sr-btn" type="submit">ارسال گزارش</button><button type="button" class="sr-btn danger" data-sr="block" data-id="${esc(id)}">فقط برای من پنهان شود</button>${snapshot.host ? `<button type="button" class="sr-btn danger" data-sr="kick" data-id="${esc(id)}">اخراج از اتاق</button>` : ''}</form>`);
                return;
            }
            case 'removeMember':
                if(!confirm('عضو تا ورود دوباره از فهرست حذف شود؟ زمان مطالعه‌اش حفظ می‌شود.'))return;
                if(await act(action,{target:id}))dialog().close();
                return;
            case 'hideMember': case 'restoreMember':
            case 'block': case 'kick': if (await act(action,{target:id})) dialog().close(); return;
        }
    }
    async function submitted(e) {
        const form=e.target;
        if (!form.matches('[data-form]')) return;
        e.preventDefault(); unlockAudio();
        const submit=form.querySelector('[type="submit"]'), account=user();
        if (submit.disabled || busy) return;
        const finishSubmit = RavandPending.begin(submit);
        submit.disabled=true;
        const t = new FormData(form), get = key => t.get(key), num = key => Number(get(key));
        try {
            switch (form.dataset.form) {
                case 'assign-day': {
                    const remaining=Number(form.dataset.remaining);
                    const minutes=Number(get('minutes')||0);
                    if(!await act('assignDay',{date:form.dataset.date,remaining,minutes,all:minutes===Math.floor(Number(form.dataset.max)/60000)}))return;
                    toast('زمان این اتاق ثبت شد.');
                    break;
                }
                case 'member-style':
                    await Storage.saveConfirmed(memberStyleKey,{...form.bannerDraft,period:get('period'),pattern:t.has('pattern')});
                    if(account!==user()||!active)return;
                    applyMemberStyle();paint();
                    break;
                case 'prefs': {
                    const next={...prefs,theme:get('theme')||'room',tick:t.has('tick'),chime:t.has('chime'),contrast:t.has('contrast'),minimal:t.has('minimal'),focus:num('focus'),rest:num('rest'),volume:num('volume')};
                    await Storage.saveConfirmed('study_room_preferences',next);
                    if (account!==user() || !active) return;
                    prefs=next;
                    if (snapshot && !await act('privacy',{hidden:t.has('privateTime')})) return;
                    paint(); if (prefs.tick) beep('tick'); break;
                }
                case 'host': case 'create': {
                    const result=await act(form.dataset.form==='host'?'settings':'create',{name:get('name'),theme:get('theme'),visibility:get('visibility'),focus:num('focus'),rest:num('rest'),capacity:num('capacity')});
                    if (!result) return;
                    filter=result.room.visibility; paintDirectory(); void refresh(true);
                    break;
                }
                case 'invite': {
                    const url=new URL(get('link')), match=url.hash.match(/^#room=([0-9a-f-]{36})(?:\.([0-9a-f]{48}))?$/i);
                    if (!match) throw Error('لینک معتبر اتاق روند را وارد کن.');
                    if (!await act('join',{id:match[1],invite:match[2]})) return;
                    break;
                }
                case 'report': if (!await act('report',{target:get('target'),reason:get('reason')})) return; toast('گزارش ثبت شد.'); break;
            }
            if (dialog().open) dialog().close();
        } catch (err) { toast(err.message); status(err.message); }
        finally { finishSubmit(); submit.disabled=false; }
    }
    return { enter, exit, reset, hasInvite, setTask };
})();
window.StudyRooms = StudyRooms;
