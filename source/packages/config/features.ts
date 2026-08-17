/** Feature flags for MVP / phase gates (SDS §2.11 / T0.3). */
export interface FeatureFlags {
  readonly aiEnabled: boolean;
  /** Phase 3 — Google Drive / Books / Apple Books connectors (not app account sync). */
  readonly externalLibrariesEnabled: boolean;
  /** @deprecated Alias of externalLibrariesEnabled during migration. */
  readonly syncEnabled: boolean;
  readonly fileScanEnabled: boolean;
  readonly autoImportEnabled: boolean;
  readonly multiDocEnabled: boolean;
  readonly restoreSessionEnabled: boolean;
  readonly systemThemeSync: boolean;
  readonly hideToolbarOnRead: boolean;
  /**
   * Bề mặt đọc GIẢ (`FAKE_CHAPTERS` + `ReadingCanvas`) — dùng để dựng và thử các lớp
   * overlay (highlight · note · typewriter · freehand) trước khi có renderer thật cho
   * từng định dạng.
   *
   * Phải để `false` ở bản người dùng: chỉ EPUB có renderer thật (G3), nên nếu bật thì
   * mở một cuốn PDF/TXT/MD/DOCX sẽ hiện nội dung demo cắm cứng — người dùng đọc ra
   * thành "mở file mới mà lại ra sách cũ", tưởng hỏng dữ liệu. Renderer cho các định
   * dạng còn lại thuộc **G6**.
   */
  readonly demoReadingCanvasEnabled: boolean;
}

export const defaultFeatures: FeatureFlags = {
  aiEnabled: false,
  externalLibrariesEnabled: false,
  syncEnabled: false,
  fileScanEnabled: true,
  autoImportEnabled: true,
  multiDocEnabled: true,
  restoreSessionEnabled: true,
  systemThemeSync: false,
  hideToolbarOnRead: true,
  demoReadingCanvasEnabled: false,
};

/** Alias used by G0 acceptance checklist. */
export const features: FeatureFlags = defaultFeatures;
