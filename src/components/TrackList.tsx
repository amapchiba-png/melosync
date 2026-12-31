import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Cloud,
  GripVertical,
  HardDrive,
  ListPlus,
  Music2,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Playlist, Track } from '../types';
import { ART_GRADIENTS, formatBytes, formatTime } from '../utils/format';

interface TrackListProps {
  tracks: Track[];
  allPlaylists: Playlist[];
  activePlaylist: Playlist | null;
  currentTrackId: string | null;
  isPlaying: boolean;
  onPlayTrack: (trackId: string) => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onAddTrackToPlaylist: (trackId: string, playlistId: string) => void;
  onRemoveTrackFromPlaylist: (trackId: string, playlistId: string) => void;
  onDeleteTrack: (trackId: string) => void;
  onReorderPlaylist: (playlistId: string, fromIndex: number, toIndex: number) => void;
  onCreatePlaylistForTrack: (trackId: string) => void;
}

export function TrackList({
  tracks,
  allPlaylists,
  activePlaylist,
  currentTrackId,
  isPlaying,
  onPlayTrack,
  onUploadFiles,
  onAddTrackToPlaylist,
  onRemoveTrackFromPlaylist,
  onDeleteTrack,
  onReorderPlaylist,
  onCreatePlaylistForTrack,
}: TrackListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [dragTrackIndex, setDragTrackIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [openMenuTrackId, setOpenMenuTrackId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canReorder = Boolean(activePlaylist) && searchQuery.trim() === '';

  const filteredTracks = searchQuery.trim()
    ? tracks.filter((t) => {
        const q = searchQuery.toLowerCase();
        return (
          t.title.toLowerCase().includes(q) ||
          t.artist.toLowerCase().includes(q) ||
          t.album.toLowerCase().includes(q)
        );
      })
    : tracks;

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (dragTrackIndex !== null) return; // Internal track reorder, not file drop
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  const handleTrackDragStart = (index: number, e: React.DragEvent) => {
    setDragTrackIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleTrackDrop = (targetIndex: number, e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (activePlaylist && dragTrackIndex !== null && dragTrackIndex !== targetIndex) {
      onReorderPlaylist(activePlaylist.id, dragTrackIndex, targetIndex);
    }
    setDragTrackIndex(null);
    setDragOverIndex(null);
  };

  return (
    <div
      className="relative flex-1 overflow-y-auto px-4 pb-36 pt-4 sm:px-6 lg:px-8"
      onDragOver={(e) => {
        e.preventDefault();
        if (dragTrackIndex === null && e.dataTransfer.types.includes('Files')) {
          setIsDraggingFile(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFile(false);
      }}
      onDrop={handleFileDrop}
    >
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,video/mpeg,video/mp4,.mp3,.mpeg,.mpg,.mpga,.mp2,.mp4,.wav,.m4a,.aac,.ogg,.flac,.webm"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            onUploadFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />

      {/* Drag & Drop File Overlay */}
      {isDraggingFile && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-indigo-950/75 backdrop-blur-sm">
          <div className="rounded-3xl border-2 border-dashed border-indigo-400 bg-[#121626]/90 px-10 py-12 text-center shadow-2xl">
            <Upload className="mx-auto mb-3 h-12 w-12 text-indigo-400" />
            <p className="text-lg font-bold text-white">ここに音楽ファイルをドロップ</p>
            <p className="mt-1 text-sm text-slate-400">
              MP3 / MPEG / WAV / M4A / OGG / FLAC に対応
            </p>
          </div>
        </div>
      )}

      {/* Toolbar: Search + Add Music */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="曲名・アーティストで検索..."
            className="w-full rounded-xl bg-white/[0.05] py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 ring-1 ring-white/[0.08] transition-all focus:bg-white/[0.07] focus:outline-none focus:ring-indigo-500/60"
          />
        </div>

        <button
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all hover:bg-indigo-400 active:scale-[0.98]"
        >
          <Upload className="h-4 w-4" />
          音楽ファイルを追加
        </button>
      </div>

      {/* Reorder hint when inside a playlist */}
      {canReorder && tracks.length > 1 && (
        <p className="mb-3 text-xs text-slate-500">
          ヒント: ドラッグ＆ドロップ、または上下ボタンで曲順を自由に並び替えできます。
        </p>
      )}

      {/* Empty State */}
      {tracks.length === 0 ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="group mt-6 cursor-pointer rounded-3xl border-2 border-dashed border-white/[0.09] bg-white/[0.02] px-6 py-16 text-center transition-all hover:border-indigo-500/50 hover:bg-indigo-500/[0.04]"
        >
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400 transition-transform group-hover:scale-105">
            <Music2 className="h-8 w-8" />
          </div>
          <h3 className="text-base font-semibold text-white">
            {activePlaylist
              ? `「${activePlaylist.name}」にまだ曲がありません`
              : '音楽ファイルをアップロードして始めましょう'}
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
            クリックしてファイルを選択するか、MP3 / MPEG / M4A / WAV / FLAC ファイルをここにドラッグ＆ドロップしてください。
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-xl bg-white/[0.07] px-4 py-2 text-xs font-medium text-slate-200 group-hover:bg-indigo-500 group-hover:text-white">
            <Plus className="h-4 w-4" />
            ファイルを選択
          </div>
        </div>
      ) : filteredTracks.length === 0 ? (
        <div className="py-16 text-center text-sm text-slate-400">
          「{searchQuery}」に一致する曲が見つかりませんでした。
        </div>
      ) : (
        <div className="space-y-1.5">
          {filteredTracks.map((track, idx) => {
            const isCurrent = track.id === currentTrackId;
            const grad = ART_GRADIENTS[track.accentIndex % ART_GRADIENTS.length];
            const isMenuOpen = openMenuTrackId === track.id;

            return (
              <div
                key={`${track.id}-${idx}`}
                draggable={canReorder}
                onDragStart={(e) => canReorder && handleTrackDragStart(idx, e)}
                onDragOver={(e) => {
                  if (!canReorder) return;
                  e.preventDefault();
                  setDragOverIndex(idx);
                }}
                onDragLeave={() => setDragOverIndex(null)}
                onDrop={(e) => canReorder && handleTrackDrop(idx, e)}
                onDragEnd={() => {
                  setDragTrackIndex(null);
                  setDragOverIndex(null);
                }}
                className={`group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-all ${
                  isCurrent
                    ? 'bg-indigo-500/15 ring-1 ring-indigo-500/35'
                    : 'bg-white/[0.02] hover:bg-white/[0.05]'
                } ${
                  dragOverIndex === idx && dragTrackIndex !== idx
                    ? 'ring-2 ring-indigo-400'
                    : ''
                }`}
              >
                {/* Drag Handle (Desktop Playlist view) */}
                {canReorder && (
                  <div
                    className="hidden cursor-grab text-slate-600 hover:text-slate-300 active:cursor-grabbing sm:block"
                    title="ドラッグして並び替え"
                  >
                    <GripVertical className="h-4 w-4" />
                  </div>
                )}

                {/* Play Button / Track Art */}
                <button
                  onClick={() => onPlayTrack(track.id)}
                  className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl shadow-sm"
                  aria-label={`${track.title}を再生`}
                >
                  <div className={`absolute inset-0 bg-gradient-to-br ${grad} opacity-90`} />
                  {isCurrent && isPlaying ? (
                    <div className="relative z-10 flex h-4 items-end gap-0.5">
                      <span className="animate-eq-1 h-full w-1 rounded-full bg-white" />
                      <span className="animate-eq-2 h-full w-1 rounded-full bg-white" />
                      <span className="animate-eq-3 h-full w-1 rounded-full bg-white" />
                    </div>
                  ) : (
                    <Play className="relative z-10 h-4 w-4 translate-x-0.5 fill-white text-white opacity-90 transition-transform group-hover:scale-110" />
                  )}
                </button>

                {/* Track Info */}
                <div
                  onClick={() => onPlayTrack(track.id)}
                  className="min-w-0 flex-1 cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <p
                      className={`truncate text-sm font-semibold ${
                        isCurrent ? 'text-indigo-300' : 'text-white'
                      }`}
                    >
                      {track.title}
                    </p>
                    {track.driveFileId || track.supabasePath ? (
                      <span
                        title="クラウドに同期済み"
                        className="inline-flex shrink-0 items-center text-emerald-400/80"
                      >
                        <Cloud className="h-3.5 w-3.5" />
                      </span>
                    ) : (
                      <span
                        title="この端末に保存中"
                        className="inline-flex shrink-0 items-center text-slate-500"
                      >
                        <HardDrive className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>
                  <p className="truncate text-xs text-slate-400">
                    {track.artist}
                    <span className="mx-1.5 text-slate-600">•</span>
                    <span className="text-slate-500">{formatBytes(track.size)}</span>
                  </p>
                </div>

                {/* Duration */}
                <span className="hidden text-xs tabular-nums text-slate-400 sm:block">
                  {formatTime(track.duration)}
                </span>

                {/* Reorder Up/Down Buttons (Great for Mobile & Quick Edit) */}
                {canReorder && activePlaylist && (
                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={() => onReorderPlaylist(activePlaylist.id, idx, idx - 1)}
                      disabled={idx === 0}
                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-25"
                      title="1つ上へ"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => onReorderPlaylist(activePlaylist.id, idx, idx + 1)}
                      disabled={idx === tracks.length - 1}
                      className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-25"
                      title="1つ下へ"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {/* Add to Playlist Menu */}
                <div className="relative">
                  <button
                    onClick={() => setOpenMenuTrackId(isMenuOpen ? null : track.id)}
                    className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
                    title="プレイリストに追加"
                  >
                    <ListPlus className="h-4 w-4" />
                  </button>

                  {isMenuOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setOpenMenuTrackId(null)}
                      />
                      <div className="absolute right-0 top-10 z-30 w-56 rounded-2xl border border-white/10 bg-[#171b2b] p-1.5 shadow-2xl">
                        <p className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-400">
                          プレイリストに追加
                        </p>
                        {allPlaylists.map((pl) => {
                          const exists = pl.trackIds.includes(track.id);
                          return (
                            <button
                              key={pl.id}
                              onClick={() => {
                                if (exists) {
                                  onRemoveTrackFromPlaylist(track.id, pl.id);
                                } else {
                                  onAddTrackToPlaylist(track.id, pl.id);
                                }
                                setOpenMenuTrackId(null);
                              }}
                              className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs text-slate-200 transition-colors hover:bg-white/[0.08]"
                            >
                              <span className="truncate">{pl.name}</span>
                              {exists && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
                            </button>
                          );
                        })}
                        <button
                          onClick={() => {
                            setOpenMenuTrackId(null);
                            onCreatePlaylistForTrack(track.id);
                          }}
                          className="mt-1 flex w-full items-center gap-2 border-t border-white/[0.06] px-2.5 py-2 text-left text-xs font-medium text-indigo-400 hover:bg-indigo-500/10 rounded-b-xl"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          新しいプレイリストを作成
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* Remove from playlist OR Delete track */}
                <button
                  onClick={() => {
                    if (activePlaylist) {
                      onRemoveTrackFromPlaylist(track.id, activePlaylist.id);
                    } else {
                      onDeleteTrack(track.id);
                    }
                  }}
                  className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-rose-500/15 hover:text-rose-400"
                  title={activePlaylist ? 'このプレイリストから外す' : '曲を完全に削除'}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
