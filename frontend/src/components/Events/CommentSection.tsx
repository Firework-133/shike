import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { type FormEvent, useState } from "react"

import { EventsService } from "@/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { LoadingButton } from "@/components/ui/loading-button"
import { Skeleton } from "@/components/ui/skeleton"
import useCustomToast from "@/hooks/useCustomToast"
import { formatDateTime, relativeDay } from "@/lib/datetime"
import { cn } from "@/lib/utils"
import { handleError } from "@/utils"

const NICKNAME_MAX_LENGTH = 30
const CONTENT_MAX_LENGTH = 500

/** 评论是弱实体，只挂在当前活动下；列表最新在前由后端排序，发完评论只需刷新本活动的评论 */
export function CommentSection({ eventId }: { eventId: string }) {
  const { showSuccessToast, showErrorToast } = useCustomToast()
  const queryClient = useQueryClient()
  const [nickname, setNickname] = useState("")
  const [content, setContent] = useState("")

  const commentsQuery = useQuery({
    queryKey: ["comments", eventId],
    // 默认 3 次重试会让错误态晚好几秒出现，评论区只是详情页的一部分，失败后手动重试即可
    retry: 1,
    queryFn: async () => {
      const response = await EventsService.readEventComments({
        path: { event_id: eventId },
      })
      return response.data
    },
  })

  const createComment = useMutation({
    mutationFn: async (draft: { nickname: string; content: string }) => {
      const response = await EventsService.createComment({
        path: { event_id: eventId },
        body: draft,
      })
      return response.data
    },
    onSuccess: () => {
      showSuccessToast("评论已发布")
      setNickname("")
      setContent("")
      queryClient.invalidateQueries({ queryKey: ["comments", eventId] })
    },
    onError: (error) => handleError.call(showErrorToast, error),
  })

  const trimmedNickname = nickname.trim()
  const trimmedContent = content.trim()
  const canSubmit = trimmedNickname.length > 0 && trimmedContent.length > 0

  const handleSubmit = (submitEvent: FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault()
    if (!canSubmit || createComment.isPending) return
    createComment.mutate({
      nickname: trimmedNickname,
      content: trimmedContent,
    })
  }

  const comments = commentsQuery.data?.data ?? []
  const count = commentsQuery.data?.count ?? comments.length

  return (
    <section className="space-y-5" aria-labelledby="comments-heading">
      <h2 id="comments-heading" className="text-lg font-semibold text-ink">
        {commentsQuery.data ? `评论（${count}）` : "评论"}
      </h2>

      {commentsQuery.isPending ? (
        <div className="space-y-2">
          <Skeleton className="h-20 w-full rounded-lg" />
          <Skeleton className="h-20 w-full rounded-lg" />
        </div>
      ) : commentsQuery.isError ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-6 text-center">
          <p className="text-sm text-ink-soft">评论加载失败，请稍后重试。</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            disabled={commentsQuery.isFetching}
            onClick={() => void commentsQuery.refetch()}
          >
            重试
          </Button>
        </div>
      ) : comments.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-card p-8 text-center">
          <p className="text-sm text-ink-soft">还没有评论，来留第一条。</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {comments.map((comment) => (
            <li
              key={comment.id}
              className="rounded-lg border border-border bg-card p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-sm font-medium text-ink">
                  {comment.nickname}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {formatDateTime(comment.created_at)}
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  {relativeDay(comment.created_at)}
                </p>
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-soft">
                {comment.content}
              </p>
            </li>
          ))}
        </ul>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-lg border border-border bg-card p-4"
      >
        <Input
          value={nickname}
          onChange={(changeEvent) => setNickname(changeEvent.target.value)}
          maxLength={NICKNAME_MAX_LENGTH}
          placeholder="你的昵称"
          aria-label="昵称"
          name="nickname"
        />
        <div className="relative">
          <textarea
            value={content}
            onChange={(changeEvent) => setContent(changeEvent.target.value)}
            maxLength={CONTENT_MAX_LENGTH}
            rows={3}
            placeholder="说点什么…"
            aria-label="评论内容"
            name="content"
            className="w-full resize-y rounded-md border border-input bg-transparent px-3 pt-2 pb-7 text-sm leading-relaxed shadow-xs outline-none transition-[color,box-shadow] duration-150 placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
          />
          <span
            className={cn(
              "pointer-events-none absolute right-3 bottom-2.5 text-[11px] tabular-nums",
              content.length >= CONTENT_MAX_LENGTH
                ? "text-cinnabar"
                : "text-muted-foreground",
            )}
          >
            {content.length}/{CONTENT_MAX_LENGTH}
          </span>
        </div>
        <div className="flex justify-end">
          <LoadingButton
            type="submit"
            loading={createComment.isPending}
            disabled={!canSubmit}
            className="bg-ink-teal text-white hover:bg-ink-teal/90"
          >
            发表评论
          </LoadingButton>
        </div>
      </form>
    </section>
  )
}
