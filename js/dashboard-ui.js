/* Responsive dashboard layer. Reads the app's existing state and forwards actions to existing modules. */
(function () {
    'use strict';
    const dayNames = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
    const fa = value => window.Utils?.toPersianDigits ? Utils.toPersianDigits(value) : String(value ?? '');
    const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    const icon = name => WebStudio.workspaceIcon(name);
    const indexToday = () => (new Date().getDay() + 1) % 7;
    const localIso = date => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(date);
    const dateOffset = offset => { const date = new Date(); date.setHours(12, 0, 0, 0); date.setDate(date.getDate() + offset); return date; };
    const duration = hours => { const mins = Math.round(Number(hours || 0) * 60); return mins < 60 ? `${fa(mins)} دقیقه` : `${fa(Math.floor(mins / 60))} ساعت${mins % 60 ? ` و ${fa(mins % 60)} دقیقه` : ''}`; };
    const dayLabel = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { weekday: 'long', day: 'numeric', month: 'long' });
    let root;

    function getModel() {
        const history = window.Stats?.getData?.().history || [];
        const hoursByDate = new Map(history.map(item => [item.date, Number(item.hours || 0)]));
        const week = Array.from({ length: 7 }, (_, i) => ({ date: dateOffset(i - 6), hours: hoursByDate.get(localIso(dateOffset(i - 6))) || 0 }));
        const days = window.Schedule?.getOwnDays?.() || [];
        const tasks = days[indexToday()]?.tasks || [];
        const settings = window.Storage?.getSettings?.() || {};
        return {
            user: window.Storage?.getCurrentUser?.() || {}, history, week, tasks,
            todayHours: hoursByDate.get(localIso(new Date())) || 0,
            goal: Number(settings.dailyGoalHours) > 0 ? Number(settings.dailyGoalHours) : 4,
        };
    }

    let live, timer, pending;
    function showLive() {
        const card=root.querySelector('.ds-live');
        if (!card) return;
        const total=live?.studying||0;
        card.classList.toggle('is-live',total>0);
        card.querySelector('strong').textContent=total ? fa(total)+' نفر در حال مطالعه' : 'اتاق‌های مطالعه';
        card.querySelector('small').textContent=total
            ? 'تو هم به جمعشون بپیوند'
            : 'در اتاق‌ها و لیگ، با بقیه رقابت کن!';
    }
    const visible=()=>!document.hidden && root.closest('#view-dashboard.active');
    async function refreshLive() {
        clearTimeout(timer);
        pending?.abort();
        if (!visible()) { live=null; showLive(); return; }
        const controller=pending=new AbortController();
        const timeout=setTimeout(()=>controller.abort(),9000);
        try {
            const response=await fetch('/api/community?rooms=1',{method:'POST',cache:'no-store',
                headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'live'}),signal:controller.signal});
            if (!response.ok) throw Error();
            const data=await response.json();
            if (!Number.isSafeInteger(data.studying)||data.studying<0) throw Error();
            if (pending===controller) live=data;
        } catch {
            if (pending===controller) live=null;
        } finally {
            clearTimeout(timeout);
            if (pending===controller && visible()) {
                showLive();
                timer=setTimeout(refreshLive,30000);
            }
        }
    }

    function mount() {
        const view = document.getElementById('view-dashboard');
        if (!view) return false;
        if (root?.isConnected) return true;
        root = document.createElement('div'); root.id = 'dashboard-story-ui'; root.className = 'dashboard-story-ui';
        view.prepend(root); root.addEventListener('click', onClick);
        document.documentElement.classList.add('dashboard-story-on');
        new MutationObserver(refreshLive).observe(view,{attributes:true,attributeFilter:['class']});
        document.addEventListener('visibilitychange',refreshLive);
        queueMicrotask(refreshLive);
        return true;
    }

    function paint() {
        if (!mount()) return;
        const m = getModel(), completed = m.tasks.filter(task => task.status === 'completed').length;
        const pct = Math.min(100, Math.round(m.todayHours / m.goal * 100));
        const max = Math.max(.5, ...m.week.map(day => day.hours));
        const shortcuts = [
            ['chat','گفت‌وگو'],['study-rooms','اتاق مطالعه'],['ai-assistant','هوش مصنوعی'],['flashcards','فلش‌کارت'],
            ['gamification','لیگ'],['coaching','مشاور من'],['report','ثبت گزارش'],['settings','تنظیمات']
        ];
        root.innerHTML = `
            <section class="ds-hero">
                <div class="clay-welcome">
                    <div><h1>امروز رو قوی<br>شروع کن!</h1>
                    <button class="clay-start" type="button" data-go="pomodoro">${icon('play_arrow')} شروع مطالعه</button></div>
                </div>
            </section>
            <section class="ds-goal"><div class="ds-progress-ring" style="--progress:${pct}"><span><b>${fa(pct)}٪</b><small>هدف امروز</small></span></div><div class="ds-goal-copy"><small>مطالعه‌ی امروز</small><strong>${duration(m.todayHours)}</strong><span>از ${duration(m.goal)}</span></div><button type="button" data-act="goal" aria-label="تغییر هدف مطالعه">${icon('tune')}</button></section>
            <button type="button" class="ds-live" data-go="study-rooms">
                <span class="ds-live-icon" aria-hidden="true">${icon('groups')}</span>
                <span class="ds-live-label" aria-live="polite"><strong>اتاق‌های مطالعه</strong><small>برای مطالعه‌ی گروهی وارد شو</small></span>
                <span class="ds-live-link">ورود به سالن ${icon('chevron_left')}</span>
            </button>
            <nav class="clay-launcher" aria-label="دسترسی سریع">
                ${shortcuts.map(([route,label],i)=>`<button type="button" ${['settings','report'].includes(route)?'data-act':'data-go'}="${route}"><i aria-hidden="true" style="background-position:${(3-i%4)*100/3}% ${i<4?0:100}%"></i>${label}</button>`).join('')}
            </nav>
            <section class="ds-card ds-plan"><header><div><h2>برنامه‌ی امروز</h2><p>${m.tasks.length ? `${fa(completed)} از ${fa(m.tasks.length)} تسک انجام شده` : 'برنامه‌ی امروز هنوز خالی است'}</p></div><button type="button" data-go="schedule">مشاهده برنامه ${icon('chevron_left')}</button></header>
                ${m.tasks.length ? `<div class="ds-plan-progress"><i style="width:${Math.round(completed / m.tasks.length * 100)}%"></i></div><ul>${m.tasks.slice(0, 5).map((task, index) => `<li class="${task.status === 'completed' ? 'is-done' : ''}"><button type="button" class="ds-check" data-complete="${esc(task.id)}" data-day="${indexToday()}" aria-label="ثبت گزارش ${esc(task.subject)}" role="checkbox" aria-checked="${task.status === 'completed'}" ${task.status === 'completed' ? 'disabled' : ''}><span class="ds-task-mark">${task.status === 'completed' ? icon('check') : ''}</span></button><span class="ds-task-copy"><strong>${esc(task.subject)}</strong><small>${fa(task.durationMinutes || 60)} دقیقه${task.note ? ` · ${esc(task.note)}` : ''}</small></span><button type="button" data-focus="${index}" aria-label="شروع تمرکز برای ${esc(task.subject)}" ${task.status === 'completed' ? 'disabled' : ''}>${icon('timer')}</button></li>`).join('')}</ul>` : `<div class="ds-empty">${icon('edit_calendar')}<p>برای شروع، یک تسک کوتاه به برنامه‌ی امروزت اضافه کن.</p><button type="button" data-act="addtask">افزودن تسک</button></div>`}
            </section>
            <section class="ds-card ds-week"><header><div><h2>روند ۷ روز گذشته</h2><p>${duration(m.week.reduce((sum, day) => sum + day.hours, 0))} مطالعه</p></div><button type="button" data-go="stats">آمار کامل ${icon('chevron_left')}</button></header><div class="ds-week-bars">${m.week.map((day, index) => `<div class="${index === 6 ? 'today' : ''}" title="${duration(day.hours)}"><span><i style="height:${Math.max(day.hours ? 6 : 0, day.hours / max * 100)}%"></i></span><small>${dayNames[(day.date.getDay() + 1) % 7]}</small></div>`).join('')}</div></section>
`;
        window.Showcase?.mount(root);
        showLive();
    }

    async function onClick(event) {
        const button = event.target.closest('[data-go],[data-act],[data-focus],[data-complete]'); if (!button || !root.contains(button)) return;
        if (button.dataset.complete) {
            const day = Number(button.dataset.day);
            const task = Schedule.getOwnDays()[day]?.tasks.find(t => t.id === button.dataset.complete);
            if (!task || task.status === 'completed') return paint();
            return StudyFlow.completeOwn(day, task, button);
        }
        if (button.dataset.go) return window.App?.navigate(button.dataset.go);
        if (button.dataset.focus != null) return window.Schedule?.launchPomoForTask(indexToday(), Number(button.dataset.focus));
        if (button.dataset.act === 'goal') return window.Dashboard?.openEditGoalModal();
        if (button.dataset.act === 'addtask') return window.Schedule?.openEditTaskModal(indexToday(), -1);
        if (button.dataset.act === 'report') return window.PlanLog?.open();
        if(button.dataset.act==='settings'){
            window.App.navigate('profile');
            requestAnimationFrame(()=>document.querySelector('.pf-design')?.scrollIntoView({block:'center'}));
        }
    }
    document.addEventListener('dashboard:rendered', paint);
})();
