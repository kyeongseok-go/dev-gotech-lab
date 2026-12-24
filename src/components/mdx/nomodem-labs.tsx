"use client";

import dynamic from "next/dynamic";

/*
 * 글마다 필요한 도판만 내려받게 하는 문. 서버 컴포넌트(mdx-content)에서 바로 dynamic 을 쓰면
 * 클라이언트 코드가 나뉘지 않아 다른 글의 JS 가 늘어난다. HTML 은 그대로 서버에서 만든다.
 */
export const IqLab = dynamic(() => import("./iq-lab").then((mod) => mod.IqLab));
export const DeadlineLab = dynamic(() => import("./deadline-lab").then((mod) => mod.DeadlineLab));
export const SignInStage = dynamic(() => import("./sign-in-stage").then((mod) => mod.SignInStage));
