import classNames from 'classnames';
import { useEffect, useRef, useState } from 'react';

import { formatFrequency } from '../../utils/format';
import { audioContextClass } from '../../utils/probes';
import StackedItem from './StackedItem';

const TONE_HZ = 440;
const TONE_SECONDS = 0.7;
const VOLUME = 0.15;
const FADE_SECONDS = 0.04;

// A tone that climbs from the lowest sound people hear to the highest, a
// little quieter than the beeps, so the top end isn't a shock.
const SWEEP_LOW_HZ = 20;
const SWEEP_HIGH_HZ = 20000;
const SWEEP_SECONDS = 10;
const SWEEP_VOLUME = 0.1;
const SWEEP_TICK_MS = 100;

const SIDES = [
  ['left', 'Left', -1],
  ['both', 'Both', 0],
  ['right', 'Right', 1],
];

/**
 * Plays a short tone from the left speaker, the right one or both, to hear
 * that each works and which is which, or a sweep from the lowest pitch to the
 * highest to hear where the speakers (and your ears) stop. The sweep is shown
 * against the highest pitch the sound card can make at all, which is half its
 * sample rate (the Nyquist frequency). Nothing is made until a button is
 * pressed.
 */
export default function SpeakerTest({ data, value }) {
  const [playing, setPlaying] = useState(null);
  const [sweep, setSweep] = useState(null);
  const context = useRef(null);
  const current = useRef(null);
  const ticker = useRef(null);

  const silence = () => {
    clearInterval(ticker.current);
    ticker.current = null;
    const tone = current.current;
    current.current = null;
    if (!tone) return;

    tone.oscillator.onended = null;
    try {
      tone.oscillator.stop();
    } catch {
      // Already stopped.
    }
    tone.oscillator.disconnect();
    tone.gain.disconnect();
    tone.panner.disconnect();
  };

  useEffect(
    () => () => {
      clearInterval(ticker.current);
      const tone = current.current;
      current.current = null;
      if (tone) {
        tone.oscillator.onended = null;
        try {
          tone.oscillator.stop();
        } catch {
          // Already stopped.
        }
      }
      context.current?.close?.();
      context.current = null;
    },
    []
  );

  // Starts a tone, replacing any that is playing. `shape` says what the
  // pitch does; the fade at each end is so it doesn't click.
  const begin = (side, { pan, seconds, volume, shape }) => {
    const AudioContext = audioContextClass();
    context.current ??= new AudioContext();
    const audio = context.current;
    audio.resume?.();
    silence();

    const now = audio.currentTime;
    const end = now + seconds;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const panner = audio.createStereoPanner();
    shape(oscillator.frequency, now, end, audio);
    panner.pan.value = pan;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + FADE_SECONDS);
    gain.gain.setValueAtTime(volume, end - FADE_SECONDS);
    gain.gain.linearRampToValueAtTime(0, end);

    oscillator.connect(gain);
    gain.connect(panner);
    panner.connect(audio.destination);

    const tone = { oscillator, gain, panner };
    oscillator.onended = () => {
      if (current.current === tone) {
        clearInterval(ticker.current);
        ticker.current = null;
        current.current = null;
        setPlaying(null);
        setSweep(null);
      }
      oscillator.disconnect();
      gain.disconnect();
      panner.disconnect();
    };
    current.current = tone;
    oscillator.start(now);
    oscillator.stop(end);
    setPlaying(side);
    return { audio, now };
  };

  const play = (side, pan) => {
    setSweep(null);
    begin(side, {
      pan,
      seconds: TONE_SECONDS,
      volume: VOLUME,
      shape: frequency => {
        frequency.value = TONE_HZ;
      },
    });
  };

  const startSweep = () => {
    if (playing === 'sweep') {
      silence();
      setPlaying(null);
      setSweep(null);
      return;
    }

    let top = SWEEP_HIGH_HZ;
    const { audio, now } = begin('sweep', {
      pan: 0,
      seconds: SWEEP_SECONDS,
      volume: SWEEP_VOLUME,
      shape: (frequency, start, end, context_) => {
        // Nothing above half the sample rate can be played.
        top = Math.min(SWEEP_HIGH_HZ, context_.sampleRate / 2);
        frequency.setValueAtTime(SWEEP_LOW_HZ, start);
        frequency.exponentialRampToValueAtTime(top, end);
      },
    });
    const nyquist = audio.sampleRate / 2;

    const tick = () => {
      const done = Math.min(
        1,
        Math.max(0, (audio.currentTime - now) / SWEEP_SECONDS)
      );
      setSweep({
        hz: Math.round(SWEEP_LOW_HZ * (top / SWEEP_LOW_HZ) ** done),
        fraction: done,
        nyquist,
      });
    };
    tick();
    ticker.current = setInterval(tick, SWEEP_TICK_MS);
  };

  return (
    <StackedItem data={data} value={value}>
      <div className="item-body">
        <div className="probe-buttons" role="group" aria-label="Play a tone">
          {SIDES.map(([side, label, pan]) => (
            <button
              key={side}
              type="button"
              className={classNames('probe-button', {
                'probe-button-on': playing === side,
              })}
              aria-pressed={playing === side}
              onClick={() => play(side, pan)}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className={classNames('probe-button', {
              'probe-button-on': playing === 'sweep',
            })}
            aria-pressed={playing === 'sweep'}
            onClick={startSweep}
          >
            Sweep
          </button>
        </div>
        {sweep && (
          <>
            <div className="probe-level" aria-hidden="true">
              <span
                className="probe-level-fill"
                style={{ width: `${sweep.fraction * 100}%` }}
              />
            </div>
            <p className="probe-status" role="status">
              {formatFrequency(sweep.hz)} · Nyquist limit{' '}
              {formatFrequency(sweep.nyquist)}
            </p>
          </>
        )}
      </div>
    </StackedItem>
  );
}
