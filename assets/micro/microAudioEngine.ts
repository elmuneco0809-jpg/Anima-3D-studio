// ============================================================================
// §19. MACRO SOUND DESIGN ENGINE — Procedural Web Audio Synthesizer
// Honestly differentiates biological_real vs cinematic_stylized audio.
// Never attributes fake roars or non-existent vocalizations to insects.
// ============================================================================

export type MacroSoundId =
  | 'movimiento_fibras'
  | 'pasos_diminutos'
  | 'rozamiento_hojas'
  | 'viento_hierba'
  | 'gota_agua'
  | 'salpicadura'
  | 'vibracion_seda'
  | 'movimiento_artropodos'
  | 'aleteo'
  | 'caida'
  | 'deslizamiento'
  | 'ambiente_subterraneo'
  | 'vibracion_objeto_grande';

export interface MacroSoundMeta {
  id: MacroSoundId;
  label: string;
  classification: 'biological_real' | 'cinematic_stylized';
  description: string;
}

export const MACRO_SOUNDS: readonly MacroSoundMeta[] = [
  { id: 'movimiento_fibras', label: 'Movimiento de fibras', classification: 'cinematic_stylized', description: 'Crujido suave amplificado al apartar fibras textiles.' },
  { id: 'pasos_diminutos', label: 'Pasos diminutos estilizados', classification: 'cinematic_stylized', description: 'Pisadas ligeras sobre tela o tierra húmeda.' },
  { id: 'rozamiento_hojas', label: 'Rozamiento de hojas', classification: 'biological_real', description: 'Fricción orgánica de cutícula vegetal.' },
  { id: 'viento_hierba', label: 'Viento entre hierba', classification: 'biological_real', description: 'Flujo de aire filtrado entre tallos.' },
  { id: 'gota_agua', label: 'Gota de agua', classification: 'biological_real', description: 'Oscilación resonante de gota al contacto superficial.' },
  { id: 'salpicadura', label: 'Salpicadura macro', classification: 'cinematic_stylized', description: 'Ruptura de película superficial amplificada.' },
  { id: 'vibracion_seda', label: 'Vibración de telaraña', classification: 'cinematic_stylized', description: 'Pulsación tensa de hilos radiales de seda.' },
  { id: 'movimiento_artropodos', label: 'Desplazamiento de artrópodos', classification: 'biological_real', description: 'Clics sutiles de tarsos quitinosos (sin rugidos ficticios).' },
  { id: 'aleteo', label: 'Aleteo de insectos', classification: 'biological_real', description: 'Zumbido aerodinámico de alta frecuencia de alas membranosas.' },
  { id: 'caida', label: 'Caída con resistencia aérea', classification: 'cinematic_stylized', description: 'Flujo de viento descendente suave.' },
  { id: 'deslizamiento', label: 'Deslizamiento sobre superficie', classification: 'cinematic_stylized', description: 'Arrastre sobre hoja o baldosa húmeda.' },
  { id: 'ambiente_subterraneo', label: 'Ambiente subterráneo', classification: 'cinematic_stylized', description: 'Resonancia grave de galerías y túneles de tierra.' },
  { id: 'vibracion_objeto_grande', label: 'Vibración de objeto gigante', classification: 'cinematic_stylized', description: 'Retumbo subgrave provocado por pisadas o muebles a escala humana.' },
];

export class MacroAudioEngine {
  private ctx: AudioContext | null = null;
  private subjectiveTinyFilter = true;

  public setSubjectiveTinyFilter(enabled: boolean): void {
    this.subjectiveTinyFilter = enabled;
  }

  public getSubjectiveTinyFilter(): boolean {
    return this.subjectiveTinyFilter;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null;
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public playSound(id: MacroSoundId): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const now = ctx.currentTime;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.24, now);

    // Optional subjective tiny-perspective filter (emphasizes resonant lows & crisp close friction)
    const filter = ctx.createBiquadFilter();
    if (this.subjectiveTinyFilter) {
      filter.type = 'lowshelf';
      filter.frequency.setValueAtTime(220, now);
      filter.gain.setValueAtTime(5.5, now);
    } else {
      filter.type = 'allpass';
    }
    masterGain.connect(filter);
    filter.connect(ctx.destination);

    switch (id) {
      case 'gota_agua': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(290, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.24);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.55, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      }
      case 'vibracion_seda': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(145, now);
        osc.frequency.exponentialRampToValueAtTime(118, now + 0.55);
        g.gain.setValueAtTime(0.42, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.65);
        break;
      }
      case 'aleteo': {
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(215, now);
        lfo.frequency.setValueAtTime(36, now);
        lfoGain.gain.setValueAtTime(28, now);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(420, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.28, now + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.connect(bp);
        bp.connect(g);
        g.connect(masterGain);
        osc.start(now);
        lfo.start(now);
        osc.stop(now + 0.58);
        lfo.stop(now + 0.58);
        break;
      }
      case 'vibracion_objeto_grande':
      case 'ambiente_subterraneo': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(id === 'vibracion_objeto_grande' ? 62 : 48, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.75);
        g.gain.setValueAtTime(0.01, now);
        g.gain.linearRampToValueAtTime(0.6, now + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.9);
        break;
      }
      default: {
        // Filtered procedural noise burst (fibers, tiny steps, leaves, wind, splash, arthropod tarsal clicks)
        const dur = id === 'viento_hierba' || id === 'caida' ? 0.65 : 0.28;
        const sampleCount = Math.floor(ctx.sampleRate * dur);
        const buf = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < sampleCount; i += 1) {
          const clickGate =
            id === 'movimiento_artropodos' || id === 'pasos_diminutos'
              ? Math.sin((i / sampleCount) * Math.PI * 10) > 0.55
                ? 1
                : 0.12
              : 1;
          data[i] = (Math.random() * 2 - 1) * clickGate;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(
          id === 'movimiento_artropodos'
            ? 2400
            : id === 'salpicadura'
              ? 1600
              : id === 'movimiento_fibras' || id === 'rozamiento_hojas'
                ? 1100
                : 520,
          now
        );
        bp.Q.setValueAtTime(1.8, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.01, now);
        g.gain.linearRampToValueAtTime(0.38, now + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, now + dur);
        src.connect(bp);
        bp.connect(g);
        g.connect(masterGain);
        src.start(now);
        src.stop(now + dur + 0.02);
        break;
      }
    }
    return true;
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}
