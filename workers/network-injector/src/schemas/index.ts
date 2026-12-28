/**
 * Zod Validation Schemas
 * Central validation for all API endpoints
 */

import { z } from 'zod';
import { containsReportData } from '@browserscan/types';

// ============================================
// Scan Schemas
// ============================================

export const ClientFingerprintSchema = z.object({
  scan_id: z.string().uuid(),
  /** false: return the result without storing it. 'link': store it as a new report. Absent: complete a started scan. */
  save: z.union([z.literal(false), z.literal('link')]).optional(),
  /** With 'link': refuse to store readings from two different networks in one report. */
  expected_ip: z.string().ip().optional(),
  canvas_hash: z.string().optional().default('unknown'),
  webgl_vendor: z.string().optional().default('unknown'),
  webgl_renderer: z.string().optional().default('unknown'),
  screen: z.string().optional().default('unknown'),
  concurrency: z.number().int().min(0).max(128).optional().default(0),
  memory: z.number().min(0).max(1024).optional().default(0),
  fonts_hash: z.string().optional().default('unknown'),
  timezone: z.string().optional().default('unknown'),
  languages: z.array(z.string()).optional().default([]),
  webrtc_ips: z.array(z.string().ip()).optional().default([]),
  /** False when candidate gathering stopped early. Older clients omit it. */
  webrtc_complete: z.boolean().optional(),
  dns_servers: z.array(z.string().ip()).max(10).optional().default([]),
  audio_hash: z.string().optional(),
  plugins: z.array(z.string()).optional(),
  is_webdriver: z.boolean().optional().default(false),
  is_headless: z.boolean().optional().default(false),
  extended: z.object({
    math_hash: z.string().max(64).optional(),
    platform: z.string().max(100).optional(),
    vendor: z.string().max(100).optional(),
    touch_points: z.number().int().min(0).max(32).optional(),
    color_depth: z.number().int().min(0).max(64).optional(),
    pixel_ratio: z.number().min(0).max(10).optional(),
    timezone_offset: z.number().int().min(-900).max(900).optional(),
    media_devices: z.object({
      audioinput: z.number().int().min(0).max(100),
      audiooutput: z.number().int().min(0).max(100),
      videoinput: z.number().int().min(0).max(100)
    }).optional()
  }).optional(),
});

export type ClientFingerprintInput = z.infer<typeof ClientFingerprintSchema>;

// ============================================
// Tools Schemas
// ============================================

export const IpLookupSchema = z.object({
  ip: z.string().ip().optional(),
});

export type IpLookupInput = z.infer<typeof IpLookupSchema>;

export const PortScanSchema = z.object({
  ip: z.string().ip().optional(),
  ports: z.array(z.number().int().min(1).max(65535)).max(20).optional(),
});

export type PortScanInput = z.infer<typeof PortScanSchema>;

export const LeakTestSchema = z.object({
  ip: z.string().ip().optional(),
  webrtc_ips: z.array(z.string().ip()).max(20).optional().default([]),
  webrtc_complete: z.boolean().optional(),
  dns_servers: z.array(z.string().ip()).max(10).optional().default([]),
  ipv6_address: z.string().nullable().optional(),
});

export type LeakTestInput = z.infer<typeof LeakTestSchema>;

export const DnsReportSchema = z.object({
  observations: z.array(z.object({ token: z.string().regex(/^[a-z2-7]{24}$/), resolver: z.string().ip() })).min(1).max(50)
});

export const WebRTCCheckSchema = z.object({
  webrtc_ips: z.array(z.string()),
});

export type WebRTCCheckInput = z.infer<typeof WebRTCCheckSchema>;

// ============================================
// Simulation Schemas
// ============================================

export const RecaptchaSimulationSchema = z.object({
  score: z.number().min(0).max(1),
  action: z.string().max(100).optional().default('submit'),
});

export type RecaptchaSimulationInput = z.infer<typeof RecaptchaSimulationSchema>;

export const BehaviorEventSchema = z.object({
  type: z.enum(['mouse', 'click', 'scroll', 'keypress']),
  timestamp: z.number().int().positive(),
  x: z.number().optional(),
  y: z.number().optional(),
  key: z.string().max(50).optional(),
  velocity: z.number().optional(),
});

export const BehaviorSessionSchema = z.object({
  session_id: z.string().uuid().optional(),
  events: z.array(BehaviorEventSchema).min(1).max(10000),
  start_time: z.number().int().positive().optional(),
  end_time: z.number().int().positive().optional(),
});

export type BehaviorSessionInput = z.infer<typeof BehaviorSessionSchema>;

// ============================================
// Turnstile Schemas
// ============================================

export const TurnstileVerifySchema = z.object({
  token: z.string().min(1).max(2048),
});

export type TurnstileVerifyInput = z.infer<typeof TurnstileVerifySchema>;

// ============================================
// Validation Middleware Helper
// ============================================

export type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; details: z.ZodError['errors'] };

export function validateSchema<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): ValidationResult<T> {
  const result = schema.safeParse(data);

  if (result.success) {
    return { success: true, data: result.data };
  }

  return {
    success: false,
    error: 'Validation failed',
    details: result.error.errors,
  };
}

// ============================================
// Error Response Helper
// ============================================

export function formatValidationError(
  details: z.ZodError['errors']
): { field: string; message: string }[] {
  return details.map((err) => ({
    field: err.path.join('.'),
    message: err.message,
  }));
}

// ============================================
// AI Chat Schemas
// ============================================

const chatText = (max: number) => z.string().trim().min(1).max(max)
  .refine((value) => !containsReportData(value), 'Remove private report details before sending.');

export const ChatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: chatText(10000),
  timestamp: z.number().int().positive(),
});

export const ChatRequestSchema = z.object({
  // Zod strips legacy scan IDs and any other unlisted fields.
  message: chatText(2000),
  history: z.array(ChatMessageSchema).max(20), // Limit history to 20 messages
});

export type ChatRequestInput = z.infer<typeof ChatRequestSchema>;
