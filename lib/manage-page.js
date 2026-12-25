// Never publish a static management document. Render only after the owner check.
module.exports=function page(res,allowed){
  res.setHeader('X-Robots-Tag','noindex, nofollow, noarchive');
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'");
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Frame-Options','DENY');
  if(!allowed)return res.status(403).send('<!doctype html><html dir="rtl" lang="fa"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ورود به روند</title><link rel="stylesheet" href="/fonts/kalameh.css"><body style="background:#081528;color:white;text-align:center;padding:20vh 6vw;font:18px Kalameh,sans-serif"><h1>دسترسی محدود است</h1><p>برای مشاهده این صفحه، با حساب مالک وارد روند شو و این صفحه را دوباره باز کن.</p><a style="color:#95caff" href="https://app.ravandstudy.ir/">ورود به روند</a></body></html>');
  return res.status(200).send("<!doctype html><html dir=\"rtl\" lang=\"fa\" data-theme=\"dark\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta name=\"robots\" content=\"noindex\"><title>مدیریت روند</title><link rel=\"stylesheet\" href=\"/fonts/kalameh.css\"><link rel=\"stylesheet\" href=\"/manage/Panel.css?v=1\"><body id=\"root\"><script src=\"/manage/Panel.js?v=1\"></script></body></html>");
};
