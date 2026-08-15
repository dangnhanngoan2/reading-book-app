/** Cặp type guard + parser của enum — ưu tiên #2 của Testing Rules (SDS §3.5). */

import { describe, expect, it } from 'vitest';
import {
  DocumentFormat,
  isDocumentFormat,
  parseDocumentFormat,
} from './document-format.js';

const SUPPORTED = ['epub', 'pdf', 'txt', 'md', 'docx', 'doc'] as const;

describe('isDocumentFormat', () => {
  it('nhận đủ 6 định dạng MVP', () => {
    for (const value of SUPPORTED) {
      expect(isDocumentFormat(value)).toBe(true);
    }
  });

  it('từ chối định dạng ngoài MVP', () => {
    for (const value of ['mobi', 'azw3', 'pptx', 'epub3', '']) {
      expect(isDocumentFormat(value)).toBe(false);
    }
  });

  it('phân biệt hoa thường — chỉ chấp nhận chữ thường', () => {
    expect(isDocumentFormat('EPUB')).toBe(false);
    expect(isDocumentFormat('Pdf')).toBe(false);
  });
});

describe('parseDocumentFormat', () => {
  it('trả về đúng thành viên enum cho mọi định dạng hỗ trợ', () => {
    expect(parseDocumentFormat('epub')).toBe(DocumentFormat.Epub);
    expect(parseDocumentFormat('pdf')).toBe(DocumentFormat.Pdf);
    expect(parseDocumentFormat('txt')).toBe(DocumentFormat.Txt);
    expect(parseDocumentFormat('md')).toBe(DocumentFormat.Md);
    expect(parseDocumentFormat('docx')).toBe(DocumentFormat.Docx);
    expect(parseDocumentFormat('doc')).toBe(DocumentFormat.Doc);
  });

  it('báo lỗi kèm giá trị gây lỗi khi định dạng không hỗ trợ', () => {
    expect(() => parseDocumentFormat('mobi')).toThrow(
      /Unsupported document format: mobi/,
    );
  });

  it('giữ nguyên giá trị sau khi đi qua parse rồi so lại', () => {
    for (const value of SUPPORTED) {
      expect(String(parseDocumentFormat(value))).toBe(value);
    }
  });
});
