# 云数据库设计

建议权限：三个集合均禁止客户端直接写入；`users` 客户端仅可读取自己的记录，座位公开只读，预约仅本人可读。所有写入由云函数完成。

## users

| 字段 | 类型 | 说明 |
|---|---|---|
| openid | string | 微信用户唯一标识，唯一索引 |
| role | string | `student` / `admin` |
| credit | number | 信用分，默认 100，违约 -10 |
| violationCount | number | 累计违约 |
| activeBookingId | string/null | 当前活动预约，执行一人一座限制 |
| createdAt | date | 首次登录时间 |

索引：`openid` 唯一。

## seats

| 字段 | 类型 | 说明 |
|---|---|---|
| number | string | 展示编号，如 201-01 |
| floor | number | 楼层 |
| area | string | 安静区/讨论区/靠窗区 |
| status | string | `free` / `reserved` / `seated` / `away` |
| bookingId | string/null | 当前占用预约 |
| updatedAt | date | 状态更新时间 |

索引：`floor + area + status`；`status`。必须为 `number` 建唯一索引，以保证座位二维码能唯一定位座位。

## bookings

| 字段 | 类型 | 说明 |
|---|---|---|
| openid | string | 预约人 |
| seatId | string | 座位文档 ID |
| seatLabel | string | 座位编号快照 |
| status | string | `reserved` / `seated` / `away` / `finished` / `cancelled` / `violation` |
| checkinDeadline | date | 预约后 15 分钟截止 |
| checkedInAt | date | 签到时间 |
| awayUntil | date | 临时离座截止时间 |
| createdAt | date | 创建时间 |
| finishedAt | date | 结束/回收时间 |

索引：`openid + status + createdAt(倒序)`；`status + checkinDeadline`；`status + awayUntil`；`seatId + status`。

## 状态流转

```text
free seat -> reserved (booking created, deadline +15m)
reserved -> seated (valid check-in)
seated -> away (30m lock)
seated/away -> finished (student ends session)
reserved deadline / away deadline -> violation + seat free + credit -10
reserved -> cancelled (student cancels)
```

生产实现中建议将预约、座位状态、用户活动预约 ID 三处写入放在同一事务内，并在事务中再次检查座位为 `free` 和用户无活动预约，避免并发抢占。定时任务需幂等：仅处理仍处于对应活动状态的 booking。

## 扫码签到二维码

每个座位二维码内容必须为 `ZUOWUYOU:<number>`，其中 `<number>` 对应 `seats.number`，例如座位编号 `101-01` 的二维码内容为 `ZUOWUYOU:101-01`。`seats.number` 必须唯一；签到云函数会通过该编号定位座位，并确认它与本人预约的 `seatId`、座位 `bookingId` 和当前状态一致。二维码只作为座位标识，不能替代预约身份校验。

