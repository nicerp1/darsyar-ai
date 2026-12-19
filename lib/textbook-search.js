// Only send the current academic question, never history or study statistics.
module.exports = async function searchBooks(question) {
    if (!process.env.TAVILY_API_KEY || !/(درس|کتاب|پایه|فصل|صفحه|ریاضی|هندسه|فیزیک|شیمی|زیست|علوم|معادله|فارسی|دینی|تاریخ|جغرافیا|ادبیات|عربی|تست|میتوز|میوز|اتم|سلول|فشار|شتاب|سرعت|چگالی|تابع|مشتق|انتگرال|فتوسنتز|محاسبه|مسئله|حل کن)/.test(question)) return [];
    if (/@|https?:|[0-9۰-۹]{8}|رمز|شماره|آدرس|نام من|اسم من/.test(question)) return [];
    try {
        const response = await fetch('https://api.tavily.com/search', {
            method:'POST', signal:AbortSignal.timeout(4500),
            headers:{'Content-Type':'application/json', Authorization:'Bearer '+process.env.TAVILY_API_KEY},
            body:JSON.stringify({query:'کتاب درسی ایران '+question.slice(0,320), search_depth:'basic', include_domains:['chap.sch.ir'], max_results:3})
        });
        if (!response.ok) return [];
        const {results} = await response.json();
        return results.filter(r => /^https?:\/\/([a-z0-9-]+\.)*chap\.sch\.ir\//i.test(r.url) && typeof r.url==='string' && !/[\s<>]/.test(r.url) && typeof r.content==='string' && r.content.trim())
            .slice(0,3).map(r=>({url:r.url,excerpt:r.content.slice(0,1300)}));
    } catch { return []; }
};
