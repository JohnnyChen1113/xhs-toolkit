import type { Metadata, Viewport } from "next";
import "./globals.css";

const SITE_URL = "https://xiaofanqie.vercel.app";
const SITE_NAME = "小番茄工具箱";
const SITE_DESC =
  "免费在线小红书无水印图片下载工具，支持小番茄图片混淆与解混淆。粘贴小红书链接即可获取高清无水印原图，一键解混淆还原被加密的图片。";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#0a0a0a",
};

export const metadata: Metadata = {
  title: {
    default: "小番茄工具箱 - 小红书去水印下载 & 图片混淆解混淆",
    template: "%s | 小番茄工具箱",
  },
  description: SITE_DESC,
  keywords: [
    "小红书去水印",
    "小红书无水印下载",
    "小红书图片下载",
    "小红书保存图片",
    "小番茄混淆",
    "小番茄图片混淆",
    "小番茄图片解混淆",
    "小番茄解混淆",
    "图片混淆工具",
    "图片解混淆",
    "图片加密",
    "图片解密",
    "XiaoHongShu download",
    "RedNote image download",
  ],
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  metadataBase: new URL(SITE_URL),
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "zh_CN",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: "小番茄工具箱 - 小红书去水印 & 图片混淆解混淆",
    description: SITE_DESC,
  },
  twitter: {
    card: "summary_large_image",
    title: "小番茄工具箱 - 小红书去水印 & 图片混淆解混淆",
    description: SITE_DESC,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

// JSON-LD structured data
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESC,
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "All",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "CNY",
  },
  featureList: [
    "小红书无水印图片下载",
    "小番茄图片混淆",
    "小番茄图片解混淆",
    "多种混淆算法支持",
    "本地浏览器处理，隐私安全",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
