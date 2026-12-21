import {
  L2WorkSessionFileListRequestSchema,
  L2WorkSessionFileSearchRequestSchema,
  L2WorkSessionFileGetRequestSchema,
  L2WorkSessionFileRevealRequestSchema,
  type L2WorkSessionFileListRequest,
  type L2WorkSessionFileListResponse,
  type L2WorkSessionFileSearchRequest,
  type L2WorkSessionFileSearchResponse,
  type L2WorkSessionFileGetRequest,
  type L2WorkSessionFileRevealRequest,
  type L2WorkSessionFileRevealResponse
} from '@common/l2_biz/work-session/l2-work-session-file-contract'
import {
  L3ProjectFileList,
  L3ProjectFileSearch,
  L3ProjectFileGet,
  L3ProjectFilePreview,
  L3ProjectFileReveal
} from '@common/l3_modules/project-files/l3-project-files-contract'
import {
  L3ProjectRequestError,
  requestL3Project
} from '@client/l3_modules/project-files/l3-project-reader'
import {
  l3PreviewLease,
  loadL3Preview,
  l3ImageBlob,
  downloadL3Preview,
  type L3PreviewResult,
  type L3Progress,
  type L3PreviewResource
} from '@client/l3_modules/project-files/l3-preview-resource'
export { L3ProjectRequestError as L2WorkSessionFileRequestError } from '@client/l3_modules/project-files/l3-project-reader'

export interface L2WorkSessionFilesBiz {
  list(
    input: L2WorkSessionFileListRequest,
    signal?: AbortSignal
  ): Promise<L2WorkSessionFileListResponse>
  search(
    input: L2WorkSessionFileSearchRequest,
    signal?: AbortSignal
  ): Promise<L2WorkSessionFileSearchResponse>
  get(
    input: L2WorkSessionFileGetRequest,
    signal?: AbortSignal,
    onProgress?: L3Progress
  ): Promise<L3PreviewResult>
  download(input: L2WorkSessionFileGetRequest): Promise<void>
  reveal(input: L2WorkSessionFileRevealRequest): Promise<L2WorkSessionFileRevealResponse>
}

export async function readL2WorkSessionImage(
  biz: L2WorkSessionFilesBiz,
  input: L2WorkSessionFileGetRequest,
  signal: AbortSignal
): Promise<Blob | null> {
  try {
    const content = await biz.get(input, signal)
    content.file?.release()
    if (content.kind !== 'image') throw new Error('该文件不是可展示的图片')
    return l3ImageBlob(content)
  } catch (error) {
    if (error instanceof L3ProjectRequestError && error.errorKey === 'errors:fileMissing') {
      return null
    }
    throw error
  }
}

export function createL2WorkSessionFilesBiz(clientId: string): L2WorkSessionFilesBiz {
  async function open(
    input: L2WorkSessionFileGetRequest,
    signal?: AbortSignal
  ): Promise<L3PreviewResource> {
    const { workId, cwd, path } = L2WorkSessionFileGetRequestSchema.parse(input)
    return l3PreviewLease(
      clientId,
      await requestL3Project(clientId, L3ProjectFilePreview, { workId, cwd, path }, signal)
    )
  }
  return {
    // 会话入口始终校验必需的 workId；不能因共享接口可省略而丢失来源保护。
    list: (input, signal) =>
      requestL3Project(
        clientId,
        L3ProjectFileList,
        L2WorkSessionFileListRequestSchema.parse(input),
        signal
      ),
    search: (input, signal) =>
      requestL3Project(
        clientId,
        L3ProjectFileSearch,
        L2WorkSessionFileSearchRequestSchema.parse(input),
        signal
      ),
    get: async (input, signal, onProgress) => {
      if (input.imagePreviewMode === 'thumbnail')
        return requestL3Project(
          clientId,
          L3ProjectFileGet,
          L2WorkSessionFileGetRequestSchema.parse(input),
          signal
        )
      return loadL3Preview(
        input.path,
        await open(input, signal),
        input.imagePreviewMode,
        signal,
        onProgress
      )
    },
    async download(input) {
      const file = await open(input)
      downloadL3Preview(file)
      // 原生下载没有开始回调，给浏览器留出接管请求的时间。
      setTimeout(file.release, 60000)
    },
    reveal: (input) =>
      requestL3Project(
        clientId,
        L3ProjectFileReveal,
        L2WorkSessionFileRevealRequestSchema.parse(input)
      )
  }
}
