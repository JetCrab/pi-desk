import { z } from 'zod'
import { L4LoginRecordSchema, L4LoginSourceSchema } from '@common/l4_foundation/l4-login-activity'
export {
  L4LoginSourceSchema as L2LoginSourceSchema,
  type L4LoginSource as L2LoginSource
} from '@common/l4_foundation/l4-login-activity'

export const L2AuthLoginRequestSchema = z
  .object({
    password: z.string().min(1).max(64)
  })
  .strict()

export type L2AuthLoginRequest = z.infer<typeof L2AuthLoginRequestSchema>

export const L2AuthLoginResponseSchema = z.object({}).strict()

export type L2AuthLoginResponse = z.infer<typeof L2AuthLoginResponseSchema>

export const L2AuthLogoutRequestSchema = z.object({}).strict()
export const L2AuthLogoutResponseSchema = z.object({}).strict()

export const L2LoginSourceReplaceSchema = z.object({ loginSource: L4LoginSourceSchema }).strict()
export const L2AuthSettingsGetRequestSchema = z
  .object({ includeActivity: z.literal(true).optional() })
  .strict()
export const L2AuthSettingsGetResponseSchema = z
  .object({
    enabled: z.boolean(),
    configPath: z.string(),
    activity: z
      .object({ source: L4LoginSourceSchema, records: z.array(L4LoginRecordSchema).max(200) })
      .optional()
  })
  .strict()

export const L2AuthNewPasswordSchema = z
  .string()
  .min(12)
  .max(64)
  .refine(
    (password) => password === password.trim() && !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(password)
  )
  .refine(
    (password) =>
      [/[A-Z]/, /[a-z]/, /[0-9]/, /[\p{P}\p{S}]/u].filter((pattern) => pattern.test(password))
        .length >= 3
  )

export const L2AuthSettingsReplaceRequestSchema = z.union([
  L2AuthLoginRequestSchema.extend({ password: L2AuthNewPasswordSchema }),
  z.object({ password: z.null() }).strict()
])
export const L2AuthSettingsReplaceResponseSchema = z.object({}).strict()

export type L2AuthSettings = z.infer<typeof L2AuthSettingsGetResponseSchema>
export type L2AuthSettingsReplaceRequest = z.infer<typeof L2AuthSettingsReplaceRequestSchema>
