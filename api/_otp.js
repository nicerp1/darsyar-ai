/**
 * api/_otp.js — shared helpers for phone + SMS OTP login (Ravand).
 *
 * Security rules enforced here:
 *  - The Faraz API key lives ONLY in the server env var FARAZ_API_KEY.
 *    It is never sent to the browser and never appears in any file.
 *  - OTP codes are stored only as SHA-256 hashes, never in plain text.
 *  - Rate limits are enforced server-side (per phone number).
 *
 * Requires the Supabase table `otp_codes` (see ../supabase/otp_codes.sql).
 * Phone numbers are stored on the user's record in the existing `app_data`
 * table under key `phone` = { number, verifiedAt } — no profiles change.
 */
const { db, crypto } = require('./_supabase');

const CODE_TTL_MS = 3 * 60 * 1000;      // code valid 3 minutes
const RESEND_COOLDOWN_MS = 60 * 1000;  // 60s between sends, per phone
const MAX_SENDS_PER_HOUR = 5;          // max 5 SMS per phone per hour
const MAX_VERIFY_ATTEMPTS = 5;         // max 5 wrong codes, then code dies

function normalizePhone(raw) {
    let p = String(raw || '').replace(/[\s\-()]/g, '');
    p = p.replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    p = p.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    if (p.startsWith('+98')) p = '0' + p.slice(3);
    else if (p.startsWith('0098')) p = '0' + p.slice(4);
    else if (p.startsWith('98') && p.length === 12) p = '0' + p.slice(2);
    return /^09\d{9}$/.test(p) ? p : null;
}

function generateCode() {
    return String(crypto.randomInt(100000, 1000000)); // 6 digits, no leading zero
}

function hashCode(code) {
    return crypto.createHash('sha256').update(String(code)).digest('hex');
}

function safeEqual(a, b) {
    const ba = Buffer.from(String(a || ''), 'utf8');
    const bb = Buffer.from(String(b || ''), 'utf8');
    return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

async function assertCanSend(phone) {
    const now = Date.now();
    const hourAgo = new Date(now - 60 * 60 * 1000).toISOString();
    const recent = await db(
        `otp_codes?phone=eq.${encodeURIComponent(phone)}&created_at=gt.${encodeURIComponent(hourAgo)}&select=created_at`
    );
    const sends = recent || [];
    if (sends.length >= MAX_SENDS_PER_HOUR) {
        const err = new Error('تعداد درخواست کد برای این شماره زیاد شده است. یک ساعت دیگر تلاش کنید.');
        err.status = 429; throw err;
    }
    const last = sends.map(r => new Date(r.created_at).getTime()).sort((a, b) => b - a)[0];
    if (last && now - last < RESEND_COOLDOWN_MS) {
        const wait = Math.ceil((RESEND_COOLDOWN_MS - (now - last)) / 1000);
        const err = new Error(`لطفاً ${wait} ثانیه دیگر دوباره تلاش کنید.`);
        err.status = 429; err.retryAfter = wait; throw err;
    }
}

/** Store a fresh code (hashed). Invalidates any previous live codes for this phone+purpose. */
async function storeCode(phone, purpose, code) {
    await db(`otp_codes?phone=eq.${encodeURIComponent(phone)}&purpose=eq.${encodeURIComponent(purpose)}&consumed=eq.false`, { method: 'DELETE' });
    const row = (await db('otp_codes', {
        method: 'POST',
        body: JSON.stringify({
            phone, purpose,
            code_hash: hashCode(code),
            expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString(),
            attempts: 0, consumed: false
        })
    }))[0];
    return row;
}

/** Verify a code. Returns the otp row on success; throws a Persian error otherwise. */
async function verifyCode(phone, purpose, code) {
    const rows = await db(
        `otp_codes?phone=eq.${encodeURIComponent(phone)}&purpose=eq.${encodeURIComponent(purpose)}&consumed=eq.false&order=created_at.desc&limit=1&select=*`
    );
    const row = rows && rows[0];
    if (!row) {
        const err = new Error('کدی برای این شماره پیدا نشد. اول «ارسال کد» را بزنید.');
        err.status = 400; throw err;
    }
    if (new Date(row.expires_at).getTime() < Date.now()) {
        await db(`otp_codes?id=eq.${row.id}`, { method: 'PATCH', body: JSON.stringify({ consumed: true }) });
        const err = new Error('کد منقضی شده است. کد تازه بگیرید.');
        err.status = 400; err.code = 'CODE_EXPIRED'; throw err;
    }
    if ((row.attempts || 0) >= MAX_VERIFY_ATTEMPTS) {
        await db(`otp_codes?id=eq.${row.id}`, { method: 'PATCH', body: JSON.stringify({ consumed: true }) });
        const err = new Error('تعداد تلاش اشتباه زیاد شد. کد تازه بگیرید.');
        err.status = 429; throw err;
    }
    if (!safeEqual(hashCode(code), row.code_hash)) {
        const attempts = (row.attempts || 0) + 1;
        await db(`otp_codes?id=eq.${row.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ attempts, consumed: attempts >= MAX_VERIFY_ATTEMPTS })
        });
        const err = new Error('کد اشتباه است. دوباره بررسی کنید.');
        err.status = 400; err.remaining = Math.max(0, MAX_VERIFY_ATTEMPTS - attempts); throw err;
    }
    await db(`otp_codes?id=eq.${row.id}`, { method: 'PATCH', body: JSON.stringify({ consumed: true }) });
    return row;
}

/** Send the code via Faraz SMS pattern API. Server-side only. */
async function sendPatternSms(phone, code) {
    const apiKey = process.env.FARAZ_API_KEY;
    const patternCode = process.env.FARAZ_PATTERN_CODE;
    const lineNumber = process.env.FARAZ_LINE_NUMBER || '90008361';
    if (!apiKey || !patternCode) {
        throw new Error('تنظیمات پیامک روی سرور کامل نیست. (FARAZ_API_KEY / FARAZ_PATTERN_CODE)');
    }
    const response = await fetch('https://api.iranpayamak.com/ws/v1/sms/pattern', {
        method: 'POST',
        headers: {
            'Api-Key': apiKey,
            'Idempotency-Key': crypto.randomUUID(),
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            code: patternCode,
            attributes: { code },
            recipient: phone,
            line_number: lineNumber,
            number_format: 'english'
        })
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok || body.status === 'error') {
        console.error('Faraz pattern SMS failed:', response.status, body.message || body);
        throw new Error('ارسال پیامک ناموفق بود. چند دقیقه دیگر دوباره تلاش کنید.');
    }
    return body;
}

/** Find the username linked to a verified phone (app_data key `phone`). */
async function findUsernameByPhone(phone) {
    const rows = await db('app_data?key=eq.phone&select=username,value');
    const match = (rows || []).find(r => r.value && r.value.number === phone && r.value.verifiedAt);
    return match ? match.username : null;
}

/** Attach a verified phone to a user record (server-side only — never from the browser). */
async function linkPhoneToUser(username, phone) {
    const takenBy = await findUsernameByPhone(phone);
    if (takenBy && takenBy !== username) {
        const err = new Error('این شماره موبایل به حساب دیگری وصل شده است.');
        err.status = 409; throw err;
    }
    await db('app_data?on_conflict=username,key', {
        method: 'POST',
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: JSON.stringify({
            username, key: 'phone',
            value: { number: phone, verifiedAt: new Date().toISOString() },
            updated_at: new Date().toISOString()
        })
    });
}

function setSessionCookie(res, token, maxAge = 60 * 60 * 24 * 30) {
    res.setHeader('Set-Cookie', `studymate_session=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`);
}

async function createSession(res, username) {
    const token = crypto.randomBytes(32).toString('hex');
    await db('sessions', {
        method: 'POST',
        body: JSON.stringify({ token, username, expires_at: new Date(Date.now() + 30 * 864e5).toISOString() })
    });
    setSessionCookie(res, token);
    return token;
}

module.exports = {
    normalizePhone, generateCode, hashCode, safeEqual,
    assertCanSend, storeCode, verifyCode, sendPatternSms,
    findUsernameByPhone, linkPhoneToUser, createSession,
    CODE_TTL_MS, RESEND_COOLDOWN_MS
};
