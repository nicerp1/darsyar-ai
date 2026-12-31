/**
 * api/verify-otp.js — POST /api/verify-otp
 *
 * Actions (body.action):
 *  - { action:'login', phone, code } — log in with a phone already linked
 *    to an account. Returns the same { user, data, users } shape as /api/auth.
 *  - { action:'link', phone, code } — logged-in user attaches a verified
 *    phone to their own account (the one-time popup for existing users).
 *  - { action:'signup', phone, code, username, password?, name, grade,
 *      accountType, ageGroup, legalAccepted, parentalConsent } — create a
 *    new account with a verified phone. If no password is given, a random
 *    one is set server-side; the user can set a real password later with
 *    the 'set-password' action below, and can always log in with SMS.
 *  - { action:'set-password', newPassword } — logged-in user sets/changes
 *    their password (lets SMS-created accounts add password login later).
 *
 * Codes: 6 digits, valid 3 minutes, max 5 wrong attempts.
 */
const { db, hashPassword, decorateUser, listManagedStudents, findStudentAdvisor, getSession, crypto } = require('./_supabase');
const { normalizePhone, verifyCode, findUsernameByPhone, linkPhoneToUser, createSession } = require('./_otp');

async function loadLoginPayload(username) {
    const profile = (await db(`profiles?username=eq.${encodeURIComponent(username)}&select=*`))[0];
    if (!profile) return null;
    const rows = await db(`app_data?username=eq.${encodeURIComponent(username)}&key=not.like.im_*&select=key,value`);
    const data = Object.fromEntries((rows || []).filter(row => !/^(notice_|read_|news_|im_)/.test(row.key) && !['chat_reports', 'admin_note'].includes(row.key)).map(row => [row.key, row.value]));
    const rooms = require('../lib/study-rooms');
    Object.assign(data, require('../lib/study-ledger').project(data, await rooms.settleMember(username)));
    const user = await decorateUser(profile);
    if (user.accountType === 'student') user.advisor = await findStudentAdvisor(user.username);
    const users = ['admin', 'advisor'].includes(user.accountType) ? await listManagedStudents(profile) : undefined;
    return { user, data, users };
}

module.exports = async (req, res) => {
    try {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        const body = req.body || {};
        const action = body.action;

        // --- set a password on an already-logged-in account -----------------
        if (action === 'set-password') {
            const user = await getSession(req);
            if (!user) return res.status(401).json({ error: 'ابتدا وارد حساب شوید.' });
            const newPassword = String(body.newPassword || '');
            if (newPassword.length < 8) return res.status(400).json({ error: 'رمز عبور باید حداقل ۸ نویسه باشد.' });
            await db(`profiles?username=eq.${encodeURIComponent(user.username)}`, {
                method: 'PATCH', body: JSON.stringify({ password_hash: hashPassword(newPassword) })
            });
            return res.status(200).json({ ok: true });
        }

        // --- all other actions need phone + code ----------------------------
        const phone = normalizePhone(body.phone);
        const code = String(body.code || '').replace(/[^0-9۰-۹]/g, '');
        if (!phone) return res.status(400).json({ error: 'شماره موبایل معتبر نیست.' });
        if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: 'کد تایید ۶ رقمی را کامل وارد کنید.' });

        // --- "check-only" verification (register step 3) -------------------
        // Verifies + consumes the signup code without creating anything.
        // The consumed row is the proof that link-verified checks later.
        if (action === 'check') {
            await verifyCode(phone, 'signup', code);
            return res.status(200).json({ ok: true });
        }

        if (action === 'login') {
            await verifyCode(phone, 'login', code);
            const username = await findUsernameByPhone(phone);
            if (!username) return res.status(404).json({ error: 'با این شماره حسابی ثبت نشده است. ابتدا ثبت‌نام کنید.', code: 'PHONE_NOT_REGISTERED' });
            await createSession(res, username);
            const payload = await loadLoginPayload(username);
            if (!payload) return res.status(404).json({ error: 'حساب پیدا نشد.' });
            return res.status(200).json(payload);
        }

        if (action === 'link') {
            const user = await getSession(req);
            if (!user) return res.status(401).json({ error: 'ابتدا وارد حساب شوید.' });
            await verifyCode(phone, 'link', code);
            await linkPhoneToUser(user.username, phone);
            return res.status(200).json({ ok: true, phone });
        }

        // --- attach a phone that was already verified in the signup flow ---
        // Used after a normal (username+password) registration whose step 3
        // verified the phone with purpose 'signup'. No code is re-checked;
        // the consumed OTP row proves the verification happened recently.
        if (action === 'link-verified') {
            const user = await getSession(req);
            if (!user) return res.status(401).json({ error: 'ابتدا وارد حساب شوید.' });
            const rows = await db(
                `otp_codes?phone=eq.${encodeURIComponent(phone)}&purpose=eq.signup&consumed=eq.true&order=created_at.desc&limit=1&select=created_at`
            );
            const row = rows && rows[0];
            if (!row || Date.now() - new Date(row.created_at).getTime() > 15 * 60 * 1000) {
                return res.status(400).json({ error: 'تایید شماره موبایل پیدا نشد. دوباره کد بگیرید.' });
            }
            await linkPhoneToUser(user.username, phone);
            return res.status(200).json({ ok: true, phone });
        }

        if (action === 'signup') {
            await verifyCode(phone, 'signup', code);
            const username = String(body.username || '').trim().toLowerCase();
            const password = String(body.password || '');
            const name = String(body.name || username).slice(0, 80);
            const grade = String(body.grade || '').slice(0, 80);
            const rawAccountType = body.accountType;
            const ageGroup = body.ageGroup;
            const legalAccepted = body.legalAccepted;
            const parentalConsent = body.parentalConsent;
            if (!/^[a-z0-9_.-]{3,32}$/.test(username)) return res.status(400).json({ error: 'نام کاربری معتبر نیست (حروف انگلیسی کوچک، عدد و _ . - ؛ ۳ تا ۳۲ نویسه).' });
            if (username === 'kiankaki') return res.status(409).json({ error: 'این نام کاربری در دسترس نیست.' });
            if (password && password.length < 8) return res.status(400).json({ error: 'رمز عبور باید حداقل ۸ نویسه باشد.' });
            if (legalAccepted !== true) return res.status(400).json({ error: 'پذیرش قوانین و حریم خصوصی الزامی است.' });
            if (ageGroup === 'under18' && parentalConsent !== true) return res.status(400).json({ error: 'برای کاربران زیر ۱۸ سال تأیید رضایت والدین الزامی است.' });
            if ((await db(`profiles?username=eq.${encodeURIComponent(username)}&select=username`)).length) return res.status(409).json({ error: 'این نام کاربری قبلاً ثبت شده است.' });
            if (await findUsernameByPhone(phone)) return res.status(409).json({ error: 'این شماره موبایل به حساب دیگری وصل شده است.' });
            const passwordHash = hashPassword(password || crypto.randomBytes(24).toString('hex'));
            const profile = (await db('profiles', {
                method: 'POST',
                body: JSON.stringify({
                    username, password_hash: passwordHash, name, grade,
                    role: 'user', plan: 'free',
                    avatar: rawAccountType === 'advisor' ? '👨‍🏫' : '👩‍🎓',
                    xp: 0, level: 1, streak: 0
                })
            }))[0];
            const accountType = rawAccountType === 'advisor' ? 'advisor' : 'student';
            await db('app_data?on_conflict=username,key', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: JSON.stringify({ username, key: 'account_type', value: accountType, updated_at: new Date().toISOString() }) });
            await db('app_data?on_conflict=username,key', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: JSON.stringify({ username, key: 'legal_consent', value: { ageGroup: ageGroup === 'under18' ? 'under18' : 'adult', parentalConsent: ageGroup === 'under18' ? true : false, acceptedAt: new Date().toISOString(), version: '2026-09-20' }, updated_at: new Date().toISOString() }) });
            await linkPhoneToUser(username, phone);
            await createSession(res, username);
            const payload = await loadLoginPayload(username);
            return res.status(200).json({ ...payload, passwordSet: Boolean(password) });
        }

        return res.status(400).json({ error: 'درخواست نامعتبر است.' });
    } catch (error) {
        console.error('api/verify-otp.js failed:', error);
        return res.status(error.status || 500).json({ error: error.message || 'در حال حاضر ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.', ...(error.code ? { code: error.code } : {}), ...(error.remaining !== undefined ? { remaining: error.remaining } : {}) });
    }
};
