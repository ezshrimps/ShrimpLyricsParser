import { API_BASE_URL, STORAGE_KEYS } from './constants/config'
import type { ParsedResult, LineTimestamp, SavedLyric } from './types/domain'

App<IAppOption>({
  globalData: {
    openId: null,
    credits: 100,
    creditLimit: null,
    audioContext: null,
    // Cross-page shared state for current song
    currentSongId: null,
    currentSong: null,
    currentResult: null,
    currentTimestamps: null,
  },

  onLaunch() {
    // Create audio context singleton
    this.globalData.audioContext = wx.createInnerAudioContext()
    this.globalData.audioContext.autoplay = false

    // Restore cached openId
    const cachedOpenId = wx.getStorageSync(STORAGE_KEYS.OPEN_ID)
    if (cachedOpenId) {
      this.globalData.openId = cachedOpenId
    }

    // WeChat login
    wx.login({
      success: (res) => {
        if (!res.code) return
        wx.request({
          url: API_BASE_URL + '/api/wx-login',
          method: 'POST',
          data: { code: res.code },
          success: (loginRes) => {
            const body = loginRes.data as { openId?: string; credits?: number; dailyBonus?: number }
            if (body.openId) {
              this.globalData.openId = body.openId
              this.globalData.credits = body.credits ?? 50
              wx.setStorageSync(STORAGE_KEYS.OPEN_ID, body.openId)
              console.log('[login] 登录成功，积分:', body.credits, 'openId:', body.openId.slice(0, 8) + '...')
              if (body.dailyBonus && body.dailyBonus > 0) {
                setTimeout(() => {
                  wx.showToast({ title: `每日登录奖励 +${body.dailyBonus} 积分 ⭐`, icon: 'none', duration: 3000 })
                }, 1000)
              }
              // Notify current page to refresh credits display
              const pages = getCurrentPages()
              const current = pages[pages.length - 1]
              if (current && typeof (current as any).fetchCredits === 'function') {
                ;(current as any).fetchCredits()
              }
            }
          },
          fail: (err) => {
            console.error('[login] 请求失败:', err)
          },
        })
      },
      fail: (err) => {
        console.error('[login] wx.login 失败:', err)
      },
    })
  },
})
