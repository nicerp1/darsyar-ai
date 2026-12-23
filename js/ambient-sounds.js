// Both timer settings share one player. No Audio instance or URL until a user gesture.
(() => {
    const sounds = {campfire:'آتش', wind:'باد', waves:'موج دریا'};
    let player, selected, state = 'idle', volume = .4;
    const panels = new Set();
    function update(next) {
        state = next;
        panels.forEach(panel => panel.paint());
    }
    function stop() {
        const old = player;
        player = selected = null;
        if (old) {
            old.pause();
            old.removeAttribute('src');
            old.load();
        }
        update('idle');
    }
    function choose(key) {
        const cancel = selected === key && state !== 'error';
        stop();
        if (cancel || !Object.hasOwn(sounds,key)) return;
        const audio = player = new Audio();
        selected = key;
        audio.loop = true;
        audio.volume = volume;
        const mark = next => {
            if (player === audio && state !== 'error') update(next);
        };
        audio.onwaiting = () => mark('loading');
        audio.onplaying = () => mark('playing');
        audio.onerror = () => mark('error');
        audio.onpause = () => { if(player === audio && state === 'playing') stop(); };
        update('loading');
        audio.src = '/audio/ambient/' + key + '.mp3';
        audio.play().catch(() => mark('error'));
    }
    class AmbientSounds extends HTMLElement {
        constructor() {
            super();
            const root = this.attachShadow({mode:'open'});
            root.innerHTML = `<style>
                :host{display:block;grid-column:1/-1;width:100%;min-width:0;font:inherit;direction:rtl}
                section{padding:12px;border-radius:18px;background:rgba(132,127,203,.1);font-size:14px}
                div{display:flex;gap:6px;margin:10px 0}
                button{font:inherit;flex:1;padding:8px 0;min-height:44px;background:transparent;color:inherit;border:1px solid #9393be88;border-radius:14px;cursor:pointer;transition:background .2s}
                button[aria-pressed=true]{color:white;background:#5745bc}
                button[aria-busy=true]:before{display:inline-block;content:'';vertical-align:middle;margin-left:4px;width:12px;height:12px;border:2px solid #ffffff66;border-top-color:white;border-radius:50%;animation:spin .72s linear infinite}
                @keyframes spin{to{transform:rotate(360deg)}}
                @media(prefers-reduced-motion:reduce){button:before{animation:none!important}}
                label{display:flex;align-items:center;gap:8px}
                input{min-width:0;flex:1;accent-color:#7861e5;direction:ltr}
                small{display:block;margin-top:6px;line-height:1.6}
            </style><section aria-label="صدای طبیعت"><strong>صدای طبیعت</strong>
            <div>${Object.entries(sounds).map(([k,v])=>'<button type="button" data-sound="'+k+'">'+v+'</button>').join('')}</div>
            <label>بلندی صدا<input type="range" min="0" max="100"></label>
            <small role="status"></small></section>`;
            root.querySelectorAll('button').forEach(b=>b.onclick=()=>choose(b.dataset.sound));
            root.querySelector('input').oninput=e=>{
                volume = e.target.valueAsNumber / 100;
                if(player) player.volume = volume;
                update(state);
            };
        }
        connectedCallback(){ panels.add(this); this.paint(); }
        disconnectedCallback(){ panels.delete(this); }
        paint(){
            const root = this.shadowRoot;
            root.querySelector('input').value = Math.round(volume*100);
            root.querySelectorAll('button').forEach(b=>{
                const active = selected === b.dataset.sound;
                b.setAttribute('aria-pressed',String(active && state !== 'error'));
                b.setAttribute('aria-busy',String(active && state === 'loading'));
            });
            root.querySelector('small').textContent = ({
                idle:'برای دریافت و پخش، یک صدا را انتخاب کن.',
                loading:'در حال دریافت صدا… برای لغو دوباره بزن.',
                playing:'برای قطع صدا، دوباره روی «'+sounds[selected]+'» بزن.',
                error:'پخش نشد. برای تلاش دوباره روی صدا بزن.'
            })[state];
        }
    }
    customElements.define('ambient-sounds',AmbientSounds);
    for(const id of ['view-pomodoro','view-study-rooms']){
        const view = document.getElementById(id);
        if(view) new MutationObserver(()=>{
            if(!view.classList.contains('active')) stop();
        }).observe(view,{attributes:true,attributeFilter:['class']});
    }
    window.addEventListener('pagehide',stop);
})();
