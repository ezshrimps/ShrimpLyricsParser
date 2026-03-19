import { request } from '../../utils/request'

interface RedeemResponse {
  credits: number
  newBalance: number
}

Component({
  data: {
    code: '',
    isLoading: false,
    error: '',
    success: false,
    creditsRedeemed: 0,
    newBalance: 0,
  },

  methods: {
    onCodeInput(e: WechatMiniprogram.Input) {
      this.setData({ code: e.detail.value.toUpperCase(), error: '' })
    },

    onRedeemTap() {
      const { code, isLoading } = this.data
      if (!code.trim() || isLoading) return
      this.setData({ isLoading: true, error: '' })

      request<RedeemResponse>('/api/redeem', {
        method: 'POST',
        data: { code: code.trim() },
      })
        .then((res) => {
          this.setData({
            isLoading: false,
            success: true,
            creditsRedeemed: res.data.credits,
            newBalance: res.data.newBalance,
          })
          this.triggerEvent('redeemed', { newBalance: res.data.newBalance })
        })
        .catch((err: { statusCode?: number }) => {
          let errorMsg = '兑换失败，请稍后重试'
          if (err.statusCode === 404) errorMsg = '激活码无效'
          else if (err.statusCode === 409) errorMsg = '该激活码已被使用'
          else if (err.statusCode === 401) errorMsg = '请先登录'
          this.setData({ isLoading: false, error: errorMsg })
        })
    },

    onClose() {
      this.setData({
        code: '',
        isLoading: false,
        error: '',
        success: false,
        creditsRedeemed: 0,
        newBalance: 0,
      })
      this.triggerEvent('close')
    },

    onMaskTap() {
      this.onClose()
    },

    onConfirm() {
      this.onClose()
    },

    noop() {},
  },
})
