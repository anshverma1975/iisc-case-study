Pages.Landing = {
  template: `
  <section class="hero">
    <div class="container text-center">
      <div class="badge-custom">EDUCATION MANAGEMENT SYSTEM</div>
      <h1>EduTracker</h1>
      <p class="subtitle">A platform for managing everything related to education.</p>
      <p class="quote">"The best data is the data that gets tracked."</p>
      <div class="d-flex justify-content-center gap-3 flex-wrap">
        <router-link to="/login" class="btn btn-primary btn-custom">Login</router-link>
        <router-link to="/register/researcher" class="btn btn-outline-primary btn-custom">Register as Researcher</router-link>
        <router-link to="/register/staff" class="btn btn-outline-primary btn-custom">Register as Staff</router-link>
      </div>
    </div>
    <footer>Track. Research. Improve. 😉</footer>
  </section>`
};

Pages.Login = {
  data: () => ({ username: '', password: '' }),
  methods: {
    submit() {
      attempt(async () => {
        const { data } = await api.post('/auth/login', { username: this.username, password: this.password });
        localStorage.setItem('token', data.token);
        store.user = data.user;
        this.$router.push('/dashboard');
      });
    }
  },
  template: `
  <div class="container">
    <div class="row justify-content-center mt-5"><div class="col-md-4"><div class="card p-2"><div class="card-body">
      <h3 class="card-title text-center mb-1 login-title">Login</h3>
      <p class="text-center text-muted mb-4 mt-2">Good to see you back, explorer</p>
      <form @submit.prevent="submit">
        <div class="mb-3"><label class="form-label">Username</label><input type="text" name="username" class="form-control" v-model="username" required></div>
        <div class="mb-3"><label class="form-label">Password</label><input type="password" name="password" class="form-control" v-model="password" required></div>
        <button type="submit" class="btn btn-primary w-100">Login</button>
      </form>
      <div class="text-center mt-3">
        <p>Don't have an account?</p>
        <router-link to="/register/researcher" class="btn btn-outline-primary btn-sm">Register as Researcher</router-link>
        <router-link to="/register/staff" class="btn btn-outline-primary btn-sm ms-1">Register as Staff</router-link>
      </div>
    </div></div></div></div>
  </div>`
};

Pages.Register = {
  props: { role: String },
  data: () => ({ form: { school: '' }, schools: SCHOOLS }),
  computed: {
    label() { return this.role === 'staff' ? 'Staff' : 'Researcher'; }
  },
  methods: {
    submit() {
      attempt(async () => {
        await api.post('/auth/register', { ...this.form, role: this.role });
        flash('Registration successful. Please log in.');
        this.$router.push('/login');
      });
    }
  },
  template: `
  <div class="container">
    <div class="row justify-content-center mt-5"><div class="col-md-4"><div class="card p-2"><div class="card-body">
      <h3 class="card-title text-center mb-1 login-title">Register as {{ label }}</h3>
      <p class="text-center text-muted mb-4 mt-2">Create your {{ role }} account</p>
      <form @submit.prevent="submit">
        <div class="mb-3"><label class="form-label">Username</label><input type="text" name="username" class="form-control" v-model="form.username" required></div>
        <div class="mb-3"><label class="form-label">Full Name</label><input type="text" name="name" class="form-control" v-model="form.name" required></div>
        <div class="mb-3"><label class="form-label">Email</label><input type="email" name="email" class="form-control" v-model="form.email" required></div>
        <div class="mb-3" v-if="role === 'staff'">
          <label class="form-label">School</label>
          <select name="school" class="form-select" v-model="form.school" required>
            <option value="" disabled>Select school</option>
            <option v-for="s in schools" :value="s">{{ s }}</option>
          </select>
        </div>
        <div class="mb-3"><label class="form-label">Password</label><input type="password" name="password" class="form-control" v-model="form.password" required></div>
        <div class="mb-3"><label class="form-label">Confirm Password</label><input type="password" name="confirm_password" class="form-control" v-model="form.confirm_password" required></div>
        <button type="submit" class="btn btn-primary w-100">Register</button>
      </form>
      <div class="text-center mt-3"><router-link to="/login" class="btn btn-outline-secondary btn-sm">Back to Login</router-link></div>
    </div></div></div></div>
  </div>`
};
