/** Web presentation layer. Native screens keep their existing renderers and IDs. */
const WebStudio = (() => {
    const enabled = () => !document.documentElement.classList.contains('capacitor-app');
    const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const pd = value => Utils.toPersianDigits(value);
    const localDate = (date = new Date()) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const paths = {
        expand_more:'<path d="m6 9 6 6 6-6"/>',
        bookmark:'<path d="M6 3h12v18l-6-4-6 4z"/>',
        landscape:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m4 17 6-7 4 5 2-2 5 5"/><circle cx="16" cy="8" r="1"/>',
        hourglass_top:'<path d="M5 3h14M5 21h14M7 3v4l10 10v4M17 3v4L7 17v4"/>',
        mail:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="m3 7 9 6 9-6"/>',
        person_add:'<circle cx="9" cy="8" r="4"/><path d="M2 21a7 6 0 0 1 14 0m3-14v6m-3-3h6"/>',
        person_remove:'<circle cx="9" cy="8" r="4"/><path d="M2 21a7 6 0 0 1 14 0m0-11h6"/>',
        wifi_off:'<path d="m3 3 18 18M2 9l4-3m4-1q7-1 12 4M6 13q3-3 6-3m-3 7q3-3 6 0"/>',
        local_fire_department:'<path d="M12 2c1 6-7 7-7 13a7 7 0 1 0 14 0c0-3-1-5-3-7l-1 4c0-5-1-8-3-10Z"/>',
        check:'<path d="m4 12 5 5L20 6"/>',
        chevron_left:'<path d="m15 6-6 6 6 6"/>',
        tune:'<path d="M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6m8 4v6"/>',
        download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
        ios_share:'<path d="M12 15V3m-5 5 5-5 5 5M7 11H4v10h16V11h-3"/>',
        trending_up:'<path d="m3 17 7-7 4 4 7-8m-6 0h6v6"/>',
        trending_down:'<path d="m3 7 7 7 4-4 7 8m-6 0h6v-6"/>',
        all_inclusive:'<path d="M12 12c-12-17-12 17 0 0s12 17 0 0Z"/>',
        home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
        timer:'<circle cx="12" cy="13" r="8"/><path d="M9 2h6m-3 7v5l3 2M18 5l2-2"/>',
        calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h2m4 0h2m-8 3h2"/>',
        chart:'<path d="M4 3v17h17M8 16v-4m5 4V8m5 8V5"/>',
        chat:'<path d="M21 11a8 8 0 0 1-8 8H7l-4 3V11a9 9 0 0 1 18 0Z"/><path d="M8 10h8m-8 4h5"/>',
        spark:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5ZM20 2v4m-2-2h4"/>',
        book:'<path d="M12 5v16m0-16C8 2 4 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-2-1-6-2-10 1Z"/>',
        note:'<path d="M13 4H5a2 2 0 0 0-2 2v14h14a2 2 0 0 0 2-2v-8M9 15l1-5L18 2l4 4-8 8ZM16 4l4 4"/>',
        cards:'<rect x="6" y="3" width="15" height="17" rx="3"/><path d="m3 7-2 12a2 2 0 0 0 2 2l10 1m-2-14h5m-5 4h5"/>',
        trophy:'<path d="M7 3h10v6a5 5 0 0 1-10 0Zm10 1h4v3a4 4 0 0 1-4 4M7 4H3v3a4 4 0 0 0 4 4m5 3v6m-5 1h10"/>',
        user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3Z"/>',
        people:'<circle cx="9" cy="7" r="4"/><path d="M2 21v-3a7 7 0 0 1 14 0v3ZM17 3a4 4 0 0 1 0 8m2 3a6 6 0 0 1 3 5v2"/>',
        arrow:'<path d="M20 12H4m6-6-6 6 6 6"/>',
        plus:'<path d="M12 5v14M5 12h14"/>',
        close:'<path d="m6 6 12 12M18 6 6 18"/>',
        play:'<path d="m8 4 13 8-13 8Z"/>',
        pause:'<rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/>',
        stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',
        reset:'<path d="M4 11a8 8 0 1 1 2 6M4 4v7h7"/>',
        expand:'<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
        check:'<path d="m5 12 4 4L19 6"/>',
        flame:'<path d="M13 2c1 6 7 8 7 13a8 8 0 0 1-16 0c0-4 2-7 5-9 0 3 1 4 2 4 2-2 2-5 2-8Z"/>',
        leaf:'<path d="M20 3C7 2 3 7 4 14s10 8 14 1c2-3 2-8 2-12ZM4 22l10-12"/>',
        shield:'<path d="m12 2 9 4v6c0 6-9 10-9 10S3 18 3 12V6Zm-4 10 3 3 5-6"/>',
        compass:'<circle cx="12" cy="12" r="10"/><path d="m16 8-2 6-6 2 2-6Z"/>',
        moon:'<path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/>',
        target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'
    };
    const icon = (name, cls = '') => `<svg class="studio-icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.spark}</svg>`;
    const workspaceIcons = {
        add:'plus', auto_awesome:'spark', checklist:'note', emoji_events:'trophy', filter_alt_off:'close',
        fullscreen:'expand', group:'people', groups:'people', military_tech:'trophy', person:'user',
        psychology:'spark', replay:'reset', school:'book', task_alt:'check', touch_app:'target',
        undo:'reset', verified_user:'shield', workspace_premium:'trophy', check_circle:'check', self_improvement:'leaf',
        play_arrow:'play', play_circle:'play', edit_note:'note', edit_calendar:'note',
        event_available:'calendar', style:'cards', calendar_month:'calendar', leaderboard:'trophy',
        forum:'chat', monitoring:'chart', event_note:'calendar', menu_book:'book',
        date_range:'calendar', today:'calendar', rocket_launch:'spark', bolt:'spark'
    };
    const workspaceIcon = name => `<span class="material-symbols-outlined" aria-hidden="true">${icon(workspaceIcons[name] || name, 'workspace-icon')}</span>`;
    let ready = false;
    const mobileTabForRoute = route => {
        if(route==='coaching')return Storage.getCurrentUser()?.accountType==='advisor'?'dashboard':'coaching';
        if (['dashboard','stats','pomodoro','schedule','profile'].includes(route)) return route;
        if (route === 'study-rooms') return 'study-rooms';
        if (['chat','admin','legal','subscription'].includes(route)) return 'profile';
        return 'stats';
    };
    const viewLabels = { dashboard:'امروزِ تو', pomodoro:'اتاق مطالعهٔ فردی', 'study-rooms':'اتاق مطالعهٔ گروهی', chat:'گفت‌وگو', schedule:'برنامه من', stats:'آمار و پیشرفت', 'ai-assistant':'هوش مصنوعی روند', flashcards:'فلش‌کارت', 'ai-writing':'کارگاه نوشتن', 'ai-research':'پژوهش', gamification:'لیگ و دوستان', coaching:'مشاوره', admin:'مدیریت پلتفرم', profile:'پروفایل', legal:'قوانین و حریم خصوصی' };

    function init() {
        if (!enabled() || ready) return;
        ready = true;
        document.documentElement.classList.add('studio-web');
        const mapping = { dashboard:'home', pomodoro:'timer', 'study-rooms':'people', schedule:'calendar', stats:'chart', chat:'chat', 'ai-assistant':'spark', flashcards:'cards', 'ai-writing':'note', 'ai-research':'compass', gamification:'trophy', coaching:'people', admin:'people', profile:'user', subscription:'trophy', exams:'book' };
        Object.entries(mapping).forEach(([name, glyph]) => {
            const nav = document.getElementById(`nav-${name}`);
            const oldIcon = nav?.querySelector('.material-symbols-outlined');
            if (oldIcon) oldIcon.outerHTML = icon(glyph);
            if (nav && nav.tagName !== 'BUTTON') {
                nav.setAttribute('role', 'button'); nav.tabIndex = 0;
                nav.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); nav.click(); } });
            }
        });
        const dashboardLabel = document.querySelector('#nav-dashboard > span');
        if (dashboardLabel) dashboardLabel.textContent = 'امروزِ تو';
        const individual = document.getElementById('nav-pomodoro');
        const group = document.getElementById('nav-study-rooms');
        const chat = document.getElementById('nav-chat');
        const mobileMenu = matchMedia('(max-width: 720px)');
        function orderMenu() {
            if (mobileMenu.matches) {
                document.getElementById('nav-dashboard').after(individual, chat, group);
            } else {
                document.getElementById('nav-dashboard').after(group, individual);
                document.getElementById('nav-stats').after(chat);
            }
            individual.querySelector('span').textContent = mobileMenu.matches ? 'مطالعهٔ فردی' : 'اتاق مطالعهٔ فردی';
            group.querySelector('span').textContent = mobileMenu.matches ? 'مطالعهٔ گروهی' : 'اتاق مطالعهٔ گروهی';
            chat.querySelector('span').textContent = mobileMenu.matches ? 'گفت‌وگو' : 'گفت‌وگو و یادداشت‌ها';
        }
        orderMenu();
        mobileMenu.addEventListener('change', orderMenu);
        document.querySelector('.menu-toggle-btn')?.setAttribute('aria-label', 'باز کردن منو');
        const sidebar = document.getElementById('sidebar');
        if (sidebar && !sidebar.querySelector('.studio-drawer-top')) {
            const top = document.createElement('div'); top.className = 'studio-drawer-top';
            top.innerHTML = `<button type="button" class="studio-drawer-close" aria-label="بستن منو" onclick="App.closeMobileSidebar()">${icon('close')}</button>`;
            sidebar.querySelector('.sidebar-header')?.append(top);
            const profile = document.createElement('button');
            profile.type = 'button';
            profile.className = 'drawer-profile';
            profile.innerHTML = `<span class="drawer-face" aria-hidden="true"></span><span class="drawer-identity"><strong dir="auto"></strong><small>پروفایل من</small></span><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>`;
            profile.onclick = () => { App.closeMobileSidebar(); App.navigate('profile'); };
            sidebar.append(profile);
            const mobileWeb = matchMedia('(max-width: 720px)').matches;
            sidebar.setAttribute('aria-hidden', String(mobileWeb)); sidebar.inert = mobileWeb;
            matchMedia('(max-width: 720px)').addEventListener('change', event => {
                if (!event.matches && sidebar.classList.contains('open')) window.App?.closeMobileSidebar();
                sidebar.inert = event.matches && !sidebar.classList.contains('open');
                sidebar.setAttribute('aria-hidden', String(event.matches && !sidebar.classList.contains('open')));
            });
        }
        document.querySelector('[onclick="App.toggleTheme()"]')?.setAttribute('aria-label', 'تغییر تم روشن و تاریک');
        const header = document.querySelector('.top-header');
        const mobileBrand = document.createElement('div'); mobileBrand.className = 'studio-mobile-brand';
        mobileBrand.innerHTML = '<img src="icons/ravand-64.png?v=2" width="31" height="31" alt=""><span>روند</span>';
        header?.insertBefore(mobileBrand, header.querySelector('.header-left'));
        const mobileNav = document.createElement('nav'); mobileNav.className = 'studio-mobile-nav'; mobileNav.setAttribute('aria-label','پیمایش اصلی');
        mobileNav.innerHTML = [['dashboard','home','خانه'],['stats','chart','آمار'],['pomodoro','timer','تمرکز'],['schedule','calendar','برنامه'],['profile','user','پروفایل']].map(([route,glyph,label])=>`<button type="button" data-mobile-route="${route}" aria-label="${label}" onclick="App.navigate('${route}')">${icon(glyph)}<span>${label}</span></button>`).join('');
        document.body.append(mobileNav);
        const initialMobileRoute = mobileTabForRoute(document.querySelector('.sidebar .nav-item.active')?.id?.replace(/^nav-/, '') || 'dashboard');
        mobileNav.querySelectorAll('button').forEach(button => {
            const active = button.dataset.mobileRoute === initialMobileRoute;
            button.classList.toggle('active', active);
            if (active) button.setAttribute('aria-current','page');
        });
        const crumb = document.createElement('div'); crumb.className = 'studio-breadcrumb';
        crumb.innerHTML = `<span>فضای یادگیری من</span><b aria-hidden="true">/</b><strong id="studio-page-name">${window.DarsyarPlatform?.native?'روند':'امروزِ تو'}</strong>`;
        header?.insertBefore(crumb, header.querySelector('.header-left'));
        const aiAvatar = document.querySelector('.ai-chat-header .ai-avatar');
        if (aiAvatar) aiAvatar.innerHTML = icon('spark');
        document.querySelector('#ai-chat-input')?.setAttribute('aria-label', 'پیام به هوش مصنوعی روند');
        document.querySelector('.btn-send-ai')?.setAttribute('aria-label', 'ارسال پیام');
    }

    function chatContext() {
        const user = Storage.getCurrentUser();
        const peer=document.getElementById('studio-chat-peer'),hint=document.getElementById('studio-chat-hint');
        if(peer)peer.textContent = user?.advisor?.name || 'گفتگو';
        if(hint)hint.textContent = '';
    }

    function enter(name) {
        document.querySelector('#sidebar .drawer-profile')?.setAttribute('aria-current', name === 'profile' ? 'page' : 'false');
        const mobileTab = mobileTabForRoute(name);
        document.querySelectorAll('.studio-mobile-nav button').forEach(button=>{
            const active=button.dataset.mobileRoute===mobileTab;
            button.classList.toggle('active',active);
            if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
        });
        const crumb = document.getElementById('studio-page-name'); if (crumb) crumb.textContent = window.DarsyarPlatform?.native ? 'روند' : (viewLabels[name] || 'روند');
        document.querySelectorAll('.sidebar .nav-item').forEach(item => item.setAttribute('aria-current', item.classList.contains('active') ? 'page' : 'false'));

    }

    function studyData() {
        const byDate = new Map();
        const add = (date, hours) => { if (date && Number.isFinite(Number(hours))) byDate.set(date, (byDate.get(date) || 0) + Math.max(0, Number(hours))); };
        (Storage.get('study_history', []) || []).forEach(row => add(row.date, row.hours || 0));
        (Storage.get('manual_reports', []) || []).filter(row => row.status !== 'missed').forEach(row => add(row.date, Number(row.minutes || 0) / 60));
        (Storage.get('room_study_history', []) || []).forEach(row => add(row.date, Number(row.hours || 0)));
        return byDate;
    }

    function todayTasks() {
        const day = (new Date().getDay() + 1) % 7, schedule = Storage.get('schedule', []) || [];
        return { day, tasks: (schedule[day]?.tasks || schedule[day]?.slots || []).filter(task => task?.subject) };
    }

    function dashboard() {
        const view = document.getElementById('view-dashboard'), user = Storage.getCurrentUser();
        if (!view || !user) return;
        let shell = view.querySelector('.studio-dashboard');
        if (!shell) { shell = document.createElement('div'); shell.className = 'studio-dashboard'; view.prepend(shell); }
        view.classList.add('studio-dashboard-ready');
        const {tasks} = todayTasks(), done = tasks.filter(task => task.status === 'completed').length, completion = tasks.length ? Math.round(done / tasks.length * 100) : 0;
        const data = studyData(), today = localDate();
        const goal = dailyGoal(data.get(today) || 0);
        const week = Array.from({length:7}, (_, i) => { const date = new Date(); date.setDate(date.getDate()-6+i); return data.get(localDate(date)) || 0; }).reduce((sum, hours) => sum + hours, 0);
        let cursor = new Date(), streak = 0;
        if (!(data.get(today) > 0)) cursor.setDate(cursor.getDate()-1);
        while (data.get(localDate(cursor)) > 0) { streak++; cursor.setDate(cursor.getDate()-1); }
        const dateLabel = new Intl.DateTimeFormat('fa-IR',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
        shell.innerHTML = `
            <header class="studio-page-heading studio-dashboard-heading" data-reveal><div class="studio-dashboard-heading-copy"><span class="studio-dashboard-heading-kicker">داشبورد مطالعه</span><h1>${esc(user.name || user.username)}</h1><p>برنامه و پیشرفت تو در یک نگاه</p></div><div class="studio-dashboard-heading-aside"><div class="studio-dashboard-date">${icon('calendar')}<span><small>امروز</small><strong>${esc(dateLabel)}</strong></span></div><button class="studio-button secondary" type="button" onclick="WebStudio.report()">${icon('plus')}ثبت گزارش مطالعه</button></div></header>
            <div class="studio-dashboard-top">
                <section class="studio-goal-band" data-reveal aria-label="هدف مطالعه روزانه">
                    <header><div><span class="studio-eyebrow">قدم امروز</span><h2>هدف مطالعه</h2></div><button type="button" class="studio-goal-edit" onclick="Dashboard.openEditGoalModal()" aria-label="تغییر هدف مطالعه روزانه">${icon('target')}<span>تغییر هدف</span></button></header>
                    <div class="studio-goal-summary"><div class="studio-goal-percent"><strong id="studio-goal-percent">${pd(goal.percent)}٪</strong><span>از هدف</span></div><div><span>مطالعه امروز</span><strong id="studio-goal-current">${studyDuration(goal.currentHours)}</strong></div><div><span>هدف روزانه</span><strong id="studio-goal-target">${goalLabel(goal.targetHours)}</strong></div></div>
                    <div class="studio-goal-track" role="progressbar" aria-label="پیشرفت هدف مطالعه امروز" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${goal.percent}"><span id="studio-goal-fill" style="width:${goal.percent}%"></span></div>
                </section>
                <section class="studio-day-metrics" aria-label="خلاصه مطالعه" data-reveal>${metric('timer','مطالعه امروز',studyDuration(data.get(today)||0),'','violet')}${metric('chart','۷ روز گذشته',studyDuration(week),'','mint')}${metric('flame','روزهای پیوسته',pd(streak),'روز','coral')}</section>
            </div>
            <div class="studio-dashboard-grid">
                <section class="studio-panel studio-plan" data-reveal><header><div><span class="studio-eyebrow">قدم به قدم</span><h2>برنامه امروز</h2></div><button class="studio-text-button" type="button" onclick="App.navigate('schedule')">برنامه کامل${icon('arrow')}</button></header><div class="studio-task-list">${tasks.slice(0,4).map((task,i) => `<button type="button" class="studio-task ${task.status === 'completed' ? 'is-done':''}" onclick="WebStudio.editTask(${i})"><span class="studio-task-marker">${task.status === 'completed' ? icon('check') : pd(String(i+1).padStart(2,'0'))}</span><span class="studio-task-copy"><strong>${esc(task.subject)}</strong><small>${esc(task.note || 'برای مشاهده و ویرایش کلیک کن')}</small></span><span class="studio-task-time">${pd(task.durationMinutes || 60)}<small>دقیقه</small></span>${icon('arrow')}</button>`).join('') || `<div class="studio-empty">${icon('calendar')}<strong>امروزت هنوز یک صفحه سفید است.</strong><p>اولین تسک را بنویس؛ لازم نیست برنامه‌ات از همان اول کامل باشد.</p><button class="studio-button secondary" type="button" onclick="WebStudio.editTask(-1)">${icon('plus')}اولین تسک من</button></div>`}</div>${tasks.length ? `<footer><span>${pd(done)} از ${pd(tasks.length)} تسک انجام شده</span><div class="studio-mini-track"><i style="width:${completion}%"></i></div></footer>` : ''}</section>
            </div><button type="button" class="studio-chat-strip" data-reveal onclick="App.navigate('chat')"><span class="studio-chat-strip-icon">${icon('chat')}</span><span class="studio-chat-strip-copy"><strong>${Storage.isManager()?'گفت‌وگو با دانش‌آموزان':'گفت‌وگو با مشاور'}</strong><small>${Storage.isManager()?'پیام‌ها و گزارش‌های دانش‌آموزانت را ببین':user.advisor?`پیام مستقیم به ${esc(user.advisor.name || user.advisor.username)}`:'گفت‌وگو و یادداشت‌ها در یک جا'}</small></span><span class="studio-chat-strip-action">بازکردن${icon('arrow')}</span></button>`;
    }

    function studyDuration(hours) { const seconds=Math.round(Math.max(0,Number(hours)||0)*3600); return `${pd(Math.floor(seconds/3600))} ساعت و ${pd(Math.floor(seconds%3600/60))} دقیقه`; }
    function dailyGoal(currentHours) {
        const storedHours = Number(Storage.getSettings().dailyGoalHours);
        const targetHours = Number.isFinite(storedHours) && storedHours > 0 ? storedHours : 4;
        return { currentHours:Math.max(0,Number(currentHours)||0), targetHours, percent:Math.min(100,Math.round((Math.max(0,Number(currentHours)||0)/targetHours)*100)) };
    }
    function goalLabel(hours) {
        const minutes=Math.round(hours*60), h=Math.floor(minutes/60), m=minutes%60;
        return `${pd(h)} ساعت${m ? ` و ${pd(m)} دقیقه` : ''}`;
    }
    function refreshGoal() {
        const fill=document.getElementById('studio-goal-fill');
        if(!fill)return;
        const goal=dailyGoal(studyData().get(localDate())||0);
        fill.style.width=`${goal.percent}%`;
        fill.parentElement.setAttribute('aria-valuenow',String(goal.percent));
        document.getElementById('studio-goal-percent').textContent=`${pd(goal.percent)}٪`;
        document.getElementById('studio-goal-current').textContent=studyDuration(goal.currentHours);
        document.getElementById('studio-goal-target').textContent=goalLabel(goal.targetHours);
    }
    function metric(glyph,label,value,unit,tone) { return `<article class="studio-metric ${tone}"><span class="studio-metric-icon">${icon(glyph)}</span><div><small>${label}</small><strong>${value}<em>${unit}</em></strong></div>${icon('arrow','studio-metric-arrow')}</article>`; }
    function editTask(index) { const {day} = todayTasks(); App.navigate('schedule'); Schedule.openEditTaskModal(day,index); }
    function report() { App.navigate('schedule'); window.PlanLog.open(); }
    function focusNext() { const task = todayTasks().tasks.find(row=>row.status!=='completed'); StudyChoice.open(task); }

    function preparePomodoro() {
        if (!enabled()) return;
        const view = document.getElementById('view-pomodoro');
        if (!view || view.classList.contains('studio-focus-ready')) return;
        view.classList.add('studio-focus-ready');
        const container = view.querySelector('.pomodoro-container');
        const modes = container.querySelector('.pomodoro-modes-nav'), dial = container.querySelector('.pomo-dial-wrap'), controls = container.querySelector('.pomo-controls-row');
        const taskPill = document.getElementById('pomo-active-task-label').parentElement;
        const listCard = document.getElementById('pomo-tasks-list').closest('.content-card');
        const selectCard = document.getElementById('pomo-task-selector').closest('.content-card');
        const statsCard = document.getElementById('pomo-stat-today-sessions').closest('.content-card');
        const stage = document.createElement('section'); stage.className = 'studio-focus-stage studio-focus-unified'; stage.setAttribute('data-reveal','');
        const heading = document.createElement('header'); heading.className = 'studio-focus-unified-header';
        heading.innerHTML = `<span><i aria-hidden="true"></i>تمرکز</span><button type="button" onclick="Pomodoro.openSettings()" aria-label="تنظیم زمان و اعلان">${icon('timer')}<span>تنظیمات</span></button>`;
        const kicker = document.createElement('span'); kicker.className = 'studio-focus-kicker'; kicker.innerHTML = 'یک کار، یک بازهٔ آرام';
        stage.append(heading,kicker,modes,dial,taskPill);
        taskPill.className = 'studio-active-task'; taskPill.removeAttribute('style');
        const changeTask = document.createElement('button'); changeTask.type='button'; changeTask.className='studio-focus-change-task'; changeTask.textContent='تغییر تسک'; changeTask.addEventListener('click',()=>document.getElementById('pomo-task-selector')?.focus()); taskPill.append(changeTask);
        selectCard.classList.add('studio-focus-selection'); listCard.classList.add('studio-focus-checklist'); statsCard.classList.add('studio-focus-stats');
        const taskDetails=document.createElement('details');taskDetails.className='studio-focus-task-details';taskDetails.innerHTML='<summary>تسک‌های من و افزودن تسک</summary>';taskDetails.append(listCard);
        const tip = document.createElement('p'); tip.className = 'studio-focus-tip'; tip.textContent = 'گوشی را کنار بگذار؛ پایان جلسه خبرت می‌کنیم.';
        stage.append(selectCard,controls,tip,taskDetails,statsCard);
        container.replaceChildren(stage);
        controls.firstElementChild.innerHTML=icon('reset');
        controls.lastElementChild.innerHTML=icon('expand');
        document.querySelector('#pomo-tasks-list')?.parentElement.querySelector('input')?.setAttribute('aria-label','عنوان کار جدید');
        document.getElementById('pomo-task-selector')?.setAttribute('aria-label','انتخاب تسک از برنامه امروز');
        controls.querySelectorAll('button[title]').forEach(button => button.setAttribute('aria-label',button.title));
        const input = document.getElementById('input-pomo-new-task'); input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();Pomodoro.addTaskSubmit();}});
    }

    function timerState(state,mode) {
        if (!enabled()) return;
        const view = document.getElementById('view-pomodoro'); if (!view) return;
        view.dataset.timerState = state; view.dataset.timerMode = mode;
        const label = view.querySelector('.pomo-status-label');
        if (label) label.textContent = state==='running' ? (mode==='work'?'در حال تمرکز':'نوبت استراحت توست') : state==='paused'?'هر وقت آماده‌ای، ادامه بده':'آماده یک شروع تازه';
    }
    return { enabled, init, icon, workspaceIcon, dashboard, refreshGoal, enter, chatContext, editTask, report, focusNext, preparePomodoro, timerState };
})();
window.WebStudio = WebStudio;
