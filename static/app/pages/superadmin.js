Pages.AdminDashboard = {
  components: { StatCards, LogTable },
  data: () => ({ d: null, store }),
  created() { attempt(async () => { this.d = (await api.get('/dashboard')).data; }); },
  template: `
  <div class="container mt-4" v-if="d">
    <h2>Welcome, {{ store.user.name }}</h2>
    <stat-cards :stats="d.stats"></stat-cards>
    <div class="row mt-4 g-2">
      <div class="col-6 col-md-3"><router-link to="/superadmin/session/new" class="btn btn-success w-100"><i class="bi bi-camera me-2"></i> Log a Session</router-link></div>
      <div class="col-6 col-md-3"><router-link to="/superadmin/schedule" class="btn btn-outline-primary w-100"><i class="bi bi-calendar-week me-2"></i> Schedule Proposals</router-link></div>
      <div class="col-6 col-md-3"><router-link to="/superadmin/users" class="btn btn-outline-primary w-100"><i class="bi bi-people me-2"></i> Manage Users</router-link></div>
      <div class="col-6 col-md-3"><router-link to="/superadmin/sessions/manage" class="btn btn-outline-primary w-100"><i class="bi bi-journal-check me-2"></i> Manage Sessions</router-link></div>
    </div>
    <div class="mt-4">
      <div class="d-flex justify-content-between align-items-center">
        <h4>Recent Logs</h4>
        <router-link to="/superadmin/sessions">All Session Logs</router-link>
      </div>
      <log-table bordered :logs="d.recent_logs" view="/superadmin/session" :columns="['school', 'date', 'headcount', 'engagement', 'tech', 'supervisor', 'experiment']"></log-table>
    </div>
  </div>`
};

Pages.AdminSessions = {
  components: { SessionList },
  template: `
  <div class="container mt-4">
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h3 class="mb-0">All Session Logs</h3>
      <router-link to="/superadmin/session/new" class="btn btn-success"><i class="bi bi-plus-lg me-1"></i> Log a Session</router-link>
    </div>
    <session-list view="/superadmin/session" edit :columns="['school', 'date', 'time', 'headcount', 'engagement', 'tech', 'supervisor', 'experiment', 'feedback']"></session-list>
  </div>`
};

Pages.AdminManageSessions = {
  components: { SchoolSelect, LogTable },
  data() { return { school: this.$route.query.school || '', upcoming: null, logs: [], fmt }; },
  created() { this.load(); },
  watch: {
    school(value) {
      this.$router.replace({ query: value ? { school: value } : {} });
      this.load();
    }
  },
  methods: {
    load() {
      const params = { school: this.school };
      attempt(async () => {
        this.logs = (await api.get('/sessions', { params })).data.slice(0, 50);
        this.upcoming = (await api.get('/upcoming', { params })).data;
      });
    }
  },
  template: `
  <div class="container mt-4">
    <div class="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
      <h3 class="mb-0">Manage Sessions</h3>
      <router-link to="/superadmin/session/new" class="btn btn-success"><i class="bi bi-plus-lg me-1"></i> Log a Session</router-link>
    </div>
    <div class="row g-2 mb-4"><div class="col-md-3"><label class="form-label">School</label><school-select v-model="school"></school-select></div></div>
    <template v-if="upcoming">
      <h6 class="mb-3">Upcoming Sessions</h6>
      <div class="row g-3 mb-4">
        <div class="col-md-4" v-for="s in upcoming" :key="s.id">
          <div class="card border-0 shadow-sm"><div class="card-body">
            <h6 class="mb-1">{{ s.school }} · {{ fmt.long(s.date) }}</h6>
            <p class="mb-1">{{ s.start_time }} - {{ s.end_time }}</p>
            <p v-if="s.topic" class="mb-1 small text-muted">Topic: {{ s.topic }}</p>
            <div class="d-flex gap-2 flex-wrap">
              <span v-if="s.session_type === 'experiment'" class="badge bg-primary">Experiment</span>
              <span v-if="s.is_today" class="badge bg-warning text-dark">Today</span>
              <span v-if="s.already_logged" class="badge bg-success">Logged</span>
              <span v-else class="badge bg-secondary">Not Logged Yet</span>
            </div>
          </div></div>
        </div>
        <div class="col-12" v-if="!upcoming.length"><p class="text-muted">No upcoming sessions scheduled.</p></div>
      </div>
      <h6 class="mb-3">Completed Session Logs</h6>
      <div class="card border-0 shadow-sm"><div class="card-body">
        <log-table :logs="logs" view="/superadmin/session" edit empty="No logs found." :columns="['school', 'date', 'time', 'headcount', 'engagement', 'tech', 'supervisor', 'experiment']"></log-table>
      </div></div>
    </template>
  </div>`
};

Pages.AdminSessionForm = {
  data() {
    return {
      id: this.$route.params.id || null, ready: false, sending: false, schools: SCHOOLS,
      form: { school: '', date: '', session_type: 'normal', start_time: '', end_time: '', headcount: '', engagement: 50, notes: '' }
    };
  },
  created() {
    if (!this.id) { this.ready = true; return; }
    attempt(async () => {
      const { data } = await api.get('/sessions/' + this.id);
      delete data.photo;
      this.form = data;
      this.ready = true;
    });
  },
  methods: {
    async submit() {
      if (this.sending) return;
      this.sending = true;
      const saved = await attempt(async () => {
        const file = this.$refs.photoInput.files[0];
        const data = { ...this.form };
        if (file) data.photo = await readFile(file);
        if (data.time_lost_minutes === '') data.time_lost_minutes = null;
        if (this.id) await api.put('/sessions/' + this.id, data);
        else await api.post('/sessions', data);
      });
      this.sending = false;
      if (!saved) return;
      flash(this.id ? 'Session log updated successfully.' : 'Session log created successfully.');
      this.$router.push('/superadmin/sessions');
    }
  },
  template: `
  <div class="container mt-4" v-if="ready">
    <h3 class="mb-4">{{ id ? 'Edit Session Log' : 'Log a Session' }}</h3>
    <div class="card border-0 shadow-sm"><div class="card-body"><form @submit.prevent="submit">
      <div class="row">
        <div class="col-md-4 mb-3"><label class="form-label">School</label>
          <select name="school" class="form-select" v-model="form.school" required><option value="" disabled>Select school</option><option v-for="s in schools" :value="s">{{ s }}</option></select></div>
        <div class="col-md-4 mb-3"><label class="form-label">Date</label><input type="date" name="date" class="form-control" v-model="form.date" required></div>
        <div class="col-md-4 mb-3"><label class="form-label">Session Type</label>
          <select class="form-select" v-model="form.session_type"><option value="normal">Normal</option><option value="experiment">Experiment</option></select></div>
      </div>
      <div class="row">
        <div class="col-6 mb-3"><label class="form-label">Start Time</label><input type="time" name="start_time" class="form-control" v-model="form.start_time" required></div>
        <div class="col-6 mb-3"><label class="form-label">End Time</label><input type="time" name="end_time" class="form-control" v-model="form.end_time" required></div>
      </div>
      <div class="mb-3"><label class="form-label">Headcount</label><input type="number" name="headcount" class="form-control" min="0" step="1" v-model.number="form.headcount" required></div>
      <div class="mb-3"><label class="form-label">Engagement: {{ form.engagement }}%</label><input type="range" class="form-range" min="0" max="100" v-model.number="form.engagement"></div>
      <div class="mb-3"><label class="form-label">Notes</label><textarea name="notes" class="form-control" rows="3" v-model="form.notes"></textarea></div>
      <div class="form-check form-switch mb-2"><input class="form-check-input" type="checkbox" id="supervisorToggle" v-model="form.supervisor_present"><label class="form-check-label" for="supervisorToggle">I (Superadmin) was present</label></div>
      <div class="form-check form-switch mb-2"><input class="form-check-input" type="checkbox" id="techIssueToggle" v-model="form.technical_issue"><label class="form-check-label" for="techIssueToggle">Technical Issue occurred</label></div>
      <div class="mb-3 ps-3 border-start" v-if="form.technical_issue">
        <label class="form-label">Issue Description</label><textarea class="form-control mb-2" rows="2" v-model="form.issue_description"></textarea>
        <label class="form-label">Time Lost (minutes)</label><input type="number" class="form-control mb-2" min="0" step="1" v-model.number="form.time_lost_minutes">
        <div class="form-check mb-1"><input class="form-check-input" type="checkbox" id="issueResolved" v-model="form.issue_resolved"><label class="form-check-label" for="issueResolved">Issue resolved</label></div>
        <div class="form-check"><input class="form-check-input" type="checkbox" id="calledSuperadmin" v-model="form.called_superadmin"><label class="form-check-label" for="calledSuperadmin">Called superadmin</label></div>
      </div>
      <div class="form-check form-switch mb-3"><input class="form-check-input" type="checkbox" id="feedbackToggle" v-model="form.feedback_sheets_collected"><label class="form-check-label" for="feedbackToggle">Feedback sheets collected</label></div>
      <div class="row">
        <div class="col-md-4 mb-3" v-for="n in 3"><label class="form-label">Student Feedback {{ n }}</label><input type="text" class="form-control" v-model="form['student_feedback_' + n]"></div>
      </div>
      <div class="mb-3">
        <label class="form-label">Session Start Photo <span v-if="!id" class="text-danger">*</span></label>
        <input type="file" ref="photoInput" class="form-control" accept="image/*" :required="!id">
        <div v-if="id" class="form-text">Leave blank to keep the existing photo.</div>
      </div>
      <button type="submit" class="btn btn-primary" :disabled="sending">{{ id ? 'Save Changes' : 'Submit Log' }}</button>
      <router-link to="/superadmin/sessions" class="btn btn-outline-secondary ms-1">Cancel</router-link>
    </form></div></div>
  </div>`
};

Pages.AdminSchedule = {
  components: { SchoolSelect, ProposeModal, StatusBadge },
  data() { return { school: this.$route.query.school || '', items: null, fmt, store }; },
  created() { this.load(); },
  watch: {
    school(value) {
      this.$router.replace({ query: value ? { school: value } : {} });
      this.load();
    }
  },
  computed: {
    sections() {
      const fromStaff = this.items.filter(p => p.proposer_role !== 'superadmin');
      return [
        { title: 'Pending Proposals (from Staff)', kind: 'pending', empty: 'No pending proposals.', items: fromStaff.filter(p => p.status === 'pending').reverse() },
        { title: 'Staff Proposal History (Accepted / Rejected / Cancelled)', kind: 'history', empty: 'No resolved proposals yet.', items: fromStaff.filter(p => p.status !== 'pending').slice(0, 50) },
        { title: 'Your Proposed Sessions', kind: 'own', empty: "You haven't proposed any sessions yet.", items: this.items.filter(p => p.proposed_by === this.store.user.id) }
      ];
    }
  },
  methods: {
    load() { return attempt(async () => { this.items = (await api.get('/schedules', { params: { school: this.school } })).data; }); },
    async act(p, action, message) {
      if (await attempt(() => api.post(`/schedules/${p.id}/${action}`))) showFlash(message, 'success');
      await this.load();
    },
    async saved() {
      showFlash('Session proposal sent to school staff.', 'success');
      await this.load();
    }
  },
  template: `
  <div class="container mt-4">
    <div class="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
      <h3 class="mb-0">Schedule Proposals</h3>
      <button class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#proposeModal"><i class="bi bi-plus-lg me-1"></i> Propose a Session</button>
    </div>
    <div class="row g-2 mb-4"><div class="col-md-3"><label class="form-label">School</label><school-select v-model="school"></school-select></div></div>
    <template v-if="items">
      <template v-for="section in sections" :key="section.kind">
        <h6 class="mb-3">{{ section.title }}</h6>
        <div class="row g-3 mb-4">
          <div class="col-md-4" v-for="p in section.items" :key="p.id">
            <div class="card border-0 shadow-sm"><div class="card-body">
              <h6 class="mb-1">{{ p.school }} · {{ fmt.short(p.date) }}</h6>
              <p class="mb-1">{{ p.start_time }} - {{ p.end_time }}</p>
              <p v-if="section.kind !== 'own'" class="mb-1 text-muted small">Proposed by {{ p.proposer }}</p>
              <span v-else class="badge bg-info text-dark mb-1">Sent by you</span>
              <p v-if="p.topic" class="mb-1 small">Topic: {{ p.topic }}</p>
              <span v-if="p.session_type === 'experiment'" class="badge bg-primary me-1">Experiment</span>
              <div v-if="section.kind === 'pending'" class="d-flex gap-2 mt-2">
                <button class="btn btn-sm btn-success" @click="act(p, 'accept', 'Proposal accepted.')">Accept</button>
                <button class="btn btn-sm btn-outline-danger" @click="act(p, 'reject', 'Proposal rejected.')">Reject</button>
              </div>
              <status-badge v-else :status="p.status" pending="Awaiting staff response"></status-badge>
            </div></div>
          </div>
          <div class="col-12" v-if="!section.items.length"><p class="text-muted">{{ section.empty }}</p></div>
        </div>
      </template>
    </template>
    <propose-modal pick-school title="Propose a Session" @saved="saved"></propose-modal>
  </div>`
};

Pages.AdminUsers = {
  data: () => ({ users: null, schools: SCHOOLS, store, form: { role: 'staff' } }),
  created() { this.load(); },
  methods: {
    load() { return attempt(async () => { this.users = (await api.get('/users')).data; }); },
    async add() {
      const saved = await attempt(() => api.post('/users', this.form));
      closeModal('addUserModal');
      if (!saved) return;
      this.form = { role: 'staff' };
      showFlash('User created successfully.', 'success');
      await this.load();
    },
    async remove(user) {
      if (!confirm('Delete this user? This cannot be undone.')) return;
      if (await attempt(() => api.delete('/users/' + user.id))) showFlash('User deleted.', 'success');
      await this.load();
    }
  },
  template: `
  <div class="container mt-4">
    <div class="d-flex justify-content-between align-items-center mb-4">
      <h3 class="mb-0">Manage Users</h3>
      <button class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#addUserModal"><i class="bi bi-plus-lg me-1"></i> Add User</button>
    </div>
    <div class="card border-0 shadow-sm"><div class="card-body">
      <table class="table align-middle mb-0" v-if="users">
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>School</th><th>Actions</th></tr></thead>
        <tbody>
          <tr v-for="u in users" :key="u.id">
            <td>{{ u.name }}</td><td>{{ u.email }}</td><td class="text-capitalize">{{ u.role }}</td><td>{{ u.school || '-' }}</td>
            <td>
              <button v-if="u.id !== store.user.id" class="btn btn-sm btn-outline-danger" @click="remove(u)">Delete</button>
              <span v-else class="text-muted small">You</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div></div>

    <div class="modal fade" id="addUserModal" tabindex="-1">
      <div class="modal-dialog"><div class="modal-content">
        <div class="modal-header"><h5 class="modal-title">Add User</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
        <form @submit.prevent="add">
          <div class="modal-body">
            <div class="mb-3"><label class="form-label">Full Name</label><input type="text" name="name" class="form-control" v-model="form.name" required></div>
            <div class="mb-3"><label class="form-label">Username</label><input type="text" name="username" class="form-control" v-model="form.username" required></div>
            <div class="mb-3"><label class="form-label">Email</label><input type="email" name="email" class="form-control" v-model="form.email" required></div>
            <div class="mb-3"><label class="form-label">Password</label><input type="password" name="password" class="form-control" v-model="form.password" required></div>
            <div class="mb-3"><label class="form-label">Role</label>
              <select name="role" class="form-select" v-model="form.role" required><option value="staff">Staff</option><option value="researcher">Researcher</option></select></div>
            <div class="mb-3" v-if="form.role === 'staff'"><label class="form-label">School</label>
              <select name="school" class="form-select" v-model="form.school" required><option v-for="s in schools" :value="s">{{ s }}</option></select></div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
            <button type="submit" class="btn btn-primary">Create User</button>
          </div>
        </form>
      </div></div>
    </div>
  </div>`
};

Pages.AdminExport = {
  components: { SchoolSelect },
  data: () => ({ filters: { school: '', start_date: '', end_date: '' } }),
  methods: {
    download() {
      attempt(async () => {
        const { data } = await api.get('/export', { params: this.filters, responseType: 'blob' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(data);
        link.download = 'session_logs.csv';
        link.click();
        URL.revokeObjectURL(link.href);
      });
    }
  },
  template: `
  <div class="container mt-4">
    <h3 class="mb-4">Export Session Logs</h3>
    <div class="card border-0 shadow-sm"><div class="card-body"><form class="row g-3" @submit.prevent="download">
      <div class="col-md-4"><label class="form-label">School</label><school-select v-model="filters.school"></school-select></div>
      <div class="col-md-4"><label class="form-label">Start Date</label><input type="date" class="form-control" v-model="filters.start_date"></div>
      <div class="col-md-4"><label class="form-label">End Date</label><input type="date" class="form-control" v-model="filters.end_date"></div>
      <div class="col-12"><button type="submit" class="btn btn-primary"><i class="bi bi-download me-1"></i> Export CSV</button></div>
    </form></div></div>
  </div>`
};

Pages.AdminProfile = {
  data: () => ({ store }),
  template: `
  <div class="container mt-4">
    <h3 class="mb-4">Profile</h3>
    <div class="card border-0 shadow-sm"><div class="card-body">
      <p><strong>Name:</strong> {{ store.user.name }}</p>
      <p><strong>Email:</strong> {{ store.user.email }}</p>
      <p><strong>Role:</strong> Superadmin</p>
      <hr>
      <h6 class="mb-3">Administrative Controls</h6>
      <ul class="mb-0">
        <li>Full read/write access to session logs across all schools, including manual logging and edits.</li>
        <li>Accept, reject, or propose schedule sessions for any school.</li>
        <li>Add or remove staff and researcher user accounts.</li>
        <li>Export session data to CSV for any school and date range.</li>
      </ul>
    </div></div>
  </div>`
};
