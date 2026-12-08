/**
 * Capa 2D de «La ciencia de sentarse» (vista previa = exportación): gráficos científicos proyectados desde la
 * escena 3D real (articulaciones, centro de masa, trayectoria, fuerzas, medidas de la silla), sellos de expediente,
 * subtítulos (blanco + palabras clave en amarillo, 1–2 líneas, margen seguro de redes) y transiciones.
 * Todos los números que se muestran salen del modelo (medidas de la biblioteca, poses, Winter 2009), no se inventan.
 */
import type { SillaFrameState } from './sillaDirector';
import { subtitleRuns, type V3 } from './sillaProject';
import { layoutCallouts, type CalloutRequest } from '../shared/overlayCallouts';

/** Altura (fracción) de la primera línea de subtítulos y banda que los rótulos no pueden invadir (2 líneas). */
export const SILLA_SUBTITLE_Y = 0.7;
export const SILLA_SUBTITLE_BAND: readonly [number, number] = [0.66, 0.79];

export interface OverlayScene {
  w: number;
  h: number;
  project: (p: V3) => { x: number; y: number; ok: boolean };
  joints: Record<'hipR' | 'kneeR' | 'ankleR' | 'hipL' | 'kneeL' | 'ankleL' | 'pelvis' | 'chest' | 'head' | 'shoulderR', V3>;
  com: V3;
  comPath: readonly V3[];
  seatedLoad: { seatFrac: number; feetFrac: number; comWorld: V3; seatPoint: V3; feetPoint: V3 };
  chair: { seatTopY: number; stageY: number; width: number; depth: number; seatH: number; reclineDeg: number; frontZ: number; backZ: number; backTopY: number };
  pelvisToSeatM: number;
}

const AMBER = '#fcd34d';
const CYAN = '#67e8f9';
const WHITE = '#f8fafc';
const smooth = (x: number) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};
const fadeInOut = (local: number, dur: number, a = 0.25, r = 0.3) => smooth(local / a) * smooth((dur - local) / r);

function font(ctx: CanvasRenderingContext2D, px: number, weight = 700) {
  ctx.font = `${weight} ${Math.round(px)}px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
}

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function label(ctx: CanvasRenderingContext2D, S: number, x: number, y: number, text: string, color = WHITE, size = 30, align: CanvasTextAlign = 'left') {
  font(ctx, size * S, 800);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(text).width;
  const px = 12 * S;
  const bx = align === 'left' ? x - px : align === 'right' ? x - w - px : x - w / 2 - px;
  ctx.fillStyle = 'rgba(6, 12, 24, 0.72)';
  pill(ctx, bx, y - size * S * 0.72, w + px * 2, size * S * 1.44, 10 * S);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + S);
}

/** Coloca y dibuja los rótulos declarados por las gráficas (sin solapes, fuera de la banda de subtítulos). */
function drawCallouts(ctx: CanvasRenderingContext2D, S: number, w: number, h: number, list: (CalloutRequest & { alpha: number })[]) {
  if (!list.length) return;
  const measure = (t: string, size: number) => {
    font(ctx, size, 800);
    return ctx.measureText(t).width;
  };
  const placed = layoutCallouts(list, { width: w, height: h, marginX: w * 0.07, bandTop: h * 0.13, bandBottom: h * 0.95, reserved: [SILLA_SUBTITLE_BAND.map((f) => f * h) as [number, number]], gap: 12 * S, headerTop: h * 0.29 }, measure);
  const px = 12 * S;
  for (const pc of placed) {
    const r = pc.request as CalloutRequest & { alpha: number };
    ctx.save();
    ctx.globalAlpha = r.alpha;
    if (pc.leaderFrom && r.anchor) {
      const lx = pc.leaderFrom.x + (pc.align === 'left' ? px : -px);
      line(ctx, [{ x: lx, y: pc.leaderFrom.y }, r.anchor], r.color, 2.5 * S);
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(r.anchor.x, r.anchor.y, 6 * S, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(6, 12, 24, 0.74)';
    pill(ctx, pc.x - px, pc.y - 3 * S, pc.width + px * 2, pc.height + 6 * S, 10 * S);
    ctx.fill();
    font(ctx, r.size, 800);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = r.color;
    const lh = pc.height / pc.lines.length;
    pc.lines.forEach((ln, i) => ctx.fillText(ln, pc.x, pc.y + lh * (i + 0.5) + S));
    ctx.restore();
  }
}

function line(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[], color: string, width: number, dash: number[] = []) {
  if (pts.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0]!.x, pts[0]!.y);
  for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.restore();
}

function arrow(ctx: CanvasRenderingContext2D, a: { x: number; y: number }, b: { x: number; y: number }, color: string, width: number) {
  line(ctx, [a, b], color, width);
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const L = width * 3.4;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(b.x + Math.cos(ang) * L * 0.4, b.y + Math.sin(ang) * L * 0.4);
  ctx.lineTo(b.x - Math.cos(ang - 0.5) * L, b.y - Math.sin(ang - 0.5) * L);
  ctx.lineTo(b.x - Math.cos(ang + 0.5) * L, b.y - Math.sin(ang + 0.5) * L);
  ctx.closePath();
  ctx.fill();
}

const angleAt = (a: V3, b: V3, c: V3) => {
  const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const v = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
  const d = u[0]! * v[0]! + u[1]! * v[1]! + u[2]! * v[2]!;
  return (Math.acos(Math.max(-1, Math.min(1, d / (Math.hypot(u[0]!, u[1]!, u[2]!) * Math.hypot(v[0]!, v[1]!, v[2]!) + 1e-9)))) * 180) / Math.PI;
};

/** Sello girado (expediente / contacto). */
function stamp(ctx: CanvasRenderingContext2D, S: number, cx: number, cy: number, title: string, sub: string | undefined, local: number, color: string) {
  const k = local < 0.18 ? 1.6 - 0.6 * smooth(local / 0.18) : 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.09);
  ctx.scale(k, k);
  font(ctx, 66 * S, 900);
  const w = Math.max(ctx.measureText(title).width, sub ? (font(ctx, 30 * S, 700), ctx.measureText(sub).width) : 0) + 60 * S;
  const h = (sub ? 150 : 110) * S;
  ctx.fillStyle = 'rgba(8, 10, 18, 0.55)';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 7 * S;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.lineWidth = 2.5 * S;
  ctx.strokeRect(-w / 2 + 10 * S, -h / 2 + 10 * S, w - 20 * S, h - 20 * S);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  font(ctx, 66 * S, 900);
  ctx.fillStyle = color;
  ctx.fillText(title, 0, sub ? -18 * S : 4 * S);
  if (sub) {
    font(ctx, 30 * S, 700);
    ctx.fillStyle = WHITE;
    ctx.fillText(sub, 0, 40 * S);
  }
  ctx.restore();
}

export function drawSillaOverlays(ctx: CanvasRenderingContext2D, frame: SillaFrameState, sc: OverlayScene): void {
  const { w, h } = sc;
  const S = w / 1080;
  const P = sc.project;
  const J = sc.joints;
  // rótulos: cada gráfica los declara; se colocan juntos al final sin solaparse (overlayCallouts)
  const callouts: (CalloutRequest & { alpha: number })[] = [];
  let curAlpha = 1;
  const head = (text: string, color: string, size: number) => callouts.push({ text, color, size: size * S, alpha: curAlpha });
  const call = (p: { x: number; y: number }, text: string, color: string, size: number, priority = 0) =>
    callouts.push({ anchor: { x: p.x, y: p.y }, text, color, size: size * S, priority, alpha: curAlpha });

  for (const g of frame.graphics) {
    const { payload: gp, local } = g;
    const dur = g.clip.durationSec;
    const a = fadeInOut(local, dur);
    if (a <= 0.002) continue;
    curAlpha = a;
    ctx.save();
    ctx.globalAlpha = a;
    switch (gp.type) {
      case 'titulo': {
        const y = h * 0.17;
        const slide = (1 - smooth(local / 0.4)) * 60 * S;
        ctx.fillStyle = AMBER;
        ctx.fillRect(w * 0.08 - slide, y - 70 * S, 12 * S, 150 * S);
        font(ctx, 84 * S, 900);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = WHITE;
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 18 * S;
        ctx.fillText(gp.title ?? '', w * 0.08 + 36 * S - slide, y + 6 * S, w * 0.78);
        if (gp.subtitle) {
          font(ctx, 36 * S, 600);
          ctx.fillStyle = AMBER;
          ctx.fillText(gp.subtitle, w * 0.08 + 38 * S - slide, y + 62 * S, w * 0.78);
        }
        break;
      }
      case 'expediente':
      case 'contacto': {
        const c = gp.type === 'contacto' ? '#f87171' : AMBER;
        stamp(ctx, S, w * 0.5, gp.type === 'contacto' ? h * 0.24 : h * 0.2, gp.title ?? '', gp.subtitle, local, c);
        if (gp.type === 'contacto') {
          // ráfaga radial en el punto de apoyo
          const s = P(sc.seatedLoad.seatPoint);
          if (s.ok) {
            const k = smooth(local / 0.35);
            ctx.strokeStyle = AMBER;
            ctx.lineWidth = 5 * S;
            for (let i = 0; i < 12; i++) {
              const an = (i / 12) * Math.PI * 2;
              const r0 = (40 + 80 * k) * S;
              const r1 = r0 + 40 * S * (1 - k);
              ctx.beginPath();
              ctx.moveTo(s.x + Math.cos(an) * r0, s.y + Math.sin(an) * r0 * 0.6);
              ctx.lineTo(s.x + Math.cos(an) * r1, s.y + Math.sin(an) * r1 * 0.6);
              ctx.stroke();
            }
          }
        }
        break;
      }
      case 'medidas': {
        const ch = sc.chair;
        const k = smooth(local / 1.2);
        const x0 = ch.width / 2 + 0.06;
        const fl = P([x0, ch.stageY, ch.frontZ]);
        const st = P([x0, ch.seatTopY, ch.frontZ]);
        if (fl.ok && st.ok) {
          const mid = { x: fl.x, y: fl.y + (st.y - fl.y) * k };
          line(ctx, [fl, mid], CYAN, 4 * S);
          line(ctx, [{ x: fl.x - 14 * S, y: fl.y }, { x: fl.x + 14 * S, y: fl.y }], CYAN, 4 * S);
          if (k > 0.98) line(ctx, [{ x: st.x - 14 * S, y: st.y }, { x: st.x + 14 * S, y: st.y }], CYAN, 4 * S);
          label(ctx, S, fl.x + 26 * S, (fl.y + st.y) / 2, `Altura del asiento ${(ch.seatH * 100).toFixed(0)} cm`, CYAN, 28);
        }
        const a1 = P([-ch.width / 2, ch.seatTopY + 0.02, ch.frontZ + 0.04]);
        const a2 = P([ch.width / 2, ch.seatTopY + 0.02, ch.frontZ + 0.04]);
        if (a1.ok && a2.ok && local > 0.6) {
          const kk = smooth((local - 0.6) / 0.8);
          line(ctx, [a1, { x: a1.x + (a2.x - a1.x) * kk, y: a1.y + (a2.y - a1.y) * kk }], AMBER, 4 * S);
          label(ctx, S, (a1.x + a2.x) / 2, Math.min(a1.y, a2.y) - 34 * S, `Ancho ${(ch.width * 100).toFixed(0)} cm`, AMBER, 26, 'center');
        }
        const b1 = P([0, ch.seatTopY, ch.backZ]);
        const b2 = P([0, ch.backTopY, ch.backZ - Math.tan((ch.reclineDeg * Math.PI) / 180) * (ch.backTopY - ch.seatTopY)]);
        if (b1.ok && b2.ok && local > 1.2) {
          line(ctx, [b1, b2], '#f472b6', 4 * S, [10 * S, 8 * S]);
          label(ctx, S, b2.x, b2.y - 34 * S, `Respaldo ${ch.reclineDeg.toFixed(0)}° · fondo ${(ch.depth * 100).toFixed(0)} cm`, '#f9a8d4', 26, 'center');
        }
        head(gp.title ?? 'Mediciones', AMBER, 30);
        break;
      }
      case 'escaneo': {
        const pct = Math.min(100, Math.round((local / dur) * 140));
        head(`ESCANEANDO OBJETO… ${Math.min(100, pct)} %`, CYAN, 30);
        break;
      }
      case 'articulaciones': {
        const chain: [keyof OverlayScene['joints'], string][] = [
          ['hipR', 'Cadera'],
          ['kneeR', 'Rodilla'],
          ['ankleR', 'Tobillo'],
        ];
        const pts = chain.map(([j]) => P(J[j]));
        if (pts.every((p) => p.ok)) {
          line(ctx, [P(J.chest), pts[0]!], 'rgba(103,232,249,0.7)', 3 * S);
          line(ctx, pts, CYAN, 5 * S);
          const knee = angleAt(J.hipR, J.kneeR, J.ankleR);
          const hip = angleAt(J.chest, J.hipR, J.kneeR);
          chain.forEach(([, name], i) => {
            const p = pts[i]!;
            ctx.fillStyle = 'rgba(6,12,24,0.8)';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 15 * S, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = CYAN;
            ctx.lineWidth = 5 * S;
            ctx.stroke();
            const txt = i === 0 ? `${name} ${hip.toFixed(0)}°` : i === 1 ? `${name} ${knee.toFixed(0)}°` : name;
            call(p, txt, WHITE, 26, 3 - i);
          });
        }
        if (gp.title) head(gp.title, AMBER, 30);
        break;
      }
      case 'centro_masa': {
        const c = P(sc.com);
        const fl = P([sc.com[0], sc.chair.stageY, sc.com[2]]);
        const aL = P([J.ankleL[0], sc.chair.stageY, J.ankleL[2] + 0.06]);
        const aR = P([J.ankleR[0], sc.chair.stageY, J.ankleR[2] + 0.06]);
        const heel = P([(J.ankleL[0] + J.ankleR[0]) / 2, sc.chair.stageY, Math.min(J.ankleL[2], J.ankleR[2]) - 0.05]);
        const toe = P([(J.ankleL[0] + J.ankleR[0]) / 2, sc.chair.stageY, Math.max(J.ankleL[2], J.ankleR[2]) + 0.17]);
        if (c.ok && fl.ok) {
          // base de apoyo (entre talones y puntas)
          if (heel.ok && toe.ok && aL.ok && aR.ok) {
            ctx.fillStyle = 'rgba(74, 222, 128, 0.28)';
            ctx.beginPath();
            ctx.ellipse((heel.x + toe.x) / 2, (heel.y + toe.y) / 2, Math.max(Math.abs(toe.x - heel.x) / 2, Math.abs(aL.x - aR.x) / 2 + 26 * S), 18 * S, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          line(ctx, [c, fl], AMBER, 3 * S, [12 * S, 10 * S]);
          ctx.fillStyle = AMBER;
          ctx.beginPath();
          ctx.arc(c.x, c.y, 16 * S, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#111827';
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.arc(c.x, c.y, 16 * S, 0, Math.PI / 2);
          ctx.arc(c.x, c.y, 16 * S, Math.PI, Math.PI * 1.5);
          ctx.closePath();
          ctx.fill();
          call(c, `${gp.title ?? 'Centro de masa'} · ${(sc.com[1] - sc.chair.stageY).toFixed(2)} m`, AMBER, 26, 5);
          call(fl, 'Base de apoyo', '#86efac', 24, 1);
        }
        break;
      }
      case 'trayectoria_cm': {
        const k = smooth(local / 1.6);
        const pts = sc.comPath.map((p) => P(p)).filter((p) => p.ok);
        const n = Math.max(2, Math.round(pts.length * k));
        line(ctx, pts.slice(0, n), '#fb923c', 5 * S, [3 * S, 9 * S]);
        const tip = pts[n - 1];
        if (tip) {
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(tip.x, tip.y, 10 * S, 0, Math.PI * 2);
          ctx.fill();
        }
        head(gp.title ?? 'Trayectoria del CM', '#fdba74', 26);
        head('El tronco se inclina para mantener el CM sobre los pies', WHITE, 22);
        break;
      }
      case 'musculos': {
        const mid = (a: V3, b: V3, u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
        const items: [V3, string, string][] = [
          [mid(J.hipR, J.kneeR, 0.5), 'Cuádriceps: frena la bajada (excéntrico)', '#f87171'],
          [[J.pelvis[0], J.pelvis[1] - 0.05, J.pelvis[2] - 0.1], 'Glúteo mayor: controla la cadera', '#fb7185'],
          [mid(J.kneeR, J.ankleR, 0.35), 'Gemelos y tibial: equilibrio del tobillo', '#fda4af'],
        ];
        items.forEach(([p3, txt, color], i) => {
          const p = P(p3);
          if (!p.ok || local < 0.25 * i) return;
          call(p, txt, color, 23, 2 - i * 0.1);
        });
        break;
      }
      case 'fuerzas': {
        const L = sc.seatedLoad;
        const s = P(L.seatPoint);
        const f = P(L.feetPoint);
        const c = P(L.comWorld);
        const len = 260 * S;
        if (s.ok) {
          arrow(ctx, { x: s.x, y: s.y + len * L.seatFrac * 0.2 }, { x: s.x, y: s.y - len * L.seatFrac }, '#4ade80', 9 * S);
          label(ctx, S, s.x + 24 * S, s.y - len * L.seatFrac * 0.6, `Asiento ${(L.seatFrac * 100).toFixed(0)} %`, '#86efac', 28);
        }
        if (f.ok) {
          arrow(ctx, { x: f.x, y: f.y }, { x: f.x, y: f.y - len * L.feetFrac }, '#4ade80', 9 * S);
          label(ctx, S, f.x + 24 * S, f.y - len * L.feetFrac * 0.6, `Pies ${(L.feetFrac * 100).toFixed(0)} %`, '#86efac', 28);
        }
        if (c.ok) {
          arrow(ctx, c, { x: c.x, y: c.y + len * 0.7 }, '#f87171', 9 * S);
          label(ctx, S, c.x - 24 * S, c.y + len * 0.45, 'Peso', '#fca5a5', 28, 'right');
        }
        head(gp.title ?? 'Reparto del peso', AMBER, 28);
        break;
      }
      case 'distancia_asiento': {
        const d = Math.max(0, sc.pelvisToSeatM);
        const top = P([J.pelvis[0] + 0.3, sc.chair.seatTopY + d, J.pelvis[2]]);
        const bot = P([J.pelvis[0] + 0.3, sc.chair.seatTopY, J.pelvis[2]]);
        if (top.ok && bot.ok) {
          line(ctx, [top, bot], AMBER, 4 * S);
          line(ctx, [{ x: top.x - 12 * S, y: top.y }, { x: top.x + 12 * S, y: top.y }], AMBER, 4 * S);
          line(ctx, [{ x: bot.x - 12 * S, y: bot.y }, { x: bot.x + 12 * S, y: bot.y }], AMBER, 4 * S);
        }
        label(ctx, S, w * 0.5, h * 0.3, `${gp.title ?? 'Distancia'}: ${(d * 100).toFixed(1)} cm`, AMBER, 34, 'center');
        break;
      }
      case 'camara_lenta': {
        const blink = Math.floor(local * 2) % 2 === 0;
        label(ctx, S, w * 0.82, h * 0.1, `${blink ? '●' : '○'} ${gp.title ?? 'CÁMARA LENTA'}`, '#fca5a5', 28, 'right');
        break;
      }
      case 'objetivo': {
        // retícula que se cierra sobre el objetivo + rótulo
        const q = gp.anchor ? P(gp.anchor) : null;
        if (q?.ok) {
          const k = smooth(local / 0.45);
          const rr = (190 - 100 * k) * S;
          ctx.strokeStyle = '#f87171';
          ctx.lineWidth = 6 * S;
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate((1 - k) * 0.8);
          for (let i = 0; i < 4; i++) {
            ctx.rotate(Math.PI / 2);
            ctx.beginPath();
            ctx.moveTo(rr, rr * -0.45);
            ctx.lineTo(rr, 0 - rr);
            ctx.lineTo(rr * 0.45, 0 - rr);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.arc(0, 0, 10 * S, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          if (k > 0.95 && Math.floor(local * 6) % 2 === 0) {
            ctx.fillStyle = 'rgba(248,113,113,0.18)';
            ctx.fillRect(q.x - rr, q.y - rr, 2 * rr, 2 * rr);
          }
          call(q, `${gp.title ?? 'OBJETIVO'} · ${gp.subtitle ?? ''}`, '#fca5a5', 32, 2);
        }
        break;
      }
      case 'felicidades':
      case 'logro':
      case 'pregunta':
      case 'costo': {
        if (gp.type === 'felicidades') {
          // estallido de rayos detrás del texto
          const k = smooth(local / 0.3);
          ctx.save();
          ctx.translate(w / 2, h * 0.22);
          ctx.rotate(local * 0.6);
          for (let i = 0; i < 16; i++) {
            ctx.rotate((Math.PI * 2) / 16);
            ctx.fillStyle = i % 2 ? 'rgba(250,204,21,0.28)' : 'rgba(244,114,182,0.22)';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(w * 0.7 * k, 40 * S * -1);
            ctx.lineTo(w * 0.7 * k, 40 * S);
            ctx.fill();
          }
          ctx.restore();
          stamp(ctx, S, w / 2, h * 0.22, gp.title ?? '', gp.subtitle, local, '#facc15');
        } else if (gp.type === 'logro') {
          const slide = (1 - smooth(local / 0.35)) * 260 * S;
          const y = h * 0.17 - slide;
          ctx.fillStyle = 'rgba(10,14,26,0.86)';
          pill(ctx, w * 0.1, y, w * 0.8, 120 * S, 60 * S);
          ctx.fill();
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 4 * S;
          ctx.stroke();
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(w * 0.1 + 60 * S, y + 60 * S, 40 * S, 0, Math.PI * 2);
          ctx.fill();
          font(ctx, 46 * S, 900);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#0b1220';
          ctx.fillText('★', w * 0.1 + 60 * S, y + 62 * S);
          ctx.textAlign = 'left';
          font(ctx, 30 * S, 800);
          ctx.fillStyle = '#facc15';
          ctx.fillText(gp.title ?? '', w * 0.1 + 120 * S, y + 40 * S, w * 0.62);
          font(ctx, 38 * S, 900);
          ctx.fillStyle = WHITE;
          ctx.fillText(gp.subtitle ?? '', w * 0.1 + 120 * S, y + 82 * S, w * 0.62);
        } else if (gp.type === 'pregunta') {
          const k = local < 0.15 ? 0.4 + 0.6 * smooth(local / 0.15) : 1 + 0.04 * Math.sin(local * 20);
          ctx.save();
          ctx.translate(w / 2, h * 0.3);
          ctx.scale(k, k);
          font(ctx, 300 * S, 900);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineWidth = 16 * S;
          ctx.strokeStyle = 'rgba(0,0,0,0.75)';
          ctx.strokeText('?', 0, 0);
          ctx.fillStyle = '#facc15';
          ctx.fillText('?', 0, 0);
          font(ctx, 64 * S, 900);
          ctx.lineWidth = 10 * S;
          ctx.strokeText(gp.title ?? '', 0, 190 * S);
          ctx.fillStyle = WHITE;
          ctx.fillText(gp.title ?? '', 0, 190 * S);
          ctx.restore();
        } else stamp(ctx, S, w / 2, h * 0.24, gp.title ?? '', gp.subtitle, local, '#4ade80');
        break;
      }
      case 'etiqueta': {
        const q = gp.anchor ? P(gp.anchor) : null;
        // solo si el punto está en cuadro (un rótulo que apunta fuera de plano confunde)
        if (q?.ok && q.x > w * 0.04 && q.x < w * 0.96 && q.y > h * 0.06 && q.y < h * 0.94) {
          const pulse = 0.5 + 0.5 * Math.sin(local * 8);
          ctx.fillStyle = CYAN;
          ctx.beginPath();
          ctx.arc(q.x, q.y, (9 + 5 * pulse) * S, 0, Math.PI * 2);
          ctx.fill();
          call(q, gp.subtitle ? `${gp.title} · ${gp.subtitle}` : (gp.title ?? ''), CYAN, 34, 1);
        }
        break;
      }
      case 'contador': {
        // contador que se dispara (curva exponencial) + caja de cifra
        const v = ((gp.value ?? 0) * (1 - Math.exp(local * -2.2))) / (1 - Math.exp(dur * -2.2));
        const txt = `$${Math.round(v).toLocaleString('en-US')}`;
        const y = h * 0.2;
        ctx.fillStyle = 'rgba(6,12,24,0.82)';
        pill(ctx, w * 0.1, y - 90 * S, w * 0.8, 190 * S, 26 * S);
        ctx.fill();
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 5 * S;
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        font(ctx, 30 * S, 800);
        ctx.fillStyle = '#86efac';
        ctx.fillText(`${gp.title ?? ''} (${gp.subtitle ?? ''})`, w / 2, y - 45 * S);
        font(ctx, 86 * S, 900);
        ctx.fillStyle = '#4ade80';
        ctx.fillText(txt, w / 2, y + 35 * S, w * 0.74);
        break;
      }
      case 'cierre': {
        const k = smooth(local / 0.6);
        ctx.fillStyle = `rgba(4, 7, 14, ${0.55 * k})`;
        ctx.fillRect(0, 0, w, h * 0.34);
        stamp(ctx, S, w * 0.5, h * 0.2, gp.title ?? '', gp.subtitle, Math.max(0, local - 0.1), AMBER);
        font(ctx, 26 * S, 700);
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(248,250,252,0.85)';
        ctx.fillText('FER STUDIOS × ARCHIVO INSÓLITO · WEEKLY PRODUCTION 04/07', w / 2, h * 0.3);
        break;
      }
    }
    ctx.restore();
  }

  drawCallouts(ctx, S, w, h, callouts);

  // marca permanente (zona segura superior)
  ctx.save();
  font(ctx, 26 * S, 800);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(6,12,24,0.55)';
  pill(ctx, w * 0.06, h * 0.075, 330 * S, 46 * S, 23 * S);
  ctx.fill();
  ctx.fillStyle = AMBER;
  ctx.fillText('ARCHIVO INSÓLITO · 04/07', w * 0.06 + 20 * S, h * 0.075 + 24 * S);
  ctx.restore();

  // subtítulos: blanco + amarillo, 1–2 líneas, centrados a 70 % de la altura (fuera de la UI de redes)
  if (frame.subtitle) {
    const { payload, local, clip } = frame.subtitle;
    const runs = subtitleRuns(payload);
    const maxW = w * 0.8;
    // 1–2 líneas siempre: si el bloque no cabe en dos líneas a 62 px, la letra se reduce (nunca se corta texto)
    let size = 62 * S;
    let lines: { word: string; yellow: boolean }[][] = [[]];
    let space = 0;
    for (let tries = 0; tries < 6; tries++) {
      font(ctx, size, 900);
      lines = [[]];
      let lw = 0;
      space = ctx.measureText(' ').width;
      for (const r of runs) {
        const ww = ctx.measureText(r.word).width;
        if (lw + ww > maxW && lines[lines.length - 1]!.length) {
          lines.push([]);
          lw = 0;
        }
        lines[lines.length - 1]!.push(r);
        lw += ww + space;
      }
      if (lines.length <= 2) break;
      size *= 0.9;
    }
    const a = smooth(local / 0.12) * smooth((clip.durationSec - local) / 0.12);
    const pop = 0.92 + 0.08 * smooth(local / 0.14);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(w / 2, h * SILLA_SUBTITLE_Y);
    ctx.scale(pop, pop);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    lines.slice(0, 2).forEach((ln, i) => {
      const total = ln.reduce((s, r) => s + ctx.measureText(r.word).width, 0) + space * (ln.length - 1);
      let x = -total / 2;
      const y = (i - (Math.min(2, lines.length) - 1) / 2) * size * 1.18;
      for (const r of ln) {
        ctx.lineWidth = 12 * S;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.strokeText(r.word, x, y);
        ctx.fillStyle = r.yellow ? '#facc15' : '#ffffff';
        ctx.fillText(r.word, x, y);
        x += ctx.measureText(r.word).width + space;
      }
    });
    ctx.restore();
  }

  // transiciones
  if (frame.transition) {
    const { payload, u } = frame.transition;
    ctx.save();
    if (payload.type === 'flash') {
      ctx.fillStyle = `rgba(255, 250, 235, ${(1 - Math.abs(u * 2 - 1)) * 0.85})`;
      ctx.fillRect(0, 0, w, h);
    } else if (payload.type === 'fundido_negro') {
      ctx.fillStyle = `rgba(0,0,0,${1 - Math.abs(u * 2 - 1)})`;
      ctx.fillRect(0, 0, w, h);
    } else if (payload.type === 'iris') {
      const r = Math.abs(u * 2 - 1) * Math.hypot(w, h) * 0.6;
      ctx.fillStyle = '#05080f';
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.arc(w / 2, h * 0.45, Math.max(1, r), 0, Math.PI * 2, true);
      ctx.fill('evenodd');
    } else {
      // barrido científico: banda ámbar con rejilla que cruza en diagonal
      const x = -w * 0.6 + u * w * 2.2;
      ctx.translate(x, 0);
      ctx.rotate(0.18);
      ctx.fillStyle = 'rgba(8, 14, 28, 0.92)';
      ctx.fillRect(-w * 0.35, -h * 0.2, w * 0.7, h * 1.4);
      ctx.fillStyle = AMBER;
      ctx.fillRect(w * 0.33, -h * 0.2, 14 * S, h * 1.4);
      ctx.strokeStyle = 'rgba(103,232,249,0.35)';
      ctx.lineWidth = 2 * S;
      for (let gy = -h * 0.2; gy < h * 1.2; gy += 60 * S) {
        ctx.beginPath();
        ctx.moveTo(-w * 0.35, gy);
        ctx.lineTo(w * 0.33, gy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
