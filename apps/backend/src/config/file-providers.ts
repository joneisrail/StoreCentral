import type { InputConfigModules } from "@medusajs/framework/types"

type FileEnv = Record<string, string | undefined>

function clean(value: string | undefined): string | undefined {
  const trimmed = value?.trim()
  return trimmed ? trimmed : undefined
}

/**
 * File Module entry that stores uploads (product images, CSV exports) in a
 * Cloudflare R2 bucket via the S3-compatible file provider, or null when
 * R2_BUCKET is absent or blank so the backend falls back to Medusa's default
 * local file provider (uploads land on local disk under .medusa/server,
 * which is fine for a dev machine but is lost on every container recreate
 * in production -- see docs/ops/runbook.md).
 *
 * R2 has no concept of regions the S3 SDK needs to sign requests with, so
 * `region` is a fixed "auto" per Cloudflare's own S3-compatibility docs, not
 * an env var.
 */
export function buildFileModule(env: FileEnv): InputConfigModules[number] | null {
  const bucket = clean(env.R2_BUCKET)
  const endpoint = clean(env.R2_ENDPOINT)
  const accessKeyId = clean(env.R2_ACCESS_KEY_ID)
  const secretAccessKey = clean(env.R2_SECRET_ACCESS_KEY)
  const fileUrl = clean(env.R2_PUBLIC_URL)

  if (!bucket || !endpoint || !accessKeyId || !secretAccessKey || !fileUrl) {
    return null
  }

  return {
    resolve: "@medusajs/medusa/file",
    options: {
      providers: [
        {
          resolve: "@medusajs/file-s3",
          id: "r2",
          options: {
            file_url: fileUrl,
            access_key_id: accessKeyId,
            secret_access_key: secretAccessKey,
            region: "auto",
            bucket,
            endpoint,
          },
        },
      ],
    },
  }
}
