/**
 * StudyMate Pro - Pomodoro Focus Timer & Study Session Tracker
 */

const Pomodoro = (function () {
    let autoCycle = true;
    let timerState = 'idle'; // 'running', 'paused', 'idle'
    let currentMode = 'work'; // 'work', 'shortBreak', 'longBreak'
    let timeLeft = 40 * 60;
    let totalDuration = 40 * 60;
    let timerInterval = null;
    let autoSaveInterval = null;
    let timerEndsAt = null;
    let secondsStudiedThisSession = 0;
    let currentTaskName = 'مطالعه و تمرکز آزاد';
    let currentTaskId = null;
    let visibilityListenerReady = false;
    const NOTIFICATION_ID = 25025;

    let owner=null,session=null,chain=Promise.resolve(),offset=0;
    function clearClock(){
        clearInterval(timerInterval);
        clearInterval(autoSaveInterval);
        timerState='idle';
        timerInterval=null;
        timerEndsAt=null;
        secondsStudiedThisSession=0;
    }
    function sync(event){
        const account=owner;
        if(!account)return Promise.resolve();
        const key='ravand:stop:'+account;
        if(event?.type==='pause')try{localStorage.setItem(key,JSON.stringify(event))}catch{}
        chain=chain.catch(()=>{}).then(async()=>{
            if(account!==owner)return;
            const response=await fetch('/api/study-progress',{method:'POST',headers:{'Content-Type':'application/json'},
                body:JSON.stringify({source:'clock',event,expectedUser:account}),keepalive:true,
                signal:globalThis.AbortSignal?.timeout?.(15000)});
            const result=await response.json();
            if(account!==owner||Storage.getCurrentUser()?.username!==account)return;
            if(response.status===409||response.ok){
                try{if(event?.type==='pause'&&JSON.parse(localStorage.getItem(key))?.id===event.id)localStorage.removeItem(key)}catch{}
            }
            if(!response.ok){
                if(response.status===409&&event){
                    clearClock();
                    session=null;
                    sync();
                }
                throw Error(result.error||'ذخیره زمان انجام نشد.');
            }
            offset=result.now-Date.now();
            Storage.applyServerData(result.data);
            const p=result.data.personal_timer;
            if(!event||event.id===session){
                if(!event&&timerState==='paused'&&p?.running&&p.id===session)return;
                session=p?.id||null;
                if(p?.running&&event?.type!=='pause'&&(!event||timerState!=='paused')){
                    autoCycle=p.auto!==false;
                    currentTaskName=p.subject;
                    currentTaskId=p.taskId;
                    currentMode=p.mode;
                    timerEndsAt=p.until-offset;
                    timeLeft=Math.max(0,Math.ceil((p.until-result.now)/1000));
                    timerState='running';
                    totalDuration=currentMode==='work'?p.work:p.rest;
                    if(!timerInterval||!event)arm();
                    syncTaskDisplay();
                }else if(event?.type!=='pause'&&timerState==='running')clearClock();
                if(p?.expired&&event)Utils.showToast('ارتباط طولانی قطع بود. زمان باقی‌مانده را در گزارش دستی ثبت کن.','info');
                updateControlButtons();
                updateDisplay();
            }
            if(document.querySelector('#view-dashboard.active')) Dashboard.init();
            if(document.querySelector('#view-stats.active')) Stats.init();
        }).catch(error=>{
            if(account===owner&&event?.type==='start'&&event.id===session){
                clearClock();
                updateControlButtons();
                if(error.name!=='Error')Utils.showToast('شروع جلسه تأیید نشد. پس از اتصال، وضعیت تایمر را بررسی کن.','error');
                sync();
            }
            if(account===owner)Utils.showToast(error.name==='Error'?error.message:'ارتباط با تایمر برقرار نشد. اتصال را بررسی کن.','error');
        });
        return chain;
    }
    function arm(){
        clearInterval(timerInterval);
        clearInterval(autoSaveInterval);
        timerInterval=setInterval(reconcileTimer,1000);
        autoSaveInterval=setInterval(()=>sync({type:'tick',id:session}),30000);
    }
    function restore(){
        const user=Storage.getCurrentUser()?.username||null;
        if(user!==owner){
            clearClock();
            timerInterval=null;
            owner=user;
            session=null;
            currentTaskName='مطالعه و تمرکز آزاد';
            currentTaskId=null;
            currentMode='work';
        }
        if(!owner)return;
        let pending;
        try{pending=JSON.parse(localStorage.getItem('ravand:stop:'+owner))}catch{}
        if(pending)sync(pending);
        const p=Storage.get('personal_timer');
        session=p?.id||null;
        if(p?.running&&!pending){clearClock();sync({type:'tick',id:p.id});}
        else if(pending)sync();
    }
    if(typeof window.addEventListener==='function')window.addEventListener('online',restore);
    function init() {
        window.WebStudio?.preparePomodoro();
        loadSettings();
        renderSettings();
        renderTasks();
        renderStats();
        updateDisplay();
        updateControlButtons();
        setupScheduleTaskOptions();
        document.dispatchEvent(new CustomEvent('pomodoro:rendered'));
        if (!visibilityListenerReady) {
            document.addEventListener('visibilitychange', reconcileTimer);
            document.addEventListener('fullscreenchange', () => {
                if (!document.fullscreenElement) document.getElementById('focus-fullscreen-overlay')?.classList.remove('active');
            });
            visibilityListenerReady = true;
        }
    }

    function renderSettings() {
        const settings = Storage.getSettings();
        const values = { 'pomo-setting-work': settings.pomodoroWork || 40, 'pomo-setting-short': settings.pomodoroShortBreak || 10, 'pomo-setting-long': settings.pomodoroLongBreak || 15 };
        Object.entries(values).forEach(([id, value]) => { const input = document.getElementById(id); if (input) input.value = value; });
    }

    async function saveTimerSettings() {
        const settings = { ...Storage.getSettings() };
        settings.pomodoroWork = Math.min(180, Math.max(1, Number(document.getElementById('pomo-setting-work')?.value) || 40));
        settings.pomodoroShortBreak = Math.min(60, Math.max(1, Number(document.getElementById('pomo-setting-short')?.value) || 10));
        settings.pomodoroLongBreak = Math.min(120, Math.max(1, Number(document.getElementById('pomo-setting-long')?.value) || 15));
        try { await Storage.saveConfirmed('settings',settings); }
        catch (error) { Utils.showToast(error.message || 'ذخیره تنظیمات انجام نشد.', 'error'); return; }
        resetTimer(); loadSettings(); timeLeft = totalDuration; updateDisplay();
        Utils?.closeModal('modal-pomodoro-settings');
        Utils?.showToast('زمان‌های تمرکز و استراحت به‌روز شدند.', 'success');
    }

    function openSettings() {
        renderSettings();
        Utils?.openModal('modal-pomodoro-settings');
    }

    function localNotifications() {
        if (!window.DarsyarPlatform?.native) return null;
        return window.Capacitor?.Plugins?.LocalNotifications || null;
    }

    async function scheduleCompletionNotification() {
        const notifications = localNotifications();
        if (!notifications || !timerEndsAt) return;
        try {
            const permission = await notifications.checkPermissions();
            const status = permission.display === 'granted' ? permission : await notifications.requestPermissions();
            if (status.display !== 'granted') return;
            await notifications.createChannel?.({ id: 'pomodoro', name: 'پایان پومودورو', description: 'اعلان پایان زمان تمرکز و استراحت', importance: 5, visibility: 1, vibration: true, sound: 'default' });
            await notifications.cancel({ notifications: [{ id: NOTIFICATION_ID }] });
            await notifications.schedule({ notifications: [{
                id: NOTIFICATION_ID,
                title: currentMode === 'work' ? 'زمان تمرکز تمام شد' : 'زمان استراحت تمام شد',
                body: currentMode === 'work' ? 'عالی بود! حالا چند دقیقه استراحت کن.' : 'زمان مطالعه شروع شد.',
                channelId: 'pomodoro',
                sound: 'default',
                schedule: { at: new Date(timerEndsAt), allowWhileIdle: true },
                extra: { destination: 'pomodoro' }
            }] });
        } catch (error) {
            console.warn('Pomodoro notification could not be scheduled.', error);
        }
    }

    async function cancelCompletionNotification() {
        const notifications = localNotifications();
        if (!notifications) return;
        try { await notifications.cancel({ notifications: [{ id: NOTIFICATION_ID }] }); } catch (_) {}
    }

    function reconcileTimer() {
        if (timerState !== 'running' || !timerEndsAt) return;
        const now = Date.now();
        let changed=false;
        // Anchor every transition to its scheduled time, even after a throttled tab wakes up.
        while (now >= timerEndsAt) {
            if (currentMode === 'work') {
                secondsStudiedThisSession += timeLeft;
                if(owner)sync({type:'tick',id:session});else if(secondsStudiedThisSession>0)saveProgressToHistory(secondsStudiedThisSession,timerEndsAt);
                secondsStudiedThisSession=0;
                Storage.addXP(25);
                if(!owner)incrementSessionsToday(timerEndsAt);
            }
            currentMode=currentMode==='work'?'shortBreak':'work';
            loadSettings();
            timeLeft=totalDuration;
            if(!autoCycle){
                if(owner && currentMode==='work')sync({type:'tick',id:session});
                clearClock();
                document.querySelectorAll('.pomo-tab-btn').forEach(btn=>btn.classList.toggle('active',btn.id==='pomo-tab-'+currentMode));
                updateDisplay();updateControlButtons();renderStats();
                if(Storage.getSettings().soundEnabled!==false)Utils.playSound('timerEnd');
                return;
            }
            timerEndsAt+=totalDuration*1000;
            changed=true;
        }
        const remaining=Math.max(0,Math.ceil((timerEndsAt-now)/1000));
        if(currentMode==='work')secondsStudiedThisSession+=Math.max(0,timeLeft-remaining);
        timeLeft=remaining;
        if(changed){
            document.querySelectorAll('.pomo-tab-btn').forEach(btn=>btn.classList.toggle('active',btn.id==='pomo-tab-'+currentMode));
            scheduleCompletionNotification();
            updateControlButtons();
            renderStats();
            if(typeof Utils!=='undefined'){
                if(Storage.getSettings().soundEnabled!==false&&!window.DarsyarPlatform?.native)Utils.playSound('timerEnd');
                Utils.showToast(currentMode==='work'?'دور بعدی مطالعه شروع شد.':'مطالعه ثبت شد؛ وقت استراحته!','success');
            }
        }
        updateDisplay();
    }

    function loadSettings() {
        const settings = Storage.getSettings();
        const workMin = settings.pomodoroWork || 40;
        const shortMin = settings.pomodoroShortBreak || 10;
        const longMin = settings.pomodoroLongBreak || 15;

        if (currentMode === 'work') {
            totalDuration = Math.max(1, Number(workMin)||40) * 60;
        } else if (currentMode === 'shortBreak') {
            totalDuration = Math.max(1, Number(shortMin)||10) * 60;
        } else if (currentMode === 'longBreak') {
            totalDuration = longMin * 60;
        }

        if (timerState === 'idle') {
            timeLeft = totalDuration;
        }
    }

    function switchMode(mode) {
        if (timerState === 'running') {
            if (!confirm('آیا مایلید جلسه در حال اجرا را متوقف و حالت را تغییر دهید؟')) {
                return;
            }
            pauseTimer();
        }

        currentMode = mode;
        timerState = 'idle';
        loadSettings();
        timeLeft = totalDuration;

        // Update tab styling
        document.querySelectorAll('.pomo-tab-btn').forEach(btn => btn.classList.remove('active'));
        const activeBtn = document.getElementById(`pomo-tab-${mode}`);
        if (activeBtn) activeBtn.classList.add('active');

        updateDisplay();
        if (typeof Utils !== 'undefined') {
            Utils.playSound('click');
        }
    }

    function startTimer() {
        if (timerState === 'running') return;
        if(!owner&&Storage.getCurrentUser?.())restore();
        if(owner&&typeof navigator!=='undefined'&&navigator.onLine===false){
            Utils.showToast('برای شروع جلسه به اینترنت وصل شو.','error');
            return;
        }
        timerState = 'running';
        timerEndsAt = Date.now() + (timeLeft * 1000);
        updateControlButtons();
        scheduleCompletionNotification();

        if (typeof Utils !== 'undefined') {
            Utils.playSound('click');
        }

        if(owner){
            const previous=session,settings=Storage.getSettings();
            session=crypto.randomUUID();
            autoCycle=settings.autoCycle!==false;
            sync({type:'start',auto:autoCycle,previous,id:session,seconds:timeLeft,mode:currentMode,
                work:(settings.pomodoroWork||40)*60,rest:(settings.pomodoroShortBreak||10)*60,taskId:currentTaskId,subject:currentTaskName});
            arm();
            return;
        }
        timerInterval = setInterval(reconcileTimer, 1000);

        // Auto-save every 30 seconds
        if (autoSaveInterval) clearInterval(autoSaveInterval);
        autoSaveInterval = setInterval(() => {
            if (currentMode === 'work' && secondsStudiedThisSession >= 30) {
                saveProgressToHistory(secondsStudiedThisSession);
                secondsStudiedThisSession = 0;
            }
        }, 30000);
    }

    function pauseTimer() {
        if (timerState !== 'running') return;
        if(owner){sync({type:'pause',id:session,at:Date.now()+offset});secondsStudiedThisSession=0;}
        timerState = 'paused';
        clearInterval(timerInterval);
        clearInterval(autoSaveInterval);
        timerEndsAt = null;
        cancelCompletionNotification();
        updateControlButtons();

        if (currentMode === 'work' && secondsStudiedThisSession > 0) {
            saveProgressToHistory(secondsStudiedThisSession);
            secondsStudiedThisSession = 0;
        }

        if (typeof Utils !== 'undefined') {
            Utils.playSound('click');
        }
    }

    function resetTimer() {
        pauseTimer();
        timerState = 'idle';
        timeLeft = totalDuration;
        secondsStudiedThisSession = 0;
        updateDisplay();
        updateControlButtons();
    }

    function saveProgressToHistory(seconds,at=Date.now()) {
        const minutes = seconds / 60;
        const hoursToAdd = minutes / 60;

        const now = new Date(at), today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(now), history = Storage.get('study_history', []);
        let todayItem = history.find(item => item.date === today);
        if (!todayItem) { todayItem = { date: today, hours: 0, sessions: 0 }; history.push(todayItem); }
        // Preserve whole seconds across frequent saves instead of rounding hours each time.
        todayItem.hours = (Math.round(Number(todayItem.hours || 0) * 3600) + Math.round(seconds)) / 3600;
        Storage.set('study_history', history);
        if (seconds > 0) {
            const records = Storage.get('focus_records', []);
            records.push({ id: crypto.randomUUID(), subject: currentTaskName, taskId: currentTaskId, seconds: Math.round(seconds), endedAt: now.toISOString() });
            Storage.set('focus_records', records.slice(-1000));
        }

        if (typeof Dashboard !== 'undefined') {
            Dashboard.init();
        }
    }

    function incrementSessionsToday(at=Date.now()) {
        const now = new Date(at), date = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(now), history = Storage.get('study_history', []);
        let today = history.find(item => item.date === date);
        if (!today) { today = { date, hours: 0, sessions: 0 }; history.push(today); }
        today.sessions = (today.sessions || 0) + 1;
        Storage.set('study_history', history);
    }

    function updateDisplay() {
        const timeDigitsEl = document.getElementById('pomo-display-time');
        const fsDigitsEl = document.getElementById('fs-pomo-time');
        const circleProgress = document.getElementById('pomo-circle-progress');

        const formatted = typeof Utils !== 'undefined' ? Utils.formatDuration(timeLeft) : `${Math.floor(timeLeft / 60)}:${timeLeft % 60}`;

        if (timeDigitsEl) timeDigitsEl.textContent = formatted;
        if (fsDigitsEl) fsDigitsEl.textContent = formatted;

        // SVG Circle stroke dashoffset
        if (circleProgress) {
            const circumference = 2 * Math.PI * 120; // r=120
            const progress = (totalDuration - timeLeft) / totalDuration;
            const offset = circumference * (1 - progress);
            circleProgress.style.strokeDasharray = `${circumference} ${circumference}`;
            circleProgress.style.strokeDashoffset = offset;
        }

        // Title update for tab awareness
        document.title = timerState === 'running' ? `(${formatted}) روند - تایمر پومودورو` : 'روند | همراه مسیر یادگیری';
        window.WebStudio?.timerState(timerState, currentMode);
    }

    function updateControlButtons() {
        const mainBtn = document.getElementById('btn-pomo-play');
        const fsMainBtn = document.getElementById('fs-btn-pomo-play');

        const isRunning = timerState === 'running';
        const label = window.WebStudio?.enabled()
            ? `${WebStudio.icon(isRunning?'pause':'play')} ${isRunning?'توقف موقت':'شروع تمرکز'}`
            : isRunning ? '<span class="material-symbols-outlined">pause</span> توقف موقت' : '<span class="material-symbols-outlined">play_arrow</span> شروع تمرکز';

        if (mainBtn) { mainBtn.innerHTML = label; mainBtn.setAttribute('aria-label',isRunning?'توقف موقت تایمر':'شروع یا ادامهٔ تمرکز'); }
        if (fsMainBtn) { fsMainBtn.innerHTML = label; fsMainBtn.setAttribute('aria-label',isRunning?'توقف موقت تایمر':'شروع یا ادامهٔ تمرکز'); }
        const view = document.getElementById('view-pomodoro');
        if (view) { view.dataset.timerState = timerState; view.dataset.timerMode = currentMode; }
        window.WebStudio?.timerState(timerState, currentMode);
    }

    function toggleTimer() {
        if (timerState === 'running') {
            pauseTimer();
        } else {
            startTimer();
        }
    }

    function enterFullscreenFocus() {
        const fs = document.getElementById('focus-fullscreen-overlay');
        if (fs) {
            syncTaskDisplay();
            fs.classList.add('active');
            if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(() => {});
            }
        }
    }

    function exitFullscreenFocus() {
        const fs = document.getElementById('focus-fullscreen-overlay');
        if (fs) {
            fs.classList.remove('active');
            if (document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            }
        }
    }

    function setupScheduleTaskOptions() {
        const select = document.getElementById('pomo-task-selector');
        if (!select) return;

        const schedule = Storage.get('schedule', []);
        const todayDayIndex = (new Date().getDay() + 1) % 7; // Saturday = 0 in Iranian calendar
        const todaySchedule = schedule[todayDayIndex];

        const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
        let optionsHtml = `<option value="مطالعه و تمرکز آزاد">مطالعه و تمرکز آزاد</option>`;
        const tasks = todaySchedule?.tasks || todaySchedule?.slots || [];
        if (tasks.length) {
            tasks.filter(task => task?.subject).forEach((task,index) => {
                optionsHtml += `<option value="${esc(task.subject)}" data-task-id="${esc(task.id || `task-${todayDayIndex}-${index}`)}">${esc(task.subject)} · ${Utils.toPersianDigits(task.durationMinutes || 60)} دقیقه</option>`;
            });
        }
        (Storage.get('pomo_tasks', []) || []).filter(task=>task.title && !task.done).forEach(task=>{
            optionsHtml += `<option value="${esc(task.title)}" data-task-id="${esc(task.id || '')}">${esc(task.title)}</option>`;
        });

        for (const picker of [select,document.getElementById('fs-pomo-task-selector')].filter(Boolean)) {
            picker.innerHTML = optionsHtml;
            if (![...picker.options].some(option => option.value === currentTaskName)) picker.add(new Option(currentTaskName, currentTaskName));
            selectCurrentOption(picker);
            picker.onchange = function () { selectTask(this.value,this.selectedOptions[0]?.dataset.taskId || null); };
        }
        syncTaskDisplay();
    }

    function selectCurrentOption(picker) {
        const match = currentTaskId && Array.from(picker.options).find(option => option.dataset.taskId === String(currentTaskId));
        if (match) picker.selectedIndex = match.index;
        else picker.value = currentTaskName;
    }

    function syncTaskDisplay() {
        for (const id of ['pomo-active-task-label','focus-task-name']) {
            const label=document.getElementById(id);if(label)label.textContent=currentTaskName;
        }
        for (const id of ['pomo-task-selector','fs-pomo-task-selector']) {
            const picker=document.getElementById(id);if(picker)selectCurrentOption(picker);
        }
    }

    function selectTask(name,id=null) {
        if (!name || name === currentTaskName && id === currentTaskId) return;
        const wasRunning=timerState==='running';
        if(wasRunning && timerEndsAt) {
            const remaining=Math.max(0,Math.ceil((timerEndsAt-Date.now())/1000));
            if(currentMode==='work') secondsStudiedThisSession+=Math.max(0,timeLeft-remaining);
            timeLeft=remaining;
            updateDisplay();
        }
        if(wasRunning) pauseTimer();
        currentTaskName=name;currentTaskId=id;
        syncTaskDisplay();
        if(wasRunning) startTimer();
    }

    function setTaskFromExternal(taskName, suggestedMinutes, taskId = null) {
        if (timerState === 'running' && !confirm('جلسه فعلی متوقف شود و تمرکز روی تسک جدید آغاز شود؟')) return;
        if (timerState === 'running') pauseTimer();
        currentTaskName = taskName;
        currentTaskId = taskId;
        syncTaskDisplay();
        if (suggestedMinutes) {
            const settings = Storage.getSettings(); settings.pomodoroWork = Math.min(180, Math.max(1, Number(suggestedMinutes))); Storage.saveSettings(settings);
            currentMode = 'work'; timerState = 'idle'; loadSettings(); timeLeft = totalDuration; renderSettings(); updateDisplay(); updateControlButtons();
            document.querySelectorAll('.pomo-tab-btn').forEach(button => button.classList.toggle('active', button.id === 'pomo-tab-work'));
        }
        setupScheduleTaskOptions();
        if (typeof Utils !== 'undefined') {
            Utils.showToast(`تسک «${taskName}» به تایمر پومودورو متصل شد.`, 'info');
        }
    }

    // Today's Task Checklist
    function renderTasks() {
        const container = document.getElementById('pomo-tasks-list');
        if (!container) return;

        const tasks = Storage.get('pomo_tasks', []);

        if (!tasks.length) {
            container.innerHTML = '<p class="pomo-empty-tasks">هنوز تسکی برای تمرکز ثبت نشده است.</p>';
            return;
        }

        const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
        container.innerHTML = tasks.map(t => `
            <div style="display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: var(--bg-surface); border-radius: var(--radius-md); margin-bottom: 8px; border: 1px solid var(--border-subtle);">
                <label style="display: flex; align-items: center; gap: 10px; cursor: pointer; text-decoration: ${t.done ? 'line-through' : 'none'}; color: ${t.done ? 'var(--text-dim)' : 'var(--text-main)'};">
                    <input type="checkbox" ${t.done ? 'checked' : ''} onchange="Pomodoro.toggleTaskDone('${t.id}')">
                    <span>${esc(t.title)}</span>
                </label>
                <button type="button" aria-label="حذف تسک" style="background: transparent; border: none; color: var(--danger); cursor: pointer;" onclick="Pomodoro.deleteTask('${t.id}')">
                    <span class="material-symbols-outlined" style="font-size: 18px;">delete</span>
                </button>
            </div>
        `).join('');
    }

    function addTaskSubmit() {
        const input = document.getElementById('input-pomo-new-task');
        if (!input || !input.value.trim()) return;

        const tasks = Storage.get('pomo_tasks', []);
        tasks.push({
            id: 't-' + Date.now(),
            title: input.value.trim(),
            done: false
        });

        Storage.set('pomo_tasks', tasks);
        input.value = '';
        renderTasks();
        setupScheduleTaskOptions();
        if (typeof Utils !== 'undefined') {
            Utils.playSound('click');
        }
    }

    function toggleTaskDone(id) {
        const tasks = Storage.get('pomo_tasks', []);
        const target = tasks.find(t => t.id === id);
        if (target) {
            target.done = !target.done;
            Storage.set('pomo_tasks', tasks);
            if (target.done) {
                Storage.addXP(10);
                if (typeof Utils !== 'undefined') {
                    Utils.showToast('آفرین! تسک انجام شد (+۱۰ XP)', 'success');
                }
            }
            renderTasks();
            setupScheduleTaskOptions();
        }
    }

    function deleteTask(id) {
        let tasks = Storage.get('pomo_tasks', []);
        tasks = tasks.filter(t => t.id !== id);
        Storage.set('pomo_tasks', tasks);
        renderTasks();
        setupScheduleTaskOptions();
    }

    function renderStats() {
        const history = Storage.get('study_history', []);
        const now = new Date(), todayKey = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(now), cutoff = new Date(now); cutoff.setDate(cutoff.getDate()-6); const weekKey = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(cutoff);
        const todayLog = history.find(item => item.date === todayKey) || { sessions: 0, hours: 0 };
        const weekHours = history.filter(item => item.date >= weekKey && item.date <= todayKey).reduce((acc, h) => acc + Number(h.hours || 0), 0);
        const active = new Set(history.filter(item => Number(item.hours || 0) > 0).map(item => item.date)); let cursor = new Date(now), streak = 0; if (!active.has(todayKey)) cursor.setDate(cursor.getDate()-1); while (active.has(new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(cursor))) { streak++; cursor.setDate(cursor.getDate()-1); }

        const sTodayEl = document.getElementById('pomo-stat-today-sessions');
        const sWeekEl = document.getElementById('pomo-stat-week-hours');
        const sStreakEl = document.getElementById('pomo-stat-streak');

        if (sTodayEl && typeof Utils !== 'undefined') sTodayEl.textContent = Utils.toPersianDigits(todayLog.sessions || 0);
        if (sWeekEl && typeof Utils !== 'undefined') sWeekEl.textContent = window.WebStudio?.enabled() && window.StudyWorkspace ? StudyWorkspace.duration(weekHours * 3600) : Utils.toPersianDigits(weekHours.toFixed(1));
        if (sStreakEl && typeof Utils !== 'undefined') sStreakEl.textContent = Utils.toPersianDigits(streak);
    }

    return {
        init,
        switchMode,
        startTimer,
        restore,refresh:()=>sync(),
        finishTaskSession(id) {
            if (id && currentTaskId === id && currentMode === 'work' && timerState === 'running') {
                reconcileTimer();
                if (currentMode === 'work') pauseTimer();
            }
        },
        pauseTimer,
        resetTimer,
        toggleTimer,
        enterFullscreenFocus,
        exitFullscreenFocus,
        saveTimerSettings: () => RavandPending.run(document.querySelector('#modal-pomodoro-settings [type="submit"]'), saveTimerSettings),
        openSettings,
        setTaskFromExternal,
        addTaskSubmit,
        toggleTaskDone,
        coachingState() {
            if(timerState!=='running'||!timerEndsAt)return {status:'idle',start:0,end:0};
            return {status:currentMode==='work'?'focus':'break',subject:currentTaskName,start:timerEndsAt-totalDuration*1000,end:timerEndsAt};
        },
        deleteTask
    };
})();

if (typeof window !== 'undefined') {
    window.Pomodoro = Pomodoro;
}
