/// <reference path="./types/index.d.ts" />

interface IAppOption {
  globalData: {
    openId: string | null
    credits: number
    creditLimit: number | null
    audioContext: WechatMiniprogram.InnerAudioContext | null
    // Cross-page shared state
    currentSongId: string | null
    currentSong: import('../miniprogram/types/domain').SavedLyric | null
    currentResult: import('../miniprogram/types/domain').ParsedResult[] | null
    currentTimestamps: import('../miniprogram/types/domain').LineTimestamp[] | null
  }
}
