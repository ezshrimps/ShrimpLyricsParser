import {
  getSavedSongs,
  sortedSongs,
  deleteSong,
  pinToggleSong,
  getSavedGrammars,
  hasWelcomed,
  markWelcomed,
  uploadSong,
  restoreCloudSongs,
  restoreCloudGrammars,
} from '../../utils/storage'
import { request } from '../../utils/request'
import { API_BASE_URL, STORAGE_KEYS } from '../../constants/config'
import type { SavedLyric } from '../../types/domain'

const app = getApp<IAppOption>()

Page({
  data: {
    songs: [] as SavedLyric[],
    grammarCount: 0,
    credits: 100,
    creditLimit: null as number | null,
    isLoggedIn: false,
    showWelcome: false,
    loginLoading: false,
    uploadingId: '',
  },

  onLoad() {
    // Show welcome only on very first open
    if (!hasWelcomed()) {
      this.setData({ showWelcome: true })
    }
    this.fetchCredits()
  },

  onShow() {
    // Refresh list every time page becomes visible (e.g. after returning from lyrics/add)
    this.loadData()
    // Sync credits from globalData if already fetched
    if (app.globalData.credits >= 0) {
      this.setData({ credits: app.globalData.credits, creditLimit: app.globalData.creditLimit })
    }
    // Sync tab bar selected state
    this.getTabBar() && (this.getTabBar() as any).setData({ selected: 0 })
  },

  loadData() {
    const songs = sortedSongs(getSavedSongs())
    const grammarCount = getSavedGrammars().length
    this.setData({ songs, grammarCount })
  },

  fetchCredits() {
    const openId = wx.getStorageSync('jlp_open_id')
    if (!openId) {
      return
    }
    request<{ credits: number }>('/api/credits')
      .then((res) => {
        const credits = res.data.credits
        if (typeof credits !== 'number') return
        app.globalData.credits = credits
        this.setData({ credits, isLoggedIn: true })
        // Restore cloud data after confirmed login
        restoreCloudSongs().then(() => this.loadData())
        restoreCloudGrammars().then(() => {
          this.setData({ grammarCount: getSavedGrammars().length })
        })
      })
      .catch(() => {})
  },

  // ── Welcome ──────────────────────────────────────────────

  onWelcomeClose() {
    if (this.data.loginLoading) return
    this.setData({ loginLoading: true })
    markWelcomed()

    wx.login({
      success: (res) => {
        if (!res.code) {
          this._afterLogin()
          return
        }
        wx.request({
          url: API_BASE_URL + '/api/wx-login',
          method: 'POST',
          data: { code: res.code },
          success: (loginRes) => {
            const body = loginRes.data as { openId?: string }
            if (body.openId) {
              app.globalData.openId = body.openId
              wx.setStorageSync(STORAGE_KEYS.OPEN_ID, body.openId)
            }
          },
          complete: () => this._afterLogin(),
        })
      },
      fail: () => this._afterLogin(),
    })
  },

  _afterLogin() {
    this.setData({ showWelcome: false, loginLoading: false })
    wx.navigateTo({ url: '/pages/add/add' })
  },

  // ── Navigation ───────────────────────────────────────────

  onAddTap() {
    wx.navigateTo({ url: '/pages/add/add' })
  },

  onSongTap(e: WechatMiniprogram.CustomEvent) {
    const { id } = e.currentTarget.dataset as { id: string }
    const song = this.data.songs.find((s) => s.id === id)
    if (!song) return

    // Store in globalData for the lyrics page
    app.globalData.currentSongId = song.id
    app.globalData.currentSong = song
    app.globalData.currentResult = song.parsedResult || null
    app.globalData.currentTimestamps = song.timestamps || null

    wx.navigateTo({ url: '/pages/lyrics/lyrics' })
  },

  onFavoritesTap() {
    wx.navigateTo({ url: '/pages/favorites/favorites' })
  },

  // ── Song actions ─────────────────────────────────────────

  onUploadTap(e: WechatMiniprogram.CustomEvent) {
    const { id } = e.currentTarget.dataset as { id: string }
    if (this.data.uploadingId) return
    this.setData({ uploadingId: id })
    uploadSong(id)
      .then(() => {
        this.loadData()
        wx.showToast({ title: '已上传云端', icon: 'success' })
      })
      .catch(() => {
        wx.showToast({ title: '上传失败，请重试', icon: 'error' })
      })
      .finally(() => {
        this.setData({ uploadingId: '' })
      })
  },

  onPinTap(e: WechatMiniprogram.CustomEvent) {
    const { id } = e.currentTarget.dataset as { id: string }
    pinToggleSong(id)
    this.loadData()
  },

  onDeleteTap(e: WechatMiniprogram.CustomEvent) {
    const { id, title } = e.currentTarget.dataset as { id: string; title: string }
    wx.showModal({
      title: '删除歌曲',
      content: `确认删除「${title}」？`,
      confirmText: '删除',
      confirmColor: '#E8634A',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          deleteSong(id)
          // If this was the current song, clear globalData
          if (app.globalData.currentSongId === id) {
            app.globalData.currentSongId = null
            app.globalData.currentSong = null
            app.globalData.currentResult = null
            app.globalData.currentTimestamps = null
          }
          this.loadData()
        }
      },
    })
  },
})
