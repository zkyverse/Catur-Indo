import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, Check, Trash2, Upload, X } from 'lucide-react';
import {
  AVATAR_PRESETS,
  compressAvatarFileToDataUrl,
} from '../game/avatarHelper';
import { getRankForTrophies } from '../game/rankSystem';
import type { PlayerProfileData } from '../game/types';
import { PlayerAvatar } from './RankBadge';

interface ProfilePhotoModalProps {
  isOpen: boolean;
  profile: PlayerProfileData;
  onSaveProfile: (updates: {
    displayName?: string;
    photoUrl?: string;
  }) => Promise<void> | void;
  onClose: () => void;
}

export function ProfilePhotoModal({
  isOpen,
  profile,
  onSaveProfile,
  onClose,
}: ProfilePhotoModalProps) {
  const rank = getRankForTrophies(profile.trophies);
  const [draftName, setDraftName] = useState(profile.displayName);
  const [draftPhoto, setDraftPhoto] = useState(profile.photoUrl || '');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const dataUrl = await compressAvatarFileToDataUrl(file);
      setDraftPhoto(dataUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memproses foto profil.',
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedName = draftName.trim().slice(0, 24);
    if (cleanedName.length < 2) {
      setErrorMsg('Nickname minimal 2 karakter.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      await onSaveProfile({
        displayName: cleanedName,
        photoUrl: draftPhoto,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan profil.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(6, 9, 15, 0.84)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Ubah Foto Profil dan Nickname"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl border border-[#f5c451]/55 p-5 sm:p-6 shadow-[0_24px_65px_rgba(0,0,0,0.9)] space-y-4"
        style={{
          background:
            'linear-gradient(155deg, rgba(21, 29, 48, 0.98) 0%, rgba(11, 16, 28, 0.99) 100%)',
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#fbbf24]" />
            <h2 className="text-lg font-bold text-[#fff8eb]">
              Profil &amp; Foto Pemain
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Profil"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#94a3b8] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Preview + Upload Action */}
        <div className="flex items-center gap-4 p-3.5 rounded-xl bg-[#0e1422] border border-white/10">
          <PlayerAvatar
            photoUrl={draftPhoto || undefined}
            rank={rank}
            size={64}
            alt="Preview Foto Profil"
          />
          <div className="flex-1 space-y-2 min-w-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#0284c7] to-[#2563eb] hover:brightness-110 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Pilih Foto Galeri</span>
              </button>
              {draftPhoto && (
                <button
                  type="button"
                  onClick={() => setDraftPhoto('')}
                  className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#2a171c] hover:bg-[#3f1d26] text-[#fda4af] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#94a3b8]">
              Otomatis dioptimalkan agar ringan di HP &amp; tampil di lawan online.
            </p>
          </div>
        </div>

        {/* Built-in Royal Presets */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]">
            Atau Pilih Emblem Eksklusif
          </div>
          <div className="grid grid-cols-6 gap-2">
            {AVATAR_PRESETS.map((preset) => {
              const active = draftPhoto === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.label}
                  onClick={() => setDraftPhoto(preset.id)}
                  className={`p-1.5 rounded-xl border flex items-center justify-center cursor-pointer transition-all ${
                    active
                      ? 'border-[#fde68a] bg-[#f59e0b]/20 scale-105'
                      : 'border-white/10 bg-[#141c2e] hover:border-[#f5c451]/50'
                  }`}
                >
                  <PlayerAvatar
                    photoUrl={preset.id}
                    rank={rank}
                    size={36}
                    alt={preset.label}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Nickname Field */}
        <div className="space-y-1">
          <label
            htmlFor="profile-nickname-input"
            className="block text-xs font-semibold text-[#cbd5e1]"
          >
            Nickname Pemain
          </label>
          <input
            id="profile-nickname-input"
            type="text"
            maxLength={24}
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#090d16] border border-[#f5c451]/40 text-sm font-semibold text-white focus:outline-none focus:border-[#fde68a]"
          />
        </div>

        {errorMsg && (
          <div className="text-xs text-[#fda4af] bg-[#4c0519] border border-[#fb7185]/40 rounded-lg px-3 py-2">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-xl bg-[#1a2234] hover:bg-[#24304a] border border-white/10 text-xs font-semibold text-[#cbd5e1] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] rounded-xl font-bold text-xs sm:text-sm text-[#11151d] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            style={{
              background:
                'linear-gradient(135deg, #fde68a 0%, #f59e0b 55%, #d97706 100%)',
            }}
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Profil'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
