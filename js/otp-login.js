/**
 * js/otp-login.js — Phone + SMS OTP login for Ravand.
 *
 * DESIGN CONSTRAINT: no visual redesign. Every new element reuses the
 * existing auth/modal classes (.auth-role-picker, .auth-field, .form-control,
 * .auth-primary-button, .modal-overlay, .modal-box, ...) and the existing
 * color/font system. This file only ADDS behaviour; it does not change
 * any existing file. Load it in index.html AFTER js/auth.js:
 *
 *     <script src="js/otp-login.js"></script>
 *
 * What it adds:
 *  1. Login tab defaults to «ورود با شماره موبایل» (phone + SMS code),
 *     with «ورود با رمز عبور» as the second method. Password login works
 *     exactly as before.
 *  2. Register step 3 asks for a verified phone (code via SMS) before
 *     the account is created; the phone is then linked server-side.
 *  3. If a phone is not registered, the login tab offers a compact
 *     «ثبت‌نام با موبایل» form (name, username, grade, account type,
 *     consent, optional password).
 *  4. Logged-in users without a verified phone get a one-time popup
 *     (same modal system as the rest of the app) asking for their number;
 *     «بعداً» dismisses it only for the current session.
 *
 * All API calls go to the server functions /api/send-otp and
 * /api/verify-otp. The Faraz API key is never present in this file.
 */
(function () {
    'use strict';

    var CODE_TTL_SECONDS = 180;      // must match api/_otp.js
    var RESEND_COOLDOWN_SECONDS = 60;

    var method = 'phone';            // 'phone' (default) | 'password'
    var verifiedPhone = null;        // phone verified in the register flow
    var loginStage = 'phone';        // 'phone' | 'code' | 'signup'
    var loginPhone = '';
    var timers = {};

    function $(id) { return document.getElementById(id); }
    function toast(msg, type) {
        if (typeof Utils !== 'undefined' && Utils.showToast) Utils.showToast(msg, type || 'info');
        else alert(msg);
    }
    function toEnDigits(s) {
        return String(s || '').replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
            .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
    }
    function cleanPhone(v) { return toEnDigits(v).replace(/[^0-9+]/g, ''); }
    function validPhone(p) { return /^09\d{9}$/.test(p); }

    async function postJSON(url, body) {
        const res = await fetch(url, {
            method: 'POST', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const payload = await res.json().catch(function () { return {}; });
        if (!res.ok) {
            var err = new Error(payload.error || 'خطا در ارتباط با سرور');
            err.code = payload.code; err.status = res.status; err.remaining = payload.remaining;
            throw err;
        }
        return payload;
    }

    function startCountdown(key, seconds, el, onDone) {
        stopCountdown(key);
        var left = seconds;
        function tick() {
            if (!el || !document.body.contains(el)) { stopCountdown(key); return; }
            var m = Math.floor(left / 60), s = left % 60;
            el.textContent = (m < 10 ? '۰' + m : m) + ':' + (s < 10 ? '۰' + s : s);
            if (left <= 0) { stopCountdown(key); if (onDone) onDone(); return; }
            left--;
        }
        tick();
        timers[key] = setInterval(tick, 1000);
    }
    function stopCountdown(key) { if (timers[key]) { clearInterval(timers[key]); delete timers[key]; } }

    /* ---------------- login tab: method picker + phone panel ---------------- */

    function isLoginTab() {
        var btn = $('btn-auth-submit');
        return !!btn && btn.textContent.indexOf('ورود به روند') !== -1;
    }
    function isRegisterStep3() {
        var btn = $('btn-auth-submit');
        return !!btn && btn.textContent.indexOf('ایجاد حساب') !== -1;
    }

    function buildMethodPicker() {
        var fs = document.createElement('fieldset');
        fs.className = 'auth-role-picker';
        fs.id = 'otp-method-picker';
        fs.innerHTML = '<legend>روش ورود</legend>' +
            '<label class="auth-role-option' + (method === 'phone' ? ' active' : '') + '">' +
            '<input type="radio" name="otp-auth-method" value="phone"' + (method === 'phone' ? ' checked' : '') + '>' +
            '<span><strong>ورود با شماره موبایل</strong><small>دریافت کد تایید پیامکی</small></span></label>' +
            '<label class="auth-role-option' + (method === 'password' ? ' active' : '') + '">' +
            '<input type="radio" name="otp-auth-method" value="password"' + (method === 'password' ? ' checked' : '') + '>' +
            '<span><strong>ورود با رمز عبور</strong><small>نام کاربری و رمز عبور</small></span></label>';
        fs.addEventListener('change', function (e) {
            method = e.target.value;
            fs.querySelectorAll('.auth-role-option').forEach(function (label) {
                label.classList.toggle('active', label.querySelector('input').checked);
            });
            applyMethodVisibility();
        });
        return fs;
    }

    function buildPhonePanel() {
        var wrap = document.createElement('div');
        wrap.id = 'otp-phone-panel';
        wrap.innerHTML =
            '<div class="auth-field"><label class="form-label" for="otp-phone">شماره موبایل</label>' +
            '<div class="auth-input-wrap"><input type="tel" id="otp-phone" class="form-control" placeholder="۰۹۱۲۳۴۵۶۷۸۹" dir="ltr" style="text-align:right" inputmode="tel" autocomplete="tel-national" required></div></div>' +
            '<div id="otp-code-row" class="auth-field hidden"><label class="form-label" for="otp-code">کد تایید پیامکی</label>' +
            '<div class="auth-input-wrap"><input type="text" id="otp-code" class="form-control" placeholder="۱۲۳۴۵۶" dir="ltr" style="text-align:center;letter-spacing:6px" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></div>' +
            '<small id="otp-hint" style="color:#dbd7ea"></small></div>' +
            '<div id="otp-resend-row" class="rv-account-link hidden"><span id="otp-timer"></span> ' +
            '<button type="button" id="otp-resend">ارسال دوباره کد</button> · ' +
            '<button type="button" id="otp-change-phone">تغییر شماره</button></div>';
        wrap.querySelector('#otp-phone').addEventListener('input', function (e) { e.target.value = cleanPhone(e.target.value); });
        wrap.querySelector('#otp-code').addEventListener('input', function (e) {
            e.target.value = toEnDigits(e.target.value).replace(/[^0-9]/g, '').slice(0, 6);
        });
        wrap.querySelector('#otp-resend').addEventListener('click', function () { sendLoginCode(true); });
        wrap.querySelector('#otp-change-phone').addEventListener('click', function () {
            loginStage = 'phone';
            wrap.querySelector('#otp-code-row').classList.add('hidden');
            wrap.querySelector('#otp-resend-row').classList.add('hidden');
            var phoneInput = wrap.querySelector('#otp-phone');
            phoneInput.disabled = false; phoneInput.focus();
            var hint = wrap.querySelector('#otp-hint'); if (hint) hint.textContent = '';
        });
        return wrap;
    }

    function applyMethodVisibility() {
        var phonePanel = $('otp-phone-panel');
        var passPanel = $('otp-password-panel');
        if (!phonePanel || !passPanel) return;
        var usePhone = method === 'phone';
        phonePanel.classList.toggle('hidden', !usePhone);
        passPanel.classList.toggle('hidden', usePhone);
        var userInput = $('auth-username'), passInput = $('auth-password');
        if (userInput) userInput.required = !usePhone;
        if (passInput) passInput.required = !usePhone;
    }

    function injectLoginTab() {
        var form = $('auth-form');
        var userField = $('auth-username') && $('auth-username').closest('.auth-field');
        if (!form || !userField || $('otp-method-picker')) return;
        // Group the existing username/password/recovery fields so they can
        // be hidden as one block when the phone method is active.
        var passPanel = document.createElement('div');
        passPanel.id = 'otp-password-panel';
        var passField = $('auth-password') && $('auth-password').closest('.auth-field');
        var recovery = form.querySelector('.rv-recovery');
        form.insertBefore(passPanel, userField);
        passPanel.appendChild(userField);
        if (passField) passPanel.appendChild(passField);
        if (recovery) passPanel.appendChild(recovery);
        form.insertBefore(buildMethodPicker(), passPanel);
        form.insertBefore(buildPhonePanel(), passPanel);
        applyMethodVisibility();
    }

    /* ---------------- register step 3: phone verification ---------------- */

    function injectRegisterPhone() {
        var form = $('auth-form');
        if (!form || $('otp-reg-phone-block')) return;
        var userField = $('auth-username') && $('auth-username').closest('.auth-field');
        if (!userField) return;
        var block = document.createElement('div');
        block.id = 'otp-reg-phone-block';
        block.innerHTML =
            '<div class="auth-field"><label class="form-label" for="otp-reg-phone">شماره موبایل <small style="color:#dbd7ea">(برای ورود با پیامک و بازیابی حساب)</small></label>' +
            '<div class="auth-input-wrap"><input type="tel" id="otp-reg-phone" class="form-control" placeholder="۰۹۱۲۳۴۵۶۷۸۹" dir="ltr" style="text-align:right" inputmode="tel" autocomplete="tel-national"></div></div>' +
            '<div class="auth-submit-row"><button type="button" id="otp-reg-send" class="auth-primary-button">ارسال کد تایید</button></div>' +
            '<div id="otp-reg-code-row" class="auth-field hidden"><label class="form-label" for="otp-reg-code">کد تایید پیامکی</label>' +
            '<div class="auth-input-wrap"><input type="text" id="otp-reg-code" class="form-control" placeholder="۱۲۳۴۵۶" dir="ltr" style="text-align:center;letter-spacing:6px" inputmode="numeric" maxlength="6"></div>' +
            '<small id="otp-reg-hint" style="color:#dbd7ea"></small></div>' +
            '<div class="auth-submit-row hidden" id="otp-reg-verify-row"><button type="button" id="otp-reg-verify" class="auth-primary-button">تایید کد</button></div>' +
            '<small id="otp-reg-status" style="color:#dbd7ea"></small>';
        form.insertBefore(block, userField);
        block.querySelector('#otp-reg-phone').addEventListener('input', function (e) { e.target.value = cleanPhone(e.target.value); });
        block.querySelector('#otp-reg-code').addEventListener('input', function (e) { e.target.value = toEnDigits(e.target.value).replace(/[^0-9]/g, '').slice(0, 6); });
        block.querySelector('#otp-reg-send').addEventListener('click', sendRegisterCode);
        block.querySelector('#otp-reg-verify').addEventListener('click', verifyRegisterCode);
    }

    async function sendRegisterCode() {
        var phone = cleanPhone($('otp-reg-phone').value);
        if (!validPhone(phone)) { toast('شماره موبایل معتبر نیست. شماره را با ۰۹ شروع کنید.', 'warning'); return; }
        var btn = $('otp-reg-send'); if (btn) btn.disabled = true;
        try {
            await postJSON('/api/send-otp', { phone: phone, purpose: 'signup' });
            $('otp-reg-code-row').classList.remove('hidden');
            $('otp-reg-verify-row').classList.remove('hidden');
            $('otp-reg-phone').disabled = true;
            $('otp-reg-hint').textContent = 'کد ۶ رقمی به ' + phone + ' ارسال شد. اعتبار کد: ';
            var timerEl = document.createElement('span'); $('otp-reg-hint').appendChild(timerEl);
            startCountdown('reg', CODE_TTL_SECONDS, timerEl, function () {
                $('otp-reg-hint').textContent = 'کد منقضی شد. کد تازه بگیرید.';
                $('otp-reg-phone').disabled = false;
            });
            $('otp-reg-code').focus();
            toast('کد تایید ارسال شد.', 'success');
        } catch (e) { toast(e.message, 'error'); }
        finally { if (btn) btn.disabled = false; }
    }

    async function verifyRegisterCode() {
        var phone = cleanPhone($('otp-reg-phone').value);
        var code = toEnDigits($('otp-reg-code').value);
        if (!/^\d{6}$/.test(code)) { toast('کد تایید ۶ رقمی را کامل وارد کنید.', 'warning'); return; }
        var btn = $('otp-reg-verify'); if (btn) btn.disabled = true;
        try {
            // Server-side check: verifies + consumes the signup code. The
            // consumed row is the proof that 'link-verified' checks after
            // the account is created.
            await postJSON('/api/verify-otp', { action: 'check', phone: phone, code: code });
            verifiedPhone = phone;
            window.__ravandPendingOtp = { phone: phone };
            $('otp-reg-status').textContent = '✓ شماره تایید شد. حالا «ایجاد حساب» را بزنید.';
            $('otp-reg-code-row').classList.add('hidden');
            $('otp-reg-verify-row').classList.add('hidden');
            stopCountdown('reg');
            toast('شماره موبایل تایید شد.', 'success');
        } catch (e) { toast(e.message, 'error'); }
        finally { if (btn) btn.disabled = false; }
    }

    /* ---------------- phone login flow ---------------- */

    async function sendLoginCode(isResend) {
        var phoneInput = $('otp-phone');
        var phone = cleanPhone(phoneInput.value);
        if (!validPhone(phone)) { toast('شماره موبایل معتبر نیست. شماره را با ۰۹ شروع کنید.', 'warning'); return; }
        var btn = $('otp-resend'); if (btn) btn.disabled = true;
        try {
            await postJSON('/api/send-otp', { phone: phone, purpose: 'login' });
            loginPhone = phone; loginStage = 'code';
            phoneInput.disabled = true;
            $('otp-code-row').classList.remove('hidden');
            $('otp-resend-row').classList.remove('hidden');
            var hint = $('otp-hint');
            hint.textContent = 'کد ۶ رقمی به ' + phone + ' ارسال شد. اعتبار کد: ';
            var timerEl = document.createElement('span'); hint.appendChild(timerEl);
            startCountdown('login', CODE_TTL_SECONDS, timerEl, function () {
                loginStage = 'phone';
                hint.textContent = 'کد منقضی شد. کد تازه بگیرید.';
                phoneInput.disabled = false;
            });
            $('otp-code').focus();
            if (!isResend) toast('کد تایید ارسال شد.', 'success');
        } catch (e) { toast(e.message, 'error'); }
        finally {
            var btn2 = $('otp-resend');
            if (btn2) setTimeout(function () { btn2.disabled = false; }, RESEND_COOLDOWN_SECONDS * 1000);
        }
    }

    async function finishPhoneLogin() {
        var code = toEnDigits($('otp-code').value);
        if (!/^\d{6}$/.test(code)) { toast('کد تایید ۶ رقمی را کامل وارد کنید.', 'warning'); return; }
        try {
            var payload = await postJSON('/api/verify-otp', { action: 'login', phone: loginPhone, code: code });
            applyLoginPayload(payload);
            toast('خوش آمدید، ' + payload.user.name + '!', 'success');
        } catch (e) {
            if (e.code === 'PHONE_NOT_REGISTERED') { showPhoneSignupForm(); return; }
            toast(e.message, 'error');
        }
    }

    function applyLoginPayload(payload) {
        if (typeof Storage !== 'undefined') {
            Storage.setCurrentUser(payload.user);
            Storage.applyServerData(payload.data || {});
            if (payload.users) Storage.applyServerData({ users: payload.users });
        }
        if (typeof App !== 'undefined' && App.onUserChanged) App.onUserChanged();
    }

    /* Compact signup shown when the phone has no account yet. All fields
       reuse the existing register-form classes; nothing new is styled. */
    function showPhoneSignupForm() {
        loginStage = 'signup';
        suCodeSent = false;
        var panel = $('otp-phone-panel');
        panel.innerHTML =
            '<p style="color:#e1deee;line-height:1.9">با این شماره حسابی ثبت نشده است. برای ساخت حساب، موارد زیر را کامل کنید:</p>' +
            '<div class="form-group"><label class="form-label" for="otp-su-name">نام و نام خانوادگی</label><input type="text" id="otp-su-name" class="form-control" placeholder="مثلاً علی رضایی" autocomplete="name"></div>' +
            '<div class="form-group"><label class="form-label" for="otp-su-username">نام کاربری</label><input type="text" id="otp-su-username" class="form-control" placeholder="نام کاربری انگلیسی" autocomplete="username" autocapitalize="none"></div>' +
            '<div class="form-group"><label class="form-label" for="otp-su-grade">رشته و مقطع تحصیلی</label><select id="otp-su-grade" class="form-control"><option>دوازدهم تجربی</option><option>دوازدهم ریاضی</option><option>دوازدهم انسانی</option><option>دانشجوی کارشناسی</option><option>پایه‌های دهم و یازدهم</option><option>سایر مقاطع</option></select></div>' +
            '<fieldset class="auth-role-picker"><legend>نوع حساب کاربری</legend>' +
            '<label class="auth-role-option active"><input type="radio" name="otp-su-type" value="student" checked><span><strong>دانش‌آموز</strong><small>برنامه و گزارش مطالعه</small></span></label>' +
            '<label class="auth-role-option"><input type="radio" name="otp-su-type" value="advisor"><span><strong>مشاور</strong><small>مدیریت دانش‌آموزان</small></span></label></fieldset>' +
            '<div class="form-group"><label class="form-label" for="otp-su-password">رمز عبور <small style="color:#dbd7ea">(اختیاری؛ برای ورود با رمز، حداقل ۸ نویسه)</small></label><input type="password" id="otp-su-password" class="form-control" placeholder="رمز عبور" autocomplete="new-password"></div>' +
            '<div class="form-group"><label class="form-label" for="otp-su-age">رده سنی</label><select id="otp-su-age" class="form-control"><option value="adult">۱۸ سال یا بیشتر</option><option value="under18">کمتر از ۱۸ سال</option></select></div>' +
            '<label class="auth-check" id="otp-su-parent-row" style="display:none"><input id="otp-su-parent" type="checkbox"><span>والد یا سرپرست قانونی با ساخت حساب موافق است.</span></label>' +
            '<label class="auth-check"><input id="otp-su-legal" type="checkbox"><span>قوانین و <a href="privacy.html" target="_blank" rel="noopener">حریم خصوصی روند</a> را خوانده‌ام و می‌پذیرم.</span></label>' +
            '<div id="otp-su-code-row" class="auth-field hidden"><label class="form-label" for="otp-su-code">کد تایید پیامکی <small style="color:#dbd7ea">(کد تازه به شماره‌تان ارسال شد)</small></label>' +
            '<div class="auth-input-wrap"><input type="text" id="otp-su-code" class="form-control" placeholder="۱۲۳۴۵۶" dir="ltr" style="text-align:center;letter-spacing:6px" inputmode="numeric" maxlength="6"></div></div>' +
            '<div class="auth-submit-row"><button type="button" id="otp-su-back" class="auth-back-button">بازگشت</button><button type="submit" id="otp-su-submit" class="auth-primary-button">ایجاد حساب</button></div>';
        panel.querySelectorAll('.auth-role-option').forEach(function (label) {
            label.addEventListener('click', function () {
                panel.querySelectorAll('.auth-role-option').forEach(function (l) { l.classList.remove('active'); });
                label.classList.add('active');
            });
        });
        $('otp-su-age').addEventListener('change', function (e) {
            $('otp-su-parent-row').style.display = e.target.value === 'under18' ? '' : 'none';
        });
        $('otp-su-back').addEventListener('click', function () { location.reload(); });
        $('otp-su-code').addEventListener('input', function (e) { e.target.value = toEnDigits(e.target.value).replace(/[^0-9]/g, '').slice(0, 6); });
        $('otp-su-submit').addEventListener('click', submitPhoneSignup);
    }

    var suCodeSent = false;
    async function submitPhoneSignup() {
        var btn = $('otp-su-submit');
        // Step 1: validate the form, then send a fresh signup code.
        if (!suCodeSent) {
            var username0 = $('otp-su-username').value.trim().toLowerCase();
            var name0 = $('otp-su-name').value.trim();
            var password0 = $('otp-su-password').value;
            var ageGroup0 = $('otp-su-age').value;
            if (!name0) { toast('نام و نام خانوادگی را وارد کنید.', 'warning'); return; }
            if (!/^[a-z0-9_.-]{3,32}$/.test(username0)) { toast('نام کاربری معتبر نیست (حروف انگلیسی کوچک، عدد و _ . -).', 'warning'); return; }
            if (password0 && password0.length < 8) { toast('رمز عبور باید حداقل ۸ نویسه باشد.', 'warning'); return; }
            if (!$('otp-su-legal').checked) { toast('پذیرش قوانین و حریم خصوصی الزامی است.', 'warning'); return; }
            if (ageGroup0 === 'under18' && !$('otp-su-parent').checked) { toast('تأیید رضایت والد یا سرپرست قانونی الزامی است.', 'warning'); return; }
            if (btn) btn.disabled = true;
            try {
                // The login code was already consumed by the login attempt,
                // so a fresh code is sent for the signup purpose.
                await postJSON('/api/send-otp', { phone: loginPhone, purpose: 'signup' });
                suCodeSent = true;
                $('otp-su-code-row').classList.remove('hidden');
                btn.textContent = 'تایید کد و ایجاد حساب';
                $('otp-su-code').focus();
                toast('کد تایید برای تکمیل ثبت‌نام ارسال شد.', 'success');
            } catch (e) { toast(e.message, 'error'); }
            finally { if (btn) btn.disabled = false; }
            return;
        }
        // Step 2: verify the fresh code and create the account.
        var code = toEnDigits($('otp-su-code').value);
        if (!/^\d{6}$/.test(code)) { toast('کد تایید ۶ رقمی را کامل وارد کنید.', 'warning'); return; }
        if (btn) btn.disabled = true;
        try {
            var payload = await postJSON('/api/verify-otp', {
                action: 'signup', phone: loginPhone, code: code,
                username: $('otp-su-username').value.trim().toLowerCase(),
                password: $('otp-su-password').value,
                name: $('otp-su-name').value.trim(),
                grade: $('otp-su-grade').value,
                accountType: (document.querySelector('input[name="otp-su-type"]:checked') || {}).value || 'student',
                ageGroup: $('otp-su-age').value, legalAccepted: true,
                parentalConsent: $('otp-su-age').value === 'under18'
            });
            suCodeSent = false;
            applyLoginPayload(payload);
            toast('ثبت‌نام شما با موفقیت انجام شد، خوش آمدید ' + payload.user.name + '!', 'success');
        } catch (e) { toast(e.message, 'error'); }
        finally { if (btn) btn.disabled = false; }
    }

    /* ---------------- wrap Auth.handleAuthSubmit ---------------- */

    function wrapAuthSubmit() {
        if (typeof Auth === 'undefined' || !Auth.handleAuthSubmit || Auth.handleAuthSubmit.__otpWrapped) return;
        var original = Auth.handleAuthSubmit;
        var wrapped = async function () {
            try {
                if (isLoginTab() && method === 'phone') {
                    if (loginStage === 'phone') { await sendLoginCode(false); return; }
                    if (loginStage === 'code') { await finishPhoneLogin(); return; }
                    return; // signup stage has its own submit button
                }
                if (isRegisterStep3()) {
                    if (!verifiedPhone) {
                        toast('اول شماره موبایل را با کد پیامکی تایید کنید.', 'warning');
                        var input = $('otp-reg-phone'); if (input) input.focus();
                        return;
                    }
                    await original();
                    // If registration succeeded we are now logged in: attach
                    // the phone that was verified in step 3 (server checks
                    // the consumed signup OTP row — no code is re-sent).
                    var user = (typeof Storage !== 'undefined') ? Storage.getCurrentUser() : null;
                    if (user && window.__ravandPendingOtp) {
                        try {
                            await postJSON('/api/verify-otp', { action: 'link-verified', phone: verifiedPhone });
                            if (typeof Storage !== 'undefined') Storage.applyServerData({ phone: { number: verifiedPhone, verifiedAt: new Date().toISOString() } });
                        } catch (e) { toast('حساب ساخته شد، ولی ثبت شماره موبایل ناموفق بود: ' + e.message, 'warning'); }
                        window.__ravandPendingOtp = null;
                    }
                    return;
                }
            } catch (e) { toast(e.message, 'error'); return; }
            return original();
        };
        wrapped.__otpWrapped = true;
        Auth.handleAuthSubmit = wrapped;
    }

    /* ---------------- one-time popup for existing users ---------------- */

    function buildPhonePopup() {
        if ($('modal-link-phone')) return;
        var overlay = document.createElement('div');
        overlay.id = 'modal-link-phone';
        overlay.className = 'modal-overlay';
        overlay.innerHTML =
            '<div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="link-phone-title">' +
            '<div class="modal-header"><div class="modal-title" id="link-phone-title">ثبت شماره موبایل</div>' +
            '<button class="icon-btn" type="button" onclick="Utils.closeModal(\'modal-link-phone\')" aria-label="بستن"><span aria-hidden="true">✕</span></button></div>' +
            '<div class="modal-body"><p>برای ورود سریع‌تر با پیامک و بازیابی حساب، شماره موبایلت را ثبت و تایید کن. شماره‌ات فقط برای ورود استفاده می‌شود و به کسی نشان داده نمی‌شود.</p>' +
            '<div class="form-group"><label class="form-label" for="otp-pop-phone">شماره موبایل</label>' +
            '<input id="otp-pop-phone" class="form-control" type="tel" dir="ltr" style="text-align:right" inputmode="tel" placeholder="۰۹۱۲۳۴۵۶۷۸۹"></div>' +
            '<div id="otp-pop-code-row" class="form-group hidden"><label class="form-label" for="otp-pop-code">کد تایید پیامکی</label>' +
            '<input id="otp-pop-code" class="form-control" type="text" dir="ltr" style="text-align:center;letter-spacing:6px" inputmode="numeric" maxlength="6" placeholder="۱۲۳۴۵۶">' +
            '<small id="otp-pop-hint" style="color:var(--text-muted,#dbd7ea)"></small></div></div>' +
            '<div class="modal-footer"><button class="btn-primary" type="button" id="otp-pop-later">بعداً</button>' +
            '<button id="otp-pop-action" class="btn-gold" type="button">ارسال کد تایید</button></div>' +
            '</div>';
        document.body.appendChild(overlay);
        overlay.querySelector('#otp-pop-phone').addEventListener('input', function (e) { e.target.value = cleanPhone(e.target.value); });
        overlay.querySelector('#otp-pop-code').addEventListener('input', function (e) { e.target.value = toEnDigits(e.target.value).replace(/[^0-9]/g, '').slice(0, 6); });
        overlay.querySelector('#otp-pop-later').addEventListener('click', function () {
            try { sessionStorage.setItem('ravand.phone-prompt-dismissed', '1'); } catch (e) {}
            closePopup();
        });
        overlay.querySelector('#otp-pop-action').addEventListener('click', popupAction);
    }

    function openPopup() {
        buildPhonePopup();
        if (typeof Utils !== 'undefined' && Utils.openModal) Utils.openModal('modal-link-phone');
        else { var el = $('modal-link-phone'); if (el) { el.classList.add('active'); el.style.display = 'flex'; } }
    }
    function closePopup() {
        if (typeof Utils !== 'undefined' && Utils.closeModal) Utils.closeModal('modal-link-phone');
        else { var el = $('modal-link-phone'); if (el) { el.classList.remove('active'); el.style.display = 'none'; } }
    }

    var popupStage = 'phone';
    async function popupAction() {
        var phone = cleanPhone($('otp-pop-phone').value);
        if (popupStage === 'phone') {
            if (!validPhone(phone)) { toast('شماره موبایل معتبر نیست.', 'warning'); return; }
            try {
                await postJSON('/api/send-otp', { phone: phone, purpose: 'link' });
                popupStage = 'code';
                $('otp-pop-code-row').classList.remove('hidden');
                $('otp-pop-phone').disabled = true;
                $('otp-pop-action').textContent = 'تایید و ثبت شماره';
                $('otp-pop-hint').textContent = 'کد ۶ رقمی به ' + phone + ' ارسال شد.';
                $('otp-pop-code').focus();
            } catch (e) { toast(e.message, 'error'); }
        } else {
            var code = toEnDigits($('otp-pop-code').value);
            if (!/^\d{6}$/.test(code)) { toast('کد تایید ۶ رقمی را کامل وارد کنید.', 'warning'); return; }
            try {
                await postJSON('/api/verify-otp', { action: 'link', phone: phone, code: code });
                if (typeof Storage !== 'undefined') Storage.applyServerData({ phone: { number: phone, verifiedAt: new Date().toISOString() } });
                toast('شماره موبایلت ثبت شد.', 'success');
                popupStage = 'phone';
                closePopup();
            } catch (e) { toast(e.message, 'error'); }
        }
    }

    function maybeShowPhonePopup() {
        try {
            if (typeof Storage === 'undefined') return;
            var user = Storage.getCurrentUser();
            if (!user) return;
            var phone = Storage.get('phone');
            if (phone && phone.verifiedAt) return;
            if (sessionStorage.getItem('ravand.phone-prompt-dismissed')) return;
            if ($('auth-view') && $('auth-view').style.display !== 'none' && !$('auth-view').innerHTML) return;
            openPopup();
        } catch (e) { /* never break the app for the popup */ }
    }

    /* ---------------- boot ---------------- */

    function injectCurrentView() {
        try {
            if (!$('auth-form')) return;
            if (isLoginTab()) injectLoginTab();
            else if (isRegisterStep3()) injectRegisterPhone();
        } catch (e) { /* original auth UI stays untouched */ }
    }

    function init() {
        wrapAuthSubmit();
        injectCurrentView();
        var authView = $('auth-view');
        if (authView && typeof MutationObserver !== 'undefined') {
            new MutationObserver(function () { wrapAuthSubmit(); injectCurrentView(); })
                .observe(authView, { childList: true, subtree: true });
        }
        // The popup is checked after login and on every app start.
        if (typeof App !== 'undefined' && App.onUserChanged && !App.onUserChanged.__otpWrapped) {
            var orig = App.onUserChanged;
            var wrappedApp = function () {
                var r = orig.apply(this, arguments);
                setTimeout(maybeShowPhonePopup, 1200);
                return r;
            };
            wrappedApp.__otpWrapped = true;
            App.onUserChanged = wrappedApp;
        }
        setTimeout(maybeShowPhonePopup, 2500);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    window.RavandOtp = { maybeShowPhonePopup: maybeShowPhonePopup };
})();
