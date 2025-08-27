// Central export for all services
export { apiClient } from './api'
export { authService } from './authService'
export { wordService } from './wordService'
export { deckService } from './deckService'
export { userService } from './userService'

// Export service classes for custom instances
export { default as ApiClient } from './api'
export { default as AuthService } from './authService'
export { default as WordService } from './wordService'
export { default as DeckService } from './deckService'
export { default as UserService } from './userService'