import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('edutracker_token')
  if (token) config.headers['Authentication-Token'] = token
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || ''
    if (error.response?.status === 401 && !url.endsWith('/auth/login') && !url.endsWith('/auth/register')) {
      sessionStorage.removeItem('edutracker_token')
      window.dispatchEvent(new Event('edutracker:unauthorized'))
    }
    return Promise.reject(error)
  },
)

export default api
