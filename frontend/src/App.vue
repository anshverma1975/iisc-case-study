<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import api from './api'
import AuthView from './components/AuthView.vue'
import SessionsView from './components/SessionsView.vue'
import SchedulesView from './components/SchedulesView.vue'
import UsersView from './components/UsersView.vue'

const user = ref(null)
const selectedTab = ref('sessions')
const checkingSession = ref(true)

function signedOut() {
  sessionStorage.removeItem('edutracker_token')
  user.value = null
}

function handleUnauthorized() {
  signedOut()
}

function handleAuthenticated(account) {
  user.value = account
  selectedTab.value = 'sessions'
}

async function logout() {
  try {
    await api.post('/auth/logout')
  } catch {
    // Clear the local token even if it has already expired.
  }
  signedOut()
}

onMounted(async () => {
  window.addEventListener('edutracker:unauthorized', handleUnauthorized)
  if (sessionStorage.getItem('edutracker_token')) {
    try {
      const { data } = await api.get('/auth/me')
      user.value = data.user
    } catch {
      signedOut()
    }
  }
  checkingSession.value = false
})

onBeforeUnmount(() => window.removeEventListener('edutracker:unauthorized', handleUnauthorized))
</script>

<template>
  <main v-if="checkingSession" class="loading-screen" aria-live="polite">Loading your workspace…</main>
  <AuthView v-else-if="!user" @authenticated="handleAuthenticated" />
  <div v-else class="app-shell">
    <header class="topbar">
      <a class="brand" href="#sessions" @click.prevent="selectedTab = 'sessions'">
        <span class="brand-mark" aria-hidden="true">E</span>
        <span>EduTracker</span>
      </a>
      <div class="account-menu">
        <div class="account-copy">
          <strong>{{ user.name }}</strong>
          <span>{{ user.role }}<template v-if="user.school"> · School {{ user.school }}</template></span>
        </div>
        <button class="button button-quiet" type="button" @click="logout">Sign out</button>
      </div>
    </header>

    <div class="workspace">
      <aside class="sidebar" aria-label="Main navigation">
        <p class="sidebar-label">Workspace</p>
        <button :class="['nav-item', { active: selectedTab === 'sessions' }]" @click="selectedTab = 'sessions'">
          <span class="nav-icon" aria-hidden="true">▤</span> Session logs
        </button>
        <button :class="['nav-item', { active: selectedTab === 'schedules' }]" @click="selectedTab = 'schedules'">
          <span class="nav-icon" aria-hidden="true">▦</span> Schedules
        </button>
        <button v-if="user.role === 'superadmin'" :class="['nav-item', { active: selectedTab === 'users' }]" @click="selectedTab = 'users'">
          <span class="nav-icon" aria-hidden="true">♙</span> Team members
        </button>
        <div class="sidebar-note">
          <span class="sidebar-note-label">IISc · EkStep Foundation</span>
          <p>Track school sessions, coordinate schedules, and keep field teams aligned.</p>
        </div>
      </aside>

      <section class="content-area">
        <SessionsView v-if="selectedTab === 'sessions'" :user="user" />
        <SchedulesView v-else-if="selectedTab === 'schedules'" :user="user" />
        <UsersView v-else-if="selectedTab === 'users' && user.role === 'superadmin'" />
      </section>
    </div>
  </div>
</template>
