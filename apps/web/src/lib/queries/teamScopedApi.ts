import { fetchJSON, fetchWithAuth, withBaseUrl } from '@repo/shared/utils/api'
import { ID } from '@shared/types/data.types'

import * as store from '@/store'

export const getCurrentTeamId = (): ID | null => store.currentTeamId.getValue()

export const getCurrentTeamIdOrThrow = (): ID => {
    
    const teamId = getCurrentTeamId()
    
    if (!teamId)
        throw new Error('Current team ID is required')
    
    return teamId
    
}

export const buildTeamScopedPath = (path: string): string => {
    
    const teamId = getCurrentTeamIdOrThrow()
    const normalizedPath = path.startsWith('/') ? path.slice(1) : path
    
    return `${teamId}/${normalizedPath}`
    
}

export const fetchTeamJSON = <T>(
    path: string,
    options: RequestInit = {},
) => fetchJSON<T>(buildTeamScopedPath(path), options)

export const fetchTeamAuth = (
    path: string,
    options: RequestInit = {},
) => fetchWithAuth(withBaseUrl(`/api/${buildTeamScopedPath(path)}`), options)
