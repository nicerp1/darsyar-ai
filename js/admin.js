/** Counseling operations center for owner and advisor accounts. */
const Admin = (function () {
    let students = [], summaries = new Map(), selectedUsername = '', selectedPayload = null, accountType = 'advisor';
    const esc = value => String(value ?? '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
    const pd = value => typeof Utils !== 'undefined' ? Utils.toPersianDigits(value) : value;
    const summaryOf = username => summaries.get(username) || { status: 'attention', reasons: ['بدون فعالیت'], adherence: 0, completed: 0, missed: 0, reportMinutes: 0 };
    const formatDate = value => value ? new Date(value).toLocaleDateString('fa-IR') : 'بدون فعالیت';

    async function init() { configureRoleUI(); await refreshOverview(false); }
    function configureRoleUI() {
        const user = Storage.getCurrentUser(); accountType = user?.accountType || (user?.username === 'kiankaki' ? 'admin' : 'advisor');
        const owner = accountType === 'admin';
        const root = document.getElementById('view-admin');
        root.classList.toggle('platform-owner',owner);
        if (owner && !root.querySelector('.platform-nav')) {
            const nav = document.createElement('nav');
            nav.className = 'platform-nav';
            nav.setAttribute('aria-label','بخش‌های مدیریت');
            for (const [value,label] of [['overview','دانش‌آموزان'],['showcase','استوری و اسلایدر'],['system','هوش مصنوعی'],['recovery','بازیابی حساب']]) {
                const button = document.createElement('button');
                button.type='button';
                button.textContent=label;
                button.setAttribute('aria-pressed',String(value==='overview'));
                button.onclick=()=>{
                    root.dataset.panel=value;
                    if(value==='showcase') import('./showcase-admin.js').then(m=>m.openEditor(root)).catch(()=>Utils.showToast('پنل محتوا بارگذاری نشد.','error'));
                    for (const b of nav.children) b.setAttribute('aria-pressed',String(b===button));
                };
                nav.append(button);
            }
            root.querySelector('.counselor-hero').after(nav);
        }
        if (!owner) delete root.dataset.panel;
        document.getElementById('advisor-link-card')?.classList.toggle('hidden', owner);
        document.getElementById('admin-system-settings')?.classList.toggle('hidden', !owner);
        document.getElementById('admin-password-recovery')?.classList.toggle('hidden', !owner);
        document.getElementById('advisor-unlink-student')?.classList.toggle('hidden', owner);
        document.getElementById('admin-delete-student')?.classList.toggle('hidden', !owner);
        document.getElementById('admin-plan-control')?.classList.toggle('hidden', !owner || !App.isFeatureEnabled('subscription'));
        document.getElementById('admin-role-title').textContent = owner ? 'مرکز مدیریت پلتفرم' : 'پنل مشاوره روند';
        document.getElementById('admin-role-subtitle').textContent = owner ? 'نمای کلی دانش‌آموزان، کیفیت سرویس و عملیات آموزشی.' : 'دانش‌آموزها، برنامه‌ها و گزارش‌های مطالعه را یک‌جا مدیریت کنید.';
        if (!selectedUsername) overview();
        const model = document.getElementById('admin-ai-model'); if (model) model.value = Storage.getSettings().aiModel || 'gapgpt-qwen-3.5';
    }
    async function request(url, options = {}) {
        const response = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
        const payload = await response.json().catch(() => ({})); if (!response.ok) throw new Error(payload.error || 'عملیات انجام نشد.'); return payload;
    }
    async function refreshOverview(notify = true) {
        const finish = RavandPending.begin(document.getElementById('admin-refresh'));
        const button = document.getElementById('admin-refresh'); if (button) button.disabled = true;
        try {
            document.getElementById('ra-admin')?.remove();
            if(payload.accountType==='admin' && Array.isArray(payload.companions)){
                const box=document.createElement('details');box.id='ra-admin';box.className='ra-admin';
                const title=document.createElement('summary');
                title.textContent='ربات‌های مطالعه · '+payload.companions.filter(p=>p.online).length+' آنلاین از '+payload.companions.length;
                box.append(title);
                for(const p of payload.companions){
                    const row=document.createElement('p');
                    row.textContent=p.name+' · ربات · '+(p.roomName||'آفلاین')+' · '+Math.floor(p.seconds/60)+' دقیقه امروز · '+p.seasonPoints+' دقیقه این ماه';
                    box.append(row);
                }
                document.getElementById('admin-system-settings')?.after(box);
            }
            const payload = await request('/api/admin-students'); students = payload.students || []; accountType = payload.accountType || accountType;
            summaries = new Map((payload.summaries || []).map(item => [item.username, item])); Storage.saveUsers(students);
            populateGradeFilter(); applyFilters(); renderPriority(); renderStats(); configureRoleUI();
            if (selectedUsername && students.some(item => item.username === selectedUsername)) await selectStudent(selectedUsername, false); else clearSelection();
            if (notify) Utils.showToast('اطلاعات تازه شد.', 'success');
        } catch (error) { Utils.showToast(error.message, 'error'); } finally { finish(); if (button) button.disabled = false; }
    }
    function populateGradeFilter() {
        const select = document.getElementById('admin-grade-filter'); if (!select) return; const selected = select.value;
        const grades = [...new Set(students.map(item => item.grade).filter(Boolean))]; select.innerHTML = '<option value="all">همه مقاطع</option>' + grades.map(grade => `<option value="${esc(grade)}">${esc(grade)}</option>`).join(''); if (grades.includes(selected)) select.value = selected;
    }
    function applyFilters() {
        const query = String(document.getElementById('admin-student-search')?.value || '').trim().toLowerCase();
        const status = document.getElementById('admin-status-filter')?.value || 'all', grade = document.getElementById('admin-grade-filter')?.value || 'all';
        const filtered = students.filter(student => (!query || `${student.name} ${student.username}`.toLowerCase().includes(query)) && (status === 'all' || summaryOf(student.username).status === status) && (grade === 'all' || student.grade === grade));
        renderStudentList(filtered); const count = document.getElementById('admin-roster-count'); if (count) count.textContent = `${pd(filtered.length)} نفر`;
    }
    function renderStudentList(items) {
        const box = document.getElementById('admin-student-list'); if (!box) return;
        box.innerHTML = items.map(student => { const attention = summaryOf(student.username).status === 'attention'; return `<button type="button" class="counselor-student ${selectedUsername === student.username ? 'active' : ''}" onclick="Admin.selectStudent('${esc(student.username)}')"><span class="counselor-list-avatar">${esc((student.name || student.username).slice(0, 1))}</span><span class="counselor-list-copy"><strong>${esc(student.name || student.username)}</strong><small>@${esc(student.username)} · ${esc(student.grade || 'بدون مقطع')}</small></span><span class="counselor-state ${attention ? 'attention' : 'active'}" aria-label="${attention ? 'نیازمند پیگیری' : 'فعال'}"></span></button>`; }).join('') || '<div class="counselor-list-empty"><span class="material-symbols-outlined" aria-hidden="true">group_off</span><p>دانش‌آموزی در این فهرست نیست.</p></div>';
        box.querySelectorAll('.counselor-list-avatar').forEach((node,index)=>{node.innerHTML=ProfileStudio.avatarHTML(items[index].avatar);});
    }
    function renderPriority() {
        const box = document.getElementById('admin-attention-list'); if (!box) return; const items = students.filter(item => summaryOf(item.username).status === 'attention').slice(0, 3);
        box.innerHTML = items.length ? `<span>اولویت پیگیری</span>${items.map(item => `<button type="button" onclick="Admin.selectStudent('${esc(item.username)}')">${esc(item.name || item.username)}<small>${esc(summaryOf(item.username).reasons?.[0] || 'نیازمند بررسی')}</small></button>`).join('')}` : '';
    }
    function renderStats() {
        const active = students.filter(item => summaryOf(item.username).status === 'active').length, completed = students.reduce((sum, item) => sum + Number(summaryOf(item.username).completed || 0), 0), attention = students.length - active;
        [['admin-stat-users', students.length], ['admin-stat-cards', active], ['admin-stat-exams', completed], ['admin-stat-researches', attention]].forEach(([id, value]) => { const el = document.getElementById(id); if (el) el.textContent = pd(value); });
    }
    let selectionVersion = 0;
    function overview() {
        const target = document.getElementById('admin-student-empty');
        if (accountType !== 'admin') {
            target.innerHTML = '<h3>پروندهٔ دانش‌آموز</h3><p>برای دیدن برنامه و گزارش‌ها یک نفر را از فهرست انتخاب کنید.</p>';
            return;
        }
        const active = students.filter(s=>summaryOf(s.username).status === 'active').length;
        const percent = students.length ? Math.round(active*100/students.length) : 0;
        const follow = students.filter(s=>summaryOf(s.username).status === 'attention');
        const minutes = students.reduce((sum,s)=>sum+(Number(summaryOf(s.username).reportMinutes)||0),0);
        target.innerHTML = `<div class="platform-health"><div class="platform-ring" style="--share:${percent}%"><strong>${pd(percent)}٪</strong></div>
            <div><h3>فعالیت دانش‌آموزان</h3><p>${pd(active)} نفر از ${pd(students.length)} نفر فعال‌اند</p>
            <small>${pd(Math.floor(minutes/60))} ساعت و ${pd(minutes%60)} دقیقه مطالعه در گزارش‌ها</small></div></div>
            <div class="platform-follow"><h3>نیازمند پیگیری <span>${pd(follow.length)}</span></h3>
            ${follow.slice(0,5).map((item,i)=>`<button type="button" data-follow="${i}"><b>${esc(item.name||item.username)}</b><span>${esc(summaryOf(item.username).reasons?.[0]||'بررسی پرونده')}</span><span aria-hidden="true">←</span></button>`).join('') || `<p>${students.length?'کسی در صف پیگیری نیست.':'هنوز دانش‌آموزی ثبت نشده است.'}</p>`}
            ${follow.length>5?'<button type="button" class="platform-all">نمایش همه در فهرست</button>':''}</div>`;
        target.querySelectorAll('[data-follow]').forEach(button=>button.onclick=()=>selectStudent(follow[button.dataset.follow].username));
        const more=target.querySelector('.platform-all');
        if(more) more.onclick=()=>{
            document.getElementById('admin-status-filter').value='attention';
            document.getElementById('admin-grade-filter').value='all';
            document.getElementById('admin-student-search').value='';
            applyFilters();
            document.getElementById('admin-student-search').focus();
        };
    }
    async function selectStudent(username, notify = true) {
        const version = ++selectionVersion;
        selectedUsername = String(username || '').trim().toLowerCase(); applyFilters();
        const empty = document.getElementById('admin-student-empty');
        selectedPayload = null;
        document.getElementById('admin-student-content').classList.add('hidden');
        empty.classList.remove('hidden');
        empty.textContent='در حال باز کردن پرونده…';
        try {
            const payload = await request('/api/admin-students?username=' + encodeURIComponent(selectedUsername));
            if (version !== selectionVersion) return;
            selectedPayload = payload;
            renderStudentDetail();
            if (notify && matchMedia('(max-width: 900px)').matches)
                document.querySelector('.counselor-profile').scrollIntoView({block:'start'});
        } catch(error) {
            if (version === selectionVersion) { clearSelection(); Utils.showToast(error.message,'error'); }
        }
    }
    function clearSelection() {
        selectionVersion++;
        selectedUsername = ''; selectedPayload = null;
        document.getElementById('admin-student-content').classList.add('hidden');
        document.getElementById('admin-student-empty').classList.remove('hidden');
        overview();
        applyFilters();
    }
    function renderStudentDetail() {
        if (!selectedPayload) return; const { student, data } = selectedPayload, summary = summaryOf(student.username);
        document.getElementById('admin-student-empty')?.classList.add('hidden'); document.getElementById('admin-student-content')?.classList.remove('hidden');
        window.Community?.bind(document.getElementById('admin-selected-avatar'),student); document.getElementById('admin-selected-name').textContent = student.name || student.username;
        document.getElementById('admin-selected-meta').textContent = `@${student.username} · ${student.grade || 'مقطع ثبت نشده'} · عضویت ${formatDate(student.registered_at)} · آخرین فعالیت ${formatDate(summary.latestActivity)}`;
        document.getElementById('admin-selected-plan').textContent = ({ free: 'رایگان', silver: 'نقره‌ای', gold: 'طلایی' })[student.plan] || 'رایگان';
        const planControl = document.getElementById('admin-plan-control'); if (planControl) planControl.value = student.plan || 'free';
        const status = document.getElementById('admin-selected-status'); status.textContent = summary.status === 'attention' ? 'نیازمند پیگیری' : 'فعال'; status.className = `admin-status-pill ${summary.status}`;
        const history = Array.isArray(data.study_history) ? data.study_history : [], results = Array.isArray(data.exam_results) ? data.exam_results : [], cards = Array.isArray(data.flashcards) ? data.flashcards : [], reports = Array.isArray(data.manual_reports) ? data.manual_reports : [];
        const hours = history.reduce((sum, item) => sum + Number(item.hours || 0), 0) + summary.reportMinutes / 60, sessions = history.reduce((sum, item) => sum + Number(item.sessions || 0), 0) + reports.filter(item => item.status !== 'missed').length;
        const average = results.length ? Math.round(results.reduce((sum, item) => sum + Number(item.scorePercentage || 0), 0) / results.length) : 0;
        const metrics = [['task_alt','پایبندی',`${pd(summary.adherence)}٪`],['schedule','کل مطالعه',`${pd(hours.toFixed(1))} ساعت`],['timer','جلسه‌ها',pd(sessions)],['quiz','میانگین آزمون',results.length ? `${pd(average)}٪` : '—'],['style','فلش‌کارت',pd(cards.length)],['event_busy','انجام‌نشده',pd(summary.missed)]];
        document.getElementById('admin-student-metrics').innerHTML = metrics.map(([icon,label,value]) => `<article><span class="material-symbols-outlined" aria-hidden="true">${icon}</span><small>${label}</small><strong>${value}</strong></article>`).join('');
        const note = data.admin_note || {}; document.getElementById('admin-private-note').value = note.text || ''; document.getElementById('admin-note-updated').textContent = note.updatedAt ? `ویرایش ${new Date(note.updatedAt).toLocaleString('fa-IR')}` : 'هنوز یادداشتی ثبت نشده است.';
        renderProgram(data.schedule || []); renderReport(history, results, reports, Array.isArray(data.chat_reports) ? data.chat_reports : []);
    }
    function renderProgram(schedule) {
        const box = document.getElementById('admin-program-list'), tasks = []; (Array.isArray(schedule) ? schedule : []).forEach(day => (day.tasks || (day.slots || []).filter(item => item.subject)).forEach((task, index) => task.subject && tasks.push({ ...task, day: day.day, index })));
        box.innerHTML = tasks.slice(0, 8).map(task => `<article class="counselor-task" style="--task-color:${esc(task.color || '#2856d8')}"><span>${pd(task.index + 1)}</span><div><strong>${esc(task.subject)}</strong><small>${esc(task.day)} · ${pd(task.durationMinutes || 60)} دقیقه</small></div><em>${esc(({completed:'انجام شد',partial:'نیمه‌تمام',missed:'انجام نشد',pending:'در انتظار'})[task.status] || 'در انتظار')}</em></article>`).join('') || '<div class="counselor-list-empty"><p>هنوز برنامه‌ای ثبت نشده است.</p></div>';
    }
    function renderReport(history, results, reports, chatReports) {
        const box = document.getElementById('admin-study-report'); const rows = reports.slice(-12).reverse().map(item => `<tr><td>${esc(item.date || '—')}</td><td><strong>${esc(item.subject || '—')}</strong><small>${esc(item.notes || '')}</small></td><td>${item.start && item.end ? esc(item.start)+'–'+esc(item.end) : '—'}</td><td>${pd(item.minutes || 0)} دقیقه</td><td><span class="report-status ${esc(item.status || 'completed')}">${esc(({completed:'انجام شد',partial:'نیمه‌تمام',missed:'انجام نشد'})[item.status] || 'ثبت‌شده')}</span></td></tr>`).join('');
        const exams = results.slice(-5).reverse().map(item => `<li><span>${esc(item.examTitle || 'آزمون')}</span><strong>${pd(item.scorePercentage || 0)}٪</strong></li>`).join('');
        const safety = chatReports.slice(-5).reverse().map(item => `<li class="chat-report-item"><span>${esc(item.reason || 'پیام گزارش‌شده')}</span><small>${esc(item.snapshot?.text || '')}</small></li>`).join('');
        box.innerHTML = `<div class="counselor-report-table"><table><thead><tr><th>تاریخ</th><th>درس و توضیح</th><th>بازه</th><th>مدت</th><th>نتیجه</th></tr></thead><tbody>${rows || '<tr><td colspan="5">هنوز گزارش دستی ثبت نشده است.</td></tr>'}</tbody></table></div><aside><h5>گزارش‌های ایمنی گفت‌وگو</h5><ul>${safety || '<li><span>پیام گزارش‌شده‌ای وجود ندارد.</span></li>'}</ul><p>${pd(history.length)} روز سابقه مطالعه ثبت شده است.</p></aside>`;
    }
    async function linkStudent() {
        const input = document.getElementById('advisor-link-username'), button = document.getElementById('advisor-link-submit'), username = input?.value.trim().toLowerCase(); if (!/^[a-z0-9_.-]{3,32}$/.test(username || '')) return Utils.showToast('نام کاربری معتبر وارد کنید.', 'warning'); if (button) button.disabled = true;
        try { await request('/api/admin-students', { method: 'POST', body: JSON.stringify({ action: 'linkStudent', username }) }); input.value = ''; await refreshOverview(false); await selectStudent(username, false); Utils.showToast('دانش‌آموز به پنل شما اضافه شد.', 'success'); } catch (error) { Utils.showToast(error.message, 'error'); } finally { if (button) button.disabled = false; }
    }
    async function unlinkSelectedStudent() {
        if (!selectedUsername || !confirm(`ارتباط شما با @${selectedUsername} قطع شود؟ اطلاعات دانش‌آموز حذف نخواهد شد.`)) return;
        try { await request('/api/admin-students', { method: 'DELETE', body: JSON.stringify({ action: 'unlinkStudent', username: selectedUsername }) }); students = students.filter(item => item.username !== selectedUsername); clearSelection(); applyFilters(); renderPriority(); renderStats(); Storage.saveUsers(students); Utils.showToast('ارتباط با دانش‌آموز قطع شد.', 'info'); } catch (error) { Utils.showToast(error.message, 'error'); }
    }
    async function savePrivateNote() {
        if (!selectedUsername) return; const button = document.getElementById('admin-note-save'); if (button) button.disabled = true;
        try { const payload = await request('/api/admin-students', { method: 'PATCH', body: JSON.stringify({ action: 'saveNote', username: selectedUsername, note: document.getElementById('admin-private-note').value }) }); document.getElementById('admin-note-updated').textContent = `همین حالا توسط ${Storage.getCurrentUser().name || Storage.getCurrentUser().username}`; selectedPayload.data.admin_note = { text: payload.note, updatedAt: new Date().toISOString() }; Utils.showToast('یادداشت ذخیره شد.', 'success'); } catch (error) { Utils.showToast(error.message, 'error'); } finally { if (button) button.disabled = false; }
    }
    function openStudentSchedule() { if (selectedUsername) Schedule.openForStudent(selectedUsername); }
    function openStudentChat() { if (selectedUsername) window.Messenger?.open(selectedUsername); }
    function saveSystemSettings() { const settings = Storage.getSettings(); settings.aiModel = document.getElementById('admin-ai-model')?.value || 'gapgpt-qwen-3.5'; Storage.saveSettings(settings); Utils.showToast('مدل هوش مصنوعی ذخیره شد.', 'success'); }
    async function createPasswordResetLink() {
        if (Storage.getCurrentUser()?.username !== 'kiankaki') return;
        const username = document.getElementById('admin-recovery-username')?.value.trim().toLowerCase();
        const passwordInput = document.getElementById('admin-recovery-password');
        const button = document.getElementById('admin-recovery-submit');
        const result = document.getElementById('admin-recovery-result');
        const error = document.getElementById('admin-recovery-error');
        result?.classList.add('hidden'); if (error) error.textContent = '';
        if (button) { button.disabled = true; button.textContent = 'در حال ساخت لینک…'; }
        try {
            const payload = await request('/api/password-reset', { method: 'POST', body: JSON.stringify({ action: 'create', username, adminPassword: passwordInput.value }) });
            const fragment = new URLSearchParams({ username: payload.username, token: payload.token });
            const origin = window.DarsyarPlatform?.native ? window.DarsyarPlatform.apiOrigin : window.location.origin;
            document.getElementById('admin-recovery-link').value = `${origin}/reset.html#${fragment}`;
            document.getElementById('admin-recovery-expiry').textContent = `اعتبار تا ${new Date(payload.expiresAt).toLocaleString('fa-IR')}`;
            result.classList.remove('hidden');
            Utils.showToast('لینک بازیابی ساخته شد؛ پس از احراز هویت کاربر آن را ارسال کنید.', 'success');
        } catch (failure) { if (error) error.textContent = failure.message; }
        finally { passwordInput.value = ''; if (button) { button.disabled = false; button.textContent = 'ساخت لینک یک‌بارمصرف'; } }
    }
    async function copyPasswordResetLink() {
        const field = document.getElementById('admin-recovery-link');
        if (!field?.value) return;
        try { await navigator.clipboard.writeText(field.value); Utils.showToast('لینک کپی شد.', 'success'); }
        catch { field.focus(); field.select(); Utils.showToast('کپی خودکار ممکن نشد؛ لینک انتخاب شده است.', 'info'); }
    }
    async function changeSelectedPlan(plan) {
        if (accountType !== 'admin' || !selectedPayload || !['free','silver','gold'].includes(plan)) return;
        try { await request('/api/users', { method: 'PUT', body: JSON.stringify({ user: { ...selectedPayload.student, plan } }) }); selectedPayload.student.plan = plan; const match = students.find(item => item.username === selectedUsername); if (match) match.plan = plan; renderStudentDetail(); Utils.showToast('اشتراک دانش‌آموز تغییر کرد.', 'success'); } catch (error) { Utils.showToast(error.message, 'error'); }
    }
    async function deleteSelectedStudent() {
        if (accountType !== 'admin' || !selectedUsername) return; const username = selectedUsername, typed = prompt(`برای حذف دائمی، نام کاربری ${username} را وارد کنید:`); if (typed?.trim().toLowerCase() !== username) return Utils.showToast('حذف لغو شد.', 'warning'); if (!confirm(`تمام اطلاعات @${username} برای همیشه حذف شود؟`)) return;
        try { await request('/api/admin-students', { method: 'DELETE', body: JSON.stringify({ action: 'deleteStudent', username, confirmation: typed }) }); students = students.filter(item => item.username !== username); clearSelection(); applyFilters(); renderPriority(); renderStats(); Storage.saveUsers(students); Utils.showToast('حساب و داده‌های دانش‌آموز حذف شد.', 'success'); } catch (error) { Utils.showToast(error.message, 'error'); }
    }
    return { init, clearSelection, refreshOverview, applyFilters, selectStudent, linkStudent, unlinkSelectedStudent, savePrivateNote, openStudentSchedule, openStudentChat, saveSystemSettings, changeSelectedPlan, deleteSelectedStudent, createPasswordResetLink, copyPasswordResetLink };
})();
window.Admin = Admin;
