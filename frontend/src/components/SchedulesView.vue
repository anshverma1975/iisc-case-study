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
const filterStatus = ref('')
const canCreate = computed(() => ['staff', 'superadmin'].includes(props.user.role))
const isAdmin = computed(() => props.user.role === 'superadmin')
const form = reactive({ school: props.user.school || 'A', proposed_date: '', start_time: '', end_time: '', session_type: 'normal', topic: '', status: 'pending' })

function clearMessages() {
  errorMessage.value = ''
  successMessage.value = ''
}

async function loadSchedules() {
  loading.value = true
  errorMessage.value = ''
  try {
    const params = filterStatus.value ? { status: filterStatus.value } : {}
    const { data } = await api.get('/schedules', { params })
    items.value = data.items
  } catch (error) {
    errorMessage.value = error.response?.data?.error || 'Could not load schedule proposals.'
  } finally {
    loading.value = false
  }
}

function mayEdit(item) {
  return isAdmin.value || (props.user.role === 'staff' && item.proposed_by === props.user.id && item.status === 'pending')
}

function openCreate() {
  clearMessages()
  editingId.value = null
  Object.assign(form, { school: props.user.school || 'A', proposed_date: '', start_time: '', end_time: '', session_type: 'normal', topic: '', status: 'pending' })
  showForm.value = true
}

function openEdit(item) {
  clearMessages()
  editingId.value = item.id
  Object.assign(form, { ...item })
  showForm.value = true
}

async function saveSchedule() {
  busy.value = true
  clearMessages()
  const payload = { ...form }
  try {
    if (editingId.value) await api.patch(`/schedules/${editingId.value}`, payload)
    else await api.post('/schedules', payload)
    successMessage.value = editingId.value ? 'Schedule proposal updated.' : 'Schedule proposal created.'
    showForm.value = false
    await loadSchedules()
  } catch (error) {
    errorMessage.value = error.response?.data?.error || 'Could not save the schedule proposal.'
  } finally {
    busy.value = false
  }
}

async function updateStatus(item, status) {
  clearMessages()
  try {
    await api.patch(`/schedules/${item.id}`, { status })
    successMessage.value = `Proposal ${status}.`
    await loadSchedules()
  } catch (error) {
    errorMessage.value = error.response?.data?.error || 'Could not update the proposal status.'
  }
}

async function deleteSchedule(item) {
  if (!window.confirm(`Delete the proposal for School ${item.school} on ${item.proposed_date}?`)) return
  clearMessages()
  try {
    await api.delete(`/schedules/${item.id}`)
    successMessage.value = 'Schedule proposal deleted.'
    await loadSchedules()
  } catch (error) {
    errorMessage.value = error.response?.data?.error || 'Could not delete the proposal.'
  }
}

onMounted(loadSchedules)
</script>

<template>
  <div class="view-heading">
    <div>
      <p class="eyebrow">Planning</p>
      <h1>Schedules</h1>
      <p class="view-description">Coordinate proposed sessions and track their approval status.</p>
    </div>
    <button v-if="canCreate" class="button button-primary" @click="openCreate">＋ Propose a session</button>
  </div>

  <div v-if="errorMessage" class="alert alert-error" role="alert">{{ errorMessage }}</div>
  <div v-if="successMessage" class="alert alert-success" role="status">{{ successMessage }}</div>

  <div class="filter-bar">
    <label class="field-label">Status
      <select v-model="filterStatus" @change="loadSchedules"><option value="">All statuses</option><option value="pending">Pending</option><option value="accepted">Accepted</option><option value="rejected">Rejected</option><option value="cancelled">Cancelled</option></select>
    </label>
    <span v-if="user.role === 'staff'" class="scope-label">School {{ user.school }}</span>
  </div>

  <section class="panel schedule-list">
    <div v-if="loading" class="empty-state">Loading schedule proposals…</div>
    <div v-else-if="items.length === 0" class="empty-state">No schedule proposals found.</div>
    <template v-else>
      <article v-for="item in items" :key="item.id" class="schedule-card">
        <div class="schedule-date"><span>{{ item.proposed_date }}</span><strong>{{ item.start_time }}–{{ item.end_time }}</strong></div>
        <div class="schedule-main">
          <div class="schedule-title-row"><h2>{{ item.topic || 'School session' }}</h2><span :class="['status-pill', `status-${item.status}`]">{{ item.status }}</span></div>
          <p>School {{ item.school }} <span class="separator">·</span> {{ item.session_type }} session</p>
        </div>
        <div class="schedule-actions">
          <button v-if="mayEdit(item)" class="text-button" @click="openEdit(item)">Edit</button>
          <template v-if="isAdmin && item.status === 'pending'">
            <button class="text-button positive-text" @click="updateStatus(item, 'accepted')">Accept</button>
            <button class="text-button danger-text" @click="updateStatus(item, 'rejected')">Reject</button>
          </template>
          <button v-if="mayEdit(item)" class="text-button danger-text" @click="deleteSchedule(item)">Delete</button>
        </div>
      </article>
    </template>
  </section>

  <div v-if="showForm" class="modal-backdrop" @click.self="showForm = false">
    <section class="modal-card" role="dialog" aria-modal="true" :aria-label="editingId ? 'Edit schedule proposal' : 'Propose a session'">
      <div class="modal-heading"><div><p class="eyebrow">Session planning</p><h2>{{ editingId ? 'Edit proposal' : 'Propose a session' }}</h2></div><button class="icon-button" aria-label="Close" @click="showForm = false">×</button></div>
      <form class="form-stack" @submit.prevent="saveSchedule">
        <div class="form-row">
          <label v-if="isAdmin" class="field-label">School<select v-model="form.school" required><option v-for="school in ['A', 'B', 'C']" :key="school" :value="school">School {{ school }}</option></select></label>
          <label class="field-label">Date<input v-model="form.proposed_date" type="date" required /></label>
          <label class="field-label">Session type<select v-model="form.session_type"><option value="normal">Normal</option><option value="experiment">Experiment</option></select></label>
        </div>
        <div class="form-row">
          <label class="field-label">Start time<input v-model="form.start_time" type="time" required /></label>
          <label class="field-label">End time<input v-model="form.end_time" type="time" required /></label>
        </div>
        <label class="field-label">Topic or notes<input v-model="form.topic" maxlength="200" placeholder="e.g. Reading fluency session" /></label>
        <label v-if="isAdmin && editingId" class="field-label">Status<select v-model="form.status"><option value="pending">Pending</option><option value="accepted">Accepted</option><option value="rejected">Rejected</option><option value="cancelled">Cancelled</option></select></label>
        <div class="modal-actions"><button class="button button-quiet" type="button" @click="showForm = false">Cancel</button><button class="button button-primary" type="submit" :disabled="busy">{{ busy ? 'Saving…' : 'Save proposal' }}</button></div>
      </form>
    </section>
  </div>
</template>
