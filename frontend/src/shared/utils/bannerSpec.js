// Keep in sync with backend/src/utils/bannerSpec.js
export const BANNER_RATIO = 16 / 3; // width : height (5.33 : 1)
export const BANNER_TOLERANCE = 0.06;
export const BANNER_MIN_WIDTH = 320;
export const BANNER_MIN_HEIGHT = 80;
export const BANNER_RECOMMENDED = '1920 x 360 px';
export const BANNER_MAX_VIDEO_SECONDS = 20;

// Returns an error message only when artwork is unreadable or too low-resolution
export const checkBannerSize = (width, height) => {
  if (!width || !height) return 'Could not read the file size.';
  if (width < BANNER_MIN_WIDTH || height < BANNER_MIN_HEIGHT) {
    return `Image/video resolution is too small (${width} x ${height} px). Minimum is ${BANNER_MIN_WIDTH} x ${BANNER_MIN_HEIGHT} px; recommended ${BANNER_RECOMMENDED}.`;
  }
  return '';
};
