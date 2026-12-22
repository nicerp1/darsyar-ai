const form = document.querySelector('[data-calc]');
const fa = n => n.toLocaleString('fa-IR', {maximumFractionDigits:2});
function calculate() {
    const values = Array.from(form.querySelectorAll('input'), input => {
        const digits = input.value.trim().replace(/[۰-۹٠-٩]/g, c => c.charCodeAt(0) & 15);
        return /^\d+$/.test(digits) ? Number(digits) : NaN;
    });
    if (!values.every(Number.isSafeInteger)) return 'همهٔ کادرها را با عدد صحیح و غیرمنفی پر کن.';
    const [n, correct, wrong] = values;
    if (form.dataset.calc === 'exam-night') {
        if (n < 60 || n > 360) return 'بین ۶۰ و ۳۶۰ دقیقه وارد کن.';
        const pause = Math.round(n / 20), check = Math.round(n / 10), study = Math.round(n * .3);
        return ['تشخیص اشکال','مرور','استراحت','حل سؤال','استراحت','تصحیح'].map((name,i) =>
            name + ' · ' + fa([check,study,pause,study,pause,n-check-2*(study+pause)][i]) + ' دقیقه').join('\n');
    }
    if (!n || correct + wrong > n) return 'کل سؤال‌ها باید مثبت و حداقل برابر مجموع درست و غلط باشد.';
    return 'با نمره منفی  ' + fa((3*correct-wrong)*100/(3*n)) + '٪\nبدون نمره منفی  ' + fa(correct*100/n) + '٪\nنزده  ' + fa(n-correct-wrong);
}
function displayResult() { form.querySelector('output').textContent = calculate(); }
form.addEventListener('submit', event => { event.preventDefault(); displayResult(); });
form.addEventListener('input', displayResult);
displayResult();
