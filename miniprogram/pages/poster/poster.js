const store = require('../../utils/store');
const qrcode = require('../../libs/qrcode');
const track = require('../../utils/track');

Page({
  data: {
    theme: {},
    order: null,
    amountText: '¥0.00',
    posterPath: '',
    drawing: true
  },

  onLoad() {
    const o = getApp().globalData.lastOrder || store.getOrders()[0];
    if (!o) {
      store.toast('没有可生成海报的订单');
      setTimeout(() => wx.navigateBack(), 900);
      return;
    }
    this.setData({
      theme: store.theme(),
      order: o,
      amountText: '¥' + Number(o.amount).toFixed(2)
    });
    wx.setNavigationBarColor({ frontColor: '#000000', backgroundColor: '#ffffff' });
    track.trackPage('poster', { productName: o.title, price: o.amount });
  },

  onReady() {
    this.draw();
  },

  onShow() {
    this.setData({ theme: store.theme() });
  },

  /* ---------- Canvas 2D 绘制 ---------- */
  draw() {
    const query = wx.createSelectorQuery();
    query.select('#poster')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res || !res[0] || !res[0].node) {
          this.setData({ drawing: false });
          store.toast('画布初始化失败');
          return;
        }
        const canvas = res[0].node;
        const ctx = canvas.getContext('2d');

        /* 按屏幕像素比放大，避免模糊 */
        const dpr = wx.getSystemInfoSync().pixelRatio || 2;
        const W = 750;
        const H = 1180;
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        ctx.scale(dpr, dpr);

        this.paint(ctx, W, H, canvas, dpr);
      });
  },

  paint(ctx, W, H, canvas, dpr) {
    const t = this.data.theme;
    const o = this.data.order;

    /* 背景渐变 */
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, t.gradFrom);
    grad.addColorStop(1, t.gradTo);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    /* 装饰圆 */
    ctx.fillStyle = 'rgba(255,255,255,.10)';
    ctx.beginPath();
    ctx.arc(W - 90, 120, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(70, H - 130, 150, 0, Math.PI * 2);
    ctx.fill();

    /* 头像 */
    ctx.fillStyle = 'rgba(255,255,255,.24)';
    this.roundRect(ctx, W / 2 - 52, 84, 104, 104, 30);
    ctx.fill();
    ctx.font = '56px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText('🌙', W / 2, 140);

    /* 标题 */
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText('我选好啦，帮我付一下～', W / 2, 250);

    ctx.font = '30px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.82)';
    ctx.fillText('一份小心意，等你签收', W / 2, 306);

    /* 白色卡片 */
    const cx = 62;
    const cy = 360;
    const cw = W - 124;
    const ch = 430;
    ctx.fillStyle = 'rgba(255,255,255,.97)';
    this.roundRect(ctx, cx, cy, cw, ch, 34);
    ctx.fill();

    /* 商品图区 */
    ctx.fillStyle = 'rgba(0,0,0,.04)';
    this.roundRect(ctx, cx + 40, cy + 36, cw - 80, 190, 24);
    ctx.fill();
    ctx.font = '92px sans-serif';
    ctx.fillStyle = '#222';
    ctx.fillText(o.emoji || '🎁', W / 2, cy + 132);

    /* 商品名 */
    ctx.font = 'bold 34px sans-serif';
    ctx.fillStyle = '#1a1d24';
    ctx.fillText(this.clip(ctx, o.title || '', cw - 90), W / 2, cy + 272);

    /* 价格 */
    ctx.font = 'bold 68px sans-serif';
    ctx.fillStyle = t.accent;
    ctx.fillText('¥' + Number(o.amount).toFixed(2), W / 2, cy + 352);

    ctx.font = '24px sans-serif';
    ctx.fillStyle = '#98a1b0';
    ctx.fillText('代付订单 · 演示环境', W / 2, cy + 398);

    /* 二维码 */
    const qrSize = 220;
    const qx = (W - qrSize) / 2;
    const qy = 850;
    ctx.fillStyle = '#fff';
    this.roundRect(ctx, qx - 18, qy - 18, qrSize + 36, qrSize + 36, 20);
    ctx.fill();
    this.drawQR(ctx, 'https://example.com/pay?demo=1', qx, qy, qrSize);

    /* 底部文字 */
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('长按识别 · 帮 TA 付款', W / 2, 1118);

    ctx.font = '22px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,.65)';
    ctx.fillText('纯前端原型 · 不接真实支付', W / 2, 1156);

    /* 导出图片 */
    wx.canvasToTempFilePath({
      canvas,
      x: 0,
      y: 0,
      width: W * dpr,
      height: H * dpr,
      destWidth: W * dpr,
      destHeight: H * dpr,
      success: (r) => {
        this.setData({ posterPath: r.tempFilePath, drawing: false });
      },
      fail: () => {
        this.setData({ drawing: false });
        store.toast('海报导出失败');
      }
    });
  },

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  },

  clip(ctx, s, maxW) {
    if (ctx.measureText(s).width <= maxW) return s;
    let out = s;
    while (out.length > 1 && ctx.measureText(out + '…').width > maxW) {
      out = out.slice(0, -1);
    }
    return out + '…';
  },

  drawQR(ctx, text, x, y, size) {
    let qr;
    try {
      qr = qrcode(0, 'M');
      qr.addData(text);
      qr.make();
    } catch (e) {
      ctx.fillStyle = '#eee';
      ctx.fillRect(x, y, size, size);
      return;
    }
    const n = qr.getModuleCount();
    const cell = size / n;
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#111';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
  },

  /* ---------- 交互 ---------- */
  onSave() {
    if (!this.data.posterPath) {
      store.toast('海报还在生成中');
      return;
    }
    wx.saveImageToPhotosAlbum({
      filePath: this.data.posterPath,
      success: () => store.toast('已保存到相册', 'success'),
      fail: (err) => {
        if (err.errMsg && err.errMsg.indexOf('auth') >= 0) {
          wx.showModal({
            title: '需要相册权限',
            content: '请在设置里允许保存到相册',
            confirmText: '去设置',
            success: (r) => { if (r.confirm) wx.openSetting(); }
          });
        } else {
          store.toast('保存失败');
        }
      }
    });
  },

  onCopy() {
    wx.setClipboardData({
      data: 'https://example.com/pay?demo=1',
      success: () => store.toast('演示链接已复制')
    });
  },

  onPreview() {
    if (!this.data.posterPath) return;
    wx.previewImage({ urls: [this.data.posterPath] });
  },

  onShareAppMessage() {
    const o = this.data.order;
    return {
      title: `帮我付一下：${o ? o.title : '代付订单'}`,
      path: `/pages/share/share?no=${o ? o.no : ''}`,
      imageUrl: this.data.posterPath || ''
    };
  }
});
