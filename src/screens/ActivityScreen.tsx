import { Dini } from '../components/Dini.tsx';
import { NavIcon, SlotImage, StarMark } from '../components/Sport.tsx';
import { stickers } from '../content/bank.ts';
import { GRADE_LETTER, GRADE_NAME, type Grade } from '../engine/grades.ts';
import { nextStarSticker, roundScore, starsUntilNextWing } from '../engine/rewards.ts';
import { activitySummary, type SaveData } from '../storage/save.ts';
import { WORLDS } from './MapScreens.tsx';

function shortDate(at: number): string {
  const date = new Date(at);
  return `${date.getDate()}/${date.getMonth() + 1}`;
}

/** One page that answers "what has he done so far": stars, stickers, days, and each world. */
export function ActivityScreen({ save, onBack, onAlbum }: { save: SaveData; onBack: () => void; onAlbum: () => void }) {
  const summary = activitySummary(save);
  const wingsLeft = starsUntilNextWing(save.totalStars);
  const next = nextStarSticker(stickers, save.stickers, save.totalStars);
  return (
    <section className="screen activity-screen" data-testid="activity">
      <header className="topbar">
        <button type="button" className="icon-button" onClick={onBack} aria-label="חֲזָרָה"><NavIcon name="back" /></button>
        <h1 className="vowels">הַפְּעִילוּת שֶׁלִּי</h1>
      </header>

      <div className="tiles">
        <div className="tile"><StarMark /><strong>{summary.totalStars}</strong><span>כּוֹכָבִים</span></div>
        <button type="button" className="tile" onClick={onAlbum}>
          <span className="tile-emoji" aria-hidden="true">🏅</span>
          <strong>{summary.stickers}/{stickers.length}</strong>
          <span>מַדְבֵּקוֹת</span>
        </button>
        <div className="tile"><span className="tile-emoji" aria-hidden="true">📅</span><strong>{summary.daysPlayed}</strong><span>יְמֵי מִשְׂחָק</span></div>
        <div className="tile"><span className="tile-emoji" aria-hidden="true">🔁</span><strong>{summary.rounds}</strong><span>סִבּוּבִים</span></div>
      </div>

      <div className="activity-wings">
        <Dini pose="idle" size={110} />
        <p className="soft">
          {wingsLeft != null
            ? `עוֹד ${wingsLeft} כּוֹכָבִים וְהַכְּנָפַיִם גְּדֵלוֹת.`
            : next
              ? `עוֹד ${next.remaining} כּוֹכָבִים לַמַּדְבֵּקָה הַבָּאָה: ${next.def.name}`
              : 'כָּל מַדְבֵּקוֹת הַכּוֹכָבִים נֶאֶסְפוּ!'}
        </p>
      </div>

      <h2 className="vowels">לְפִי עוֹלָם</h2>
      <div className="world-stats">
        {summary.worlds.map((item) => {
          const world = WORLDS.find((entry) => entry.id === item.world)!;
          return (
            <article key={item.world} className="world-stat" data-testid={`stat-${item.world}`}>
              <SlotImage className="world-stat-art" srcs={[`/assets/icons/${world.icon}.png`]} emoji={world.emoji ?? '⭐'} />
              <div>
                <strong className="vowels">{world.title}</strong>
                <small>
                  {GRADE_NAME[item.grade as Grade]} · {item.placed ? `רָמָה ${item.level} מִתּוֹךְ 6` : 'עוֹד לֹא הִתְחִיל'}
                </small>
              </div>
              <dl>
                <div><dt>כּוֹכָבִים</dt><dd>{item.stars}</dd></div>
                <div><dt>שְׁאֵלוֹת</dt><dd>{item.answered}</dd></div>
                <div><dt>נָכוֹן</dt><dd>{item.accuracy == null ? '–' : `${item.accuracy}%`}</dd></div>
              </dl>
            </article>
          );
        })}
      </div>

      <h2 className="vowels">סִבּוּבִים אַחֲרוֹנִים</h2>
      {summary.recent.length === 0 ? <p className="soft">עוֹד אֵין סִבּוּבִים. בּוֹא נְשַׂחֵק!</p> : null}
      <ol className="recent-rounds">
        {summary.recent.map((round) => {
          const world = WORLDS.find((entry) => entry.id === round.world);
          const score = roundScore(round.stars, round.asked);
          return (
            <li key={round.at}>
              <span className="when" dir="ltr">{shortDate(round.at)}</span>
              <span className="vowels what">
                {world?.title}
                {round.grade ? ` · ${GRADE_LETTER[round.grade]}` : ''}
              </span>
              <span className="score" aria-label={`${round.stars} כּוֹכָבִים`}>
                {[1, 2, 3].map((place) => <StarMark key={place} filled={place <= score} />)}
              </span>
              <span className="count" dir="ltr">{round.stars}/{round.asked}</span>
            </li>
          );
        })}
      </ol>

      <p className="soft save-note">הַהִתְקַדְּמוּת נִשְׁמֶרֶת בַּמַּכְשִׁיר הַזֶּה בִּלְבַד.</p>
    </section>
  );
}
