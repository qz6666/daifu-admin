const store = require('../../utils/store');
const { SPECS, SPEC_EXTRA } = require('../../utils/data');
const track = require('../../utils/track');

Page({
  data: {
    theme: {},
    product: null,
    specs: SPECS,
    spec: 0,
    qty: 1,
    note: '',
    totalText: '¥0.00',
    total: 0
  },

  onLoad(query) {
    const id = query.id || 'p1';
    const p = store.getGoodsById(id);
    if (!p) {
      store.toast('商品不存在');
      setTimeout(() => wx.navigateBack(), 900);
      return;
    }
    this.setData({ product: p, theme: store.theme() });
    this.calc();
    track.track('view_product', {
      page: 'detail', productId: p.id, productName: p.name, price: p.price
    });
    wx.setNavigationBarColor({
      frontColor: '#000000',
      backgroundColor: '#ffffff'
    });
  },

  onShow() {
    this.setData({ theme: store.theme() });
  },

  calc() {
    const p = this.data.product;
    if (!p) return;
    const extra = SPEC_EXTRA[this.data.spec] || 0;
    const total = (Number(p.price) + extra) * this.data.qty;
    this.setData({
      total,
      totalText: '¥' + total.toFixed(2)
    });
  },

  onSpec(e) {
    this.setData({ spec: Number(e.currentTarget.dataset.i) });
    this.calc();
    this.trackCart();
  },

  trackCart() {
    const p = this.data.product;
    if (!p) return;
    track.track('add_cart', {
      page: 'detail', productId: p.id, productName: p.name, price: p.price
    });
  },

  onMinus() {
    if (this.data.qty <= 1) return;
    this.setData({ qty: this.data.qty - 1 });
    this.calc();
  },

  onPlus() {
    if (this.data.qty >= 99) {
      store.toast('最多 99 件');
      return;
    }
    this.setData({ qty: this.data.qty + 1 });
    this.calc();
    this.trackCart();
  },

  onNote(e) {
    this.data.note = e.detail.value;
  },

  onSubmit() {
    const p = this.data.product;
    const extra = SPEC_EXTRA[this.data.spec] || 0;
    const amount = (Number(p.price) + extra) * this.data.qty;

    /* 待支付订单放在全局，不落库，收银台确认后才算数 */
    getApp().globalData.pendingOrder = {
      no: store.orderNo(),
      title: p.name,
      emoji: p.emoji,
      img: p.img || '',
      amount,
      qty: this.data.qty,
      spec: SPECS[this.data.spec],
      time: store.nowStr(),
      status: 'wait',
      user: '演示用户',
      to: '',
      note: this.data.note,
      payName: ''
    };

    track.track('submit_order', {
      page: 'cashier', productId: p.id, productName: p.name, price: amount
    });
    wx.navigateTo({ url: '/pages/cashier/cashier' });
  },

  onShareAppMessage() {
    const p = this.data.product;
    return {
      title: p ? `帮我付一下：${p.name}` : '代付商城',
      path: `/pages/detail/detail?id=${p ? p.id : 'p1'}`
    };
  }
});
