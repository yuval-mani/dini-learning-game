import { useState } from 'react';
import { AVATARS, type AvatarId } from '../storage/save.ts';
import { cleanName } from '../storage/save.ts';

export function ProfileScreen({
  title,
  onCreate,
  onCancel,
}: {
  title: string;
  onCreate: (name: string, avatar: AvatarId) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<AvatarId>('jersey');
  return (
    <section className="screen profile-screen">
      <h1 className="vowels">{title}</h1>
      <p>בּוֹחֲרִים שֵׁם וּדְמוּת. אַחַר כָּךְ הַמַּשְׂחֵק זוֹכֵר.</p>
      <label className="field">
        הַשֵּׁם
        <input value={name} maxLength={16} data-testid="profile-name" onChange={(event) => setName(cleanName(event.target.value))} />
      </label>
      <div className="avatar-grid" role="listbox" aria-label="דְּמוּת">
        {AVATARS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={avatar === item.id ? 'avatar on' : 'avatar'}
            aria-pressed={avatar === item.id}
            onClick={() => setAvatar(item.id)}
          >
            <img src={item.image} alt="" />
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      <button type="button" className="text-button" data-testid="profile-create" onClick={() => onCreate(name, avatar)}>
        יָאלְלָה, מְשַׂחֲקִים
      </button>
      {onCancel ? (
        <button type="button" className="text-button ghost" onClick={onCancel}>חֲזָרָה</button>
      ) : null}
    </section>
  );
}
