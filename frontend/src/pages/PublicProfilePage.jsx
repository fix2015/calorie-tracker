import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { publicApi, messagesApi } from '../services/api';
import { useAuth } from '../services/AuthContext';
import { useInfiniteScroll } from '../services/useInfiniteScroll';
import { publicUrl, shareText } from '../services/share';
import { photoSrc } from '../services/photoUrl';
import { useTranslation } from '../i18n';
import PublicMealDetailModal from '../components/PublicMealDetailModal';
import FollowListModal from '../components/FollowListModal';
import SampleBadge from '../components/SampleBadge';
import { ReportButton } from '../components/ReportSheet';

function formatDayLabel(dateStr, t) {
  const d = new Date(dateStr);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return t('common.today');
  if (d.toDateString() === yesterday.toDateString()) return t('common.yesterday');
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function groupMealsByDay(meals) {
  const groups = [];
  let current = null;

  for (const meal of meals) {
    const day = new Date(meal.consumedAt).toDateString();
    if (!current || current.key !== day) {
      current = { key: day, date: meal.consumedAt, meals: [] };
      groups.push(current);
    }
    current.meals.push(meal);
  }

  return groups;
}

// Keyed by username so navigating between profiles starts from fresh state
export default function PublicProfilePage() {
  const { username } = useParams();
  return <PublicProfileView key={username} username={username} />;
}

function PublicProfileView({ username }) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [meals, setMeals] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [selectedMeal, setSelectedMeal] = useState(null);
  const [shareMsg, setShareMsg] = useState('');
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [followListType, setFollowListType] = useState(null);
  const [canSeeMeals, setCanSeeMeals] = useState(true);

  useEffect(() => {
    publicApi.getProfile(username).then((data) => {
      setProfile(data);
      setIsFollowing(data.isFollowing || false);
      setFollowersCount(data._count?.followers || 0);
      setCanSeeMeals(data.canSeeMeals !== false);
      publicApi.getMeals(username, null, 18).then((mealsData) => {
        setMeals(mealsData.meals);
        setNextCursor(mealsData.nextCursor);
      }).catch(() => {});
      setLoading(false);
      // Deep link: open meal modal from URL param
      const mealParam = searchParams.get('meal');
      if (mealParam) setSelectedMeal({ id: mealParam });
    }).catch(() => {
      setNotFound(true);
      setLoading(false);
    });
  }, [username]);

  const fetchMore = useCallback(() => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    publicApi.getMeals(username, nextCursor, 18).then((data) => {
      setMeals((prev) => [...prev, ...data.meals]);
      setNextCursor(data.nextCursor);
      setLoadingMore(false);
    }).catch(() => setLoadingMore(false));
  }, [username, nextCursor, loadingMore]);

  const sentinelRef = useInfiniteScroll(fetchMore, !!nextCursor && !loadingMore);

  const dayGroups = useMemo(() => groupMealsByDay(meals), [meals]);

  const handleShare = useCallback(async () => {
    if (!profile) return;
    const text = [
      `Check out ${profile.name}'s nutrition log`,
      profile.bio || '',
      '',
      publicUrl(`/u/${profile.username}`),
    ].filter(Boolean).join('\n');
    const result = await shareText(text, `${profile.name}'s Profile`);
    if (result === 'copied') {
      setShareMsg(t('common.linkCopied'));
      setTimeout(() => setShareMsg(''), 2000);
    }
  }, [profile]);

  if (loading) {
    return (
      <div className="page" style={{ display: 'flex', justifyContent: 'center', paddingTop: 'var(--space-xl)' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="page" style={{ textAlign: 'center', paddingTop: 'var(--space-xl)' }}>
        <h2>{t('publicProfile.notFound')}</h2>
        <p style={{ color: 'var(--color-text-secondary)' }}>{t('publicProfile.privateOrNotExist')}</p>
        <Link to="/" className="btn btn-primary" style={{ marginTop: 'var(--space-md)', display: 'inline-block' }}>{t('publicProfile.goHome')}</Link>
      </div>
    );
  }

  const initial = profile.name ? profile.name.charAt(0).toUpperCase() : '?';

  return (
    <div className="page public-profile-page" style={{ maxWidth: 700, margin: '0 auto' }}>
      {currentUser && (
        <div style={{ marginBottom: 'var(--space-md)' }}>
          <Link to="/" className="back-link" style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-primary)' }}>&larr; {t('publicProfile.backToApp')}</Link>
        </div>
      )}

      <div className="public-profile-header">
        {profile.avatarUrl ? (
          <img src={photoSrc(profile.avatarUrl)} alt={profile.name} className="public-avatar" />
        ) : (
          <div className="public-avatar-placeholder">{initial}</div>
        )}
        <h1 style={{ margin: '0 0 var(--space-xs)', fontSize: 'var(--font-size-xl)' }}>{profile.name}<SampleBadge user={profile} /></h1>
        <p style={{ margin: 0, fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>@{profile.username}</p>
        {profile.isDemo && (
          <p style={{ margin: 'var(--space-xs) 0 0', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)' }}>
            {t('sample.account')} · {t('sample.tooltip')}
          </p>
        )}

        <div className="profile-stats">
          <span><strong>{profile._count?.meals || 0}</strong> {t('publicProfile.mealsCount')}</span>
          <button className="profile-stat-btn" onClick={() => setFollowListType('followers')}>
            <strong>{followersCount}</strong> {t('publicProfile.followersCount')}
          </button>
          <button className="profile-stat-btn" onClick={() => setFollowListType('following')}>
            <strong>{profile._count?.following || 0}</strong> {t('publicProfile.followingCount')}
          </button>
        </div>

        {profile.bio && <p className="public-bio">{profile.bio}</p>}

        {profile.isPublic === false && (
          <p className="profile-private-note">{t('publicProfile.onlyYou')} <Link to="/profile">{t('publicProfile.changePrivacy')}</Link></p>
        )}

        <div className="profile-actions-row">
          {currentUser && currentUser.id !== profile.id && !profile.isDemo && (
            <>
              <button aria-label={isFollowing ? t('common.following') : t('common.follow')} aria-pressed={isFollowing}
                className={`action-icon-btn action-icon-follow${isFollowing ? ' following' : ''}`}
                title={isFollowing ? t('common.following') : t('common.follow')}
                onClick={async () => {
                  try {
                    const res = await publicApi.follow(profile.username);
                    setIsFollowing(res.following);
                    setFollowersCount(res.followersCount);
                  } catch { /* ignore */ }
                }}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  {isFollowing && <polyline points="16 11 18 13 22 9" />}
                  {!isFollowing && <><line x1="19" y1="8" x2="19" y2="14" /><line x1="16" y1="11" x2="22" y2="11" /></>}
                </svg>
              </button>
              <button aria-label={t('publicProfile.message')}
                className="action-icon-btn action-icon-message"
                title={t('publicProfile.message')}
                onClick={async () => {
                  try {
                    const conv = await messagesApi.start(profile.id);
                    navigate(`/messages/${conv.id}`);
                  } catch { /* ignore */ }
                }}
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  <circle cx="9" cy="10" r="1" fill="currentColor" stroke="none" />
                  <circle cx="12" cy="10" r="1" fill="currentColor" stroke="none" />
                  <circle cx="15" cy="10" r="1" fill="currentColor" stroke="none" />
                </svg>
              </button>
            </>
          )}
          {!currentUser && !profile.isDemo && (
            <>
              <Link aria-label={t('common.follow')} to="/login" className="action-icon-btn action-icon-follow" title={t('common.follow')}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" />
                  <line x1="19" y1="8" x2="19" y2="14" /><line x1="16" y1="11" x2="22" y2="11" />
                </svg>
              </Link>
              <Link aria-label={t('publicProfile.message')} to="/login" className="action-icon-btn action-icon-message" title={t('publicProfile.message')}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  <circle cx="9" cy="10" r="1" fill="currentColor" stroke="none" />
                  <circle cx="12" cy="10" r="1" fill="currentColor" stroke="none" />
                  <circle cx="15" cy="10" r="1" fill="currentColor" stroke="none" />
                </svg>
              </Link>
            </>
          )}
          {profile.isPublic !== false && <button aria-label={t('common.share')} className="action-icon-btn action-icon-share" title={t('common.share')} onClick={handleShare}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
              <polyline points="16 6 12 2 8 6" />
              <line x1="12" y1="2" x2="12" y2="15" />
            </svg>
          </button>}
          {currentUser && currentUser.id !== profile.id && (
            <button
              className="action-icon-btn action-icon-block"
              title={t('publicProfile.block')}
              aria-label={t('publicProfile.block')}
              onClick={async () => {
                if (!window.confirm(t('publicProfile.blockConfirm'))) return;
                try {
                  await publicApi.blockUser(profile.username);
                } catch { /* ignore */ }
              }}
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
              </svg>
            </button>
          )}
          {currentUser && currentUser.id !== profile.id && (
            <ReportButton targetType="USER" targetId={profile.id} variant="icon" className="action-icon-btn action-icon-report" />
          )}
        </div>
        {shareMsg && <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-success)', marginTop: 'var(--space-sm)' }}>{shareMsg}</p>}
      </div>

      {!canSeeMeals ? (
        <div style={{ textAlign: 'center', padding: 'var(--space-2xl) 0', color: 'var(--color-text-secondary)' }}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ opacity: 0.4, marginBottom: 'var(--space-md)' }}><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          <p style={{ fontWeight: 600 }}>{t('publicProfile.privateAccount')}</p>
          <p style={{ fontSize: 'var(--font-size-sm)' }}>{t('publicProfile.followToSee')}</p>
        </div>
      ) : meals.length === 0 && !loadingMore ? (
        <p style={{ textAlign: 'center', color: 'var(--color-text-secondary)', padding: 'var(--space-xl) 0' }}>
          {t('publicProfile.noMealsYet')}
        </p>
      ) : (
        <>
          {dayGroups.map((group) => {
            const dayKcal = group.meals.reduce((sum, m) => sum + (m.calories || 0), 0);
            const dayProtein = group.meals.reduce((sum, m) => sum + (m.proteinG || 0), 0);
            const dayCarbs = group.meals.reduce((sum, m) => sum + (m.carbsG || 0), 0);
            const dayFat = group.meals.reduce((sum, m) => sum + (m.fatG || 0), 0);
            const isOwn = currentUser && profile && currentUser.id === profile.id;
            const target = isOwn ? (currentUser.dailyCalorieTarget || 2000) : null;
            const ratio = target ? Math.min(dayKcal / target, 1) : null;

            return (
            <div key={group.key} className="day-group">
              <div className="day-group-header">
                <span>{formatDayLabel(group.date, t)}</span>
                <span style={{ fontWeight: 600, color: 'var(--color-primary)' }}>{dayKcal} {t('common.kcal')}</span>
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-md)', fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', marginBottom: 'var(--space-sm)', padding: '0 var(--space-xs)' }}>
                <span>P: {Math.round(dayProtein)}g</span>
                <span>C: {Math.round(dayCarbs)}g</span>
                <span>F: {Math.round(dayFat)}g</span>
                <span>{group.meals.length} {group.meals.length !== 1 ? t('publicProfile.meals') : t('publicProfile.meal')}</span>
              </div>
              {ratio !== null && (
                <div style={{ height: 4, borderRadius: 2, background: 'var(--color-border)', marginBottom: 'var(--space-sm)', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${ratio * 100}%`, background: ratio >= 1 ? 'var(--color-danger)' : 'var(--color-primary)', borderRadius: 2, transition: 'width 0.3s' }} />
                </div>
              )}
              <div className="meal-grid">
                {group.meals.map((meal) => (
                  <div key={meal.id} className="meal-tile" onClick={() => setSelectedMeal(meal)}>
                    {meal.photoUrl ? (
                      <>
                        <img src={photoSrc(meal.photoUrl)} alt={meal.name} loading="lazy" />
                        <div className="meal-tile-overlay">
                          <span>{meal.name}</span>
                          <span style={{ float: 'right' }}>{meal.calories} {t('common.kcal')}</span>
                        </div>
                      </>
                    ) : (
                      <div className="meal-tile-placeholder">
                        <span className="meal-tile-name">{meal.name}</span>
                        <span className="meal-tile-cals">{meal.calories} {t('common.kcal')}</span>
                      </div>
                    )}
                    {(meal._count?.likes > 0 || meal._count?.comments > 0) && (
                      <div className="meal-tile-engagement">
                        {meal._count.likes > 0 && <span>&#x2764; {meal._count.likes}</span>}
                        {meal._count.comments > 0 && <span>&#x1F4AC; {meal._count.comments}</span>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
          })}
          {loadingMore && (
            <div style={{ textAlign: 'center', padding: 'var(--space-lg)' }}>
              <div className="spinner"></div>
            </div>
          )}
          <div ref={sentinelRef} className="scroll-sentinel" />
        </>
      )}

      {selectedMeal && (
        <PublicMealDetailModal
          mealId={selectedMeal.id}
          username={profile.username}
          onClose={() => { setSelectedMeal(null); searchParams.delete('meal'); setSearchParams(searchParams); }}
          onDeleted={(id) => setMeals((prev) => prev.filter(m => m.id !== id))}
        />
      )}

      {followListType && (
        <FollowListModal
          username={profile.username}
          type={followListType}
          onClose={() => setFollowListType(null)}
        />
      )}
    </div>
  );
}
