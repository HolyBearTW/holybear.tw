export type SurveySource = 'home' | 'result' | 'direct';

const invitationKey = 'holybear.survey.v1.hiddenUntil';

export const surveyHidden = () => {
  try {
    return Number(localStorage.getItem(invitationKey)) > Date.now();
  } catch {
    return false;
  }
};

export const rememberSurvey = (choice: 'later' | 'completed') => {
  const until = choice === 'completed' ? Infinity : Date.now() + 7 * 86_400_000;
  try {
    localStorage.setItem(invitationKey, String(until));
  } catch {
    // Private browsing may prevent persistence.
  }
};

export const trackSurvey = (source: SurveySource, event: 'impression' | 'click' | 'start') => {
  void fetch(`/api/survey/events?source=${source}&event=${event}`, {
    method: 'POST', keepalive: true, referrerPolicy: 'no-referrer',
  }).catch(() => undefined);
};
