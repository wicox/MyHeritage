import React, { useRef, useState } from 'react';
import { Download, Image as ImageIcon, SlidersHorizontal, Upload } from 'lucide-react';
import { HERITAGE_IMAGES } from '../data/assets';

interface SamplePhoto {
  id: string;
  label: string;
  year: string;
  url: string;
}

const SAMPLE_PHOTOS: SamplePhoto[] = [
  {
    id: 'couple',
    label: 'Portret ślubny — Warszawa',
    year: '1926',
    url: HERITAGE_IMAGES.vintageCouple,
  },
  {
    id: 'man',
    label: 'Portret dziadka Stanisława',
    year: '1935',
    url: HERITAGE_IMAGES.ancestorMan,
  },
  {
    id: 'desk',
    label: 'Archiwum rodzinne i księgi',
    year: '1898',
    url: HERITAGE_IMAGES.parishDesk,
  },
];

export const PhotoStudio: React.FC = () => {
  const [activePhotoUrl, setActivePhotoUrl] = useState<string>(SAMPLE_PHOTOS[0].url);
  const [activeTitle, setActiveTitle] = useState<string>(SAMPLE_PHOTOS[0].label);
  const [colorize, setColorize] = useState(true);
  const [enhanceSharpness, setEnhanceSharpness] = useState(true);
  const [repairContrast, setRepairContrast] = useState(true);
  const [sliderPos, setSliderPos] = useState(52);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const restoredFilter = [
    colorize ? 'sepia(0.08) saturate(1.55) hue-rotate(-6deg)' : 'grayscale(1)',
    enhanceSharpness ? 'contrast(1.16) brightness(1.04)' : '',
    repairContrast ? 'drop-shadow(0 0 0 transparent)' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const handleUploadPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setActivePhotoUrl(reader.result);
        setActiveTitle(file.name);
      }
    };
    reader.readAsDataURL(file);
    e.currentTarget.value = '';
  };

  const handleDownloadRestored = () => {
    const img = imgRef.current;
    if (!img) return;
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 1000;
    canvas.height = img.naturalHeight || 1000;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.filter = restoredFilter || 'none';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `odnowione-zdjecie-${Date.now()}.jpg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      'image/jpeg',
      0.92
    );
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Controls */}
        <div className="space-y-6 rounded-2xl border border-[#E5DFD6] bg-white p-6 lg:col-span-4">
          <div>
            <p className="text-xs font-medium text-[#E9642A]">Studio Fotografii MyHeritage PL</p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-[#241D23]">
              Koloryzacja InColor i wyostrzanie zdjęć
            </h2>
            <p className="mt-2 text-sm text-[#5C535A]">
              Wybierz zdjęcie z archiwum lub prześlij własną starą fotografię z dysku, aby zobaczyć
              efekt renowacji na suwaku Przed / Po.
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[#5C535A]">Wybierz zdjęcie archiwalne</p>
            {SAMPLE_PHOTOS.map((sample) => (
              <button
                key={sample.id}
                onClick={() => {
                  setActivePhotoUrl(sample.url);
                  setActiveTitle(sample.label);
                }}
                className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                  activePhotoUrl === sample.url
                    ? 'border-[#E9642A] bg-[#FDF4EF]'
                    : 'border-[#E5DFD6] bg-[#FAF8F5] hover:border-[#C9BFAF]'
                }`}
              >
                <img
                  src={sample.url}
                  alt={sample.label}
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#241D23]">{sample.label}</p>
                  <p className="text-[11px] text-[#5C535A] tabular-nums">Rok {sample.year}</p>
                </div>
              </button>
            ))}

            <label className="mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#C9BFAF] bg-[#FAF8F5] px-4 py-3 text-xs font-semibold text-[#241D23] hover:border-[#E9642A]">
              <Upload className="h-4 w-4 text-[#E9642A]" />
              <span>Wgraj własne zdjęcie (JPG / PNG)</span>
              <input type="file" accept="image/*" className="hidden" onChange={handleUploadPhoto} />
            </label>
          </div>

          {/* Toggles */}
          <div className="space-y-2.5 border-t border-[#ECE6DD] pt-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-[#5C535A]">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filtry renowacji obrazu</span>
            </p>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5DFD6] px-3 py-2.5 text-sm">
              <span className="font-medium text-[#241D23]">Koloryzacja (InColor)</span>
              <input
                type="checkbox"
                checked={colorize}
                onChange={(e) => setColorize(e.target.checked)}
                className="h-4 w-4 accent-[#E9642A]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5DFD6] px-3 py-2.5 text-sm">
              <span className="font-medium text-[#241D23]">Wyostrzenie twarzy (Enhancer)</span>
              <input
                type="checkbox"
                checked={enhanceSharpness}
                onChange={(e) => setEnhanceSharpness(e.target.checked)}
                className="h-4 w-4 accent-[#E9642A]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E5DFD6] px-3 py-2.5 text-sm">
              <span className="font-medium text-[#241D23]">Korekcja tonalna i rys</span>
              <input
                type="checkbox"
                checked={repairContrast}
                onChange={(e) => setRepairContrast(e.target.checked)}
                className="h-4 w-4 accent-[#E9642A]"
              />
            </label>
          </div>

          <button
            onClick={handleDownloadRestored}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#E9642A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#D3541D]"
          >
            <Download className="h-4 w-4" />
            <span>Pobierz odrestaurowane zdjęcie</span>
          </button>
        </div>

        {/* Right Interactive Before / After Viewport */}
        <div className="rounded-2xl border border-[#E5DFD6] bg-white p-6 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-[#E9642A]" />
              <span className="text-sm font-semibold text-[#241D23]">{activeTitle}</span>
            </div>
            <span className="text-xs text-[#5C535A] tabular-nums">
              Porównanie: {sliderPos}% po renowacji
            </span>
          </div>

          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#E5DFD6] bg-[#1E191D]">
            {/* Original Layer (Right / Full Base) */}
            <img
              ref={imgRef}
              src={activePhotoUrl}
              alt="Oryginalne zdjęcie archiwalne"
              referrerPolicy="no-referrer"
              style={{ filter: 'grayscale(1) contrast(0.95)' }}
              className="absolute inset-0 h-full w-full object-contain"
            />

            {/* Restored Layer (Left Clipped) */}
            <div
              style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
              className="absolute inset-0"
            >
              <img
                src={activePhotoUrl}
                alt="Odrestaurowane zdjęcie po koloryzacji"
                referrerPolicy="no-referrer"
                style={{ filter: restoredFilter }}
                className="h-full w-full object-contain"
              />
            </div>

            {/* Divider Line */}
            <div
              style={{ left: `${sliderPos}%` }}
              className="pointer-events-none absolute bottom-0 top-0 w-0.5 bg-white shadow"
            />

            <span className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/65 px-2.5 py-1 text-xs font-medium text-white">
              Po renowacji
            </span>
            <span className="pointer-events-none absolute right-3 top-3 rounded-md bg-black/65 px-2.5 py-1 text-xs font-medium text-white">
              Oryginał
            </span>
          </div>

          <div className="mt-4 flex items-center gap-4">
            <span className="text-xs font-medium text-[#5C535A] whitespace-nowrap">
              Suwak Przed / Po
            </span>
            <input
              type="range"
              min={5}
              max={95}
              value={sliderPos}
              onChange={(e) => setSliderPos(Number(e.target.value))}
              aria-label="Porównanie przed i po renowacji"
              className="w-full accent-[#E9642A]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
