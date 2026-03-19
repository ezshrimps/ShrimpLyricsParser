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
import { API_BASE_URL, STORAGE_KEYS } from '../../constants/config'
import type { SavedLyric } from '../../types/domain'

const app = getApp<IAppOption>()

Page({
  data: {
    songs: [] as SavedLyric[],
    grammarCount: 0,
    showWelcome: false,
    loginLoading: false,
    uploadingId: '',
  },

  onLoad() {
    if (!hasWelcomed()) {
      this.setData({ showWelcome: true })
    }
    this.loadData()
    this.restoreCloud()
  },

  onShow() {
    this.loadData()
    this.getTabBar() && (this.getTabBar() as any).setData({ selected: 0 })
  },

  loadData() {
    const songs = sortedSongs(getSavedSongs())
    const grammarCount = getSavedGrammars().length
    this.setData({ songs, grammarCount })
  },

  restoreCloud() {
    if (!app.globalData.openId) return
    restoreCloudSongs().then(() => this.loadData())
    restoreCloudGrammars().then(() => {
      this.setData({ grammarCount: getSavedGrammars().length })
    })
  },

  onLoginReady() {
    this.restoreCloud()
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
