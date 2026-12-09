const cloud=require('wx-server-sdk');cloud.init({env:cloud.DYNAMIC_CURRENT_ENV});const db=cloud.database(),_ =db.command;
const ok=data=>({ok:true,data}),fail=message=>({ok:false,message});
async function userOf(openid){const r=await db.collection('users').where({openid}).limit(1).get();if(r.data.length)return r.data[0];const user={openid,role:'student',credit:100,violationCount:0,createdAt:db.serverDate()};const created=await db.collection('users').add({data:user});return{...user,_id:created._id}}
exports.main=async(event)=>{const {OPENID}=cloud.getWXContext(),action=event.action;try{const user=await userOf(OPENID);if(action==='stats'){const [a,b]=await Promise.all([db.collection('seats').where({status:'free'}).count(),db.collection('seats').where({status:_.in(['reserved','seated','away'])}).count()]);return ok({available:a.total,occupied:b.total})}
if(action==='listSeats'){let where={floor:event.floor};if(event.area&&event.area!=='全部区域')where.area=event.area;const r=await db.collection('seats').where(where).limit(100).get();return ok(r.data)}
if(action==='myRecords'){const r=await db.collection('bookings').where({openid:OPENID,status:_.in(['reserved','seated','away'])}).orderBy('createdAt','desc').limit(50).get();return ok(r.data.map(x=>({...x,statusText:({reserved:'待签到',seated:'使用中',away:'临时离座'})[x.status],dateText:x.createdAt?new Date(x.createdAt).toLocaleDateString():'今天',timeText:x.seatLabel||'',remaining:x.awayUntil?Math.max(0,Math.ceil((new Date(x.awayUntil)-Date.now())/60000)):0})))}
if(action==='reserve'){if(user.activeBookingId)return fail('你已有进行中的预约');const seat=await db.collection('seats').doc(event.seatId).get();if(seat.data.status!=='free')return fail('座位已被预约');const now=Date.now(),booking={openid:OPENID,seatId:event.seatId,seatLabel:seat.data.number,status:'reserved',checkinDeadline:new Date(now+15*60000),createdAt:db.serverDate()};const b=await db.collection('bookings').add({data:booking});await db.collection('seats').doc(event.seatId).update({data:{status:'reserved',bookingId:b._id,updatedAt:db.serverDate()}});await db.collection('users').doc(user._id).update({data:{activeBookingId:b._id}});return ok({_id:b._id})}
if(action==='checkin')return checkin(event.bookingId,event.qrResult,OPENID);
if(action==='leave'){const r=await owned(event.bookingId,OPENID);if(r.status!=='seated')return fail('当前状态不能离座');await db.collection('bookings').doc(r._id).update({data:{status:'away',awayUntil:new Date(Date.now()+30*60000)}});await db.collection('seats').doc(r.seatId).update({data:{status:'away'}});return ok({message:'已开启 30 分钟离座计时'})}
if(action==='finish'||action==='cancel'){const r=await owned(event.bookingId,OPENID);if(!['reserved','seated','away'].includes(r.status))return fail('预约状态已变化');await release(r,false);return ok({message:'座位已释放'})}
if(action==='adminList'||action==='adminAddSeat'){if(user.role!=='admin')return fail('仅管理员可操作');if(action==='adminAddSeat'){await db.collection('seats').add({data:{number:event.number,floor:1,area:'安静区',status:'free',createdAt:db.serverDate()}});return{ok:true,message:'座位已添加'}}const r=await db.collection('seats').limit(100).get(),[a,b]=await Promise.all([db.collection('seats').where({status:'free'}).count(),db.collection('seats').where({status:_.in(['reserved','seated','away'])}).count()]);return{ok:true,data:r.data,stats:{total:r.data.length,available:a.total,occupied:b.total}}}
return fail('未知操作');}catch(e){return fail(e.message||'操作失败')}};
async function checkin(id,qrResult,openid){
 const match=/^ZUOWUYOU:([A-Za-z0-9-]+)$/.exec(String(qrResult||'').trim());
 if(!match)return fail('座位二维码格式无效');
 const matches=await db.collection('seats').where({number:match[1]}).limit(2).get();
 if(matches.data.length===0)return fail('二维码中的座位编号不存在');
 if(matches.data.length>1)return fail('座位编号重复，请联系管理员修正数据库');
 let booking;
 try{booking=await owned(id,openid)}catch(e){return fail('预约不存在或无权操作')}
 if(booking.status!=='reserved')return fail('该预约当前不能签到');
 const deadline=booking.checkinDeadline?new Date(booking.checkinDeadline).getTime():NaN;
 if(!Number.isFinite(deadline))return fail('预约签到期限无效，请联系管理员');
 if(Date.now()>deadline)return fail('签到已超时，座位将按规则自动释放');
 const seat=matches.data[0];
 if(seat._id!==booking.seatId)return fail('二维码座位与当前预约不匹配');
 if(seat.status!=='reserved'||seat.bookingId!==booking._id)return fail('座位状态已变化，请刷新后重试');
 await db.collection('bookings').doc(booking._id).update({data:{status:'seated',checkedInAt:db.serverDate()}});
 await db.collection('seats').doc(seat._id).update({data:{status:'seated',updatedAt:db.serverDate()}});
 return ok({message:'签到成功'});
}
async function owned(id,openid){const r=await db.collection('bookings').doc(id).get();if(r.data.openid!==openid)throw Error('无权操作');return r.data}
async function transition(id,openid,from,to,extra){const r=await owned(id,openid);if(r.status!==from)return fail('预约状态已变化');await db.collection('bookings').doc(id).update({data:{status:to,...extra}});await db.collection('seats').doc(r.seatId).update({data:{status:to}});return ok({message:'签到成功'})}
async function release(b,violation){await db.collection('bookings').doc(b._id).update({data:{status:violation?'violation':'finished',finishedAt:db.serverDate()}});await db.collection('seats').doc(b.seatId).update({data:{status:'free',bookingId:null,updatedAt:db.serverDate()}});const u=await db.collection('users').where({openid:b.openid}).limit(1).get();if(u.data.length){const d={activeBookingId:null};if(violation){d.credit=_.inc(-10);d.violationCount=_.inc(1)}await db.collection('users').doc(u.data[0]._id).update({data:d})}}
