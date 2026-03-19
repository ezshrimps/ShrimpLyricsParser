const TIERS = [
  { id: 1, price: 6,  credits: 75,   equiv: '约3首歌',   bonus: 0,   tag: '',      tagType: '' },
  { id: 2, price: 18, credits: 320,  equiv: '约16首歌',  bonus: 18,  tag: '🔥 热门', tagType: 'hot' },
  { id: 3, price: 30, credits: 750,  equiv: '约37首歌',  bonus: 100, tag: '💎 推荐', tagType: 'rec' },
  { id: 4, price: 98, credits: 5000, equiv: '约250首歌', bonus: 300, tag: '👑 超值', tagType: 'vip' },
]

// Replace with your own WeChat ID
const SERVICE_WECHAT_ID = 'CHUXiA_0613'

Page({
  data: {
    tiers: TIERS,
    selectedTier: 0,
    selectedPrice: 0,
    breakdown: [] as { label: string; val: string }[],
    faqs: [
      { q: '积分怎么用？', a: '新建歌曲 20 积分（前 3 首免费），AI 语法解析每行 3 积分，每首歌前 30% 歌词行免费解析。' },
      { q: '首次充值有什么优惠？', a: '首次充值额外赠送 100 积分！联系客服时注明「首充」即可，仅限每人一次。' },
      { q: '积分会过期吗？', a: '不会，积分永久有效，充值后放心使用。' },
      { q: '如何完成充值？', a: '点击「联系客服充值」后，发送「充值 + 档位价格」，收到确认后积分将在 5 分钟内到账。' },
      { q: '支持退款吗？', a: '虚拟积分一经充值暂不支持退款，请按需选择合适档位。' },
    ],
  },

  onTierTap(e: WechatMiniprogram.CustomEvent) {
    const id = Number(e.currentTarget.dataset.id)
    const tier = TIERS.find(t => t.id === id)
    if (!tier) return

    const perSong = tier.price / (tier.credits / 20)
    const breakdown = [
      { label: '积分数量', val: `${tier.credits} 积分` },
      { label: '单价', val: `¥${(tier.price / tier.credits).toFixed(3)} / 积分` },
      { label: '可新建歌曲', val: `约 ${Math.floor(tier.credits / 20)} 首` },
      { label: '可解析语法行', val: `约 ${Math.floor(tier.credits / 3)} 行` },
      { label: '相当于每首歌', val: `¥${perSong.toFixed(2)}` },
    ]

    this.setData({ selectedTier: id, selectedPrice: tier.price, breakdown })
  },

  onRechargeTap() {
    if (!this.data.selectedTier) return
    const tier = TIERS.find(t => t.id === this.data.selectedTier)
    if (!tier) return

    wx.showModal({
      title: '联系客服充值',
      content: `请添加客服微信：${SERVICE_WECHAT_ID}  发送「充值 ¥${tier.price} ${tier.credits}积分」，核实付款后 5 分钟内到账。`,
      confirmText: '复制微信',
      cancelText: '取消',
      success: (res) => {
        if (res.confirm) {
          wx.setClipboardData({
            data: SERVICE_WECHAT_ID,
            success: () => wx.showToast({ title: '已复制微信号', icon: 'success' }),
          })
        }
      },
    })
  },
})
