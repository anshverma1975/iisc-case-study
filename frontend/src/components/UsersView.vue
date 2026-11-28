<script setup>
import { onMounted, reactive, ref } from 'vue'
import api from '../api'

const users = ref([])
const loading = ref(true)
const busy = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const showForm = ref(false)
const editingId = ref(null)
const form = reactive({ username: '', email: '', name: '', password: '', role: 'staff', school: 'A', active: true })

function resetForm() {
  Object.assign(form, { username: '', email: '', name: '', password: '', role: 'staff', school: 'A', active: true })
}

async function loadUsers() {
  loading.value = true
  errorMessage.value = ''
  try {
    const { data } = await api.get('/users')
    users.value = data.items
  } catch (error) {
    errorMessage.value = error.response?.data?.error || 'Could not load team members.'
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editingId.value = null
  resetForm()
  errorMessage.value = ''
  showForm.value = true
}

function openEdit(user) {
  editingId.value = user.id
  Object.assign(form, { ...user, password: '', school: user.school || 'A' })
  errorMessage.value = ''
  showForm.value = true
}

async function saveUser() {
  busy.value = true
  errorMessage.value = ''
  successMessage.value = ''
  const payload = { ...form }
  try {
    if (editingId.value) {
      if (!payload.password) delete payload.password
      await api.patch(`/users/${editingId.value}`, payload)
      successMessage.value = 'Team member updated.'
    } else {
      await api.post('/users', payload)
      successMessage.value = 'Team member created.'
    }
    showForm.value = false
    await loadUsers()
  } catch (error) {
    errorMessage.value = error.response?.data?.error || 'Could not save this team member.'
  } finally {
    busy.value = false
  }
}

async function toggleActive(user) {
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await api.patch(`/users/${user.id}`, { active: !user.active })
    successMessage.value = user.active ? 'Account deactivated.' : 'Account activated.'
    await loadUsers()
  } catch (error) {
    errorMessage.value = error.response?.data?.error || 'Could not change account status.'
  }
}

async function deleteUser(user) {
  if (!window.confirm(`Delete ${user.name}'s account? Accounts with activity history must be deactivated instead.`)) return
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await api.delete(`/users/${user.id}`)
    successMessage.value = 'Team member deleted.'
    await loadUsers()
  } catch (error) {
    errorMessage.value = error.response?.data?.error || 'Could not delete this team member.'
  }
}

onMounted(loadUsers)
</script>

<template>
  <div class="view-heading">
    <div><p class="eyebrow">Administration</p><h1>Team members</h1><p class="view-description">Manage staff and researcher access to EduTracker.</p></div>
    <button class="button button-primary" @click="openCreate">＋ Add member</button>
  </div>
  <div v-if="errorMessage" class="alert alert-error" role="alert">{{ errorMessage }}</div>
  <div v-if="successMessage" class="alert alert-success" role="status">{{ successMessage }}</div>
  <section class="panel table-panel">
    <div class="panel-heading"><div><h2>Accounts</h2><p>{{ users.length }} members</p></div></div>
    <div v-if="loading" class="empty-state">Loading team members…</div>
    <div v-else-if="users.length === 0" class="empty-state">No team members found.</div>
    <div v-else class="table-scroll">
      <table>
        <thead><tr><th>Name</th><th>Username</th><th>Email</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>
          <tr v-for="user in users" :key="user.id">
            <td><strong>{{ user.name }}</strong></td><td>{{ user.username }}</td><td>{{ user.email }}</td>
            <td>{{ user.role }}<small v-if="user.school">School {{ user.school }}</small></td>
            <td><span :class="['status-pill', user.active ? 'status-accepted' : 'status-rejected']">{{ user.active ? 'active' : 'inactive' }}</span></td>
            <td class="actions-cell"><button class="text-button" @click="openEdit(user)">Edit</button><button class="text-button" @click="toggleActive(user)">{{ user.active ? 'Deactivate' : 'Activate' }}</button><button class="text-button danger-text" @click="deleteUser(user)">Delete</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>

  <div v-if="showForm" class="modal-backdrop" @click.self="showForm = false">
    <section class="modal-card" role="dialog" aria-modal="true" :aria-label="editingId ? 'Edit team member' : 'Add team member'">
      <div class="modal-heading"><div><p class="eyebrow">Account access</p><h2>{{ editingId ? 'Edit team member' : 'Add team member' }}</h2></div><button class="icon-button" aria-label="Close" @click="showForm = false">×</button></div>
      <form class="form-stack" @submit.prevent="saveUser">
        <label class="field-label">Full name<input v-model.trim="form.name" required /></label>
        <div class="form-row"><label class="field-label">Username<input v-model.trim="form.username" required /></label><label class="field-label">Email<input v-model.trim="form.email" type="email" required /></label></div>
        <div class="form-row">
          <label class="field-label">Role<select v-model="form.role"><option value="staff">Staff</option><option value="researcher">Researcher</option></select></label>
          <label v-if="form.role === 'staff'" class="field-label">School<select v-model="form.school"><option v-for="school in ['A', 'B', 'C']" :key="school" :value="school">School {{ school }}</option></select></label>
        </div>
        <label class="field-label">{{ editingId ? 'New password (optional)' : 'Password' }}<input v-model="form.password" type="password" :required="!editingId" minlength="10" autocomplete="new-password" /></label>
        <label v-if="editingId" class="check-label"><input v-model="form.active" type="checkbox" /> Account active</label>
        <div class="modal-actions"><button class="button button-quiet" type="button" @click="showForm = false">Cancel</button><button class="button button-primary" type="submit" :disabled="busy">{{ busy ? 'Saving…' : 'Save member' }}</button></div>
      </form>
    </section>
  </div>
</template>
