import { authorizePlan, createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'
import { omit } from '@repo/shared/utils'
import { eq } from 'drizzle-orm'
import { nanoid } from 'nanoid'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

type CloneParams = {
    teamId: string
    tripId: string
    planId: string
}

const POST = async (_req: Request, ctx: HandlerContext<CloneParams>) => {
    
    const authResult = await authorizePlan(ctx.auth, {
        teamId: ctx.params.teamId,
        tripId: ctx.params.tripId,
        planId: ctx.params.planId,
    })
    
    if (!authResult.ok)
        return authResult.response
    
    try {
        
        const paramsSchema = z.object({
            tripId: z.coerce.number(),
            planId: z.coerce.number(),
        })
        
        const { tripId, planId } = paramsSchema.parse(ctx.params)
        
        if (!planId)
            return fail(`Invalid plan ID: "${planId}"`, 400)
        
        const [plan] = await db.select()
            .from(schemas.plans)
            .where(eq(schemas.plans.id, planId))
        
        if (!plan)
            return fail('Plan not found', 404)
        
        const result = await db.transaction(async tx => {
            
            const [clonedPlan] = await tx
                .insert(schemas.plans)
                .values({
                    tripId: tripId,
                    name: `${plan.name}-${nanoid()}`,
                    description: plan.description,
                })
                .returning()
            
            const segments = await db.select()
                .from(schemas.segments)
                .where(eq(schemas.segments.planId, planId))
            
            const segmentInserts = segments.map(it => tx
                .insert(schemas.segments)
                .values({
                    ...omit(it, ['id', 'planId'] as const),
                    planId: clonedPlan.id,
                }))
            
            await Promise.all(segmentInserts)
            
            return clonedPlan
            
        })
        
        return ok(result)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error cloning plan:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler<CloneParams>({ POST })
