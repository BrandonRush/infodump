import { useEffect, useRef, useState } from 'react';

import StackedItem from './StackedItem';

const SAMPLE = 'This is how I sound.';

// Some browsers never say that their voices have loaded, so look again after
// as long as the Media panel waits for them.
const LATE_MS = 1500;

/**
 * The voices the browser has, which it finishes loading a moment late. Once
 * it is listening it looks again, for any that arrived since the first look.
 */
function useVoices() {
  const [voices, setVoices] = useState(
    () => window.speechSynthesis?.getVoices() ?? []
  );

  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return undefined;

    const read = () => setVoices(synth.getVoices());
    synth.addEventListener?.('voiceschanged', read);
    read();
    const late = setTimeout(read, LATE_MS);
    return () => {
      synth.removeEventListener?.('voiceschanged', read);
      clearTimeout(late);
    };
  }, []);

  return voices;
}

/**
 * Lets you pick one of the text-to-speech voices the browser has, and hear
 * it say a short sentence.
 */
export default function VoiceTest({ data, value }) {
  const voices = useVoices();
  const [chosen, setChosen] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const utterance = useRef(null);

  useEffect(
    () => () => {
      utterance.current = null;
      window.speechSynthesis?.cancel();
    },
    []
  );

  const voice =
    voices.find(candidate => candidate.voiceURI === chosen) ??
    voices.find(candidate => candidate.default) ??
    voices[0];

  const stop = () => {
    utterance.current = null;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  };

  const speak = () => {
    const synth = window.speechSynthesis;
    synth.cancel();

    const next = new SpeechSynthesisUtterance(SAMPLE);
    next.voice = voice;
    next.lang = voice.lang;
    // Cancelling the last one ends it after this one has begun, so only the
    // newest gets to say it is finished.
    const done = () => {
      if (utterance.current === next) {
        utterance.current = null;
        setSpeaking(false);
      }
    };
    next.onend = done;
    next.onerror = done;
    utterance.current = next;
    setSpeaking(true);
    synth.speak(next);
  };

  return (
    <StackedItem data={data} value={value}>
      <div className="item-body probe-row">
        <select
          className="item-input probe-select"
          aria-label="Voice"
          value={voice?.voiceURI ?? ''}
          disabled={voices.length === 0}
          onChange={event => {
            stop();
            setChosen(event.target.value);
          }}
        >
          {voices.length === 0 && <option value="">No voices</option>}
          {voices.map(candidate => (
            <option key={candidate.voiceURI} value={candidate.voiceURI}>
              {candidate.name} ({candidate.lang})
            </option>
          ))}
        </select>
        <button
          type="button"
          className="probe-button"
          disabled={!voice}
          onClick={speaking ? stop : speak}
        >
          {speaking ? 'Stop' : 'Play'}
        </button>
      </div>
    </StackedItem>
  );
}
