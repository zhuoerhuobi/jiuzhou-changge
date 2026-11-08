---
name: openai-image
description: 用 OpenAI Images API（默认 gpt-image-2，可用 --model 指定）按文字提示生成图片并保存为 PNG。需要生成插图、示意图或视觉素材时使用。
---

# OpenAI 生图

API key 由云环境网络代理注入到 api.openai.com 请求中，本地无需真实密钥。

```bash
python3 .claude/skills/openai-image/generate.py "提示词" -o 输出路径.png [--size 1024x1024|1536x1024|1024x1536] [--quality low|medium|high] [-r 参考图.png ...] [--retries 4]
```

- `-r` 可重复，传入参考图时走 images/edits，用于保持同一组图（如某朝代人物画像）的画风、构图一致；提示词里说明“以参考图为风格母版，只替换人物”。
- 上游 5xx 与超时自动退避重试（5、10、20、40 秒），4xx 直接报错。

- 默认输出到会话 scratchpad 或用户指定位置；不要把生成图提交进仓库，除非用户明确要求。
- 生成图是 AI 作品，不得作为史料、文物或历史影像呈现；用于页面时需标注“AI 生成示意”。
