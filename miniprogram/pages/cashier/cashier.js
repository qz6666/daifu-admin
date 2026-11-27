const store = require('../../utils/store');
const { PAY_METHODS } = require('../../utils/data');
const track = require('../../utils/track');
const api = require('../../utils/api');

Page({
  data: {
    theme: {},
    order: null,
    methods: PAY_METHODS,
    pay: 'wechat',
    amountText: '¥0.00',
    cdText: '15:00',
    paying: false
  },

  onLoad() {
    const order = getApp().globalData.pendingOrder;
    if (!order) {
      store.toast('没有待支付订单');
      setTimeout(() => wx.navigateBack(), 900);
      return;
    }
    this.setData({
      theme: store.theme(),
      order,
      amountText: '¥' + Number(order.amount).toFixed(2)
    });
    wx.setNavigationBarColor({ frontColor: '#ffffff', backgroundColor: store.theme().gradFrom });
    this.startCd();
    track.trackPage('cashier', {
      productId: order.productId || '', productName: order.title, price: order.amount
    });
  },

  onShow() {
    this.setData({ theme: store.theme() });
  },

  onUnload() {
    this.stopCd();
  },

  onHide() {
    this.stopCd();
  },

  startCd() {
    this.stopCd();
    let left = 900;
    this.tick(left);
    this._timer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        this.stopCd();
        this.setData({ cdText: '00:00' });
        return;
      }
      this.tick(left);
    }, 1000);
  },

  tick(left) {
    const m = String(Math.floor(left / 60)).padStart(2, '0');
    const s = String(left % 60).padStart(2, '0');
    this.setData({ cdText: `${m}:${s}` });
  },

  stopCd() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  },

  onPick(e) {
    this.setData({ pay: e.currentTarget.dataset.id });
  },

  onConfirm() {
    if (this.data.paying) return;
    this.setData({ paying: true });

    const o = this.data.order;
    const method = PAY_METHODS.find(m => m.id === this.data.pay) || PAY_METHODS[0];

    const paid = Object.assign({}, o, {
      status: 'paid',
      payName: method.name,
      time: store.nowStr()
    });

    /* 模拟支付：直接落库，不涉及任何真实支付接口 */
    store.addOrder(paid);
    getApp().globalData.lastOrder = paid;
    getApp().globalData.pendingOrder = null;

    /* 上报支付成功 */
    track.track('pay_success', {
      page: 'success', productId: paid.productId || '',
      productName: paid.title, price: paid.amount
    });

    /* 同步订单到服务端（失败不影响本地流程） */
    api.createOrder({
      no: paid.no,
      uid: track.USER.uid,
      nick: track.USER.nick,
      avatar: track.USER.avatar,
      title: paid.title,
      emoji: paid.emoji,
      productId: paid.productId || '',
      amount: paid.amount,
      qty: paid.qty || 1,
      spec: paid.spec || '标准版',
      status: 'paid',
      payName: method.name,
      to: paid.to || '',
      note: paid.note || ''
    }).catch(() => {});

    this.stopCd();
    wx.showToast({ title: '模拟支付成功', icon: 'success', duration: 900 });
    setTimeout(() => {
      wx.redirectTo({ url: '/pages/success/success' });
    }, 800);
  }
});
