Component({
  properties: {
    credits: { type: Number, value: -1 },
    creditLimit: { type: Number, value: 0 },
    isLoggedIn: { type: Boolean, value: false },
    avatarUrl: { type: String, value: '' },
  },

  data: {
    statusBarHeight: 0,
    headerHeight: 44,
    rightPadding: 16,
    lowCredits: false,
    creditsText: '',
  },

  observers: {
    credits(credits: number) {
      this.setData({
        lowCredits: credits >= 0 && credits <= 3,
        creditsText: this.computeCreditsText(credits, this.data.creditLimit),
      })
    },

    creditLimit(limit: number) {
      this.setData({
        creditsText: this.computeCreditsText(this.data.credits, limit),
      })
    },
  },

  lifetimes: {
    attached() {
      const sysInfo = wx.getSystemInfoSync()
      const menuBtn = wx.getMenuButtonBoundingClientRect()
      const statusBarHeight = sysInfo.statusBarHeight ?? 20
      // headerHeight mirrors the distance from status bar bottom to menu button bottom + same margin
      const navBarHeight = (menuBtn.top - statusBarHeight) * 2 + menuBtn.height
      const headerHeight = Math.max(44, navBarHeight)
      const rightPadding = sysInfo.screenWidth - menuBtn.left + 8
      const totalHeight = statusBarHeight + headerHeight

      this.setData({ statusBarHeight, headerHeight, rightPadding })
      this.triggerEvent('heightchange', { height: totalHeight })
    },
  },

  methods: {
    computeCreditsText(credits: number, limit: number): string {
      if (credits < 0) return ''
      if (limit > 0) return `${credits} / ${limit}`
      return String(credits)
    },

    onMenuToggle() {
      this.triggerEvent('menutoggle')
    },

    onNewSong() {
      this.triggerEvent('newsong')
    },

    onRedeem() {
      this.triggerEvent('redeem')
    },

    onLogin() {
      this.triggerEvent('login')
    },
  },
})
