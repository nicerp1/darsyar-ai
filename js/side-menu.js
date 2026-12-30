/** Mobile drawer. The browser animates the page; only a swipe needs manual updates. */
(function () {
    const root = document.documentElement;
    const mq = matchMedia('(max-width: 720px)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const sidebar = document.getElementById('sidebar');
    const page = document.querySelector('.main-wrapper');
    if (!sidebar || !page) return;

    const active = () => mq.matches && !root.classList.contains('capacitor-app');
    const isOpen = () => sidebar.classList.contains('open');
    let gesture, frame, motion;
    const clamp = n => Math.max(0, Math.min(1, n));
    const transform = p => 'translate3d(' + (-64*p) + 'vw,calc(' + p +
        ' * min(0px,17dvh - 92px - env(safe-area-inset-bottom))),0) scale(' + (1-.34*p) + ')';

    function prepare() {
        if (root.classList.contains('menu-moving')) return;
        page.style.setProperty('--ms', Math.max(window.scrollY, root.scrollTop, document.body.scrollTop));
        root.classList.add('menu-moving');
    }
    function reset() {
        cancelAnimationFrame(frame);
        frame = 0;
        motion?.cancel();
        document.removeEventListener('touchmove', move);
        motion = gesture = null;
        page.style.removeProperty('--ms');
        page.style.removeProperty('--drawer-transform');
        root.classList.remove('menu-moving');
    }
    function progress() {
        if (!motion) return isOpen() ? 1 : 0;
        return motion.from + (motion.to-motion.from)*(motion.effect.getComputedTiming().progress ?? 0);
    }
    function settle(from) {
        const to = Number(isOpen());
        motion?.cancel();
        motion = null;
        prepare();
        page.style.setProperty('--drawer-transform', transform(to));
        const distance = Math.abs(to-from);
        if (reduced.matches || distance < .01 || !page.animate) {
            if (!to) reset();
            return;
        }
        const anim = page.animate([{transform:transform(from)}, {transform:transform(to)}], {
            duration: (to ? 335 : 265)*Math.sqrt(distance), easing:'cubic-bezier(.22,.8,.24,1)'
        });
        motion = Object.assign(anim,{from,to});
        anim.onfinish = () => {
            if (motion !== anim) return;
            motion = null;
            if (!to) reset();
        };
    }
    new MutationObserver(() => {
        if (!active() || gesture?.dragging) return;
        if (motion?.to === Number(isOpen()) || (!motion && root.classList.contains('menu-moving') === isOpen())) return;
        settle(motion ? progress() : Number(!isOpen()));
    }).observe(sidebar, {attributes:true, attributeFilter:['class']});
    mq.addEventListener('change',reset);

    function finish(cancelled) {
        document.removeEventListener('touchmove', move);
        const g = gesture;
        gesture = null;
        if (!g?.dragging) return;
        cancelAnimationFrame(frame);
        frame = 0;
        const fast = performance.now()-g.time < 90 && Math.abs(g.speed) > .4;
        const open = cancelled ? g.open : fast ? g.speed < 0 : g.p > .5;
        if (!open) window.App.closeMobileSidebar();
        settle(g.p);
    }
    document.addEventListener('touchstart', e => {
        if (!active() || e.touches.length !== 1) return finish(true);
        const {clientX:x,clientY:y} = e.touches[0];
        if (!isOpen() && x < innerWidth*.78) return;
        document.addEventListener('touchmove', move, {passive:false});
        gesture = {x,y,open:isOpen(),width:innerWidth*.64,last:x,time:performance.now()};
    }, {passive:true});
    function move(e) {
        const g = gesture;
        if (!g) return;
        const {clientX:x,clientY:y} = e.touches[0];
        const dx = x-g.x;
        if (!g.dragging) {
            if (Math.hypot(dx,y-g.y)<8) return;
            if (Math.abs(dx)<=Math.abs(y-g.y)*1.2 || (g.open ? dx<0 : dx>0)) return finish(true);
            g.dragging = true;
            g.start = progress();
            motion?.cancel();
            motion = null;
            prepare();
            if (!g.open) window.App.toggleMobileSidebar();
        }
        if (e.cancelable) e.preventDefault();
        const now = performance.now();
        g.speed = (x-g.last)/Math.max(1,now-g.time);
        g.last = x;
        g.time = now;
        g.p = clamp(g.start-dx/g.width);
        if (!frame) frame = requestAnimationFrame(() => {
            frame = 0;
            page.style.setProperty('--drawer-transform', transform(g.p));
        });
    }
    document.addEventListener('touchend', () => finish(false));
    document.addEventListener('touchcancel', () => finish(true));
})();
