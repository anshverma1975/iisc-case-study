Pages.ResearcherDashboard = {
  components: { StatCards, LogTable },
  data: () => ({ d: null, store }),
  created() { attempt(async () => { this.d = (await api.get('/dashboard')).data; }); },
  template: `
  <div class="container mt-4" v-if="d">
    <h2>Welcome, {{ store.user.name }}</h2>
    <p class="text-muted">Read-only access to all school data.</p>
    <stat-cards :stats="d.stats"></stat-cards>
    <div class="mt-4">
      <div class="d-flex justify-content-between align-items-center">
        <h4>Recent Logs</h4>
        <router-link to="/researcher/sessions">View All Session Logs</router-link>
      </div>
      <log-table bordered :logs="d.recent_logs" view="/researcher/session" :columns="['school', 'date', 'headcount', 'engagement', 'tech', 'supervisor', 'experiment']"></log-table>
    </div>
  </div>`
};

Pages.ResearcherSessions = {
  components: { SessionList },
  template: `
  <div class="container mt-4">
    <h3 class="mb-4">All Session Logs</h3>
    <session-list view="/researcher/session" :columns="['school', 'date', 'time', 'headcount', 'engagement', 'tech', 'supervisor', 'experiment']"></session-list>
  </div>`
};

Pages.ResearcherSchedule = {
  data: () => ({ items: null, fmt }),
  created() {
    attempt(async () => {
      this.items = (await api.get('/schedules')).data.filter(p => p.status === 'pending').reverse();
    });
  },
  template: `
  <div class="container mt-4">
    <h3 class="mb-4">Pending Schedule Proposals (All Schools)</h3>
    <div class="row g-3" v-if="items">
      <div class="col-md-4" v-for="p in items" :key="p.id">
        <div class="card border-0 shadow-sm"><div class="card-body">
          <h6 class="mb-1">{{ p.school }} · {{ fmt.short(p.date) }}</h6>
          <p class="mb-1">{{ p.start_time }} - {{ p.end_time }}</p>
          <p class="mb-1 text-muted small">Proposed by {{ p.proposer }}</p>
          <p v-if="p.topic" class="mb-1 small">Topic: {{ p.topic }}</p>
          <span v-if="p.session_type === 'experiment'" class="badge bg-primary mb-2">Experiment</span>
          <div class="mt-2"><button class="btn btn-sm btn-outline-secondary" disabled>View only</button></div>
        </div></div>
      </div>
      <div class="col-12" v-if="!items.length"><p class="text-muted">No pending proposals.</p></div>
    </div>
  </div>`
};

Pages.ResearcherStaff = {
  data: () => ({ rows: null }),
  created() { attempt(async () => { this.rows = (await api.get('/staff')).data; }); },
  template: `
  <div class="container mt-4">
    <h3 class="mb-4">Staff</h3>
    <div class="card border-0 shadow-sm"><div class="card-body">
      <table class="table align-middle mb-0" v-if="rows">
        <thead><tr><th>Name</th><th>School</th><th>Role</th><th>Status</th></tr></thead>
        <tbody>
          <tr v-for="u in rows" :key="u.id">
            <td>{{ u.name }}</td><td>{{ u.school }}</td><td class="text-capitalize">{{ u.role }}</td>
            <td><span :class="['badge', u.active ? 'bg-success' : 'bg-secondary']">{{ u.active ? 'Active' : 'Inactive' }}</span></td>
          </tr>
          <tr v-if="!rows.length"><td colspan="4">No staff found.</td></tr>
        </tbody>
      </table>
    </div></div>
  </div>`
};

Pages.ResearcherSchools = {
  data: () => ({ summaries: [] }),
  created() { attempt(async () => { this.summaries = (await api.get('/schools')).data; }); },
  template: `
  <div class="container mt-4">
    <h3 class="mb-4">Schools</h3>
    <div class="row g-3">
      <div class="col-md-4" v-for="s in summaries" :key="s.school">
        <div class="card border-0 shadow-sm"><div class="card-body">
          <h5 class="mb-2">School {{ s.school }}</h5>
          <p class="mb-1"><strong>Coordinator:</strong> {{ s.coordinator }}</p>
          <p class="mb-1"><strong>Sessions This Week:</strong> {{ s.sessions_this_week }}</p>
          <p class="mb-0"><strong>Avg Engagement:</strong> {{ s.avg_engagement }}%</p>
        </div></div>
      </div>
    </div>
  </div>`
};

Pages.ResearcherExport = {
  data: () => ({ schools: SCHOOLS }),
  template: `
  <div class="container mt-4">
    <h3 class="mb-4">Export Session Logs</h3>
    <div class="card border-0 shadow-sm"><div class="card-body"><form class="row g-3">
      <div class="col-md-4"><label class="form-label">School</label><select class="form-select" disabled><option>All Schools</option></select></div>
      <div class="col-md-4"><label class="form-label">Start Date</label><input type="date" class="form-control" disabled></div>
      <div class="col-md-4"><label class="form-label">End Date</label><input type="date" class="form-control" disabled></div>
      <div class="col-12">
        <button type="button" class="btn btn-primary" disabled><i class="bi bi-download me-1"></i> Export CSV</button>
        <p class="text-muted small mt-2 mb-0">Only superadmin can export data.</p>
      </div>
    </form></div></div>
  </div>`
};

Pages.ResearcherProfile = {
  data: () => ({ store }),
  template: `
  <div class="container mt-4">
    <h3 class="mb-4">Profile</h3>
    <div class="card border-0 shadow-sm"><div class="card-body">
      <p><strong>Name:</strong> {{ store.user.name }}</p>
      <p><strong>Email:</strong> {{ store.user.email }}</p>
      <p><strong>Role:</strong> Researcher</p>
      <p><strong>Institution:</strong> EduTracker Research Partner</p>
      <hr>
      <h6 class="mb-3">Access Summary</h6>
      <ul class="mb-0">
        <li>Read-only access to session logs across all schools (A, B, C).</li>
        <li>Can view schedule proposals across all schools (view only, no accept/reject).</li>
        <li>Can view staff activity status and per-school summaries.</li>
        <li>Cannot export data, create/edit session logs, or manage users.</li>
      </ul>
    </div></div>
  </div>`
};
