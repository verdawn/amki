import React from 'react'

interface UserStatusCounts {
  total: number
  active: number
  recent: number
}

interface UserFiltersProps {
  searchQuery: string
  onSearchChange: (query: string) => void
  statusFilter: string
  onStatusFilterChange: (status: string) => void
  statusCounts: UserStatusCounts
  totalUsers: number
  onCreateUser: () => void
}

const UserFilters: React.FC<UserFiltersProps> = ({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  statusCounts,
  totalUsers,
  onCreateUser,
}) => {
  const filterOptions = [
    { value: '', label: '전체', count: statusCounts.total },
    { value: 'active', label: '활성 사용자', count: statusCounts.active },
    { value: 'recent', label: '최근 가입', count: statusCounts.recent },
  ]

  return (
    <div className="bg-white p-4 lg:p-6 rounded-lg shadow space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium text-gray-900">
          사용자 관리 ({totalUsers}명)
        </h3>
        <div className="flex items-center space-x-3">
          <div className="text-sm text-gray-500">
            총 {statusCounts.total}명의 사용자
          </div>
          <button
            onClick={onCreateUser}
            className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-lg text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-colors"
          >
            <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
            </svg>
            새 사용자
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <svg 
            className="h-5 w-5 text-gray-400" 
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              strokeWidth="2" 
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" 
            />
          </svg>
        </div>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="사용자명, 이메일로 검색..."
          className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg 
                     focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 
                     text-sm placeholder-gray-500"
        />
      </div>

      {/* Status Filters */}
      <div className="flex flex-wrap gap-2">
        {filterOptions.map((option) => {
          const isActive = statusFilter === option.value
          return (
            <button
              key={option.value}
              onClick={() => onStatusFilterChange(option.value)}
              className={`
                inline-flex items-center px-3 py-2 rounded-lg text-sm font-medium
                transition-all duration-200 border
                ${isActive
                  ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                  : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                }
              `}
            >
              {option.label}
              <span 
                className={`
                  ml-2 px-2 py-0.5 rounded-full text-xs font-semibold
                  ${isActive
                    ? 'bg-indigo-200 text-indigo-800'
                    : 'bg-gray-200 text-gray-600'
                  }
                `}
              >
                {option.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Date Range Filter (Optional) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            가입일 시작
          </label>
          <input
            type="date"
            className="block w-full px-3 py-2 border border-gray-300 rounded-lg 
                       focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            가입일 종료
          </label>
          <input
            type="date"
            className="block w-full px-3 py-2 border border-gray-300 rounded-lg 
                       focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm"
          />
        </div>
      </div>
    </div>
  )
}

export default UserFilters