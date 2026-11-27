const store = require('../../utils/store');
const { allThemes } = require('../../utils/themes');
const track = require('../../utils/track');

Page({
  data: {
    theme: {},
    themes: [],
    themeId: 'alipay',
    showThemePanel: false,
    orderCount: 0
  },

  onLoad() {
    this.refresh();
  },

  onShow() {
    this.refresh();
    this.syncTabBar();
    track.trackPage('me');
  },

  syncTabBar() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      const t = store.theme();
      this.getTabBar().setData({
        selected: 2,
        color: t.sub,
        selectedColor: t.primary,
        bg: t.card,
        border: t.line
      });
    }
  },

  refresh() {
    this.setData({
      theme: store.theme(),
      themeId: store.getThemeId(),
      themes: allThemes(),
      orderCount: store.getOrders().length
    });
    wx.setNavigationBarColor({ frontColor: '#000000', backgroundColor: '#ffffff' });
  },

  onToggleTheme() {
    this.setData({ showThemePanel: !this.data.showThemePanel });
  },

  onPickTheme(e) {
    const id = e.currentTarget.dataset.id;
    store.setThemeId(id);
    this.refresh();
    const t = store.theme();
    store.toast('已切换到「' + t.name + '」');
  },

  onGoOrders() {
    wx.switchTab({ url: '/pages/orders/orders' });
  },

  onAbout() {
    wx.showModal({
      title: '关于本原型',
      content: '这是纯前端 UI 演示，不含任何真实支付能力。\n\n所有"支付"都在本地模拟，不会产生真实扣款，也不连接任何支付通道。',
      showCancel: false,
      confirmText: '知道了'
    });
  },

  onClearData() {
    wx.showModal({
      title: '清空本地数据',
      content: '会清除订单和主题设置，商品恢复默认。确定吗？',
      success: (r) => {
        if (!r.confirm) return;
        try {
          wx.removeStorageSync(store.K_ORDERS);
          wx.removeStorageSync(store.K_THEME);
          wx.removeStorageSync(store.K_GOODS);
          wx.removeStorageSync(store.K_LAYOUT);
        } catch (e) { /* 忽略 */ }
        this.refresh();
        store.toast('已恢复默认', 'success');
      }
    });
  }
});
