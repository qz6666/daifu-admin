const store = require('../../utils/store');
const track = require('../../utils/track');

Page({
  data: {
    theme: {},
    tab: 'all',
    tabs: [
      { id: 'all', name: '全部' },
      { id: 'wait', name: '待付款' },
      { id: 'paid', name: '已完成' }
    ],
    orders: [],
    all: []
  },

  onLoad() {
    this.refresh();
  },

  onShow() {
    this.refresh();
    this.syncTabBar();
    track.trackPage('orders');
  },

  syncTabBar() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      const t = store.theme();
      this.getTabBar().setData({
        selected: 1,
        color: t.sub,
        selectedColor: t.primary,
        bg: t.card,
        border: t.line
      });
    }
  },

  refresh() {
    const all = store.getOrders().map(o => Object.assign({}, o, {
      amountText: '¥' + Number(o.amount).toFixed(2),
      statusText: (store.STATUS_MAP[o.status] || {}).text || o.status,
      statusCls: (store.STATUS_MAP[o.status] || {}).cls || ''
    }));
    this.setData({
      theme: store.theme(),
      all,
      orders: this.filter(all, this.data.tab)
    });
    wx.setNavigationBarColor({ frontColor: '#000000', backgroundColor: '#ffffff' });
  },

  filter(list, tab) {
    if (tab === 'all') return list;
    if (tab === 'wait') return list.filter(o => o.status === 'wait');
    if (tab === 'paid') return list.filter(o => o.status === 'paid');
    return list;
  },

  onTab(e) {
    const tab = e.currentTarget.dataset.id;
    this.setData({ tab, orders: this.filter(this.data.all, tab) });
  },

  onOpen(e) {
    const no = e.currentTarget.dataset.no;
    const o = this.data.all.find(x => x.no === no);
    if (!o) return;
    /* 订单详情用 actionSheet 快速展示，演示足够 */
    wx.showActionSheet({
      itemList: ['查看分享海报', '再来一单'],
      success: (r) => {
        if (r.tapIndex === 0) {
          getApp().globalData.lastOrder = store.getOrderByNo(no);
          wx.navigateTo({ url: '/pages/poster/poster' });
        } else {
          const p = store.getGoods().find(x => x.name === o.title);
          if (p) wx.navigateTo({ url: `/pages/detail/detail?id=${p.id}` });
          else store.toast('商品已下架');
        }
      }
    });
  },

  onPay(e) {
    const no = e.currentTarget.dataset.no;
    const o = store.getOrderByNo(no);
    if (!o) return;
    getApp().globalData.pendingOrder = Object.assign({}, o, {
      qty: 1,
      spec: '标准版'
    });
    wx.navigateTo({ url: '/pages/cashier/cashier' });
  },

  onPoster(e) {
    const no = e.currentTarget.dataset.no;
    getApp().globalData.lastOrder = store.getOrderByNo(no);
    wx.navigateTo({ url: '/pages/poster/poster' });
  },

  goHome() {
    wx.switchTab({ url: '/pages/index/index' });
  },

  onPullDownRefresh() {
    this.refresh();
    wx.stopPullDownRefresh();
  }
});
