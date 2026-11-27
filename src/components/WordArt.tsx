import { useState } from 'react';

export function WordArt({ id, alt }: { id: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      className="word-art"
      src={`/assets/words/${id}.png`}
      alt={alt}
      onError={() => setFailed(true)}
    />
  );
}
