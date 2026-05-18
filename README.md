# Trump Market Alert

一个小型监听工具：轮询特朗普公开发言，把新内容交给 Azure OpenAI 分析；只有当模型判断它同时满足“美股相关、信息有用、情况紧急”时，才通过 Telegram Bot 往群里发警告。

> 这不是自动交易系统，也不是投资建议。它只做“信息筛选 + 告警”，最终交易判断仍应由你自己负责。

## 快速开始

```bash
cp .env.example .env
```

编辑 `.env`，填入：

- `AZURE_API_KEY`
- `AZURE_OPENAI_RESPONSES_URL`
- 至少配置一个告警渠道：Telegram 或 QQ

先 dry run 测一下：

```bash
DRY_RUN=true BACKFILL_ON_START=true npm run once
```

如果机器上没有 npm，也可以直接用 Node：

```bash
DRY_RUN=true BACKFILL_ON_START=true node src/index.js --once
```

正式运行：

```bash
npm start
```

或：

```bash
node src/index.js
```

## Telegram Chat ID

把 bot 拉进群并给它发消息权限，然后在浏览器访问：

```text
https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getUpdates
```

在返回 JSON 里找 `message.chat.id`。群通常是负数，超级群常见 `-100...`。

## QQ 群消息

如果你有 QQ Bot 的 HTTP 接口，可以在 `.env` 里开启：

```bash
QQ_ENABLED=true
QQ_API_URL=http://your-qq-bot-host:5555/api/group-message/send
QQ_GROUP_ID=123456789
QQ_KEY=your_qq_bot_key
QQ_AT_USER_IDS=123456,234567
QQ_DAILY_LIMIT=3
```

接口请求体会是：

```json
{
  "groupId": 123456789,
  "userIds": [123456, 234567],
  "key": "your_qq_bot_key",
  "message": "告警文本"
}
```

## 运行逻辑

- 默认来源：`https://thetrumpfeed.org/api/posts`
- 默认平台：`truth-social,x,facebook`
- 首次运行默认只记录当前可见帖子，不告警，避免历史消息刷屏。
- 后续每轮只分析新帖子。
- 只有 Azure OpenAI 输出 `should_alert=true`，且 `urgency >= MIN_URGENCY`、`confidence >= MIN_CONFIDENCE` 才发 Telegram。

## 常用参数

`.env` 可配置：

- `POLL_INTERVAL_SECONDS=60`
- `MIN_URGENCY=8`
- `MIN_CONFIDENCE=0.65`
- `AZURE_OPENAI_MODEL=gpt-5.5`
- `AZURE_OPENAI_RESPONSES_URL=https://your-resource-name.cognitiveservices.azure.com/openai/responses?api-version=2025-04-01-preview`
- `AZURE_OPENAI_ENDPOINT=https://your-resource-name.cognitiveservices.azure.com`
- `AZURE_OPENAI_API_VERSION=2025-04-01-preview`
- `AZURE_OPENAI_MAX_OUTPUT_TOKENS=1024`
- `AZURE_OPENAI_RETRY_COUNT=3`
- `AZURE_OPENAI_RETRY_BASE_MS=2000`
- `ANALYSIS_DELAY_MS=1000`
- `TELEGRAM_ENABLED=true`
- `QQ_ENABLED=false`
- `QQ_API_URL=http://your-qq-bot-host:5555/api/group-message/send`
- `QQ_GROUP_ID=123456789`
- `QQ_KEY=your_qq_bot_key`
- `QQ_AT_USER_IDS=123456,234567`
- `QQ_DAILY_LIMIT=3`
- `QQ_DAILY_LIMIT_TIME_ZONE=Asia/Shanghai`
- `DRY_RUN=true`
- `BACKFILL_ON_START=true`
- `TRUMP_FEED_PLATFORMS=truth-social,x,facebook,potus-x,potus-facebook`

## 长期运行

可以用 `pm2`、`systemd`、Docker、或服务器 cron/system service 跑。最简单的本机方式：

```bash
npm install -g pm2
pm2 start npm --name trump-market-alert -- start
pm2 logs trump-market-alert
```
