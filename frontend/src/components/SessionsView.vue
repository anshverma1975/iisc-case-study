<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import api from '../api'

const props = defineProps({ user: { type: Object, required: true } })
const items = ref([])
const loading = ref(true)
const busy = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const editingId = ref(null)
const showForm = ref(false)
const filters = reactive({ date_from: '', date_to: '' })
const canManage = computed(() => ['staff', 'superadmin'].includes(props.user.role))
const isAdmin = computed(() => props.user.role === 'superadmin')
const newForm = () => ({
  school: props.user.school || 'A', date: localDate(), start_time: '', end_time: '', headcount: 0, engagement: 0,
  session_type: 'normal', notes: '', feedback_sheets_collected: false, supervisor_present: false,
  technical_issue: false, issue_description: '', time_lost_minutes: null, issue_resolved: false,
  called_superadmin: false, student_feedback_1: '', student_feedback_2: '', student_feedback_3: '',
})
const form = reactive(newForm())

function localDate() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function clearMessages() {
  errorMessage.value = ''
  successMessage.value = ''
}

async function loadSessions() {
  loading.value = true
  errorMessage.value = ''
  try {
    const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value))
    const { data } = await api.get('/sessions', { params })
    items.value = data.items
  } catch (error) {
    errorMessage.value = error.response?.data?.error || 'Could not load session logs.'
  } finally {
    loading.value = false
  }
}

function openCreate() {
  clearMessages()
  editingId.value = null
  Object.assign(form, newForm())
  showForm.value = true
}

function openEdit(item) {
  clearMessages()
  editingId.value = item.id
  Object.assign(form, { ...newForm(), ...item, date: item.date, time_lost_minutes: item.time_lost_minutes ?? null })
  showForm.value = true
}

async function saveSession() {
  busy.value = true
  clearMessages()
  const payload = { ...form }
  if (payload.time_lost_minutes === '' || payload.time_lost_minutes === null) payload.time_lost_minutes = null
  try {
    if (editingId.value) await api.patch(`/sessions/${editingId.value}`, payload)
    else await api.post('/sessions', payload)
    successMessage.value = editingId.value ? 'Session log updated.' : 'Session log created.'
    showForm.value = false
    await loadSessions()
  } catch (error) {
    errorMessage.value = error.response?.data?.error || 'Could not save the session log.'
  } finally {
    busy.value = false
  }
}

async function deleteSession(item) {
  if (!window.confirm(`Delete the session log for School ${item.school} on ${item.date}?`)) return
  clearMessages()
  try {
    await api.delete(`/sessions/${item.id}`)
    successMessage.value = 'Session log deleted.'
    await loadSessions()
  } catch (error) {
    errorMessage.value = error.response?.data?.error || 'Could not delete the session log.'
  }
}

onMounted(loadSessions)
</script>

<template>
  <div class="view-heading">
    <div>
      <p class="eyebrow">Field records</p>
      <h1>Session logs</h1>
      <p class="view-description">Attendance, engagement, feedback, and notes from school sessions.</p>
    </div>
    <button v-if="canManage" class="button button-primary" @click="openCreate">＋ New session</button>
  </div>

  <div v-if="errorMessage" class="alert alert-error" role="alert">{{ errorMessage }}</div>
  <div v-if="successMessage" class="alert alert-success" role="status">{{ successMessage }}</div>

  <form class="filter-bar" @submit.prevent="loadSessions">
    <label class="field-label">From<input v-model="filters.date_from" type="date" /></label>
    <label class="field-label">To<input v-model="filters.date_to" type="date" /></label>
    <button class="button button-secondary" type="submit">Apply filters</button>
    <button class="button button-quiet" type="button" @click="filters.date_from = ''; filters.date_to = ''; loadSessions()">Clear</button>
    <span v-if="!isAdmin && user.role === 'staff'" class="scope-label">School {{ user.school }}</span>
  </form>

  <section class="panel table-panel">
    <div class="panel-heading"><div><h2>Recent sessions</h2><p>{{ items.length }} records</p></div></div>
    <div v-if="loading" class="empty-state">Loading session logs…</div>
    <div v-else-if="items.length === 0" class="empty-state">No session logs match these filters.</div>
    <div v-else class="table-scroll">
      <table>
        <thead><tr><th>Date</th><th>School</th><th>Session</th><th>Attendance</th><th>Engagement</th><th>Notes</th><th v-if="canManage">Actions</th></tr></thead>
        <tbody>
          <tr v-for="item in items" :key="item.id">
            <td class="nowrap">{{ item.date }}<small>{{ item.start_time }}–{{ item.end_time }}</small></td>
            <td>School {{ item.school }}</td>
            <td><span class="pill">{{ item.session_type }}</span></td>
            <td>{{ item.headcount }}</td>
            <td><span class="engagement-value">{{ item.engagement }}%</span></td>
            <td class="notes-cell">{{ item.notes || '—' }}</td>
            <td v-if="canManage" class="actions-cell"><button class="text-button" @click="openEdit(item)">Edit</button><button class="text-button danger-text" @click="deleteSession(item)">Delete</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>

  <div v-if="showForm" class="modal-backdrop" @click.self="showForm = false">
    <section class="modal-card" role="dialog" aria-modal="true" :aria-label="editingId ? 'Edit session log' : 'Create session log'">
      <div class="modal-heading"><div><p class="eyebrow">Field record</p><h2>{{ editingId ? 'Edit session' : 'New session' }}</h2></div><button class="icon-button" aria-label="Close" @click="showForm = false">×</button></div>
      <form class="form-stack" @submit.prevent="saveSession">
        <div class="form-row">
          <label v-if="isAdmin" class="field-label">School<select v-model="form.school" required><option v-for="school in ['A', 'B', 'C']" :key="school" :value="school">School {{ school }}</option></select></label>
          <label class="field-label">Date<input v-model="form.date" type="date" required /></label>
          <label class="field-label">Session type<select v-model="form.session_type"><option value="normal">Normal</option><option value="experiment">Experiment</option></select></label>
        </div>
        <div class="form-row form-row-times">
          <label class="field-label">Start time<input v-model="form.start_time" type="time" required /></label>
          <label class="field-label">End time<input v-model="form.end_time" type="time" required /></label>
          <label class="field-label">Headcount<input v-model.number="form.headcount" type="number" min="0" required /></label>
          <label class="field-label">Engagement (%)<input v-model.number="form.engagement" type="number" min="0" max="100" required /></label>
        </div>
        <label class="field-label">Session notes<textarea v-model="form.notes" rows="3" placeholder="What happened during the session?" /></label>
        <div class="check-grid">
          <label class="check-label"><input v-model="form.feedback_sheets_collected" type="checkbox" /> Feedback sheets collected</label>
          <label class="check-label"><input v-model="form.supervisor_present" type="checkbox" /> Supervisor present</label>
          <label class="check-label"><input v-model="form.technical_issue" type="checkbox" /> Technical issue</label>
          <template v-if="form.technical_issue">
            <label class="field-label">Issue description<input v-model="form.issue_description" /></label>
            <label class="field-label">Minutes lost<input v-model.number="form.time_lost_minutes" type="number" min="0" /></label>
            <label class="check-label"><input v-model="form.issue_resolved" type="checkbox" /> Resolved</label>
            <label class="check-label"><input v-model="form.called_superadmin" type="checkbox" /> Superadmin contacted</label>
          </template>
        </div>
        <div class="modal-actions"><button class="button button-quiet" type="button" @click="showForm = false">Cancel</button><button class="button button-primary" type="submit" :disabled="busy">{{ busy ? 'Saving…' : 'Save session' }}</button></div>
      </form>
    </section>
  </div>
</template>
