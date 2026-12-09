# 原生小程序扫码签到实施计划

> **执行方式：** 在当前会话逐项实现；不使用子代理。

**目标：** 让预约用户通过微信小程序原生扫码，且只有扫描到自己预约的座位码时才能签到。

**架构：** 小程序端调用 `wx.scanCode` 并将扫码原文与预约 ID 传到 `seatAction` 云函数。云函数以微信 OPENID 校验预约归属、有效期、二维码座位编号、座位状态和 bookingId 绑定后，再更新签到状态。

**技术栈：** 微信原生小程序、CloudBase 云函数、CloudBase 文档数据库。

---

## 文件职责

- `miniprogram/pages/records/records.js`：调用微信扫码、检查二维码格式、向云函数提交扫码原文并提示结果。
- `cloudfunctions/seatAction/index.js`：服务端解析座位码、校验预约和座位状态、完成签到更新。
- `database/SCHEMA.md`：记录座位码格式及 `seats.number` 唯一性要求。
- `docs/superpowers/specs/2026-12-09-native-miniprogram-scan-checkin-design.md`：批准的设计依据。

## Task 1: 小程序传递扫码内容

- [x] 修改 `checkin(e)`：使用 `wx.scanCode({onlyFromCamera:true, scanType:['qrCode']})`。
- [x] 对 `res.result` 做字符串清理及 `^ZUOWUYOU:[A-Za-z0-9-]+$` 前缀/格式检查。
- [x] 调用 `call('checkin', {bookingId, qrResult})`；请求期间显示 loading，成功刷新列表，错误显示云函数返回原因，取消扫码只显示轻提示。

## Task 2: 云函数校验与签到

- [x] 将 `checkin` action 改为独立的 `checkin(bookingId, qrResult, OPENID)` 服务端流程。
- [x] 校验扫码内容格式；查询 seat number，必须唯一；读取本人 booking 和 seat。
- [x] 校验 booking 状态、签到截止时间、booking.seatId 与 seat._id 相同、seat.status 为 reserved 且 seat.bookingId 与 booking._id 相同。
- [x] 全部通过后更新 booking.status / checkedInAt 与 seat.status / updatedAt；失败时不写数据库并返回清晰中文原因。

## Task 3: 更新数据库说明与交付说明

- [x] 在 `database/SCHEMA.md` 补充 `ZUOWUYOU:<seatNumber>` 约定及唯一编号约束。
- [x] 静态检查小程序调用参数与云函数字段一致；检查签到分支中没有绕过扫码的旧调用。
- [x] 告知用户重新上传 `seatAction` 云函数，并提供座位二维码内容示例 `ZUOWUYOU:101-01`。

## 验收场景

- 对应座位码、本人有效预约：成功签到。
- 错误格式、错误座位号、重复座位号、已过期预约、他人预约、座位状态或 bookingId 不匹配：失败且不改状态。
- 取消扫码：预约保持待签到。

## 当前限制

项目目录没有 `.git`，因此不能按常规 Git 工作流提交计划或代码。此任务不包含 H5 摄像头扫码、动态二维码签名和 H5/小程序数据同步。
