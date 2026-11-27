const store = require('../../utils/store');
const track = require('../../utils/track');

Page({
  data: {
    theme: {},
    order: null,
    amountText: '¥0.00',
    paid: false
  },

  onLoad(query) {
    const no = query.no;
    let o = no ? store.getOrderByNo(no) : null;
    /* 没带单号或单号不存在，用演示订单兜底，保证页面能看 */
    if (!o) {
      const list = store.getOrders();
      o = list.find(x => x.status === 'wait') || list[0];
    }
    if (!o) {
      store.toast('订单不存在');
      setTimeout(() => wx.switchTab({ url: '/pages/index/index' }), 900);
      return;
    }
    this.setData({
      theme: store.theme(),
      order: o,
      amountText: '¥' + Number(o.amount).toFixed(2),
      paid: o.status === 'paid'
    });
    wx.setNavigationBarColor({ frontColor: '#ffffff', backgroundColor: store.theme().gradFrom });
    track.trackPage('share', { productName: o.title, price: o.amount });
  },

  onShow() {
    this.setData({ theme: store.theme() });
  },

  /** 帮 TA 付：进入收银台 */
  onPay() {
    const o = this.data.order;
    getApp().globalData.pendingOrder = Object.assign({}, o, {
      qty: o.qty || 1,
      spec: o.spec || '标准版'
    });
    wx.navigateTo({ url: '/pages/cashier/cashier' });
  },

  /** 我也想要：回首页 */
  onBrowse() {
    wx.switchTab({ url: '/pages/index/index' });
  },

  onShareAppMessage() {
    const o = this.data.order;
    return {
      title: `帮我付一下：${o ? o.title : '代付订单'}`,
      path: `/pages/share/share?no=${o ? o.no : ''}`
    };
  }
});
