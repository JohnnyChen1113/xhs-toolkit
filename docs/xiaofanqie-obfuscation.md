# 小番茄图片混淆 - 技术原理文档

## 概述

小番茄图片混淆是一种基于空间填充曲线的图片像素重排技术。它通过改变像素的位置来使图片变得不可辨认，同时保持像素的空间相关性，使得混淆后的图片经过 JPEG 压缩仍能保持较小的文件体积。

## 现有工具

| 网站 | 说明 |
|------|------|
| https://xfqtphx.netlify.app/ | 原版在线工具，仅支持 XFQ 模式 |
| https://xiaofanqiehunxiao.com/ | 独立域名版本 |
| https://ranzt.com/xiaofanqiehunxiao | 镜像站 |
| https://tj.qdqqd.com/tphx/ | 柯艺云版本，支持 6 种混淆模式 + Web Worker + 可选 WASM |

## 核心算法

### 1. Gilbert 空间填充曲线

Gilbert 曲线是广义 Hilbert 曲线的变体，支持**任意矩形尺寸**（不要求 2 的幂次方）。

**原理**：递归地将矩形区域分割为子区域，生成一条连续路径遍历所有像素坐标。曲线上相邻的点在二维空间中也相邻，这就是"空间相关性"。

**参考实现**：[jakubcerveny/gilbert](https://github.com/jakubcerveny/gilbert)（BSD-2 开源）

```javascript
function generateGilbertCurve(width, height) {
  const coordinates = [];
  if (width >= height) {
    generate2d(0, 0, width, 0, 0, height, coordinates);
  } else {
    generate2d(0, 0, 0, height, width, 0, coordinates);
  }
  return coordinates; // [[x0,y0], [x1,y1], ..., [xN,yN]]
}

function generate2d(x, y, ax, ay, bx, by, coordinates) {
  const w = Math.abs(ax + ay);
  const h = Math.abs(bx + by);
  const dax = Math.sign(ax), day = Math.sign(ay);
  const dbx = Math.sign(bx), dby = Math.sign(by);

  if (h === 1) {
    // 平凡行填充
    for (let i = 0; i < w; i++) {
      coordinates.push([x, y]);
      x += dax; y += day;
    }
    return;
  }
  if (w === 1) {
    // 平凡列填充
    for (let i = 0; i < h; i++) {
      coordinates.push([x, y]);
      x += dbx; y += dby;
    }
    return;
  }

  let ax2 = Math.floor(ax / 2), ay2 = Math.floor(ay / 2);
  let bx2 = Math.floor(bx / 2), by2 = Math.floor(by / 2);
  const w2 = Math.abs(ax2 + ay2);
  const h2 = Math.abs(bx2 + by2);

  if (2 * w > 3 * h) {
    // 宽矩形：分成两部分
    if ((w2 % 2) && (w > 2)) { ax2 += dax; ay2 += day; }
    generate2d(x, y, ax2, ay2, bx, by, coordinates);
    generate2d(x + ax2, y + ay2, ax - ax2, ay - ay2, bx, by, coordinates);
  } else {
    // 标准情况：上-横-下 三段
    if ((h2 % 2) && (h > 2)) { bx2 += dbx; by2 += dby; }
    generate2d(x, y, bx2, by2, ax2, ay2, coordinates);
    generate2d(x + bx2, y + by2, ax, ay, bx - bx2, by - by2, coordinates);
    generate2d(
      x + (ax - dax) + (bx2 - dbx), y + (ay - day) + (by2 - dby),
      -bx2, -by2, -(ax - ax2), -(ay - ay2), coordinates
    );
  }
}
```

### 2. 黄金比例偏移

偏移量使用黄金比例的共轭值：

```
offset = Math.round((√5 - 1) / 2 × width × height)
       ≈ 0.618 × 像素总数
```

黄金比例能确保像素被最均匀地打散，避免出现短周期。

## 六种混淆模式

### Mode 1: XFQ（小番茄混淆）— 无需密钥

最核心的模式，所有工具都支持。

**加密**：把曲线位置 i 的像素移到位置 (i + offset) % N
```javascript
for (let i = 0; i < N; i++) {
  const [oldX, oldY] = curve[i];
  const [newX, newY] = curve[(i + offset) % N];
  // 把 (oldX, oldY) 的像素复制到 (newX, newY)
}
```

**解密**：反向操作，把位置 (i + offset) % N 的像素放回位置 i
```javascript
for (let i = 0; i < N; i++) {
  const [oldX, oldY] = curve[i];
  const [newX, newY] = curve[(i + offset) % N];
  // 把 (newX, newY) 的像素复制到 (oldX, oldY)
}
```

**多次混淆优化**：N 次混淆可以合并为一次，`totalOffset = (baseOffset * count) % N`

### Mode 2: 方块混淆（Block Shuffle）— 需要密钥

将图片分成 32×32 的方块网格，用 MD5(key) 生成置换表，打乱方块位置。

- 密钥派生：`amess(length, key)` — Fisher-Yates 洗牌 + MD5 做 PRNG
- 图片尺寸会被 pad 到 32 的倍数
- 同一密钥加密解密可逆

```javascript
function amess(arrlength, key) {
  var arr = Array.from({length: arrlength}, (_, i) => i);
  for (var i = arrlength - 1; i > 0; i--) {
    var rand = parseInt(md5(key + i.toString()).substr(0, 7), 16) % (i + 1);
    [arr[rand], arr[i]] = [arr[i], arr[rand]];
  }
  return arr;
}
```

### Mode 3: 行像素混淆（Row Pixel）— 需要密钥

按行对像素列进行 MD5 密钥置换。每行的置换受相邻行影响。

### Mode 4: 逐像素混淆（Per-Pixel）— 需要密钥

对每个像素单独计算置换位置。最慢但安全性最高。行和列都参与置换。

### Mode 5: PicEncrypt 行模式（PE1）— 需要混沌密钥

使用 Logistic 混沌映射生成置换序列：
```
x[n+1] = 3.9999999 × x[n] × (1 - x[n])
```
密钥是 0-1 之间的小数，作为混沌系统的初始值。仅置换列。

### Mode 6: PicEncrypt 行列模式（PE2）— 需要混沌密钥

两遍 Logistic 混沌映射：先按行置换列，再按列置换行。安全性最高。

## 技术架构

### 前端处理流程

```
上传图片 → Canvas drawImage → getImageData → Web Worker 处理 → putImageData → toBlob → 下载
```

### 关键技术点

1. **纯前端处理**：所有计算在浏览器完成，图片不上传服务器
2. **Web Worker**：避免阻塞主线程（大图处理可能需要数秒）
3. **Canvas API**：`getImageData` 获取 RGBA 像素数组，`putImageData` 写回
4. **输出格式**：JPEG quality 0.95（平衡质量和文件大小）
5. **大图处理**：超过 8MP 或 4000×4000 时自动缩放

### 为什么混淆后 JPEG 压缩仍有效？

Gilbert 曲线保持空间相关性 → 曲线上相邻的像素在原图中也是空间相邻的 → 像素被偏移后，新位置上的相邻像素仍然具有相似的颜色值 → JPEG 的 DCT 变换仍能有效压缩。

## 项目文件结构

```
public/worker.js    — Web Worker，包含所有 6 种模式的加密/解密实现
app/page.tsx        — 主页面 UI，模式选择、文件上传、Canvas 处理
```
