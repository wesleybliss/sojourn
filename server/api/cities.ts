import { createProtectedRouteHandler, fail, ok } from '@api/lib/server.utils'
import geonamesCitiesRepo from '@repo/shared/db/repos/geonamesCities'
import HttpError from '@repo/shared/errors/HttpError'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

const querySchema = z.object({
    offset: z.coerce.number(),
    limit: z.coerce.number(),
})

const GET = async (req: Request) => {
    
    try {
        
        const query = Object.fromEntries(new URL(req.url).searchParams.entries())
        
        const { offset, limit } = querySchema.parse(query)
        
        const total = await geonamesCitiesRepo.count()
        
        const cities = await geonamesCitiesRepo.findAll({
            offset,
            limit,
            orderBy: geonamesCitiesRepo.schema.asciiName,
            orderDirection: 'asc',
        })
        
        return ok({
            total,
            cities,
        })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error getting cities:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler({ GET })
