"use client";

import dynamic from "next/dynamic";

/* 글마다 필요한 도판만 내려받게 하는 문. 까닭은 nomodem-labs.tsx 에 적어 두었다 */
export const FontEditor = dynamic(() => import("./font-editor").then((mod) => mod.FontEditor));
export const GlyphStage = dynamic(() => import("./glyph-stage").then((mod) => mod.GlyphStage));
