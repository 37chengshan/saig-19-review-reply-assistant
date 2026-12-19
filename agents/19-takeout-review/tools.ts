import { z } from 'zod'
export const label = '回复草稿'
export const schema = z.object({ reply: z.string().min(2).max(800) })
export const instruction = '把回复草稿写入当前画布。reply 只放可公开回复的正文。'
