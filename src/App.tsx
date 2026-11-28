import { useEffect, useRef, useState } from 'react';
import { greet } from './audio/audio.ts';
import { AlbumScreen, GateScreen, MapScreen, ProgressScreen, SettingsScreen, StartScreen } from './screens/MapScreens.tsx';
import { PlayScreen } from './screens/PlayScreen.tsx';
import { ActivityScreen } from './screens/ActivityScreen.tsx';
import { ChooseScreen, EnglishApp, EnglishLogin } from './english/EnglishScreens.tsx';
import { rememberedLogin, type Login } from './english/roster.ts';
import type { Grade } from './engine/grades.ts';
import type { WorldId, WorldState } from './engine/types.ts';
import { loadSave, markStickersSeen, recordAnswer, recordSession, speechRate, switchGrade, writeSave, type SaveData } from './storage/save.ts';

type Screen =
  | { name: 'choose' }
  | { name: 'english-login' }
  | { name: 'english'; login: Login }
  | { name: 'start' }
  | { name: 'map' }
  | { name: 'play'; world: WorldId }
  | { name: 'progress'; celebrate: boolean; world?: WorldId; sessionStars?: number; newStickers: string[] }
  | { name: 'album'; highlight?: string }
  | { name: 'activity' }
  | { name: 'gate' }
  | { name: 'settings' };

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [screen, setScreen] = useState<Screen>({ name: 'choose' });
  const saveRef = useRef(save);
  const gained = useRef<string[]>([]);

  useEffect(() => {
    saveRef.current = save;
    writeSave(save);
  }, [save]);

  function remember(next: SaveData) {
    const before = new Set(saveRef.current.stickers);
    for (const id of next.stickers) {
      if (!before.has(id)) gained.current.push(id);
    }
    saveRef.current = next;
    setSave(next);
  }

  return (
    <main>
      {screen.name === 'choose' ? (
        <ChooseScreen
          onDini={() => setScreen({ name: 'start' })}
          onEnglish={() => {
            // A student who signed in on this device before goes straight in.
            const login = rememberedLogin();
            setScreen(login ? { name: 'english', login } : { name: 'english-login' });
          }}
        />
      ) : null}
      {screen.name === 'english-login' ? (
        <EnglishLogin onBack={() => setScreen({ name: 'choose' })} onIn={(login) => setScreen({ name: 'english', login })} />
      ) : null}
      {screen.name === 'english' ? <EnglishApp key={screen.login.child} login={screen.login} onLeave={() => setScreen({ name: 'choose' })} /> : null}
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
          onPlay={(world: WorldId, grade: Grade) => {
            gained.current = [];
            const next = switchGrade(saveRef.current, world, grade);
            saveRef.current = next;
            setSave(next);
            setScreen({ name: 'play', world });
          }}
          onProgress={() => setScreen({ name: 'activity' })}
          onAlbum={() => setScreen({ name: 'album' })}
          onParent={() => setScreen({ name: 'gate' })}
        />
      ) : null}
      {screen.name === 'play' ? (
        <PlayScreen
          key={`${screen.world}:${save.grades[screen.world]}`}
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
            const result = recordSession(saveRef.current, { ...summary, world });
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
          onAlbum={(id) => setScreen({ name: 'album', highlight: id })}
        />
      ) : null}
      {screen.name === 'activity' ? (
        <ActivityScreen save={save} onBack={() => setScreen({ name: 'map' })} onAlbum={() => setScreen({ name: 'album' })} />
      ) : null}
      {screen.name === 'album' ? (
        <AlbumScreen
          save={save}
          highlight={screen.highlight}
          onSeen={() => {
            const next = markStickersSeen(saveRef.current);
            saveRef.current = next;
            setSave(next);
          }}
          onBack={() => setScreen({ name: 'map' })}
        />
      ) : null}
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
          onBack={() => setScreen({ name: 'map' })}
        />
      ) : null}
    </main>
  );
}
