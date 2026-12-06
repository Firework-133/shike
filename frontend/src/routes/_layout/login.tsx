import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import * as React from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { LoadingButton } from "@/components/ui/loading-button"
import { PasswordInput } from "@/components/ui/password-input"
import { authSearchSchema, safeRedirect, useAuth } from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "请填写邮箱")
    .max(255, "邮箱不能超过 255 个字符")
    .email("请输入有效的邮箱地址"),
  password: z.string().min(1, "请填写密码").max(128, "密码不能超过 128 个字符"),
})

type LoginValues = z.infer<typeof loginSchema>

export const Route = createFileRoute("/_layout/login")({
  component: LoginPage,
  validateSearch: authSearchSchema,
  head: () => ({
    meta: [{ title: "登录 · 拾刻" }],
  }),
})

function LoginPage() {
  const { login, user } = useAuth()
  const { redirect } = Route.useSearch()
  const { showErrorToast } = useCustomToast()
  const target = safeRedirect(redirect)

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    mode: "onTouched",
  })

  const loginMutation = useMutation({
    mutationFn: (values: LoginValues) => login(values.email, values.password),
    onError: (error) => {
      handleError.call(showErrorToast, error)
    },
  })

  // 登录成功后 user 才写入缓存，redirect 是任意站内路径、Typed Router 无法穷举，这里用整页跳转。
  React.useEffect(() => {
    if (user) {
      window.location.replace(target)
    }
  }, [target, user])

  const onSubmit = (values: LoginValues) => {
    if (loginMutation.isPending) {
      return
    }
    loginMutation.mutate(values)
  }

  return (
    <section className="mx-auto w-full max-w-md space-y-8">
      <header className="space-y-3">
        <p className="text-xs font-medium tracking-[0.32em] text-ink-teal">
          账号
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">登录拾刻</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          登录后可以发布活动、发表评论，并管理自己发布的内容。
        </p>
      </header>

      <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
        <Form {...form}>
          <form
            noValidate
            className="space-y-5"
            onSubmit={form.handleSubmit(onSubmit, () => {
              showErrorToast(
                "表单还有未填写或不符合规则的地方，请检查标红的提示。",
              )
            })}
          >
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>邮箱</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="password"
              render={({ field, fieldState }) => (
                <FormItem>
                  <FormLabel>密码</FormLabel>
                  <FormControl>
                    <PasswordInput
                      autoComplete="current-password"
                      placeholder="请输入密码"
                      error={fieldState.error?.message}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {target !== "/" && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                登录后将继续前往刚才访问的页面。
              </p>
            )}

            <LoadingButton
              type="submit"
              className="w-full"
              loading={loginMutation.isPending}
            >
              登录
            </LoadingButton>
          </form>
        </Form>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        还没有账号？{" "}
        <Link
          to="/signup"
          search={{ redirect }}
          className="font-medium text-ink-teal hover:underline"
        >
          立即注册
        </Link>
      </p>
    </section>
  )
}
