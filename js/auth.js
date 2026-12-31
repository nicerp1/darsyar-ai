window.RavandGrades = Object.freeze(['اول','دوم','سوم','چهارم','پنجم','ششم','هفتم','هشتم','نهم','دهم','یازدهم','دوازدهم','دانشجو','سایر']);
/**
 * StudyMate Pro - Authentication & Access Management
 */

const Auth = (function () {
    let currentTab = 'login';
    let registerStep = 1;
    let registerDraft = { accountType: 'student', name: '', grade: 'دوازدهم', ageGroup: 'adult', legalAccepted: false, parentalConsent: false };

    function init() {
        currentTab = 'login';
        registerDraft = {accountType:'student',name:'',grade:'دوازدهم',ageGroup:'adult',legalAccepted:false,parentalConsent:false};
        registerStep = 1;
        let seen = false;
        try { seen = !!localStorage.getItem('ravand.tour.v1'); } catch {}
        if (!seen && !location.hash.startsWith('#room=')) return showTour();
        renderAuthUI();
        setupKeyListeners();
    }

    function setupKeyListeners() { /* Native form submit handles Enter; avoid duplicate authentication requests. */ }

    function showTour() {
        const view = document.getElementById('auth-view');
        const steps = [
            ['به روند', 'خوش اومدی!', 'از اولین درس صبح تا مرور آخر شب، اینجا می‌تونی برای درس‌هات برنامه بریزی و ببینی چقدر جلو رفتی.'],
            ['امروز', 'چی بخونم؟', 'درس‌ها و زمان هر کدوم رو توی برنامهٔ هفتگی بچین. هر روز کارهای همون روز رو ببین و بعد از مطالعه تیک بزن.'],
            ['تنهایی یا', 'کنار دوستات', 'برای خودت تایمر تمرکز بذار یا وارد اتاق گروهی شو. می‌تونی با بقیه هم‌زمان درس بخونی و وقت استراحت گپ بزنی.'],
            ['ببین چقدر', 'جلو اومدی', 'زمان مطالعه‌ات رو با تایمر یا دستی ثبت کن. توی گزارش هفتگی ساعت‌های مطالعه‌ات رو مقایسه کن و برای هفتهٔ بعد هدف بذار.']
        ];
        let index = 0, touch;
        view.innerHTML = `<main class="rv-tour" dir="rtl" aria-label="آشنایی با روند">
            <header><span><img src="icons/ravand-192.png" width="36" height="36" alt="">روند</span>
            <button type="button" class="rv-skip">رد کردن</button></header>
            <div class="rv-scene"><div class="rv-toy" aria-hidden="true"></div></div>
            <section><div class="rv-dots">${steps.map((_,i)=>`<button type="button" aria-label="اسلاید ${i+1}"></button>`).join('')}</div>
            <div class="rv-copy" aria-live="polite" aria-atomic="true"></div>
            <button type="button" class="rv-next"><span></span><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button></section>
        </main>`;
        const tour = view.firstElementChild;
        const dots = [...tour.querySelectorAll('.rv-dots button')];
        function finish() {
            try { localStorage.setItem('ravand.tour.v1','done'); } catch {}
            switchTab('login');
        }
        function go(to) {
            index = Math.max(0, Math.min(steps.length - 1, to));
            const [lead, focus, description] = steps[index];
            tour.dataset.slide = index;
            tour.querySelector('.rv-copy').innerHTML = `<h1>${lead} <em>${focus}</em></h1><p>${description}</p>`;
            tour.querySelector('.rv-next span').textContent = index === steps.length-1 ? 'ورود به روند' : 'بعدی';
            dots.forEach((dot,i)=>dot.setAttribute('aria-current', String(index === i)));
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
                tour.querySelector('.rv-toy').animate([{opacity:0,transform:'translateY(12px) scale(.96)'},{opacity:1,transform:'none'}],{duration:330,easing:'ease-out'});
            }
        }
        tour.querySelector('.rv-skip').onclick = finish;
        tour.querySelector('.rv-next').onclick = () => index === steps.length-1 ? finish() : go(index + 1);
        dots.forEach((dot,i)=>dot.onclick=()=>go(i));
        tour.onkeydown = e => {
            if (['ArrowLeft','ArrowRight'].includes(e.key)) {
                e.preventDefault();
                go(index + (e.key === 'ArrowLeft' ? 1 : -1));
            }
        };
        tour.ontouchstart = e => { touch = e.touches.length === 1 ? e.touches[0] : null; };
        tour.ontouchend = e => {
            if (!touch) return;
            const dx = e.changedTouches[0].clientX - touch.clientX;
            const dy = e.changedTouches[0].clientY - touch.clientY;
            touch = null;
            if (Math.abs(dx) > Math.max(45, Math.abs(dy)*1.5)) go(index + Math.sign(dx));
        };
        go(0);
    }

    function entryIcon(name) {
        const path = {
            person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 21v-2a7 5 0 0 1 14 0v2',
            lock:'M7 10V7a5 5 0 0 1 10 0v3M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2M12 14v3',
            visibility:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
            visibility_off:'M3 3l18 18M9 5Q17 3 22 12l-3 4M5 8l-3 4q6 9 14 6',
            school:'M2 9l10-5 10 5-10 5zM6 12v5q6 5 12 0v-5M22 9v7',
            support_agent:'M3 15v-4a9 9 0 0 1 18 0v5q0 5-8 5M3 11h4v6H3zM21 11h-4v6h4z',
            arrow_forward:'M4 12h16m-7-7 7 7-7 7',
            arrow_back:'M20 12H4m7-7-7 7 7 7',
            login:'M11 4H4v16h7M21 12H9m5-5-5 5 5 5',
            person_add:'M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 21a7 6 0 0 1 14 0M19 8v6m-3-3h6'
        };
        return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path[name]}"/></svg>`;
    }

    function renderAuthUI() {
        const authPage = currentTab === 'login' ? 'login' : 'register';
        if (window.__countedView !== authPage && /^https?:$/.test(location.protocol)) {
            window.__countedView = authPage;
            fetch('/api/admin-students?manageSite=hit',{method:'POST',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({page:'app:'+authPage}),keepalive:true}).catch(()=>{});
        }
        const authContainer = document.getElementById('auth-view');
        if (!authContainer) return;

        const heading = currentTab === 'login' ? 'ورود به روند' : (registerStep === 1 ? 'حساب تازه بساز' : registerStep === 2 ? 'حریم خصوصی و رضایت' : 'راه ورودت را بساز');
        const intro = currentTab === 'login' ? 'به برنامهٔ درسی، تایمر تمرکز و گزارش مطالعه‌ات دسترسی پیدا کن.' : (registerStep === 1 ? 'با شماره موبایلت رایگان ثبت‌نام کن.' : registerStep === 2 ? 'این موارد برای امن و شفاف بودن تجربه ضروری‌اند.' : 'شماره‌ات رو تأیید کن و برای ورود بدون پیامک هم رمز بساز.');
        authContainer.innerHTML = `
            <main class="auth-shell rv-clay" data-tab="${currentTab}">
                <section class="auth-story" aria-label="درباره روند">
                    <div class="auth-story-brand"><img src="icons/ravand-192.png?v=2" alt="" width="48" height="48"><span><strong>روند</strong><small>همراه مسیر یادگیری</small></span></div>
                    <div class="rv-toy" aria-hidden="true"></div>
                    <div class="auth-story-content">
                        <span class="auth-eyebrow"><i></i> مسیر خودت را بساز</span>
                        <div class="auth-story-title">هر روز،<br><em>یک قدم جلوتر.</em></div>
                        <p>برنامه‌ریزی، تمرکز و همراهی تحصیلی؛ همه در یک فضای شخصی برای رشد تو.</p>
                        <div class="auth-story-points"><span><b>01</b> برنامه‌ی منعطف</span><span><b>02</b> تمرکز هوشمند</span><span><b>03</b> پیشرفت قابل‌دیدن</span></div>
                    </div>
                    <div class="auth-story-footer"><span class="auth-orbit" aria-hidden="true"><i></i><i></i><i></i></span><span>مسیر یادگیری،<br><strong>به سبک تو.</strong></span></div>
                </section>
                <section class="auth-panel" aria-labelledby="auth-heading">
                    <div class="auth-mobile-brand"><img src="icons/ravand-192.png?v=2" alt="" width="42" height="42"><strong>روند</strong></div>
                    <div class="rv-toy" aria-hidden="true"></div>
                    <div class="auth-panel-heading"><h1 id="auth-heading">${heading}</h1><p>${intro}</p></div>
                    ${currentTab === 'register' ? `<div class="auth-step-indicator" aria-label="مرحله ${registerStep} از ۳"><span class="${registerStep >= 1 ? 'active' : ''}"></span><span class="${registerStep >= 2 ? 'active' : ''}"></span><span class="${registerStep >= 3 ? 'active' : ''}"></span><small>${registerStep} / ۳</small></div>` : ''}
                    <form id="auth-form" class="auth-form" onsubmit="event.preventDefault(); ${currentTab === 'register' && registerStep < 3 ? `Auth.goToRegisterStep(${registerStep + 1})` : 'Auth.handleAuthSubmit()'};">
                        ${currentTab === 'register' && registerStep === 1 ? `
                            <fieldset class="auth-role-picker"><legend>نوع حساب کاربری</legend>
                                <label class="auth-role-option ${registerDraft.accountType === 'student' ? 'active' : ''}"><input type="radio" name="auth-account-type" value="student" ${registerDraft.accountType === 'student' ? 'checked' : ''} onchange="Auth.updateRoleFields()"><span class="material-symbols-outlined" aria-hidden="true">school</span><span><strong>دانش‌آموز</strong><small>برنامه و گزارش مطالعه</small></span></label>
                                <label class="auth-role-option ${registerDraft.accountType === 'advisor' ? 'active' : ''}"><input type="radio" name="auth-account-type" value="advisor" ${registerDraft.accountType === 'advisor' ? 'checked' : ''} onchange="Auth.updateRoleFields()"><span class="material-symbols-outlined" aria-hidden="true">support_agent</span><span><strong>مشاور</strong><small>مدیریت دانش‌آموزان</small></span></label>
                            </fieldset>
                            <label class="rv-new-phone">شماره موبایل<input id="rv-signup-phone" type="tel" autocomplete="tel" inputmode="tel" dir="ltr" required maxlength="18" placeholder="0912 345 6789" value="${escapeHtml(registerDraft.phone||'')}"></label>
                            <div class="form-group"><label class="form-label" for="auth-name">نام و نام خانوادگی</label><input type="text" id="auth-name" class="form-control" value="${escapeHtml(registerDraft.name)}" placeholder="مثلاً علی رضایی" autocomplete="name" required></div>
                            <div id="auth-grade-group" class="form-group"><label id="auth-grade-label" class="form-label" for="auth-grade">مقطع تحصیلی</label><select id="auth-grade" class="form-control">${window.RavandGrades.map(g => `<option ${registerDraft.grade === g ? "selected" : ""}>${g}</option>`).join("")}</select></div>
                            <button type="submit" class="auth-primary-button">ادامه <span class="material-symbols-outlined" aria-hidden="true">arrow_back</span></button>
                        ` : ''}
                        ${currentTab === 'register' && registerStep === 2 ? `<div class="auth-consent-fields">
                            <div class="form-group"><label class="form-label" for="auth-age-group">رده سنی</label><select id="auth-age-group" class="form-control" onchange="Auth.updateConsentFields()"><option value="adult" ${registerDraft.ageGroup === 'adult' ? 'selected' : ''}>۱۸ سال یا بیشتر</option><option value="under18" ${registerDraft.ageGroup === 'under18' ? 'selected' : ''}>کمتر از ۱۸ سال</option></select></div>
                            <label class="auth-check"><input id="auth-legal-accepted" type="checkbox" ${registerDraft.legalAccepted ? 'checked' : ''}><span>قوانین و <a href="privacy.html" target="_blank" rel="noopener">حریم خصوصی روند</a> را خوانده‌ام و می‌پذیرم.</span></label>
                            <label id="auth-parental-consent-row" class="auth-check ${registerDraft.ageGroup === 'under18' ? '' : 'hidden'}"><input id="auth-parental-consent" type="checkbox" ${registerDraft.parentalConsent ? 'checked' : ''}><span>والد یا سرپرست قانونی با ساخت حساب و پردازش داده‌ها موافق است.</span></label>
                            <div class="auth-submit-row"><button type="button" class="auth-back-button" onclick="Auth.goToRegisterStep(1)" aria-label="بازگشت"><span class="material-symbols-outlined" aria-hidden="true">arrow_forward</span></button><button type="submit" class="auth-primary-button">ادامه <span class="material-symbols-outlined" aria-hidden="true">arrow_back</span></button></div>
                        </div>` : ''}
                        ${currentTab === 'login' || registerStep === 3 ? `
                            <div class="auth-field"><label class="form-label" for="auth-username">نام کاربری</label><div class="auth-input-wrap"><span class="material-symbols-outlined" aria-hidden="true">person</span><input type="text" id="auth-username" class="form-control" placeholder="نام کاربری‌ات را وارد کن" required autocomplete="username" autocapitalize="none"></div></div>
                            <div class="auth-field"><label class="form-label" for="auth-password">رمز عبور${currentTab === 'register' ? '؛ حداقل ۸ نویسه' : ''}</label><div class="auth-input-wrap"><span class="material-symbols-outlined" aria-hidden="true">lock</span><input type="password" id="auth-password" class="form-control" placeholder="رمز عبور" required minlength="${currentTab === 'register' ? '8' : '1'}" autocomplete="${currentTab === 'login' ? 'current-password' : 'new-password'}"><button type="button" onclick="Auth.togglePassword()" aria-label="نمایش یا پنهان کردن رمز عبور"><span class="material-symbols-outlined" id="auth-password-icon" aria-hidden="true">visibility</span></button></div></div>
                            ${currentTab === 'login' ? `<details class="rv-recovery">
                                <summary>رمز عبور را فراموش کرده‌ای؟</summary>
                                برای بازیابی رمز به پشتیبانی روند در تلگرام پیام بده.
                                <a dir="ltr" href="https://t.me/kiankakii" target="_blank" rel="noopener noreferrer">@kiankakii</a>
                                <small>رمز عبور یا کد ورودت را برای کسی نفرست.</small>
                            </details>` : ''}
                            <div class="auth-submit-row">${currentTab === 'register' ? '<button type="button" class="auth-back-button" onclick="Auth.goToRegisterStep(2)" aria-label="بازگشت"><span class="material-symbols-outlined" aria-hidden="true">arrow_forward</span></button>' : ''}<button type="submit" id="btn-auth-submit" class="auth-primary-button"><span class="material-symbols-outlined" aria-hidden="true">${currentTab === 'login' ? 'login' : 'person_add'}</span>${currentTab === 'login' ? 'ورود به روند' : 'ایجاد حساب'}</button></div>
                        ` : ''}
                    </form>
                    <div class="rv-account-link">
                        ${currentTab === 'login'
                            ? `حساب نداری؟ <button type="button" onclick="Auth.switchTab('register')">ساخت حساب کاربری</button>`
                            : `حساب داری؟ <button type="button" onclick="Auth.switchTab('login')">ورود به روند</button>`}
                    </div>
                    <p class="auth-legal-note">با ادامه، استفاده از روند تابع <a href="privacy.html" target="_blank" rel="noopener">قوانین و حریم خصوصی</a> است.</p>
                </section>
            </main>`;
        if(currentTab!=='login' && registerStep===1) {
            const role = authContainer.querySelector('input[name="auth-account-type"][value="'+registerDraft.accountType+'"]');
            if(role)role.checked=true;
            updateRoleFields();
            const select = document.getElementById('auth-grade');
            if(select && [...select.options].some(o=>o.value===registerDraft.grade))select.value=registerDraft.grade;
        }
        if(currentTab==='login'||registerStep===3)RavandPhone.mount(authContainer.querySelector('#auth-form'),currentTab==='login'?'login':'signup',{phone:currentTab==='login'?'':registerDraft.phone,draft:registerDraft});
        for (const icon of authContainer.querySelectorAll('.material-symbols-outlined')) {
            icon.className = 'rv-symbol';
            icon.innerHTML = entryIcon(icon.textContent);
        }
        if (currentTab === 'login') {
            const replay = document.createElement('button');
            replay.className = 'rv-replay';
            replay.textContent = 'نمایش معرفی روند';
            replay.onclick = showTour;
            authContainer.querySelector('.auth-panel').append(replay);
        }
    }

    function switchTab(tab) {
        currentTab = tab;
        registerStep = 1;
        renderAuthUI();
        const heading = document.getElementById('auth-heading');
        heading.tabIndex = -1;
        heading.focus({preventScroll:true});
        window.scrollTo(0,0);
    }

    function escapeHtml(value) {
        return String(value || '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    }

    function goToRegisterStep(step) {
        if (step === 2 && registerStep === 1) {
            const name = document.getElementById('auth-name')?.value.trim();
            if (!name) {
                if (typeof Utils !== 'undefined') Utils.showToast('نام و نام خانوادگی را وارد کنید.', 'warning');
                return;
            }
            const phone=RavandPhone.number(document.getElementById('rv-signup-phone').value);
            if(!/^09\d{9}$/.test(phone))return Utils.showToast('شماره موبایل معتبر وارد کن.','warning');
            registerDraft = {phone,
                accountType: document.querySelector('input[name="auth-account-type"]:checked')?.value || 'student',
                name,
                grade: document.getElementById('auth-grade')?.value || 'سایر', ageGroup: registerDraft.ageGroup, legalAccepted: registerDraft.legalAccepted, parentalConsent: registerDraft.parentalConsent
            };
        }
        if (step === 3 && registerStep === 2) {
            const ageGroup = document.getElementById('auth-age-group')?.value === 'under18' ? 'under18' : 'adult';
            const legalAccepted = document.getElementById('auth-legal-accepted')?.checked === true;
            const parentalConsent = document.getElementById('auth-parental-consent')?.checked === true;
            if (!legalAccepted) return Utils.showToast('پذیرش قوانین و حریم خصوصی الزامی است.', 'warning');
            if (ageGroup === 'under18' && !parentalConsent) return Utils.showToast('تأیید رضایت والد یا سرپرست قانونی الزامی است.', 'warning');
            Object.assign(registerDraft, { ageGroup, legalAccepted, parentalConsent });
        }
        registerStep = step;
        renderAuthUI();
    }

    function updateRoleFields() {
        const type = document.querySelector('input[name="auth-account-type"]:checked')?.value || 'student';
        document.querySelectorAll('.auth-role-option').forEach(label => label.classList.toggle('active', label.querySelector('input')?.checked));
        const label = document.getElementById('auth-grade-label');
        const select = document.getElementById('auth-grade');
        if (label) label.textContent = type === 'advisor' ? 'حوزه تخصص مشاوره' : 'مقطع تحصیلی';
        if (select && type === 'advisor') select.innerHTML = '<option value="مشاور تحصیلی">مشاور تحصیلی</option><option value="مشاور کنکور">مشاور کنکور</option><option value="برنامه‌ریز درسی">برنامه‌ریز درسی</option><option value="مشاور دانشگاهی">مشاور دانشگاهی</option>';
        else if (select) {
            select.replaceChildren(...window.RavandGrades.map(g => new Option(g, g, false, g === registerDraft.grade)));
        }
    }

    function updateConsentFields() {
        const under18 = document.getElementById('auth-age-group')?.value === 'under18';
        document.getElementById('auth-parental-consent-row')?.classList.toggle('hidden', !under18);
    }

    function togglePassword() {
        const input = document.getElementById('auth-password'), icon = document.getElementById('auth-password-icon');
        if (!input) return;
        const visible = input.type === 'text'; input.type = visible ? 'password' : 'text';
        if (icon) icon.innerHTML = entryIcon(visible ? 'visibility' : 'visibility_off');
    }

    function fillDemo(type) {
        const usernameInput = document.getElementById('auth-username');
        const passInput = document.getElementById('auth-password');
        if (usernameInput && passInput) {
            usernameInput.value = type;
            passInput.value = '1234';
            handleAuthSubmit();
        }
    }

    async function handleAuthSubmit() {
        const usernameInput = document.getElementById('auth-username');
        const passInput = document.getElementById('auth-password');

        if (!usernameInput || !passInput) return;

        const username = usernameInput.value.trim();
        const password = passInput.value.trim();

        if (!username || !password) {
            if (typeof Utils !== 'undefined') {
                Utils.showToast('لطفاً نام کاربری و رمز عبور را وارد کنید.', 'warning');
            } else {
                alert('لطفاً نام کاربری و رمز عبور را وارد کنید.');
            }
            return;
        }

        const submitButton = document.getElementById('btn-auth-submit');
        if (submitButton) submitButton.disabled = true;
        try {
            if (currentTab === 'login') {
                const user = await Storage.login(username, password);
                if (typeof Utils !== 'undefined') Utils.showToast(`خوش آمدید، ${user.name}!`, 'success');
            } else {
            const accountType = registerDraft.accountType;
            const name = registerDraft.name || username;
            const grade = registerDraft.grade;
                await Storage.register({ username, password, name: name || username, grade, accountType, ageGroup: registerDraft.ageGroup, legalAccepted: registerDraft.legalAccepted, parentalConsent: registerDraft.parentalConsent });
                if (typeof Utils !== 'undefined') {
                Utils.showToast(`ثبت‌نام شما با موفقیت انجام شد، خوش آمدید ${name}!`, 'success');
                Utils.launchConfetti();
                }
            }
            if (typeof App !== 'undefined') App.onUserChanged();
        } catch (error) {
            if (typeof Utils !== 'undefined') Utils.showToast(error.message, 'error');
            else alert(error.message);
        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    }

    async function logout() {
        await Storage.logout();
        if (typeof Utils !== 'undefined') {
            Utils.showToast('با موفقیت از سیستم خارج شدید.', 'info');
        }
        if (typeof App !== 'undefined') {
            App.onUserChanged();
        }
    }

    return {
        init,
        switchTab,
        updateRoleFields,
        updateConsentFields,
        goToRegisterStep,
        togglePassword,
        fillDemo,
        handleAuthSubmit,
        logout
    };
})();

if (typeof window !== 'undefined') {
    window.Auth = Auth;
}
