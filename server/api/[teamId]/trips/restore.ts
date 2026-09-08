import { createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db/index'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'
import type { SegmentInsert, TripInsert } from '@repo/shared/types'
import { geocode } from '@repo/shared/utils'
import type { Dayjs } from 'dayjs'
import dayjs from 'dayjs'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

type RestoreParams = {
    teamId: string
}

const paramsSchema = z.object({
    teamId: z.coerce.number(),
})

const toDate = (v: string | number | Date | Dayjs | null | undefined) => {
    const value = dayjs(v).toDate()
    const year = value.getFullYear()
    const month = value.getMonth() + 1  // Months are zero-indexed, so add 1
    const day = value.getDate()
    const hour = value.getHours()
    const minutes = value.getMinutes()
    const seconds = value.getSeconds()
    console.log(v, year, month, day, hour, minutes, seconds)
    return value
}

const POST = async (req: Request, ctx: HandlerContext<RestoreParams>) => {
    
    try {
        
        const userId = ctx.auth?.user?.id
        
        const { teamId } = paramsSchema.parse(ctx.params)
        
        const body = (await req.json()) as {
            type?: unknown
            onConflictAction?: unknown
            trips?: unknown
        } | null
        
        if (!body || !body.type || !body.trips)
            return fail('Invalid backup payload', 400)
        
        const onConflictAction = body.onConflictAction || 'duplicate'
        
        const trips = Array.isArray(body.trips) ? body.trips : []
        
        const results: Array<{ importedTripId: number; name: string }> = []
        
        // For each trip in backup, create trip, plans and segments
        for (const trip of trips) {
            let tripName = trip.name || 'Imported Trip'
            
            if (onConflictAction === 'duplicate')
                tripName = `${tripName} (Copy ${dayjs().format('YYYY-MMM-DD')})`
            
            console.log('Importing trip', tripName)
            
            const tripInsertData: TripInsert = {
                userId,
                teamId,
                name: tripName,
                description: trip.description || null,
                /*startDate: trip.startDate || null,
                endDate: trip.endDate || null,*/
                coverImageUrl: trip.coverImageUrl || null,
            }
            
            const insertedTrips = await db
                .insert(schemas.trips)
                .values(tripInsertData)
                .returning({ id: schemas.trips.id })
            
            const newTrip = insertedTrips[0]
            
            const planIdMap = new Map()
            
            if (Array.isArray(trip.plans)) {
                
                for (const plan of trip.plans) {
                    
                    console.log('Inserting plan', plan.name)
                    
                    const insertedPlans = await db
                        .insert(schemas.plans)
                        .values({
                            tripId: newTrip.id,
                            name: plan.name,
                            description: plan.description || null,
                        })
                        .returning({ id: schemas.plans.id })
                    
                    const newPlan = insertedPlans[0]
                    
                    if (plan.id) planIdMap.set(String(plan.id), newPlan.id)
                    
                    // insert segments for this plan
                    if (Array.isArray(plan.segments)) {
                        
                        console.log('Importing', plan.segments.length, 'segments for plan', plan.name)
                        
                        for (const seg of plan.segments) {
                            
                            let latitude: number | null = null
                            let longitude: number | null = null
                            if (seg.coords?.lat !== null && seg.coords?.lng !== null) {
                                latitude = seg.coords.lat
                                longitude = seg.coords.lng
                            } else {
                                try {
                                    const geoResult = await geocode(seg.name || 'Imported Segment')
                                    if (geoResult) {
                                        latitude = geoResult.lat
                                        longitude = geoResult.lng
                                    }
                                } catch (geoError) {
                                    console.warn('Geocoding failed for segment name:', seg.name, geoError)
                                }
                            }
                            
                            const segmentInsertData: SegmentInsert & {
                                startDate: Date
                                endDate: Date
                            } = {
                                tripId: newTrip.id,
                                planId: newPlan.id,
                                name: seg.name || 'Imported Segment',
                                description: seg.description || null,
                                startDate: toDate(seg.startDate) as Date,
                                endDate: toDate(seg.endDate) as Date,
                                coordsLat: latitude,
                                coordsLng: longitude,
                                color: seg.color || 'bg-blue-500',
                                flightBooked: seg.flightBooked,
                                stayBooked: seg.stayBooked,
                                isShengenRegion: seg.isShengenRegion,
                            }
                            
                            await db.insert(schemas.segments).values(segmentInsertData)
                            
                        }
                        
                    }
                    
                }
                
            }
            
            results.push({ importedTripId: newTrip.id, name: tripName })
        }
        
        return ok(results)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error restoring backup:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler<RestoreParams>({ POST })
