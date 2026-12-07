export interface LoginCredentials { email: string; password: string }
export interface LoginTaskReminder {
  username: string
  pendingTaskCount: number
  totalAssignedTasks: number
  title: string
  message: string
}
export interface AuthTokens {
  accessToken: string
  refreshToken: string
  taskReminder?: LoginTaskReminder | null
}
export interface ChangePasswordData { currentPassword: string; newPassword: string; confirmPassword: string }
