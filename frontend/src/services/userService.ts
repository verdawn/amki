import { apiClient } from './api'
import type { User } from '../types'

class UserService {
  async getAllUsers(token: string): Promise<User[]> {
    return apiClient.get<User[]>('/admin/api/users', undefined, { token })
  }

  async getUserDetails(token: string, id: number): Promise<User> {
    return apiClient.get<User>(`/admin/api/users/${id}`, undefined, { token })
  }

  async deleteUser(token: string, id: number): Promise<{ message: string }> {
    return apiClient.delete(`/admin/api/users/${id}`, { token })
  }

  async getStudyStats(token: string): Promise<{
    total_words: number
    words_due: number
    words_learned: number
    average_maturity: number
  }> {
    return apiClient.get('/api/study/stats', undefined, { token })
  }
}

export const userService = new UserService()
export default UserService