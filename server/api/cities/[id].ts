import { createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import geonamesCitiesRepo from '@repo/shared/db/repos/geonamesCities'
import HttpError from '@repo/shared/errors/HttpError'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

type CityParams = {
    id: string
}

const paramsSchema = z.object({
    id: z.coerce.number(),
})

const GET = async (_req: Request, ctx: HandlerContext<CityParams>) => {
    
    try {
        
        const { id } = paramsSchema.parse(ctx.params)
        
        const city = await geonamesCitiesRepo.findOneById(id)
        
        return ok(city)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error getting city:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler<CityParams>({ GET })
