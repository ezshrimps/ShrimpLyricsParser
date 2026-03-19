Component({
  properties: {
    isLoggedIn: { type: Boolean, value: false },
    avatarUrl: { type: String, value: '' },
  },

  data: {
    statusBarHeight: 0,
    headerHeight: 44,
    rightPadding: 16,
  },

  lifetimes: {
    attached() {
      const sysInfo = wx.getSystemInfoSync()
      const menuBtn = wx.getMenuButtonBoundingClientRect()
      const statusBarHeight = sysInfo.statusBarHeight ?? 20
      const navBarHeight = (menuBtn.top - statusBarHeight) * 2 + menuBtn.height
      const headerHeight = Math.max(44, navBarHeight)
      const rightPadding = sysInfo.screenWidth - menuBtn.left + 8
      const totalHeight = statusBarHeight + headerHeight

      this.setData({ statusBarHeight, headerHeight, rightPadding })
      this.triggerEvent('heightchange', { height: totalHeight })
    },
  },

  methods: {
    onMenuToggle() {
      this.triggerEvent('menutoggle')
    },

    onNewSong() {
      this.triggerEvent('newsong')
    },

    onLogin() {
      this.triggerEvent('login')
    },
  },
})
