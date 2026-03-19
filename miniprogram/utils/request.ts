import { API_BASE_URL } from '../constants/config'

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE'
  data?: Record<string, unknown>
  headers?: Record<string, string>
}

interface ApiResponse<T> {
  data: T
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
          resolve({ data: res.data as T })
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
