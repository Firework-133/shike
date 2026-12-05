import { z } from "zod"

// 筛选条件全部进 URL，刷新/分享后保持同一视图（PLAN §4.6）。
// 非法值直接丢弃（catch），避免手改 URL 把页面搞白。
export const eventListSearchSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  type: z
    .enum(["lecture", "contest", "club", "volunteer", "sports", "other"])
    .optional()
    .catch(undefined),
  publisher: z
    .enum(["college", "organization", "individual"])
    .optional()
    .catch(undefined),
  audience: z.enum(["all", "college", "grade"]).optional().catch(undefined),
  sort: z.enum(["start_asc", "deadline_asc"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).optional().catch(undefined),
})

export type EventListSearch = z.infer<typeof eventListSearchSchema>

export const monthSearchSchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional()
    .catch(undefined),
})

export type MonthSearch = z.infer<typeof monthSearchSchema>
