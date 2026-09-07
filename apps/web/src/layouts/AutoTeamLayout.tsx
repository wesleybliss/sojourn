import { Outlet } from 'react-router'

import { Spinner } from '@/components/ui/spinner'
import useRequireTeam from '@/hooks/useRequireTeam'

const AutoTeamLayout = () => {
    
    const { error, currentTeamId } = useRequireTeam()
    
    if (error) return (
        <div>Error: {error.message}</div>
    )
    
    if (!currentTeamId) return (
        <div className="flex flex-col justify-center items-center w-full h-screen">
            <div className="mx-auto">
                <Spinner />
            </div>
        </div>
    )
    
    return <Outlet />
    
}

export default AutoTeamLayout
