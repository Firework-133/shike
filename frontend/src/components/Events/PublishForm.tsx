import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useForm, useWatch } from "react-hook-form"
import { z } from "zod"

import { type EventCreate, type EventPublic, EventsService } from "@/client"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { LoadingButton } from "@/components/ui/loading-button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import useCustomToast from "@/hooks/useCustomToast"
import { addHours, fromDatetimeLocal, toDatetimeLocal } from "@/lib/datetime"
import {
  AUDIENCE_SCOPE_OPTIONS,
  EVENT_TYPE_OPTIONS,
  PUBLISHER_TYPE_OPTIONS,
} from "@/lib/eventMeta"
import { handleError } from "@/utils"

// 校验和下拉框共用同一份枚举常量，避免后端改枚举后只改了一边。
const enumValues = <T extends string>(options: readonly { value: T }[]) =>
  options.map((option) => option.value) as [T, ...T[]]

const publishSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "请填写活动标题")
      .max(120, "标题不能超过 120 个字符"),
    summary: z.string().trim().max(200, "简介不能超过 200 个字符"),
    description: z
      .string()
      .trim()
      .min(1, "请填写活动描述")
      .max(5000, "描述不能超过 5000 个字符"),
    event_type: z.enum(enumValues(EVENT_TYPE_OPTIONS)),
    publisher_type: z.enum(enumValues(PUBLISHER_TYPE_OPTIONS)),
    publisher_name: z
      .string()
      .trim()
      .min(1, "请填写发布者名称")
      .max(60, "发布者名称不能超过 60 个字符"),
    audience_scope: z.enum(enumValues(AUDIENCE_SCOPE_OPTIONS)),
    audience_text: z.string().trim().max(60, "具体范围不能超过 60 个字符"),
    starts_at: z.string().min(1, "请选择开始时间"),
    ends_at: z.string().min(1, "请选择结束时间"),
    registration_deadline: z.string().min(1, "请选择报名截止时间"),
    location: z.string().trim().max(120, "地点不能超过 120 个字符"),
    link: z
      .string()
      .trim()
      .max(500, "链接不能超过 500 个字符")
      .refine(
        (value) => value === "" || /^https?:\/\/\S+$/i.test(value),
        "请输入以 http:// 或 https:// 开头的链接",
      ),
  })
  .superRefine((values, ctx) => {
    // datetime-local 固定为 YYYY-MM-DDTHH:mm，字典序即时间先后，不必解析成 Date。
    if (
      values.starts_at &&
      values.ends_at &&
      values.ends_at <= values.starts_at
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["ends_at"],
        message: "结束时间需晚于开始时间",
      })
    }
    if (
      values.registration_deadline &&
      values.ends_at &&
      values.registration_deadline > values.ends_at
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["registration_deadline"],
        message: "报名截止不能晚于结束时间",
      })
    }
  })

type PublishFormValues = z.input<typeof publishSchema>

/** 可选文本不提交空串：后端用 null 表示「没有」。 */
function optionalText(value: string) {
  const trimmed = value.trim()
  return trimmed === "" ? undefined : trimmed
}

/** 默认明天 19:00 开场、21:00 结束、18:00 截止报名，覆盖最常见的校园活动时段。 */
function createDefaultValues(): PublishFormValues {
  const tomorrow = toDatetimeLocal(addHours(new Date(), 24)).slice(0, 10)
  return {
    title: "",
    summary: "",
    description: "",
    event_type: "lecture",
    publisher_type: "organization",
    publisher_name: "",
    audience_scope: "all",
    audience_text: "",
    starts_at: `${tomorrow}T19:00`,
    ends_at: `${tomorrow}T21:00`,
    registration_deadline: `${tomorrow}T18:00`,
    location: "",
    link: "",
  }
}

/** 编辑模式把已有活动填回表单；时间用沪时区换算成 datetime-local 需要的本地字符串。 */
function eventToFormValues(event: EventPublic): PublishFormValues {
  return {
    title: event.title,
    summary: event.summary ?? "",
    description: event.description,
    event_type: event.event_type,
    publisher_type: event.publisher_type,
    publisher_name: event.publisher_name,
    audience_scope: event.audience_scope ?? "all",
    audience_text: event.audience_text ?? "",
    starts_at: toDatetimeLocal(new Date(event.starts_at)),
    ends_at: toDatetimeLocal(new Date(event.ends_at)),
    registration_deadline: toDatetimeLocal(
      new Date(event.registration_deadline),
    ),
    location: event.location ?? "",
    link: event.link ?? "",
  }
}

const textareaClassName =
  "min-h-40 w-full min-w-0 rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20"

/** 传 event 即进入编辑模式，不传则保持原来的新建流程。 */
export function PublishForm({ event }: { event?: EventPublic }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const isEditing = Boolean(event)

  const form = useForm<PublishFormValues>({
    resolver: zodResolver(publishSchema),
    defaultValues: event ? eventToFormValues(event) : createDefaultValues(),
    mode: "onTouched",
  })

  // 具体范围只在「本学院 / 本年级」时需要，用 watch 控制显隐。
  const audienceScope = useWatch({
    control: form.control,
    name: "audience_scope",
  })

  const saveEventMutation = useMutation({
    mutationFn: async (values: PublishFormValues) => {
      // 编辑与新建提交同一份完整字段，避免 PATCH 缺字段时被清空。
      const payload: EventCreate = {
        title: values.title.trim(),
        summary: optionalText(values.summary),
        description: values.description.trim(),
        event_type: values.event_type,
        publisher_type: values.publisher_type,
        publisher_name: values.publisher_name.trim(),
        audience_scope: values.audience_scope,
        audience_text:
          values.audience_scope === "all"
            ? undefined
            : optionalText(values.audience_text),
        starts_at: fromDatetimeLocal(values.starts_at),
        ends_at: fromDatetimeLocal(values.ends_at),
        registration_deadline: fromDatetimeLocal(values.registration_deadline),
        location: optionalText(values.location),
        link: optionalText(values.link),
      }
      if (event) {
        const response = await EventsService.updateEvent({
          body: payload,
          path: { event_id: event.id },
        })
        return response.data
      }
      const response = await EventsService.createEvent({ body: payload })
      return response.data
    },
    onSuccess: (saved) => {
      showSuccessToast(isEditing ? "修改已保存" : "发布成功")
      // 活动内容和列表都变了，统一标记失效，回到对应页面时重新拉取。
      void queryClient.invalidateQueries()
      navigate({
        to: "/events/$eventId",
        params: { eventId: saved.id },
      })
    },
    onError: (error) => {
      handleError.call(showErrorToast, error)
    },
  })

  const onSubmit = (values: PublishFormValues) => {
    if (saveEventMutation.isPending) return
    saveEventMutation.mutate(values)
  }

  return (
    <Form {...form}>
      <form
        noValidate
        className="space-y-6"
        onSubmit={form.handleSubmit(onSubmit, () => {
          showErrorToast("表单还有未填写或不符合规则的地方，请检查标红的提示。")
        })}
      >
        <fieldset className="min-w-0 rounded-lg border border-border bg-card p-5 md:p-6">
          <legend className="px-2 text-sm font-medium text-ink-teal">
            活动信息
          </legend>
          <div className="mt-3 space-y-6">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>活动标题</FormLabel>
                  <FormControl>
                    <Input placeholder="如：2026 年秋季运动会" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="summary"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    一句话简介（选填）
                    <span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">
                      {field.value.length}/200
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Input placeholder="用一句话说清活动亮点" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    活动描述
                    <span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">
                      {field.value.length}/5000
                    </span>
                  </FormLabel>
                  <FormControl>
                    <textarea
                      className={textareaClassName}
                      placeholder="写清活动内容、参与方式和注意事项"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-6 md:grid-cols-2">
              <FormField
                control={form.control}
                name="event_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>活动类型</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger ref={field.ref} className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {EVENT_TYPE_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="publisher_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>发布者身份</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger ref={field.ref} className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {PUBLISHER_TYPE_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="publisher_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>发布者名称</FormLabel>
                  <FormControl>
                    <Input placeholder="如：计算机学院学生会" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-6 md:grid-cols-2">
              <FormField
                control={form.control}
                name="audience_scope"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>面向对象</FormLabel>
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value)
                        // 「全校」时隐藏具体范围，顺手清空，避免提交看不见的旧内容。
                        if (value === "all") {
                          form.setValue("audience_text", "")
                        }
                      }}
                    >
                      <FormControl>
                        <SelectTrigger ref={field.ref} className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {AUDIENCE_SCOPE_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {audienceScope !== "all" && (
                <FormField
                  control={form.control}
                  name="audience_text"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>具体范围（选填）</FormLabel>
                      <FormControl>
                        <Input placeholder="如：2026 级本科" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </div>
          </div>
        </fieldset>

        <fieldset className="min-w-0 rounded-lg border border-border bg-card p-5 md:p-6">
          <legend className="px-2 text-sm font-medium text-ink-teal">
            时间与地点
          </legend>
          <div className="mt-3 space-y-6">
            <div className="grid gap-6 md:grid-cols-3">
              <FormField
                control={form.control}
                name="starts_at"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>开始时间</FormLabel>
                    <FormControl>
                      <Input
                        type="datetime-local"
                        className="tabular-nums"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="ends_at"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>结束时间</FormLabel>
                    <FormControl>
                      <Input
                        type="datetime-local"
                        className="tabular-nums"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="registration_deadline"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>报名截止</FormLabel>
                    <FormControl>
                      <Input
                        type="datetime-local"
                        className="tabular-nums"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="location"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>活动地点（选填）</FormLabel>
                  <FormControl>
                    <Input placeholder="如：逸夫楼 301" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="link"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>活动链接（选填）</FormLabel>
                  <FormControl>
                    <Input
                      type="url"
                      inputMode="url"
                      placeholder="https://…"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    可填写报名表、活动群或公告的链接；没有就留空。
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </fieldset>

        <div className="flex flex-col gap-4 border-t border-border pt-6 md:flex-row md:items-center md:justify-between">
          <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
            {isEditing
              ? "保存后立即更新到时间轴与活动详情；示例数据与真实活动不加区分。"
              : "发布后立即出现在时间轴上；示例数据与真实发布不加区分。"}
          </p>
          <LoadingButton
            type="submit"
            loading={saveEventMutation.isPending}
            className="bg-ink-teal text-white hover:bg-ink-teal/90 md:min-w-32"
          >
            {saveEventMutation.isPending
              ? isEditing
                ? "正在保存…"
                : "正在发布…"
              : isEditing
                ? "保存修改"
                : "发布活动"}
          </LoadingButton>
        </div>
      </form>
    </Form>
  )
}
