import { useEffect, useRef, useState } from 'react';
import { greet } from './audio/audio.ts';
import { AlbumScreen, GateScreen, MapScreen, ProgressScreen, SettingsScreen, StartScreen } from './screens/MapScreens.tsx';
import { PlayScreen } from './screens/PlayScreen.tsx';
import type { WorldId, WorldState } from './engine/types.ts';
import { activeProfile, createProfile, loadSave, recordAnswer, recordSession, speechRate, writeSave, type SaveData } from './storage/save.ts';
import { ProfileScreen } from './screens/ProfileScreen.tsx';

type Screen =
  | { name: 'start' }
  | { name: 'map' }
  | { name: 'play'; world: WorldId }
  | { name: 'progress'; celebrate: boolean; world?: WorldId; sessionStars?: number; newStickers: string[] }
  | { name: 'album' }
  | { name: 'gate' }
  | { name: 'settings' }
  | { name: 'profile'; mode: 'first' | 'add' };

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<Screen>(() => (loadSave().profiles.length === 0 ? { name: 'profile', mode: 'first' } : { name: 'start' }));
  const saveRef = useRef(save);
  const gained = useRef<string[]>([]);

  useEffect(() => {
    saveRef.current = save;
    writeSave(save);
  }, [save]);

  function remember(next: SaveData) {
    const before = new Set((activeProfile(saveRef.current)?.stickers ?? []).map((item) => item.id));
    for (const id of (activeProfile(next)?.stickers ?? []).map((item) => item.id)) {
      if (!before.has(id)) gained.current.push(id);
    }
    saveRef.current = next;
    setSave(next);
  }

  return (
    <main>
      {screen.name === 'profile' ? (
        <ProfileScreen
          title={screen.mode === 'first' ? 'מִי מְשַׂחֵק?' : 'שַׂחְקָן חָדָשׁ'}
          onCancel={screen.mode === 'add' ? () => setScreen({ name: 'settings' }) : undefined}
          onCreate={(name, avatar) => {
            const next = createProfile(save, name, avatar);
            saveRef.current = next;
            setSave(next);
            setScreen({ name: 'start' });
          }}
        />
      ) : null}
      {screen.name === 'start' ? (
        <StartScreen
          onStart={() => {
            greet(speechRate(save));
            setScreen({ name: 'map' });
          }}
        />
      ) : null}
      {screen.name === 'map' ? (
        <MapScreen
          save={save}
          onPlay={(world) => {
            gained.current = [];
            setScreen({ name: 'play', world });
          }}
          onProgress={() => setScreen({ name: 'progress', celebrate: false, newStickers: [] })}
          onAlbum={() => setScreen({ name: 'album' })}
          onParent={() => setScreen({ name: 'gate' })}
        />
      ) : null}
      {screen.name === 'play' ? (
        <PlayScreen
          key={screen.world}
          worldId={screen.world}
          save={save}
          onWorld={(worldState: WorldState, star: boolean) => {
            if (screen.name !== 'play') return;
            remember(recordAnswer(saveRef.current, screen.world, worldState, star));
          }}
          onExit={() => setScreen({ name: 'map' })}
          onDone={(summary) => {
            if (screen.name !== 'play') return;
            const world = screen.world;
            const result = recordSession(saveRef.current, { ...summary, world, earnedIds: gained.current });
            const newly = [...new Set([...gained.current, ...result.newly])];
            gained.current = [];
            saveRef.current = result.save;
            setSave(result.save);
            setScreen({ name: 'progress', celebrate: true, world, sessionStars: summary.stars, newStickers: newly });
          }}
        />
      ) : null}
      {screen.name === 'progress' ? (
        <ProgressScreen
          save={save}
          celebrate={screen.celebrate}
          sessionStars={screen.sessionStars}
          newStickers={screen.newStickers}
          world={screen.world}
          onMap={() => setScreen({ name: 'map' })}
          onAgain={screen.world ? () => setScreen({ name: 'play', world: screen.world! }) : undefined}
        />
      ) : null}
      {screen.name === 'album' ? <AlbumScreen save={save} onBack={() => setScreen({ name: 'map' })} /> : null}
      {screen.name === 'gate' ? (
        <GateScreen onCancel={() => setScreen({ name: 'map' })} onPass={() => setScreen({ name: 'settings' })} />
      ) : null}
      {screen.name === 'settings' ? (
        <SettingsScreen
          save={save}
          onChange={(next) => {
            saveRef.current = next;
            setSave(next);
          }}
          onAddProfile={() => setScreen({ name: 'profile', mode: 'add' })}
          onBack={() => setScreen({ name: 'map' })}
        />
      ) : null}
    </main>
  );
}
