import 'server-only'
import { L3ProjectFilePreview } from '@common/l3_modules/project-files/l3-project-files-contract'
import {
  openL4PreviewResource,
  readL4PreviewResource,
  releaseL4PreviewResource
} from '@server/l4_foundation/file/l4-preview-resource'
import {
  createL4ApiErrorResponse,
  createL4ApiSuccessResponse
} from '@server/l4_foundation/http/l4-api-response'
import { readL4ClientId } from '@server/l4_foundation/http/l4-client-id'
import { createL1ProjectRoute } from './l1-project-route'

export async function postL1ProjectPreview(request: Request): Promise<Response> {
  const clientId = readL4ClientId(request)
  if (!clientId) return createL4ApiErrorResponse(400, '缺少有效的页面标识')
  const release = new URL(request.url).searchParams.get('release')
  if (release) {
    releaseL4PreviewResource(release, clientId)
    return createL4ApiSuccessResponse({})
  }
  return createL1ProjectRoute(L3ProjectFilePreview, (input, _signal, isCurrent) =>
    openL4PreviewResource(input, clientId, isCurrent)
  )(request)
}

export async function getL1ProjectPreview(request: Request, resource: string[]): Promise<Response> {
  try {
    const result = await readL4PreviewResource(request, resource)
    if (result) return result
  } catch (cause) {
    if (request.signal.aborted) return new Response(null, { status: 499 })
    if (!(cause instanceof Error && 'code' in cause && cause.code === 'ENOENT'))
      console.warn('[Pi Desk][文件预览] 读取资源失败', cause)
  }
  return createL4ApiErrorResponse(404, '预览资源不存在或已过期')
}
