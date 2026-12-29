/**
 * Firma logosunu koyu zemine (menü, çıktı bandı) hazırlar, tarayıcıda:
 * - istenirse beyaz ya da düz renk zemin saydam yapılır,
 * - istenirse logo beyaza çevrilir (koyu yazılı logolar koyu zeminde okunsun),
 * - kenardaki boşluk kırpılır (logo kutuyu doldursun).
 * Sonuç her zaman saydam zeminli PNG'dir.
 */

export type PreparedLogo = {
  blob: Blob;
  /** Önizleme adresi (URL.revokeObjectURL ile bırakılır) */
  url: string;
  width: number;
  height: number;
  /** Seçilen dosyada logonun kapladığı gerçek piksel */
  sourceWidth: number;
  sourceHeight: number;
};

export type LogoAnalysis = {
  /** Zemin düz renk mi (saydam değil): bu renk saydam yapılır */
  hasSolidBackground: boolean;
  /** Logonun kendisi koyu mu: koyu zeminde okunmaz, beyaza çevrilmeli */
  isDark: boolean;
};

type Loaded = { data: ImageData; width: number; height: number };

async function load(file: File): Promise<Loaded> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () =>
        reject(new Error("Görsel açılamadı. PNG ya da JPG dosyası seçin."));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Görsel işlenemedi.");
    context.drawImage(image, 0, 0);
    return {
      data: context.getImageData(0, 0, canvas.width, canvas.height),
      width: canvas.width,
      height: canvas.height,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

const luminance = (r: number, g: number, b: number) =>
  0.299 * r + 0.587 * g + 0.114 * b;

/** Köşelerdeki renk: hepsi opak ve birbirine yakınsa düz zemin sayılır */
function solidBackground({
  data,
  width,
  height,
}: Loaded): [number, number, number] | null {
  const points = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];
  const colors = points.map(([x, y]) => {
    const i = (y * width + x) * 4;
    return [data.data[i], data.data[i + 1], data.data[i + 2], data.data[i + 3]];
  });
  if (colors.some((color) => color[3] < 250)) return null;
  const [r, g, b] = colors[0];
  const close = colors.every(
    (color) =>
      Math.abs(color[0] - r) + Math.abs(color[1] - g) + Math.abs(color[2] - b) <
      30,
  );
  return close ? [r, g, b] : null;
}

/** Zemin rengine uzaklık (0: zemin, 1: tamamen farklı) */
function distance(
  r: number,
  g: number,
  b: number,
  bg: [number, number, number],
) {
  return Math.min(
    1,
    (Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2])) / 255,
  );
}

export async function analyzeLogo(file: File): Promise<LogoAnalysis> {
  const loaded = await load(file);
  const bg = solidBackground(loaded);
  const pixels = loaded.data.data;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const alpha = pixels[i + 3];
    if (alpha < 128) continue;
    if (bg && distance(pixels[i], pixels[i + 1], pixels[i + 2], bg) < 0.25)
      continue;
    sum += luminance(pixels[i], pixels[i + 1], pixels[i + 2]);
    count += 1;
  }
  // Logonun ortalama parlaklığı koyu zeminde (≈ #0b3f4c) okunacak kadar değilse koyu say
  return {
    hasSolidBackground: bg !== null,
    isDark: count > 0 && sum / count < 140,
  };
}

export async function prepareLogo(
  file: File,
  options: { whiten: boolean; removeBackground: boolean },
): Promise<PreparedLogo> {
  const loaded = await load(file);
  const { width, height } = loaded;
  const bg = options.removeBackground ? solidBackground(loaded) : null;
  const pixels = loaded.data.data;

  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    let alpha = pixels[i + 3];
    // Düz zemin saydam olur; kenar yumuşaklığı korunur
    if (bg)
      alpha = Math.round(alpha * Math.min(1, distance(r, g, b, bg) * 2.5));
    if (options.whiten) {
      pixels[i] = 255;
      pixels[i + 1] = 255;
      pixels[i + 2] = 255;
    }
    pixels[i + 3] = alpha;
  }

  // Kenar boşluğunu kırp
  let top = height;
  let left = width;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] > 12) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (right < 0)
    throw new Error("Görselde logo bulunamadı (tamamen boş görünüyor).");

  const full = document.createElement("canvas");
  full.width = width;
  full.height = height;
  full.getContext("2d")!.putImageData(loaded.data, 0, 0);

  const cropWidth = right - left + 1;
  const cropHeight = bottom - top + 1;
  // Büyük logo 600×200'e küçültülür (menüde en fazla 232×60 durur). Küçük logo
  // 480×120'ye büyütülür: yoksa boyut ayarı onu kendi pikselinden öteye büyütemez.
  const shrink = Math.min(600 / cropWidth, 200 / cropHeight);
  const grow = Math.min(480 / cropWidth, 120 / cropHeight);
  const scale = shrink < 1 ? shrink : Math.max(1, grow);
  const outWidth = Math.max(1, Math.round(cropWidth * scale));
  const outHeight = Math.max(1, Math.round(cropHeight * scale));
  const out = document.createElement("canvas");
  out.width = outWidth;
  out.height = outHeight;
  const outContext = out.getContext("2d")!;
  outContext.imageSmoothingQuality = "high";
  outContext.drawImage(
    full,
    left,
    top,
    cropWidth,
    cropHeight,
    0,
    0,
    outWidth,
    outHeight,
  );

  const blob = await new Promise<Blob>((resolve, reject) =>
    out.toBlob(
      (result) =>
        result ? resolve(result) : reject(new Error("Logo hazırlanamadı.")),
      "image/png",
    ),
  );
  return {
    blob,
    url: URL.createObjectURL(blob),
    width: outWidth,
    height: outHeight,
    sourceHeight: cropHeight,
    sourceWidth: cropWidth,
  };
}