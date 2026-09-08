import { authorizeSegment, createProtectedRouteHandler, fail, type HandlerContext, ok } from '@api/lib/server.utils'
import db from '@repo/shared/db'
import segmentsRepo from '@repo/shared/db/repos/segments'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'
import type { ID, Segment, SegmentInsert } from '@repo/shared/types'
import { convertStringDates, getUpdatePayload } from '@repo/shared/utils'
import dayjs from 'dayjs'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

export const config = {
    runtime: 'nodejs',
}

type ItemParams = {
    teamId: string
    tripId: string
    planId: string
    segmentId: string
}

const paramsSchema = z.object({
    segmentId: z.coerce.number(),
})

const fullParamsSchema = z.object({
    teamId: z.coerce.number(),
    tripId: z.coerce.number(),
    planId: z.coerce.number(),
    segmentId: z.coerce.number(),
})

const GET = async (_req: Request, ctx: HandlerContext<ItemParams>) => {
    
    const authResult = await authorizeSegment(ctx.auth, {
        teamId: ctx.params.teamId,
        tripId: ctx.params.tripId,
        planId: ctx.params.planId,
        segmentId: ctx.params.segmentId,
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

const PUT = async (req: Request, ctx: HandlerContext<ItemParams>) => {
    
    const authResult = await authorizeSegment(ctx.auth, {
        teamId: ctx.params.teamId,
        tripId: ctx.params.tripId,
        planId: ctx.params.planId,
        segmentId: ctx.params.segmentId,
    })
    
    if (!authResult.ok)
        return authResult.response
    
    const { segmentId } = paramsSchema.parse(ctx.params)
    
    try {
        
        const segment = await segmentsRepo.findOneById(segmentId)
        
        if (!segment || segment.id !== segmentId)
            return fail('Segment not found', 404)
        
        const segmentData = await req.json() as Partial<Segment> & { cascadeEnabled?: boolean }
        const { cascadeEnabled } = segmentData
        
        let payload = getUpdatePayload<Segment>(segment, segmentData, ['tripId', 'planId'])
        
        payload = convertStringDates(payload, ['startDate', 'endDate'])
        
        if (cascadeEnabled && (payload.startDate || payload.endDate)) {
            
            const segments = await segmentsRepo.findAllByPlanId(segment.planId)
            
            const targetIndex = segments.findIndex(s => s.id === segmentId)
            
            if (targetIndex === -1)
                return fail('Segment not found in plan not found', 404)
            
            const currentSegment = segments[targetIndex]
            const originalDuration = dayjs(currentSegment.endDate as Date)
                .diff(dayjs(currentSegment.startDate as Date), 'day')
            
            const updates: Array<Partial<SegmentInsert> & { id: ID }> = []
            
            const newStartDate = payload.startDate ? dayjs(payload.startDate) : dayjs(currentSegment.startDate as Date)
            const newEndDate = payload.endDate ? dayjs(payload.endDate) : newStartDate.add(originalDuration, 'day')
            
            updates.push({ id: currentSegment.id, startDate: newStartDate.toDate(), endDate: newEndDate.toDate() })
            
            let prevEnd = newEndDate
            
            for (let i = targetIndex + 1; i < segments.length; i++) {
                
                const seg = segments[i]
                const dur = dayjs(seg.endDate as Date).diff(dayjs(seg.startDate as Date), 'day')
                const sStart = prevEnd
                const sEnd = sStart.add(dur, 'day')
                
                updates.push({ id: seg.id, startDate: sStart.toDate(), endDate: sEnd.toDate() })
                prevEnd = sEnd
                
            }
            
            // Use a transaction for the cascade updates
            const dbModule = await import('@repo/shared/db')
            await dbModule.default.transaction(async tx => {
                for (const u of updates) {
                    await tx.update(schemas.segments)
                        .set({
                            startDate: u.startDate as Date,
                            endDate: u.endDate as Date,
                        })
                        .where(eq(schemas.segments.id, u.id))
                }
            })
            
            const reloaded = await segmentsRepo.findOneById(segmentId)
            
            if (!reloaded)
                return fail('Segment not found', 404)
            
            return ok(reloaded)
            
        }
        
        const updatedSegment = await segmentsRepo.updateById(segmentId, payload)
        
        if (!updatedSegment)
            return fail('Updated segment not found not found', 404)
        
        return ok(updatedSegment)
        
    } catch (e: unknown) {
        
        if (e instanceof HttpError)
            return fail(e.message, e.status)
        
        console.error(`Error updating segment ${segmentId}:`, e)
        return fail('Internal server error', 500)
        
    }
    
}

const DELETE = async (_req: Request, ctx: HandlerContext<ItemParams>) => {
    
    const authResult = await authorizeSegment(ctx.auth, {
        teamId: ctx.params.teamId,
        tripId: ctx.params.tripId,
        planId: ctx.params.planId,
        segmentId: ctx.params.segmentId,
    })
    
    if (!authResult.ok)
        return authResult.response
    
    try {
        
        const { teamId, tripId, planId, segmentId } = fullParamsSchema.parse(ctx.params)
        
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
                    eq(schemas.segments.tripId, tripId),
                    eq(schemas.segments.planId, planId),
                    eq(schemas.segments.id, segmentId),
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

export default createProtectedRouteHandler({ GET, PUT, DELETE })
