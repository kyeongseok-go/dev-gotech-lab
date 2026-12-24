import type { Trends } from "@/lib/ai-map/trends";
import { formatDateDot } from "@/lib/format";
import { OutLink } from "./tool-facts";
import { TrendList } from "./trend-list";

const STAR_HISTORY_API = "https://docs.github.com/en/rest/activity/starring#get-repository-star-history";
const FAKE_STARS_PAPER = "https://arxiv.org/abs/2412.13459";
/** 축에 이름을 적는 달 */
const LABELED = [1, 4, 7, 10];

/** 요즘 뜨는 오픈소스: 저장소마다 별이 언제 몰렸는지를 같은 달 축 위에 나란히 놓는다 */
export function TrendSection({ trends }: { trends: Trends }) {
  const { groups, months, fetchedOn, eventsUntil } = trends;
  return (
    <section id="trending" aria-labelledby="trending-title" className="trend-section mt-16 md:mt-24">
      <div className="grid grid-cols-12 items-end gap-x-6 gap-y-3">
        <h2 id="trending-title" className="col-span-12 type-headline text-on-surface lg:col-span-5">요즘 뜨는 오픈소스</h2>
        <p className="col-span-12 type-small text-on-surface-variant lg:col-span-7">
          최근 1년 사이 GitHub에서 별이 빠르게 는 저장소예요. 최근에 유행한 것부터 놓았고 순위가 아니에요. <b className="trend-key">붉은 막대</b>가 별이 가장 빠르게 는 달이에요.
        </p>
      </div>
      <div className="trend-groups">
        {groups.map(({ id, name, items }) => (
          <div key={id} className="min-w-0">
            <h3 className="trend-group">{name} <span className="font-code text-xs font-normal tabular text-on-surface-muted">{items.length}</span></h3>
            <Axis months={months} />
            <TrendList name={name} items={items} months={months} />
          </div>
        ))}
      </div>
      <p className="trend-rule">
        공개한 뒤 늘어난 별의 절반 이상이 몰린 가장 짧은 달을 유행한 때로 봤어요. 공개한 때는 별이 처음 10개 모인 달이에요. 막대 높이는 저장소마다 가장 많이 는 달에 맞춰서, 저장소끼리 별 수를 견줄 수는 없어요.{" "}
        <OutLink href={STAR_HISTORY_API}>GitHub의 별 기록</OutLink>을 {formatDateDot(fetchedOn)}에 받아 계산하고, 따로 모은 공개 이벤트 자료(~{formatDateDot(eventsUntil)})와 견줬어요. 이달은 받은 날까지만 셌어요.{" "}
        별은 관심을 보여 주는 신호일 뿐 품질이나 안전을 뜻하지 않고, <OutLink href={FAKE_STARS_PAPER}>사고파는 별</OutLink>도 있어요.
      </p>
    </section>
  );
}

function Axis({ months }: { months: readonly string[] }) {
  return (
    <div aria-hidden className="trend trend-axis">
      <div className="trend-ticks">
        {months.map((month, i) => {
          const at = Number(month.slice(5));
          if (!LABELED.includes(at)) return null;
          return <span key={month} style={{ left: `${(i / months.length) * 100}%` }}>{i === 0 || at === 1 ? `${month.slice(2, 4)}.${at}` : `${at}월`}</span>;
        })}
      </div>
    </div>
  );
}
