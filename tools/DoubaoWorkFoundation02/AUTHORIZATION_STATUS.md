# 官方授权状态记录（TASK-DOUBAO-WORK-02）

## 1. 授权方式

- 只使用官方 CLI 自带登录流程：`doubao login --qr=png`（等价于官方帮助中的 `doubao login` / `doubao auth login`）。
- 隔离配置目录：`tools/DoubaoWorkFoundation02/.local/profile`；`.local/` 已在 `.gitignore` 中忽略，认证数据只保留在该本地未跟踪目录。
- 未读取、复制或导出桌面豆包客户端认证文件；未绕过登录；未把 Cookie、Token 或认证文件写入任何 Git 跟踪文件。

## 2. 授权前状态

- 时间（UTC）：2026-12-17T19:26:10Z
- 命令：`node .local\runner\node_modules\@bytedance\doubao-cli\scripts\run.cjs auth status`
- 退出码：4
- 结果：`login_required: 当前未登录，请运行 doubao login 登录`
- 证据：`evidence/auth/auth_status_before_login.stdout.txt`、`auth_status_before_login.stderr.txt`（已脱敏）

## 3. 用户扫码授权

- 命令：`node .local\runner\node_modules\@bytedance\doubao-cli\scripts\run.cjs login --qr=png`
- 官方 CLI 输出临时二维码文件路径并提示：`请使用豆包移动端扫码并在手机上确认；按 Ctrl+C 可取消`
- 二维码由用户在对话中本人扫描并在豆包移动端确认；助手未代替用户操作、未读取登录凭据。二维码临时路径已在证据中替换为 `<TEMP_QR_IMAGE_PATH>`（**REDACTED_FOR_PRIVACY**）。
- 授权完成后的官方输出：`登录成功，账号已通过验证`
- 证据：`evidence/auth/login_qr_stdout.log`、`login_qr_stderr.log`

## 4. 授权后验证

- 时间（UTC）：2026-12-17T19:31:14Z
- 命令：`node .local\runner\node_modules\@bytedance\doubao-cli\scripts\run.cjs auth status --verify`
- 退出码：0
- 输出：`登录成功，账号已通过验证`；账号/设备标识已在证据中脱敏为 `<REDACTED_USER_ID>`、`<REDACTED_DEVICE_ID>`（**REDACTED_FOR_PRIVACY**）
- 证据：`evidence/auth/auth_status_verify.stdout.txt`、`auth_status_verify.stderr.txt`
- 结构化记录：`evidence/auth/auth_summary.json`

## 5. 边界与限制

- 本次授权仅在当前隔离 profile 中验证通过；长期会话续期、撤销、重新登录、多账号切换与退出流程未测试，保留在 `DWF02-GAP-02`（OPEN）。
- 任何认证资料均未进入 Git；证据只保留脱敏后的状态文本与退出码。
- **B. 官方授权：PASS**。