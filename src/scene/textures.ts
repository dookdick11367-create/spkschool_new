import * as THREE from 'three';

function applyTextureDefaults(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawRoundedTrack(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  straightHalf: number,
  radius: number,
  fillStyle: string,
  strokeStyle?: string,
  lineWidth = 4
) {
  ctx.beginPath();
  ctx.moveTo(cx - straightHalf, cy - radius);
  ctx.lineTo(cx + straightHalf, cy - radius);
  ctx.arc(cx + straightHalf, cy, radius, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(cx - straightHalf, cy + radius);
  ctx.arc(cx - straightHalf, cy, radius, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

export function createStadiumTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Base surrounding lawn
  ctx.fillStyle = '#6ec254';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cx = canvas.width / 2;
  const cy = canvas.height / 2;

  // Outer bright blue track border
  drawRoundedTrack(ctx, cx, cy, 430, 445, '#2998e4', '#ffffff', 6);
  // Inner terracotta running track
  drawRoundedTrack(ctx, cx, cy, 430, 382, '#dc6843', '#ffffff', 5);

  // White lane lines inside terracotta track
  for (let i = 1; i <= 4; i++) {
    ctx.beginPath();
    const r = 382 - i * 16;
    ctx.moveTo(cx - 430, cy - r);
    ctx.lineTo(cx + 430, cy - r);
    ctx.arc(cx + 430, cy, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(cx - 430, cy + r);
    ctx.arc(cx - 430, cy, r, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Green field oval apron
  drawRoundedTrack(ctx, cx, cy, 430, 295, '#47b849', '#ffffff', 6);

  // Striped mowed football grass pattern
  const pitchX = cx - 440;
  const pitchY = cy - 235;
  const pitchW = 880;
  const pitchH = 470;
  const stripeCount = 12;
  const stripeW = pitchW / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#4ec24f' : '#3fb042';
    ctx.fillRect(pitchX + i * stripeW, pitchY, stripeW, pitchH);
  }

  // Crisp white pitch lines
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(pitchX, pitchY, pitchW, pitchH);

  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(cx, pitchY);
  ctx.lineTo(cx, pitchY + pitchH);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Left & Right penalty areas
  ctx.strokeRect(pitchX, cy - 135, 130, 270);
  ctx.strokeRect(pitchX, cy - 68, 52, 136);

  ctx.strokeRect(pitchX + pitchW - 130, cy - 135, 130, 270);
  ctx.strokeRect(pitchX + pitchW - 52, cy - 68, 52, 136);

  return applyTextureDefaults(canvas, maxAnisotropy);
}

export function createSchoolSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Royal blue background gradient
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, '#1e3a8a');
  grad.addColorStop(1, '#172554');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Gold double border
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  // School crest badge on left
  ctx.beginPath();
  ctx.arc(110, 128, 54, 0, Math.PI * 2);
  ctx.fillStyle = '#fbbf24';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(110, 128, 45, 0, Math.PI * 2);
  ctx.fillStyle = '#1e3a8a';
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 34px "Kanit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ส.ค.', 110, 130);

  // Main School Name
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 64px "Kanit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('โรงเรียนสารคามพิทยาคม', 555, 114);

  // Subtitle
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '600 28px "Sarabun", sans-serif';
  ctx.fillText('SARAKHAMPITTAYAKHOM SCHOOL  •  จังหวัดมหาสารคาม', 555, 182);

  return applyTextureDefaults(canvas, maxAnisotropy);
}

export function createRoadSignTexture(
  roadName: string,
  subtitle: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f3c78';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px "Kanit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(roadName, canvas.width / 2, 68);

  ctx.fillStyle = '#bae6fd';
  ctx.font = '600 24px "Sarabun", sans-serif';
  ctx.fillText(subtitle, canvas.width / 2, 118);

  return applyTextureDefaults(canvas, maxAnisotropy);
}

export function createGateBannerTexture(
  text: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px "Kanit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);

  return applyTextureDefaults(canvas, maxAnisotropy);
}

export function createClockFaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    const x1 = 128 + Math.cos(angle) * 90;
    const y1 = 128 + Math.sin(angle) * 90;
    const x2 = 128 + Math.cos(angle) * 106;
    const y2 = 128 + Math.sin(angle) * 106;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = i % 3 === 0 ? 7 : 4;
    ctx.strokeStyle = '#334155';
    ctx.stroke();
  }

  // Hands (10:10)
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(84, 96);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(176, 74);
  ctx.stroke();

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(128, 128, 9, 0, Math.PI * 2);
  ctx.fill();

  return applyTextureDefaults(canvas, maxAnisotropy);
}

export function createThaiFlagTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 168;
  const ctx = canvas.getContext('2d')!;

  // 6 units total height: 1 red, 1 white, 2 navy, 1 white, 1 red
  const u = canvas.height / 6;
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, canvas.width, u);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, u, canvas.width, u);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, u * 2, canvas.width, u * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, u * 4, canvas.width, u);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, u * 5, canvas.width, u);

  return applyTextureDefaults(canvas, maxAnisotropy);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.16)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
