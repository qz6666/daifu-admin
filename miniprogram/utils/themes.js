/**
 * 14 套主题定义
 * 小程序里不能用 CSS 变量 + JS 改样式表，所以主题是一组「主题对象」，
 * 由页面把它塞进 data.theme，WXML 里用 style="..." 内联绑定。
 */
const THEMES = [
  {
    id: 'wechat', name: '微信绿', swatch: ['#07c160', '#34d97b', '#e8f9ef'],
    bg: '#f6f7fb', card: '#ffffff', text: '#1a1d24', sub: '#98a1b0',
    primary: '#07c160', accent: '#ff3b30', line: 'rgba(0,0,0,.07)',
    gradFrom: '#07c160', gradTo: '#34d97b',
    navBg: '#ffffff', navFg: '#1a1d24',
    chipBg: '#ffffff', chipFg: '#5a6273',
    thumbBg: 'linear-gradient(140deg,#e9f9f0,#d3f3e1)',
    bannerBg: 'linear-gradient(120deg,#ffd66b,#ffb347)', bannerFg: '#4a3200',
    radius: 16, shadow: 'rgba(7,193,96,.6)', specOn: 'rgba(7,193,96,.08)',
    status: '#1a1d24', dark: false
  },
  {
    id: 'alipay', name: '支付宝蓝', swatch: ['#1677ff', '#4d9bff', '#e8f1ff'],
    bg: '#f6f7fb', card: '#ffffff', text: '#1a1d24', sub: '#98a1b0',
    primary: '#1677ff', accent: '#ff3b30', line: 'rgba(0,0,0,.07)',
    gradFrom: '#1677ff', gradTo: '#4d9bff',
    navBg: '#ffffff', navFg: '#1a1d24',
    chipBg: '#ffffff', chipFg: '#5a6273',
    thumbBg: 'linear-gradient(140deg,#eaf2ff,#d6e6ff)',
    bannerBg: 'linear-gradient(120deg,#ffd66b,#ffb347)', bannerFg: '#4a3200',
    radius: 16, shadow: 'rgba(22,119,255,.6)', specOn: 'rgba(22,119,255,.08)',
    status: '#1a1d24', dark: false
  },
  {
    id: 'douyin', name: '抖音黑', swatch: ['#161823', '#fe2c55', '#25f4ee'],
    bg: '#0f1117', card: '#1a1d26', text: '#f2f3f5', sub: '#7d8494',
    primary: '#fe2c55', accent: '#fe2c55', line: 'rgba(255,255,255,.09)',
    gradFrom: '#fe2c55', gradTo: '#ff6b8a',
    navBg: '#161823', navFg: '#f2f3f5',
    chipBg: '#1f232e', chipFg: '#a9b0c0',
    thumbBg: 'linear-gradient(140deg,#242833,#1a1d26)',
    bannerBg: 'linear-gradient(120deg,#fe2c55,#ff6b8a)', bannerFg: '#ffffff',
    radius: 16, shadow: 'rgba(254,44,85,.6)', specOn: 'rgba(254,44,85,.12)',
    status: '#ffffff', dark: true
  },
  {
    id: 'meituan', name: '美团黄', swatch: ['#ffc300', '#ffd84d', '#fff8e1'],
    bg: '#f6f7fb', card: '#ffffff', text: '#1a1d24', sub: '#98a1b0',
    primary: '#ffb800', accent: '#ff3b30', line: 'rgba(0,0,0,.07)',
    gradFrom: '#ffc300', gradTo: '#ffd84d',
    navBg: '#ffc300', navFg: '#3d2b00',
    chipBg: '#ffffff', chipFg: '#5a6273',
    thumbBg: 'linear-gradient(140deg,#fff8e1,#ffeeb8)',
    bannerBg: 'linear-gradient(120deg,#2b2b2b,#4a4a4a)', bannerFg: '#ffd84d',
    radius: 16, shadow: 'rgba(255,195,0,.6)', specOn: 'rgba(255,184,0,.12)',
    status: '#3d2b00', dark: false
  },
  {
    id: 'eleme', name: '饿了么蓝', swatch: ['#0085ff', '#3ba7ff', '#e6f4ff'],
    bg: '#f6f7fb', card: '#ffffff', text: '#1a1d24', sub: '#98a1b0',
    primary: '#0085ff', accent: '#ff3b30', line: 'rgba(0,0,0,.07)',
    gradFrom: '#0085ff', gradTo: '#3ba7ff',
    navBg: '#ffffff', navFg: '#1a1d24',
    chipBg: '#ffffff', chipFg: '#5a6273',
    thumbBg: 'linear-gradient(140deg,#e6f4ff,#cfe9ff)',
    bannerBg: 'linear-gradient(120deg,#ffd66b,#ffb347)', bannerFg: '#4a3200',
    radius: 16, shadow: 'rgba(0,133,255,.6)', specOn: 'rgba(0,133,255,.08)',
    status: '#1a1d24', dark: false
  },
  {
    id: 'jd', name: '京东红', swatch: ['#e1251b', '#ff5a4d', '#ffecea'],
    bg: '#f6f7fb', card: '#ffffff', text: '#1a1d24', sub: '#98a1b0',
    primary: '#e1251b', accent: '#e1251b', line: 'rgba(0,0,0,.07)',
    gradFrom: '#e1251b', gradTo: '#ff5a4d',
    navBg: '#e1251b', navFg: '#ffffff',
    chipBg: '#ffffff', chipFg: '#5a6273',
    thumbBg: 'linear-gradient(140deg,#ffecea,#ffd9d5)',
    bannerBg: 'linear-gradient(120deg,#ffd66b,#ffb347)', bannerFg: '#4a3200',
    radius: 16, shadow: 'rgba(225,37,27,.55)', specOn: 'rgba(225,37,27,.08)',
    status: '#ffffff', dark: false
  },
  {
    id: 'taobao', name: '淘宝橙', swatch: ['#ff5000', '#ff8a3d', '#fff0e8'],
    bg: '#f6f7fb', card: '#ffffff', text: '#1a1d24', sub: '#98a1b0',
    primary: '#ff5000', accent: '#ff5000', line: 'rgba(0,0,0,.07)',
    gradFrom: '#ff5000', gradTo: '#ff8a3d',
    navBg: '#ff5000', navFg: '#ffffff',
    chipBg: '#ffffff', chipFg: '#5a6273',
    thumbBg: 'linear-gradient(140deg,#fff0e8,#ffe0cc)',
    bannerBg: 'linear-gradient(120deg,#ffd66b,#ffb347)', bannerFg: '#4a3200',
    radius: 16, shadow: 'rgba(255,80,0,.55)', specOn: 'rgba(255,80,0,.08)',
    status: '#ffffff', dark: false
  },
  {
    id: 'pdd', name: '拼多多红', swatch: ['#e02e24', '#ff5c52', '#ffe9e7'],
    bg: '#f6f7fb', card: '#ffffff', text: '#1a1d24', sub: '#98a1b0',
    primary: '#e02e24', accent: '#e02e24', line: 'rgba(0,0,0,.07)',
    gradFrom: '#e02e24', gradTo: '#ff5c52',
    navBg: '#ffffff', navFg: '#1a1d24',
    chipBg: '#ffffff', chipFg: '#5a6273',
    thumbBg: 'linear-gradient(140deg,#ffe9e7,#ffd5d2)',
    bannerBg: 'linear-gradient(120deg,#ffd66b,#ffb347)', bannerFg: '#4a3200',
    radius: 16, shadow: 'rgba(224,46,36,.55)', specOn: 'rgba(224,46,36,.08)',
    status: '#1a1d24', dark: false
  },
  {
    id: 'kuaishou', name: '快手橙', swatch: ['#ff6a00', '#ffa04d', '#fff2e6'],
    bg: '#f6f7fb', card: '#ffffff', text: '#1a1d24', sub: '#98a1b0',
    primary: '#ff6a00', accent: '#ff6a00', line: 'rgba(0,0,0,.07)',
    gradFrom: '#ff6a00', gradTo: '#ffa04d',
    navBg: '#ffffff', navFg: '#1a1d24',
    chipBg: '#ffffff', chipFg: '#5a6273',
    thumbBg: 'linear-gradient(140deg,#fff2e6,#ffe3cc)',
    bannerBg: 'linear-gradient(120deg,#ffd66b,#ffb347)', bannerFg: '#4a3200',
    radius: 16, shadow: 'rgba(255,106,0,.55)', specOn: 'rgba(255,106,0,.08)',
    status: '#1a1d24', dark: false
  },
  {
    id: 'starbucks', name: '星巴克绿', swatch: ['#00704a', '#1d9d6e', '#e6f4ee'],
    bg: '#f6f7fb', card: '#ffffff', text: '#1a1d24', sub: '#98a1b0',
    primary: '#00704a', accent: '#ff3b30', line: 'rgba(0,0,0,.07)',
    gradFrom: '#00704a', gradTo: '#1d9d6e',
    navBg: '#00704a', navFg: '#ffffff',
    chipBg: '#ffffff', chipFg: '#5a6273',
    thumbBg: 'linear-gradient(140deg,#e6f4ee,#cfe9dd)',
    bannerBg: 'linear-gradient(120deg,#ffd66b,#ffb347)', bannerFg: '#4a3200',
    radius: 16, shadow: 'rgba(0,112,74,.5)', specOn: 'rgba(0,112,74,.08)',
    status: '#ffffff', dark: false
  },
  {
    id: 'mixue', name: '蜜雪红', swatch: ['#e60012', '#ff4d5a', '#ffe8ea'],
    bg: '#f6f7fb', card: '#ffffff', text: '#1a1d24', sub: '#98a1b0',
    primary: '#e60012', accent: '#e60012', line: 'rgba(0,0,0,.07)',
    gradFrom: '#e60012', gradTo: '#ff4d5a',
    navBg: '#e60012', navFg: '#ffffff',
    chipBg: '#ffffff', chipFg: '#5a6273',
    thumbBg: 'linear-gradient(140deg,#ffe8ea,#ffd2d6)',
    bannerBg: 'linear-gradient(120deg,#ffd66b,#ffb347)', bannerFg: '#4a3200',
    radius: 16, shadow: 'rgba(230,0,18,.5)', specOn: 'rgba(230,0,18,.08)',
    status: '#ffffff', dark: false
  },
  {
    id: 'luckin', name: '瑞幸蓝', swatch: ['#002d62', '#1a5a9e', '#e7eef7'],
    bg: '#f6f7fb', card: '#ffffff', text: '#1a1d24', sub: '#98a1b0',
    primary: '#002d62', accent: '#ff3b30', line: 'rgba(0,0,0,.07)',
    gradFrom: '#002d62', gradTo: '#1a5a9e',
    navBg: '#002d62', navFg: '#ffffff',
    chipBg: '#ffffff', chipFg: '#5a6273',
    thumbBg: 'linear-gradient(140deg,#e7eef7,#d2dded)',
    bannerBg: 'linear-gradient(120deg,#ffd66b,#ffb347)', bannerFg: '#4a3200',
    radius: 16, shadow: 'rgba(0,45,98,.5)', specOn: 'rgba(0,45,98,.08)',
    status: '#ffffff', dark: false
  },
  {
    id: 'sf', name: '顺丰黑', swatch: ['#111418', '#e60012', '#f0f1f3'],
    bg: '#f2f3f5', card: '#ffffff', text: '#1a1d24', sub: '#98a1b0',
    primary: '#111418', accent: '#e60012', line: 'rgba(0,0,0,.09)',
    gradFrom: '#111418', gradTo: '#33383f',
    navBg: '#111418', navFg: '#ffffff',
    chipBg: '#ffffff', chipFg: '#5a6273',
    thumbBg: 'linear-gradient(140deg,#f0f1f3,#e2e4e8)',
    bannerBg: 'linear-gradient(120deg,#e60012,#ff3b30)', bannerFg: '#ffffff',
    radius: 16, shadow: 'rgba(17,20,24,.5)', specOn: 'rgba(17,20,24,.07)',
    status: '#ffffff', dark: false
  },
  {
    id: 'xhs', name: '小红书红', swatch: ['#ff2442', '#ff6680', '#ffe8ec'],
    bg: '#f6f7fb', card: '#ffffff', text: '#1a1d24', sub: '#98a1b0',
    primary: '#ff2442', accent: '#ff2442', line: 'rgba(0,0,0,.07)',
    gradFrom: '#ff2442', gradTo: '#ff6680',
    navBg: '#ffffff', navFg: '#1a1d24',
    chipBg: '#ffffff', chipFg: '#5a6273',
    thumbBg: 'linear-gradient(140deg,#ffe8ec,#ffd6dd)',
    bannerBg: 'linear-gradient(120deg,#ffd66b,#ffb347)', bannerFg: '#4a3200',
    radius: 16, shadow: 'rgba(255,36,66,.55)', specOn: 'rgba(255,36,66,.08)',
    status: '#1a1d24', dark: false
  }
];

/** 给 WXML 用的派生字段（渐变字符串等） */
function decorate(t) {
  const o = Object.assign({}, t);
  o.grad = `linear-gradient(135deg,${t.gradFrom},${t.gradTo})`;
  o.headBg = `linear-gradient(160deg,${t.gradFrom},${t.gradTo})`;
  o.radiusPx = t.radius + 'px';
  return o;
}

function getTheme(id) {
  const t = THEMES.find(x => x.id === id) || THEMES[1];
  return decorate(t);
}

function allThemes() {
  return THEMES.map(decorate);
}

module.exports = { THEMES, getTheme, allThemes };
