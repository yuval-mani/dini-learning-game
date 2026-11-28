import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { playSequence } from '../audio/audio.ts';
import { stickerSets, stickers } from '../content/bank.ts';
import { StarMark, StickerFace } from './Sport.tsx';

/**
 * The moment a sticker is won: it jumps out of a burst of light, its name is read
 * aloud, and the child sees why it was earned and where it goes in the album.
 * Several new stickers are shown one after another.
 */
export function StickerReveal({
  ids,
  owned,
  soundOn,
  rate,
  onAlbum,
  onDone,
}: {
  ids: string[];
  owned: string[];
  soundOn: boolean;
  rate: number;
  onAlbum?: (id: string) => void;
  onDone: () => void;
}) {
  const [index, setIndex] = useState(0);
  const sticker = stickers.find((item) => item.id === ids[index]);
  const set = stickerSets.find((item) => item.id === (sticker?.set ?? 'adventure'));
  const inSet = stickers.filter((item) => (item.set ?? 'adventure') === set?.id);
  const have = inSet.filter((item) => owned.includes(item.id)).length;
  const fullSet = have === inSet.length;
  const last = index >= ids.length - 1;

  useEffect(() => {
    if (!sticker || !soundOn) return;
    void playSequence(
      [{ text: 'מַדְבֵּקָה חֲדָשָׁה!' }, { text: sticker.name }, ...(fullSet ? [{ text: 'הִשְׁלַמְתָּ אֶת הָאוֹסֶף!' }] : [])],
      rate,
    );
  }, [sticker, soundOn, rate, fullSet]);

  if (!sticker) return null;
  // Rendered on the page itself, so no screen layout can clip or shift the overlay.
  return createPortal(
    <div className="sticker-reveal" role="dialog" aria-modal="true" aria-label="מַדְבֵּקָה חֲדָשָׁה" data-testid="sticker-reveal">
      <div className="reveal-card" key={sticker.id}>
        <p className="reveal-title vowels">מַדְבֵּקָה חֲדָשָׁה!</p>
        <div className="reveal-burst">
          <span className="rays" aria-hidden="true" />
          <span className="reveal-sticker">
            <StickerFace id={sticker.id} emoji={sticker.emoji} art={sticker.art} label={sticker.name} />
          </span>
          {[1, 2, 3, 4, 5, 6].map((n) => <span key={n} className={`spark s${n}`} aria-hidden="true" />)}
        </div>
        <p className="reveal-name vowels" data-testid="reveal-name">{sticker.name}</p>
        <p className="reveal-why">קִבַּלְתָּ אוֹתָהּ עַל: {sticker.hint}</p>
        <p className="reveal-set">
          {set?.name} · {have} מִתּוֹךְ {inSet.length}
          {fullSet ? <strong> · הִשְׁלַמְתָּ אֶת הָאוֹסֶף! <StarMark filled /></strong> : null}
        </p>
        <span className="set-bar" aria-hidden="true"><span style={{ width: `${Math.round((100 * have) / inSet.length)}%` }} /></span>
        <div className="sheet-actions">
          {onAlbum ? (
            <button type="button" className="text-button" data-testid="reveal-album" onClick={() => onAlbum(sticker.id)}>
              לְהַדְבִּיק בָּאַלְבּוֹם
            </button>
          ) : null}
          <button
            type="button"
            className="text-button ghost"
            data-testid="reveal-next"
            onClick={() => (last ? onDone() : setIndex(index + 1))}
          >
            {last ? 'הַמְשֵׁךְ' : `לַמַּדְבֵּקָה הַבָּאָה (${index + 2}/${ids.length})`}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
