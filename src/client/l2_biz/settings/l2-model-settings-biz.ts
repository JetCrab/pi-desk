import {
  L2ModelNativeConfigSchema,
  type L2ModelNativeConfig,
  L2ModelCatalogListRequestSchema,
  L2ModelCatalogListResponseSchema,
  L2ModelSettingsGetResponseSchema,
  L2ModelSettingsPreviewResponseSchema,
  L2ModelSettingsReplaceRequestSchema,
  L2ModelSettingsReplaceResponseSchema,
  L2ProjectModelDefaultGetResponseSchema,
  L2ProjectModelDefaultReplaceRequestSchema,
  L2ProjectModelDefaultReplaceResponseSchema,
  type L2ModelCatalogListRequest,
  type L2ModelCatalogListResponse,
  type L2ModelSettingsGetResponse,
  type L2ModelSettingsPreviewResponse,
  type L2ModelSettingsReplaceRequest,
  type L2ProjectModelDefaultGetResponse,
  type L2ProjectModelDefaultReplaceRequest
} from '@common/l2_biz/model-settings/l2-model-settings-contract'
import {
  L2CapabilityModeDefaultsGetRequestSchema,
  L2CapabilityModeDefaultsGetResponseSchema,
  L2CapabilityModeDefaultsReplaceRequestSchema,
  L2CapabilityModeDefaultsReplaceResponseSchema,
  type L2CapabilityModeDefaultsGetResponse,
  type L2CapabilityModeDefaultsReplaceRequest
} from '@common/l2_biz/capability-modes/l2-capability-modes-contract'
import { L2PiDirectoryListResponseSchema } from '@common/l2_biz/pi-session/l2-pi-session-contract'
import type { z } from 'zod'
import { requestL4Api as request } from '@client/l4_foundation/lib/l4-api-request'
import { copyL4BrowserText } from '@client/l4_foundation/lib/l4-browser-clipboard'
import { saveL4PiDirectoriesCache } from '@client/l4_foundation/storage/l4-pi-directory-cache'
import { saveL2ProjectModelDefaultCache } from './l2-model-settings-cache'

export function copyL2ModelId(modelId: string): Promise<boolean> {
  return copyL4BrowserText(modelId)
}

export interface L2ModelSettingsBiz {
  parseNativeConfig: (text: string) => L2ModelNativeConfig
  getSettings: () => Promise<L2ModelSettingsGetResponse>
  previewSettings: (input: L2ModelSettingsReplaceRequest) => Promise<L2ModelSettingsPreviewResponse>
  replaceSettings: (input: L2ModelSettingsReplaceRequest) => Promise<void>
  listCatalog: (input: L2ModelCatalogListRequest) => Promise<L2ModelCatalogListResponse>
  listDirectories: () => Promise<z.infer<typeof L2PiDirectoryListResponseSchema>>
  getProjectDefault: (cwd: string) => Promise<L2ProjectModelDefaultGetResponse>
  replaceProjectDefault: (input: L2ProjectModelDefaultReplaceRequest) => Promise<void>
  getCapabilityModeDefault: (cwd: string | null) => Promise<L2CapabilityModeDefaultsGetResponse>
  replaceCapabilityModeDefault: (input: L2CapabilityModeDefaultsReplaceRequest) => Promise<void>
}

export interface L2ProjectDefaultChanges {
  model?: L2ProjectModelDefaultReplaceRequest
  mode?: L2CapabilityModeDefaultsReplaceRequest
}

export async function saveL2ProjectDefaultChanges(
  biz: Pick<L2ModelSettingsBiz, 'replaceProjectDefault' | 'replaceCapabilityModeDefault'>,
  changes: L2ProjectDefaultChanges
): Promise<{
  model: PromiseSettledResult<void> | null
  mode: PromiseSettledResult<void> | null
}> {
  const [model, mode] = await Promise.allSettled([
    changes.model ? biz.replaceProjectDefault(changes.model) : Promise.resolve(),
    changes.mode ? biz.replaceCapabilityModeDefault(changes.mode) : Promise.resolve()
  ])
  return {
    model: changes.model ? model : null,
    mode: changes.mode ? mode : null
  }
}

function parseSettingsInput(input: L2ModelSettingsReplaceRequest): L2ModelSettingsReplaceRequest {
  const parsed = L2ModelSettingsReplaceRequestSchema.safeParse(input)
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.at(-1)
    if (field === 'modelId') {
      throw new Error('请填写模型 ID 后再保存配置。')
    }
    if (field === 'provider') {
      throw new Error('请填写 Provider ID 后再保存配置。')
    }
    throw new Error('模型配置不完整或格式不正确，请检查必填字段和数值。')
  }
  return parsed.data
}

export function createL2ModelSettingsBiz(clientId: string): L2ModelSettingsBiz {
  let settingsRequest: Promise<L2ModelSettingsGetResponse> | null = null
  return {
    parseNativeConfig(text): L2ModelNativeConfig {
      const value: unknown = JSON.parse(text)
      return L2ModelNativeConfigSchema.parse(value)
    },
    getSettings(): Promise<L2ModelSettingsGetResponse> {
      if (!settingsRequest) {
        settingsRequest = request(
          clientId,
          '/api/model-settings/get',
          {},
          L2ModelSettingsGetResponseSchema
        ).finally(() => {
          settingsRequest = null
        })
      }
      return settingsRequest
    },
    previewSettings: (input) =>
      request(
        clientId,
        '/api/model-settings/preview',
        parseSettingsInput(input),
        L2ModelSettingsPreviewResponseSchema
      ),
    async replaceSettings(input): Promise<void> {
      await request(
        clientId,
        '/api/model-settings/replace',
        parseSettingsInput(input),
        L2ModelSettingsReplaceResponseSchema
      )
    },
    listCatalog: (input) =>
      request(
        clientId,
        '/api/model-catalog/list',
        L2ModelCatalogListRequestSchema.parse(input),
        L2ModelCatalogListResponseSchema
      ),
    async listDirectories(): Promise<z.infer<typeof L2PiDirectoryListResponseSchema>> {
      const response = await request(
        clientId,
        '/api/pi/directories/list',
        { forceRefresh: false },
        L2PiDirectoryListResponseSchema
      )
      saveL4PiDirectoriesCache(response)
      return response
    },
    async getProjectDefault(cwd): Promise<L2ProjectModelDefaultGetResponse> {
      const response = await request(
        clientId,
        '/api/project-model-default/get',
        { cwd },
        L2ProjectModelDefaultGetResponseSchema
      )
      saveL2ProjectModelDefaultCache(response)
      return response
    },
    async replaceProjectDefault(input): Promise<void> {
      await request(
        clientId,
        '/api/project-model-default/replace',
        L2ProjectModelDefaultReplaceRequestSchema.parse(input),
        L2ProjectModelDefaultReplaceResponseSchema
      )
    },
    getCapabilityModeDefault: (cwd) =>
      request(
        clientId,
        '/api/capability-mode-defaults/get',
        L2CapabilityModeDefaultsGetRequestSchema.parse({ cwd }),
        L2CapabilityModeDefaultsGetResponseSchema
      ),
    async replaceCapabilityModeDefault(input): Promise<void> {
      await request(
        clientId,
        '/api/capability-mode-defaults/replace',
        L2CapabilityModeDefaultsReplaceRequestSchema.parse(input),
        L2CapabilityModeDefaultsReplaceResponseSchema
      )
    }
  }
}
