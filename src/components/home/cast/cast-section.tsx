import Link from "next/link";
import { castViews } from "@/lib/cast";
import "./cast.css";

/**
 * 글에 나오는 캐릭터들. 고텍이를 가운데 두고 한자리에 모여 있다.
 * 고르기는 라디오와 CSS 만으로 돌아가 자바스크립트가 없어도 되고, 자리는 cast.css 가 캐릭터마다 정한다.
 */
export function CastSection({ posts }: { posts: readonly { slug: string; title: string }[] }) {
  const cast = castViews(posts);
  return (
    <section aria-labelledby="cast-title" className="cast">
      <div className="cast-stage">
        <h2 id="cast-title">고텍이와 친구들이 <br />이야기를 나눠 맡아요.</h2>
        <p className="cast-lead">누르면 맡은 이야기와 읽을 글이 나와요.</p>
        <div role="radiogroup" aria-labelledby="cast-title">
          {cast.map(({ id, name, role, image }, i) => (
            <div key={id} className="cast-one" data-id={id}>
              <input className="cast-pick" type="radio" name="cast" id={`cast-${id}`} value={id} defaultChecked={i === 0} aria-labelledby={`cast-${id}-name`} />
              <label htmlFor={`cast-${id}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- 이미 줄여 둔 그림이고, 서버 HTML 크기를 아낀다 */}
                <img src={`/images/cast/${id}.webp`} alt={image.alt} width={image.width} height={image.height} loading="lazy" decoding="async" />
                <span className="cast-name" id={`cast-${id}-name`}>{name}<small>{role}</small></span>
              </label>
            </div>
          ))}
        </div>
      </div>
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
