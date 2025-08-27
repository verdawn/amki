import React from 'react'

interface BadgeProps {
  variant?: 'default' | 'success' | 'warning' | 'danger' | 'info'
  size?: 'sm' | 'md' | 'lg'
  children: React.ReactNode
  onClick?: () => void
  className?: string
}

const Badge: React.FC<BadgeProps> = ({
  variant = 'default',
  size = 'md',
  children,
  onClick,
  className = '',
}) => {
  const baseClasses = 'inline-flex items-center font-medium rounded transition-colors'
  
  const variantClasses = {
    default: 'bg-gray-100 text-gray-800 hover:bg-gray-150',
    success: 'bg-green-100 text-green-800 hover:bg-green-150',
    warning: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-150',
    danger: 'bg-red-100 text-red-800 hover:bg-red-150',
    info: 'bg-blue-100 text-blue-800 hover:bg-blue-150',
  }

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2 py-1 text-xs',
    lg: 'px-3 py-1.5 text-sm',
  }

  const clickableClasses = onClick ? 'cursor-pointer' : ''

  return (
    <span
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${clickableClasses} ${className}`}
      onClick={onClick}
    >
      {children}
    </span>
  )
}

export default Badge