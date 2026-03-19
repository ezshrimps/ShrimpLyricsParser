import { formatTime } from '../../utils/lrc-parser'

Component({
  properties: {
    currentTime: { type: Number, value: 0 },
    duration: { type: Number, value: 0 },
    isPlaying: { type: Boolean, value: false },
  },

  data: {
    sliderValue: 0,
    currentTimeStr: '0:00',
    durationStr: '0:00',
    isSeeking: false,
  },

  observers: {
    'currentTime, duration'(currentTime: number, duration: number) {
      // Don't override slider position while user is dragging
      if (!this.data.isSeeking) {
        this.setData({ sliderValue: currentTime })
      }
      this.setData({
        currentTimeStr: formatTime(currentTime),
        durationStr: formatTime(duration),
      })
    },
  },

  methods: {
    onPlayPauseTap() {
      this.triggerEvent('playpause')
    },

    onSeeking(e: WechatMiniprogram.SliderChanging) {
      this.setData({ isSeeking: true, sliderValue: e.detail.value })
    },

    onSeekChange(e: WechatMiniprogram.SliderChange) {
      this.setData({ isSeeking: false })
      this.triggerEvent('seek', { time: e.detail.value })
    },
  },
})
