// ADMIN ONLY SERVICE - NOT USED IN USER FRONTEND
// This service is for admin user management only

/*
import { apiClient } from './api'
import type { User } from '../types'

class UserService {
  async getAllUsers(token: string): Promise<User[]> {
    return apiClient.get<User[]>('/admin/api/users', undefined, { token })
  }

  async getUserDetails(token: string, id: number): Promise<User> {
    return apiClient.get<User>(`/admin/api/users/${id}`, undefined, { token })
  }

  async createUser(token: string, userData: {
    username: string
    email: string
    password: string
    is_active?: boolean
  }): Promise<{ message: string; user: User }> {
    return apiClient.post('/admin/api/users', userData, { token })
  }

  async updateUser(token: string, id: number, userData: {
    username?: string
    email?: string
    password?: string
    is_active?: boolean
  }): Promise<{ message: string; user: User }> {
    return apiClient.put(`/admin/api/users/${id}`, userData, { token })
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
*/

// Placeholder exports to prevent import errors
export const userService = null
export default null