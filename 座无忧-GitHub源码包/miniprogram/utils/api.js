const call = (action, data={}) => wx.cloud.callFunction({ name:'seatAction', data:{ action, ...data } }).then(r=>r.result);
module.exports={call};
