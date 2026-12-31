/**
 * api/send-otp.js — POST /api/send-otp
 * Body: { phone, purpose }  purpose = 'login' | 'signup' | 'link'
 *
 *  - 'login' / 'signup': no session needed. Never reveals whether the
 *    phone is registered (same response either way).
 *  - 'link': the user must already be logged in (attaching a phone to
 *    their own account from the popup).
 *
 * Rate limits: 60s between sends, max 5 SMS per phone per hour.
 * The Faraz API key is read from process.env.FARAZ_API_KEY (server only).
 */
const { getSession } = require('./_supabase');
const { normalizePhone, generateCode, assertCanSend, storeCode, sendPatternSms, CODE_TTL_MS } = require('./_otp');

module.exports = async (req, res) => {
    try {
        if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
        const { phone: rawPhone, purpose: rawPurpose } = req.body || {};
        const purpose = ['login', 'signup', 'link'].includes(rawPurpose) ? rawPurpose : 'login';
        const phone = normalizePhone(rawPhone);
        if (!phone) return res.status(400).json({ error: 'شماره موبایل معتبر نیست. شماره را با ۰۹ شروع کنید.' });

        if (purpose === 'link') {
            const user = await getSession(req);
            if (!user) return res.status(401).json({ error: 'ابتدا وارد حساب شوید.' });
        }

        await assertCanSend(phone);
        const code = generateCode();
        await storeCode(phone, purpose, code);
        try {
            await sendPatternSms(phone, code);
        } catch (smsError) {
            // Don't leave a code the user can never receive.
            console.error('send-otp: SMS failed for', phone, smsError.message);
            return res.status(502).json({ error: smsError.message || 'ارسال پیامک ناموفق بود.' });
        }
        return res.status(200).json({ ok: true, expiresIn: Math.round(CODE_TTL_MS / 1000), cooldown: 60 });
    } catch (error) {
        console.error('api/send-otp.js failed:', error);
        return res.status(error.status || 500).json({ error: error.message || 'در حال حاضر ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.' });
    }
};
