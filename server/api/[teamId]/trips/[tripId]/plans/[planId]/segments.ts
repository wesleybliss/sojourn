import { authorizePlan, createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db'
import segmentsRepo from '@repo/shared/db/repos/segments'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'
import { geocode } from '@repo/shared/utils'
import { and, eq, inArray } from 'drizzle-orm'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

type CollectionParams = {
    teamId: string
    tripId: string
    planId: string
}

const paramsSchema = z.object({
    teamId: z.coerce.number(),
    tripId: z.coerce.number(),
    planId: z.coerce.number(),
})

const bulkDeleteBodySchema = z.object({
    segmentIds: z.array(z.coerce.number()),
})

const GET = async (_req: Request, ctx: HandlerContext<CollectionParams>) => {
    
    const authResult = await authorizePlan(ctx.auth, {
        teamId: ctx.params.teamId,
        tripId: ctx.params.tripId,
        planId: ctx.params.planId,
    })
    
    if (!authResult.ok)
        return authResult.response
    
    try {
        
        const segments = await segmentsRepo.findAll()
        
        return ok(segments)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error getting segments:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const POST = async (req: Request, ctx: HandlerContext<CollectionParams>) => {
    
    const authResult = await authorizePlan(ctx.auth, {
        teamId: ctx.params.teamId,
        tripId: ctx.params.tripId,
        planId: ctx.params.planId,
    })
    
    if (!authResult.ok)
        return authResult.response
    
    try {
        
        const { teamId, tripId, planId } = paramsSchema.parse(ctx.params)
        
        const {
            startDate,
            endDate,
            name,
            color,
            coordsLat,
            coordsLng,
        } = await req.json() as {
            startDate?: string
            endDate?: string
            name?: string
            color: string
            coordsLat?: number | string | null
            coordsLng?: number | string | null
        }
        
        if (!name?.length)
            return fail('Param name is required', 422)
        
        if (!startDate?.length)
            return fail('Param startDate is required', 422)
        
        if (!endDate?.length)
            return fail('Param endDate is required', 422)
        
        const [trip] = await db.select()
            .from(schemas.trips)
            .where(and(
                eq(schemas.trips.teamId, teamId),
                eq(schemas.trips.id, tripId),
            ))
        
        if (!trip)
            return fail('Trip not found', 404)
        
        let latitude: number | null = null
        let longitude: number | null = null
        
        // If coordinates are provided in the request, use them
        if (coordsLat !== null && coordsLat !== undefined &&
            coordsLng !== null && coordsLng !== undefined) {
            const latNum = Number(coordsLat)
            const lngNum = Number(coordsLng)
            if (!isNaN(latNum) && !isNaN(lngNum)) {
                latitude = latNum
                longitude = lngNum
            } else {
                console.warn('Invalid coordinates provided:', coordsLat, coordsLng)
            }
        }
        // If coordinates are not valid, attempt to geocode the segment name
        if (latitude === null || longitude === null) {
            // Otherwise, attempt to geocode the segment name
            try {
                const geoResult = await geocode(name)
                if (geoResult) {
                    latitude = geoResult.lat
                    longitude = geoResult.lng
                }
            } catch (geoError) {
                console.warn('Geocoding failed for segment name:', name, geoError)
                // Leave latitude and longitude as null
            }
        }
        
        const [createdSegment] = await db
            .insert(schemas.segments)
            .values({
                tripId,
                planId,
                // Passed through as ISO strings exactly like the Express
                // original; the pg driver serializes them into timestamps.
                startDate: startDate as unknown as Date,
                endDate: endDate as unknown as Date,
                name,
                color,
                coordsLat: latitude,
                coordsLng: longitude,
            })
            .returning()
        
        return ok(createdSegment)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error creating segment:', e)
        return fail('Internal server error', 500)
        
    }
    
}

const DELETE = async (req: Request, ctx: HandlerContext<CollectionParams>) => {
    
    const authResult = await authorizePlan(ctx.auth, {
        teamId: ctx.params.teamId,
        tripId: ctx.params.tripId,
        planId: ctx.params.planId,
    })
    
    if (!authResult.ok)
        return authResult.response
    
    try {
        
        const { teamId, tripId, planId } = paramsSchema.parse(ctx.params)
        const { segmentIds } = bulkDeleteBodySchema.parse(await req.json())
        
        const [trip] = await db.select()
            .from(schemas.plans)
            .where(and(
                eq(schemas.trips.teamId, teamId),
                eq(schemas.trips.id, tripId),
            ))
        
        if (!trip)
            return fail('Trip not found', 404)
        
        await db.transaction(async tx => {
            await tx.delete(schemas.segments)
                .where(and(
                    eq(schemas.segments.tripId, trip.id),
                    eq(schemas.segments.planId, planId),
                    inArray(schemas.segments.id, segmentIds),
                ))
        })
        
        return ok({ message: 'Segments deleted successfully' })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error deleting segments:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler({ GET, POST, DELETE })
