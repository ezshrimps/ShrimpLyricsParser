import type { Segment } from '../../types/domain'

interface ProcessedSegment extends Segment {
  isHighlighted: boolean
}

Component({
  properties: {
    segments: {
      type: Array,
      value: [] as Segment[],
    },
    highlightText: {
      type: String,
      value: '',
    },
    mainFontSize: {
      type: String,
      value: '8vw',
    },
    furiganaColor: {
      type: String,
      value: '#f0956c',
    },
    textColor: {
      type: String,
      value: '#f0f0f0',
    },
  },

  data: {
    processedSegments: [] as ProcessedSegment[],
  },

  observers: {
    'segments, highlightText'(segments: Segment[], highlightText: string) {
      const processed: ProcessedSegment[] = segments.map((seg) => {
        return Object.assign({}, seg, {
          isHighlighted: highlightText.length > 0 && seg.text.includes(highlightText),
        })
      })
      this.setData({ processedSegments: processed })
    },
  },
})
