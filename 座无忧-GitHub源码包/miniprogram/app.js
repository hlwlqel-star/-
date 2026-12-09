App({
  onLaunch() {
    if (!wx.cloud) { console.error('请使用 2.2.3 或以上基础库'); return; }
    // 全局只初始化一次 CloudBase 微信小程序原生云能力。
    const envId = 'cloud1-d0g445th36aaa5487';
    wx.cloud.init({ env: envId, traceUser: true });
    this.globalData = { user: null, demo: false, envId };
  },
  globalData: { user: null, demo: false, envId: 'cloud1-d0g445th36aaa5487' }
});
