import { z } from "zod";

export const CoordinateSchema = z.object({ lat: z.number().min(15).max(16.5), lng: z.number().min(74).max(76) }).strict();
export const ShelterSchema = z.object({
  id: z.string(), name: z.string(), address: z.string(), lat: z.number(), lng: z.number(),
  capacity: z.number().int(), occupied: z.number().int(), accessible: z.boolean(), contact: z.string(), available: z.number().int(),
}).strict();
export const HazardSchema = CoordinateSchema.extend({
  id: z.string(), kind: z.enum(["flood", "blocked_road", "landslide", "other"]), description: z.string(),
  severity: z.number().int().min(1).max(5), verified: z.boolean(), reported_by: z.string(), created_at: z.string(),
  verification_token: z.string().nullable().optional(),
}).strict();
export const NodeSchema = CoordinateSchema.extend({ id: z.string(), name: z.string() }).strict();
export const EdgeSchema = z.object({ source_id: z.string(), target_id: z.string(), distance_m: z.number(), pedestrian: z.boolean(), vehicle: z.boolean() }).strict();
export const SosSchema = CoordinateSchema.extend({
  id: z.string(), name: z.string(), phone: z.string(), people: z.number().int(), details: z.string(),
  status: z.enum(["open", "assigned", "resolved"]), created_at: z.string(),
  verification_token: z.string().nullable().optional(),
}).strict();
export const VolunteerSchema = CoordinateSchema.extend({
  id: z.string(), volunteer: z.string(), phone: z.string(), task: z.string(),
  status: z.enum(["available", "assigned", "en_route", "complete"]), created_at: z.string(),
}).strict();
export const BootstrapSchema = z.object({
  shelters: z.array(ShelterSchema), hazards: z.array(HazardSchema), nodes: z.array(NodeSchema), edges: z.array(EdgeSchema),
  emergency_contacts: z.record(z.string(), z.string()), sos: z.array(SosSchema), volunteers: z.array(VolunteerSchema),
}).strict();
export const RouteSchema = z.object({
  coordinates: z.array(CoordinateSchema), distance_m: z.number(), duration_min: z.number(),
  shelter: ShelterSchema.nullable(), warning: z.string().nullable(),
}).strict();
export const SessionStatusSchema = z.object({ authenticated: z.boolean() }).strict();
export const VerificationStatusSchema = z.object({
  verified: z.boolean(), token: z.string().nullable(), demo_code: z.string().nullable(),
}).strict();
export const SosCreateSchema = CoordinateSchema.extend({
  name: z.string().min(2).max(100), phone: z.string().min(7).max(30),
  people: z.number().int().min(1).max(100), details: z.string().max(500),
}).strict();
export const VolunteerCreateSchema = CoordinateSchema.extend({
  volunteer: z.string().min(2).max(100), phone: z.string().min(7).max(30),
  task: z.string().min(3).max(220), status: z.enum(["available", "assigned", "en_route", "complete"]),
}).strict();
export type Coordinate = z.infer<typeof CoordinateSchema>;
export type Shelter = z.infer<typeof ShelterSchema>;
export type Hazard = z.infer<typeof HazardSchema>;
export type Node = z.infer<typeof NodeSchema>;
export type Edge = z.infer<typeof EdgeSchema>;
export type Sos = z.infer<typeof SosSchema>;
export type Volunteer = z.infer<typeof VolunteerSchema>;
export type Bootstrap = z.infer<typeof BootstrapSchema>;
export type RouteResult = z.infer<typeof RouteSchema>;
