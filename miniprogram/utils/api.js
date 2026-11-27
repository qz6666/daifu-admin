/**
 * 小程序 API 封装
 *
 * 默认连本机服务端。真机调试时把 BASE 改成电脑局域网 IP，
 * 并在微信开发者工具里勾选「不校验合法域名」。
 */
const BASE = 'http://127.0.0.1:3000';

function request(path, method, data) {
  return new Promise((resolve, reject) => {
    wx.request({
      url: BASE + path,
      method: method || 'GET',
      data: data || {},
      timeout: 8000,
      header: { 'Content-Type': 'application/json' },
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
        } else {
          reject(new Error('HTTP ' + res.statusCode));
        }
      },
      fail: (err) => reject(err)
    });
  });
}

module.exports = {
  BASE,
  ping: () => request('/api/ping'),
  getProducts: (all) => request('/api/products' + (all ? '?all=1' : '')),
  createOrder: (order) => request('/api/order', 'POST', order),
  track: (events) => request('/api/track', 'POST', { events })
};
