window.RavandPhone=(()=>{
    const digits=s=>s.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)&15));
    function number(s){
        return digits(s).replace(/[\s()-]/g,'').replace(/^(?:\+98|0098|98)(?=9\d{9}$)/,'0');
    }
    async function post(url,data){
        const r=await fetch('/api/'+url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),credentials:'same-origin'});
        const out=await r.json().catch(()=>null);
        if(!r.ok||!out?.ok)throw Error(out?.error||'اتصال برقرار نشد. دوباره تلاش کن.');
        return out;
    }
    function mount(form,purpose,{phone='',username='',draft}={}){
        const login=purpose==='login',signup=purpose==='signup',link=purpose==='link'||purpose==='change';
        const submit=form.querySelector('[type=submit]');
        const pass=form.querySelectorAll('.auth-field,.rv-recovery');
        const original=form.onsubmit;
        const fields=document.createElement('div');
        fields.className='rv-phone';
        fields.innerHTML=`
        <label>شماره موبایل<input type="tel" autocomplete="tel" inputmode="tel" dir="ltr" placeholder="0912 345 6789" maxlength="18" required></label>
        <div hidden class="rv-pin"><label>کد تأیید<input type="text" maxlength="6" dir="ltr" inputmode="numeric" placeholder="------" autocomplete="one-time-code"></label>
        <div class="rv-again"><button type="button">تغییر شماره</button><button type="button">ارسال دوباره</button></div></div>
        <small role="status" aria-live="polite"></small>`;
        form.prepend(fields);
        const [mobile,pin]=fields.querySelectorAll('input'),[edit,resend]=fields.querySelectorAll('button');
        const verify=fields.querySelector('.rv-pin'),note=fields.querySelector('small');
        mobile.value=phone;
        let challenge='',timer,busy=false,mode='sms';
        function status(text,error=false){note.textContent=text;note.classList.toggle('is-error',error)}
        function reset(){
            clearInterval(timer);challenge='';pin.value='';pin.disabled=true;mobile.readOnly=false;
            verify.hidden=true;status('');submit.textContent='دریافت کد تأیید';
        }
        reset();
        edit.onclick=()=>{reset();mobile.focus()};
        function lock(on){
            busy=on;
            submit.disabled=on;
            edit.disabled=on;
            if(on)resend.disabled=true;
            form.querySelectorAll('.rv-phone-choice button,.auth-back-button').forEach(el=>el.disabled=on);
            submit.setAttribute('aria-busy',String(on));
        }
        async function send(){
            const n=number(mobile.value);
            if(!/^09\d{9}$/.test(n)){status('شماره موبایل رو با ۰۹ وارد کن.',true);mobile.focus();return}
            mobile.value=n;mobile.readOnly=true;
            try{
                const r=await post('auth',{action:'send-code',phone:n,purpose,expectedUser:username,currentPassword:form.elements.currentPassword?.value});
                if(!form.isConnected)return;
                challenge=r.challenge;verify.hidden=false;pin.disabled=false;pin.value='';pin.focus();
                status('کد شش‌رقمی پیامک شد. تا ۳ دقیقه فرصت داری.');
                submit.textContent=login?'ورود به روند':signup?'تأیید و ساخت حساب':'تأیید شماره';
                clearInterval(timer);
                const until=Date.now()+r.cooldown*1000;
                function tick(){
                    const left=Math.ceil((until-Date.now())/1000);
                    resend.disabled=left>0;
                    resend.textContent=left>0?'ارسال دوباره تا '+left.toLocaleString('fa-IR')+' ثانیه':'ارسال دوباره';
                    if(left<=0||!form.isConnected)clearInterval(timer);
                }
                timer=setInterval(tick,1000);tick();
            }catch(e){reset();throw e}
        }
        async function run(retry=false){
            if(busy)return;
            if(signup&&!/^[a-z0-9_.-]{3,32}$/i.test(form.querySelector('#auth-username').value.trim())){
                status('نام کاربری باید ۳ تا ۳۲ حرف انگلیسی، عدد، نقطه، خط تیره یا زیرخط باشه.',true);return
            }
            lock(true);
            try{
                if(!challenge||retry)return await send();
                const code=digits(pin.value.trim());
                if(!/^\d{6}$/.test(code)){status('کد شش‌رقمی رو کامل وارد کن.',true);return}
                const proof={phone:mobile.value,code,challenge};
                if(link){
                    await post('auth',{...proof,action:purpose,expectedUser:username,currentPassword:form.elements.currentPassword?.value});
                    if(Storage.getCurrentUser()?.username===username)Storage.getCurrentUser().phoneVerified=true;
                    form.closest('dialog')?.close();
                    Utils.showToast('شماره‌ات تأیید شد. از این به بعد با موبایل هم می‌تونی وارد بشی.','success');
                }else{
                    const credentials=signup?{...draft,username:form.querySelector('#auth-username').value.trim(),password:form.querySelector('#auth-password').value.trim(),action:'register'}:{action:'sms'};
                    const result=await post('auth',{...credentials,...proof});
                    if(!result.user)throw Error('ورود کامل نشد. دوباره امتحان کن.');
                    location.reload();
                }
                clearInterval(timer);
            }catch(e){status(e.name==='TypeError'?'ارتباط برقرار نشد. دوباره تلاش کن.':e.message,true);pin.select()}
            finally{lock(false);if(timer&&resend.textContent==='ارسال دوباره')resend.disabled=false}
        }
        resend.onclick=()=>run(true);
        form.onsubmit=e=>{e.preventDefault();if(mode==='password')return original.call(form,e);return run()};
        if(login){
            const tabs=document.createElement('div');
            tabs.className='rv-phone-choice';
            tabs.innerHTML='<button type="button">کد پیامکی</button><button type="button">رمز عبور</button>';
            form.prepend(tabs);
            const u=form.querySelector('#auth-username');
            u.placeholder='نام کاربری یا شماره تأییدشده';
            form.querySelector('label[for=auth-username]').textContent='نام کاربری یا شماره موبایل';
            function choose(i){
                if(busy)return;
                mode=i?'password':'sms';
                tabs.querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
                for(const el of pass){el.hidden=!i;el.querySelectorAll('input').forEach(input=>input.disabled=!i)}
                fields.hidden=!!i;mobile.disabled=!!i;pin.disabled=!!i||!challenge;
                submit.textContent=i?'ورود با رمز عبور':challenge?'ورود به روند':'دریافت کد تأیید';
            }
            tabs.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>choose(i));choose(0);
        }
    }
    let prompted;
    function prompt(user){
        const old=document.getElementById('rv-link-phone');
        if(!user){prompted=null;old?.remove();return}
        if(user.phoneVerified||prompted===user.username)return;
        old?.remove();prompted=user.username;
        const d=document.createElement('dialog');d.id='rv-link-phone';d.dir='rtl';d.setAttribute('aria-labelledby','rv-phone-title');
        d.innerHTML=`<h2 id="rv-phone-title">با موبایل وارد روند شو</h2>
        <p>شماره‌ات رو تأیید کن تا دفعهٔ بعد با کد پیامکی وارد همین حساب بشی. شماره‌ات برای بقیه نمایش داده نمی‌شه.</p>
        <form><button type="submit"></button></form><button class="rv-later" type="button">بعداً</button>`;
        document.body.append(d);
        mount(d.querySelector('form'),'link',{username:user.username});
        d.querySelector('.rv-later').onclick=()=>d.close();
        d.onclose=()=>d.remove();
        d.showModal();
    }
    return {mount,prompt,number};
})();