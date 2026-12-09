const {call}=require('../../utils/api');

Page({
  data:{records:[]},
  onShow(){this.load()},
  async load(){
    try{
      const r=await call('myRecords');
      if(r.ok)this.setData({records:r.data});
    }catch(e){
      this.setData({records:[]});
      wx.showToast({title:'预约记录加载失败',icon:'none'});
    }
  },
  browse(){wx.switchTab({url:'/pages/seats/seats'})},
  async act(action,id){
    try{
      const r=await call(action,{bookingId:id});
      wx.showToast({title:r.message||(r.ok?'操作成功':'操作失败'),icon:'none'});
      if(r.ok)this.load();
    }catch(e){
      wx.showToast({title:'请检查云环境和网络',icon:'none'});
    }
  },
  checkin(e){
    const bookingId=e.currentTarget.dataset.id;
    wx.scanCode({
      onlyFromCamera:true,
      success:scan=>{
        const qrResult=String(scan.result||'').trim();
        if(!/^ZUOWUYOU:[A-Za-z0-9-]+$/.test(qrResult)){
          wx.showToast({title:'无效座位码，请扫描座位上的二维码',icon:'none'});
          return;
        }
        this.submitCheckin(bookingId,qrResult);
      },
      fail:error=>{
        const cancelled=/cancel/i.test(error.errMsg||'');
        wx.showToast({title:cancelled?'已取消扫码':'无法打开扫码，请重试',icon:'none'});
      }
    });
  },
  async submitCheckin(bookingId,qrResult){
    wx.showLoading({title:'正在核验座位'});
    try{
      const r=await call('checkin',{bookingId,qrResult});
      wx.hideLoading();
      wx.showToast({title:r.message||(r.ok?'签到成功':'签到失败'),icon:'none'});
      if(r.ok)this.load();
    }catch(e){
      wx.hideLoading();
      wx.showToast({title:'签到请求失败，请检查网络',icon:'none'});
    }
  },
  cancel(e){this.act('cancel',e.currentTarget.dataset.id)},
  leave(e){this.act('leave',e.currentTarget.dataset.id)},
  finish(e){this.act('finish',e.currentTarget.dataset.id)}
});
