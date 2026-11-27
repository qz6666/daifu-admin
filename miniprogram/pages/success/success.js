const store = require('../../utils/store');

Page({
  data: {
    theme: {},
    order: null,
    amountText: '¥0.00'
  },

  onLoad() {
    const o = getApp().globalData.lastOrder;
    if (!o) {
      store.toast('没有订单信息');
      setTimeout(() => wx.redirectTo({ url: '/pages/index/index' }), 900);
      return;
    }
    this.setData({
      theme: store.theme(),
      order: o,
      amountText: '¥' + Number(o.amount).toFixed(2)
    });
    wx.setNavigationBarColor({ frontColor: '#000000', backgroundColor: '#ffffff' });
  },

  onShow() {
    this.setData({ theme: store.theme() });
  },

  goOrders() {
    wx.switchTab({ url: '/pages/orders/orders' });
  },

  goPoster() {
    wx.navigateTo({ url: '/pages/poster/poster' });
  },

  goHome() {
    wx.switchTab({ url: '/pages/index/index' });
  }
});
