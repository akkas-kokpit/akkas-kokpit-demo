"use client";

/**
 * İmza görseli ve firma logosu kırpma penceresi. Görsel seçilince açılır: kişi çerçevenin
 * şeklini seçer, görseli sürükleyip yakınlaştırarak istediği kısmı çerçeveye
 * alır. "Kırpmadan yükle" görselin tamamını gönderir (gerekirse imzaya
 * otomatik sığdırılır: lib/signature-settings.ts).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, X, ZoomIn, ZoomOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { SignatureImageKind } from "@/lib/signature-settings";
import { cn } from "@/lib/utils";

/** Ekrandaki kırpma alanının genişliği (px) */
const VIEW_WIDTH = 480;
const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

/** Çerçeve şekilleri (en / boy) */
const SHAPES: Record<SignatureImageKind, { label: string; ratio: number }[]> = {
    logo: [
        { label: "Kare", ratio: 1 },
        { label: "Yatay", ratio: 3 / 2 },
        { label: "Geniş", ratio: 2 },
    ],
    brands: [
        { label: "4 : 1", ratio: 4 },
        { label: "8 : 1", ratio: 8 },
        { label: "16 : 1", ratio: 16 },
    ],
    slogan: [
        { label: "4 : 1", ratio: 4 },
        { label: "8 : 1", ratio: 8 },
        { label: "16 : 1", ratio: 16 },
    ],
};

/** "Orijinal" çerçeve: görselin kendi oranı; bu orandan daha yüksek görsellerde sunulmaz */
const MIN_ORIGINAL_RATIO: Record<SignatureImageKind, number> = { logo: 1, brands: 4, slogan: 4 };

/** Kırpılan görselin en fazla genişliği (px); mailde keskin görünmesi için imzanın iki katı */
const OUTPUT_MAX_WIDTH: Record<SignatureImageKind, number> = { logo: 600, brands: 1280, slogan: 1280 };

type Offset = { x: number; y: number };

export function SignatureImageCropDialog({
    kind,
    title,
    file,
    onCancel,
    onUpload,
    shapes: customShapes,
    cropLabel = "Kırp ve yükle",
    allowUncropped = true,
}: {
    kind: SignatureImageKind;
    /** Pencere başlığında görünen alan adı (ör. "Geniş görsel 1") */
    title: string;
    file: File;
    onCancel: () => void;
    /** Kırpılmış ya da olduğu gibi bırakılmış görsel */
    onUpload: (file: File) => void;
    /** İmza çerçeveleri yerine kullanılacak çerçeveler (firma logosu) */
    shapes?: { label: string; ratio: number }[];
    cropLabel?: string;
    /** "Kırpmadan yükle" düğmesi */
    allowUncropped?: boolean;
}) {
    const [image, setImage] = useState<{ element: HTMLImageElement; url: string } | null>(null);
    /** Seçilen çerçeve; null = görselin kendi oranı (uygunsa) */
    const [chosenRatio, setChosenRatio] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [zoom, setZoom] = useState(1);
    const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
    const [preparing, setPreparing] = useState(false);
    const drag = useRef<{ x: number; y: number; start: Offset } | null>(null);
    const areaRef = useRef<HTMLDivElement>(null);

    // Seçilen dosyayı aç
    useEffect(() => {
        let cancelled = false;
        const url = URL.createObjectURL(file);
        const element = new Image();
        element.onload = () => {
            if (!cancelled) setImage({ element, url });
        };
        element.onerror = () => {
            if (!cancelled) setError("Bu dosya açılamadı. Görseli PNG ya da JPG olarak kaydedip tekrar deneyin.");
        };
        element.src = url;
        return () => {
            cancelled = true;
            URL.revokeObjectURL(url);
        };
    }, [file]);

    // Görsel imzaya uygun orandaysa "Orijinal" çerçeve sunulur ve ilk o seçili gelir
    const naturalRatio = image ? image.element.naturalWidth / image.element.naturalHeight : null;
    const originalRatio = naturalRatio && naturalRatio >= MIN_ORIGINAL_RATIO[kind] ? naturalRatio : null;
    const baseShapes = customShapes ?? SHAPES[kind];
    const shapes = originalRatio ? [{ label: "Orijinal", ratio: originalRatio }, ...baseShapes] : baseShapes;
    const ratio = chosenRatio ?? shapes[0]!.ratio;

    const viewHeight = Math.max(16, Math.round(VIEW_WIDTH / ratio));
    const srcWidth = image?.element.naturalWidth ?? VIEW_WIDTH;
    const srcHeight = image?.element.naturalHeight ?? viewHeight;
    // Görsel çerçeveyi her zaman tamamen doldurur
    const baseScale = Math.max(VIEW_WIDTH / srcWidth, viewHeight / srcHeight);
    const scale = baseScale * zoom;
    const width = srcWidth * scale;
    const height = srcHeight * scale;

    const clamp = useCallback(
        (next: Offset, w: number, h: number): Offset => {
            const maxX = Math.max(0, (w - VIEW_WIDTH) / 2);
            const maxY = Math.max(0, (h - viewHeight) / 2);
            return {
                x: Math.min(maxX, Math.max(-maxX, next.x)),
                y: Math.min(maxY, Math.max(-maxY, next.y)),
            };
        },
        [viewHeight],
    );

    const changeZoom = useCallback(
        (next: number) => {
            const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
            setZoom(z);
            setOffset((o) => clamp(o, srcWidth * baseScale * z, srcHeight * baseScale * z));
        },
        [baseScale, srcWidth, srcHeight, clamp],
    );

    function chooseShape(next: number) {
        setChosenRatio(next);
        setZoom(1);
        setOffset({ x: 0, y: 0 });
    }

    // Tekerlekle yakınlaştırma (sayfa kaymasın diye passive: false)
    useEffect(() => {
        const el = areaRef.current;
        if (!el) return;
        function onWheel(event: WheelEvent) {
            event.preventDefault();
            changeZoom(zoom + (event.deltaY < 0 ? 0.2 : -0.2));
        }
        el.addEventListener("wheel", onWheel, { passive: false });
        return () => el.removeEventListener("wheel", onWheel);
    }, [zoom, changeZoom]);

    // Esc ile kapanır, arkadaki sayfa kaymaz
    useEffect(() => {
        function onKey(event: KeyboardEvent) {
            if (event.key === "Escape") onCancel();
        }
        window.addEventListener("keydown", onKey);
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            window.removeEventListener("keydown", onKey);
            document.body.style.overflow = previous;
        };
    }, [onCancel]);

    function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, start: offset };
    }

    function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
        if (!drag.current) return;
        const { x, y, start } = drag.current;
        setOffset(clamp({ x: start.x + event.clientX - x, y: start.y + event.clientY - y }, width, height));
    }

    function onPointerUp() {
        drag.current = null;
    }

    const left = VIEW_WIDTH / 2 - width / 2 + offset.x;
    const top = viewHeight / 2 - height / 2 + offset.y;
    // Çerçevedeki kısmın gerçek boyutu ve gönderilecek boyut
    const cropWidth = VIEW_WIDTH / scale;
    const outputWidth = Math.max(1, Math.round(Math.min(OUTPUT_MAX_WIDTH[kind], cropWidth)));
    const outputHeight = Math.max(1, Math.round(outputWidth / ratio));

    function cropAndUpload() {
        if (!image) return;
        setPreparing(true);
        const canvas = document.createElement("canvas");
        canvas.width = outputWidth;
        canvas.height = outputHeight;
        const context = canvas.getContext("2d");
        if (!context) {
            setPreparing(false);
            setError("Görsel hazırlanamadı, tekrar deneyin.");
            return;
        }

        const isPng = file.type === "image/png";
        if (!isPng) {
            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, outputWidth, outputHeight);
        }
        context.imageSmoothingQuality = "high";
        context.drawImage(
            image.element,
            -left / scale,
            -top / scale,
            VIEW_WIDTH / scale,
            viewHeight / scale,
            0,
            0,
            outputWidth,
            outputHeight,
        );

        const type = isPng ? "image/png" : "image/jpeg";
        canvas.toBlob(
            (blob) => {
                setPreparing(false);
                if (!blob) {
                    setError("Görsel hazırlanamadı, tekrar deneyin.");
                    return;
                }
                const name = file.name.replace(/\.[^.]+$/, "") + (isPng ? ".png" : ".jpg");
                onUpload(new File([blob], name, { type }));
            },
            type,
            0.92,
        );
    }

    return createPortal(
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <button
                type="button"
                aria-label="Kapat"
                onClick={onCancel}
                className="absolute inset-0 bg-black/50 animate-in fade-in"
            />
            <div
                role="dialog"
                aria-modal="true"
                aria-label={`${title}: kırp`}
                className="relative flex max-h-[calc(100dvh-32px)] w-full max-w-[540px] flex-col gap-4 overflow-y-auto rounded-2xl border border-border bg-popover p-5 text-popover-foreground shadow-2xl animate-in fade-in zoom-in-95"
            >
                <div className="flex items-center justify-between gap-3">
                    <h2 className="text-base font-semibold">{title}: kırp</h2>
                    <button
                        type="button"
                        onClick={onCancel}
                        aria-label="Kapat"
                        className="-mr-1 rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    >
                        <X className="size-4" aria-hidden />
                    </button>
                </div>

                {error ? (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                ) : (
                    <>
                        {/* Çerçeve şekli */}
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[12px] font-medium text-muted-foreground">Çerçeve:</span>
                            {shapes.map((shape) => (
                                <button
                                    key={shape.label}
                                    type="button"
                                    onClick={() => chooseShape(shape.ratio)}
                                    aria-pressed={ratio === shape.ratio}
                                    className={cn(
                                        "h-7 rounded-md border px-2.5 text-[12px] font-medium transition-colors",
                                        ratio === shape.ratio
                                            ? "border-primary bg-primary text-primary-foreground"
                                            : "border-border hover:bg-secondary",
                                    )}
                                >
                                    {shape.label}
                                </button>
                            ))}
                        </div>

                        {/* Kırpma alanı */}
                        <div className="overflow-x-auto">
                            <div
                                ref={areaRef}
                                onPointerDown={onPointerDown}
                                onPointerMove={onPointerMove}
                                onPointerUp={onPointerUp}
                                onPointerCancel={onPointerUp}
                                style={{ width: VIEW_WIDTH, height: viewHeight }}
                                className="relative mx-auto cursor-grab touch-none select-none overflow-hidden rounded-md bg-[repeating-conic-gradient(#e5e5e5_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px] ring-2 ring-primary active:cursor-grabbing"
                            >
                                {image ? (
                                    // eslint-disable-next-line @next/next/no-img-element -- yerel önizleme
                                    <img
                                        src={image.url}
                                        alt=""
                                        draggable={false}
                                        style={{ width, height, left, top }}
                                        className="pointer-events-none absolute max-w-none"
                                    />
                                ) : (
                                    <div className="flex size-full items-center justify-center text-muted-foreground">
                                        <Loader2 className="size-5 animate-spin" aria-hidden />
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Yakınlaştırma */}
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                aria-label="Uzaklaştır"
                                onClick={() => changeZoom(zoom - 0.25)}
                                disabled={!image || zoom <= MIN_ZOOM}
                                className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-40"
                            >
                                <ZoomOut className="size-4" aria-hidden />
                            </button>
                            <input
                                type="range"
                                aria-label="Yakınlaştır"
                                min={MIN_ZOOM}
                                max={MAX_ZOOM}
                                step={0.01}
                                value={zoom}
                                onChange={(e) => changeZoom(Number(e.target.value))}
                                disabled={!image}
                                className="min-w-0 flex-1 accent-[var(--primary)]"
                            />
                            <button
                                type="button"
                                aria-label="Yakınlaştır"
                                onClick={() => changeZoom(zoom + 0.25)}
                                disabled={!image || zoom >= MAX_ZOOM}
                                className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-40"
                            >
                                <ZoomIn className="size-4" aria-hidden />
                            </button>
                        </div>

                        <p className="text-[12px] text-muted-foreground">
                            Görseli sürükleyip yakınlaştırarak istediğiniz kısmı çerçeveye alın.
                            {image && ` Sonuç: ${outputWidth} × ${outputHeight} piksel.`}
                        </p>
                    </>
                )}

                <div className="flex flex-wrap justify-end gap-2">
                    <Button type="button" variant="outline" onClick={onCancel} className="h-9">
                        Vazgeç
                    </Button>
                    {!error && allowUncropped && (
                        <Button type="button" variant="outline" onClick={() => onUpload(file)} disabled={!image} className="h-9">
                            Kırpmadan yükle
                        </Button>
                    )}
                    {!error && (
                        <Button type="button" onClick={cropAndUpload} disabled={!image || preparing} className="h-9 gap-2">
                            {preparing && <Loader2 className="size-4 animate-spin" aria-hidden />}
                            {cropLabel}
                        </Button>
                    )}
                </div>
            </div>
        </div>,
        document.body,
    );
}