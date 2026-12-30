/**
 * League & friends UI (phone + desktop). Presentation only: reads Gamification.getModel(), forwards actions to
 * Gamification.sendRequest / friendAction / saveSettings (settings are copied into the original inputs first).
 * Event-driven (league:rendered).
 */
(function () {
    'use strict';
    const pd = v => (window.Utils?.toPersianDigits ? Utils.toPersianDigits(v) : String(v ?? ''));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const ico = n => WebStudio.workspaceIcon(n);
    const avatar = value => window.ProfileStudio?.avatarHTML ? ProfileStudio.avatarHTML(value) : ico('person');
    const LEVELS = ['تازه‌کار', 'پوینده', 'پرتلاش', 'نخبه', 'استاد'], T = [0, 200, 600, 1200, 2500, 5000];
    const lvl = n => LEVELS[Math.max(1, Math.min(5, Number(n) || 1)) - 1];
    let root, tab = 'league', sig = '', armed = null;
    const $ = (s, r = root) => r.querySelector(s);

    function mount() {
        if (root?.isConnected) return true;
        const view = document.getElementById('view-gamification'); if (!view) return false;
        root = document.createElement('div'); root.id = 'lgx'; root.className = 'lgx';
        root.innerHTML = `
        <div class="lg-main"><section id="lgx-hero"></section>
        <div id="lg-race"></div><div class="lgx-tabs" role="group" aria-label="بخش‌های لیگ" data-i="0"><i aria-hidden="true"></i>
            <button type="button"  data-tab="league" aria-pressed="true">${ico('leaderboard')}رتبه‌بندی</button>
            <button type="button"  data-tab="friends" aria-pressed="false">${ico('group')}دوستان<b id="lgx-rq" hidden></b></button>
            <button type="button"  data-tab="settings" aria-pressed="false">${ico('tune')}تنظیمات</button>
        </div>
        <div class="lgx-grid" id="lgx-grid" data-tab="league">
            <div class="lgx-col">
                <section class="lg-box" data-pane="league">
                <header class="lg-toolbar"><h3>جدول لیگ <small id="lg-total"></small></h3>
                <div><button data-scope="all">همه</button><button data-scope="friends">من و دوستان</button></div>
                <input type="search" id="lg-search" aria-label="جست‌وجو در لیگ" placeholder="جست‌وجوی نام یا شناسه"></header>
                <div id="lgx-board"></div></section>
            </div>
            <div class="lgx-col">
                <section class="lg-box" data-pane="friends"><header><div><h3>دوستان من</h3><p>با نام کاربری درخواست بفرست</p></div></header>
                    <form class="lgx-add" id="lgx-add" autocomplete="off"><input id="lgx-user" inputmode="text" autocapitalize="off" placeholder="نام کاربری دوست" aria-label="نام کاربری دوست"><button type="submit">${ico('person_add')}<span>افزودن</span></button></form>
                    <div id="lgx-requests"></div><div id="lgx-friends" class="lgx-friends"></div></section>
                <section class="lg-box" data-pane="settings"><header><div><h3>پروفایل لیگ</h3><p>اطلاعات پروفایل دانش‌آموزی</p></div></header>
                    <label class="lgx-switch"><span><strong>شرکت در لیگ</strong><small>فقط زمان تایمر فردی و اتاق‌ها امتیاز دارد. وقتی مطالعهٔ این ماهت از ۳۰ دقیقه بگذره، نام، آواتار و زمان مطالعه‌ات در جدول نمایش داده می‌شه. با خاموش کردن و ذخیره، از جدول خارج می‌شی.</small></span><input id="lgx-visible" type="checkbox" checked><i aria-hidden="true"></i></label>
                    <label class="lgx-switch"><span><strong>نمایش پایه تحصیلی</strong><small>شماره تماس و ایمیل هرگز نمایش داده نمی‌شود</small></span><input id="lgx-grade" type="checkbox"><i aria-hidden="true"></i></label>
                    <label class="lgx-field"><span>معرفی کوتاه</span><textarea id="lgx-bio" maxlength="120" rows="2" placeholder="مثلاً: دانش‌آموز تجربی و علاقه‌مند به زیست"></textarea><small id="lgx-bio-n">۰ / ۱۲۰</small></label>
                    <button type="button" class="lgx-save" data-act="save">${ico('check')}ذخیره تنظیمات</button></section>
            </div>
        </div></div><aside id="lgx-aside"></aside>`;
        view.prepend(root);
        root.addEventListener('click', onClick);
        $('#lg-search').oninput=()=>board(window.Gamification?.getModel());
        $('#lgx-add').addEventListener('submit', async e=>{
            e.preventDefault();
            const input=$('#lgx-user'), v=input.value.trim().replace(/^@/,'');
            const old=document.getElementById('friend-username');
            if(!v||!old)return;
            old.value=v;
            await pending($('#lgx-add button'),()=>window.Gamification.sendRequest());
            if(!old.value&&input.value.trim().replace(/^@/,'')===v)input.value='';
        });
        $('#lgx-bio').addEventListener('input', e => { $('#lgx-bio-n').textContent = `${pd(e.target.value.length)} / ${pd(120)}`; });
        document.documentElement.classList.add('lgx-on');
        return true;
    }

    const hourFormat=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2});
    const duration=n=>hourFormat.format(n/60)+' ساعت';
    let scope='all',account='';
    function hero(user,model,rank,me){
        const list=model?.leaderboard||[], i=list.indexOf(me);
        const ahead=i>0?list[i-1]:null;
        const level=Math.min(5,Math.max(1,Number(user.level)||1)),xp=Number(user.xp)||0;
        const pct=Math.min(100,Math.max(0,100*(xp-T[level-1])/(T[level]-T[level-1])));
        const month=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{month:'long',year:'numeric',timeZone:'Asia/Tehran'}).format(new Date());
        const gap=ahead?ahead.seasonPoints-me.seasonPoints+1:0;
        const message=!model?'':!me?(model.settings?.leagueVisible===false?'شرکت در لیگ خاموشه.':'برای ورود به جدول، مجموع زمان تایمر فردی و اتاق‌ها در این ماه باید بیشتر از ۳۰ دقیقه باشه.'):
            rank===1?'صدر جدول در اختیار توست':duration(gap)+' تا سبقت از '+esc(ahead?.name);
        $('#lgx-hero').innerHTML=`<div class="lg-season"><span>${month}</span> · ${model?pd(list.length)+' شرکت‌کننده':'لیگ روند'}</div>
            <h2>لیگ مطالعه</h2>
            <div class="lg-summary"><div>رتبهٔ من<strong>${rank?pd(rank):'—'}</strong></div><div>مطالعهٔ این ماه<strong>${me?duration(me.seasonPoints):'—'}</strong></div></div>
            ${model?`<button type="button" data-act="${me?'mine':'join'}">${me?'جای من در جدول':'تنظیمات لیگ'} <span>←</span></button>`:''}`;
        $('#lg-race').innerHTML=model&&model.settings?.leagueVisible!==false?`<span>${message}</span><button type="button" data-act="study">شروع مطالعه ←</button>`:'';
        $('#lgx-aside').innerHTML=`<section class="lg-box lg-self">
            <div class="lg-info"><span class="lg-face">${avatar(user.avatar)}</span><div><strong>${esc(user.name||user.username)}</strong><small>سطح ${pd(level)} · ${lvl(level)}</small></div>
            <button type="button" data-act="join" aria-label="تنظیمات لیگ">${ico('tune')}</button></div>
            <div class="lg-score"><span>امتیاز سطح</span><b>${pd(xp)}${level<5?' / '+pd(T[level]):''}</b></div>
            <progress max="100" value="${level===5?100:pct}" aria-label="پیشرفت سطح"></progress>
            <p>رتبهٔ لیگ فقط با زمان مطالعهٔ این ماه محاسبه می‌شه.</p></section>
            ${message?`<section class="lg-box lg-gap"><h3>${ico('bolt')} ${me?'رقابت نزدیک':'حضور در لیگ'}</h3>
            <p>${message}</p>
            ${me?list.slice(Math.max(0,i-1),i+2).map(p=>`<div class="lg-near"><b>${pd(p.rank)}</b><span>${p.isMe?'تو':esc(p.name)}</span><small>${duration(p.seasonPoints)}</small></div>`).join(''):''}
            <button type="button" data-act="${me?'study':'join'}">${me?'شروع مطالعه':'تنظیمات حضور'} ←</button></section>`:''}
            <section class="lg-box lg-network"><h3>${ico('group')} دوستان من</h3><p>${model?.requests.length?pd(model.requests.length)+' درخواست دوستی داری':pd(model?.friends.length||0)+' دوست'}</p><button type="button" data-act="network">مدیریت دوستان ←</button></section>`;
    }

    function board(model){
        const box=$('#lgx-board'),list=model?.leaderboard||[];
        const normalize=s=>s.trim().replace(/ي/g,'ی').replace(/ك/g,'ک').toLowerCase();
        const q=normalize($('#lg-search').value).replace(/^@/,'');
        const filtered=list.filter(p=>(scope==='all'||p.isFriend||p.isMe)&&normalize(p.name+' '+p.username).includes(q));
        $('#lg-total').textContent=pd(filtered.length)+' نفر';
        root.querySelectorAll('[data-scope]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scope===scope)));
        if(!model){
            const error=window.Gamification?.getError?.();
            box.innerHTML=error?`<div class="lgx-empty">${esc(error)}<button data-act="retry">تلاش دوباره</button></div>`:'<div class="lgx-skel"><i></i><i></i></div>';
            return;
        }
        if(!filtered.length){
            box.innerHTML=`<div class="lgx-empty">${q?'کسی با این نام پیدا نشد.':scope==='friends'?'هنوز دوستی در لیگ نداری.':'هنوز کسی در لیگ این ماه نیست.'}
            <button data-act="${q?'clear':scope==='friends'?'network':'join'}">${q?'پاک کردن جست‌وجو':scope==='friends'?'افزودن دوست':'تنظیمات لیگ'}</button></div>`;
            return;
        }
        const podium=!q&&scope==='all'&&list.length>=3&&list[2].seasonPoints>0;
        const face=p=>p.anonymous?'<span class="lg-face" aria-hidden="true">'+ico("person")+'</span>':`<span class="lg-face"${p.username?' data-profile="'+esc(p.username)+'"':''}>${avatar(p.avatar)}</span>`;
        const name=p=>`<strong dir="auto">${esc(p.name)}${p.isMe?' (تو)':''}</strong>`;
        const best=Math.max(1,list[0].seasonPoints);
        const pod=p=>`<article data-medal="${p.rank}" class="lg-pod${p.isMe?' lg-mine':''}"><div>${face(p)}<b>${pd(p.rank)}</b></div>${name(p)}<small>${duration(p.seasonPoints)}</small></article>`;
        box.innerHTML=(podium?`<div class="lg-podium">${pod(list[1])}${pod(list[0])}${pod(list[2])}</div>`:'')+
            filtered.slice(podium?3:0).map(p=>`<article class="lg-line${p.isMe?' lg-mine':''}" data-medal="${p.rank}">
            <b>${pd(p.rank)}</b>${face(p)}<div>${name(p)}<small>${p.isFriend?'دوست · ':''}${p.anonymous?'ناشناس':p.level?lvl(p.level):'لیگ مطالعه'}</small></div>
            <progress aria-label="نسبت به نفر اول" max="${best}" value="${p.seasonPoints}"></progress><span>${duration(p.seasonPoints)}</span></article>`).join('');
        const people=new Map(list.map(p=>[p.username,p]));
        box.querySelectorAll('[data-profile]').forEach(node=>window.Community?.bind?.(node,people.get(node.dataset.profile)));
    }
    const person = (p, actions) => `<article class="lgx-person"><span class="lgx-av2">${window.ProfileStudio?.avatarHTML ? ProfileStudio.avatarHTML(p.avatar) : ''}</span><div><strong>${esc(p.name)}</strong><small>@${esc(p.username)}${p.grade ? ` · ${esc(p.grade)}` : ''}</small><em>${pd(p.xp)} امتیاز · ${lvl(p.level)}</em></div>${actions}</article>`;

    function social(model) {
        const req = $('#lgx-requests'), fr = $('#lgx-friends');
        if (!model) { $('#lgx-rq').hidden=true;req.innerHTML = ''; fr.innerHTML = window.Gamification?.getError?.() ? `<div class="lgx-empty">${ico('wifi_off')}<p>دوستان بارگذاری نشدند.</p><button type="button" class="lgx-retry" data-act="retry">تلاش دوباره</button></div>` : '<div class="lgx-skel"><i></i><i></i></div>'; return; }
        const n = model.requests.length; $('#lgx-rq').hidden = !n; $('#lgx-rq').textContent = pd(n);
        req.innerHTML = n ? `<div class="lgx-reqs"><h4>${ico('mail')}درخواست‌های دوستی</h4>${model.requests.map(p => person(p, `<div class="lgx-acts"><button type="button" class="ok" data-fa="accept" data-u="${esc(p.username)}">پذیرش</button><button type="button" data-fa="reject" data-u="${esc(p.username)}">رد</button></div>`)).join('')}</div>` : '';
        fr.innerHTML = model.friends.length ? model.friends.map(p => person(p, `<button type="button" class="lgx-rm" data-rm="${esc(p.username)}" aria-label="حذف ${esc(p.name)} از دوستان">${ico('person_remove')}</button>`)).join('') : `<div class="lgx-empty">${ico('diversity_3')}<p>هنوز دوستی اضافه نکرده‌ای. نام کاربری یک هم‌کلاسی را بنویس!</p></div>`;
        document.querySelectorAll('#lgx .lgx-person .lgx-av2').forEach((node, i) => { const p = [...model.requests, ...model.friends][i]; if (p) window.Community?.bind?.(node, p); });
    }

    function paint() {
        if (!mount()) return;
        const user = window.Storage?.getCurrentUser?.(), model = window.Gamification?.getModel?.(), student = user?.accountType === 'student';
        const grid = $('#lgx-grid');
        const unavailable = $('#lgx-unavailable');
        if(account!==user?.username){
            account=user?.username;scope='all';tab='league';sig='';armed=null;
            $('#lg-search').value=$('#lgx-user').value=$('#lgx-bio').value='';
        }
        $('#lgx-aside').hidden=!student;
        $('#lgx-hero').hidden=!student;
        $('.lg-main').hidden=!student;
        if (!student) {
            $('#lgx-hero').innerHTML = '';
            $('.lgx-tabs').hidden = true;
            grid.hidden = true;
            if (!unavailable) root.insertAdjacentHTML('beforeend', `<div class="lgx-empty wide" id="lgx-unavailable">${ico('school')}<p>لیگ و دوستان برای حساب دانش‌آموز فعال است.</p></div>`);
            return;
        }
        grid.hidden = false;
        $('.lgx-tabs').hidden = false;
        unavailable?.remove();
        const me = model?.leaderboard?.find(i => i.isMe);
        hero(user, model, me?.rank, me);
        board(model); social(model);
        if (model) {                                      // fill the form only when the server data changed (never clobber typing)
            const s = JSON.stringify(model.settings || {});
            if (s !== sig) { sig = s; const st = model.settings || {}; $('#lgx-visible').checked = st.leagueVisible !== false; $('#lgx-grade').checked = st.showGrade !== false; $('#lgx-bio').value = st.bio || ''; $('#lgx-bio-n').textContent = `${pd(($('#lgx-bio').value).length)} / ${pd(120)}`; }
        }
        $('#lgx-grid [data-pane=settings]').inert=!model;
        $('button[data-tab=settings]').disabled=!model;
        if(!model&&window.Gamification?.getError?.())tab='league';
        setTab(tab);
    }

    function setTab(t) {
        root.querySelectorAll('[data-pane]').forEach(p=>p.hidden=p.dataset.pane!==t);
        tab = t; $('#lgx-grid').dataset.tab = t; $('.lgx-tabs').dataset.i = String(['league', 'friends', 'settings'].indexOf(t));
        root.querySelectorAll('.lgx-tabs [data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === t)));
    }

    async function pending(button,run){
        if(button.disabled)return;
        button.disabled=true;
        button.setAttribute('aria-busy','true');
        try{await run();}
        finally{button.disabled=false;button.removeAttribute('aria-busy');}
    }
    function onClick(e) {
        const b = e.target.closest('button[data-tab],[data-scope],[data-fa],[data-rm],[data-act]'); if (!b || !root.contains(b)) return;
        const G = window.Gamification;
        if(b.dataset.scope){scope=b.dataset.scope;return board(G.getModel());}
        if(b.dataset.act==='study')return App.navigate('study-rooms');
        if(b.dataset.act==='network'){setTab('friends');$('#lgx-user').focus();return;}
        if(b.dataset.act==='clear'||b.dataset.act==='mine'){
            $('#lg-search').value='';
            if(b.dataset.act==='mine'){scope='all';setTab('league');}
            board(G.getModel());
            if(b.dataset.act==='mine'){
                const row=$('.lg-mine');
                row?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
                if(row&&!matchMedia('(prefers-reduced-motion: reduce)').matches)row.animate([{boxShadow:'0 0 0 3px var(--m-accent)'},{boxShadow:'none'}],{duration:1200});
            }
            return;
        }
        if (b.dataset.tab) return setTab(b.dataset.tab);
        if (b.dataset.act === 'retry') return G?.init();
        if (b.dataset.act === 'join') { setTab('settings'); $('#lgx-visible')?.focus(); return; }
        if (b.dataset.fa) return pending(b,()=>G.friendAction(b.dataset.fa,b.dataset.u));
        if (b.dataset.rm) {                                // two-step remove: first tap arms the button
            if (armed === b) { armed = null; return pending(b,()=>G.friendAction('remove',b.dataset.rm)); }
            if (armed) armed.classList.remove('armed');
            armed = b; b.classList.add('armed'); setTimeout(() => { if (armed === b) { b.classList.remove('armed'); armed = null; } }, 3000); return;
        }
        if (b.dataset.act === 'save') {
            const set = (id, fn) => { const el = document.getElementById(id); if (el) fn(el); };
            set('league-visible', el => { el.checked = $('#lgx-visible').checked; });
            set('league-show-grade', el => { el.checked = $('#lgx-grade').checked; }); set('league-bio', el => { el.value = $('#lgx-bio').value; });
            pending(b,()=>G.saveSettings());
        }
    }

    document.addEventListener('league:rendered', paint);
})();
