import Link from "next/link";
import { castViews, type CastView } from "@/lib/cast";
import { CastStage } from "./cast-stage";
import "./cast.css";

/** 민트는 몸 위에 머리를 겹쳐 고개만 따로 움직인다. 표정은 화면 얼굴에 선으로 그린다 */
function MintPicture({ width, height, alt }: CastView["image"]) {
  return (
    <span className="cast-pic mint" role="img" aria-label={alt}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 이미 줄여 둔 그림이고, 서버 HTML 크기를 아낀다 */}
      <img src="/images/cast/mint-body.webp" alt="" width={width} height={height} loading="lazy" decoding="async" />
      <span className="mint-head">
        {/* eslint-disable-next-line @next/next/no-img-element -- 위와 같다 */}
        <img src="/images/cast/mint-head.webp" alt="" width={width} height={height} loading="lazy" decoding="async" />
        <svg viewBox="0 0 770 1201" aria-hidden="true">
          <ellipse cx="348" cy="160" rx="26" ry="33" transform="rotate(9 348 160)" />
          <ellipse cx="488" cy="182" rx="26" ry="33" transform="rotate(9 488 182)" />
          <path d="M394 238q22 22 48 7" />
        </svg>
      </span>
    </span>
  );
}

/**
 * 글에 나오는 캐릭터들. 고텍이를 가운데 두고 한자리에 모여 있다.
 * 고르기는 라디오와 CSS 만으로 돌아가 자바스크립트가 없어도 되고, 자리는 cast.css 가 캐릭터마다 정한다.
 * 스크롤하면 모여드는 움직임은 cast-stage.tsx 가 더한다. 없어도 모두 제자리에 서 있다.
 */
export function CastSection({ posts }: { posts: readonly { slug: string; title: string }[] }) {
  const cast = castViews(posts);
  return (
    <section aria-labelledby="cast-title" className="cast">
      <CastStage>
        <h2 id="cast-title">고텍이와 친구들이 <br />이야기를 나눠 맡아요.</h2>
        <p className="cast-lead">누르면 맡은 이야기와 읽을 글이 나와요.</p>
        <div role="radiogroup" aria-labelledby="cast-title">
          {cast.map(({ id, name, role, image }, i) => (
            <div key={id} className="cast-one" data-id={id}>
              <input className="cast-pick" type="radio" name="cast" id={`cast-${id}`} value={id} defaultChecked={i === 0} aria-labelledby={`cast-${id}-name`} />
              <label htmlFor={`cast-${id}`}>
                <span className="cast-shadow" aria-hidden="true" />
                <span className="cast-walk">
                  {id === "mint" ? <MintPicture {...image} /> : (
                    // eslint-disable-next-line @next/next/no-img-element -- 이미 줄여 둔 그림이고, 서버 HTML 크기를 아낀다
                    <img className="cast-pic" src={`/images/cast/${id}.webp`} alt={image.alt} width={image.width} height={image.height} loading="lazy" decoding="async" />
                  )}
                </span>
                <span className="cast-name" id={`cast-${id}-name`}>{name}<small>{role}</small></span>
              </label>
            </div>
          ))}
        </div>
      </CastStage>
      <div className="cast-notes" aria-live="polite">
        {cast.map(({ id, name, line, link }) => (
          <div key={id} className="cast-note" data-id={id}>
            <p><strong>{name}</strong>{line}</p>
            <Link href={link.href}>{link.label}</Link>
          </div>
        ))}
      </div>
      <p className="cast-cap"><span>FIG. 03</span> 글과 카드뉴스, 영상에 같은 얼굴로 나와요.</p>
    </section>
  );
}
