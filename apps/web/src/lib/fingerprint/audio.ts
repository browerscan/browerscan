/**
 * Audio Context Fingerprinting
 * Creates a unique hash based on audio processing differences
 */

export async function getAudioFingerprint(signal?: AbortSignal): Promise<string> {
  if (signal?.aborted) return 'unsupported';
  let context: AudioContext | undefined;
  try {
    // Check for AudioContext support
    const AudioContext = window.AudioContext || (window as Window & { webkitAudioContext?: typeof window.AudioContext }).webkitAudioContext;

    if (!AudioContext) {
      return 'unsupported';
    }

    context = new AudioContext();
    const oscillator = context.createOscillator();
    const analyser = context.createAnalyser();
    const gainNode = context.createGain();

    // Configure oscillator
    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(10000, context.currentTime);

    // Configure gain (mute the output)
    gainNode.gain.setValueAtTime(0, context.currentTime);

    // Connect nodes
    oscillator.connect(analyser);
    analyser.connect(gainNode);
    gainNode.connect(context.destination);

    // Start and stop quickly
    oscillator.start(0);

    // Wait a bit for audio processing
    await new Promise<void>(resolve => {
      const finish = () => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', finish);
        resolve();
      };
      const timer = setTimeout(finish, 100);
      signal?.addEventListener('abort', finish, { once: true });
      if (signal?.aborted) finish();
    });
    if (signal?.aborted || context.state !== 'running') return 'unsupported';

    // Get frequency data
    const frequencyData = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(frequencyData);

    // Calculate hash from frequency data
    let hash = 0;
    let hasSample = false;
    for (let i = 0; i < frequencyData.length; i++) {
      if (isFinite(frequencyData[i])) {
        hasSample = true;
        hash = ((hash << 5) - hash) + Math.floor(frequencyData[i] * 100);
        hash = hash & hash;
      }
    }

    return hasSample ? Math.abs(hash).toString(16).padStart(8, '0') : 'unsupported';
  } catch (error) {
    console.error('Audio fingerprint error:', error);
    return 'error';
  } finally {
    if (context && context.state !== 'closed') void context.close().catch(() => {});
  }
}

/**
 * Get basic audio capabilities
 */
export function getAudioCapabilities(): {
  sampleRate: number;
  channelCount: number;
  state: string;
} {
  try {
    const AudioContext = window.AudioContext || (window as Window & { webkitAudioContext?: typeof window.AudioContext }).webkitAudioContext;

    if (!AudioContext) {
      return { sampleRate: 0, channelCount: 0, state: 'unsupported' };
    }

    const context = new AudioContext();
    const result = {
      sampleRate: context.sampleRate,
      channelCount: context.destination.maxChannelCount,
      state: context.state
    };

    void context.close().catch(() => {});
    return result;
  } catch {
    return { sampleRate: 0, channelCount: 0, state: 'error' };
  }
}
