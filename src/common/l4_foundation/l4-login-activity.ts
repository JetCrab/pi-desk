import { z } from 'zod'

const ip = z.union([z.ipv4(), z.ipv6()])
const header = z.enum(['x-real-ip', 'x-forwarded-for'])
export const L4LoginSourceSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('connection') }).strict(),
  z.object({ mode: z.literal('all'), header }).strict(),
  z
    .object({
      mode: z.literal('selected'),
      header,
      peers: z
        .array(z.union([ip, z.cidrv4(), z.cidrv6()]))
        .min(1)
        .max(64)
    })
    .strict()
])
export type L4LoginSource = z.infer<typeof L4LoginSourceSchema>
export const L4LoginRecordSchema = z.object({
  loggedInAt: z.number().int().nonnegative(),
  result: z.enum(['success', 'wrong-password']),
  ip: ip.nullable()
})
export type L4LoginRecord = z.infer<typeof L4LoginRecordSchema>
