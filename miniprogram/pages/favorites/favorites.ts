import { getSavedGrammars, deleteGrammar, syncAllGrammars, restoreCloudGrammars } from '../../utils/storage'
import type { SavedGrammar } from '../../types/domain'

const POS_COLORS: Record<string, string> = {
  動詞: '#4A90E8', 名詞: '#E8634A', 形容詞: '#9B59B6',
  形容動詞: '#9B59B6', 副詞: '#27AE60', 数詞: '#E67E22',
  助詞: '#38BCD4', 接続詞: '#38BCD4', 感動詞: '#E8634A',
}

function getPosColor(pos: string): string {
  for (const key of Object.keys(POS_COLORS)) {
    if (pos.includes(key)) return POS_COLORS[key]
  }
  return '#EEC170'
}

Page({
  data: {
    grammars: [] as (SavedGrammar & { posColor: string })[],
    syncing: false,
  },

  onShow() {
    this.loadData()
  },

  loadData() {
    const raw = getSavedGrammars()
    const grammars = raw.map((g) => {
      const item = g as SavedGrammar & { posColor: string }
      item.posColor = getPosColor(g.unit.partOfSpeech)
      return item
    })
    this.setData({ grammars })
  },

  onDeleteTap(e: WechatMiniprogram.CustomEvent) {
    const { id, word } = e.currentTarget.dataset as { id: string; word: string }
    wx.showModal({
      title: '移除收藏',
      content: `确认移除「${word}」？`,
      confirmText: '移除',
      confirmColor: '#E8634A',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          deleteGrammar(id)
          this.loadData()
        }
      },
    })
  },

  onSyncTap() {
    if (this.data.syncing) return
    this.setData({ syncing: true })
    Promise.all([syncAllGrammars(), restoreCloudGrammars()])
      .then((results) => {
        const count = results[0]
        this.loadData()
        wx.showToast({ title: `已同步 ${count} 条`, icon: 'success' })
      })
      .catch(() => {
        wx.showToast({ title: '同步失败，请重试', icon: 'error' })
      })
      .finally(() => {
        this.setData({ syncing: false })
      })
  },

  onExportTap() {
    const grammars = this.data.grammars
    if (grammars.length === 0) return
    const header = '词,读音,罗马字,原型,词性,解释,出处'
    const rows = grammars.map((g) =>
      [g.unit.text, g.unit.hiragana, g.unit.romaji, g.unit.baseForm ?? '',
       g.unit.partOfSpeech, g.unit.explanation, g.sourceLine]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(','),
    )
    wx.setClipboardData({
      data: [header].concat(rows).join('\n'),
      success: () => wx.showToast({ title: `已复制 ${grammars.length} 条`, icon: 'success' }),
    })
  },
})
