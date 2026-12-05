import { Search, X } from "lucide-react"
import {
  type ChangeEvent,
  type CompositionEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  EVENT_TYPE_OPTIONS,
  type EventTypeValue,
  PUBLISHER_TYPE_OPTIONS,
  type PublisherTypeValue,
} from "@/lib/eventMeta"
import type { EventListSearch } from "@/lib/searchParams"

type SortValue = NonNullable<EventListSearch["sort"]>

const SEARCH_DEBOUNCE_MS = 300

const SORT_OPTIONS: { value: SortValue; label: string }[] = [
  { value: "start_asc", label: "按开始时间" },
  { value: "deadline_asc", label: "按报名截止" },
]

export type FilterBarProps = {
  q: string | undefined
  type: EventTypeValue | undefined
  publisher: PublisherTypeValue | undefined
  sort: SortValue | undefined
  hasFilters: boolean
  onQChange: (q: string | undefined) => void
  onTypeChange: (type: EventTypeValue | undefined) => void
  onPublisherChange: (publisher: PublisherTypeValue | undefined) => void
  onSortChange: (sort: SortValue | undefined) => void
  onClear: () => void
}

/**
 * 搜索与筛选条只负责收集条件，URL 由页面统一写回，
 * 这样刷新、分享、前进后退都能还原同一份结果（PLAN §4.6）。
 */
export function FilterBar({
  q,
  type,
  publisher,
  sort,
  hasFilters,
  onQChange,
  onTypeChange,
  onPublisherChange,
  onSortChange,
  onClear,
}: FilterBarProps) {
  const [keyword, setKeyword] = useState(q ?? "")
  const inputRef = useRef<HTMLInputElement>(null)
  const timerRef = useRef<number | null>(null)
  const composingRef = useRef(false)
  const lastSubmittedRef = useRef(q ?? "")

  // 外部改动（清除筛选、前进后退）要同步回输入框，否则输入框会和 URL 不一致
  useEffect(() => {
    setKeyword(q ?? "")
    lastSubmittedRef.current = q ?? ""
  }, [q])

  const cancelPending = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => cancelPending, [cancelPending])

  const submit = useCallback(
    (raw: string) => {
      const next = raw.trim()
      if (next === lastSubmittedRef.current) return
      lastSubmittedRef.current = next
      onQChange(next.length > 0 ? next : undefined)
    },
    [onQChange],
  )

  const scheduleSubmit = useCallback(
    (raw: string) => {
      cancelPending()
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null
        submit(raw)
      }, SEARCH_DEBOUNCE_MS)
    },
    [cancelPending, submit],
  )

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.currentTarget.value
    setKeyword(next)
    // 输入法组词过程中不查，避免拿拼音或未上屏的文字去搜索
    if (composingRef.current) return
    scheduleSubmit(next)
  }

  const handleCompositionEnd = (event: CompositionEvent<HTMLInputElement>) => {
    composingRef.current = false
    const next = event.currentTarget.value
    setKeyword(next)
    scheduleSubmit(next)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter" || composingRef.current) return
    event.preventDefault()
    cancelPending()
    submit(keyword)
  }

  const clearKeyword = () => {
    cancelPending()
    setKeyword("")
    submit("")
    inputRef.current?.focus()
  }

  const handleClearAll = () => {
    cancelPending()
    setKeyword("")
    lastSubmittedRef.current = ""
    onClear()
  }

  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-3 md:p-4">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            ref={inputRef}
            value={keyword}
            onChange={handleChange}
            onCompositionStart={() => {
              composingRef.current = true
            }}
            onCompositionEnd={handleCompositionEnd}
            onKeyDown={handleKeyDown}
            placeholder="搜索标题、地点或发布者"
            maxLength={80}
            aria-label="搜索活动"
            className="h-9 pr-8 pl-8"
          />
          {keyword.length > 0 && (
            <button
              type="button"
              aria-label="清除搜索关键词"
              onClick={clearKeyword}
              className="absolute top-1/2 right-1 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:shrink-0 lg:flex-wrap">
          <Select
            value={type ?? "all"}
            onValueChange={(value) =>
              onTypeChange(
                value === "all" ? undefined : (value as EventTypeValue),
              )
            }
          >
            <SelectTrigger
              className="h-9 w-full lg:w-36"
              aria-label="按活动类型筛选"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部类型</SelectItem>
              {EVENT_TYPE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={publisher ?? "all"}
            onValueChange={(value) =>
              onPublisherChange(
                value === "all" ? undefined : (value as PublisherTypeValue),
              )
            }
          >
            <SelectTrigger
              className="h-9 w-full lg:w-36"
              aria-label="按发布者身份筛选"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部发布者</SelectItem>
              {PUBLISHER_TYPE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={sort ?? "start_asc"}
            onValueChange={(value) =>
              onSortChange(
                value === "start_asc" ? undefined : (value as SortValue),
              )
            }
          >
            <SelectTrigger className="h-9 w-full lg:w-36" aria-label="排序方式">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {hasFilters && (
        <div className="flex justify-end border-t border-border/60 pt-2">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-muted-foreground hover:text-foreground"
            onClick={handleClearAll}
          >
            清除筛选
          </Button>
        </div>
      )}
    </div>
  )
}
