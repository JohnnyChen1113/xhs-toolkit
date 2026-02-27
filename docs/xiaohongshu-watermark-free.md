# 小红书无水印图片下载 - 技术原理文档

## 概述

小红书（XiaoHongShu / RedNote）的图片默认带有水印。通过解析笔记页面嵌入的原始数据，可以获取到无水印的原始图片 CDN 地址。

## 完整流程

```
用户输入链接
    ↓
解析出 noteId（短链接需 302 跟随）
    ↓
后端请求 www.xiaohongshu.com/explore/{noteId} 获取 HTML
    ↓
从 HTML 中提取 window.__INITIAL_STATE__ JSON
    ↓
从 JSON 中提取 imageList
    ↓
从每张图的 URL 中提取 token，构造无水印 CDN 地址
    ↓
前端展示 & 下载
```

## Step 1: 解析链接获取 noteId

### 支持的 URL 格式

| 格式 | 示例 |
|------|------|
| 完整 explore 链接 | `https://www.xiaohongshu.com/explore/667f9a7b0000000001034abc` |
| discovery/item 链接 | `https://www.xiaohongshu.com/discovery/item/667f9a7b0000000001034abc` |
| 用户主页笔记链接 | `https://www.xiaohongshu.com/user/profile/{userId}/{noteId}` |
| 短链接（旧格式） | `http://xhslink.com/a/qsoHVeD0Liw1` |
| 短链接（新格式） | `http://xhslink.com/m/1gJ5tOG6M1b` |
| App 分享文本 | 包含上述任一链接的文本，可能有额外文字 |

### noteId 格式

24 位十六进制字符串，例如 `667f9a7b0000000001034abc`

### 提取正则

```javascript
// 从完整 URL 提取
const noteIdMatch = url.match(/(?:explore|discovery\/item|\/user\/profile\/\w+)\/([a-f0-9]{24})/);
const noteId = noteIdMatch?.[1];

// 从分享文本中提取链接
const urlMatch = text.match(/https?:\/\/(www\.xiaohongshu\.com\S+|xhslink\.com\/\S+)/);
```

### 短链接解析

短链接（`xhslink.com`）是 HTTP 302 重定向，需要跟随重定向获取最终 URL：

```javascript
// 后端代码 (Node.js)
const response = await fetch(shortUrl, { redirect: 'manual' });
const location = response.headers.get('location');
// location = "https://www.xiaohongshu.com/explore/{noteId}?..."
```

## Step 2: 请求笔记页面（后端）

### 为什么必须后端做？

`www.xiaohongshu.com` 不返回 `Access-Control-Allow-Origin` 头，浏览器的跨域策略会拦截前端直接请求。

### 请求方式

```javascript
const response = await fetch(`https://www.xiaohongshu.com/explore/${noteId}`, {
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Referer': 'https://www.xiaohongshu.com/explore',
    // Cookie 可选，但有 Cookie 更稳定
    // 'Cookie': 'web_session=...'
  },
});
const html = await response.text();
```

### 注意事项

- 无 Cookie 时可能返回登录页或验证码页面
- 请求频率过高会触发反爬（CAPTCHA）
- 建议加上 `web_session` Cookie 提高成功率

## Step 3: 提取 `__INITIAL_STATE__`

页面 HTML 中包含一个 `<script>` 标签，内容为：

```html
<script>window.__INITIAL_STATE__={...超长的 JS 对象...}</script>
```

### 提取代码

```javascript
const match = html.match(/window\.__INITIAL_STATE__=(.*?)<\/script>/s);
if (!match) throw new Error('未找到页面数据，可能触发了验证码');

let jsonStr = match[1].trim();

// 关键：JS 对象中可能包含 undefined，不是合法 JSON
jsonStr = jsonStr.replace(/undefined/g, 'null');

const state = JSON.parse(jsonStr);
```

## Step 4: 导航数据结构

### 获取笔记数据

```javascript
const noteDetailMap = state.note.noteDetailMap;
const noteId = Object.keys(noteDetailMap)[0];
const note = noteDetailMap[noteId].note;

// note 的关键字段：
// note.type      — "normal"（图文）或 "video"（视频）
// note.title     — 笔记标题
// note.desc      — 笔记正文
// note.imageList — 图片数组
// note.user      — 作者信息 { userId, nickname }
```

### 完整数据路径

```
__INITIAL_STATE__
  └── note
       └── noteDetailMap
            └── {noteId}
                 └── note
                      ├── noteId: "667f9a7b0000000001034abc"
                      ├── type: "normal"
                      ├── title: "笔记标题"
                      ├── desc: "笔记正文..."
                      ├── imageList: [
                      │    {
                      │      urlDefault: "http://sns-webpic-qc.xhscdn.com/.../spectrum/token_0.png!nd_dft_wlteh_webp_3",
                      │      url: "http://sns-webpic-qc.xhscdn.com/...",
                      │      width: 1080,
                      │      height: 1440,
                      │      traceId: "...",
                      │      stream: { h264: [{ masterUrl }] }  // Live 图
                      │    },
                      │    ...
                      │  ]
                      └── user: { userId, nickname }
```

## Step 5: 构造无水印图片 URL

### 从有水印 URL 提取 token

有水印 URL 示例：
```
http://sns-webpic-qc.xhscdn.com/202401011234/abcdef1234567890/spectrum/1040g0k030p..._0.png!nd_dft_wlteh_webp_3
```

提取规则：
```javascript
function extractToken(url) {
  // 方法1：按 "/" 分割取第5段往后，去掉 "!" 后缀
  const token = url.split('/').slice(5).join('/').split('!')[0];
  return token;
  // 结果: "spectrum/1040g0k030p..._0.png"
}

// 方法2：正则
function extractToken2(url) {
  const match = url.match(/xhscdn\.com\/[^/]+\/[^/]+\/(.+?)(?:!|$)/);
  return match?.[1];
}
```

### 无水印 CDN URL

| 方式 | URL 模板 | 说明 |
|------|----------|------|
| 推荐 | `https://sns-img-bd.xhscdn.com/{token}` | 原始格式，最高质量 |
| 指定格式 | `https://ci.xiaohongshu.com/{token}?imageView2/format/png` | 可选 png/jpeg/webp/avif |

### 完整提取代码

```javascript
function extractImages(note) {
  return note.imageList.map(img => {
    const rawUrl = img.urlDefault || img.url;
    const token = rawUrl.split('/').slice(5).join('/').split('!')[0];
    return {
      original: `https://sns-img-bd.xhscdn.com/${token}`,
      png: `https://ci.xiaohongshu.com/${token}?imageView2/format/png`,
      width: img.width,
      height: img.height,
      // Live 图（实况照片）
      liveUrl: img.stream?.h264?.[0]?.masterUrl || null,
    };
  });
}
```

## CDN 域名速查

| 域名 | 用途 |
|------|------|
| `sns-img-bd.xhscdn.com` | 无水印图片（推荐） |
| `ci.xiaohongshu.com` | 图片格式转换（支持 `?imageView2/format/xxx`） |
| `sns-webpic-qc.xhscdn.com` | 默认图片（有水印/有处理参数） |
| `sns-avatar-qc.xhscdn.com` | 用户头像 |

## 架构方案（Vercel 部署）

### 需要的改动

1. **去掉 `output: 'export'`**（静态导出不支持 API Routes）
2. **新增 API Route**：`app/api/parse/route.ts`

### API Route 设计

```
POST /api/parse
Body: { url: "https://www.xiaohongshu.com/explore/..." }
Response: {
  title: "笔记标题",
  desc: "笔记正文",
  author: "作者昵称",
  images: [
    {
      original: "https://sns-img-bd.xhscdn.com/...",
      width: 1080,
      height: 1440
    }
  ]
}
```

### 处理流程

```javascript
// app/api/parse/route.ts
export async function POST(request: Request) {
  const { url } = await request.json();

  // 1. 提取或解析 noteId
  let noteId = extractNoteId(url);
  if (!noteId && isShortLink(url)) {
    const resolved = await resolveShortLink(url);
    noteId = extractNoteId(resolved);
  }

  // 2. 请求小红书页面
  const html = await fetchXhsPage(noteId);

  // 3. 提取 __INITIAL_STATE__
  const state = parseInitialState(html);

  // 4. 提取笔记数据和无水印图片
  const note = state.note.noteDetailMap[noteId].note;
  const images = extractImages(note);

  return Response.json({ title: note.title, images, ... });
}
```

## 反爬风险和应对

| 风险 | 应对 |
|------|------|
| 无 Cookie 返回登录页 | 可选配置 `web_session` Cookie |
| 请求频率过高触发 CAPTCHA | 限流 + 缓存结果 |
| 小红书更新页面结构 | `__INITIAL_STATE__` 结构已稳定多年 |
| CDN URL 格式变化 | token 提取逻辑需要定期验证 |

## 参考资源

- [XHS-Downloader](https://github.com/JoeanAmier/XHS-Downloader) — Python 实现，最完整的开源工具
- [yt-dlp XiaoHongShu extractor](https://github.com/yt-dlp/yt-dlp) — `__INITIAL_STATE__` 解析参考
- [xiaohongshu-importer](https://github.com/bnchiang96/xiaohongshu-importer) — TypeScript 实现参考
- [jakubcerveny/gilbert](https://github.com/jakubcerveny/gilbert) — Gilbert 曲线算法参考
