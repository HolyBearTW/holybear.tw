import { useFullCharacterImage } from '../hooks/useFullCharacterImage';
import React from 'react';
import { Check, Download, Image as ImageIcon, Loader2, QrCode } from 'lucide-react';
import GlassModalDialog, { GlassModalCloseButton } from './GlassModalDialog';
import CharacterShareCard, { type CharacterCardResourceState } from './CharacterShareCard';
import { fetchHolyBearCharacterRank, type HolyBearCharacterRank } from '../services/holyBearService';
import {
  buildCharacterShareUrl,
  CHARACTER_CARD_EXPORT_SCALE,
  CHARACTER_CARD_HEIGHT,
  CHARACTER_CARD_WIDTH,
  sanitizeCharacterCardFilename,
} from '../services/shareCard';
import type { DashboardData } from '../types';

interface CharacterCardModalProps {
  data: DashboardData;
  characterImage: string;
  sourceRef?: React.RefObject<HTMLElement | null>;
  onClose: () => void;
}

const waitForCardAssets = async (node: HTMLElement) => {
  if (typeof document !== 'undefined' && document.fonts) await document.fonts.ready;
  const images = Array.from(node.querySelectorAll('img'));
  await Promise.all(images.map(async (image) => {
    if (!image.complete) await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        image.removeEventListener('load', finish);
        image.removeEventListener('error', finish);
        resolve();
      };
      image.addEventListener('load', finish, { once: true });
      image.addEventListener('error', finish, { once: true });
      // A cached response may complete between the initial check and listener
      // registration. Re-check immediately so export cannot wait forever.
      if (image.complete) finish();
    });
    if (image.complete && image.naturalWidth > 0 && typeof image.decode === 'function') {
      await image.decode().catch(() => undefined);
    }
  }));
};

const CharacterCardModal: React.FC<CharacterCardModalProps> = ({ data, characterImage, sourceRef, onClose }) => {
  const characterFigure = useFullCharacterImage(characterImage);
  const cardRef = React.useRef<HTMLDivElement>(null);
  const previewRef = React.useRef<HTMLDivElement>(null);
  const [previewScale, setPreviewScale] = React.useState(0.5);
  const [showQrCode, setShowQrCode] = React.useState(false);
  const [rank, setRank] = React.useState<HolyBearCharacterRank | null>(null);
  const [resourceState, setResourceState] = React.useState<CharacterCardResourceState>('loading');
  const [exporting, setExporting] = React.useState(false);
  const [downloaded, setDownloaded] = React.useState(false);
  const [exportError, setExportError] = React.useState<string | null>(null);
  const characterName = data.basic.character_name;
  const shareUrl = React.useMemo(() => buildCharacterShareUrl(characterName), [characterName]);

  React.useEffect(() => {
    let active = true;
    setRank(null);
    fetchHolyBearCharacterRank(characterName)
      .then((result) => {
        if (active) setRank(result);
      })
      .catch(() => {
        if (active) setRank(null);
      });
    return () => {
      active = false;
    };
  }, [characterName]);

  React.useLayoutEffect(() => {
    const preview = previewRef.current!;
    const updateScale = () => {
      setPreviewScale(Math.min(1, preview.clientWidth / CHARACTER_CARD_WIDTH, preview.clientHeight / CHARACTER_CARD_HEIGHT));
    };
    updateScale();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScale) : null;
    observer?.observe(preview);
    window.addEventListener('resize', updateScale);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, []);

  React.useEffect(() => {
    setDownloaded(false);
    setExportError(null);
  }, [characterName, showQrCode]);

  const handleDownload = async () => {
    const card = cardRef.current;
    if (!card || resourceState !== 'ready' || exporting) return;
    setExporting(true);
    setDownloaded(false);
    setExportError(null);
    try {
      await waitForCardAssets(card);
      const { domToPng } = await import('modern-screenshot');
      const png = await domToPng(card, {
        width: CHARACTER_CARD_WIDTH,
        height: CHARACTER_CARD_HEIGHT,
        scale: CHARACTER_CARD_EXPORT_SCALE,
        backgroundColor: null,
        timeout: 30_000,
        fetch: { requestInit: { cache: 'force-cache', mode: 'cors' } },
      });
      const link = document.createElement('a');
      link.download = sanitizeCharacterCardFilename(characterName);
      link.href = png;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setDownloaded(true);
    } catch (error) {
      console.error('[CharacterCard] PNG export failed', error);
      setExportError('圖卡匯出失敗，請確認圖片已載入後再試一次。');
    } finally {
      setExporting(false);
    }
  };

  const preparing = resourceState === 'loading';
  const backgroundMissing = resourceState === 'background-missing';

  return (
    <GlassModalDialog
      sourceRef={sourceRef}
      variant="tool"
      ariaLabelledBy="character-card-modal-title"
      maxWidth="72rem"
      dialogClassName="maple-character-card-modal"
      onClose={onClose}
    >
      <header className="maple-ui-header maple-character-card-modal-header flex shrink-0 items-center justify-between gap-4 border-b px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h2 id="character-card-modal-title" className="maple-ui-title maple-character-card-modal-title flex items-center gap-2 text-base font-black sm:text-lg">
            <ImageIcon className="maple-ui-accent h-5 w-5 shrink-0" aria-hidden="true" />
            生成角色圖卡
          </h2>
          <p className="maple-ui-subtitle maple-character-card-modal-subtitle mt-0.5 truncate text-xs">{characterName} · 1440 × 1080 PNG</p>
        </div>
        <GlassModalCloseButton label="關閉角色圖卡視窗" className="maple-character-card-modal-close p-2" />
      </header>

      <div className="maple-ui-body-sub maple-character-card-modal-body flex min-h-0 flex-1 flex-col overflow-y-auto p-3 sm:p-5">
        <div
          ref={previewRef}
          className="maple-character-card-preview relative min-h-0 w-full"
          style={{ aspectRatio: `${CHARACTER_CARD_WIDTH} / ${CHARACTER_CARD_HEIGHT}` }}
        >
          <div
            className="absolute inset-0 m-auto overflow-hidden rounded-xl bg-[#071323] ring-1 ring-slate-700/60"
            style={{ width: CHARACTER_CARD_WIDTH * previewScale, height: CHARACTER_CARD_HEIGHT * previewScale }}
          >
            <div style={{ transform: `scale(${previewScale})`, transformOrigin: 'top left' }}>
              <CharacterShareCard
                key={characterName}
                ref={cardRef}
                data={data}
                characterImage={characterImage}
                characterFigure={characterFigure}
                shareUrl={shareUrl}
                showQrCode={showQrCode}
                rank={rank}
                onResourceStateChange={setResourceState}
              />
            </div>
          </div>
        </div>

        {backgroundMissing && (
          <div className="maple-ui-callout maple-ui-callout-warn mx-auto mt-3 max-w-2xl px-4 py-3 text-sm" role="alert">
            找不到故事書背景檔：<code className="ml-1 font-mono">/public/maplestory/share-card/night-storybook.png</code>
          </div>
        )}
        {exportError && (
          <div className="maple-ui-callout maple-ui-callout-danger mx-auto mt-3 max-w-2xl px-4 py-3 text-sm" role="alert">
            {exportError}
          </div>
        )}
      </div>

      <footer className="maple-ui-footer maple-character-card-modal-footer flex shrink-0 flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
        <button
          type="button"
          role="switch"
          aria-checked={showQrCode}
          aria-label="在角色圖卡上顯示 QR Code"
          onClick={() => setShowQrCode((current) => !current)}
          className={`${showQrCode ? 'maple-ui-btn-active' : 'maple-ui-btn'} maple-character-card-qr-toggle inline-flex min-h-10 items-center justify-center gap-2 px-4 py-2 text-sm font-bold`}
        >
          {showQrCode ? <Check className="h-4 w-4" aria-hidden="true" /> : <QrCode className="h-4 w-4" aria-hidden="true" />}
          顯示 QR Code
        </button>

        <button
          type="button"
          onClick={handleDownload}
          disabled={preparing || backgroundMissing || exporting}
          aria-label={`下載 ${characterName} 角色圖卡 PNG`}
          className="maple-ui-btn-primary maple-character-card-download inline-flex min-h-11 items-center justify-center gap-2 px-5 py-2.5 text-sm font-black disabled:cursor-not-allowed disabled:opacity-55"
        >
          {exporting || preparing ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : downloaded ? <Check className="h-4 w-4" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
          {backgroundMissing ? '背景圖尚未就緒' : exporting ? '正在生成 PNG…' : preparing ? '圖卡準備中…' : downloaded ? '已下載，可再次下載' : '下載 PNG'}
        </button>
      </footer>
    </GlassModalDialog>
  );
};

export default CharacterCardModal;
