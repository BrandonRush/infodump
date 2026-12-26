import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLayoutEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import CameraTest from './CameraTest';
import GamepadTest from './GamepadTest';
import KeyTest from './KeyTest';
import MicTest from './MicTest';
import SpeakerTest from './SpeakerTest';
import MotionTest from './MotionTest';
import PointerTest from './PointerTest';
import ScreenTest from './ScreenTest';
import VoiceTest from './VoiceTest';
import WebRtcTest from './WebRtcTest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete window.navigator.mediaDevices;
  delete window.navigator.getGamepads;
  delete window.speechSynthesis;
});

const row = name => ({ name });

/** Audio nodes that remember what was done to them. */
function stubAudio() {
  const made = { contexts: [], oscillators: [], panners: [], analysers: [] };

  class Node {
    connect = vi.fn();
    disconnect = vi.fn();
  }

  class FakeAudioContext {
    currentTime = 0;
    sampleRate = 48000;
    destination = {};
    close = vi.fn();
    resume = vi.fn();

    constructor() {
      made.contexts.push(this);
    }

    createOscillator() {
      const node = new Node();
      node.frequency = {
        value: 0,
        setValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(),
      };
      node.start = vi.fn();
      node.stop = vi.fn();
      made.oscillators.push(node);
      return node;
    }

    createGain() {
      const node = new Node();
      node.gain = {
        setValueAtTime: vi.fn(),
        linearRampToValueAtTime: vi.fn(),
      };
      return node;
    }

    createStereoPanner() {
      const node = new Node();
      node.pan = { value: 0 };
      made.panners.push(node);
      return node;
    }

    createAnalyser() {
      const node = new Node();
      node.fftSize = 0;
      node.getByteTimeDomainData = vi.fn(samples => samples.fill(128));
      made.analysers.push(node);
      return node;
    }

    createMediaStreamSource() {
      return new Node();
    }
  }

  vi.stubGlobal('AudioContext', FakeAudioContext);
  return made;
}

/** A stream with one track, which says when it was stopped. */
function stubStream(settings = {}) {
  const track = {
    label: 'Test Device',
    stop: vi.fn(),
    addEventListener: vi.fn(),
    getSettings: () => settings,
  };
  return {
    track,
    getTracks: () => [track],
    getAudioTracks: () => [track],
    getVideoTracks: () => [track],
  };
}

const stubMedia = getUserMedia =>
  Object.defineProperty(window.navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia },
  });

/** requestAnimationFrame that waits to be told to run a frame. */
function stubFrames() {
  const waiting = new Map();
  let next = 0;
  vi.stubGlobal('requestAnimationFrame', callback => {
    next += 1;
    waiting.set(next, callback);
    return next;
  });
  vi.stubGlobal('cancelAnimationFrame', id => waiting.delete(id));
  return {
    pending: () => waiting.size,
    run: () => {
      const callbacks = [...waiting.values()];
      waiting.clear();
      act(() => callbacks.forEach(callback => callback()));
    },
  };
}

describe('SpeakerTest', () => {
  it('plays a tone from the side that was pressed, and says so while it plays', async () => {
    const audio = stubAudio();
    const user = userEvent.setup();
    render(<SpeakerTest data={row('Speaker Test')} value={{}} />);

    expect(audio.contexts).toHaveLength(0); // nothing until a press

    await user.click(screen.getByRole('button', { name: 'Left' }));
    expect(audio.panners[0].pan.value).toBe(-1);
    expect(audio.oscillators[0].start).toHaveBeenCalled();
    expect(audio.oscillators[0].stop).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Left' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    act(() => audio.oscillators[0].onended());
    expect(screen.getByRole('button', { name: 'Left' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('pans right, and to the middle for both', async () => {
    const audio = stubAudio();
    const user = userEvent.setup();
    render(<SpeakerTest data={row('Speaker Test')} value={{}} />);

    await user.click(screen.getByRole('button', { name: 'Right' }));
    await user.click(screen.getByRole('button', { name: 'Both' }));

    expect(audio.panners.map(panner => panner.pan.value)).toEqual([1, 0]);
  });

  it('cuts off one tone when another is pressed, and reuses one context', async () => {
    const audio = stubAudio();
    const user = userEvent.setup();
    render(<SpeakerTest data={row('Speaker Test')} value={{}} />);

    await user.click(screen.getByRole('button', { name: 'Left' }));
    await user.click(screen.getByRole('button', { name: 'Right' }));

    expect(audio.contexts).toHaveLength(1);
    // The first one was stopped now, as well as being scheduled to stop.
    expect(audio.oscillators[0].stop).toHaveBeenCalledTimes(2);
    expect(audio.oscillators[0].onended).toBeNull();
    expect(screen.getByRole('button', { name: 'Right' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Left' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
  });

  it('lets go of the sound system when it goes away', async () => {
    const audio = stubAudio();
    const user = userEvent.setup();
    const { unmount } = render(
      <SpeakerTest data={row('Speaker Test')} value={{}} />
    );
    await user.click(screen.getByRole('button', { name: 'Both' }));

    unmount();
    expect(audio.contexts[0].close).toHaveBeenCalled();
    expect(audio.oscillators[0].stop).toHaveBeenCalledTimes(2);
  });

  describe('the sweep', () => {
    beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: false }));
    afterEach(() => vi.useRealTimers());

    const press = name =>
      act(() => {
        fireEvent.click(screen.getByRole('button', { name }));
      });

    it('climbs from 20 Hz to 20 kHz and is lit while it plays', () => {
      const audio = stubAudio();
      render(<SpeakerTest data={row('Speaker Test')} value={{}} />);

      press('Sweep');

      const { frequency } = audio.oscillators[0];
      expect(frequency.setValueAtTime).toHaveBeenCalledWith(20, 0);
      expect(frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(
        20000,
        10
      );
      expect(screen.getByRole('button', { name: 'Sweep' })).toHaveAttribute(
        'aria-pressed',
        'true'
      );
    });

    it('stops at what the sound card can make, when that is less', () => {
      const audio = stubAudio();
      const Original = window.AudioContext;
      class Slow extends Original {
        sampleRate = 22050;
      }
      vi.stubGlobal('AudioContext', Slow);
      render(<SpeakerTest data={row('Speaker Test')} value={{}} />);

      press('Sweep');

      expect(
        audio.oscillators[0].frequency.exponentialRampToValueAtTime
      ).toHaveBeenCalledWith(11025, 10);
      expect(screen.getByRole('status')).toHaveTextContent(
        'Nyquist limit 11.03 kHz'
      );
    });

    it('says where it has got to, against the limit', () => {
      const audio = stubAudio();
      render(<SpeakerTest data={row('Speaker Test')} value={{}} />);

      press('Sweep');
      expect(screen.getByRole('status')).toHaveTextContent(
        '20 Hz · Nyquist limit 24 kHz'
      );

      act(() => {
        audio.contexts[0].currentTime = 5; // halfway through, which is the geometric middle
        vi.advanceTimersByTime(100);
      });
      expect(screen.getByRole('status')).toHaveTextContent('632 Hz');
    });

    it('stops when pressed again, and when it ends', () => {
      const audio = stubAudio();
      render(<SpeakerTest data={row('Speaker Test')} value={{}} />);

      press('Sweep');
      press('Sweep');
      expect(audio.oscillators[0].stop).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Sweep' })).toHaveAttribute(
        'aria-pressed',
        'false'
      );

      press('Sweep');
      act(() => audio.oscillators[1].onended());
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });

    it('is replaced by a beep, and does not keep counting', () => {
      const audio = stubAudio();
      render(<SpeakerTest data={row('Speaker Test')} value={{}} />);

      press('Sweep');
      press('Left');
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(vi.getTimerCount()).toBe(0);
      expect(audio.oscillators).toHaveLength(2);
    });

    it('stops counting when it goes away', () => {
      stubAudio();
      const { unmount } = render(
        <SpeakerTest data={row('Speaker Test')} value={{}} />
      );
      press('Sweep');
      expect(vi.getTimerCount()).toBeGreaterThan(0);

      unmount();
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});

describe('MicTest', () => {
  it('asks for nothing until the button is pressed', () => {
    const getUserMedia = vi.fn();
    stubMedia(getUserMedia);
    stubAudio();
    render(<MicTest data={row('Microphone Test')} value={{}} />);

    expect(getUserMedia).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled();
  });

  it('shows the level while listening, and lets go of the microphone when stopped', async () => {
    const frames = stubFrames();
    const audio = stubAudio();
    const stream = stubStream();
    stubMedia(vi.fn().mockResolvedValue(stream));
    const user = userEvent.setup();
    const { container } = render(
      <MicTest data={row('Microphone Test')} value={{}} />
    );

    await user.click(screen.getByRole('button', { name: 'Start' }));
    expect(await screen.findByText(/Listening/)).toBeVisible();
    expect(window.navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({
      audio: true,
    });

    // A loud moment fills the bar; a quiet one lets it fall back.
    audio.analysers[0].getByteTimeDomainData.mockImplementation(samples =>
      samples.fill(255)
    );
    frames.run();
    const fill = container.querySelector('.probe-level-fill');
    expect(parseFloat(fill.style.width)).toBe(100);
    audio.analysers[0].getByteTimeDomainData.mockImplementation(samples =>
      samples.fill(128)
    );
    frames.run();
    expect(parseFloat(fill.style.width)).toBeLessThan(100);
    expect(parseFloat(fill.style.width)).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Stop' }));
    expect(stream.track.stop).toHaveBeenCalled();
    expect(audio.contexts[0].close).toHaveBeenCalled();
    expect(frames.pending()).toBe(0);
    expect(container.querySelector('.probe-level')).toBeNull();
    expect(screen.getByRole('button', { name: 'Start' })).toBeVisible();
  });

  it('says so when permission is refused, and can be tried again', async () => {
    stubAudio();
    stubMedia(
      vi
        .fn()
        .mockRejectedValue(
          Object.assign(new Error('no'), { name: 'NotAllowedError' })
        )
    );
    const user = userEvent.setup();
    render(<MicTest data={row('Microphone Test')} value={{}} />);

    await user.click(screen.getByRole('button', { name: 'Start' }));
    expect(await screen.findByText('Permission was denied.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Start' })).toBeEnabled();
  });

  it('closes the microphone if the page goes away while it was waiting for permission', async () => {
    stubFrames();
    stubAudio();
    const stream = stubStream();
    let answer;
    stubMedia(
      vi.fn(
        () =>
          new Promise(resolve => {
            answer = resolve;
          })
      )
    );
    const user = userEvent.setup();
    const { unmount } = render(
      <MicTest data={row('Microphone Test')} value={{}} />
    );
    await user.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();

    unmount();
    await act(async () => answer(stream));
    expect(stream.track.stop).toHaveBeenCalled();
  });

  it('stops the meter and closes the microphone when it goes away mid-listen', async () => {
    const frames = stubFrames();
    stubAudio();
    const stream = stubStream();
    stubMedia(vi.fn().mockResolvedValue(stream));
    const user = userEvent.setup();
    const { unmount } = render(
      <MicTest data={row('Microphone Test')} value={{}} />
    );
    await user.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByText(/Listening/);

    unmount();
    expect(stream.track.stop).toHaveBeenCalled();
    expect(frames.pending()).toBe(0);
  });

  it('goes back to the start when the microphone is unplugged', async () => {
    stubFrames();
    stubAudio();
    const stream = stubStream();
    stubMedia(vi.fn().mockResolvedValue(stream));
    const user = userEvent.setup();
    render(<MicTest data={row('Microphone Test')} value={{}} />);
    await user.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByText(/Listening/);

    const [, onEnded] = stream.track.addEventListener.mock.calls.find(
      ([type]) => type === 'ended'
    );
    act(() => onEnded());
    expect(screen.getByRole('button', { name: 'Start' })).toBeVisible();
    expect(stream.track.stop).toHaveBeenCalled();
  });
});

describe('CameraTest', () => {
  it('asks for nothing until the button is pressed', () => {
    const getUserMedia = vi.fn();
    stubMedia(getUserMedia);
    const { container } = render(
      <CameraTest data={row('Camera Test')} value={{}} />
    );

    expect(getUserMedia).not.toHaveBeenCalled();
    expect(container.querySelector('video')).toBeNull();
  });

  it('shows the picture and what it is, and closes the camera when stopped', async () => {
    const stream = stubStream({ width: 1280, height: 720 });
    stubMedia(vi.fn().mockResolvedValue(stream));
    const user = userEvent.setup();
    const { container } = render(
      <CameraTest data={row('Camera Test')} value={{}} />
    );

    await user.click(screen.getByRole('button', { name: 'Start' }));
    const video = await waitFor(() => {
      const found = container.querySelector('video');
      expect(found).not.toBeNull();
      return found;
    });
    expect(window.navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({
      video: true,
    });
    expect(video.srcObject).toBe(stream);
    expect(video).toHaveAttribute('aria-label', 'What the camera sees');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Test Device · 1280 × 720'
    );

    await user.click(screen.getByRole('button', { name: 'Stop' }));
    expect(stream.track.stop).toHaveBeenCalled();
    expect(container.querySelector('video')).toBeNull();
  });

  it('says so when there is no camera', async () => {
    stubMedia(
      vi
        .fn()
        .mockRejectedValue(
          Object.assign(new Error('none'), { name: 'NotFoundError' })
        )
    );
    const user = userEvent.setup();
    render(<CameraTest data={row('Camera Test')} value={{}} />);

    await user.click(screen.getByRole('button', { name: 'Start' }));
    expect(await screen.findByText('None was found.')).toBeVisible();
  });

  it('closes the camera if the page goes away while it was waiting, or while it was on', async () => {
    const waiting = stubStream();
    let answer;
    stubMedia(
      vi.fn(
        () =>
          new Promise(resolve => {
            answer = resolve;
          })
      )
    );
    const user = userEvent.setup();
    const first = render(<CameraTest data={row('Camera Test')} value={{}} />);
    await user.click(screen.getByRole('button', { name: 'Start' }));
    first.unmount();
    await act(async () => answer(waiting));
    expect(waiting.track.stop).toHaveBeenCalled();

    const running = stubStream();
    stubMedia(vi.fn().mockResolvedValue(running));
    const second = render(<CameraTest data={row('Camera Test')} value={{}} />);
    await user.click(screen.getByRole('button', { name: 'Start' }));
    await screen.findByRole('button', { name: 'Stop' });
    second.unmount();
    expect(running.track.stop).toHaveBeenCalled();
  });
});

describe('VoiceTest', () => {
  const voices = [
    { name: 'Alex', lang: 'en-US', voiceURI: 'alex', default: true },
    { name: 'Amélie', lang: 'fr-CA', voiceURI: 'amelie', default: false },
  ];

  /** A speech engine whose voices and utterances can be driven by hand. */
  function stubSpeech(available = voices) {
    const listeners = new Set();
    const synth = {
      voices: available,
      getVoices: () => synth.voices,
      speak: vi.fn(),
      cancel: vi.fn(),
      addEventListener: (type, listener) => {
        if (type === 'voiceschanged') listeners.add(listener);
      },
      removeEventListener: (type, listener) => listeners.delete(listener),
      announce: () => listeners.forEach(listener => listener()),
    };
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: synth,
    });
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        constructor(text) {
          this.text = text;
        }
      }
    );
    return synth;
  }

  it('lists the voices, with the default one chosen', () => {
    stubSpeech();
    render(<VoiceTest data={row('Voice Test')} value={{}} />);

    const select = screen.getByRole('combobox', { name: 'Voice' });
    expect(select).toHaveValue('alex');
    expect(
      screen.getAllByRole('option').map(option => option.textContent)
    ).toEqual(['Alex (en-US)', 'Amélie (fr-CA)']);
  });

  it('says a sentence in the chosen voice, and says it is speaking until done', async () => {
    const synth = stubSpeech();
    const user = userEvent.setup();
    render(<VoiceTest data={row('Voice Test')} value={{}} />);

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Voice' }),
      'amelie'
    );
    await user.click(screen.getByRole('button', { name: 'Play' }));

    const [spoken] = synth.speak.mock.calls[0];
    expect(spoken.voice).toBe(voices[1]);
    expect(spoken.lang).toBe('fr-CA');
    expect(spoken.text).toMatch(/This is how I sound/);
    expect(screen.getByRole('button', { name: 'Stop' })).toBeVisible();

    act(() => spoken.onend());
    expect(screen.getByRole('button', { name: 'Play' })).toBeVisible();
  });

  it('stops when told to', async () => {
    const synth = stubSpeech();
    const user = userEvent.setup();
    render(<VoiceTest data={row('Voice Test')} value={{}} />);

    await user.click(screen.getByRole('button', { name: 'Play' }));
    synth.cancel.mockClear();
    await user.click(screen.getByRole('button', { name: 'Stop' }));

    expect(synth.cancel).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Play' })).toBeVisible();
  });

  it('is not fooled by the last sentence ending after the next has begun', async () => {
    const synth = stubSpeech();
    const user = userEvent.setup();
    render(<VoiceTest data={row('Voice Test')} value={{}} />);

    await user.click(screen.getByRole('button', { name: 'Play' }));
    const [first] = synth.speak.mock.calls[0];
    // Choosing another voice cuts it off and starts over.
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Voice' }),
      'amelie'
    );
    await user.click(screen.getByRole('button', { name: 'Play' }));

    // The cancelled one reports in late.
    act(() => first.onerror());
    expect(screen.getByRole('button', { name: 'Stop' })).toBeVisible();
  });

  it('picks up voices that finish loading a moment late', () => {
    const synth = stubSpeech([]);
    render(<VoiceTest data={row('Voice Test')} value={{}} />);
    expect(screen.getByRole('combobox', { name: 'Voice' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();

    synth.voices = voices;
    act(() => synth.announce());
    expect(screen.getByRole('combobox', { name: 'Voice' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Play' })).toBeEnabled();
  });

  it('does not miss voices that load before it has started listening', () => {
    const synth = stubSpeech([]);
    // Layout effects run once the page is drawn, but before the effect that
    // starts listening: the voices arrive, and are announced, in between.
    const Arrival = () => {
      useLayoutEffect(() => {
        synth.voices = voices;
        synth.announce();
      }, []);
      return null;
    };
    render(
      <>
        <VoiceTest data={row('Voice Test')} value={{}} />
        <Arrival />
      </>
    );

    expect(screen.queryByText('No voices')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Voice' })).toHaveValue('alex');
  });

  it('looks again in a browser that never says its voices have loaded', () => {
    vi.useFakeTimers();
    try {
      const synth = stubSpeech([]);
      delete synth.addEventListener;
      delete synth.removeEventListener;
      const { unmount } = render(
        <VoiceTest data={row('Voice Test')} value={{}} />
      );
      expect(screen.getByRole('combobox', { name: 'Voice' })).toBeDisabled();

      synth.voices = voices;
      act(() => vi.advanceTimersByTime(1600));
      expect(screen.getByRole('combobox', { name: 'Voice' })).toBeEnabled();

      unmount();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops talking when it goes away', async () => {
    const synth = stubSpeech();
    const user = userEvent.setup();
    const { unmount } = render(
      <VoiceTest data={row('Voice Test')} value={{}} />
    );
    await user.click(screen.getByRole('button', { name: 'Play' }));
    synth.cancel.mockClear();

    unmount();
    expect(synth.cancel).toHaveBeenCalled();
  });
});

describe('GamepadTest', () => {
  const pad = (pressed = [false, false, false], axes = [0, 0]) => ({
    index: 0,
    id: 'Test Pad',
    buttons: pressed.map(isDown => ({ pressed: isDown, value: +isDown })),
    axes,
  });
  const stubPads = initial => {
    const state = { pads: initial };
    Object.defineProperty(window.navigator, 'getGamepads', {
      configurable: true,
      value: () => state.pads,
    });
    return state;
  };

  it('asks you to connect one, and runs nothing while there is none', () => {
    const frames = stubFrames();
    stubPads([null, null]);
    render(<GamepadTest data={row('Gamepad Test')} value={{}} />);

    expect(screen.getByRole('status')).toHaveTextContent(/Connect a gamepad/);
    frames.run(); // the one look it takes
    expect(frames.pending()).toBe(0);
  });

  it('shows a pad that is connected, and lights each button while it is held', () => {
    const frames = stubFrames();
    const state = stubPads([pad()]);
    const { container } = render(
      <GamepadTest data={row('Gamepad Test')} value={{}} />
    );
    frames.run();

    expect(screen.getByText('Test Pad')).toBeVisible();
    expect(container.querySelectorAll('.probe-pad-button')).toHaveLength(3);
    expect(container.querySelectorAll('.probe-pad-button-down')).toHaveLength(
      0
    );

    state.pads = [pad([false, true, false], [0.5, -1])];
    frames.run();
    const down = container.querySelectorAll('.probe-pad-button-down');
    expect(down).toHaveLength(1);
    expect(down[0]).toHaveTextContent('1');
    expect(screen.getByText('Sticks: 0.5, -1')).toBeVisible();
  });

  it('notices a pad being connected and unplugged', () => {
    const frames = stubFrames();
    const state = stubPads([null]);
    render(<GamepadTest data={row('Gamepad Test')} value={{}} />);
    frames.run();

    state.pads = [pad()];
    act(() => {
      window.dispatchEvent(new Event('gamepadconnected'));
    });
    frames.run();
    expect(screen.getByText('Test Pad')).toBeVisible();

    state.pads = [null];
    act(() => {
      window.dispatchEvent(new Event('gamepaddisconnected'));
    });
    frames.run();
    expect(screen.getByRole('status')).toHaveTextContent(/Connect a gamepad/);
  });

  it('stops looking when it goes away', () => {
    const frames = stubFrames();
    stubPads([pad()]);
    const { unmount } = render(
      <GamepadTest data={row('Gamepad Test')} value={{}} />
    );
    frames.run();
    expect(frames.pending()).toBe(1);

    unmount();
    expect(frames.pending()).toBe(0);
  });
});

describe('KeyTest', () => {
  beforeEach(() => {
    // jsdom has no keyboard layout map.
    delete window.navigator.keyboard;
  });

  it('says what a key press is, and what the physical key is', async () => {
    const user = userEvent.setup();
    render(<KeyTest data={row('Keyboard Test')} value={{}} />);
    expect(screen.getByText('Click here, then press a key.')).toBeVisible();

    await user.click(screen.getByRole('button'));
    await user.keyboard('q');
    expect(screen.getByText('q')).toBeVisible();
    expect(screen.getByText('KeyQ')).toBeVisible();

    // (A real browser says which Shift it was; user-event doesn't.)
    fireEvent.keyDown(screen.getByRole('button'), {
      key: 'Shift',
      code: 'ShiftLeft',
      location: 1,
    });
    expect(screen.getByText('Shift')).toBeVisible();
    expect(screen.getByText('ShiftLeft · Left')).toBeVisible();
  });

  it('says what the physical key types on this layout, when the browser knows', async () => {
    const azerty = new Map([['KeyQ', 'a']]);
    const user = userEvent.setup();
    render(
      <KeyTest
        data={row('Keyboard Test')}
        value={{ layout: () => Promise.resolve(azerty) }}
      />
    );
    await act(async () => {}); // the layout arrives

    await user.click(screen.getByRole('button'));
    await user.keyboard('q');
    expect(screen.getByText(/KeyQ · types a/)).toBeVisible();
  });

  it('keeps a key from doing anything else, except Tab, Escape and shortcuts', () => {
    render(<KeyTest data={row('Keyboard Test')} value={{}} />);
    const box = screen.getByRole('button');
    const pressed = init => fireEvent.keyDown(box, init);

    expect(pressed({ key: ' ', code: 'Space' })).toBe(false); // prevented
    expect(pressed({ key: 'Tab', code: 'Tab' })).toBe(true);
    expect(pressed({ key: 'Escape', code: 'Escape' })).toBe(true);
    expect(pressed({ key: 'r', code: 'KeyR', metaKey: true })).toBe(true);
  });

  it('copes with a browser that has no layout map, or that fails to give it', async () => {
    const user = userEvent.setup();
    render(
      <KeyTest
        data={row('Keyboard Test')}
        value={{ layout: () => Promise.reject(new Error('blocked')) }}
      />
    );
    await act(async () => {});

    await user.click(screen.getByRole('button'));
    await user.keyboard('z');
    expect(screen.getByText('KeyZ')).toBeVisible();
  });
});

describe('PointerTest', () => {
  const pad = () => screen.getByRole('group', { name: 'Pointer pad' });
  const at = (pointerId, x, y, pointerType = 'touch') => ({
    pointerId,
    pointerType,
    clientX: x,
    clientY: y,
  });

  it('starts with an invitation', () => {
    render(<PointerTest data={row('Pointer Test')} value={{}} />);
    expect(screen.getByText('Touch, click or scroll here.')).toBeVisible();
  });

  it('follows each finger and says how many were down at once', () => {
    const { container } = render(
      <PointerTest data={row('Pointer Test')} value={{}} />
    );

    fireEvent.pointerDown(pad(), at(1, 10, 20));
    expect(container.querySelectorAll('.probe-dot')).toHaveLength(1);
    expect(screen.getByText('1 down · most at once 1 · touch')).toBeVisible();

    fireEvent.pointerDown(pad(), at(2, 30, 40));
    expect(container.querySelectorAll('.probe-dot')).toHaveLength(2);
    expect(screen.getByText('2 down · most at once 2 · touch')).toBeVisible();

    fireEvent.pointerUp(pad(), at(1, 10, 20));
    expect(container.querySelectorAll('.probe-dot')).toHaveLength(1);
    expect(screen.getByText('1 down · most at once 2 · touch')).toBeVisible();
  });

  it('moves a dot with its finger, and ignores one that is not down', () => {
    const { container } = render(
      <PointerTest data={row('Pointer Test')} value={{}} />
    );

    fireEvent.pointerMove(pad(), at(1, 99, 99)); // hovering, not touching
    expect(container.querySelectorAll('.probe-dot')).toHaveLength(0);

    fireEvent.pointerDown(pad(), at(1, 10, 20));
    fireEvent.pointerMove(pad(), at(1, 50, 60));
    const dot = container.querySelector('.probe-dot');
    expect(dot).toHaveStyle({ left: '50px', top: '60px' });
  });

  it('starts the count again for a new gesture, and names the kind of pointer', () => {
    render(<PointerTest data={row('Pointer Test')} value={{}} />);

    fireEvent.pointerDown(pad(), at(1, 1, 1));
    fireEvent.pointerDown(pad(), at(2, 2, 2));
    fireEvent.pointerUp(pad(), at(1, 1, 1));
    fireEvent.pointerUp(pad(), at(2, 2, 2));
    expect(screen.getByText('0 down · most at once 2 · touch')).toBeVisible();

    fireEvent.pointerDown(pad(), at(3, 5, 5, 'pen'));
    expect(screen.getByText('1 down · most at once 1 · pen')).toBeVisible();
  });

  it('lets go of a finger that was cancelled (the system took it over)', () => {
    const { container } = render(
      <PointerTest data={row('Pointer Test')} value={{}} />
    );
    fireEvent.pointerDown(pad(), at(1, 1, 1));
    fireEvent.pointerCancel(pad(), at(1, 1, 1));
    expect(container.querySelectorAll('.probe-dot')).toHaveLength(0);
  });
});

describe('PointerTest buttons, pressure and wheel', () => {
  const pad = () => screen.getByRole('group', { name: 'Pointer pad' });

  it('says which mouse buttons are held, and lets go of them', () => {
    render(<PointerTest data={row('Pointer Test')} value={{}} />);

    fireEvent.pointerDown(pad(), {
      pointerId: 1,
      pointerType: 'mouse',
      buttons: 5,
    });
    expect(screen.getByText('Left + Middle')).toBeVisible();

    fireEvent.pointerUp(pad(), { pointerId: 1, pointerType: 'mouse' });
    expect(screen.queryByText('Left + Middle')).not.toBeInTheDocument();
  });

  it('says how a pen presses and tilts', () => {
    render(<PointerTest data={row('Pointer Test')} value={{}} />);

    fireEvent.pointerDown(pad(), {
      pointerId: 1,
      pointerType: 'pen',
      buttons: 1,
      pressure: 0.5,
      tiltX: 30,
      tiltY: -10,
    });
    expect(
      screen.getByText('Left · Pressure 0.50 · Tilt 30°, -10°')
    ).toBeVisible();
  });

  it('counts the wheel turning, from one again when it turns the other way', () => {
    render(<PointerTest data={row('Pointer Test')} value={{}} />);

    fireEvent.wheel(pad(), { deltaY: 100 });
    fireEvent.wheel(pad(), { deltaY: 100 });
    expect(screen.getByText('Wheel down ×2')).toBeVisible();

    fireEvent.wheel(pad(), { deltaY: -100 });
    expect(screen.getByText('Wheel up ×1')).toBeVisible();
  });
});

describe('ScreenTest', () => {
  const open = async () => {
    const user = userEvent.setup();
    render(<ScreenTest data={row('Screen Test')} value={{}} />);
    await user.click(screen.getByRole('button', { name: 'Start' }));
    return user;
  };
  const cover = () => screen.queryByRole('dialog', { name: 'Screen test' });

  it('covers nothing until it is started', () => {
    render(<ScreenTest data={row('Screen Test')} value={{}} />);
    expect(cover()).not.toBeInTheDocument();
  });

  it('fills the page with the first color, over everything, and takes focus', async () => {
    await open();

    expect(cover()).toHaveStyle({ background: '#000' });
    expect(cover()).toHaveFocus();
    expect(screen.getByText(/Black · 1 of 7/)).toBeInTheDocument();
  });

  it('asks for the whole screen, and tells nobody when it cannot', async () => {
    const requestFullscreen = vi.fn(() => Promise.reject(new Error('no')));
    Object.defineProperty(window.HTMLElement.prototype, 'requestFullscreen', {
      configurable: true,
      value: requestFullscreen,
    });
    try {
      await open();
      expect(requestFullscreen).toHaveBeenCalled();
      expect(cover()).toBeInTheDocument();
    } finally {
      delete window.HTMLElement.prototype.requestFullscreen;
    }
  });

  it('moves on with a click or the arrow keys, and back', async () => {
    const user = await open();

    await user.click(cover());
    expect(screen.getByText(/White · 2 of 7/)).toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByText(/Red · 3 of 7/)).toBeInTheDocument();

    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(screen.getByText(/Black · 1 of 7/)).toBeInTheDocument();

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText(/Black · 1 of 7/)).toBeInTheDocument();
  });

  it('ends after the last color', async () => {
    const user = await open();

    for (let index = 0; index < 6; index += 1) await user.click(cover());
    expect(screen.getByText(/Color bars · 7 of 7/)).toBeInTheDocument();

    await user.click(cover());
    expect(cover()).not.toBeInTheDocument();
  });

  it('ends with Escape', async () => {
    const user = await open();
    await user.keyboard('{Escape}');
    expect(cover()).not.toBeInTheDocument();
  });

  it('ends when the browser leaves full screen', async () => {
    await open();
    expect(cover()).toBeInTheDocument();

    act(() => {
      document.dispatchEvent(new Event('fullscreenchange'));
    });
    expect(cover()).not.toBeInTheDocument();
  });
});

describe('MotionTest', () => {
  const touchScreen = () =>
    Object.defineProperty(window.navigator, 'maxTouchPoints', {
      configurable: true,
      value: 5,
    });

  afterEach(() => {
    delete window.navigator.vibrate;
    delete window.navigator.maxTouchPoints;
    delete window.DeviceOrientationEvent.requestPermission;
  });

  const tilt = detail =>
    act(() => {
      window.dispatchEvent(
        Object.assign(new Event('deviceorientation'), detail)
      );
    });

  it('listens for nothing until it is pressed', () => {
    const add = vi.spyOn(window, 'addEventListener');
    render(<MotionTest data={row('Motion Test')} value={{}} />);

    expect(add).not.toHaveBeenCalledWith(
      'deviceorientation',
      expect.anything()
    );
    expect(screen.queryByRole('button', { name: 'Vibrate' })).toBeNull();
  });

  it('follows the tilt, and says how much', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <MotionTest data={row('Motion Test')} value={{}} />
    );

    await user.click(screen.getByRole('button', { name: 'Tilt' }));
    tilt({ beta: 20, gamma: -45 });

    expect(screen.getByText('Tilt -45° across, 20° along')).toBeVisible();
    const dot = container.querySelector('.probe-tilt-dot');
    expect(dot.style.left).toBe('5%');
    expect(dot.style.top).toBe(`${50 + (20 / 45) * 45}%`);

    // Past 45° it is at the edge, no further.
    tilt({ beta: 90, gamma: 90 });
    expect(dot.style.left).toBe('95%');
    expect(dot.style.top).toBe('95%');
  });

  it('stops listening when stopped, and when it goes away', async () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const user = userEvent.setup();
    const { unmount } = render(
      <MotionTest data={row('Motion Test')} value={{}} />
    );

    await user.click(screen.getByRole('button', { name: 'Tilt' }));
    tilt({ beta: 1, gamma: 1 });
    await user.click(screen.getByRole('button', { name: 'Stop' }));
    expect(remove).toHaveBeenCalledWith('deviceorientation', expect.anything());
    expect(screen.getByRole('button', { name: 'Tilt' })).toBeVisible();

    remove.mockClear();
    await user.click(screen.getByRole('button', { name: 'Tilt' }));
    tilt({ beta: 1, gamma: 1 });
    unmount();
    expect(remove).toHaveBeenCalledWith('deviceorientation', expect.anything());
  });

  it('says there is no sensor when the one reading is empty (a computer)', async () => {
    const user = userEvent.setup();
    render(<MotionTest data={row('Motion Test')} value={{}} />);

    await user.click(screen.getByRole('button', { name: 'Tilt' }));
    tilt({ beta: null, gamma: null });

    expect(screen.getByText('No motion sensor found.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Tilt' })).toBeVisible();
  });

  it('says so when no reading comes at all', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(<MotionTest data={row('Motion Test')} value={{}} />);

      await user.click(screen.getByRole('button', { name: 'Tilt' }));
      expect(screen.queryByText('No motion sensor found.')).toBeNull();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1600);
      });
      expect(screen.getByText('No motion sensor found.')).toBeVisible();
    } finally {
      vi.useRealTimers();
    }
  });

  it('asks first where the browser makes it (some phones), and respects a no', async () => {
    const ask = vi.fn(async () => 'denied');
    window.DeviceOrientationEvent.requestPermission = ask;
    const add = vi.spyOn(window, 'addEventListener');
    const user = userEvent.setup();
    render(<MotionTest data={row('Motion Test')} value={{}} />);

    await user.click(screen.getByRole('button', { name: 'Tilt' }));

    expect(ask).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Permission was denied.')).toBeVisible();
    expect(add).not.toHaveBeenCalledWith(
      'deviceorientation',
      expect.anything()
    );
  });

  it('listens once it is let', async () => {
    window.DeviceOrientationEvent.requestPermission = vi.fn(
      async () => 'granted'
    );
    const user = userEvent.setup();
    render(<MotionTest data={row('Motion Test')} value={{}} />);

    await user.click(screen.getByRole('button', { name: 'Tilt' }));
    tilt({ beta: 3, gamma: 4 });
    expect(screen.getByText('Tilt 4° across, 3° along')).toBeVisible();
  });

  it('has nothing to buzz on a computer, though the browser has the function', () => {
    window.navigator.vibrate = vi.fn(() => true);
    render(<MotionTest data={row('Motion Test')} value={{}} />);
    expect(screen.queryByRole('button', { name: 'Vibrate' })).toBeNull();
  });

  it('buzzes, where the device can', async () => {
    const vibrate = vi.fn(() => true);
    window.navigator.vibrate = vibrate;
    touchScreen();
    const user = userEvent.setup();
    render(<MotionTest data={row('Motion Test')} value={{}} />);

    await user.click(screen.getByRole('button', { name: 'Vibrate' }));
    expect(vibrate).toHaveBeenCalledWith([200, 100, 200]);
    expect(screen.getByText('Buzzed.')).toBeVisible();
  });

  it('says so when buzzing is blocked', async () => {
    window.navigator.vibrate = vi.fn(() => false);
    touchScreen();
    const user = userEvent.setup();
    render(<MotionTest data={row('Motion Test')} value={{}} />);

    await user.click(screen.getByRole('button', { name: 'Vibrate' }));
    expect(screen.getByText('Vibration is blocked.')).toBeVisible();

    window.navigator.vibrate = vi.fn(() => {
      throw new Error('not allowed');
    });
    await user.click(screen.getByRole('button', { name: 'Vibrate' }));
    expect(screen.getByText('Vibration is blocked.')).toBeVisible();
  });
});

describe('WebRtcTest', () => {
  const srflx = address =>
    `candidate:1 1 udp 1 ${address} 1 typ srflx raddr 0.0.0.0 rport 0`;
  const host = address => `candidate:2 1 udp 1 ${address} 1 typ host`;

  /** An RTCPeerConnection that finds these lines. */
  function stubPeers(lines, { fails } = {}) {
    const made = [];
    class Peer {
      constructor() {
        this.close = vi.fn();
        this.createDataChannel = vi.fn();
        made.push(this);
      }

      createOffer() {
        return fails
          ? Promise.reject(new Error('offline'))
          : Promise.resolve({});
      }

      async setLocalDescription() {
        for (const line of lines) {
          this.onicecandidate({ candidate: { candidate: line } });
        }
        this.onicecandidate({ candidate: null });
      }
    }
    vi.stubGlobal('RTCPeerConnection', Peer);
    return made;
  }

  const draw = (publicIp = () => '203.0.113.5') =>
    render(<WebRtcTest data={row('WebRTC')} value={{ publicIp }} />);

  it('contacts nothing until the button is pressed', () => {
    const made = stubPeers([]);
    draw();
    expect(made).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Check' })).toBeVisible();
  });

  it('is happy when the only public address is the one the site sees', async () => {
    stubPeers([host('192.168.1.7'), srflx('203.0.113.5')]);
    const user = userEvent.setup();
    draw();

    await user.click(screen.getByRole('button', { name: 'Check' }));

    expect(await screen.findByText('Matches your IP.')).toBeVisible();
    expect(screen.getByText('203.0.113.5 · your IP')).toBeVisible();
    expect(screen.getByText('192.168.1.7 · this network only')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Check again' })).toBeVisible();
  });

  it('says so when a public address is not the one the site sees', async () => {
    stubPeers([srflx('203.0.113.5'), srflx('198.51.100.9')]);
    const user = userEvent.setup();
    draw();

    await user.click(screen.getByRole('button', { name: 'Check' }));

    expect(
      await screen.findByText('Shows an address that isn’t your IP.')
    ).toBeVisible();
    expect(screen.getByText('198.51.100.9 · not your IP')).toBeVisible();
  });

  it('says so when it finds no public address, or none at all', async () => {
    stubPeers([host('1b2c.local')]);
    const user = userEvent.setup();
    const { unmount } = draw();
    await user.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByText('No public address shown.')).toBeVisible();
    expect(
      screen.getByText('1b2c.local · hidden by the browser')
    ).toBeVisible();
    unmount();

    stubPeers([]);
    draw();
    await user.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByText('No addresses found.')).toBeVisible();
  });

  it('still works when the address the site sees cannot be found', async () => {
    stubPeers([srflx('203.0.113.5')]);
    const user = userEvent.setup();
    draw(() => Promise.reject(new Error('offline')));

    await user.click(screen.getByRole('button', { name: 'Check' }));

    expect(await screen.findByText('No public address shown.')).toBeVisible();
    expect(screen.getByText('203.0.113.5 · public')).toBeVisible();
  });

  it('says so when it cannot be checked, and can be tried again', async () => {
    stubPeers([], { fails: true });
    const user = userEvent.setup();
    draw();

    await user.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByText('It couldn’t be checked.')).toBeVisible();

    stubPeers([srflx('203.0.113.5')]);
    await user.click(screen.getByRole('button', { name: 'Check' }));
    expect(await screen.findByText('Matches your IP.')).toBeVisible();
  });

  it('ignores an answer that arrives after it has gone', async () => {
    let finish;
    class Slow {
      close = vi.fn();
      createDataChannel = vi.fn();
      createOffer = () => new Promise(done => (finish = done));
      setLocalDescription = async () =>
        this.onicecandidate({ candidate: null });
    }
    vi.stubGlobal('RTCPeerConnection', Slow);
    const error = vi.spyOn(console, 'error');
    const user = userEvent.setup();
    const { unmount } = draw();

    await user.click(screen.getByRole('button', { name: 'Check' }));
    expect(screen.getByText('Checking…')).toBeVisible();
    unmount();
    await act(async () => finish({}));

    expect(error).not.toHaveBeenCalled();
  });
});
