Pages.StaffDashboard = {
  components: { StatCards, LogTable, ProposeModal },
  data: () => ({ d: null, fmt, store }),
  created() { this.load(); },
  computed: {
    resumable() {
      return localStorage.getItem('sessionActive') === 'true' && localStorage.getItem('sessionDate') === todayStr();
    }
  },
  methods: {
    load() { attempt(async () => { this.d = (await api.get('/dashboard')).data; }); },
    showTemplates() { bootstrap.Modal.getOrCreateInstance(document.getElementById('feedbackTemplatesModal')).show(); }
  },
  template: `
  <div class="container mt-4" v-if="d">
    <h2>Welcome, {{ store.user.name }}</h2>
    <div class="card mb-4 border-0 shadow-sm mt-3">
      <div class="card-body d-flex justify-content-between align-items-center flex-wrap gap-2">
        <div>
          <h6 class="text-muted mb-1">Upcoming Session</h6>
          <template v-if="d.upcoming">
            <h5 class="mb-1">{{ fmt.short(d.upcoming.date) }} · {{ d.upcoming.start_time }}-{{ d.upcoming.end_time }}</h5>
            <p class="mb-0">{{ d.upcoming.topic || 'No topic specified' }}</p>
          </template>
          <p v-else class="mb-0 text-muted">No upcoming session</p>
        </div>
        <div v-if="d.upcoming">
          <span v-if="d.upcoming.session_type === 'experiment'" class="badge bg-primary">Experiment Session</span>
          <span v-else class="badge bg-secondary">Normal Session</span>
        </div>
      </div>
    </div>

    <stat-cards :stats="d.stats" icons></stat-cards>

    <div class="mt-4">
      <h4>Quick Actions</h4>
      <div class="row mt-2 g-2">
        <div class="col-6 col-md-3">
          <button v-if="d.already_logged_today" class="btn btn-secondary w-100" disabled><i class="bi bi-check2-circle me-2"></i> Already Logged Today</button>
          <router-link v-else-if="resumable" to="/staff/session/today" class="btn btn-warning w-100"><i class="bi bi-arrow-repeat me-2"></i> Resume Session</router-link>
          <router-link v-else-if="d.schedule_today" to="/staff/session/today" class="btn btn-success w-100"><i class="bi bi-camera me-2"></i> Start Today's Log</router-link>
          <template v-else>
            <button class="btn btn-outline-secondary w-100" disabled><i class="bi bi-camera me-2"></i> Start Today's Log</button>
            <p class="text-muted small mt-1 mb-0">No session scheduled for today</p>
          </template>
        </div>
        <div class="col-6 col-md-3"><router-link to="/staff/schedule" class="btn btn-outline-primary w-100"><i class="bi bi-calendar-week me-2"></i> Manage Proposals</router-link></div>
        <div class="col-6 col-md-3"><router-link to="/staff/sessions" class="btn btn-outline-primary w-100"><i class="bi bi-journal-check me-2"></i> Manage Sessions</router-link></div>
        <div class="col-6 col-md-3"><button class="btn btn-outline-primary w-100" @click="showTemplates"><i class="bi bi-file-earmark-text me-2"></i> Feedback Templates</button></div>
      </div>
      <div class="mt-5">
        <div class="d-flex justify-content-between align-items-center">
          <h4>Recent Logs</h4>
          <router-link to="/staff/logs">Session History</router-link>
        </div>
        <log-table bordered :logs="d.recent_logs" :columns="['date', 'headcount', 'engagement', 'tech', 'supervisor', 'experiment']"></log-table>
      </div>
    </div>
  </div>`
};

Pages.StaffSessions = {
  components: { LogTable },
  data: () => ({ upcoming: null, logs: [], fmt }),
  created() {
    attempt(async () => {
      this.logs = (await api.get('/sessions')).data;
      this.upcoming = (await api.get('/upcoming')).data;
    });
  },
  template: `
  <div class="container mt-4" v-if="upcoming">
    <h3 class="mb-4">Manage Sessions</h3>
    <h6 class="mb-3">Upcoming Sessions</h6>
    <div class="row g-3 mb-4">
      <div class="col-md-4" v-for="s in upcoming" :key="s.id">
        <div class="card border-0 shadow-sm"><div class="card-body">
          <h6 class="mb-1">{{ fmt.long(s.date) }}</h6>
          <p class="mb-1">{{ s.start_time }} - {{ s.end_time }}</p>
          <p v-if="s.topic" class="mb-1 small text-muted">Topic: {{ s.topic }}</p>
          <div class="d-flex gap-2 flex-wrap">
            <span v-if="s.session_type === 'experiment'" class="badge bg-primary">Experiment</span>
            <span v-if="s.is_today" class="badge bg-warning text-dark">Today</span>
            <span v-if="s.already_logged" class="badge bg-success">Logged</span>
            <span v-else class="badge bg-secondary">Not Logged Yet</span>
          </div>
          <router-link v-if="s.is_today && !s.already_logged" to="/staff/session/today" class="btn btn-sm btn-success mt-3"><i class="bi bi-camera me-1"></i> Start Log</router-link>
        </div></div>
      </div>
      <div class="col-12" v-if="!upcoming.length"><p class="text-muted">No upcoming sessions scheduled.</p></div>
    </div>
    <h6 class="mb-3">Completed Session Logs</h6>
    <div class="card border-0 shadow-sm"><div class="card-body">
      <log-table :logs="logs" view="/staff/session" :columns="['date', 'time', 'headcount', 'engagement', 'tech', 'supervisor', 'experiment']"></log-table>
    </div></div>
  </div>`
};

Pages.StaffSessionToday = {
  data: () => ({
    ready: false, schedule: null, photo: null, started: false, resuming: false, sending: false,
    form: { start_time: '', end_time: '', headcount: '', engagement: 50, session_type: 'normal', notes: '' }
  }),
  created() {
    attempt(async () => {
      this.schedule = (await api.get('/dashboard')).data.schedule_today;
      if (this.schedule) {
        this.form.start_time = this.schedule.start_time;
        this.form.end_time = this.schedule.end_time;
        this.form.session_type = this.schedule.session_type;
      }
      // Resume a session that was started earlier today on this device.
      if (localStorage.getItem('sessionActive') === 'true' && localStorage.getItem('sessionDate') === todayStr()) {
        this.resuming = true;
        this.photo = localStorage.getItem('sessionPhoto');
        this.started = !!this.photo;
      }
      this.ready = true;
    });
  },
  methods: {
    async takePhoto() {
      const file = this.$refs.photoInput.files[0];
      if (!file) return alert('Please choose/take a photo first.');
      this.photo = await readFile(file);
      this.started = true;
      try {
        localStorage.setItem('sessionPhoto', this.photo);
        localStorage.setItem('sessionActive', 'true');
        localStorage.setItem('sessionDate', todayStr());
      } catch (e) {
        // photo too large to keep for resuming; submitting still works
      }
    },
    askFeedback() {
      if (!this.$refs.logForm.reportValidity()) return;
      bootstrap.Modal.getOrCreateInstance(document.getElementById('feedbackModal')).show();
    },
    async submit() {
      if (this.sending) return;
      this.sending = true;
      const saved = await attempt(() => api.post('/sessions', { ...this.form, photo: this.photo, resuming: this.resuming }));
      closeModal('feedbackModal');
      this.sending = false;
      if (!saved) return;
      ['sessionActive', 'sessionDate', 'sessionPhoto'].forEach(key => localStorage.removeItem(key));
      flash('Session log submitted successfully.');
      this.$router.push('/staff/logs');
    }
  },
  template: `
  <div class="container mt-4" v-if="ready">
    <h3 class="mb-4">Today's Session</h3>
    <div class="card border-0 shadow-sm mb-4" v-show="!started"><div class="card-body">
      <h6 class="mb-3">Step 1: Session Start Photo</h6>
      <input type="file" ref="photoInput" class="form-control mb-3" capture="environment" accept="image/*">
      <button type="button" class="btn btn-primary" @click="takePhoto">Take Photo</button>
    </div></div>

    <div class="card border-0 shadow-sm" v-show="started"><div class="card-body">
      <h6 class="mb-3">Step 2: Session Log</h6>
      <img v-if="photo" :src="photo" class="img-fluid rounded mb-3" alt="Session photo" style="max-height:250px;">
      <form ref="logForm" @submit.prevent="askFeedback">
        <div class="row">
          <div class="col-6 mb-3"><label class="form-label">Start Time</label><input type="time" name="start_time" class="form-control" v-model="form.start_time" :readonly="!!schedule" required></div>
          <div class="col-6 mb-3"><label class="form-label">End Time</label><input type="time" name="end_time" class="form-control" v-model="form.end_time" :readonly="!!schedule" required></div>
        </div>
        <div class="mb-3"><label class="form-label">Headcount</label><input type="number" name="headcount" class="form-control" min="0" step="1" v-model.number="form.headcount" required></div>
        <div class="mb-3"><label class="form-label">Engagement: {{ form.engagement }}%</label><input type="range" class="form-range" min="0" max="100" v-model.number="form.engagement"></div>
        <div class="mb-3">
          <label class="form-label">Session Type</label>
          <select class="form-select" v-model="form.session_type" :disabled="!!schedule"><option value="normal">Normal</option><option value="experiment">Experiment</option></select>
        </div>
        <div class="mb-3"><label class="form-label">Notes</label><textarea name="notes" class="form-control" rows="3" v-model="form.notes"></textarea></div>
        <div class="form-check form-switch mb-2"><input class="form-check-input" type="checkbox" id="supervisorToggle" v-model="form.supervisor_present"><label class="form-check-label" for="supervisorToggle">Supervisor present</label></div>
        <div class="form-check form-switch mb-2"><input class="form-check-input" type="checkbox" id="techIssueToggle" v-model="form.technical_issue"><label class="form-check-label" for="techIssueToggle">Technical Issue occurred</label></div>
        <div class="mb-3 ps-3 border-start" v-if="form.technical_issue">
          <label class="form-label">Issue Description</label><textarea class="form-control mb-2" rows="2" v-model="form.issue_description"></textarea>
          <label class="form-label">Time Lost (minutes)</label><input type="number" class="form-control mb-2" min="0" step="1" v-model.number="form.time_lost_minutes">
          <div class="form-check mb-1"><input class="form-check-input" type="checkbox" id="issueResolved" v-model="form.issue_resolved"><label class="form-check-label" for="issueResolved">Issue resolved</label></div>
          <div class="form-check"><input class="form-check-input" type="checkbox" id="calledSuperadmin" v-model="form.called_superadmin"><label class="form-check-label" for="calledSuperadmin">Called superadmin</label></div>
        </div>
        <div class="form-check form-switch mb-3"><input class="form-check-input" type="checkbox" id="feedbackToggle" v-model="form.feedback_sheets_collected"><label class="form-check-label" for="feedbackToggle">Feedback sheets collected</label></div>
        <button type="submit" class="btn btn-success">Submit Log</button>
      </form>
    </div></div>

    <div class="modal fade" id="feedbackModal" tabindex="-1" data-bs-backdrop="static">
      <div class="modal-dialog"><div class="modal-content">
        <div class="modal-header"><h5 class="modal-title">Student Verbatim Feedback</h5></div>
        <div class="modal-body">
          <div class="mb-3" v-for="n in 3">
            <label class="form-label">Feedback {{ n }}</label>
            <input type="text" class="form-control" :id="'feedbackInput' + n" v-model="form['student_feedback_' + n]">
          </div>
        </div>
        <div class="modal-footer"><button type="button" class="btn btn-primary" :disabled="sending" @click="submit">Submit Feedback</button></div>
      </div></div>
    </div>
  </div>`
};

Pages.StaffLogs = {
  components: { LogTable },
  data: () => ({ logs: null }),
  created() { attempt(async () => { this.logs = (await api.get('/sessions')).data; }); },
  template: `
  <div class="container mt-4">
    <h3 class="mb-4">My Session Logs</h3>
    <div class="card border-0 shadow-sm"><div class="card-body">
      <log-table v-if="logs" :logs="logs" view="/staff/session" :columns="['date', 'headcount', 'engagement', 'tech', 'supervisor']"></log-table>
    </div></div>
  </div>`
};

Pages.StaffSchedule = {
  components: { ProposeModal, StatusBadge },
  data: () => ({ items: null, fmt, store }),
  created() { this.load(); },
  computed: {
    sent() { return this.items.filter(p => p.proposed_by === this.store.user.id); },
    fromAdmin() { return this.items.filter(p => p.proposer_role === 'superadmin'); },
    incoming() { return this.fromAdmin.filter(p => p.status === 'pending').reverse(); },
    history() { return this.fromAdmin.filter(p => ['accepted', 'rejected'].includes(p.status)).slice(0, 25); }
  },
  methods: {
    load() { return attempt(async () => { this.items = (await api.get('/schedules')).data; }); },
    async act(p, action, message) {
      if (action === 'cancel' && !confirm('Cancel this proposal?')) return;
      if (await attempt(() => api.post(`/schedules/${p.id}/${action}`))) showFlash(message, 'success');
      await this.load();
    },
    async saved() {
      showFlash('Session proposal sent for approval.', 'success');
      await this.load();
    }
  },
  template: `
  <div class="container mt-4">
    <div class="d-flex justify-content-between align-items-center mb-4">
      <h3 class="mb-0">Schedule Proposals</h3>
      <button class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#proposeModal"><i class="bi bi-plus-lg me-1"></i> Propose New Session</button>
    </div>
    <template v-if="items">
      <h6 class="mb-3">Incoming Requests from Supervisor</h6>
      <div class="row g-3 mb-4">
        <div class="col-md-4" v-for="p in incoming" :key="p.id">
          <div class="card border-0 shadow-sm"><div class="card-body">
            <h6 class="mb-1">{{ fmt.short(p.date) }} · {{ p.start_time }}-{{ p.end_time }}</h6>
            <p class="mb-1 text-muted small">Proposed by {{ p.proposer }}</p>
            <p v-if="p.topic" class="mb-1 small">Topic: {{ p.topic }}</p>
            <span v-if="p.session_type === 'experiment'" class="badge bg-primary mb-2">Experiment</span>
            <div class="d-flex gap-2 mt-2">
              <button class="btn btn-sm btn-success" @click="act(p, 'accept', 'Session request accepted.')">Accept</button>
              <button class="btn btn-sm btn-outline-danger" @click="act(p, 'reject', 'Session request rejected.')">Reject</button>
            </div>
          </div></div>
        </div>
        <div class="col-12" v-if="!incoming.length"><p class="text-muted">No incoming requests.</p></div>
      </div>

      <h6 class="mb-3">Requests You've Responded To</h6>
      <div class="row g-3 mb-4">
        <div class="col-md-4" v-for="p in history" :key="p.id">
          <div class="card border-0 shadow-sm"><div class="card-body">
            <h6 class="mb-1">{{ fmt.short(p.date) }} · {{ p.start_time }}-{{ p.end_time }}</h6>
            <p class="mb-1 text-muted small">Proposed by {{ p.proposer }}</p>
            <p v-if="p.topic" class="mb-1 small">Topic: {{ p.topic }}</p>
            <div class="d-flex gap-2 flex-wrap">
              <span v-if="p.session_type === 'experiment'" class="badge bg-primary">Experiment</span>
              <status-badge :status="p.status"></status-badge>
            </div>
          </div></div>
        </div>
        <div class="col-12" v-if="!history.length"><p class="text-muted">No responded requests yet.</p></div>
      </div>

      <h6 class="mb-3">Your Sent Proposals</h6>
      <div class="row g-3 mb-4">
        <div class="col-md-4" v-for="p in sent" :key="p.id">
          <div class="card border-0 shadow-sm"><div class="card-body">
            <h6 class="mb-1">{{ fmt.short(p.date) }} · {{ p.start_time }}-{{ p.end_time }}</h6>
            <status-badge :status="p.status"></status-badge>
            <span v-if="p.session_type === 'experiment'" class="badge bg-primary ms-1">Experiment</span>
            <div v-if="p.can_cancel" class="mt-2"><button class="btn btn-sm btn-outline-danger" @click="act(p, 'cancel', 'Proposal cancelled. You can now propose a new time.')">Cancel</button></div>
          </div></div>
        </div>
        <div class="col-12" v-if="!sent.length"><p class="text-muted">No proposals sent yet.</p></div>
      </div>
    </template>
    <propose-modal title="Propose New Session" @saved="saved"></propose-modal>
  </div>`
};

Pages.StaffProfile = {
  data: () => ({ store }),
  // The activity summary and contact are the same fixed sample values as before.
  template: `
  <div class="container mt-4">
    <h3 class="mb-4">Profile</h3>
    <div class="card border-0 shadow-sm"><div class="card-body"><div class="row">
      <div class="col-md-6">
        <p><strong>Name:</strong> {{ store.user.name }}</p>
        <p><strong>School:</strong> {{ store.user.school }}</p>
        <p><strong>Email:</strong> {{ store.user.email }}</p>
        <p><strong>Contact:</strong> +91 90000 00000</p>
      </div>
      <div class="col-md-6">
        <h6 class="mb-3">Activity Summary</h6>
        <p><strong>Total Sessions:</strong> 24</p>
        <p><strong>Avg Engagement:</strong> 76%</p>
        <p><strong>Last Session:</strong> 28 Jul 2026</p>
      </div>
    </div></div></div>
  </div>`
};
