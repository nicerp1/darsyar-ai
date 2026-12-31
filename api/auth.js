const otp=require('../lib/phone-auth');
const { db, hashPassword, verifyPassword, decorateUser, listManagedStudents, findStudentAdvisor, crypto } = require('./_supabase');

function setCookie(res, token, maxAge = 60 * 60 * 24 * 30) {
    res.setHeader('Set-Cookie', `studymate_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`);
}

module.exports = async (req, res) => {
    res.setHeader("Cache-Control","no-store");
    try {
        if(req.method==='GET' && req.query?.sms==='status'){
            const ready=Boolean(process.env.FARAZ_API_KEY?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.SUPABASE_URL);
            return res.status(ready?200:503).json({ready});
        }
        if (req.method === 'DELETE') {
            const token = String(req.headers.cookie || '').match(/studymate_session=([^;]+)/)?.[1];
            if (token) await db(`sessions?token=eq.${encodeURIComponent(decodeURIComponent(token))}`, { method: 'DELETE' });
            setCookie(res, '', 0);
            return res.status(200).json({ ok: true });
        }
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        const { action, username: rawUsername, password, name, grade, accountType: rawAccountType, ageGroup, legalAccepted, parentalConsent } = req.body || {};
        if(action==='send-code'||action==='link'||action==='change'){
            otp.guard(req,res);
            if(action==='send-code')return res.status(200).json(await otp.send(req));
            const {phone,user}=await otp.consume(req,action);
            if(action==='change')await otp.change(user,phone);
            else await otp.attach(user,phone);
            return res.status(200).json({ok:true});
        }
        let username = String(rawUsername || '').trim().toLowerCase();
        const sms=action==='sms';
        if(sms || action==='register')otp.guard(req,res);
        if(sms){
            const {phone,user}=await otp.consume(req,'login');
            username=await otp.lookup(phone);
            if(username && user!==username+':'+(await otp.verified(username))?.rev)otp.fail(409,'کد جدید بگیر.');
            if(!username)otp.fail(404,'این شماره هنوز به حسابی وصل نیست. اگر حساب داری با رمز وارد شو، وگرنه ثبت‌نام کن.');
        }else if(action==='login' && otp.normalizePhone(username) && !req.body.usernameOnly){
            const linked=await otp.lookup(otp.normalizePhone(username));
            if(linked)username=linked;
        }
        if (!/^[a-z0-9_.-]{3,32}$/.test(username) || (!sms && (typeof password!=='string'||password.length<4||password.length>256))) return res.status(400).json({ error: 'نام کاربری یا رمز عبور معتبر نیست.' });
        let profile;
        if (action === 'register') {
            if (username === 'kiankaki') return res.status(409).json({error:'این نام کاربری در دسترس نیست.'});
            if (String(password || '').length < 8) return res.status(400).json({ error: 'رمز عبور باید حداقل ۸ نویسه باشد.' });
            if (legalAccepted !== true) return res.status(400).json({ error: 'پذیرش قوانین و حریم خصوصی الزامی است.' });
            if (ageGroup === 'under18' && parentalConsent !== true) return res.status(400).json({ error: 'برای کاربران زیر ۱۸ سال تأیید رضایت والدین الزامی است.' });
            if ((await db(`profiles?username=eq.${encodeURIComponent(username)}&select=username`)).length) return res.status(409).json({ error: 'این نام کاربری قبلاً ثبت شده است.' });
            if(!['adult','under18'].includes(ageGroup))otp.fail(400,'رده سنی رو انتخاب کن.');
            const {phone}=await otp.consume(req,'signup');
            if(await otp.lookup(phone))otp.fail(409,'قبلاً با این شماره ثبت‌نام شده. با موبایل وارد شو.');
            const passwordHash=hashPassword(password);
            profile = (await db('profiles', { method: 'POST', body: JSON.stringify({
                username, password_hash: passwordHash, name: String(name || username).slice(0, 80), grade: String(grade || '').slice(0, 80),
                role: username === 'kiankaki' ? 'admin' : 'user', plan: 'free', avatar: rawAccountType === 'advisor' ? '👨‍🏫' : '👩‍🎓', xp: 0, level: 1, streak: 0
            }) }))[0];
            const accountType = username === 'kiankaki' ? 'admin' : rawAccountType === 'advisor' ? 'advisor' : 'student';
            try {
                await otp.attach(username,phone,[
                    otp.row('account_type',accountType,username),
                    otp.row('legal_consent',{ageGroup,parentalConsent:ageGroup==='under18',acceptedAt:new Date().toISOString(),version:'2026-09-20'},username)
                ]);
            }catch(e){
                // Do not undo a committed write if the response was lost.
                const saved=await otp.verified(username);
                if(saved?.number!==phone){
                    if(!saved)await db('profiles?username=eq.'+encodeURIComponent(username)+'&registered_at=eq.'+encodeURIComponent(profile.registered_at),{method:'DELETE'});
                    throw e;
                }
            }
        } else if (action === 'login'||sms) {
            profile = (await db(`profiles?username=eq.${encodeURIComponent(username)}&select=*`))[0];
            if (!profile || (!sms && !verifyPassword(password, profile.password_hash))) return res.status(401).json({ error: 'نام کاربری یا رمز عبور اشتباه است.' });
        } else return res.status(400).json({ error: 'درخواست نامعتبر است.' });

        const token = crypto.randomBytes(32).toString('hex');
        await db('sessions', { method: 'POST', body: JSON.stringify({ token, username, expires_at: new Date(Date.now() + 30 * 864e5).toISOString() }) });
        setCookie(res, token);
        const rows = await db(`app_data?username=eq.${encodeURIComponent(username)}&key=not.like.im_*&select=key,value`);
        const data = Object.fromEntries((rows || []).filter(row => !/^(notice_|read_|news_|im_)/.test(row.key) && !['chat_reports','admin_note'].includes(row.key)).map(row => [row.key, row.value]));
        const rooms = require('../lib/study-rooms');
        Object.assign(data,require('../lib/study-ledger').project(data,await rooms.settleMember(username)));
        const user = await decorateUser(profile);
        user.phoneVerified=Boolean((await otp.verified(username))?.verifiedAt);
        if (user.accountType === 'student') user.advisor = await findStudentAdvisor(user.username);
        const users = ['admin', 'advisor'].includes(user.accountType) ? await listManagedStudents(profile) : undefined;
        res.status(200).json({ ok:true, user, data, users });
    } catch (error) { if(error.publicStatus)return otp.error(res,error); res.status(500).json({ error: 'در حال حاضر ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.' }); }
};
