import { getSavedGrammars, getSavedSongs } from '../../utils/storage'
import { STORAGE_KEYS } from '../../constants/config'
import { API_BASE_URL } from '../../constants/config'

const app = getApp<IAppOption>()

Page({
  data: {
    openId: '' as string,
    avatarUrl: '',
    nickname: '',
    grammarCount: 0,
    songCount: 0,
    showClearConfirm: false,
  },

  onShow() {
    const g = app.globalData
    const avatarUrl = wx.getStorageSync('profile_avatar') || ''
    const nickname  = wx.getStorageSync('profile_nickname') || ''
    this.setData({
      openId: g.openId || '',
      grammarCount: getSavedGrammars().length,
      songCount: getSavedSongs().length,
      avatarUrl,
      nickname,
    })
    this.getTabBar() && (this.getTabBar() as any).setData({ selected: 1 })
  },

  // ── Avatar ───────────────────────────────────────────────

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

  // ── Navigation ───────────────────────────────────────────

  onFavoritesTap() {
    wx.navigateTo({ url: '/pages/favorites/favorites' })
  },

  // ── Share ────────────────────────────────────────────────

  onShareAppMessage() {
    return {
      title: '虾学日语歌 — 边听歌边学日语！',
      path: '/pages/library/library',
    }
  },

  onShareTap() {
    wx.showShareMenu({ withShareTicket: false, menus: ['shareAppMessage'] })
  },

  // ── Clear cache ──────────────────────────────────────────

  onClearCacheTap() {
    wx.showModal({
      title: '清除本地缓存',
      content: '将删除所有已保存的歌曲和语法记录。确定吗？',
      confirmText: '清除',
      confirmColor: '#E8634A',
      success: (res) => {
        if (!res.confirm) return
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

  // ── Logout ───────────────────────────────────────────────

  onLogoutTap() {
    wx.showModal({
      title: '退出登录',
      content: '确定退出登录吗？',
      confirmText: '退出',
      confirmColor: '#E8634A',
      success: (res) => {
        if (!res.confirm) return
        wx.removeStorageSync(STORAGE_KEYS.OPEN_ID)
        app.globalData.openId = null
        this.setData({ openId: '' })
        wx.showToast({ title: '已退出登录', icon: 'success' })
      },
    })
  },

  onLoginTap() {
    wx.login({
      success: (res) => {
        if (!res.code) return
        wx.request({
          url: API_BASE_URL + '/api/wx-login',
          method: 'POST',
          data: { code: res.code },
          success: (r) => {
            const body = r.data as { openId?: string }
            if (body.openId) {
              app.globalData.openId = body.openId
              wx.setStorageSync(STORAGE_KEYS.OPEN_ID, body.openId)
              this.setData({ openId: body.openId })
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
