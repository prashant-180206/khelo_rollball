// Buzzer feedback. Native: vibration (an audio asset can be added later with
// expo-audio once the client supplies the horn sound). Web: a WebAudio tone.
import { Platform, Vibration } from 'react-native';

let ctx: AudioContext | null = null;

export function buzz(kind: 'short' | 'long' | 'end' = 'long') {
  const ms = kind === 'short' ? 400 : kind === 'end' ? 1500 : 900;
  if (Platform.OS !== 'web') { Vibration.vibrate(ms); return; }
  try {
    const AC = (globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext });
    const Ctor = AC.AudioContext ?? AC.webkitAudioContext;
    if (!Ctor) return;
    ctx = ctx ?? new Ctor();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = 440;
    g.gain.setValueAtTime(0.15, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + ms / 1000);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + ms / 1000);
  } catch { /* browsers may block audio before a tap */ }
}
