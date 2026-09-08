import { createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db'
import plansRepo from '@repo/shared/db/repos/plans'
import segmentsRepo from '@repo/shared/db/repos/segments'
import tripsRepo from '@repo/shared/db/repos/trips'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'
import { getRandomUnsplashImageUrl } from '@repo/shared/utils'
import dayjs from 'dayjs'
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

const getTripsQuerySchema = z.object({
    withCounts: z.coerce.boolean().default(false),
    withDetails: z.coerce.boolean().default(false),
})

const createTripBodySchema = z.object({
    teamId: z.coerce.number(),
    name: z.coerce.string(),
    description: z.coerce.string().optional(),
    coverImageUrl: z.coerce.string().optional(),
})

const GET = async (req: Request, ctx: HandlerContext<CollectionParams>) => {
    
    const { teamId } = collectionParamsSchema.parse(ctx.params)
    const query = Object.fromEntries(new URL(req.url, 'http://localhost').searchParams)
    const { withCounts, withDetails } = getTripsQuerySchema.parse(query)
    
    if (withCounts && withDetails) {
        const trips = await tripsRepo.findAllByUserIdWithDetailsAndSegmentCount(
            ctx.auth.userId,
            teamId,
            plansRepo,
        )
        return ok(trips)
    }
    
    if (withDetails) {
        const trips = await tripsRepo.findAllByUserIdWithDetails(
            ctx.auth.userId,
            teamId,
            plansRepo,
        )
        return ok(trips)
    }
    
    if (withCounts) {
        const trips = await tripsRepo.findAllByUserIdWithSegmentCount(
            ctx.auth.userId,
            teamId,
            segmentsRepo,
        )
        return ok(trips)
    }
    
    const trips = await tripsRepo.findAllByUserId(ctx.auth.userId, teamId)
    
    return ok(trips)
    
}

const POST = async (req: Request) => {
    
    try {
        
        const {
            teamId,
            name,
            description,
            coverImageUrl: manualCoverImageUrl,
        } = createTripBodySchema.parse(await req.json())
        
        const coverImageUrl = manualCoverImageUrl
            ?? await getRandomUnsplashImageUrl(name)
        
        const result = await db.transaction(async tx => {
            
            const [createdTrip] = await tx
                .insert(schemas.trips)
                .values({
                    teamId: teamId,
                    name,
                    description,
                    coverImageUrl,
                })
                .returning()
            
            const [createdPlan] = await tx
                .insert(schemas.plans)
                .values({
                    tripId: createdTrip.id,
                    name: `Primary ${dayjs().format('YYYY')}`,
                })
                .returning()
            
            return {
                ...createdTrip,
                plans: [createdPlan],
            }
            
        })
        
        return ok(result)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error creating trip:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler<CollectionParams>({ GET, POST })
