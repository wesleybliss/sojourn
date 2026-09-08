import { createProtectedRouteHandler, fail, ok } from '@api/lib/server.utils'
import geonamesCitiesRepo from '@repo/shared/db/repos/geonamesCities'
import HttpError from '@repo/shared/errors/HttpError'
import { citySchemas } from '@repo/shared/schemas/zod'

export const config = {
    runtime: 'nodejs',
}

const GET = async (req: Request) => {
    
    try {
        
        const query = Object.fromEntries(new URL(req.url).searchParams.entries())
        
        const {
            query: searchQuery,
            minimumPopulation,
            countryCode,
        } = citySchemas.searchQuerySchema.parse(query)
        
        const results = await geonamesCitiesRepo.searchCitiesGIN(
            searchQuery,
            minimumPopulation,
            countryCode,
        )
        
        return ok(results)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error searching cities:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler({ GET })
