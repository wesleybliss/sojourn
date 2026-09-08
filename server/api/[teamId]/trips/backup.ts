import { createProtectedRouteHandler, fail, type HandlerContext } from '@api/lib/server.utils'
import plansRepo from '@repo/shared/db/repos/plans'
import teamsRepo from '@repo/shared/db/repos/teams'
import tripsRepo from '@repo/shared/db/repos/trips'
import HttpError from '@repo/shared/errors/HttpError'
import type { Plan, Segment, Trip } from '@repo/shared/types'
import tripsWithPlansSchema from '@repo/shared/utils/json-schemas/trip-backup.jsonschema'
import Ajv from 'ajv'
import dayjs from 'dayjs'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

type BackupParams = {
    teamId: string
}

const paramsSchema = z.object({
    teamId: z.coerce.number(),
})

const ajvDebug = true

const dateToString = (date: Date, name: string = '') => {
    const val = dayjs(date).format()
    if (name)
        console.log('dateToString', name, date, val)
    return val
}

const transformSegment = (seg: Segment) => ({
    id: String(seg.id),
    name: seg.name,
    color: seg.color,
    coords: {
        lat: seg.coordsLat === null ? null : Number(seg.coordsLat),
        lng: seg.coordsLng === null ? null : Number(seg.coordsLng),
    },
    tripId: String(seg.tripId),
    planId: seg.planId ? String(seg.planId) : undefined,
    createdAt: dateToString(seg.createdAt as Date, 'seg/createdAt'),
    updatedAt: dateToString(seg.updatedAt as Date, 'seg/updatedAt'),
    startDate: dateToString(seg.startDate as Date, 'seg/startDate'),
    endDate: dateToString(seg.endDate as Date, 'seg/endDate'),
    stayBooked: Boolean(seg.stayBooked),
    flightBooked: Boolean(seg.flightBooked),
    description: seg.description || '',
})

const transformPlan = (plan: Plan) => ({
    id: plan.id ? String(plan.id) : undefined,
    name: plan.name,
    tripId: plan.tripId ? String(plan.tripId) : undefined,
    createdAt: dateToString(plan.createdAt as Date, 'plan/createdAt'),
    updatedAt: dateToString(plan.updatedAt as Date, 'plan/updatedAt'),
    segments: Array.isArray(plan.segments) ? plan.segments.map(transformSegment) : [],
})

const transformTrip = (trip: Trip) => ({
    id: String(trip.id),
    teamId: String(trip.teamId),
    createdAt: dateToString(trip.createdAt as Date, 'trip/createdAt'),
    updatedAt: dateToString(trip.updatedAt as Date, 'trip/updatedAt'),
    name: trip.name,
    description: trip.description || '',
    coverImageUrl: trip.coverImageUrl || null,
    plans: Array.isArray(trip.plans) ? trip.plans.map(transformPlan) : [],
    segments: Array.isArray(trip.segments) ? trip.segments.map(transformSegment) : [],
})

const POST = async (req: Request, ctx: HandlerContext<BackupParams>) => {
    
    try {
        
        const userId = ctx.auth?.user?.id
        
        const { teamId } = paramsSchema.parse(ctx.params)
        
        const body = (await req.json()) as {
            type?: unknown
            tripId?: unknown
            teamId?: unknown
            tripIds?: unknown
        } | null
        const ajvProps = ajvDebug ? { allErrors: true, verbose: true } : {}
        
        const ajv = new Ajv(ajvProps)
        const validate = ajv.compile(tripsWithPlansSchema)
        
        let trips: Array<ReturnType<typeof transformTrip>> = []
        
        if (body?.type === 'single') {
            
            const tripId = parseInt(body.tripId as string, 10)
            
            if (!tripId)
                return fail('tripId required for single backup', 422)
            
            const trip = await tripsRepo.findOneWithDetails(Number(tripId), teamId, plansRepo)
            
            if (!trip)
                return fail('Trip not found not found', 404)
            
            trips = [transformTrip(trip)]
            
        } else {
            
            const teamId = parseInt(body!.teamId as string, 10)
            
            // multiple
            const tripIds = body?.tripIds
            const requestedIds = Array.isArray(tripIds)
                ? tripIds.map((id: string) => Number(id))
                : null
            
            const teams = await teamsRepo.findAllByUserId(userId)
            
            const userTripsRes = await Promise.all(teams.map(team => (
                tripsRepo.findAllByUserId(userId, team.id)
            )))
            
            const userTrips = userTripsRes.flat()
            
            const filtered = requestedIds
                ? userTrips.filter(t => requestedIds.includes(Number(t.id)))
                : userTrips
            
            const detailsPromises: Promise<Trip | null>[] = filtered.map(t => (
                tripsRepo.findOneWithDetails(Number(t.id), Number(teamId), plansRepo)
            ))
            const details = await Promise.all(detailsPromises)
            
            trips = details.filter(Boolean).map(t => transformTrip(t!))
            
        }
        
        const data = { type: 'multiple', trips }
        
        const valid = validate(data)
        const currentYear = new Date().getFullYear().toString()
        
        if (!valid || !data.trips[0].plans[0].segments[0].startDate.startsWith(currentYear)) {
            return Response.json(
                { data: { data: { details: validate.errors } }, error: 'Validation failed' },
                { status: 400 },
            )
        }
        
        const fileName = `trips-backup-${new Date().toISOString().replace(/[:.]/g, '-')}on`
        
        return Response.json(data, {
            headers: { 'Content-Disposition': `attachment; filename="${fileName}"` },
        })
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error('Error creating backup:', e)
        return fail('Internal server error', 500)
        
    }
    
}

export default createProtectedRouteHandler<BackupParams>({ POST })
