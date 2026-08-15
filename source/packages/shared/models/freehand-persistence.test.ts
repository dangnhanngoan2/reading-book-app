/** Shape geometry (rect/ellipse) ↔ opaque `annotations.location_data` (T5.11c). */

import { describe, expect, it } from 'vitest'
import {
  annotationDtoToReaderFreehand,
  parseFreehandLocation,
  serializeFreehandPoints,
  serializeFreehandShape,
} from './freehand-persistence.js'

function dto(locationData: string, overrides: Record<string, unknown> = {}) {
  return {
    id: 'ink-1',
    type: 'freehand',
    pageNumber: 3,
    locationData,
    status: 'None',
    isChecked: false,
    createdAt: '2026-08-15T00:00:00.000Z',
    updatedAt: '2026-08-15T00:00:00.000Z',
    ...overrides,
  }
}

describe('parseFreehandLocation với nét bút chì (chống hồi quy)', () => {
  it('giữ nguyên hành vi cũ với kind path', () => {
    const raw = JSON.stringify({
      v: 1,
      kind: 'path',
      points: [
        { x: 0.1, y: 0.2 },
        { x: 0.3, y: 0.4 },
        { x: 0.5, y: 0.6 },
      ],
    })

    const loc = parseFreehandLocation(raw)

    expect(loc?.kind).toBe('path')
    expect(loc?.points).toHaveLength(3)
    expect(loc?.points[0]).toEqual({ x: 0.1, y: 0.2 })
  })

  it('chấp nhận nét bút chì chỉ có một điểm', () => {
    const raw = serializeFreehandPoints([{ x: 0.5, y: 0.5 }])

    expect(parseFreehandLocation(raw)?.kind).toBe('path')
  })
})

describe('parseFreehandLocation với hình khối', () => {
  it('đọc được hình chữ nhật hai điểm', () => {
    const raw = JSON.stringify({
      v: 1,
      kind: 'rect',
      points: [
        { x: 0.12, y: 0.3 },
        { x: 0.48, y: 0.55 },
      ],
    })

    const loc = parseFreehandLocation(raw)

    expect(loc?.kind).toBe('rect')
    expect(loc?.points).toEqual([
      { x: 0.12, y: 0.3 },
      { x: 0.48, y: 0.55 },
    ])
  })

  it('đọc được hình ellipse hai điểm', () => {
    const raw = JSON.stringify({
      v: 1,
      kind: 'ellipse',
      points: [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ],
    })

    expect(parseFreehandLocation(raw)?.kind).toBe('ellipse')
  })
})

describe('parseFreehandLocation từ chối dữ liệu hỏng', () => {
  it('trả null khi kind không nhận diện được', () => {
    const raw = JSON.stringify({
      v: 1,
      kind: 'triangle',
      points: [
        { x: 0.1, y: 0.1 },
        { x: 0.2, y: 0.2 },
      ],
    })

    expect(parseFreehandLocation(raw)).toBeNull()
  })

  it('trả null khi hình khối thiếu điểm', () => {
    const raw = JSON.stringify({
      v: 1,
      kind: 'rect',
      points: [{ x: 0.1, y: 0.1 }],
    })

    expect(parseFreehandLocation(raw)).toBeNull()
  })

  it('trả null khi hình khối thừa điểm', () => {
    const raw = JSON.stringify({
      v: 1,
      kind: 'rect',
      points: [
        { x: 0.1, y: 0.1 },
        { x: 0.2, y: 0.2 },
        { x: 0.3, y: 0.3 },
      ],
    })

    expect(parseFreehandLocation(raw)).toBeNull()
  })

  it('trả null khi JSON hỏng', () => {
    expect(parseFreehandLocation('{ khong-phai-json')).toBeNull()
  })

  it('trả null khi thiếu danh sách điểm', () => {
    expect(parseFreehandLocation(JSON.stringify({ v: 1, kind: 'rect' }))).toBeNull()
  })

  it('trả null khi phiên bản không phải 1', () => {
    const raw = JSON.stringify({
      v: 2,
      kind: 'rect',
      points: [
        { x: 0.1, y: 0.1 },
        { x: 0.2, y: 0.2 },
      ],
    })

    expect(parseFreehandLocation(raw)).toBeNull()
  })

  it('trả null khi toạ độ không phải số', () => {
    const raw = JSON.stringify({
      v: 1,
      kind: 'ellipse',
      points: [
        { x: '0.1', y: 0.1 },
        { x: 0.2, y: 0.2 },
      ],
    })

    expect(parseFreehandLocation(raw)).toBeNull()
  })
})

describe('serializeFreehandShape chuẩn hoá khung', () => {
  it('sắp lại về góc trên-trái và dưới-phải khi kéo ngược chiều', () => {
    const raw = serializeFreehandShape(
      'rect',
      { x: 0.8, y: 0.7 },
      { x: 0.2, y: 0.3 },
    )

    expect(parseFreehandLocation(raw)?.points).toEqual([
      { x: 0.2, y: 0.3 },
      { x: 0.8, y: 0.7 },
    ])
  })

  it('sắp lại từng trục độc lập khi kéo chéo lên phải', () => {
    const raw = serializeFreehandShape(
      'ellipse',
      { x: 0.2, y: 0.8 },
      { x: 0.6, y: 0.4 },
    )

    expect(parseFreehandLocation(raw)?.points).toEqual([
      { x: 0.2, y: 0.4 },
      { x: 0.6, y: 0.8 },
    ])
  })

  it('kẹp về khoảng 0..1 khi điểm nằm ngoài khung nội dung', () => {
    const raw = serializeFreehandShape(
      'rect',
      { x: -0.5, y: 1.4 },
      { x: 2, y: 0.25 },
    )

    expect(parseFreehandLocation(raw)?.points).toEqual([
      { x: 0, y: 0.25 },
      { x: 1, y: 1 },
    ])
  })

  it('giữ nguyên kind và toạ độ sau khi serialize rồi parse', () => {
    const start = { x: 0.15, y: 0.25 }
    const end = { x: 0.65, y: 0.75 }

    const loc = parseFreehandLocation(
      serializeFreehandShape('ellipse', start, end),
    )

    expect(loc?.kind).toBe('ellipse')
    expect(loc?.points).toEqual([start, end])
  })
})

describe('annotationDtoToReaderFreehand ánh xạ loại hình', () => {
  it('gán shapeKind cho bản ghi hình chữ nhật', () => {
    const stroke = annotationDtoToReaderFreehand(
      dto(serializeFreehandShape('rect', { x: 0.1, y: 0.1 }, { x: 0.4, y: 0.4 })),
    )

    expect(stroke?.shapeKind).toBe('rect')
    expect(stroke?.points).toHaveLength(2)
    expect(stroke?.chapterIndex).toBe(2)
  })

  it('gán shapeKind cho bản ghi ellipse', () => {
    const stroke = annotationDtoToReaderFreehand(
      dto(
        serializeFreehandShape('ellipse', { x: 0.1, y: 0.1 }, { x: 0.4, y: 0.4 }),
      ),
    )

    expect(stroke?.shapeKind).toBe('ellipse')
  })

  it('không gán shapeKind cho bản ghi nét bút chì cũ', () => {
    const stroke = annotationDtoToReaderFreehand(
      dto(
        serializeFreehandPoints([
          { x: 0.1, y: 0.1 },
          { x: 0.2, y: 0.2 },
        ]),
      ),
    )

    expect(stroke).not.toBeNull()
    expect(stroke?.shapeKind).toBeUndefined()
  })

  it('trả null khi location_data không đọc được', () => {
    expect(annotationDtoToReaderFreehand(dto('khong-phai-json'))).toBeNull()
  })
})
