Component({
  data: {
    selected: 0,
    list: [
      { pagePath: '/pages/library/library', text: '歌曲', icon: '♪' },
      { pagePath: '/pages/profile/profile', text: '我的', icon: '◉' },
    ],
  },

  methods: {
    onTabTap(e: WechatMiniprogram.CustomEvent) {
      const index = Number(e.currentTarget.dataset.index)
      const url = this.data.list[index].pagePath
      wx.switchTab({ url })
    },
  },
})
