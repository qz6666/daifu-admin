Component({
  data: {
    selected: 0,
    color: '#98a1b0',
    selectedColor: '#1677ff',
    bg: '#ffffff',
    border: 'rgba(0,0,0,.07)',
    list: [
      { pagePath: '/pages/index/index', text: '首页', icon: '🏠' },
      { pagePath: '/pages/orders/orders', text: '订单', icon: '🧾' },
      { pagePath: '/pages/me/me', text: '我的', icon: '👤' }
    ]
  },

  methods: {
    onTap(e) {
      const idx = e.currentTarget.dataset.index;
      const item = this.data.list[idx];
      if (idx === this.data.selected) return;
      wx.switchTab({ url: item.pagePath });
    }
  }
});
