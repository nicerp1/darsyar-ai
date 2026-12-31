/**
 * StudyMate Pro - Main Application Router & Controller
 */

const App = (function () {
    let currentView = 'dashboard';
    let routeOwner = null;
    const routeKey = 'ravandRoute';
    const features = Object.freeze({ exams: false, gamification: true, subscription: false });

    function savedRoute(state = history.state) {
        const route = state?.[routeKey];
        return routeOwner && route?.owner === routeOwner ? route : null;
    }

    function saveRoute(view, peer = '', relative = true) {
        if (!routeOwner) return;
        const previous = relative ? savedRoute() : null;
        if (previous?.view === view && previous.peer === peer) return;
        const route = {
            owner: routeOwner, view, peer,
            depth: previous ? previous.depth + 1 : 0,
            chatDepth: peer && previous?.view === 'chat' ? previous.chatDepth + 1 : 0
        };
        history[previous ? 'pushState' : 'replaceState']({...history.state, [routeKey]:route}, '');
    }

    function openConversation(peer) {
        if (currentView === 'chat') saveRoute('chat', peer);
    }

    function back(chatAction) {
        const route = savedRoute();
        if (chatAction === 'list') {
            if (route?.chatDepth) history.go(-route.chatDepth);
            else window.Messenger?.showList();
            return;
        }
        const steps = chatAction === 'exit' ? (route?.chatDepth || 0) + 1 : 1;
        if (route?.depth >= steps) history.go(-steps);
        else if (currentView !== 'dashboard') navigate('dashboard', {replace:true});
    }

    async function init() {
        try {
            await Storage.init();
        } catch (error) {
            console.error(error);
            if (typeof Utils !== 'undefined') Utils.showToast('اطلاعاتت بارگذاری نشد. اتصال اینترنت را بررسی کن و دوباره تلاش کن.', 'error');
        }

        // Apply Saved Theme
        applyTheme();
        applyFeatureVisibility();
        window.WebStudio?.init();

        // Check Auth and Render Layout
        checkAuthAndRender();

        // Setup global search and responsive listeners
        setupEventListeners();
    }

    function isFeatureEnabled(feature) {
        return features[feature] !== false;
    }

    function applyFeatureVisibility() {
        document.querySelectorAll('[data-feature]').forEach(element => {
            element.classList.toggle('hidden', !isFeatureEnabled(element.dataset.feature));
        });
    }

    function applyTheme() {
        const settings = Storage.getSettings();
        const mobileWeb = matchMedia('(max-width: 720px)').matches;
        const theme = mobileWeb ? (settings.webMobileTheme || 'light') : (settings.theme || 'dark');
        document.documentElement.setAttribute('data-theme', theme);
        window.DarsyarPlatform?.setTheme?.(theme);

        const themeIcon = document.getElementById('theme-toggle-icon');
        if (themeIcon) {
            themeIcon.textContent = theme === 'dark' ? 'light_mode' : 'dark_mode';
        }
    }

    function toggleTheme() {
        const settings = Storage.getSettings();
        const mobileWeb = matchMedia('(max-width: 720px)').matches;
        const currentTheme = mobileWeb ? (settings.webMobileTheme || 'light') : (settings.theme || 'dark');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';

        if (mobileWeb) settings.webMobileTheme = newTheme;
        else settings.theme = newTheme;
        Storage.saveSettings(settings);
        applyTheme();

        if (typeof Utils !== 'undefined') {
            Utils.playSound('click');
        }
    }

    function checkAuthAndRender() {
        const user = Storage.getCurrentUser();
        ProfileStudio.restoreAppearance(user);
        window.RavandPhone?.prompt(user);
        const authView = document.getElementById('auth-view');
        const appLayout = document.getElementById('app-main-layout');

        if (!user) {
            window.Coaching?.clear();
            window.Pomodoro?.restore?.();
            roleMenu(false);
            if (routeOwner) {
                history.replaceState({...history.state, [routeKey]:null}, '');
                currentView = 'dashboard';
            }
            routeOwner = null;
            document.body.classList.add('auth-active');
            if (authView) authView.style.display = 'block';
            if (appLayout) appLayout.style.display = 'none';
            if (typeof Auth !== 'undefined') Auth.init();
        } else {
            document.body.classList.remove('auth-active');
            if (authView) authView.style.display = 'none';
            if (appLayout) appLayout.style.display = 'flex';

            renderUserHeader();
            renderSidebarRolePermissions();
            routeOwner = user.username;
            window.Pomodoro?.restore?.();
            const route = savedRoute();
            const openHall = location.hash === '#study-rooms';
            if (openHall) history.replaceState(history.state, '', location.pathname + location.search);
            if (openHall || window.StudyRooms?.hasInvite()) {
                if (!route) saveRoute('dashboard', '', false);
                navigate('study-rooms');
            } else if (user.accountType==='advisor') navigate('coaching',{replace:true});
            else if (route) navigate(route.view, {restore:route});
            else navigate('dashboard', {replace:true});
        }
    }

    function onUserChanged() {
        window.Coaching?.clear();
        window.PlanLog?.close();
        window.Messenger?.logout();
        window.StudyRooms?.reset();
        document.getElementById('sf-completion')?.close();
        window.Community?.init();
        checkAuthAndRender();
    }

    function renderDrawerProfile() {
        const profile = document.querySelector('#sidebar .drawer-profile');
        const user = Storage.getCurrentUser();
        if (!profile || !user) return;
        profile.querySelector('strong').textContent = user.name || user.username;
        profile.querySelector('.drawer-face').innerHTML = window.ProfileStudio ? ProfileStudio.avatarHTML(user.avatar) : WebStudio.icon('user');
    }

    function renderUserHeader() {
        renderDrawerProfile();
        const user = Storage.getCurrentUser();
        if (!user) return;

        const headerName = document.getElementById('header-user-name');
        const headerAvatar = document.getElementById('header-user-avatar');
        const headerStreak = document.getElementById('header-streak-count');

        if (headerName) headerName.textContent = user.name || user.username;
        if (headerAvatar) headerAvatar.innerHTML = window.ProfileStudio ? ProfileStudio.avatarHTML(user.avatar) : '👩‍🎓';
        window.ProfileStudio?.applyMotion();
        if (headerStreak && typeof Utils !== 'undefined') {
            headerStreak.textContent = `${Utils.toPersianDigits(user.streak || 0)} روز`;
        }

        if (typeof Gamification !== 'undefined') {
            Gamification.renderLevelProgress();
        }
        if (typeof Communications !== 'undefined') Communications.init();
        window.Community?.init();
    }

    const adviserLinks=[['main','داشبورد','home'],['students','دانش‌آموزان','people'],['plans','برنامه‌ریزی','calendar'],['stats','آمار و گزارش‌های دانش‌آموزان','chart'],['sessions','مشاوره و جلسات','chat'],['tasks','پیگیری‌ها','note'],['chat','پیام‌رسان','mail'],['settings','تنظیمات','tune'],['support','پشتیبانی','compass']];
    function roleMenu(enabled){
        document.body.classList.toggle('advisor-account',enabled);
        document.querySelectorAll('[data-advisor-route]').forEach(el=>el.remove());
        if(!enabled)return;
        for(const [selector,count] of [['#sidebar .sidebar-nav',9],['.studio-mobile-nav',5]]){
            const menu=document.querySelector(selector);
            if(!menu)continue;
            adviserLinks.slice(0,count).forEach(([key,label,glyph],i)=>{
                const b=document.createElement('button');
                b.type='button';b.dataset.advisorRoute=key;
                if(count===9)b.className='nav-item';
                b.innerHTML=WebStudio.icon(glyph)+'<span>'+(count===5?['خانه','شاگردها','برنامه','آمار','جلسات'][i]:label)+'</span>';
                b.onclick=()=>{
                    closeMobileSidebar();
                    if(key==='chat')return navigate('chat');
                    if(currentView==='coaching'&&window.Coaching.section(key))return;
                    navigate('coaching',{coachTab:key});
                };
                menu.append(b);
            });
        }
    }
    function highlightAdvisor(key){
        document.querySelectorAll('[data-advisor-route]').forEach(b=>{
            const active=b.dataset.advisorRoute===key;
            b.classList.toggle('active',active);
            b.setAttribute('aria-current',active?'page':'false');
        });
        const title=document.getElementById('studio-page-name');
        if(title&&currentView==='coaching')title.textContent=adviserLinks.find(a=>a[0]===key)?.[1]||'مشاوره';
    }
    function renderSidebarRolePermissions() {
        const user = Storage.getCurrentUser();
        const advisor=user?.accountType==='advisor';roleMenu(advisor);
        const home=document.getElementById('nav-dashboard'), hub=document.getElementById('nav-coaching');
        home.style.setProperty('display',advisor?'none':'flex','important');
        home.after(hub);
        hub.querySelector('span:last-child').textContent=advisor?'داشبورد مشاوره':'مشاور من';
        const adminNav = document.getElementById('nav-admin');
        if (adminNav) {
            if (user?.accountType === 'admin') {
                adminNav.style.setProperty('display','flex','important');
                const label = adminNav.querySelector('span:last-child'); if (label) label.textContent = 'مدیریت پلتفرم';
            } else {
                adminNav.style.setProperty('display','none','important');
            }
        }
    }

    function navigate(viewName, {restore,replace = false,coachTab} = {}) {
        if(['ai-writing','ai-research'].includes(viewName))viewName='ai-assistant';
        const previousView = currentView;
        if (!isFeatureEnabled(viewName) || !document.getElementById(`view-${viewName}`)) viewName = 'dashboard';
        if(Storage.getCurrentUser()?.accountType==='advisor'&&['admin','dashboard'].includes(viewName))viewName='coaching';
        if (viewName === 'admin' && Storage.getCurrentUser()?.accountType!=='admin') {
            currentView = 'dashboard';
            if (typeof Utils !== 'undefined') Utils.showToast('دسترسی به این بخش فقط برای مدیر اصلی مجاز است.', 'error');
            viewName = 'dashboard';
        }
        if(previousView==='coaching') window.Coaching?.clear();
        if (previousView === 'chat' && viewName !== 'chat') window.Messenger?.leave();
        if (previousView === 'study-rooms' && viewName !== previousView) window.StudyRooms?.exit();
        if (viewName !== previousView) window.PlanLog?.close();
        if (window.__countedView !== viewName && /^https?:$/.test(location.protocol)) {
            window.__countedView = viewName;
            fetch('/api/admin-students?manageSite=hit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({page:'app:'+viewName}),keepalive:true}).catch(()=>{});
        }
        currentView = viewName;
        if (!restore && (viewName !== previousView || !savedRoute())) saveRoute(viewName, '', !replace);
        document.body.classList.toggle('aw-chat-open',viewName==='ai-assistant'&&Boolean(window.WebStudio?.enabled()&&window.AIWorkspace));
        if (viewName==='chat'||window.WebStudio?.enabled()) Communications.close();

        // Hide all views
        document.querySelectorAll('.view-section').forEach(section => {
            section.classList.remove('active');
        });

        // Show target view
        const targetView = document.getElementById(`view-${viewName}`);
        if (targetView) {
            targetView.classList.add('active');
        }

        // Update nav items
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });
        const activeNav = document.getElementById(`nav-${viewName}`);
        if (activeNav) {
            activeNav.classList.add('active');
        }

        // Close mobile sidebar if open
        closeMobileSidebar();

        // Trigger module specific initializer
        switch (viewName) {
            case 'coaching': window.Coaching.init(null,coachTab); break;
            case 'dashboard':
                if (typeof Dashboard !== 'undefined') Dashboard.init();
                break;
            case 'pomodoro':
                if (typeof Pomodoro !== 'undefined') Pomodoro.init();
                break;
            case 'study-rooms':
                window.StudyRooms?.enter();
                break;
            case 'flashcards':
                if (typeof Flashcards !== 'undefined') Flashcards.init();
                break;
            case 'ai-assistant':
                if (window.WebStudio?.enabled() && window.AIWorkspace) { AIWorkspace.enter('chat'); break; }
                if (typeof AIAssistant !== 'undefined') AIAssistant.init();
                break;
            case 'ai-writing':
                if (window.WebStudio?.enabled() && window.AIWorkspace) { AIWorkspace.enter('writing'); break; }
                if (typeof AIWriting !== 'undefined') AIWriting.init();
                break;
            case 'ai-research':
                if (window.WebStudio?.enabled() && window.AIWorkspace) { AIWorkspace.enter('research'); break; }
                if (typeof AIResearch !== 'undefined') AIResearch.init();
                break;
            case 'schedule':
                if (typeof Schedule !== 'undefined') Schedule.init();
                break;
            case 'exams':
                if (typeof Exams !== 'undefined') Exams.init();
                break;
            case 'stats':
                if (window.WebStudio?.enabled() && window.StudyWorkspace) { StudyWorkspace.stats(); break; }
                if (typeof Stats !== 'undefined') Stats.init();
                break;
            case 'gamification':
                if (typeof Gamification !== 'undefined') Gamification.init();
                break;
            case 'subscription':
                if (typeof Subscription !== 'undefined') Subscription.init();
                break;
            case 'admin':
                if (typeof Admin !== 'undefined') Admin.init();
                break;
            case 'profile':
                if (typeof Profile !== 'undefined') Profile.init();
                break;
            case 'chat':
                if (window.Messenger) void Messenger.enter(restore?.peer || '', {restore:Boolean(restore)});
                break;
        }

        if (window.WebStudio?.enabled()) WebStudio.enter(viewName);
        if(document.body.classList.contains('advisor-account'))highlightAdvisor(viewName==='coaching'?coachTab||'main':viewName);
        window.scrollTo({ top: 0, behavior: 'instant' });
        if (window.WebStudio?.enabled()) document.body.scrollTo({ top: 0, behavior: 'instant' });
    }

    function toggleMobileSidebar() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        if (sidebar && overlay) {
            sidebar.classList.toggle('open');
            overlay.classList.toggle('active');
            syncMobileSidebarPresentation(sidebar.classList.contains('open'));
        }
    }

    function closeMobileSidebar() {
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        if (sidebar && overlay) {
            sidebar.classList.remove('open');
            overlay.classList.remove('active');
            syncMobileSidebarPresentation(false);
        }
    }

    function syncMobileSidebarPresentation(open) {
        const html = document.documentElement;
        const isWebMobile = !html.classList.contains('capacitor-app') && matchMedia('(max-width: 720px)').matches;
        const menuButton = document.querySelector('.menu-toggle-btn');
        const sidebar = document.getElementById('sidebar');
        const closeHadFocus = document.activeElement?.closest('.studio-drawer-close');
        document.body.classList.toggle('web-mobile-drawer-open', isWebMobile && open);
        if (menuButton) menuButton.setAttribute('aria-expanded', String(isWebMobile && open));
        if (sidebar) {
            sidebar.setAttribute('aria-hidden', String(isWebMobile && !open));
            sidebar.inert = isWebMobile && !open;
        }
        if (isWebMobile && open) {
            renderDrawerProfile();
            document.querySelector('.studio-drawer-close')?.focus({ preventScroll: true });
        }
        else if (isWebMobile && closeHadFocus) menuButton?.focus({ preventScroll: true });
    }

    function setupEventListeners() {
        matchMedia('(max-width: 720px)').addEventListener('change', applyTheme);
        window.addEventListener('popstate', event => {
            const route = savedRoute(event.state);
            if (route) navigate(route.view, {restore:route});
            else if (routeOwner) navigate('dashboard', {replace:true});
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && document.body.classList.contains('web-mobile-drawer-open')) closeMobileSidebar();
        });
        // Global search input
        const searchInput = document.getElementById('global-search-input');
        if (searchInput) {
            searchInput.addEventListener('input', function (e) {
                const query = e.target.value.trim().toLowerCase();
                if (!query) return;

                if (query.includes('پومو') || query.includes('تایمر')) navigate('pomodoro');
                else if (query.includes('هوش') || query.includes('چت') || query.includes('فرمول')) navigate('ai-assistant');
                else if (query.includes('فلش') || query.includes('لایتنر') || query.includes('کارت')) navigate('flashcards');
                else if (query.includes('انشا') || query.includes('نگارش')) navigate('ai-writing');
                else if (query.includes('تحقیق') || query.includes('مقاله')) navigate('ai-research');
                else if (query.includes('برنامه') || query.includes('جدول')) navigate('schedule');
                else if (query.includes('درصد') || query.includes('آمار') || query.includes('نمودار')) navigate('stats');
            });
        }
    }

    return {
        init,
        toggleTheme,
        navigate, highlightAdvisor, adviserLinks,
        back,
        openConversation,
        toggleMobileSidebar,
        closeMobileSidebar,
        renderUserHeader,
        isFeatureEnabled,
        onUserChanged
    };
})();

// Initialize on DOM load
document.addEventListener('DOMContentLoaded', () => {
    App.init().finally(()=>document.getElementById('rv-boot')?.remove());
});

if (typeof window !== 'undefined') {
    window.App = App;
}
