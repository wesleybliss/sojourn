import { useSubscribe } from '@forminator/react-wire'
import { EVENTS } from '@repo/shared/constants'
import { useCallback } from 'react'

import { eventBus as storeEventBus } from '@/lib/eventBus'

const useEventSubscription = (
    eventName: string,
    callback: (data: unknown | null) => unknown | Promise<unknown>,
    dependencies: never[] = [],
) => {
    
    if (!EVENTS.includes(eventName))
        throw new Error(`Invalid event "${eventName}"; must be one of ${EVENTS}`)
    
    return useSubscribe(storeEventBus, useCallback(async payload => {
        
        if (!payload) return
        
        if (payload.name === eventName) {
            
            const result = callback(payload.data)
            
            if (result instanceof Promise)
                await result
            
        }
        
        // Spread deps are intentional for event-specific subscriptions.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [callback, eventName, ...dependencies]))
    
}

export default useEventSubscription
