import { useRefraction } from '@zakisheriff/liquid-glass';
import React from 'react';
import { Star, X } from 'lucide-react';
import { rememberSurvey, surveyHidden, trackSurvey } from '../surveyInvitation';

const SurveyForm = React.lazy(() => import('./SurveyForm'));

const SurveyCard = ({ source }: { source: 'home' | 'result' }) => {
  const [hidden, setHidden] = React.useState(surveyHidden);
  const [score, setScore] = React.useState<string | null>(null);
  const [highlight, setHighlight] = React.useState(0);
  const card = React.useRef<HTMLElement>(null);
  const invitation = React.useRef<HTMLButtonElement>(null);
  useRefraction(invitation, { kind: 'lens', bezel: 7, stretch: 0.65, dispersion: 0, zoom: 1.04 });
  const dialog = React.useRef<HTMLDialogElement>(null);
  const result = source === 'result';

  React.useEffect(() => {
    if (!card.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= 0.5) {
        trackSurvey(source, 'impression');
        observer.disconnect();
      }
    }, { threshold: 0.5 });
    observer.observe(card.current);
    const sync = () => setHidden(surveyHidden());
    window.addEventListener('storage', sync);
    return () => {
      observer.disconnect();
      window.removeEventListener('storage', sync);
    };
  }, [source, hidden]);

  const open = (value: string) => {
    trackSurvey(source, 'click');
    setScore(value);
    dialog.current?.showModal();
  };

  if (hidden && score === null) return null;
  return (
    <>
      <section ref={card} className="maple-survey-card" aria-labelledby="maple-survey-title">
        <div className="maple-survey-card-header">
          <div>
            <p className="maple-survey-eyebrow">約 1 分鐘 · 免登入 · 可匿名填寫</p>
            <h2 id="maple-survey-title">{result ? '這次的戰力分析，您滿意嗎？' : '戰力分析，您最想改善哪裡？'}</h2>
            <p className="maple-survey-description">{result ? '點星星開始填寫，送出前還能修改評分。' : '告訴我們您的使用體驗，幫助我們決定下一步要做什麼。'}</p>
          </div>
          {result ? (
            <div className="maple-survey-stars" role="group" aria-label="整體滿意度" onMouseLeave={() => setHighlight(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button type="button" data-no-glass="" key={n} aria-label={`評 ${n} 分並開啟問卷`} aria-haspopup="dialog"
                  onMouseEnter={() => setHighlight(n)} onFocus={() => setHighlight(n)} onBlur={() => setHighlight(0)}
                  onClick={() => open(String(n))}>
                  <Star size={25} fill={n <= highlight ? 'currentColor' : 'none'} />
                </button>
              ))}
            </div>
          ) : <button ref={invitation} type="button" className="maple-survey-toggle lg-glass" aria-haspopup="dialog" onClick={() => open('')}>填寫問卷 →</button>}
          <button data-no-glass className="maple-survey-close" type="button" aria-label="7 天內不再提醒" title="7 天內不再提醒"
            onClick={() => { rememberSurvey('later'); setHidden(true); }}><X size={18} /></button>
        </div>
      </section>
      <dialog ref={dialog} className="maple-survey-dialog" aria-labelledby="survey-dialog-title" onClose={() => setScore(null)}>
        <header>
          <strong id="survey-dialog-title">戰力分析使用體驗問卷</strong>
          <button type="button" data-no-glass="" className="maple-survey-close hover:opacity-70 focus-visible:outline-2" aria-label="關閉問卷" onClick={() => dialog.current?.close()}><X size={20} /></button>
        </header>
        {score !== null && (
          <React.Suspense fallback={<p role="status">正在載入問卷…</p>}>
            <SurveyForm source={source} initialScore={score} onCompleted={() => setHidden(true)} />
          </React.Suspense>
        )}
      </dialog>
    </>
  );
};

export default SurveyCard;
