# 座无忧：校园图书馆智能占座

原生微信小程序 + 微信云开发课程项目。包含座位查询、预约、扫码签到入口、临时离座、超时回收、信用记录、个人记录和管理员座位管理。

## 项目结构

```text
├─ project.config.json
├─ miniprogram/
│  ├─ app.js / app.json / app.wxss
│  ├─ utils/api.js
│  └─ pages/{home,seats,records,profile,admin}/ 页面文件
├─ cloudfunctions/
│  ├─ login/          微信身份登录与用户初始化
│  ├─ seatAction/     座位、预约及管理员操作
│  └─ cronRelease/    超时回收定时任务
└─ database/SCHEMA.md 集合、字段、索引与规则
```

## 导入与运行

1. 使用微信开发者工具导入本目录，填写自己的小程序 AppID；`touristappid` 仅用于界面预览，云开发需真实小程序项目。
2. 开通云开发；`miniprogram/app.js` 当前配置的环境 ID 为 `cloud1-d0g445th36aaa5487`，如使用其他环境，请替换为自己的云环境 ID。
3. 创建 `users`、`seats`、`bookings` 集合，索引和权限见 `database/SCHEMA.md`。
4. 右键部署 `cloudfunctions/login`、`seatAction`、`cronRelease`，选择云端安装依赖。
5. 给 `cronRelease` 配置定时触发器（每分钟）；云函数配置文件已附带触发器定义。
6. 初始化若干座位文档，或在 users 中把自己的 openid 对应用户 `role` 改为 `admin` 后，从个人页进入管理后台添加座位。

## 规则摘要

- 座位状态：`free` 可预约（绿）、`reserved/seated` 使用中（灰）、`away` 临时离座（黄）。
- 每人最多一条活动预约；预约 15 分钟内签到，临时离座 30 分钟。
- 定时云函数回收未签到或离座超时座位，信用扣 10 分并累计违约次数。
- 管理端由云函数根据 `users.role` 校验，客户端页面不构成权限边界。

## 课程作业限制及扩展建议

扫码签到使用微信小程序原生扫码。座位二维码内容格式为 `ZUOWUYOU:<number>`，例如 `ZUOWUYOU:101-01`；云函数会校验预约人、签到期限、座位编号和预约绑定关系。请为 `seats.number` 设置唯一索引，并将对应内容制作成二维码贴在座位处。预约当前使用基础读写演示流程，多文档并发写入不是事务；用于真实场景前须改成云数据库事务/云函数锁，保证抢座原子性。信用封禁、管理员签到码生成、开放时段管理可作为课程扩展。


