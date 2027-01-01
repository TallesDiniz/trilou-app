import { Platform } from 'react-native';

import { ITEM_TIPO_MAP } from './library-schemas';
import { formatRatingPtBr } from './summary';
import type { RewindData } from './rewind';

const CARD_WIDTH = 1080;
const CARD_HEIGHT = 1920;

function slugifyPeriod(label: string): string {
  return (
    label
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'periodo'
  );
}

export function buildRewindCardFilename(data: RewindData): string {
  return `trilou-rewind-${slugifyPeriod(data.periodLabel)}.png`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImageCropped(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    ctx.drawImage(img, dx, dy, dw, dh);
    return;
  }

  const targetRatio = dw / dh;
  const srcRatio = srcW / srcH;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (srcRatio > targetRatio) {
    // Imagem mais larga (ex.: capa 16:9 de jogo) -> recorte horizontal central
    sw = srcH * targetRatio;
    sx = (srcW - sw) / 2;
  } else if (srcRatio < targetRatio) {
    // Imagem mais alta -> recorte vertical central
    sh = srcW / targetRatio;
    sy = (srcH - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        if (lines.length === maxLines) {
          return lines;
        }
      }
      current = word;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timeout = setTimeout(() => resolve(null), 3500);
    img.onload = () => {
      clearTimeout(timeout);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timeout);
      resolve(null);
    };
    img.src = url;
  });
}

async function renderRewindCanvas(
  data: RewindData,
  username: string | null | undefined,
  includeCover: boolean
): Promise<{ canvas: HTMLCanvasElement; drawnCover: boolean } | null> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // 1. Fundo cinematográfico Marinho -> Vinho com brilho radial âmbar
  const bgGradient = ctx.createLinearGradient(0, 0, CARD_WIDTH, CARD_HEIGHT);
  bgGradient.addColorStop(0, '#0C1324');
  bgGradient.addColorStop(0.52, '#14213D');
  bgGradient.addColorStop(1, '#5E1B33');
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const glowTop = ctx.createRadialGradient(880, 260, 40, 880, 260, 620);
  glowTop.addColorStop(0, 'rgba(242, 181, 58, 0.34)');
  glowTop.addColorStop(0.6, 'rgba(142, 44, 72, 0.14)');
  glowTop.addColorStop(1, 'rgba(12, 19, 36, 0)');
  ctx.fillStyle = glowTop;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const glowBottom = ctx.createRadialGradient(180, 1620, 40, 180, 1620, 640);
  glowBottom.addColorStop(0, 'rgba(47, 125, 91, 0.28)');
  glowBottom.addColorStop(1, 'rgba(12, 19, 36, 0)');
  ctx.fillStyle = glowBottom;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Arcos geométricos orgânicos
  ctx.save();
  ctx.strokeStyle = 'rgba(242, 181, 58, 0.24)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(980, 320, 310, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(247, 245, 240, 0.10)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(120, 1580, 360, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 2. Cabeçalho: marca Trilou + selo REWIND
  const padX = 88;
  ctx.fillStyle = '#F2B53A';
  drawRoundedRect(ctx, padX, 96, 18, 52, 9);
  ctx.fill();

  ctx.fillStyle = '#F7F5F0';
  ctx.font = '700 48px "Sora", system-ui, -apple-system, sans-serif';
  ctx.fillText('trilou', padX + 36, 138);

  const badgeText = `REWIND · ${data.periodLabel.toUpperCase()}`;
  ctx.font = '600 28px "Inter", system-ui, -apple-system, sans-serif';
  const badgeW = Math.min(540, ctx.measureText(badgeText).width + 56);
  const badgeX = CARD_WIDTH - padX - badgeW;
  drawRoundedRect(ctx, badgeX, 96, badgeW, 56, 28);
  ctx.fillStyle = 'rgba(242, 181, 58, 0.18)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 181, 58, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#F2B53A';
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, badgeX + badgeW / 2, 134, badgeW - 32);
  ctx.textAlign = 'left';

  // 3. Bloco herói: número gigante + nota média
  ctx.fillStyle = 'rgba(242, 181, 58, 0.12)';
  ctx.font = '800 270px "Sora", system-ui, -apple-system, sans-serif';
  ctx.fillText(String(data.completedCount), padX + 18, 466);

  ctx.fillStyle = '#F7F5F0';
  ctx.font = '800 248px "Sora", system-ui, -apple-system, sans-serif';
  ctx.fillText(String(data.completedCount), padX, 450);

  ctx.fillStyle = '#F7F5F0';
  ctx.font = '700 54px "Sora", system-ui, -apple-system, sans-serif';
  ctx.fillText(
    data.completedCount === 1 ? 'obra concluída' : 'obras concluídas',
    padX,
    532
  );

  if (data.averageRating !== null) {
    const ratingPill = `★ Nota média ${formatRatingPtBr(data.averageRating)}/5`;
    ctx.font = '600 32px "Inter", system-ui, -apple-system, sans-serif';
    const rW = ctx.measureText(ratingPill).width + 52;
    drawRoundedRect(ctx, padX, 568, rW, 64, 32);
    ctx.fillStyle = '#F2B53A';
    ctx.fill();
    ctx.fillStyle = '#14213D';
    ctx.fillText(ratingPill, padX + 26, 611);
  }

  // Barra proporcional por tipo de mídia
  let cursorY = 682;
  if (data.typeBreakdown.length > 0) {
    const barW = CARD_WIDTH - padX * 2;
    const barH = 22;
    let xAcc = padX;
    for (const seg of data.typeBreakdown) {
      const segW = Math.max(
        18,
        Math.round((seg.count / Math.max(1, data.completedCount)) * barW)
      );
      drawRoundedRect(
        ctx,
        xAcc,
        cursorY,
        Math.min(segW, padX + barW - xAcc),
        barH,
        11
      );
      ctx.fillStyle = seg.color;
      ctx.fill();
      xAcc += segW + 8;
      if (xAcc >= padX + barW) break;
    }
    cursorY += 56;
    const breakdownSummary = data.typeBreakdown
      .map(
        (seg) =>
          `${seg.count} ${
            seg.count === 1
              ? seg.labelSingular.toLowerCase()
              : seg.labelPlural.toLowerCase()
          }`
      )
      .join('  ·  ');
    ctx.fillStyle = 'rgba(247, 245, 240, 0.84)';
    ctx.font = '500 30px "Inter", system-ui, -apple-system, sans-serif';
    ctx.fillText(breakdownSummary, padX, cursorY, barW);
    cursorY += 64;
  }

  // 4. Card da Obra-Prima (se houver)
  let drawnCover = false;
  if (data.topRatedWork) {
    const cardW = CARD_WIDTH - padX * 2;
    const cardH = 390;
    drawRoundedRect(ctx, padX, cursorY, cardW, cardH, 36);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(247, 245, 240, 0.18)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const coverX = padX + 36;
    const coverY = cursorY + 36;
    const coverW = 212;
    const coverH = 318;

    if (includeCover && data.topRatedWork.coverUrl) {
      const coverImg = await loadCorsImage(data.topRatedWork.coverUrl);
      if (coverImg) {
        ctx.save();
        drawRoundedRect(ctx, coverX, coverY, coverW, coverH, 20);
        ctx.clip();
        drawCoverImageCropped(ctx, coverImg, coverX, coverY, coverW, coverH);
        ctx.restore();
        drawnCover = true;
      }
    }

    if (!drawnCover) {
      drawRoundedRect(ctx, coverX, coverY, coverW, coverH, 20);
      const coverGrad = ctx.createLinearGradient(
        coverX,
        coverY,
        coverX + coverW,
        coverY + coverH
      );
      coverGrad.addColorStop(0, '#1E2C4A');
      coverGrad.addColorStop(1, '#8E2C48');
      ctx.fillStyle = coverGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(242, 181, 58, 0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#F2B53A';
      ctx.font = '700 24px "Inter", system-ui, sans-serif';
      ctx.fillText(
        ITEM_TIPO_MAP[data.topRatedWork.tipo].label.toUpperCase(),
        coverX + 20,
        coverY + 54,
        coverW - 40
      );
      ctx.fillStyle = '#F7F5F0';
      ctx.font = '700 28px "Sora", system-ui, sans-serif';
      const coverTitleLines = wrapTextLines(
        ctx,
        data.topRatedWork.titulo,
        coverW - 40,
        4
      );
      coverTitleLines.forEach((line, i) => {
        ctx.fillText(line, coverX + 20, coverY + 120 + i * 38, coverW - 40);
      });
    }

    const textX = coverX + coverW + 38;
    const textMaxW = padX + cardW - textX - 36;

    ctx.fillStyle = '#F2B53A';
    ctx.font = '700 26px "Inter", system-ui, sans-serif';
    ctx.fillText('OBRA-PRIMA DO PERÍODO', textX, cursorY + 86, textMaxW);

    ctx.fillStyle = '#F7F5F0';
    ctx.font = '700 44px "Sora", system-ui, sans-serif';
    const titleLines = wrapTextLines(ctx, data.topRatedWork.titulo, textMaxW, 2);
    titleLines.forEach((line, i) => {
      ctx.fillText(line, textX, cursorY + 148 + i * 54, textMaxW);
    });

    const metaY = cursorY + 148 + titleLines.length * 54 + 10;
    if (data.topRatedWork.criadorTexto) {
      ctx.fillStyle = 'rgba(247, 245, 240, 0.78)';
      ctx.font = '500 30px "Inter", system-ui, sans-serif';
      const creatorLines = wrapTextLines(
        ctx,
        data.topRatedWork.criadorTexto,
        textMaxW,
        1
      );
      if (creatorLines[0]) {
        ctx.fillText(creatorLines[0], textX, metaY, textMaxW);
      }
    }

    const noteLabel = `★ ${formatRatingPtBr(data.topRatedWork.nota)} / 5`;
    ctx.font = '700 30px "Sora", system-ui, sans-serif';
    const noteW = ctx.measureText(noteLabel).width + 44;
    drawRoundedRect(ctx, textX, cursorY + cardH - 96, noteW, 56, 28);
    ctx.fillStyle = '#2F7D5B';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(noteLabel, textX + 22, cursorY + cardH - 58);

    cursorY += cardH + 40;
  }

  // 5. Destaques em grade 2 colunas (Tipo favorito + métricas reais)
  const metricCards: { label: string; value: string }[] = [];
  if (data.topType) {
    metricCards.push({
      label: 'TIPO FAVORITO',
      value: data.topType.labelPlural,
    });
  }
  for (const h of data.volumeStats.highlights) {
    metricCards.push({
      label: h.label.toUpperCase(),
      value: h.valueText,
    });
  }

  const visibleCards = metricCards.slice(0, 4);
  if (visibleCards.length > 0) {
    const gap = 28;
    const colW = (CARD_WIDTH - padX * 2 - gap) / 2;
    const rowH = 176;

    visibleCards.forEach((card, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      const x = padX + col * (colW + gap);
      const y = cursorY + row * (rowH + gap);

      drawRoundedRect(ctx, x, y, colW, rowH, 28);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(247, 245, 240, 0.16)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = 'rgba(247, 245, 240, 0.72)';
      ctx.font = '600 24px "Inter", system-ui, sans-serif';
      ctx.fillText(card.label, x + 32, y + 60, colW - 64);

      ctx.fillStyle = '#F7F5F0';
      ctx.font = '700 44px "Sora", system-ui, sans-serif';
      ctx.fillText(card.value, x + 32, y + 126, colW - 64);
    });
  }

  // 6. Rodapé editorial (@username + trilou.app)
  const footerY = CARD_HEIGHT - 120;
  ctx.strokeStyle = 'rgba(247, 245, 240, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, footerY - 56);
  ctx.lineTo(CARD_WIDTH - padX, footerY - 56);
  ctx.stroke();

  ctx.fillStyle = '#F7F5F0';
  ctx.font = '600 34px "Inter", system-ui, sans-serif';
  const handle = username
    ? `@${username.replace(/^@+/, '')}`
    : 'Minha jornada cultural';
  ctx.fillText(handle, padX, footerY, 560);

  ctx.fillStyle = '#F2B53A';
  ctx.font = '700 34px "Sora", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('trilou.app', CARD_WIDTH - padX, footerY);
  ctx.textAlign = 'left';

  return { canvas, drawnCover };
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise<Blob | null>((resolve, reject) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Gera um Card Stories 9:16 (1080x1920 PNG) 100% client-side via HTML5 Canvas.
 * Protegido contra canvas contaminado por CORS: se `toBlob` falhar após desenhar
 * a capa externa, regera automaticamente usando o placeholder editorial seguro.
 */
export async function generateRewindStoryPngBlob(
  data: RewindData,
  username?: string | null
): Promise<Blob | null> {
  const firstAttempt = await renderRewindCanvas(data, username, true);
  if (!firstAttempt) return null;

  try {
    const blob = await canvasToPngBlob(firstAttempt.canvas);
    if (blob) return blob;
  } catch {
    // Possível SecurityError (tainted canvas) quando drawnCover === true
  }

  if (!firstAttempt.drawnCover) {
    return null;
  }

  const safeAttempt = await renderRewindCanvas(data, username, false);
  if (!safeAttempt) return null;

  try {
    return await canvasToPngBlob(safeAttempt.canvas);
  } catch {
    return null;
  }
}

export function downloadBlobAsPng(
  blob: Blob,
  fileName: string
): { ok: boolean; fileName?: string; error?: string } {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return {
      ok: false,
      error: 'O download da imagem está disponível na versão web.',
    };
  }

  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return { ok: true, fileName };
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

export async function downloadRewindStoryPng(
  data: RewindData,
  username?: string | null
): Promise<{ ok: boolean; fileName?: string; error?: string }> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return {
      ok: false,
      error: 'O download da imagem está disponível na versão web.',
    };
  }

  const blob = await generateRewindStoryPngBlob(data, username);
  if (!blob) {
    return {
      ok: false,
      error: 'Não foi possível gerar a imagem do card agora.',
    };
  }

  return downloadBlobAsPng(blob, buildRewindCardFilename(data));
}
