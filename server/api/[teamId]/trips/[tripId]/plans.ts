import { authorizeTrip, createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db'
import plansRepo from '@repo/shared/db/repos/plans'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

type CollectionParams = {
    teamId: string
    tripId: string
}

const GET = async (_req: Request, ctx: HandlerContext<CollectionParams>) => {
    
    const authResult = await authorizeTrip(ctx.auth, {
        teamId: ctx.params.teamId,
        tripId: ctx.params.tripId,
    })
    
    if (!authResult.ok)
        return authResult.response
    
    try {
        
        const plans = await plansRepo.findAll()
        
        return ok(plans)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error getting plans:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const POST = async (req: Request, ctx: HandlerContext<CollectionParams>) => {
    
    const authResult = await authorizeTrip(ctx.auth, {
        teamId: ctx.params.teamId,
        tripId: ctx.params.tripId,
    })
    
    if (!authResult.ok)
        return authResult.response
    
    try {
        
        const paramsSchema = z.object({
            tripId: z.coerce.number(),
        })
        
        const bodySchema = z.object({
            name: z.coerce.string(),
            description: z.coerce.string().optional(),
        })
        
        const { tripId } = paramsSchema.parse(ctx.params)
        
        const {
            name,
            description,
        } = bodySchema.parse(await req.json())
        
        const [createdPlan] = await db
            .insert(schemas.plans)
            .values({
                tripId,
                name,
                description,
            })
            .returning()
        
        return ok(createdPlan)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error creating plan:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler<CollectionParams>({ GET, POST })
