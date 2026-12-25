/**
 * Speaking during a live call: plays the recordings one after another through a single audio
 * element. One element, because phones only let a page make sound through an element that was
 * first played by a tap.
 */
import { countWords } from "@/lib/interview/delivery";
import { createSpeaker } from "@/lib/interview/speech";

import type { SpokenLine } from "./lines";

export interface Mouth {
  /** Call it inside a tap, before anything is said. */
  unlock(): void;
  /** Fetches recordings ahead of time, so she never waits for the network. */
  warm(clips: readonly string[]): void;
  /** Says one line. True when it was said to the end, false when it was stopped. */
  say(line: SpokenLine): Promise<boolean>;
  stop(): void;
  close(): void;
}

/** 0.05 s of silence, to unlock the audio element with. */
const SILENCE =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

/** How long a line takes to read, for when there is no sound at all. */
export const readingMs = (text: string) => 700 + countWords(text) * 330;
/** A recording that has not ended by now never will. */
const STUCK_MS = 45_000;

export function browserMouth(): Mouth {
  const audio = new Audio();
  audio.preload = "auto";
  const speaker = createSpeaker();
  const ready = new Map<string, string>();
  const loading = new Set<string>();
  let finish: ((whole: boolean) => void) | null = null;
  let closed = false;

  const fetchClip = async (clip: string) => {
    if (ready.has(clip) || loading.has(clip) || clip.startsWith("blob:")) return;
    loading.add(clip);
    try {
      const response = await fetch(clip);
      if (!response.ok) return;
      const address = URL.createObjectURL(await response.blob());
      if (closed) URL.revokeObjectURL(address);
      else ready.set(clip, address);
    } catch {
      // It is asked for again when it is needed.
    } finally {
      loading.delete(clip);
    }
  };

  const end = (whole: boolean) => {
    const done = finish;
    finish = null;
    done?.(whole);
  };

  return {
    unlock() {
      audio.src = SILENCE;
      void audio.play().catch(() => {});
    },
    warm(clips) {
      void (async () => {
        const queue = [...clips];
        const worker = async () => {
          for (let clip = queue.shift(); clip && !closed; clip = queue.shift())
            await fetchClip(clip);
        };
        await Promise.all([worker(), worker(), worker(), worker()]);
      })();
    },
    say(line) {
      end(false);
      if (closed) return Promise.resolve(false);
      return new Promise((resolve) => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const mine = (whole: boolean) => {
          clearTimeout(timer);
          audio.onended = null;
          audio.onerror = null;
          resolve(whole);
        };
        finish = mine;
        const over = () => {
          if (finish === mine) end(true);
        };
        const withoutRecording = () => {
          if (finish !== mine) return;
          clearTimeout(timer);
          // The caption stays up for as long as it takes to read, whether or not the
          // browser's own voice can say it.
          speaker.speak(line.text);
          timer = setTimeout(over, readingMs(line.text));
        };
        if (!line.clip) {
          withoutRecording();
          return;
        }
        timer = setTimeout(over, STUCK_MS);
        audio.onended = over;
        audio.onerror = withoutRecording;
        audio.src = ready.get(line.clip) ?? line.clip;
        audio.play().catch(withoutRecording);
      });
    },
    stop() {
      audio.pause();
      speaker.cancel();
      end(false);
    },
    close() {
      closed = true;
      this.stop();
      for (const address of ready.values()) URL.revokeObjectURL(address);
      ready.clear();
    },
  };
}
