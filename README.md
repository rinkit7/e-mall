# 部署与验收

本目录用于朱牵头的「干净环境部署验收」，对应主线提交 `89362b2`（PR #47 已合入）。

| 文件 | 用途 |
| --- | --- |
| `clean-deploy.md` | 从空库、空依赖开始，启动后端 + 两端前端的完整步骤 |
| `acceptance.md` | 部署冒烟、主流程回归、售后双端验收用例与判定标准 |
| `验收记录-20261202.md` | 本次验收记录，执行后把结果改为通过/失败并签字 |
| `../../deploy/smoke.ps1` | 一条命令跑接口与两端页面的冒烟检查 |
| `../../deploy/nginx.conf.example` | 生产 Nginx 配置示例 |
| `../../deploy/env.example` | 后端环境变量示例 |

## 快速执行顺序

1. 按 `clean-deploy.md` 第 0~4 节准备环境、初始化数据库、构建并启动后端；
2. 按第 5~6 节构建两端前端，用 Nginx 或 preview 起服务；
3. 按 `acceptance.md` 跑冒烟和主流程回归；
4. 把结果填进 `验收记录-20261202.md`，截图放 `docs/deploy/screenshots/`；
5. 提交到仓库，群里 @饶 复核。

冒烟可以一条命令跑：

```powershell
powershell -ExecutionPolicy Bypass -File deploy/smoke.ps1 `
  -Api http://127.0.0.1:8080/api `
  -UserWeb http://127.0.0.1:5173 `
  -AdminWeb http://127.0.0.1:5174 `
  -AdminUser admin -AdminPass admin123
```

## 边界

- 售后双端验收依赖张接入后台售后页面；页面未接通前，售后用例标记「阻塞」，不影响部署验收结论。
- 优惠券、超时自动关单在 P2，不纳入本次验收。