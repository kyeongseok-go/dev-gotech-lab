import Link from "next/link";
import { LANG_NAMES } from "@/lib/i18n/nav";
import type { SwitchTarget } from "@/lib/i18n/switch";

interface LangSwitchProps {
  targets: SwitchTarget[];
  /** 묶음의 이름 (스크린리더용) */
  label: string;
}

/**
 * 언어 단추 (KO / EN / JA). 지금 언어는 링크가 아닌 글자로 두고, 갈 수 있는 언어만 링크로 낸다.
 * 머리의 메뉴 링크와 섞이지 않게 aria-current="page" 를 쓰지 않는다.
 */
export function LangSwitch({ targets, label }: LangSwitchProps) {
  if (targets.length < 2) return null;
  return (
    <ul aria-label={label} className="lang-switch flex shrink-0 items-center whitespace-nowrap font-code text-[11px] tracking-[0.06em]">
      {targets.map(({ lang, href, current }) => {
        const { short, name } = LANG_NAMES[lang];
        const text = (
          <>
            <span aria-hidden>{short}</span>
            <span className="sr-only" lang={lang}>{name}</span>
          </>
        );
        return (
          <li key={lang}>
            {current ? (
              <span aria-current="true" className="inline-flex h-10 items-center px-1.5 font-bold text-on-surface">{text}</span>
            ) : (
              <Link href={href} hrefLang={lang} prefetch={false} className="inline-flex h-10 items-center px-1.5 text-on-surface-muted transition-colors hover:text-do-primary">
                {text}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
