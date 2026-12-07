import { apiRequest, broadcastAuthExpired, getCurrentTokenSubject, tokenStore } from '../../../services/apiClient'
import { endpoints } from '../../../services/endpoints'
import type { AuthTokens, LoginCredentials, ChangePasswordData, LoginTaskReminder } from '../models/auth.model'

const LOGIN_REMINDER_KEY = 'login_task_reminder'

export const loginTaskReminderStore = {
  get(): LoginTaskReminder | null {
    try {
      const raw = sessionStorage.getItem(LOGIN_REMINDER_KEY)
      return raw ? (JSON.parse(raw) as LoginTaskReminder) : null
    } catch {
      return null
    }
  },
  save(reminder: LoginTaskReminder | null | undefined) {
    try {
      if (!reminder) {
        sessionStorage.removeItem(LOGIN_REMINDER_KEY)
        return
      }
      sessionStorage.setItem(LOGIN_REMINDER_KEY, JSON.stringify(reminder))
    } catch {
      // Ignore storage errors in restricted contexts
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(LOGIN_REMINDER_KEY)
    } catch {
      // Ignore storage errors
    }
  },
}

export async function login(credentials: LoginCredentials) {
  const tokens = await apiRequest<AuthTokens>(endpoints.login, { method: 'POST', body: JSON.stringify(credentials) })
  tokenStore.save(tokens.accessToken, tokens.refreshToken)
  loginTaskReminderStore.save(tokens.taskReminder)
}

export async function logout() {
  const refreshToken = tokenStore.refresh()
  try { if (refreshToken) await apiRequest<void>(endpoints.logout, { method: 'POST', body: JSON.stringify({ refreshToken }) }, false) }
  finally {
    tokenStore.clear()
    loginTaskReminderStore.clear()
    broadcastAuthExpired('logout')
  }
}

export async function changePassword(passwordData: ChangePasswordData) {
  await apiRequest<void>(endpoints.changePassword, { method: 'POST', body: JSON.stringify(passwordData) })
}

export async function logoutAll() {
  const subject = getCurrentTokenSubject()
  await apiRequest<void>(endpoints.logoutAll, { method: 'POST' })
  tokenStore.clear()
  loginTaskReminderStore.clear()
  broadcastAuthExpired('logout-all', subject)
}
