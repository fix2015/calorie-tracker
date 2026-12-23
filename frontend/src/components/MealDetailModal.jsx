import { useState, useEffect } from 'react';
import { meals } from '../services/api';
import { buildMealShareText, prepareShareImage, shareText } from '../services/share';
import { photoSrc } from '../services/photoUrl';
import { useTranslation } from '../i18n';
import { useAuth } from '../services/AuthContext';

export default function MealDetailModal({ meal, onClose, onUpdated }) {
  const { t } = useTranslation();
  useEffect(() => { if (meal.photoUrl) prepareShareImage(photoSrc(meal.photoUrl)); }, [meal.photoUrl]);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    name: meal.name,
    calories: meal.calories,
    proteinG: meal.proteinG,
    carbsG: meal.carbsG,
    fatG: meal.fatG,
    description: meal.description || '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { user } = useAuth();
  const [mealPublic, setMealPublic] = useState(meal.isPublic !== false);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const handleUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await meals.update(meal.id, {
        name: form.name,
        calories: Number(form.calories),
        proteinG: Number(form.proteinG),
        carbsG: Number(form.carbsG),
        fatG: Number(form.fatG),
        description: form.description,
      });
      onUpdated();
    } catch (err) {
      setError(err.message || t('mealDetail.updateFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(t('mealDetail.deleteMealConfirm'))) return;
    setLoading(true);
    try {
      await meals.remove(meal.id);
      onUpdated();
    } catch (err) {
      setError(err.message || t('mealDetail.deleteFailed'));
    } finally {
      setLoading(false);
    }
  };

  const time = new Date(meal.consumedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const date = new Date(meal.consumedAt).toLocaleDateString();

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 500 }}>
        <button aria-label={t('a11y.close')} className="modal-close" onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>

        {/* Photo */}
        {meal.photoUrl && (
          <img className="modal-hero" src={photoSrc(meal.photoUrl)} alt={meal.name} />
        )}

        {!editing ? (
          <>
            {/* Detail view */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 'var(--space-sm)', marginBottom: 'var(--space-sm)' }}>
              <div style={{ minWidth: 0 }}>
                <h2 style={{ marginBottom: 2 }}>{meal.name}</h2>
                <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
                  {date} at {time}
                  {meal.source === 'photo_ai' && (
                    <span style={{ color: 'var(--color-primary)', marginLeft: 8 }}>📷 {t('mealDetail.aiScanned')}</span>
                  )}
                </p>
              </div>
              <span style={{ fontSize: 'var(--font-size-xl)', fontWeight: 700, color: 'var(--color-primary)', whiteSpace: 'nowrap' }}>
                {meal.calories} {t('common.kcal')}
              </span>
            </div>

            {meal.aiConfidence != null && (
              <p style={{
                fontSize: 'var(--font-size-xs)',
                color: meal.aiConfidence > 0.7 ? 'var(--color-success)' : 'var(--color-warning)',
                marginBottom: 'var(--space-md)',
              }}>
                {t('mealDetail.aiConfidence', Math.round(meal.aiConfidence * 100))}
              </p>
            )}

            <div className="macro-bar" style={{ marginBottom: 'var(--space-lg)' }}>
              <div className="macro-item">
                <span className="macro-value">{Math.round(meal.proteinG)}g</span>
                <span className="macro-label">{t('common.protein')}</span>
              </div>
              <div className="macro-item">
                <span className="macro-value">{Math.round(meal.carbsG)}g</span>
                <span className="macro-label">{t('common.carbs')}</span>
              </div>
              <div className="macro-item">
                <span className="macro-value">{Math.round(meal.fatG)}g</span>
                <span className="macro-label">{t('common.fat')}</span>
              </div>
            </div>

            {meal.description && (
              <div style={{ marginBottom: 'var(--space-md)', padding: 'var(--space-sm) var(--space-md)', background: 'var(--color-bg)', borderRadius: 'var(--radius-md)', fontSize: 'var(--font-size-sm)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                {meal.description}
              </div>
            )}

            {/* With a private profile nobody sees any meal, so there is nothing to switch */}
            {user?.isPublic && <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-sm)', padding: 'var(--space-sm) 0', borderTop: '1px solid var(--color-border)' }}>
              <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
                {mealPublic ? t('mealDetail.visibleOnPublic') : t('mealDetail.hiddenFromPublic')}
              </span>
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={mealPublic}
                  onChange={async (e) => {
                    const val = e.target.checked;
                    setMealPublic(val);
                    try {
                      await meals.update(meal.id, {
                        name: meal.name,
                        calories: meal.calories,
                        proteinG: meal.proteinG,
                        carbsG: meal.carbsG,
                        fatG: meal.fatG,
                        isPublic: val,
                      });
                      onUpdated();
                    } catch { setMealPublic(!val); }
                  }}
                />
                <span className="toggle-slider"></span>
              </label>
            </div>}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
              <button className="action-btn action-btn-follow" style={{ flex: '1 1 auto', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }} onClick={() => setEditing(true)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                {t('common.edit')}
              </button>
              <button className="action-btn action-btn-message" style={{ flex: '1 1 auto', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }} onClick={async () => {
                const text = buildMealShareText(meal);
                const imgUrl = meal.photoUrl ? photoSrc(meal.photoUrl) : null;
                const result = await shareText(text, meal.name, imgUrl);
                if (result === 'copied') alert(t('common.copiedToClipboard'));
              }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                {t('common.share')}
              </button>
              <button className="action-btn" style={{ flex: '1 1 auto', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: '#FEE2E2', color: '#DC2626' }} onClick={handleDelete} disabled={loading}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                {t('common.delete')}
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Edit form */}
            <h2 style={{ marginBottom: 'var(--space-md)' }}>{t('mealDetail.editMeal')}</h2>
            <p className={`error-text${error ? ' visible' : ''}`} style={{ marginBottom: error ? 'var(--space-sm)' : 0 }}><span>{error}</span></p>
            <form onSubmit={handleUpdate} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)' }}>
              <div className="form-group">
                <label>{t('common.name')}</label>
                <input type="text" value={form.name} onChange={set('name')} required />
              </div>
              <div className="form-group">
                <label>{t('common.calories')}</label>
                <input type="number" value={form.calories} onChange={set('calories')} required min="0" />
              </div>
              <div className="grid-3">
                <div className="form-group">
                  <label>{t('common.proteinG')}</label>
                  <input type="number" value={form.proteinG} onChange={set('proteinG')} min="0" />
                </div>
                <div className="form-group">
                  <label>{t('common.carbsG')}</label>
                  <input type="number" value={form.carbsG} onChange={set('carbsG')} min="0" />
                </div>
                <div className="form-group">
                  <label>{t('common.fatG')}</label>
                  <input type="number" value={form.fatG} onChange={set('fatG')} min="0" />
                </div>
              </div>
              <div className="form-group">
                <label>{t('mealDetail.recipeNotes')}</label>
                <textarea
                  value={form.description}
                  onChange={set('description')}
                  placeholder={t('mealDetail.recipePlaceholder')}
                  rows={3}
                  style={{ resize: 'vertical' }}
                />
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setEditing(false)}>
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={loading}>
                  {loading ? t('common.saving') : `✓ ${t('common.save')}`}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
