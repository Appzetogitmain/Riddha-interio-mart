// Single source of truth for category banner artwork. Keep in sync with
// frontend/src/shared/utils/bannerSpec.js
module.exports = {
  RATIO: 16 / 3,          // width : height  (5.33 : 1)  e.g. 1920 x 360
  RATIO_TOLERANCE: 0.06,
  MIN_WIDTH: 320,
  MIN_HEIGHT: 80,
  RECOMMENDED: '1920 x 360 px',
  MAX_VIDEO_SECONDS: 20
};
