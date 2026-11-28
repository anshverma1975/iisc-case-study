<script setup>
import { reactive, ref } from 'vue'
import api from '../api'

const emit = defineEmits(['authenticated'])
const mode = ref('login')
const busy = ref(false)
const errorMessage = ref('')
const schools = ['A', 'B', 'C']
const form = reactive({ username: '', email: '', name: '', password: '', role: 'staff', school: 'A' })

async function submit() {
  errorMessage.value = ''
  busy.value = true
  try {
    const path = mode.value === 'login' ? '/auth/login' : '/auth/register'
    const payload = mode.value === 'login'
      ? { username: form.username, password: form.password }
      : { ...form }
    const { data } = await api.post(path, payload)
    sessionStorage.setItem('edutracker_token', data.access_token)
    emit('authenticated', data.user)
  } catch (error) {
    errorMessage.value = error.response?.data?.error || 'Unable to connect. Check the Flask server and try again.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-card">
      <div class="auth-brand">
        <span class="brand-mark" aria-hidden="true">E</span>
        <span>EduTracker</span>
      </div>
      <p class="eyebrow">IISc · EkStep Foundation</p>
      <h1>{{ mode === 'login' ? 'Welcome back' : 'Create your account' }}</h1>
      <p class="auth-intro">{{ mode === 'login' ? 'Sign in to your school session workspace.' : 'Join the team coordinating school sessions.' }}</p>

      <form class="form-stack" @submit.prevent="submit">
        <template v-if="mode === 'register'">
          <label class="field-label">Full name<input v-model.trim="form.name" autocomplete="name" required /></label>
          <label class="field-label">Email<input v-model.trim="form.email" type="email" autocomplete="email" required /></label>
          <label class="field-label">Username<input v-model.trim="form.username" autocomplete="username" required minlength="3" /></label>
          <div class="form-row">
            <label class="field-label">Account type
              <select v-model="form.role">
                <option value="staff">School staff</option>
                <option value="researcher">Researcher</option>
              </select>
            </label>
            <label v-if="form.role === 'staff'" class="field-label">School
              <select v-model="form.school"><option v-for="school in schools" :key="school" :value="school">School {{ school }}</option></select>
            </label>
          </div>
        </template>
        <label class="field-label">{{ mode === 'login' ? 'Username or email' : 'Password' }}
          <input v-if="mode === 'login'" v-model.trim="form.username" autocomplete="username" required />
          <input v-else v-model="form.password" type="password" autocomplete="new-password" required minlength="10" />
        </label>
        <label v-if="mode === 'login'" class="field-label">Password
          <input v-model="form.password" type="password" autocomplete="current-password" required />
        </label>
        <p v-if="errorMessage" class="alert alert-error" role="alert">{{ errorMessage }}</p>
        <button class="button button-primary button-wide" type="submit" :disabled="busy">
          {{ busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account' }}
        </button>
      </form>

      <p class="auth-switch">
        {{ mode === 'login' ? 'New to EduTracker?' : 'Already have an account?' }}
        <button type="button" @click="mode = mode === 'login' ? 'register' : 'login'; errorMessage = ''">
          {{ mode === 'login' ? 'Create an account' : 'Sign in' }}
        </button>
      </p>
    </section>
  </main>
</template>
