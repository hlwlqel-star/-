const {call}=require('../../utils/api');

Page({
  data:{floors:['一层','二层','三层'],areas:['全部区域','安静区','讨论区','靠窗区'],floorIndex:0,areaIndex:0,seats:[],selected:null,freeCount:0,loadError:''},
  onShow(){this.loadSeats()},
  floorChange(e){this.setData({floorIndex:Number(e.detail.value),selected:null},()=>this.loadSeats())},
  areaChange(e){this.setData({areaIndex:Number(e.detail.value),selected:null},()=>this.loadSeats())},
  async loadSeats(){
    this.setData({loadError:'',selected:null});
    try{
      const result=await call('listSeats',{floor:this.data.floorIndex+1,area:this.data.areas[this.data.areaIndex]});
      if(!result.ok)throw new Error(result.message||'云函数返回失败');
      const seats=result.data||[];
      this.setData({seats,freeCount:seats.filter(seat=>seat.status==='free').length});
    }catch(error){
      // 失败时不显示可点击的假座位，防止用户对演示数据发起预约。
      this.setData({seats:[],freeCount:0,loadError:'读取失败。请确认 users 集合已创建并登录，且 seatAction 云函数已部署。'});
      console.error('读取座位失败：',error);
    }
  },
  selectSeat(e){const seat=e.currentTarget.dataset.seat;if(seat.status!=='free')return wx.showToast({title:'该座位暂不可预约',icon:'none'});this.setData({selected:seat})},
  async reserve(){
    if(!this.data.selected)return;
    try{
      const result=await call('reserve',{seatId:this.data.selected._id});
      if(!result.ok)return wx.showToast({title:result.message||'预约失败',icon:'none'});
      wx.showToast({title:'预约成功'});this.setData({selected:null});this.loadSeats();
    }catch(error){wx.showToast({title:'预约请求失败，请检查云函数日志',icon:'none'});console.error('预约失败：',error)}
  }
});
