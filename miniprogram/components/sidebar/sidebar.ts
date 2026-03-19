import type { SavedLyric, SavedGrammar } from '../../types/domain'
import { sortedSongs } from '../../utils/storage'

Component({
  properties: {
    songs: {
      type: Array,
      value: [] as SavedLyric[],
    },
    grammars: {
      type: Array,
      value: [] as SavedGrammar[],
    },
    currentSongId: { type: String, value: '' },
    activeTab: { type: String, value: 'songs' },
    topOffset: { type: Number, value: 52 },
  },

  data: {
    renamingId: '',
    renameValue: '',
    sortedSongs: [] as SavedLyric[],
    pinnedSongs: [] as SavedLyric[],
    regularSongs: [] as SavedLyric[],
    hasPinned: false,
    hasRegular: false,
  },

  observers: {
    songs(songs: SavedLyric[]) {
      const sorted = sortedSongs(songs)
      const pinnedSongs = sorted.filter((s) => s.pinned)
      const regularSongs = sorted.filter((s) => !s.pinned)
      this.setData({
        sortedSongs: sorted,
        pinnedSongs,
        regularSongs,
        hasPinned: pinnedSongs.length > 0,
        hasRegular: regularSongs.length > 0,
      })
    },
  },

  methods: {
    switchTab(e: WechatMiniprogram.CustomEvent<{ tab: string }>) {
      const tab = (e.currentTarget.dataset as { tab: string }).tab
      this.triggerEvent('tabchange', { tab })
    },

    onSongTap(e: WechatMiniprogram.CustomEvent) {
      const { id } = e.currentTarget.dataset as { id: string }
      if (this.data.renamingId) return
      this.triggerEvent('songselect', { id })
    },

    onPinTap(e: WechatMiniprogram.CustomEvent) {
      const { id } = e.currentTarget.dataset as { id: string }
      e.stopPropagation?.()
      this.triggerEvent('pintoggle', { id })
    },

    onEditTap(e: WechatMiniprogram.CustomEvent) {
      const { id, title } = e.currentTarget.dataset as { id: string; title: string }
      e.stopPropagation?.()
      this.setData({ renamingId: id, renameValue: title })
    },

    onDeleteTap(e: WechatMiniprogram.CustomEvent) {
      const { id } = e.currentTarget.dataset as { id: string }
      e.stopPropagation?.()
      wx.showModal({
        title: '删除歌曲',
        content: '确认删除这首歌曲？',
        confirmText: '删除',
        confirmColor: '#E8634A',
        success: (res) => {
          if (res.confirm) {
            this.triggerEvent('songdelete', { id })
          }
        },
      })
    },

    onRenameInput(e: WechatMiniprogram.Input) {
      this.setData({ renameValue: e.detail.value })
    },

    onRenameConfirm() {
      this.submitRename()
    },

    onRenameBlur() {
      this.submitRename()
    },

    submitRename() {
      const { renamingId, renameValue } = this.data
      if (!renamingId) return
      if (renameValue.trim()) {
        this.triggerEvent('songrename', { id: renamingId, title: renameValue.trim() })
      }
      this.setData({ renamingId: '', renameValue: '' })
    },

    onNewSong() {
      this.triggerEvent('newsong')
    },

    onDeleteGrammar(e: WechatMiniprogram.CustomEvent) {
      const { id } = e.currentTarget.dataset as { id: string }
      this.triggerEvent('grammardelete', { id })
    },

    onExportGrammar() {
      this.triggerEvent('grammarexport')
    },

    noop() {
      // Prevent event propagation
    },
  },
})
