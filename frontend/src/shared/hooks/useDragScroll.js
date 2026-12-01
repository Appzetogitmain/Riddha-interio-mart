// Drag-to-scroll is now handled app-wide by installGlobalDragScroll() (see shared/utils/globalDragScroll.js),
// which covers every horizontal scroller. This hook is kept so existing call sites keep working.
const useDragScroll = () => {};

export default useDragScroll;
