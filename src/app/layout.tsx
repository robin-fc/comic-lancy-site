import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "在线简历编辑器 - Lancy Resume",
  description:
    "本地编辑简历、实时预览排版、匹配岗位关键词，支持 JSON 备份和 PDF 打印。",
  keywords: [
    "在线简历编辑器",
    "简历优化",
    "ATS",
    "Magic Resume",
    "resume.lancy.site",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
