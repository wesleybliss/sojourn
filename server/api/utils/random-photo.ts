import { createProtectedRouteHandler, fail, ok } from '@api/lib/server.utils'
import HttpError from '@repo/shared/errors/HttpError'
import { getRandomUnsplashImageUrl } from '@repo/shared/utils'

export const config = {
    runtime: 'nodejs',
}

const POST = async (req: Request) => {
    
    let topic: string | undefined
    
    try {
        
        const body = await req.json() as { topic: string }
        
        topic = body.topic
        
        const url = await getRandomUnsplashImageUrl(topic)
        
        return ok({ data: url })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError) {
            console.error('server/api/utils/random-photo', e.message, e.status)
            return fail(e.message, e.status)
        }
        
        console.error(`Error getting random photo with topic ${topic}:`, e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler({ POST })
