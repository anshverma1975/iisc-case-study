// Routes (the same URLs as the old server-rendered pages) and app start-up.
const page = (path, component, role, title, props) => ({ path, component, props, meta: { role, title } });
const detail = (back, editable) => ({ back, editable });

const routes = [
  page('/', Pages.Landing, null, 'EduTracker'),
  page('/login', Pages.Login, null, 'Login'),
  page('/register/researcher', Pages.Register, null, 'Register as Researcher', { role: 'researcher' }),
  page('/register/staff', Pages.Register, null, 'Register as Staff', { role: 'staff' }),
  { path: '/dashboard', component: {}, meta: {} },
  { path: '/logout', component: {}, meta: {} },

  page('/staff/dashboard', Pages.StaffDashboard, 'staff', 'Staff Dashboard'),
  page('/staff/sessions', Pages.StaffSessions, 'staff', 'Manage Sessions'),
  page('/staff/session/today', Pages.StaffSessionToday, 'staff', "Today's Session"),
  page('/staff/session/:id(\\d+)', SessionDetail, 'staff', 'Session Detail', detail('/staff/logs', false)),
  page('/staff/logs', Pages.StaffLogs, 'staff', 'My Session Logs'),
  page('/staff/schedule', Pages.StaffSchedule, 'staff', 'Schedule Proposals'),
  page('/staff/profile', Pages.StaffProfile, 'staff', 'Profile'),

  page('/researcher/dashboard', Pages.ResearcherDashboard, 'researcher', 'Researcher Dashboard'),
  page('/researcher/sessions', Pages.ResearcherSessions, 'researcher', 'Session Logs'),
  page('/researcher/session/:id(\\d+)', SessionDetail, 'researcher', 'Session Detail', detail('/researcher/sessions', false)),
  page('/researcher/schedule', Pages.ResearcherSchedule, 'researcher', 'Schedule Proposals'),
  page('/researcher/staff', Pages.ResearcherStaff, 'researcher', 'Staff'),
  page('/researcher/schools', Pages.ResearcherSchools, 'researcher', 'Schools'),
  page('/researcher/export', Pages.ResearcherExport, 'researcher', 'Export'),
  page('/researcher/profile', Pages.ResearcherProfile, 'researcher', 'Profile'),

  page('/superadmin/dashboard', Pages.AdminDashboard, 'superadmin', 'Superadmin Dashboard'),
  page('/superadmin/sessions', Pages.AdminSessions, 'superadmin', 'Session Logs'),
  page('/superadmin/sessions/manage', Pages.AdminManageSessions, 'superadmin', 'Manage Sessions'),
  page('/superadmin/session/new', Pages.AdminSessionForm, 'superadmin', 'Log a Session'),
  page('/superadmin/session/:id(\\d+)', SessionDetail, 'superadmin', 'Session Detail', detail('/superadmin/sessions', true)),
  page('/superadmin/session/:id(\\d+)/edit', Pages.AdminSessionForm, 'superadmin', 'Edit Session'),
  page('/superadmin/schedule', Pages.AdminSchedule, 'superadmin', 'Schedule Proposals'),
  page('/superadmin/users', Pages.AdminUsers, 'superadmin', 'Manage Users'),
  page('/superadmin/export', Pages.AdminExport, 'superadmin', 'Export'),
  page('/superadmin/profile', Pages.AdminProfile, 'superadmin', 'Profile'),

  { path: '/:rest(.*)', redirect: '/' }
];

const router = VueRouter.createRouter({ history: VueRouter.createWebHistory(), routes });

// Restores the logged-in user from the saved token after a page reload.
async function loadUser() {
  if (store.user || !localStorage.getItem('token')) return;
  try {
    store.user = (await api.get('/auth/me')).data;
  } catch (e) {
    if (e.response && e.response.status === 401) signOut();
  }
}

router.beforeEach(async to => {
  await loadUser();
  const user = store.user;
  if (to.path === '/logout') {
    signOut();
    return '/';
  }
  if (to.meta.role && !user) {
    flash('Please log in to continue.', 'warning');
    return '/login';
  }
  if (to.path === '/dashboard') return user ? `/${user.role}/dashboard` : '/login';
  if (to.path === '/login' && user) return '/dashboard';
  if (to.meta.role && to.meta.role !== user.role) {
    flash('You are not authorized to view that page.', 'danger');
    return '/dashboard';
  }
});

router.afterEach((to, from, failure) => {
  if (failure) return;
  document.querySelectorAll('.modal.show').forEach(m => bootstrap.Modal.getOrCreateInstance(m).hide());
  document.querySelectorAll('.modal-backdrop, .offcanvas-backdrop').forEach(b => b.remove());
  document.body.classList.remove('modal-open');
  document.body.removeAttribute('style');
  if (to.path !== from.path) {
    store.flashes = store.pending.splice(0);
  }
  document.title = to.meta.title && to.meta.title !== 'EduTracker' ? `${to.meta.title} - EduTracker` : 'EduTracker';
});

const App = {
  components: { AppShell },
  data: () => ({ store }),
  methods: {
    dismiss(i) { this.store.flashes.splice(i, 1); }
  },
  template: `
  <app-shell v-if="store.user && $route.meta.role"></app-shell>
  <div class="flash-container">
    <div v-for="(f, i) in store.flashes" :class="'alert alert-dismissible alert-' + f.category" role="alert">
      {{ f.message }}<button type="button" class="btn-close" @click="dismiss(i)"></button>
    </div>
  </div>
  <router-view v-slot="{ Component }"><component :is="Component" :key="$route.path"></component></router-view>`
};

Vue.createApp(App).use(router).mount('#app');
