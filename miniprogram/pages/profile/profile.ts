import { request } from '../../utils/request'
import { getSavedGrammars, getSavedSongs } from '../../utils/storage'
import { STORAGE_KEYS } from '../../constants/config'

const app = getApp<IAppOption>()

Page({
  data: {
    openId: '' as string,
    avatarUrl: '',
    nickname: '',
    credits: 100,
    grammarCount: 0,
    songCount: 0,
    redeemCode: '',
    isRedeeming: false,
    showClearConfirm: false,
  },

  onShow() {
    const g = app.globalData
    // Restore saved avatar/nickname
    const avatarUrl = wx.getStorageSync('profile_avatar') || ''
    const nickname  = wx.getStorageSync('profile_nickname') || ''
    this.setData({
      openId: g.openId || '',
      credits: g.credits,
      grammarCount: getSavedGrammars().length,
      songCount: getSavedSongs().length,
      avatarUrl,
      nickname,
    })
    this.getTabBar() && (this.getTabBar() as any).setData({ selected: 1 })

    // Refresh credits from server
    if (g.openId) {
      request<{ credits: number }>('/api/credits')
        .then((res) => {
          if (typeof res.data.credits === 'number') {
            app.globalData.credits = res.data.credits
            this.setData({ credits: res.data.credits })
          }
        })
        .catch(() => {})
    }
  },

  // ── Avatar ───────────────────────────────────────────────────

  onChooseAvatar(e: WechatMiniprogram.ButtonChooseAvatar) {
    const url = e.detail.avatarUrl
    this.setData({ avatarUrl: url })
    wx.setStorageSync('profile_avatar', url)
    wx.showToast({ title: '头像已更新', icon: 'success' })
  },

  onNicknameInput(e: WechatMiniprogram.Input) {
    this.setData({ nickname: e.detail.value })
  },

  onNicknameBlur(e: WechatMiniprogram.InputBlur) {
    const name = e.detail.value.trim()
    if (name) {
      wx.setStorageSync('profile_nickname', name)
      wx.showToast({ title: '昵称已保存', icon: 'success' })
    }
  },

  // ── Redeem ──────────────────────────────────────────────────

  onRedeemInput(e: WechatMiniprogram.Input) {
    this.setData({ redeemCode: e.detail.value })
  },

  onRedeemTap() {
    const { redeemCode, isRedeeming } = this.data
    if (!redeemCode.trim() || isRedeeming) return
    if (!this.data.openId) {
      wx.showToast({ title: '请先登录', icon: 'error' })
      return
    }
    this.setData({ isRedeeming: true })

    request<{ credits: number; newBalance: number }>('/api/redeem', {
      method: 'POST',
      data: { code: redeemCode.trim() },
    })
      .then((res) => {
        const { credits, newBalance } = res.data
        app.globalData.credits = newBalance
        this.setData({ credits: newBalance, redeemCode: '', isRedeeming: false })
        wx.showToast({ title: `兑换成功！+${credits} 积分`, icon: 'success', duration: 2500 })
      })
      .catch((err) => {
        this.setData({ isRedeeming: false })
        const msg = (err && err.data && (err.data as any).error) || '激活码无效或已使用'
        wx.showToast({ title: msg, icon: 'error', duration: 2500 })
      })
  },

  // ── Navigation ───────────────────────────────────────────────

  onCreditInfoTap() {
    wx.showModal({
      title: '积分规则',
      content:
        '✦ 搜索歌曲：免费\n\n' +
        '✦ 新建歌曲：前 3 首免费，之后每首 20 积分\n\n' +
        '✦ AI 语法解析：每行 3 积分\n\n' +
        '✦ 每首歌前 30% 的歌词行免费解析\n\n' +
        '新用户注册赠送 50 积分。',
      showCancel: false,
      confirmText: '知道了',
    })
  },

  onRechargeTap() {
    wx.navigateTo({ url: '/pages/recharge/recharge' })
  },

  onFavoritesTap() {
    wx.navigateTo({ url: '/pages/favorites/favorites' })
  },

  // ── Share ────────────────────────────────────────────────────

  onShareAppMessage() {
    return {
      title: '虾学日语歌 — 边听歌边学日语！',
      path: '/pages/library/library',
    }
  },

  onShareTap() {
    wx.showShareMenu({ withShareTicket: false, menus: ['shareAppMessage'] })
  },

  // ── Clear cache ──────────────────────────────────────────────

  onClearCacheTap() {
    wx.showModal({
      title: '清除本地缓存',
      content: '将删除所有已保存的歌曲和语法记录，积分和登录状态不受影响。确定吗？',
      confirmText: '清除',
      confirmColor: '#E8634A',
      success: (res) => {
        if (!res.confirm) return
        // Keep openId and profile data, clear songs/grammar
        const openId   = wx.getStorageSync(STORAGE_KEYS.OPEN_ID)
        const avatar   = wx.getStorageSync('profile_avatar')
        const nickname = wx.getStorageSync('profile_nickname')
        const welcomed = wx.getStorageSync('jlp_welcomed')
        wx.clearStorageSync()
        if (openId)   wx.setStorageSync(STORAGE_KEYS.OPEN_ID, openId)
        if (avatar)   wx.setStorageSync('profile_avatar', avatar)
        if (nickname) wx.setStorageSync('profile_nickname', nickname)
        if (welcomed) wx.setStorageSync('jlp_welcomed', welcomed)
        this.setData({ grammarCount: 0, songCount: 0 })
        wx.showToast({ title: '缓存已清除', icon: 'success' })
      },
    })
  },

  // ── Logout ───────────────────────────────────────────────────

  onLogoutTap() {
    wx.showModal({
      title: '退出登录',
      content: '退出后积分记录保留，下次登录可继续使用。确定退出吗？',
      confirmText: '退出',
      confirmColor: '#E8634A',
      success: (res) => {
        if (!res.confirm) return
        wx.removeStorageSync(STORAGE_KEYS.OPEN_ID)
        app.globalData.openId = null
        app.globalData.credits = 0
        this.setData({ openId: '', credits: 0 })
        wx.showToast({ title: '已退出登录', icon: 'success' })
      },
    })
  },

  onLoginTap() {
    wx.login({
      success: (res) => {
        if (!res.code) return
        wx.request({
          url: require('../../constants/config').API_BASE_URL + '/api/wx-login',
          method: 'POST',
          data: { code: res.code },
          success: (r) => {
            const body = r.data as { openId?: string; credits?: number }
            if (body.openId) {
              app.globalData.openId = body.openId
              app.globalData.credits = body.credits ?? 0
              wx.setStorageSync(STORAGE_KEYS.OPEN_ID, body.openId)
              this.setData({ openId: body.openId, credits: body.credits ?? 0 })
              wx.showToast({ title: '登录成功', icon: 'success' })
            }
          },
          fail: () => {
            wx.showToast({ title: '登录失败，请重试', icon: 'error' })
          },
        })
      },
      fail: () => {
        wx.showToast({ title: '登录失败，请重试', icon: 'error' })
      },
    })
  },
})
