export function WordArt({ id, alt }: { id: string; alt: string }) {
  return <img className="word-art" src={`/assets/words/${id}.png`} alt={alt} />;
}
