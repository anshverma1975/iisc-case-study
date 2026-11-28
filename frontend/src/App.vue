<script setup>
import { onMounted, ref } from 'vue'
import api from './api'

const apiStatus = ref('Checking the Flask API…')
const apiReady = ref(false)

onMounted(async () => {
  try {
    const { data } = await api.get('/health')
    apiStatus.value = `${data.service} is connected`
    apiReady.value = true
  } catch {
    apiStatus.value = 'API unavailable. Start the Flask server and refresh.'
  }
})
</script>

<template>
  <main class="page-shell">
    <section class="welcome-card" aria-labelledby="page-title">
      <p class="eyebrow">IISc · EkStep Foundation</p>
      <h1 id="page-title">EduTracker</h1>
      <p class="intro">
        A shared workspace for planning school sessions and recording what happens in each one.
      </p>
      <div class="status" :class="{ ready: apiReady }" role="status" aria-live="polite">
        <span class="status-dot" aria-hidden="true"></span>
        {{ apiStatus }}
      </div>
      <p class="setup-note">The Vue interface is ready. Sign-in and session workflows are added in the next runs.</p>
    </section>
  </main>
</template>
