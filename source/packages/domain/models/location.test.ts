/** Location round-trip encode ↔ decode — ưu tiên #1 của Testing Rules (SDS §3.5). */

import { describe, expect, it } from 'vitest';
import {
  CfiLocation,
  Location,
  PageRectLocation,
  Rect,
  TextOffsetLocation,
} from './location.js';

describe('Location round-trip', () => {
  it('giữ nguyên CFI sau khi encode rồi decode', () => {
    const original = new CfiLocation(
      'epubcfi(/6/14[chap05ref]!/4[body01]/10[para05]/3:10)',
    );

    const revived = Location.parse(original.toString());

    expect(revived).toBeInstanceOf(CfiLocation);
    expect(revived.equals(original)).toBe(true);
  });

  it('giữ nguyên vị trí trang PDF kèm vùng chữ nhật', () => {
    const original = new PageRectLocation(42, new Rect(0.1, 0.2, 0.3, 0.4));

    const revived = Location.parse(original.toString());

    expect(revived).toBeInstanceOf(PageRectLocation);
    expect(revived.equals(original)).toBe(true);
    expect((revived as PageRectLocation).rect?.width).toBe(0.3);
  });

  it('giữ nguyên vị trí trang PDF khi không có vùng chữ nhật', () => {
    const original = new PageRectLocation(7);

    const revived = Location.parse(original.toString());

    expect(revived.equals(original)).toBe(true);
    expect((revived as PageRectLocation).rect).toBeUndefined();
  });

  it('giữ nguyên text-offset kèm blockId', () => {
    const original = new TextOffsetLocation(1280, 'block-9');

    const revived = Location.parse(original.toString());

    expect(revived).toBeInstanceOf(TextOffsetLocation);
    expect(revived.equals(original)).toBe(true);
  });

  it('giữ nguyên text-offset khi không có blockId', () => {
    const original = new TextOffsetLocation(0);

    const revived = Location.parse(original.toString());

    expect(revived.equals(original)).toBe(true);
    expect((revived as TextOffsetLocation).blockId).toBeUndefined();
  });
});

describe('Location.parse với dữ liệu hỏng', () => {
  it('báo lỗi khi kind không nhận diện được', () => {
    expect(() => Location.parse('{"kind":"mobi-offset"}')).toThrow(
      /Unknown location kind/,
    );
  });

  it('báo lỗi khi thiếu kind', () => {
    expect(() => Location.parse('{}')).toThrow(/Unknown location kind/);
  });
});

describe('Bất biến của value object', () => {
  it('từ chối CFI rỗng', () => {
    expect(() => new CfiLocation('   ')).toThrow(/CFI must not be empty/);
  });

  it('từ chối số trang nhỏ hơn 1', () => {
    expect(() => new PageRectLocation(0)).toThrow(/page must be a finite number/);
  });

  it('từ chối số trang không hữu hạn', () => {
    expect(() => new PageRectLocation(Number.NaN)).toThrow(
      /page must be a finite number/,
    );
  });

  it('từ chối text offset âm', () => {
    expect(() => new TextOffsetLocation(-1)).toThrow(
      /offset must be a finite number/,
    );
  });
});

describe('So sánh bằng giữa các loại vị trí', () => {
  it('coi hai loại khác nhau là không bằng nhau', () => {
    const cfi = new CfiLocation('epubcfi(/6/2!/4/2)');
    const offset = new TextOffsetLocation(10);

    expect(cfi.equals(offset)).toBe(false);
    expect(offset.equals(cfi)).toBe(false);
  });

  it('phân biệt cùng trang nhưng một bên có vùng chữ nhật', () => {
    const withRect = new PageRectLocation(3, new Rect(0, 0, 1, 1));
    const withoutRect = new PageRectLocation(3);

    expect(withRect.equals(withoutRect)).toBe(false);
    expect(withoutRect.equals(withRect)).toBe(false);
  });

  it('phân biệt text-offset khác blockId dù cùng offset', () => {
    const a = new TextOffsetLocation(100, 'block-1');
    const b = new TextOffsetLocation(100, 'block-2');

    expect(a.equals(b)).toBe(false);
  });
});
