import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import { createFileRoute, Link } from "@tanstack/react-router"
import * as React from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"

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
import { PasswordInput } from "@/components/ui/password-input"
import { authSearchSchema, safeRedirect, useAuth } from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"
import { handleError } from "@/utils"

const signupSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(1, "请填写昵称")
    .max(50, "昵称不能超过 50 个字符"),
  email: z
    .string()
    .trim()
    .min(1, "请填写邮箱")
    .max(255, "邮箱不能超过 255 个字符")
    .email("请输入有效的邮箱地址"),
  password: z
    .string()
    .min(8, "密码至少 8 位")
    .max(128, "密码不能超过 128 个字符"),
})

type SignupValues = z.infer<typeof signupSchema>

export const Route = createFileRoute("/_layout/signup")({
  component: SignupPage,
  validateSearch: authSearchSchema,
  head: () => ({
    meta: [{ title: "注册 · 拾刻" }],
  }),
})

function SignupPage() {
  const { register, user } = useAuth()
  const { redirect } = Route.useSearch()
  const { showErrorToast } = useCustomToast()
  const target = safeRedirect(redirect)

  const form = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    defaultValues: { full_name: "", email: "", password: "" },
    mode: "onTouched",
  })

  const signupMutation = useMutation({
    mutationFn: (values: SignupValues) =>
      register(values.full_name, values.email, values.password),
    onError: (error) => {
      handleError.call(showErrorToast, error)
    },
  })

  // register 内部已经自动登录，user 出现即注册并登录成功，回到 redirect 指向的站内页面。
  React.useEffect(() => {
    if (user) {
      window.location.replace(target)
    }
  }, [target, user])

  const onSubmit = (values: SignupValues) => {
    if (signupMutation.isPending) {
      return
    }
    signupMutation.mutate(values)
  }

  return (
    <section className="mx-auto w-full max-w-md space-y-8">
      <header className="space-y-3">
        <p className="text-xs font-medium tracking-[0.32em] text-ink-teal">
          账号
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">注册拾刻</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          注册后会自动登录。昵称会显示在你发布的活动和评论旁。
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
              name="full_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>昵称</FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="nickname"
                      placeholder="怎么称呼你"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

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
                      autoComplete="new-password"
                      placeholder="请输入密码"
                      error={fieldState.error?.message}
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    至少 8 位，建议同时包含字母和数字。
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <LoadingButton
              type="submit"
              className="w-full"
              loading={signupMutation.isPending}
            >
              注册并登录
            </LoadingButton>
          </form>
        </Form>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        已有账号？{" "}
        <Link
          to="/login"
          search={{ redirect }}
          className="font-medium text-ink-teal hover:underline"
        >
          去登录
        </Link>
      </p>
    </section>
  )
}
