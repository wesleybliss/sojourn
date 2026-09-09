import { authorizeTrip, createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db'
import plansRepo from '@repo/shared/db/repos/plans'
import tripsRepo from '@repo/shared/db/repos/trips'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

type TripParams = {
    teamId: string
    tripId: string
}

const tripParamsSchema = z.object({
    teamId: z.coerce.number(),
    tripId: z.coerce.number(),
})

const updateTripParamsSchema = z.object({
    tripId: z.coerce.number(),
})

const getTripQuerySchema = z.object({
    withDetails: z.coerce.boolean().default(false),
})

const updateTripBodySchema = z.object({
    name: z.coerce.string().optional(),
    description: z.coerce.string().optional(),
    coverImageUrl: z.coerce.string().optional(),
})

const GET = async (req: Request, ctx: HandlerContext<TripParams>) => {
    
    const authz = await authorizeTrip(ctx.auth, { teamId: ctx.params.teamId, tripId: ctx.params.tripId })
    
    if (!authz.ok)
        return authz.response
    
    const { teamId, tripId } = tripParamsSchema.parse(ctx.params)
    const query = Object.fromEntries(new URL(req.url, 'http://localhost').searchParams)
    const { withDetails } = getTripQuerySchema.parse(query)
    
    const trip = withDetails
        ? await tripsRepo.findOneWithDetails(tripId, teamId, plansRepo)
        : await tripsRepo.findOneById(tripId)
    
    return ok(trip)
    
}

const PUT = async (req: Request, ctx: HandlerContext<TripParams>) => {
    
    try {
        
        const authz = await authorizeTrip(ctx.auth, { teamId: ctx.params.teamId, tripId: ctx.params.tripId })
        
        if (!authz.ok)
            return authz.response
        
        const { tripId } = updateTripParamsSchema.parse(ctx.params)
        
        const body = (await req.json().catch(() => ({}))) as Record<string, unknown>
        
        if (!Object.keys(body).length)
            throw new Error('No data provided')
        
        const {
            name,
            description,
            coverImageUrl,
        } = updateTripBodySchema.parse(body)
        
        const [trip] = await db.select()
            .from(schemas.trips)
            .where(eq(schemas.trips.id, tripId))
        
        if (!trip)
            return fail('Trip not found', 404)
        
        const [updatedTrip] = await db
            .update(schemas.trips)
            .set({
                name,
                description,
                coverImageUrl,
            })
            .where(eq(schemas.trips.id, tripId))
            .returning()
        
        if (!updatedTrip)
            return fail('Trip not found', 404)
        
        return ok(updatedTrip)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error updating trip:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const DELETE = async (_req: Request, ctx: HandlerContext<TripParams>) => {
    
    try {
        
        const authz = await authorizeTrip(ctx.auth, { teamId: ctx.params.teamId, tripId: ctx.params.tripId })
        
        if (!authz.ok)
            return authz.response
        
        const { teamId, tripId } = tripParamsSchema.parse(ctx.params)
        
        if (!tripId)
            return fail('Invalid trip ID', 400)
        
        const [trip] = await db.select()
            .from(schemas.trips)
            .where(and(
                eq(schemas.trips.teamId, teamId),
                eq(schemas.trips.id, tripId),
            ))
        
        if (!trip)
            return fail('Trip not found', 404)
        
        const [deletedTrip] = await db
            .delete(schemas.trips)
            .where(eq(schemas.trips.id, tripId))
            .returning()
        
        if (!deletedTrip)
            return fail('Trip not found', 404)
        
        return ok({ message: 'Trip deleted successfully' })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error deleting trip:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler<TripParams>({ GET, PUT, DELETE })
