import { useState } from 'react';
import { meals, reports } from '../services/api';
import { isLimitError, openPaywall } from '../services/paywall';
import { useTranslation } from '../i18n';

/** Calorize Pro: three meals that fit the calories left today, each loggable with one tap. */
export default function MealIdeas({ onLogged }) {
  const { t } = useTranslation();
  const [state, setState] = useState({ status: 'idle' });
  const [logging, setLogging] = useState(null);

  const load = async () => {
    setState({ status: 'loading' });
    try {
      const { ideas } = await reports.mealIdeas();
      setState({ status: 'ready', ideas });
    } catch (err) {
      // `limit: 0` means the plan doesn't include it; otherwise today's ideas are used up
      if (isLimitError(err) && err.data.limit === 0) {
        openPaywall('mealIdeas');
        setState({ status: 'idle' });
      } else {
        setState({ status: 'error', message: err.message });
      }
    }
  };

  const log = async (idea, i) => {
    setLogging(i);
    try {
      await meals.manual(idea);
      setState({ status: 'idle' });
      onLogged();
    } catch (err) {
      setState({ status: 'error', message: err.message });
    } finally {
      setLogging(null);
    }
  };

  return (
    <div className="meal-ideas">
      <button type="button" className="meal-ideas-btn" onClick={load} disabled={state.status === 'loading'}>
        {state.status === 'loading' ? t('mealIdeas.loading') : t('mealIdeas.button')}
        <span className="voice-pro-badge">PRO</span>
      </button>
      {state.status === 'error' && <p role="alert" className="meal-ideas-note">{state.message}</p>}
      {state.status === 'ready' && (state.ideas.length === 0
        ? <p className="meal-ideas-note">{t('mealIdeas.full')}</p>
        : (
          <ul>
            {state.ideas.map((idea, i) => (
              <li key={idea.name}>
                <div>
                  <strong>{idea.name}</strong>
                  <span>{idea.calories} {t('common.kcal')}, P {idea.proteinG} g, C {idea.carbsG} g, F {idea.fatG} g</span>
                </div>
                <button type="button" className="btn btn-secondary" disabled={logging !== null} onClick={() => log(idea, i)}>
                  {logging === i ? t('common.adding') : t('mealIdeas.log')}
                </button>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
