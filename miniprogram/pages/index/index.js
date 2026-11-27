const store = require('../../utils/store');
const { CATS } = require('../../utils/data');
const track = require('../../utils/track');

Page({
  data: {
    theme: {},
    cats: CATS,
    cat: 'all',
    layout: 'grid',
    products: [],
    keyword: '',
    total: 0
  },

  onLoad() {
    track.trackEnter();
    this.refresh();
  },

  onShow() {
    /* 从详情/收银台回来时，主题和商品可能已变 */
    this.refresh();
    this.syncTabBar();
    track.trackPage('home');
  },

  syncTabBar() {
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      const t = store.theme();
      this.getTabBar().setData({
        selected: 0,
        color: t.sub,
        selectedColor: t.primary,
        bg: t.card,
        border: t.line
      });
    }
  },

  refresh() {
    const t = store.theme();
    const layout = store.getLayout();
    const products = this.filtered(this.data.cat, this.data.keyword);
    this.setData({
      theme: t,
      layout,
      products,
      total: store.onSaleGoods(this.data.cat).length
    });
    /* 导航栏文字色按背景亮度决定，不能用主题里的 navFg（美团黄等浅底配白字会看不清） */
    wx.setNavigationBarColor({
      frontColor: this.isLight(t.navBg) ? '#000000' : '#ffffff',
      backgroundColor: t.navBg
    });
  },

  /** 判断颜色是否偏亮（简单亮度公式） */
  isLight(hex) {
    const h = String(hex || '').replace('#', '');
    if (h.length !== 6) return true;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    /* 感知亮度 0-255 */
    return (r * 299 + g * 587 + b * 114) / 1000 > 160;
  },

  filtered(cat, kw) {
    let list = store.onSaleGoods(cat);
    const k = (kw || '').trim().toLowerCase();
    if (k) {
      list = list.filter(p => (p.name + p.desc).toLowerCase().indexOf(k) >= 0);
    }
    /* 预格式化，WXML 里不做运算 */
    return list.map(p => Object.assign({}, p, {
      priceText: Number(p.price).toFixed(2)
    }));
  },

  onCat(e) {
    const cat = e.currentTarget.dataset.cat;
    this.setData({
      cat,
      products: this.filtered(cat, this.data.keyword)
    });
  },

  onSearch(e) {
    const keyword = e.detail.value;
    this.setData({
      keyword,
      products: this.filtered(this.data.cat, keyword)
    });
  },

  onClearSearch() {
    this.setData({ keyword: '', products: this.filtered(this.data.cat, '') });
  },

  onProduct(e) {
    const id = e.currentTarget.dataset.id;
    const p = store.getGoodsById(id);
    track.track('view_product', {
      page: 'detail',
      productId: id,
      productName: p ? p.name : '',
      price: p ? p.price : 0
    });
    wx.navigateTo({ url: `/pages/detail/detail?id=${id}` });
  },

  onLayout(e) {
    const layout = e.currentTarget.dataset.layout;
    store.setLayout(layout);
    this.setData({ layout });
    store.toast(layout === 'grid' ? '网格布局' : layout === 'rows' ? '列表布局' : '瀑布流布局');
  },

  onPullDownRefresh() {
    this.refresh();
    wx.stopPullDownRefresh();
  },

  onShareAppMessage() {
    return {
      title: '代付商城 · 帮 TA 付一单，心意就到了',
      path: '/pages/index/index'
    };
  }
});
