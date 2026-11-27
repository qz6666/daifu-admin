const store = require('./utils/store');
const track = require('./utils/track');

App({
  globalData: {
    /* 当前流程的临时数据（不持久化） */
    pendingOrder: null,
    lastOrder: null,
    version: '1.0.0'
  },

  onLaunch() {
    /* 首次启动写入种子订单，让订单页有内容 */
    store.getOrders();
    /* 补发上次没发出去的埋点 */
    setTimeout(() => { try { track.flush(); } catch (e) {} }, 1500);
  },

  onShow() {
    /* 每次回到前台不做事，页面自己在 onShow 里刷新主题 */
  },

  /** 主题变了通知所有页面（页面在 onShow 里读，这里只做兜底） */
  setTheme(id) {
    store.setThemeId(id);
  }
});
