// Reusable pieces used by several pages.
const NAV = {
  superadmin: [['/superadmin/dashboard', 'speedometer2', 'Dashboard'], ['/superadmin/sessions', 'journal-text', 'Session Logs'],
    ['/superadmin/schedule', 'calendar-week', 'Schedule Proposals'], ['/superadmin/users', 'people', 'Manage Users'],
    ['/superadmin/export', 'download', 'Export'], ['/superadmin/profile', 'person-circle', 'Profile']],
  staff: [['/staff/dashboard', 'speedometer2', 'Dashboard'], ['/staff/session/today', 'camera', "Today's Session"],
    ['/staff/schedule', 'calendar-week', 'Schedule Proposals'], ['/staff/logs', 'journal-text', 'My Session Logs'],
    ['/staff/profile', 'person-circle', 'Profile']],
  researcher: [['/researcher/dashboard', 'speedometer2', 'Dashboard'], ['/researcher/sessions', 'journal-text', 'Session Logs'],
    ['/researcher/schedule', 'calendar-week', 'Schedule Proposals'], ['/researcher/staff', 'people', 'Staff'],
    ['/researcher/schools', 'building', 'Schools'], ['/researcher/export', 'download', 'Export'],
    ['/researcher/profile', 'person-circle', 'Profile']]
};

const FAQ = [
  ['Tablet frozen, what do I do?', 'Restart the tablet and reopen EduTracker. If it persists, call the superadmin.'],
  ['Camera not working?', 'Check camera permissions in browser settings, then retry the photo capture.'],
  ['Internet lost mid-session?', 'Continue the session normally, your log will save locally and sync once reconnected.'],
  ['How does the engagement slider work?', 'Rate overall student engagement from 0 (none) to 100 (fully engaged) based on your observation.']
];

const AppShell = {
  data: () => ({ store, faq: FAQ, templates: ['Normal Session Feedback', 'Experiment Session Feedback', 'Attendance Sheet Template'] }),
  computed: {
    links() { return NAV[this.store.user.role]; }
  },
  methods: {
    // Bootstrap's offcanvas must be closed before the page changes.
    go(path) {
      const sidebar = document.getElementById('sidebar');
      bootstrap.Offcanvas.getOrCreateInstance(sidebar).hide();
      this.$router.push(path);
    }
  },
  template: `
  <nav class="navbar navbar-dark py-0">
    <div class="container-fluid">
      <button class="navbar-toggler me-2" type="button" data-bs-toggle="offcanvas" data-bs-target="#sidebar">
        <span class="navbar-toggler-icon"></span>
      </button>
      <router-link class="navbar-brand text-white" to="/dashboard">EduTracker</router-link>
      <div class="ms-auto d-flex align-items-center gap-2">
        <div class="dropdown">
          <a class="nav-link dropdown-toggle text-white" href="#" role="button" data-bs-toggle="dropdown" @click.prevent><i class="bi bi-question-circle fs-5"></i></a>
          <ul class="dropdown-menu dropdown-menu-end">
            <li><a class="dropdown-item" href="#" data-bs-toggle="modal" data-bs-target="#feedbackTemplatesModal" @click.prevent><i class="bi bi-file-earmark-text me-2"></i> Feedback Templates</a></li>
            <li><a class="dropdown-item" href="#" data-bs-toggle="modal" data-bs-target="#faqModal" @click.prevent><i class="bi bi-patch-question me-2"></i> FAQ / Troubleshoot</a></li>
          </ul>
        </div>
        <div class="dropdown">
          <a class="nav-link dropdown-toggle text-white" href="#" role="button" data-bs-toggle="dropdown" @click.prevent><i class="bi bi-person-circle fs-4"></i></a>
          <ul class="dropdown-menu dropdown-menu-end">
            <li><router-link class="dropdown-item" :to="'/' + store.user.role + '/profile'">Profile</router-link></li>
            <li><hr class="dropdown-divider"></li>
            <li><router-link class="dropdown-item" to="/logout">Logout</router-link></li>
          </ul>
        </div>
      </div>
    </div>
  </nav>

  <div class="offcanvas offcanvas-start text-bg-dark" tabindex="-1" id="sidebar">
    <div class="offcanvas-header">
      <h5 class="offcanvas-title">EduTracker</h5>
      <button type="button" class="btn-close btn-close-white" data-bs-dismiss="offcanvas"></button>
    </div>
    <div class="offcanvas-body">
      <ul class="nav flex-column gap-1">
        <li class="nav-item" v-for="[path, icon, label] in links">
          <a class="nav-link text-white" :href="path" @click.prevent="go(path)"><i :class="'bi bi-' + icon + ' me-2'"></i> {{ label }}</a>
        </li>
        <hr class="border-secondary">
        <li class="nav-item mt-2"><a class="nav-link text-danger" href="/logout" @click.prevent="go('/logout')"><i class="bi bi-box-arrow-right me-2"></i> Logout</a></li>
      </ul>
    </div>
  </div>

  <div class="modal fade" id="feedbackTemplatesModal" tabindex="-1">
    <div class="modal-dialog"><div class="modal-content">
      <div class="modal-header"><h5 class="modal-title">Feedback Templates</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
      <div class="modal-body">
        <ul class="list-group">
          <li class="list-group-item d-flex justify-content-between align-items-center" v-for="name in templates">
            {{ name }} <a href="#" class="btn btn-sm btn-outline-primary" @click.prevent><i class="bi bi-download"></i></a>
          </li>
        </ul>
      </div>
    </div></div>
  </div>

  <div class="modal fade" id="faqModal" tabindex="-1">
    <div class="modal-dialog"><div class="modal-content">
      <div class="modal-header"><h5 class="modal-title">FAQ</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
      <div class="modal-body">
        <div class="accordion" id="faqAccordion">
          <div class="accordion-item" v-for="([question, answer], i) in faq">
            <h2 class="accordion-header"><button class="accordion-button collapsed" data-bs-toggle="collapse" :data-bs-target="'#faq' + i">{{ question }}</button></h2>
            <div :id="'faq' + i" class="accordion-collapse collapse" data-bs-parent="#faqAccordion"><div class="accordion-body">{{ answer }}</div></div>
          </div>
        </div>
      </div>
    </div></div>
  </div>`
};

const YesNo = {
  props: { value: Boolean, yes: { default: 'bg-success' }, no: { default: 'bg-secondary' } },
  template: `<span :class="['badge', value ? yes : no]">{{ value ? 'Yes' : 'No' }}</span>`
};

const StatusBadge = {
  props: { status: String, pending: { default: 'Awaiting approval' } },
  computed: {
    badge() {
      return {
        pending: ['bg-warning text-dark', this.pending], accepted: ['bg-success', 'Accepted'],
        rejected: ['bg-danger', 'Rejected'], cancelled: ['bg-secondary', 'Cancelled']
      }[this.status];
    }
  },
  template: `<span v-if="badge" :class="['badge', badge[0]]">{{ badge[1] }}</span>`
};

const StatCards = {
  props: { stats: Object, icons: Boolean },
  computed: {
    cards() {
      const s = this.stats;
      return [['Sessions This Week', s.sessions_this_week, 'calendar2-check text-primary'],
        ['Avg Engagement', s.avg_engagement + '%', 'graph-up-arrow text-success'],
        ['Tech Issues', s.tech_issues, 'exclamation-triangle text-warning'],
        ['Pending Proposals', s.pending_proposals, 'hourglass-split text-danger']];
    }
  },
  template: `
  <div class="row mt-4">
    <div class="col-md-3" v-for="[title, value, icon] in cards">
      <div class="card text-center">
        <div class="card-body" :class="{ 'd-flex justify-content-between align-items-center': icons }">
          <div><h6 class="card-title">{{ title }}</h6><h2 class="mb-0">{{ value }}</h2></div>
          <i v-if="icons" :class="'bi bi-' + icon + ' fs-1'"></i>
        </div>
      </div>
    </div>
  </div>`
};

// One table for every list of session logs; "columns" picks what each page shows.
const LogTable = {
  components: { YesNo },
  props: { logs: Array, columns: Array, view: String, edit: Boolean, empty: { default: 'No logs yet.' }, bordered: Boolean },
  data: () => ({
    fmt,
    labels: {
      school: 'School', date: 'Date', time: 'Time', headcount: 'Headcount', engagement: 'Engagement',
      tech: 'Tech Issue', supervisor: 'Supervisor Present', experiment: 'Experiment', feedback: 'Feedback'
    }
  }),
  template: `
  <div class="table-responsive">
    <table class="table" :class="bordered ? 'table-bordered text-center' : 'align-middle mb-0'">
      <thead :class="{ 'table-secondary': bordered }">
        <tr><th v-for="c in columns">{{ labels[c] }}<template v-if="bordered && c === 'experiment'"> Session</template></th><th v-if="view">Action</th></tr>
      </thead>
      <tbody>
        <tr v-for="log in logs" :key="log.id" :class="{ 'table-warning': log.headcount === 0 }">
          <td v-for="c in columns">
            <template v-if="c === 'school'">{{ log.school }}</template>
            <template v-else-if="c === 'date'">{{ fmt.date(log.date) }}</template>
            <template v-else-if="c === 'time'">{{ log.start_time }} - {{ log.end_time }}</template>
            <template v-else-if="c === 'headcount'">{{ log.headcount }}</template>
            <template v-else-if="c === 'engagement'">{{ log.engagement }}%</template>
            <yes-no v-else-if="c === 'tech'" :value="log.technical_issue" yes="bg-danger" no="bg-success"></yes-no>
            <yes-no v-else-if="c === 'supervisor'" :value="log.supervisor_present"></yes-no>
            <yes-no v-else-if="c === 'experiment'" :value="log.session_type === 'experiment'" yes="bg-primary"></yes-no>
            <span v-else :class="['badge', log.feedback_sheets_collected ? 'bg-success' : 'bg-warning text-dark']">{{ log.feedback_sheets_collected ? 'Collected' : 'Missing' }}</span>
          </td>
          <td v-if="view" class="text-nowrap">
            <router-link :to="view + '/' + log.id" class="btn btn-sm btn-outline-primary">View</router-link>
            <router-link v-if="edit" :to="view + '/' + log.id + '/edit'" class="btn btn-sm btn-outline-secondary ms-1">Edit</router-link>
          </td>
        </tr>
        <tr v-if="!logs.length"><td :colspan="columns.length + (view ? 1 : 0)">{{ empty }}</td></tr>
      </tbody>
    </table>
  </div>`
};

const SchoolSelect = {
  props: ['modelValue'],
  emits: ['update:modelValue'],
  data: () => ({ schools: SCHOOLS }),
  template: `
  <select class="form-select" :value="modelValue" @change="$emit('update:modelValue', $event.target.value)">
    <option value="">All Schools</option>
    <option v-for="s in schools" :value="s">{{ s }}</option>
  </select>`
};

// "All Session Logs" with filters. Filters stay in the URL, as before.
const SessionList = {
  components: { LogTable, SchoolSelect },
  props: { columns: Array, view: String, edit: Boolean },
  data() {
    const q = this.$route.query;
    return { logs: null, filters: { school: q.school || '', start_date: q.start_date || '', end_date: q.end_date || '' } };
  },
  created() { this.load(); },
  watch: { '$route.query'() { this.load(); } },
  methods: {
    load() {
      attempt(async () => { this.logs = (await api.get('/sessions', { params: this.$route.query })).data; });
    },
    apply() { this.$router.push({ query: { ...this.filters } }); }
  },
  template: `
  <form class="row g-2 mb-4" @submit.prevent="apply">
    <div class="col-md-3"><label class="form-label">School</label><school-select v-model="filters.school"></school-select></div>
    <div class="col-md-3"><label class="form-label">Start Date</label><input type="date" class="form-control" v-model="filters.start_date"></div>
    <div class="col-md-3"><label class="form-label">End Date</label><input type="date" class="form-control" v-model="filters.end_date"></div>
    <div class="col-md-3 d-flex align-items-end"><button type="submit" class="btn btn-outline-primary w-100">Filter</button></div>
  </form>
  <div class="card border-0 shadow-sm"><div class="card-body">
    <log-table v-if="logs" :logs="logs" :columns="columns" :view="view" :edit="edit" empty="No logs found."></log-table>
  </div></div>`
};

const SessionDetail = {
  components: { YesNo },
  props: { back: String, editable: Boolean },
  data: () => ({ log: null, fmt }),
  created() {
    attempt(async () => { this.log = (await api.get('/sessions/' + this.$route.params.id)).data; });
  },
  computed: {
    feedback() {
      return [this.log.student_feedback_1, this.log.student_feedback_2, this.log.student_feedback_3].filter(Boolean);
    },
    type() {
      const t = this.log.session_type || '';
      return t.charAt(0).toUpperCase() + t.slice(1);
    }
  },
  template: `
  <div class="container mt-4">
    <div class="d-flex justify-content-between align-items-center mb-3">
      <router-link :to="back" class="btn btn-outline-secondary btn-sm"><i class="bi bi-arrow-left me-1"></i> Back</router-link>
      <router-link v-if="editable && log" :to="'/superadmin/session/' + log.id + '/edit'" class="btn btn-outline-primary btn-sm"><i class="bi bi-pencil me-1"></i> Edit</router-link>
    </div>
    <div class="card border-0 shadow-sm" v-if="log"><div class="card-body">
      <div class="row">
        <div class="col-md-4">
          <img v-if="log.photo" :src="log.photo" class="img-fluid rounded mb-3" alt="Session photo">
          <p v-else class="text-muted">No photo available.</p>
        </div>
        <div class="col-md-8">
          <h5 class="mb-3">Session Details</h5>
          <p><strong>School:</strong> {{ log.school }}</p>
          <p><strong>Date:</strong> {{ fmt.date(log.date) }}</p>
          <p><strong>Time:</strong> {{ log.start_time }} - {{ log.end_time }}</p>
          <p><strong>Headcount:</strong> {{ log.headcount }}</p>
          <p><strong>Engagement:</strong> {{ log.engagement }}%</p>
          <p><strong>Session Type:</strong> {{ type }}</p>
          <p><strong>Supervisor Present:</strong> <yes-no :value="log.supervisor_present"></yes-no></p>
          <p><strong>Notes:</strong> {{ log.notes || '-' }}</p>
          <p><strong>Tech Issue:</strong> <yes-no :value="log.technical_issue" yes="bg-danger" no="bg-success"></yes-no>
            <template v-if="log.technical_issue"> — {{ log.issue_description }}
              <template v-if="log.time_lost_minutes"> ({{ log.time_lost_minutes }} min lost)</template>
              <template v-if="log.called_superadmin"> · Superadmin called</template>
            </template>
          </p>
          <p><strong>Feedback Sheets Collected:</strong> <yes-no :value="log.feedback_sheets_collected"></yes-no></p>
        </div>
      </div>
      <hr>
      <h6 class="mb-3">Student Verbatim Feedback</h6>
      <ul class="list-group"><li class="list-group-item" v-for="item in feedback">{{ item }}</li></ul>
    </div></div>
  </div>`
};

// Modal used by staff and superadmin to propose a session.
const ProposeModal = {
  props: { pickSchool: Boolean, title: String },
  emits: ['saved'],
  data: () => ({ schools: SCHOOLS, form: {} }),
  methods: {
    async send() {
      const saved = await attempt(() => api.post('/schedules', {
        ...this.form, session_type: this.form.experiment ? 'experiment' : 'normal'
      }));
      closeModal('proposeModal');
      if (saved) {
        this.form = {};
        this.$emit('saved');
      }
    }
  },
  template: `
  <div class="modal fade" id="proposeModal" tabindex="-1">
    <div class="modal-dialog"><div class="modal-content">
      <div class="modal-header"><h5 class="modal-title">{{ title }}</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
      <form @submit.prevent="send">
        <div class="modal-body">
          <div class="mb-3" v-if="pickSchool">
            <label class="form-label">School</label>
            <select class="form-select" v-model="form.school" required><option v-for="s in schools" :value="s">{{ s }}</option></select>
          </div>
          <div class="mb-3"><label class="form-label">Date</label><input type="date" class="form-control" v-model="form.date" required></div>
          <div class="row">
            <div class="col-6 mb-3"><label class="form-label">Start Time</label><input type="time" class="form-control" v-model="form.start_time" required></div>
            <div class="col-6 mb-3"><label class="form-label">End Time</label><input type="time" class="form-control" v-model="form.end_time" required></div>
          </div>
          <div class="mb-3"><label class="form-label">Topic (optional)</label><input type="text" class="form-control" v-model="form.topic" placeholder="e.g. Digital education session"></div>
          <div class="form-check mb-3">
            <input class="form-check-input" type="checkbox" id="experimentCheck" v-model="form.experiment">
            <label class="form-check-label" for="experimentCheck">Request Experiment session</label>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button>
          <button type="submit" class="btn btn-primary">Send Proposal</button>
        </div>
      </form>
    </div></div>
  </div>`
};
