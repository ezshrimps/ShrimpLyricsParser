import { API_BASE_URL } from '../constants/config'

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE'
  data?: Record<string, unknown>
  headers?: Record<string, string>
}

interface ApiResponse<T> {
  data: T
  creditsRemaining: number
  creditsLimit: number | null
}

function getOpenId(): string {
  return wx.getStorageSync('jlp_open_id') || ''
}

export function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiResponse<T>> {
  return new Promise((resolve, reject) => {
    wx.request({
      url: API_BASE_URL + path,
      method: options.method ?? 'GET',
      data: options.data,
      header: Object.assign({
        'Content-Type': 'application/json',
        'X-Wx-OpenId': getOpenId(),
      }, options.headers),
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          const header = res.header as Record<string, string>
          resolve({
            data: res.data as T,
            creditsRemaining: Number(header['X-Credits-Remaining'] ?? header['x-credits-remaining'] ?? -1),
            creditsLimit: header['X-Credits-Limit'] != null
              ? Number(header['X-Credits-Limit'])
              : (header['x-credits-limit'] != null ? Number(header['x-credits-limit']) : null),
          })
        } else {
          reject({ statusCode: res.statusCode, data: res.data })
        }
      },
      fail(err) {
        reject(err)
      },
    })
  })
}

export function uploadAudio(
  filePath: string,
  extraData: Record<string, string>,
): Promise<{ timestamps: import('../types/domain').LineTimestamp[] }> {
  return new Promise((resolve, reject) => {
    wx.uploadFile({
      url: API_BASE_URL + '/api/align',
      filePath,
      name: 'audio',
      formData: extraData,
      header: {
        'X-Wx-OpenId': getOpenId(),
      },
      success(res) {
        try {
          const parsed = JSON.parse(res.data)
          resolve(parsed)
        } catch {
          reject(new Error('响应解析失败'))
        }
      },
      fail: reject,
    })
  })
}
