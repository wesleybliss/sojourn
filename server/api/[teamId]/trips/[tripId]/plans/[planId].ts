import { authorizePlan, createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

type PlanParams = {
    teamId: string
    tripId: string
    planId: string
}

const GET = async (_req: Request, ctx: HandlerContext<PlanParams>) => {
    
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
            return fail('Invalid plan ID', 400)
        
        const [plan] = await db.select()
            .from(schemas.plans)
            .where(and(
                eq(schemas.plans.tripId, tripId),
                eq(schemas.plans.id, planId),
            ))
        
        if (!plan)
            return fail('Plan not found', 404)
        
        return ok({ data: plan })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error fetching plan:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const PUT = async (req: Request, ctx: HandlerContext<PlanParams>) => {
    
    const authResult = await authorizePlan(ctx.auth, {
        teamId: ctx.params.teamId,
        tripId: ctx.params.tripId,
        planId: ctx.params.planId,
    })
    
    if (!authResult.ok)
        return authResult.response
    
    try {
        
        const paramsSchema = z.object({
            teamId: z.coerce.number(),
            tripId: z.coerce.number(),
            planId: z.coerce.number(),
        })
        
        const { teamId, tripId, planId } = paramsSchema.parse(ctx.params)
        
        if (!tripId || isNaN(tripId))
            return fail('Invalid trip ID', 400)
        
        if (!planId || isNaN(planId))
            return fail('Invalid plan ID', 400)
        
        const body = await req.json() as { name?: string, description?: string }
        
        const [trip] = await db.select()
            .from(schemas.plans)
            .where(and(
                eq(schemas.trips.teamId, teamId),
                eq(schemas.trips.id, tripId),
            ))
        
        if (!trip)
            return fail('Trip not found', 404)
        
        const [plan] = await db.select()
            .from(schemas.plans)
            .where(and(
                eq(schemas.plans.tripId, trip.id),
                eq(schemas.plans.id, planId),
            ))
        
        if (!plan)
            return fail('Plan not found', 404)
        
        const [updatedPlan] = await db
            .update(schemas.plans)
            .set({
                name: body.name,
                description: body.description,
            })
            .where(eq(schemas.plans.id, planId))
            .returning()
        
        if (!updatedPlan)
            return fail('Plan not found', 404)
        
        return ok(updatedPlan)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error updating plan:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const DELETE = async (_req: Request, ctx: HandlerContext<PlanParams>) => {
    
    const authResult = await authorizePlan(ctx.auth, {
        teamId: ctx.params.teamId,
        tripId: ctx.params.tripId,
        planId: ctx.params.planId,
    })
    
    if (!authResult.ok)
        return authResult.response
    
    try {
        
        const paramsSchema = z.object({
            teamId: z.coerce.number(),
            tripId: z.coerce.number(),
            planId: z.coerce.number(),
        })
        
        const { teamId, tripId, planId } = paramsSchema.parse(ctx.params)
        
        if (!tripId || isNaN(tripId))
            return fail('Invalid trip ID', 400)
        
        if (!planId || isNaN(planId))
            return fail('Invalid plan ID', 400)
        
        const [trip] = await db.select()
            .from(schemas.plans)
            .where(and(
                eq(schemas.trips.teamId, teamId),
                eq(schemas.trips.id, tripId),
            ))
        
        if (!trip)
            return fail('Trip not found', 404)
        
        const [plan] = await db.select()
            .from(schemas.plans)
            .where(and(
                eq(schemas.plans.tripId, trip.id),
                eq(schemas.plans.id, planId),
            ))
        
        if (!plan)
            return fail('Plan not found', 404)
        
        const [deletedPlan] = await db
            .delete(schemas.plans)
            .where(eq(schemas.plans.id, planId))
            .returning()
        
        if (!deletedPlan)
            return fail('Plan not found', 404)
        
        return ok({ message: 'Plan deleted successfully' })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error deleting plan:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler<PlanParams>({ GET, PUT, DELETE })
