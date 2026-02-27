import { NextRequest, NextResponse } from "next/server";
import { signRequest, generateA1, generateWebId } from "@/lib/xhs-sign";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// ============================================================
// 限流：基于 IP 的滑动窗口，保护账号安全
// ============================================================

const RATE_LIMIT_WINDOW = 60_000; // 1 分钟窗口
const RATE_LIMIT_MAX = 5;         // 每窗口最多 5 次请求
const GLOBAL_RATE_WINDOW = 60_000;
const GLOBAL_RATE_MAX = 20;       // 全局每分钟最多 20 次

// IP -> timestamp[]
const ipRequests = new Map<string, number[]>();
const globalRequests: number[] = [];

// 定期清理过期记录，防止内存泄漏
let lastCleanup = Date.now();

function cleanupRateLimits() {
  const now = Date.now();
  if (now - lastCleanup < 30_000) return; // 每 30 秒清理一次
  lastCleanup = now;
  const cutoff = now - RATE_LIMIT_WINDOW;
  for (const [ip, times] of ipRequests) {
    const filtered = times.filter((t) => t > cutoff);
    if (filtered.length === 0) {
      ipRequests.delete(ip);
    } else {
      ipRequests.set(ip, filtered);
    }
  }
}

function checkRateLimit(ip: string): { ok: boolean; retryAfter?: number } {
  const now = Date.now();
  cleanupRateLimits();

  // 全局限流
  while (globalRequests.length > 0 && globalRequests[0] <= now - GLOBAL_RATE_WINDOW) {
    globalRequests.shift();
  }
  if (globalRequests.length >= GLOBAL_RATE_MAX) {
    const retryAfter = Math.ceil((globalRequests[0] + GLOBAL_RATE_WINDOW - now) / 1000);
    return { ok: false, retryAfter };
  }

  // 单 IP 限流
  const times = ipRequests.get(ip) || [];
  const recent = times.filter((t) => t > now - RATE_LIMIT_WINDOW);
  if (recent.length >= RATE_LIMIT_MAX) {
    const retryAfter = Math.ceil((recent[0] + RATE_LIMIT_WINDOW - now) / 1000);
    return { ok: false, retryAfter };
  }

  // 通过，记录请求
  recent.push(now);
  ipRequests.set(ip, recent);
  globalRequests.push(now);
  return { ok: true };
}

// 从各种 URL 格式中提取 noteId
function extractNoteId(url: string): string | null {
  const match = url.match(
    /(?:explore|discovery\/item|user\/profile\/\w+)\/([a-f0-9]{24})/
  );
  return match?.[1] ?? null;
}

// 从 URL 中提取 xsec_token
function extractXsecToken(url: string): string {
  try {
    const u = new URL(url);
    return u.searchParams.get("xsec_token") || "";
  } catch {
    return "";
  }
}

// 判断是否为短链接
function isShortLink(url: string): boolean {
  return /xhslink\.com/.test(url);
}

// 从用户输入文本中提取 URL
function extractUrl(text: string): string | null {
  const match = text.match(
    /https?:\/\/(www\.xiaohongshu\.com\/\S+|xhslink\.com\/\S+)/
  );
  return match?.[0] ?? null;
}

// 解析短链接（跟随 302 重定向）
async function resolveShortLink(shortUrl: string): Promise<string> {
  const res = await fetch(shortUrl, {
    redirect: "manual",
    headers: { "User-Agent": USER_AGENT },
  });
  const location = res.headers.get("location");
  if (!location) {
    throw new Error("短链接解析失败");
  }
  return location;
}

// ============================================================
// 方案 A: 通过 XHS 内部 API 获取笔记数据（更可靠）
// ============================================================

interface NoteApiResult {
  noteId: string;
  title: string;
  desc: string;
  author: string;
  type: string;
  images: Array<{
    url: string;
    width: number;
    height: number;
    liveUrl: string | null;
  }>;
}

async function fetchNoteViaApi(
  noteId: string,
  xsecToken: string,
  xsecSource: string
): Promise<NoteApiResult> {
  const cookie = process.env.XHS_COOKIE || "";
  // 从 cookie 提取 a1 值
  const a1Match = cookie.match(/a1=([^;]+)/);
  const a1 = a1Match?.[1] || generateA1();

  const uri = "/api/sns/web/v1/feed";
  const data: Record<string, unknown> = {
    source_note_id: noteId,
    image_formats: ["jpg", "webp", "avif"],
    extra: { need_body_topic: 1 },
    xsec_source: xsecSource || "pc_feed",
    xsec_token: xsecToken,
  };

  const headers = signRequest(uri, data, a1);
  const bodyStr = JSON.stringify(data);

  const res = await fetch(`https://edith.xiaohongshu.com${uri}`, {
    method: "POST",
    headers: {
      "User-Agent": USER_AGENT,
      "Content-Type": "application/json",
      Origin: "https://www.xiaohongshu.com",
      Referer: "https://www.xiaohongshu.com/",
      "x-s": headers["x-s"],
      "x-t": headers["x-t"],
      "x-s-common": headers["x-s-common"],
      ...(cookie ? { Cookie: cookie } : { Cookie: `a1=${a1}; webId=${generateWebId(a1)}` }),
    },
    body: bodyStr,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API 请求失败: HTTP ${res.status} - ${text.slice(0, 200)}`);
  }

  const json = await res.json();

  if (!json.success && json.code === 300031) {
    throw new Error("NEED_TOKEN");
  }

  if (!json.success) {
    throw new Error(`API 返回错误: ${json.msg || json.code || "unknown"}`);
  }

  const items = json.data?.items;
  if (!items || items.length === 0) {
    throw new Error("API 未返回笔记数据");
  }

  const noteCard = items[0].note_card;
  if (!noteCard) {
    throw new Error("笔记数据为空");
  }

  const imageList = noteCard.image_list || [];
  const images = imageList.map(
    (img: Record<string, unknown>) => {
      // API 返回的图片结构和 HTML 不同，使用 trace_id 或 info_list
      const infoList = img.info_list as Array<Record<string, unknown>> | undefined;
      const traceId = img.trace_id as string | undefined;
      const rawUrl = (infoList?.[0]?.url as string) || "";

      let token: string;
      if (traceId) {
        token = traceId;
      } else {
        // Fallback: 从 URL 提取 token
        const parts = rawUrl.split("/");
        token = parts.slice(5).join("/").split("!")[0];
      }

      const stream = img.stream as Record<string, unknown> | undefined;
      const h264 = stream?.h264 as Array<Record<string, unknown>> | undefined;
      const liveUrl = (h264?.[0]?.master_url as string) || null;

      return {
        url: `https://sns-img-bd.xhscdn.com/${token}`,
        width: (img.width as number) || 0,
        height: (img.height as number) || 0,
        liveUrl,
      };
    }
  );

  const user = noteCard.user as Record<string, string> | undefined;

  return {
    noteId,
    title: (noteCard.title as string) || "",
    desc: (noteCard.desc as string) || "",
    type: (noteCard.type as string) || "normal",
    author: user?.nickname || user?.nick_name || "",
    images,
  };
}

// ============================================================
// 方案 B: 通过 HTML 页面提取数据（备用方案）
// ============================================================

async function fetchXhsPage(
  fullUrl: string,
  noteId: string
): Promise<string> {
  let targetUrl: string;
  if (fullUrl.includes("xiaohongshu.com")) {
    targetUrl = fullUrl;
  } else {
    targetUrl = `https://www.xiaohongshu.com/explore/${noteId}`;
  }

  const cookie = process.env.XHS_COOKIE || "";

  const res = await fetch(targetUrl, {
    redirect: "follow",
    headers: {
      "User-Agent": USER_AGENT,
      Accept:
        "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
      Referer: "https://www.xiaohongshu.com/explore",
      ...(cookie ? { Cookie: cookie } : {}),
    },
  });
  if (!res.ok) {
    throw new Error(`请求失败: HTTP ${res.status}`);
  }
  return res.text();
}

function parseInitialState(html: string): Record<string, unknown> {
  const match = html.match(
    /window\.__INITIAL_STATE__\s*=\s*(.*?)<\/script>/s
  );
  if (!match) {
    throw new Error("未找到页面数据，可能触发了验证码或页面结构变化");
  }
  let jsonStr = match[1].trim();
  jsonStr = jsonStr.replace(/\bundefined\b/g, "null");
  return JSON.parse(jsonStr);
}

function extractToken(url: string): string {
  const parts = url.split("/");
  const tokenParts = parts.slice(5).join("/");
  return tokenParts.split("!")[0];
}

function extractImages(
  note: Record<string, unknown>
): Array<{
  url: string;
  width: number;
  height: number;
  liveUrl: string | null;
}> {
  const imageList = note.imageList as Array<Record<string, unknown>>;
  if (!imageList || !Array.isArray(imageList)) return [];

  return imageList.map((img) => {
    const rawUrl = (img.urlDefault || img.url) as string;
    const token = extractToken(rawUrl);
    const stream = img.stream as Record<string, unknown> | undefined;
    const h264 = stream?.h264 as Array<Record<string, unknown>> | undefined;
    const liveUrl = (h264?.[0]?.masterUrl as string) || null;

    return {
      url: `https://sns-img-bd.xhscdn.com/${token}`,
      width: (img.width as number) || 0,
      height: (img.height as number) || 0,
      liveUrl,
    };
  });
}

async function fetchNoteViaHtml(
  fullUrl: string,
  noteId: string
): Promise<NoteApiResult | null> {
  const html = await fetchXhsPage(fullUrl, noteId);
  const state = parseInitialState(html) as Record<
    string,
    Record<string, unknown>
  >;
  const noteDetailMap = (state.note as Record<string, unknown>)
    ?.noteDetailMap as Record<string, Record<string, unknown>>;

  if (!noteDetailMap) return null;

  let noteData = noteDetailMap[noteId]?.note as
    | Record<string, unknown>
    | undefined;
  if (!noteData) {
    const firstKey = Object.keys(noteDetailMap).find(
      (k) => k !== "null" && k !== "undefined"
    );
    if (firstKey) {
      noteData = noteDetailMap[firstKey]?.note as Record<string, unknown>;
    }
  }
  if (!noteData || !noteData.imageList) return null;

  const images = extractImages(noteData);
  const user = noteData.user as Record<string, string> | undefined;

  return {
    noteId,
    title: (noteData.title as string) || "",
    desc: (noteData.desc as string) || "",
    type: (noteData.type as string) || "normal",
    author: user?.nickname || user?.nickName || "",
    images,
  };
}

// ============================================================
// POST handler
// ============================================================

export async function POST(request: NextRequest) {
  try {
    // 限流检查
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "unknown";
    const rateCheck = checkRateLimit(ip);
    if (!rateCheck.ok) {
      return NextResponse.json(
        { error: `请求太频繁，请 ${rateCheck.retryAfter} 秒后再试` },
        {
          status: 429,
          headers: { "Retry-After": String(rateCheck.retryAfter) },
        }
      );
    }

    const body = await request.json();
    const input = (body.url || "").trim();

    if (!input) {
      return NextResponse.json({ error: "请输入链接" }, { status: 400 });
    }

    // 从输入文本中提取 URL
    let url = extractUrl(input) || input;

    // 解析 noteId
    let noteId = extractNoteId(url);
    let xsecToken = extractXsecToken(url);
    let xsecSource = "pc_feed";

    if (!noteId && isShortLink(url)) {
      const resolved = await resolveShortLink(url);
      noteId = extractNoteId(resolved);
      xsecToken = extractXsecToken(resolved);
      xsecSource = "pc_share";
      url = resolved;
    }

    if (!noteId) {
      return NextResponse.json(
        { error: "无法识别链接，请输入有效的小红书链接" },
        { status: 400 }
      );
    }

    // 从 URL 中识别来源
    if (url.includes("xsec_source=")) {
      try {
        const u = new URL(url);
        xsecSource = u.searchParams.get("xsec_source") || xsecSource;
      } catch {
        // ignore
      }
    }

    const errors: string[] = [];

    // 方案 A: 尝试 API 方式（有 Cookie 更可靠，无 Cookie 也试一下）
    try {
      const result = await fetchNoteViaApi(noteId, xsecToken, xsecSource);
      if (result.images.length > 0) {
        return NextResponse.json(result);
      }
      errors.push("API 返回数据无图片");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`API: ${msg}`);
    }

    // 方案 B: 尝试 HTML 页面提取
    try {
      const result = await fetchNoteViaHtml(url, noteId);
      if (result && result.images.length > 0) {
        return NextResponse.json(result);
      }
      errors.push("HTML 页面未返回图片数据");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`HTML: ${msg}`);
    }

    // 两个方案都失败 — 给终端用户友好的提示
    return NextResponse.json(
      {
        error: "该笔记暂时无法解析，请尝试从小红书 App 分享短链接（xhslink.com 格式），或稍后再试",
      },
      { status: 500 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "解析失败，请稍后再试";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
