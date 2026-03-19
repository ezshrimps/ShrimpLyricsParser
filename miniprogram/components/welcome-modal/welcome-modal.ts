Component({
  methods: {
    onStartTap() {
      this.triggerEvent('start')
    },
    onMaskTap() {
      this.triggerEvent('start')
    },
    noop() {},
  },
})
