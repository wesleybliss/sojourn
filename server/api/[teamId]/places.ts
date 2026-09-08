import { createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import placesRepo from '@repo/shared/db/repos/places'
import HttpError from '@repo/shared/errors/HttpError'
import { getRandomUnsplashImageUrl } from '@repo/shared/utils'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

type CollectionParams = {
    teamId: string
}

const collectionParamsSchema = z.object({
    teamId: z.coerce.number(),
})

const createPlaceBodySchema = z.object({
    geonamesCityId: z.coerce.number(),
    name: z.coerce.string(),
    focus: z.coerce.string(),
    isBookmarked: z.coerce.boolean(),
})

const deletePlacesBodySchema = z.object({
    placeIds: z.array(z.coerce.number()),
})

const GET = async (_req: Request, ctx: HandlerContext<CollectionParams>) => {
    
    try {
        
        const { teamId } = collectionParamsSchema.parse(ctx.params)
        
        const places = await placesRepo.findAllByTeamId(teamId)
        
        return ok(places)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error getting places:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const POST = async (req: Request, ctx: HandlerContext<CollectionParams>) => {
    
    try {
        
        // NOTE: fixed during the Nitro migration — the Express original read
        // req.auth.teamId here, which the places router never set, so every
        // create threw. teamId comes from the URL.
        const { teamId } = collectionParamsSchema.parse(ctx.params)
        
        const {
            geonamesCityId,
            name,
            focus,
            isBookmarked = false,
        } = createPlaceBodySchema.parse(await req.json())
        
        if (!name?.length)
            return fail('Param "name" required', 422)
        
        const coverImageUrl = await getRandomUnsplashImageUrl(name)
        
        const newPlace = await placesRepo.create({
            teamId,
            geonamesCityId,
            name,
            coverImageUrl,
            focus,
            isBookmarked,
        })
        
        return ok(newPlace)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error getting place:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const DELETE = async (req: Request) => {
    
    try {
        
        const { placeIds } = deletePlacesBodySchema.parse(await req.json())
        
        await placesRepo.deleteByIds(placeIds)
        
        return ok({ message: 'Places deleted successfully' })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error deleting places:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler<CollectionParams>({ GET, POST, DELETE })
