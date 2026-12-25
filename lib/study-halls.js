// Public rooms share a scheduled timer. All participants come from room membership.
const titles = ['تجربی‌ها','دوازدهمی‌ها','یازدهمی‌ها','بچه‌های ریاضی','انسانی‌ها','مرور نهایی','حل تست','مطالعه آزاد'];
const startDay = Date.parse('2026-12-19T00:00:00+03:30');
const focus=40, rest=10, round=(focus+rest)*60000;
module.exports = function halls(now) {
    const age = Math.max(0, Math.floor((now-startDay)/86400000));
    const clock = now + 12600000;
    const slot = Math.floor(clock / round);

    const start = slot*round - 12600000;
    const run = {start,focusEnd:start+focus*60000,restEnd:start+round};
    return titles.slice(0,3+Math.floor(age/7)).map((name,i)=>({
        id:'f0ca5100-0000-4000-8000-00000000000'+i, name, automated:true,
        theme:['library','rain','forest','cafe'][i%4], visibility:'public', capacity:32,
        focus, rest, run, previous:{start:start-round,focusEnd:start-rest*60000,restEnd:start}
    }));
};
