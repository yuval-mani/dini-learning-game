import { useState } from 'react';

export function WordArt({ id, emoji, alt }: { id: string; emoji: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className="emoji-art" role="img" aria-label={alt}>
        {emoji}
      </span>
    );
  }
  return (
    <img
      className="word-art"
      src={`/assets/words/${id}.png`}
      alt={alt}
      onError={() => setFailed(true)}
    />
  );
}
