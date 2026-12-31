/** Web profile editor. Images and preferences live in the authenticated database. */
const ProfileStudio = (() => {
    const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const names = ['خیال‌پرداز','کاوشگر','آفتاب','پسرک روند','پرانرژی','خلاق'];
    let selected = 'avatar:1', busy = false, generation = 0;
    function avatarHTML(value) {
        const match = /^avatar:([1-6])$/.exec(String(value));
        if (match) {
            const n = Number(match[1]) - 1;
            return `<img class="ps-avatar-art" src="/images/avatars/clay-${match[1]}.webp" alt="آواتار ${names[n]}" width="100" height="100">`;
        }
        if (typeof value === 'string' && value.length <= 200000 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(value)) return `<img class="ps-avatar-art" src="${value}" alt="تصویر پروفایل" width="100" height="100">`;
        return `<span class="ps-legacy-avatar">${esc(String(value || '👩‍🎓').slice(0, 16))}</span>`;
    }
    function applyMotion() {
        if (document.documentElement.classList.contains('capacitor-app')) return;
        document.documentElement.dataset.motion = Storage.getSettings().motion === 'off' ? 'off' : 'auto';
    }
    const icon = name => WebStudio.icon(name);
    const gradeBase = window.RavandGrades;
    const roleLabel = user => user.accountType === 'advisor' ? 'مشاور تحصیلی' : user.accountType === 'admin' ? 'مدیر' : 'دانش‌آموز';
    const native = () => document.documentElement.classList.contains('capacitor-app');
    const pd = value => Utils.toPersianDigits(value);
    let root = null, sheet = null, pending = 'avatar:1';

    function init() {
        const user = Storage.getCurrentUser(); if (!user) return;
        generation++; busy = false;
        root = document.getElementById('view-profile'); root.classList.add('pf-page');
        render(user);
    }

    let inSettings = false;
    function render(user, settings = false) {
        inSettings = settings;
        const prefs = Storage.getSettings();
        const grade = gradeLabel(user.grade);
        const report = window.Stats?.getData?.() || {};
        const hours = (report.history || []).map(row => Math.max(0, Number(row.hours)||0));
        const stats = [['flame', report.streak ?? user.streak ?? 0, 'روز پیوسته'], ['trophy', Math.max(0,...hours).toFixed(1), 'رکورد روزانه (ساعت)'], ['spark',hours.reduce((a,b)=>a+b,0).toFixed(1),'ساعت مطالعه']];
        const row = (kind,glyph,title,subtitle='') => `<button type="button" class="pf-row" data-open="${kind}"><span class="pf-ico">${icon(glyph)}</span><span class="pf-text"><strong>${title}</strong>${subtitle ? `<small>${esc(subtitle)}</small>` : ''}</span><i class="pf-chev" aria-hidden="true"></i></button>`;
        const savedCover = Storage.get('profile_cover','');
        const cover = /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(savedCover) ? savedCover : '';
        const home = `<button class="pf-banner" type="button" data-open="cover">${cover ? `<img src="${cover}" alt="">` : ''}<span>ویرایش کاور</span></button>
            <h1 class="pf-sr">پروفایل من</h1>
            <section class="pf-hero" aria-label="هویت">
                <button type="button" class="pf-avatar" data-open="avatar" aria-label="تغییر تصویر پروفایل"><span class="pf-avatar-img">${avatarHTML(user.avatar)}</span><span class="pf-avatar-edit" aria-hidden="true">${icon('plus')}</span></button>
                <div class="pf-who"><h2>${esc(user.name || user.username)}</h2><span class="pf-handle" dir="ltr">@${esc(user.username)}</span>
                <div class="pf-tags"><b>${user.accountType==='student' && ['دانشجو','سایر'].includes(grade)?'کاربر روند':roleLabel(user)}</b>${user.grade ? `<b>${esc(grade)}</b>` : ''}</div></div>
            </section>
            ${stats.length ? `<section class="pf-stats" aria-label="پیشرفت">${stats.map(([glyph, value, label]) => `<div>${icon(glyph)}<strong>${pd(value)}</strong><span>${label}</span></div>`).join('')}</section>` : ''}
            ${prefs.intro || prefs.university ? `<div class="pf-summary">${esc(prefs.intro)}${prefs.university ? `<b>دانشگاه هدف · ${esc(prefs.university)}</b>` : ''}</div>` : ''}
            <section class="pf-group">
                ${row('info','user','ویرایش پروفایل','نام، مقطع تحصیلی و معرفی کوتاه')}
                ${row('settings','spark','تنظیمات','ظاهر، تایمر، اعلان‌ها و امنیت حساب')}
            </section>
            <section class="pf-group"><h3>مسیر مطالعه</h3>
                ${row('goals','flame','هدف‌ها و آزمون',pd(`روزانه ${prefs.dailyGoalHours || 4} ساعت · هفتگی ${prefs.weeklyGoalHours || 28} ساعت`)+(prefs.exam ? ' · '+new Date(prefs.exam+'T12:00:00').toLocaleDateString('fa-IR') : ''))}
                ${row('story','arrow','اشتراک گزارش هفتگی','ساخت تصویر برای استوری')}
                ${user.accountType==='student'?row('league','trophy','رتبه در لیگ','مشاهدهٔ لیگ'):''}
            </section>`;
        const motionOn = prefs.motion !== 'off';
        root.innerHTML = `<div class="pf">
            ${!settings ? home : `
            <button class="pf-back" type="button" data-open="back">→ &nbsp; بازگشت به پروفایل</button>
            <h2 class="pf-title">تنظیمات</h2>
            <section class="pf-group">
                ${row('goals','flame','هدف‌ها و تاریخ آزمون')}
                ${row('timer','spark','زمان‌سنج شخصی','زمان مطالعه، استراحت و پخش صدا')}
                ${row('notices','chat','اعلان‌ها و یادآوری')}
                ${user.accountType==='student'?row('privacy','shield','حریم خصوصی','لیگ، پیام‌رسان و درخواست دوستی'):''}
            </section>
            <section class="pf-group"><h3>امنیت و ورود</h3>
                ${row('phone','user','شماره موبایل',user.phoneVerified?'تأیید شده · تغییر شماره':'تأیید شماره')}
                ${row('password','shield','تغییر رمز عبور')}
                ${row('sessions','shield','خروج از دستگاه‌های دیگر')}
            </section>
            <section class="pf-group"><h3>تنظیمات نمایش</h3>
                <div class="pf-design" role="group" aria-label="ظاهر روند">
                    <p>ظاهر روند</p>
                    <button type="button" data-design="classic"><i aria-hidden="true"></i>تم ۱ · عادی</button>
                    <button type="button" data-design="clay"><i aria-hidden="true"></i>تم ۲ · خمیری</button>
                </div>
                ${native() ? '' : `
                <div class="pf-row"><span class="pf-ico">${icon('spark')}</span><span class="pf-text"><strong>انیمیشن صفحه‌ها</strong><small>با رعایت تنظیم کاهش حرکت دستگاه</small></span><button type="button" class="pf-switch" role="switch" aria-checked="${motionOn}" aria-label="انیمیشن صفحه‌ها"><i></i></button></div>
                `}
                ${row('theme','spark','تغییر حالت روشن و تیره')}
                ${row('style','user','رنگ و اندازهٔ متن')}
            </section>
            <section class="pf-group"><h3>پشتیبانی</h3>
                ${['گزارش مشکل','پیشنهاد قابلیت'].map(title=>`<a class="pf-row" target="_blank" rel="noopener noreferrer" href="https://t.me/kiankakii?text=${encodeURIComponent(title+' در روند ')}"><span class="pf-ico">${icon('chat')}</span>${title}</a>`).join('')}
                <a class="pf-row" href="https://t.me/kiankakii" target="_blank" rel="noopener noreferrer" style="text-decoration:none">
                    <span class="pf-ico">${icon('chat')}</span>
                    <span class="pf-text"><strong>پشتیبانی روند در تلگرام</strong><small dir="ltr">@kiankakii</small></span>
                    <i class="pf-chev" aria-hidden="true"></i>
                </a>
            </section>
            <section class="pf-group">
                <button type="button" class="pf-row" data-act="logout"><span class="pf-ico">${icon('arrow')}</span><span class="pf-text"><strong>خروج از حساب</strong></span></button>
                <button type="button" class="pf-row pf-danger" data-act="delete"><span class="pf-ico">${icon('close')}</span><span class="pf-text"><strong>حذف حساب</strong><small>حذف حساب و اطلاعات قابل بازگشت نیست.</small></span></button>
            </section>
            ` }
            <dialog id="pf-sheet" class="pf-sheet" aria-labelledby="pf-sheet-title"></dialog>
        </div>`;
        const league = root.querySelector('[data-open="league"] small');
        if (league) socialRequest().then(data => {
            const me = data.leaderboard?.find(p=>p.isMe);
            if (me && league.isConnected) league.textContent = 'رتبهٔ ' + pd(me.rank);
        }).catch(()=>{});
        sheet = root.querySelector('#pf-sheet');
        sheet.addEventListener('click', event => { if (event.target === sheet) sheet.close(); });
        root.querySelector('.pf').addEventListener('click', onClick);
        root.querySelector('.pf-switch')?.addEventListener('click', toggleMotion);
        root.querySelector('.pf-design')?.addEventListener('click', event => {
            const button = event.target.closest('[data-design]');
            if (button && !button.disabled) setAppearance(user.username, button.dataset.design, true);
        });
        paintAppearance();
    }

    function onClick(event) {
        const open = event.target.closest('[data-open]'), act = event.target.closest('[data-act]');
        if (open) openSheet(open.dataset.open);
        else if (act?.dataset.act === 'logout') Auth.logout();
        else if (act?.dataset.act === 'delete') Profile.openDeleteAccount();
    }

    function frame(title, body, submitLabel) {
        sheet.innerHTML = `<form class="pf-form" novalidate><header><h2 id="pf-sheet-title">${title}</h2><button type="button" class="pf-close" aria-label="بستن">${icon('close')}</button></header><div class="pf-body">${body}</div><p class="pf-msg" role="alert" aria-live="polite"></p><footer><button type="button" class="pf-cancel">انصراف</button><button type="submit" class="pf-save">${submitLabel}</button></footer></form>`;
        sheet.querySelector('.pf-close').onclick = sheet.querySelector('footer .pf-cancel').onclick = () => sheet.close();
        if (!sheet.open) sheet.showModal();
        return sheet.querySelector('form');
    }
    const message = (text) => { const box = sheet.querySelector('.pf-msg'); if (box) box.textContent = text || ''; };

    function openSheet(kind) {
        const user = Storage.getCurrentUser(); if (!user) return;
        if (kind === 'settings') return openSettings();
        if (kind === 'back') return render(user);
        if (kind === 'cover') return coverSheet();
        if (kind === 'story') return ShareCard.open();
        if (kind === 'league') return App.navigate('gamification');
        if (kind === 'theme') return App.toggleTheme();
        if (kind === 'privacy') return privacySheet();
        if (kind === 'sessions') return sessionsSheet();
        if (kind === 'phone') return phoneSheet(user);
        if (['timer','goals','notices','style'].includes(kind)) return optionsSheet(kind);
        if (kind === 'avatar') return avatarSheet(user);
        if (kind === 'info') return infoSheet(user);
        if (kind === 'password') return passwordSheet();
    }

    function gradeLabel(value = '') {
        const grade = String(value || '').trim();
        if (grade.startsWith('دانشجو')) return 'دانشجو';
        if (grade === 'سایر مقاطع') return 'سایر';
        return gradeBase.find(g => grade === g || grade.startsWith(g + ' ')) || grade;
    }

    function infoSheet(user) {
        const current = gradeLabel(user.grade);
        const options = [...gradeBase];
        if (!options.includes(current)) options.unshift(current);
        const prefs = Storage.getSettings();
        const student = !['advisor','admin'].includes(user.accountType);
        const form = frame('ویرایش پروفایل', `
            <label>نام و نام خانوادگی<input name="name" required maxlength="80" autocomplete="name" value="${esc(user.name)}"></label>
            ${student ? `<label>مقطع تحصیلی<select name="grade">${options.map(g => `<option value="${esc(g)}" ${g === current ? 'selected' : ''}>${esc(g || 'انتخاب مقطع')}</option>`).join('')}</select></label>` : ''}
            <label>دربارهٔ من<input name="intro" maxlength="120" placeholder="یک جمله دربارهٔ خودت" value="${esc(prefs.intro)}"></label>
            <label>دانشگاه هدف<input name="university" maxlength="70" placeholder="مثلاً دانشگاه تهران" value="${esc(prefs.university)}"></label>`, 'ذخیره');
        form.onsubmit = e => {
            e.preventDefault();
            const fields = form.elements;
            const name = fields.namedItem('name').value.trim();
            if (!name) return message('نام خودت رو وارد کن.');
            const changes = {name};
            if (student && fields.grade.value !== current) changes.grade = fields.grade.value;
            submit(form, changes, 'پروفایل به‌روز شد.', {intro: fields.intro.value.trim(), university: fields.university.value.trim()});
        };
    }

    function coverSheet() {
        const form = frame('تصویر کاور', '<label>تصویر افقی انتخاب کن<input type="file" accept="image/jpeg,image/png,image/webp"></label><img class="pf-cover-preview" alt="" hidden><button type="button" class="pf-cancel pf-default-cover">کاور پیش‌فرض</button>', 'ذخیره');
        const preview = form.querySelector('img'), save = form.querySelector('.pf-save');
        let cover;
        save.disabled = true;
        form.querySelector('input').onchange = async e => {
            save.disabled = true;
            message('');
            cover = await readImage(e,768,192);
            if (cover) { preview.src = cover; preview.hidden = false; save.disabled = false; }
        };
        form.querySelector('.pf-default-cover').onclick = () => {cover = ''; preview.hidden = true; save.disabled = false;};
        form.onsubmit = e => {e.preventDefault(); if (!save.disabled) submit(form, {}, 'کاور به‌روز شد.', {cover});};
    }
    function phoneSheet(user) {
        const form = frame(user.phoneVerified ? 'تغییر شماره موبایل' : 'تأیید موبایل', user.phoneVerified ? '<label>رمز فعلی<input type="password" name="currentPassword" autocomplete="current-password" required></label><small>کد تأیید به شمارهٔ جدید ارسال می‌شود.</small>' : '', 'دریافت کد');
        RavandPhone.mount(form,user.phoneVerified ? 'change' : 'link',{username:user.username});
        form.querySelector('.pf-body').prepend(form.querySelector('.rv-phone'));
        sheet.addEventListener('close',()=>{if(form.isConnected) {form.remove(); if(user.phoneVerified) render(user,true);}},{once:true});
    }
    function sessionsSheet() {
        const form = frame('خروج از دستگاه‌های دیگر','این دستگاه وارد حساب می‌ماند. برای ورود در دستگاه‌های دیگر باید دوباره وارد حساب شوی.','خروج از بقیه');
        form.onsubmit = async e => {
            e.preventDefault();
            const button = form.querySelector('.pf-save');
            button.disabled = true;
            try {
                const r = await fetch('/api/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'revokeOthers',expectedUser:Storage.getCurrentUser().username})});
                if (!r.ok) throw Error();
                if (form.isConnected) { sheet.close(); Utils.showToast('دستگاه‌های دیگر از حساب خارج شدند.', 'success'); }
            } catch {message('خروج انجام نشد. دوباره تلاش کن.');}
            finally {button.disabled=false;}
        };
    }
    function openSettings() {
        render(Storage.getCurrentUser(), true);
        root.scrollTop = 0;
        root.querySelector('[data-open="back"]').focus({preventScroll:true});
    }

    function optionsSheet(kind) {
        const s = Storage.getSettings();
        const field = (key,label,value,min,max,step=1) => `<label>${label}<input type="number" required name="${key}" min="${min}" max="${max}" step="${step}" value="${esc(s[key] ?? value)}"></label>`;
        const check = (key,label,enabled=true) => `<label class="pf-check"><input type="checkbox" name="${key}" ${(s[key] ?? enabled) ? 'checked' : ''}>${label}</label>`;
        const panels = {
            goals: ['هدف‌های مطالعه',field('dailyGoalHours','هدف روزانه (ساعت)',4,.5,24,.5)+field('weeklyGoalHours','هدف هفتگی (ساعت)',28,.5,168,.5)+`<label>تاریخ آزمون (میلادی)<input type="date" name="exam" value="${esc(s.exam)}"></label>`],
            timer: ['تایمر شخصی',field('pomodoroWork','مطالعه (دقیقه)',40,1,180)+field('pomodoroShortBreak','استراحت کوتاه (دقیقه)',10,1,60)+field('pomodoroLongBreak','استراحت بلند (دقیقه)',15,1,120)+check('soundEnabled','صدای پایان زمان')+check('autoCycle','شروع خودکار دور بعد')],
            notices: ['اعلان‌های داخل برنامه',check('notifyMessages','پیام‌ها')+check('notifyLeague','لیگ')+check('weeklySummary','خلاصهٔ هفته در روز جمعه',false)+`<label>یادآوری مطالعه هنگام باز بودن روند<input name="studyReminder" type="time" value="${esc(s.studyReminder)}"><small>برای خاموش کردن، ساعت را پاک کن.</small></label>`],
            style: ['رنگ و اندازهٔ متن',`<label>رنگ تأکیدی<select name="accent">${['پیش‌فرض','آبی','بنفش','سبز'].map((name,i)=>`<option value="${i}" ${Number(s.accent)===i?'selected':''}>${name}</option>`).join('')}</select></label>`+check('largeText','متن درشت‌تر',false)]
        };
        const form = frame(...panels[kind], 'ذخیره');
        form.onsubmit = e => {
            e.preventDefault();
            if (!form.reportValidity()) return;
            const values = {};
            for (const el of form.elements) if (el.name) values[el.name] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? el.valueAsNumber : el.value;
            submit(form, {}, 'تنظیمات به‌روز شد.', values);
        };
    }

    function applyStyle(s) {
        document.documentElement.dataset.pfAccent = ['1','2','3'].includes(s.accent) ? s.accent : '';
        document.documentElement.classList.toggle('pf-large', !!s.largeText);
    }
    async function socialRequest(body) {
        const response = await fetch('/api/social?league=study',body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)} : {cache:'no-store'});
        if (!response.ok) throw Error('ارتباط با لیگ برقرار نشد.');
        return response.json();
    }
    async function privacySheet() {
        const form = frame('حریم خصوصی','در حال دریافت تنظیمات…','ذخیره');
        const save = form.querySelector('.pf-save');
        save.disabled = true;
        form.onsubmit = e => e.preventDefault();
        try {
            const {settings} = await socialRequest();
            if (!form.isConnected) return;
            form.querySelector('.pf-body').innerHTML = [['leagueVisible','شرکت در لیگ و نمایش زمان مطالعه'],['showGrade','نمایش مقطع در لیگ'],['allowRequests','دریافت درخواست دوستی'],['showOnline','نمایش حضور در پیام‌رسان']].map(([key,text])=>`<label class="pf-check"><input name="${key}" type="checkbox" ${settings[key]!==false?'checked':''}>${text}</label>`).join('');
            save.disabled = false;
            form.onsubmit = async e => {
                e.preventDefault();
                if (save.disabled) return;
                save.disabled = true;
                try {
                    await socialRequest({action:'settings',...Object.fromEntries([...form.querySelectorAll('input')].map(el=>[el.name,el.checked]))});
                    if (form.isConnected) { sheet.close(); Utils.showToast('حریم خصوصی به‌روز شد.', 'success'); }
                } catch(error) {message(error.message);}
                finally {save.disabled=false;}
            };
        } catch(error) {message(error.message);}
    }
    function passwordSheet() {
        const form = frame('تغییر رمز عبور', `<label>رمز فعلی<input name="current" type="password" autocomplete="current-password" required></label><label>رمز جدید<input name="next" type="password" autocomplete="new-password" minlength="8" required><small>حداقل ۸ نویسه</small></label><label class="pf-check"><input type="checkbox" name="show"> نمایش رمزها</label>`, 'تغییر رمز');
        form.elements.show.onchange = () => { form.elements.current.type = form.elements.next.type = form.elements.show.checked ? 'text' : 'password'; };
        form.onsubmit = event => {
            event.preventDefault();
            if (!form.elements.current.value) { message('برای تغییر رمز، رمز فعلی را وارد کن.'); form.elements.current.focus(); return; }
            if (form.elements.next.value.length < 8) { message('رمز جدید باید حداقل ۸ نویسه باشد.'); form.elements.next.focus(); return; }
            submit(form, { newPassword: form.elements.next.value, currentPassword: form.elements.current.value }, 'رمز عبور تغییر کرد.');
        };
    }

    function avatarSheet(user) {
        pending = user.avatar || 'avatar:1';
        const form = frame('تصویر پروفایل', `<div class="pf-preview" id="pf-preview">${avatarHTML(pending)}</div><label class="pf-upload" for="pf-file">${icon('plus')} آپلود تصویر خودت</label><input id="pf-file" type="file" accept="image/jpeg,image/png,image/webp" class="pf-file"><small class="pf-hint">JPG، PNG یا WebP تا ۵ مگابایت؛ تصویر مربعی برش می‌خورد.</small><h3>یا یک چهره آماده</h3><div class="pf-faces" id="pf-faces"></div><button type="button" class="pf-reset" id="pf-reset">بازگشت به تصویر پیش‌فرض</button>`, 'ذخیره تصویر');
        const paint = () => {
            form.querySelector('#pf-preview').innerHTML = avatarHTML(pending);
            form.querySelector('#pf-faces').innerHTML = names.map((name, i) => `<button type="button" data-face="avatar:${i + 1}" aria-label="${name}" aria-pressed="${pending === `avatar:${i + 1}`}">${avatarHTML(`avatar:${i + 1}`)}</button>`).join('');
        };
        paint();
        form.querySelector('#pf-faces').onclick = event => { const face = event.target.closest('[data-face]'); if (face) { pending = face.dataset.face; paint(); } };
        form.querySelector('#pf-reset').onclick = () => { pending = 'avatar:1'; paint(); };
        form.querySelector('#pf-file').onchange = async event => { const result = await readImage(event); if (result) { pending = result; paint(); message(''); } };
        form.onsubmit = event => { event.preventDefault(); submit(form, { avatar: pending }, 'تصویر پروفایل ذخیره شد.'); };
    }

    async function readImage(event, width=256, height=256) {
        const file = event.target.files?.[0]; if (!file) return null;
        const token = generation, username = Storage.getCurrentUser()?.username;
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) { message('یک تصویر JPG، PNG یا WebP با حجم کمتر از ۵ مگابایت انتخاب کن.'); event.target.value = ''; return null; }
        const url = URL.createObjectURL(file);
        try {
            const image = new Image(); image.src = url; await image.decode();
            if (token !== generation || Storage.getCurrentUser()?.username !== username) return null;
            const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
            const ctx = canvas.getContext('2d'); ctx.fillStyle = '#eeeaf5'; ctx.fillRect(0, 0, width, height);
            const scale = Math.min(image.naturalWidth / width, image.naturalHeight / height);
            const w = width * scale, h = height * scale;
            ctx.drawImage(image,(image.naturalWidth-w)/2,(image.naturalHeight-h)/2,w,h,0,0,width,height);
            const result = canvas.toDataURL('image/jpeg', .85);
            if (result.length > 200000) throw new Error();
            return result;
        } catch { message('این تصویر قابل خواندن نیست؛ یک فایل دیگر انتخاب کن.'); return null; }
        finally { URL.revokeObjectURL(url); event.target.value = ''; }
    }

    async function persist(changes, preferences) {
        const user = Storage.getCurrentUser();
        if (preferences && 'cover' in preferences) await Storage.saveConfirmed('profile_cover',preferences.cover);
        else if (preferences && !Object.keys(changes).length) await Storage.saveConfirmed('settings',{...Storage.getSettings(),...preferences});
        else await Storage.saveProfile({ username: user.username, name: user.name, grade: user.grade || '', avatar: user.avatar || 'avatar:1', ...changes }, preferences);
        if (Storage.getCurrentUser()?.username !== user.username) return false;
        App.renderUserHeader();
        return true;
    }

    async function submit(form, changes, success = 'تغییرات ذخیره شد.', preferences) {
        if (busy) return;
        const button = form.querySelector('.pf-save'), label = button.textContent;
        busy = true; button.disabled = true; button.textContent = 'در حال ذخیره…'; message('');
        try {
            if (await persist(changes,preferences)) { sheet.close(); applyStyle(Storage.getSettings()); render(Storage.getCurrentUser(),inSettings); Utils.showToast(success, 'success'); }
        } catch (error) { message(error.message || 'ذخیره انجام نشد؛ اتصال اینترنت را بررسی کن.'); }
        finally { busy = false; button.disabled = false; button.textContent = label; }
    }

    async function toggleMotion(event) {
        const toggle = event.currentTarget, next = toggle.getAttribute('aria-checked') !== 'true';
        toggle.setAttribute('aria-checked', String(next)); toggle.disabled = true;
        try { await persist({}, { motion: next ? 'auto' : 'off' }); applyMotion(); }
        catch (error) { toggle.setAttribute('aria-checked', String(!next)); Utils.showToast(error.message || 'ذخیره انجام نشد.', 'error'); }
        finally { toggle.disabled = false; }
    }

    const designKey = username => 'ravand.design.' + username;
    let activeSheet, loadingSheet, pendingButton;

    function paintAppearance() {
        const current = activeSheet ? 'clay' : 'classic';
        root?.querySelectorAll('[data-design]').forEach(button => {
            button.setAttribute('aria-pressed', String(button.dataset.design === current));
            button.disabled = !!loadingSheet;
            if (loadingSheet && button.dataset.design === 'clay' && pendingButton !== button) {
                pendingButton = button;
                loadingSheet.finish = RavandPending.begin(button);
            }
        });
    }

    function setAppearance(username, design, save) {
        const html = document.documentElement;
        function settle(success) {
            loadingSheet?.finish?.();
            loadingSheet = pendingButton = null;
            if (success) {
                html.classList.toggle('rv-clay-on', design === 'clay');
                if (save) {
                    try { localStorage.setItem(designKey(username), design); }
                    catch { Utils.showToast('تم اعمال شد ولی روی دستگاه ذخیره نشد.', 'warning'); }
                }
            } else Utils.showToast('تم بارگیری نشد. دوباره تلاش کن.', 'error');
            paintAppearance();
        }
        if (design !== 'clay') {
            loadingSheet?.remove();
            activeSheet?.remove();
            activeSheet = null;
            settle(true);
            return;
        }
        if (activeSheet || loadingSheet) return;
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'css/clay-workspace.css';
        loadingSheet = link;
        paintAppearance();
        const timeout = setTimeout(() => complete(false), 15000);
        function complete(ok) {
            clearTimeout(timeout);
            if (loadingSheet !== link) return;
            if (ok) activeSheet = link;
            else link.remove();
            settle(ok);
        }
        link.onload = () => complete(true);
        link.onerror = () => complete(false);
        document.head.append(link);
    }

    function restoreAppearance(user) {
        applyStyle(user ? Storage.getSettings() : {});
        let design = 'classic';
        try { if (user && localStorage.getItem(designKey(user.username)) === 'clay') design = 'clay'; } catch {}
        setAppearance(user?.username, design, false);
    }

    return { init, openSettings, avatarHTML, applyMotion, restoreAppearance };
})();
window.ProfileStudio = ProfileStudio;
