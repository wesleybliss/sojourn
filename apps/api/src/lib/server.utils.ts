import db from '@repo/shared/db'
import * as schemas from '@repo/shared/db/schema'
import HttpError from '@repo/shared/errors/HttpError'
import type { ID } from '@repo/shared/types'
import type { PlanSelect, SegmentSelect, TripSelect, UserSelect } from '@repo/shared/types/database.types'
import { getOrCreateUser } from '@repo/shared/utils/auth'
import { adminAuth } from '@repo/shared/utils/firebase/admin'
import { and, eq } from 'drizzle-orm'
import type { DecodedIdToken } from 'firebase-admin/auth'
import { defineHandler, type H3Event, toRequest } from 'nitro/h3'
import { z } from 'zod'

export type AuthContext = {
    user: UserSelect
    userId: ID
    firebaseToken: DecodedIdToken
    teamId?: ID | undefined
}

export type RouteParams = Record<string, string | string[] | undefined>

export type HandlerContext<P extends RouteParams = RouteParams> = {
    params: P
    auth: AuthContext
}

export type ValidatedData = {
    tripId?: number
    planId?: number
    segmentId?: number
    trip?: TripSelect
    plan?: PlanSelect
    segment?: SegmentSelect
}

type HttpVerb = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS'

type RouteHandlers<P extends RouteParams, C> = {
    [K in HttpVerb]?: (req: Request, ctx: C & { params: P }) => Promise<Response>
}

/**
 * Success envelope. Matches the wire format of the legacy
 * `apiResponse.ok(res, data)` helper (`{ data }`, undefined keys omitted).
 */
export const ok = <T>(data: T, status = 200): Response => {
    return Response.json({ data }, { status })
}

/**
 * Error envelope. Matches the wire format of the legacy
 * `apiResponse.fail(res, error, status)` helper (`{ error }`).
 */
export const fail = (error: string, status: number): Response => {
    return Response.json({ error }, { status })
}

const toErrorResponse = (e: unknown): Response => {
    if (e instanceof HttpError)
        return fail(e.message, e.status)
    console.error(e)
    return fail('Internal server error', 500)
}

const authenticateRequest = async (req: Request): Promise<AuthContext> => {
    
    const authHeader = req.headers.get('authorization')
    
    if (!authHeader || !authHeader.startsWith('Bearer '))
        throw new HttpError(401, 'Missing or invalid authorization header')
    
    const idToken = authHeader.substring(7)
    
    let firebaseToken: DecodedIdToken
    
    try {
        firebaseToken = await adminAuth.verifyIdToken(idToken)
    } catch (error) {
        console.error('Firebase token verification failed:', error)
        throw new HttpError(401, 'Invalid or expired token')
    }
    
    const user = await getOrCreateUser(firebaseToken)
    
    return { user, firebaseToken, userId: user.id }
    
}

/**
 * Authenticated route handler factory. Verifies the Firebase bearer token and
 * hydrates the auth context on every request. 401 when unauthenticated.
 */
export const createProtectedRouteHandler = <P extends RouteParams = RouteParams>(
    handlers: RouteHandlers<P, { auth: AuthContext }>,
) => {
    
    return defineHandler(async (event: H3Event) => {
        
        const req = toRequest(event.req)
        const method = req.method as HttpVerb
        const fn = handlers[method]
        
        if (method === 'OPTIONS')
            return new Response(null, { status: 204 })
        
        if (!fn)
            return new Response('Method Not Allowed', { status: 405 })
        
        let auth: AuthContext
        
        try {
            auth = await authenticateRequest(req)
        } catch (e) {
            return toErrorResponse(e)
        }
        
        try {
            return await fn(req, { params: event.context.params as P, auth })
        } catch (e) {
            return toErrorResponse(e)
        }
        
    })
    
}

/**
 * Public (unauthenticated) route handler factory.
 */
export const createPublicRouteHandler = <P extends RouteParams = RouteParams>(
    handlers: { [K in HttpVerb]?: (req: Request, ctx: { params: P }) => Promise<Response> },
) => {
    
    return defineHandler(async (event: H3Event) => {
        
        const req = toRequest(event.req)
        const method = req.method as HttpVerb
        const fn = handlers[method]
        
        if (method === 'OPTIONS')
            return new Response(null, { status: 204 })
        
        if (!fn)
            return new Response('Method Not Allowed', { status: 405 })
        
        try {
            return await fn(req, { params: event.context.params as P })
        } catch (e) {
            return toErrorResponse(e)
        }
        
    })
    
}

const paramsSchema = z.object({
    teamId: z.coerce.number().optional(),
    tripId: z.coerce.number().optional(),
    planId: z.coerce.number().optional(),
    segmentId: z.coerce.number().optional(),
})

export type AuthorizeResult =
    | { ok: true; data: ValidatedData }
    | { ok: false; response: Response }

type AuthorizeOptions = {
    requireTrip?: boolean
    requirePlan?: boolean
    requireSegment?: boolean
}

/**
 * Authorizes hierarchical resource access (team -> trip -> plan -> segment).
 * Ports the legacy Express `authorization` middleware one-to-one: validates
 * that each child belongs to its parent AND that the user is a member of the
 * owning team. Returns validated rows for downstream use.
 */
export const authorize = async (
    auth: AuthContext,
    rawIds: { teamId?: string; tripId?: string; planId?: string; segmentId?: string },
    options: AuthorizeOptions = {},
): Promise<AuthorizeResult> => {
    
    if (!auth?.user?.id)
        return { ok: false, response: fail('Unauthorized', 401) }
    
    const userId = auth.user.id
    
    let teamId: number | undefined
    let tripId: number | undefined
    let planId: number | undefined
    let segmentId: number | undefined
    
    try {
        const parsed = paramsSchema.parse(rawIds)
        teamId = parsed.teamId
        tripId = parsed.tripId
        planId = parsed.planId
        segmentId = parsed.segmentId
    } catch (e) {
        console.error('Validation error:', { params: rawIds }, e)
        return { ok: false, response: fail('Invalid parameter format', 400) }
    }
    
    if (teamId)
        auth.teamId = teamId
    
    // Determine what level of authorization is needed
    const needsTripAuth = options.requireTrip ?? (tripId !== null && tripId !== undefined)
    const needsPlanAuth = options.requirePlan ?? (planId !== null && planId !== undefined)
    const needsSegmentAuth = options.requireSegment ?? (segmentId !== null && segmentId !== undefined)
    
    // If no IDs provided, nothing to authorize (allow through)
    if (!needsTripAuth && !needsPlanAuth && !needsSegmentAuth)
        return { ok: true, data: {} }
    
    if (needsSegmentAuth && segmentId && planId && tripId) {
        
        if (!teamId)
            return { ok: false, response: fail('Missing teamId', 400) }
        
        // Full chain: validate segment belongs to plan/trip AND user has trip access
        const result = await db
            .select()
            .from(schemas.segments)
            .innerJoin(schemas.trips, eq(schemas.trips.id, schemas.segments.tripId))
            .innerJoin(schemas.teams, eq(schemas.teams.id, schemas.trips.teamId))
            .innerJoin(schemas.userTeams, eq(schemas.userTeams.teamId, schemas.teams.id))
            .where(
                and(
                    eq(schemas.segments.id, segmentId),
                    eq(schemas.segments.tripId, tripId),
                    eq(schemas.segments.planId, planId),
                    eq(schemas.trips.id, tripId),
                    eq(schemas.teams.id, teamId),
                    eq(schemas.userTeams.userId, userId),
                ),
            )
            .limit(1)
        
        if (result.length === 0)
            return { ok: false, response: fail('Access denied to this resource', 403) }
        
        return {
            ok: true,
            data: {
                tripId,
                planId,
                segmentId,
                segment: result[0].segments,
            },
        }
        
    } else if (needsPlanAuth && planId && tripId) {
        
        if (!teamId)
            return { ok: false, response: fail('Missing teamId', 400) }
        
        // Plan + trip: validate plan belongs to trip AND user has trip access
        const result = await db
            .select()
            .from(schemas.plans)
            .innerJoin(schemas.trips, eq(schemas.trips.id, schemas.plans.tripId))
            .innerJoin(schemas.teams, eq(schemas.teams.id, schemas.trips.teamId))
            .innerJoin(schemas.userTeams, eq(schemas.userTeams.teamId, schemas.teams.id))
            .where(
                and(
                    eq(schemas.plans.id, planId),
                    eq(schemas.plans.tripId, tripId),
                    eq(schemas.trips.id, tripId),
                    eq(schemas.teams.id, teamId),
                    eq(schemas.userTeams.userId, userId),
                ),
            )
            .limit(1)
        
        if (result.length === 0)
            return { ok: false, response: fail('Access denied to this resource', 403) }
        
        return {
            ok: true,
            data: {
                tripId,
                planId,
                plan: result[0].plans,
            },
        }
        
    } else if (needsTripAuth && tripId) {
        
        if (!teamId)
            return { ok: false, response: fail('Missing teamId', 400) }
        
        // Just trip: validate user has access to trip
        const result = await db
            .select()
            .from(schemas.trips)
            .innerJoin(schemas.teams, eq(schemas.teams.id, schemas.trips.teamId))
            .innerJoin(schemas.userTeams, eq(schemas.userTeams.teamId, schemas.teams.id))
            .where(
                and(
                    eq(schemas.trips.id, tripId),
                    eq(schemas.trips.teamId, teamId),
                    eq(schemas.userTeams.userId, userId),
                ),
            )
            .limit(1)
        
        if (result.length === 0)
            return { ok: false, response: fail('Access denied to this resource', 403) }
        
        return {
            ok: true,
            data: {
                tripId,
                trip: result[0].trips,
            },
        }
        
    } else {
        
        // Invalid combination (e.g., planId without tripId)
        console.warn('Invalid resource hierarchy', {
            params: rawIds,
            tripId,
            planId,
            segmentId,
        })
        return { ok: false, response: fail('Invalid resource hierarchy', 400) }
        
    }
    
}

// Pre-configured authorizers for common use cases (mirror the legacy middleware)
export const authorizeTrip = (
    auth: AuthContext,
    rawIds: { teamId?: string; tripId?: string },
) => authorize(auth, rawIds, { requireTrip: true })

export const authorizePlan = (
    auth: AuthContext,
    rawIds: { teamId?: string; tripId?: string; planId?: string },
) => authorize(auth, rawIds, { requireTrip: true, requirePlan: true })

export const authorizeSegment = (
    auth: AuthContext,
    rawIds: { teamId?: string; tripId?: string; planId?: string; segmentId?: string },
) => authorize(auth, rawIds, { requireTrip: true, requirePlan: true, requireSegment: true })
