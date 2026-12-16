import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { canInstall, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (!canInstall) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => (isIOS ? setShowIOSGuide(true) : void promptInstall())}
        aria-label="Instal Aplikasi ke Layar Utama HP"
        title="Instal ke HP"
        className="min-h-[42px] px-2.5 sm:px-3 py-2 rounded-xl border border-[#34d399]/50 text-xs font-semibold text-[#6ee7b7] hover:bg-[#064e3b]/60 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        style={{ backgroundColor: 'rgba(17, 21, 29, 0.92)' }}
      >
        <Download className="w-4 h-4 text-[#34d399]" />
        <span className="hidden sm:inline">Instal App</span>
        <span className="sm:hidden">Instal</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(8, 10, 15, 0.82)' }}
          role="dialog"
          aria-modal="true"
          aria-label="Panduan Instal Aplikasi iPhone iPad"
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#d4a652]/45 p-5 shadow-2xl space-y-4"
            style={{ backgroundColor: '#131822' }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#34d399]" />
                <h3 className="text-base font-bold text-[#f8f1e4]">
                  Instal Catur 3D ke HP
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Tutup Panduan Instal"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#94a3b8] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-3 rounded-xl bg-[#1a2230] border border-white/10 p-3">
              <img
                src="/pwa-192x192.png"
                alt="Ikon Catur Nusantara 3D"
                className="w-12 h-12 rounded-xl border border-[#d4a652]/40 shrink-0"
              />
              <div className="text-xs text-[#cbd5e1]">
                <div className="font-bold text-white">Catur Nusantara 3D</div>
                <div className="text-[#94a3b8]">Main layar penuh tanpa browser</div>
              </div>
            </div>

            <ol className="space-y-2 text-xs text-[#cbd5e1] leading-relaxed list-decimal list-inside">
              <li>
                Ketuk ikon <strong className="text-white inline-flex items-center gap-1">Bagikan <Share className="w-3.5 h-3.5 inline text-[#38bdf8]" /></strong> di bar bawah Safari.
              </li>
              <li>
                Gulir lalu pilih <strong className="text-[#f5c451]">Tambahkan ke Layar Utama (Add to Home Screen)</strong>.
              </li>
              <li>
                Ketuk <strong className="text-white">Tambah</strong> untuk memasang logo aplikasi.
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#d4a652] text-[#11151d] font-bold text-xs cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
