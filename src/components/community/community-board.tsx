'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowRight, BookOpen, Heart, House, MessageCircle, Search, ShieldAlert, Sparkles } from 'lucide-react';
import { Link, useRouter } from '@/i18n/navigation';

type Post = {
  id: string;
  authorId: string;
  type: 'material' | 'room' | 'lost_found';
  title: string;
  description: string;
  course: string | null;
  year: number | null;
  meetingPlace: string | null;
  photoUrl: string | null;
  postStatus: string;
  lostFoundType: string | null;
  createdAt: string;
  author: { username: string; createdAt: string };
  answers: { body: string; createdAt: string; username: string; authorId: string }[];
};

export function CommunityBoard({
  posts,
  loggedIn,
  currentUserId,
}: {
  posts: Post[];
  loggedIn: boolean;
  currentUserId: string | null;
}) {
  const t = useTranslations('Community');
  const router = useRouter();
  const [busy, setBusy] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [notice, setNotice] = useState('');
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [likedPosts, setLikedPosts] = useState<Record<string, boolean>>({});
  const [commentsOpen, setCommentsOpen] = useState<Record<string, boolean>>({});

  async function download(id: string) {
    if (!loggedIn) {
      setNotice(t('loginDownload'));
      return;
    }

    setBusy(id);

    try {
      const response = await fetch(`/api/community/${id}/download`, {
        cache: 'no-store',
      });

      if (!response.ok) throw new Error();

      const file = await response.blob();
      const objectUrl = URL.createObjectURL(file);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = `chuobasket-material-${id.slice(0, 8)}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      setNotice(t('actionError'));
    } finally {
      setBusy('');
    }
  }

  async function answer(id: string) {
    if (!loggedIn) {
      setNotice(t('loginDownload'));
      return;
    }

    const body = (answerDrafts[id] ?? '').trim();
    if (body.length < 2) return;

    setBusy(id);

    try {
      const response = await fetch(`/api/community/${id}/answers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      });

      if (!response.ok) throw new Error();

      setAnswerDrafts((current) => ({ ...current, [id]: '' }));
      setNotice(t('answerReward'));
      router.refresh();
    } catch {
      setNotice(t('actionError'));
    } finally {
      setBusy('');
    }
  }

  async function removeOwnPost(id: string, found = false) {
    const message = found ? t('confirmFound') : t('confirmDeleteMaterial');
    if (!window.confirm(message)) return;
    setBusy(id);
    try {
      const response = await fetch(`/api/community/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error();
      setNotice(found ? t('foundRemoved') : t('deletedByOwner'));
      router.refresh();
    } catch {
      setNotice(t('actionError'));
    } finally {
      setBusy('');
    }
  }

  async function report(id: string) {
    if (!loggedIn) {
      setNotice(t('loginReport'));
      return;
    }

    setBusy(id);

    try {
      const response = await fetch(`/api/community/${id}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: 'other',
          details: 'Community post reported by user.',
        }),
      });

      if (!response.ok) throw new Error();

      setNotice(t('reportSuccess'));
    } catch {
      setNotice(t('actionError'));
    } finally {
      setBusy('');
    }
  }

  const visiblePosts = posts.filter((post) => {
    if (post.type !== 'material') return !courseFilter && !yearFilter;

    return (
      (!courseFilter ||
        (post.course ?? '').toLowerCase().includes(courseFilter.toLowerCase())) &&
      (!yearFilter || String(post.year ?? '') === yearFilter)
    );
  });

  const materialYears = Array.from(
    new Set(
      posts
        .filter((post) => post.type === 'material' && post.year)
        .map((post) => String(post.year)),
    ),
  )
    .sort()
    .reverse();

  const cards = [
    {
      type: 'material',
      title: t('materials'),
      description: t('materialsDescription'),
      Icon: BookOpen,
      href: '/community/new?type=material',
      cta: '+ Post Notes Free',
    },
    {
      type: 'room',
      title: t('rooms'),
      description: t('roomsDescription'),
      Icon: House,
      href: '/community/new?type=room',
      cta: '+ Post Room Free',
    },
    {
      type: 'lost_found',
      title: t('lostFound'),
      description: t('lostFoundDescription'),
      Icon: Search,
      href: '/community/new?type=lost_found',
      cta: '+ Report Item Free',
    },
  ];

  return (
    <div className="space-y-6">
      <header className="relative isolate overflow-hidden rounded-[1.6rem] bg-[#101D3A] px-5 py-6 text-white shadow-xl shadow-indigo-950/10 sm:px-8 sm:py-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 -z-10 size-64 rounded-full bg-cyan-400/20 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 left-1/3 -z-10 size-60 rounded-full bg-violet-500/25 blur-3xl" />
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.17em] text-cyan-100">
          <Sparkles className="size-3.5" />{t('eyebrow')}
        </div>
        <h1 className="mt-3 max-w-2xl text-2xl font-black leading-tight tracking-tight sm:text-3xl">{t('title')}</h1>
        <p className="mt-2 max-w-2xl text-xs leading-5 text-slate-300 sm:text-sm">{t('intro')}</p>
        <p className="mt-3 flex items-center gap-2 text-[9px] font-bold uppercase tracking-wider text-cyan-200"><span className="size-1.5 rounded-full bg-emerald-400" />{posts.length} {t('recentPosts')}</p>
      </header>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {cards.map(({ type, title, description, Icon, href, cta }) => (
          <Link
            className="group flex flex-col justify-between gap-3 rounded-[14px] border border-divider bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card-hover"
            href={href}
            key={type}
          >
            <span className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-100 text-brand-700 transition group-hover:bg-brand-700 group-hover:text-white">
                <Icon className="size-5" />
              </span>
              <h2 className="text-sm font-extrabold leading-5 text-ink">{title}</h2>
            </span>
            <p className="line-clamp-2 text-xs leading-5 text-ink-muted">{description}</p>
            <span className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-brand-700 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition group-hover:bg-brand-800 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2">
              {cta} <ArrowRight className="size-3.5" />
            </span>
          </Link>
        ))}
      </div>

      {notice && (
        <p
          aria-live="polite"
          className="rounded-xl border border-divider bg-emerald-50 p-3 text-sm text-emerald-800"
        >
          {notice}
        </p>
      )}

      <section className="space-y-4">
        <h2 className="text-xl font-extrabold">{t('recentPosts')}</h2>

        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-divider bg-white p-2 shadow-sm">
          <input
            aria-label={t('courseFilter')}
            className="min-w-0 rounded-xl border border-divider bg-slate-50 px-3 py-2.5 text-xs outline-none transition focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-500/10"
            onChange={(event) => setCourseFilter(event.target.value)}
            placeholder={t('courseFilter')}
            value={courseFilter}
          />

          <select
            aria-label={t('yearFilter')}
            className="min-w-0 rounded-xl border border-divider bg-white p-3 text-sm"
            onChange={(event) => setYearFilter(event.target.value)}
            value={yearFilter}
          >
            <option value="">{t('allYears')}</option>
            {materialYears.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>

        {visiblePosts.length === 0 ? (
          <p className="rounded-2xl border border-divider bg-white p-5 text-sm text-slate-500">
            {t('empty')}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visiblePosts.map((post) => {
              const commentsShown = commentsOpen[post.id] ?? true;

              return (
                <article
                  className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-divider bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card-hover"
                  key={post.id}
                >
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex flex-wrap items-center gap-1.5 text-[9px] font-extrabold uppercase tracking-wider">
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">{t(`types.${post.type}`)}</span>
                      {post.lostFoundType && (
                        <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-700">{t(post.lostFoundType)}</span>
                      )}
                      <span className={`rounded-full px-2 py-1 ${post.postStatus === 'resolved' ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-700'}`}>
                        {post.postStatus === 'resolved' ? t('resolved') : t('open')}
                      </span>
                    </div>

                    <h3 className="mt-2 line-clamp-2 text-sm font-extrabold leading-5 text-ink">{post.title}</h3>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {post.meetingPlace ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-divider bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-600">
                          📍 {post.meetingPlace}
                        </span>
                      ) : post.year ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-divider bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-600">
                          🎓 {t('year')} {post.year}
                        </span>
                      ) : null}
                      {post.course && (
                        <span className="rounded-full bg-brand-100 px-2 py-1 text-[10px] font-extrabold text-brand-800">
                          {post.course}
                        </span>
                      )}
                    </div>

                    {post.type === 'material' ? (
                      loggedIn ? (
                        <div className="mt-3 flex h-[84px] shrink-0 items-center gap-3 rounded-xl border border-[#1E293B] bg-[#0F172A] p-3">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-red-500 text-[10px] font-black tracking-wide text-white">
                            PDF
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-white">
                              chuobasket-material-{post.id.slice(0, 8)}.pdf
                            </p>
                            <p className="mt-0.5 truncate text-[10px] text-slate-400">
                              {post.course ? `${post.course} · ${t('year')} ${post.year} · ` : ''}PDF · Page 1
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <a
                              className="whitespace-nowrap rounded-full border border-[#1E293B] bg-white/5 px-3 py-2 text-[10px] font-extrabold text-slate-200 transition hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-slate-400"
                              href={`/api/community/${post.id}/download?preview=1`}
                              rel="noopener noreferrer"
                              target="_blank"
                            >
                              {t('previewPdf')}
                            </a>
                            <button
                              className="whitespace-nowrap rounded-full bg-brand-700 px-3 py-2 text-[10px] font-extrabold text-white transition hover:bg-brand-800 focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:opacity-50"
                              disabled={busy === post.id}
                              onClick={() => void download(post.id)}
                              type="button"
                            >
                              {busy === post.id ? t('working') : t('download')}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-3 flex h-[84px] shrink-0 items-center gap-3 rounded-xl border border-[#1E293B] bg-[#0F172A] p-3">
                          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-red-500 text-[10px] font-black tracking-wide text-white">
                            PDF
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-bold text-white">
                              chuobasket-material-{post.id.slice(0, 8)}.pdf
                            </p>
                            <p className="mt-0.5 truncate text-[10px] text-slate-400">{t('loginDownload')}</p>
                          </div>
                          <Link
                            className="shrink-0 whitespace-nowrap rounded-full bg-brand-700 px-3 py-2 text-[10px] font-extrabold text-white transition hover:bg-brand-800 focus:outline-none focus:ring-2 focus:ring-brand-500"
                            href="/login"
                          >
                            Log in
                          </Link>
                        </div>
                      )
                    ) : post.photoUrl ? (
                      <div className="relative mt-3 h-44 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img alt={t('postPhoto')} className="h-full w-full object-cover" loading="lazy" src={post.photoUrl} />
                      </div>
                    ) : null}

                    <p className="mt-2.5 line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-slate-600">
                      {post.description}
                    </p>

                    <div className="mt-3 rounded-xl bg-slate-50 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-extrabold text-slate-600">
                          {t('answers')} <span className="text-slate-400">({post.answers.length})</span>
                        </p>
                        {post.answers.some((item) => item.authorId === currentUserId) && (
                          <span className="rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-bold text-emerald-700">
                            {t('alreadyAnswered')}
                          </span>
                        )}
                      </div>
                      {commentsShown && (
                        <>
                          {post.answers.length > 0 && (
                            <div className="mt-2 space-y-2">
                              {post.answers.slice(0, 2).map((item, index) => (
                                <div className="rounded-lg bg-white px-2.5 py-2" key={`${post.id}-${index}`}>
                                  <p className="text-[10px] font-bold text-brand-700">@{item.username}</p>
                                  <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs leading-5 text-slate-600">{item.body}</p>
                                </div>
                              ))}
                            </div>
                          )}
                          {loggedIn && !post.answers.some((item) => item.authorId === currentUserId) ? (
                            <details className="mt-2 group/comment">
                              <summary className="cursor-pointer list-none rounded-full border border-brand-200 bg-white px-3 py-2 text-center text-[10px] font-extrabold text-brand-700 transition hover:bg-brand-50">
                                {t('answerPrompt')}
                              </summary>
                              <div className="mt-2 space-y-2">
                                <textarea
                                  className="min-h-20 w-full rounded-xl border border-divider bg-white p-2.5 text-xs outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/10"
                                  maxLength={2000}
                                  onChange={(event) => setAnswerDrafts((current) => ({ ...current, [post.id]: event.target.value }))}
                                  placeholder={t('answerPrompt')}
                                  value={answerDrafts[post.id] ?? ''}
                                />
                                <button className="w-full rounded-full bg-brand-700 px-3 py-2.5 text-[10px] font-extrabold text-white disabled:opacity-50" disabled={busy === post.id || !(answerDrafts[post.id] ?? '').trim()} onClick={() => void answer(post.id)} type="button">
                                  {busy === post.id ? t('working') : t('submitAnswer')}
                                </button>
                                <p className="text-[9px] leading-4 text-slate-400">{t('oneAnswerReward')}</p>
                              </div>
                            </details>
                          ) : !loggedIn ? (
                            <Link className="mt-2 inline-flex text-[10px] font-bold text-brand-700 underline" href="/login">{t('loginDownload')}</Link>
                          ) : null}
                        </>
                      )}
                    </div>

                    <div className="mt-auto pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-divider pt-2.5">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="truncate text-[10px] font-extrabold text-slate-600">@{post.author.username}</span>
                          <span className="shrink-0 text-[10px] text-slate-400">· {new Date(post.createdAt).toLocaleDateString()}</span>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            aria-pressed={Boolean(likedPosts[post.id])}
                            className="inline-flex items-center gap-1 rounded-full border border-divider bg-white px-2.5 py-1 text-[10px] font-extrabold text-slate-600 transition hover:border-rose-200 hover:text-rose-600"
                            onClick={() => setLikedPosts((current) => ({ ...current, [post.id]: !current[post.id] }))}
                            type="button"
                          >
                            <Heart className={`size-3.5 ${likedPosts[post.id] ? 'fill-rose-500 text-rose-500' : 'text-slate-400'}`} />
                            {likedPosts[post.id] ? 1 : 0}
                          </button>
                          <button
                            aria-expanded={commentsShown}
                            className="inline-flex items-center gap-1 rounded-full border border-divider bg-white px-2.5 py-1 text-[10px] font-extrabold text-slate-600 transition hover:border-brand-200 hover:text-brand-700"
                            onClick={() => setCommentsOpen((current) => ({ ...current, [post.id]: !(current[post.id] ?? true) }))}
                            type="button"
                          >
                            <MessageCircle className={`size-3.5 ${commentsShown ? 'text-brand-700' : 'text-slate-400'}`} />
                            {post.answers.length}
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
                        {post.authorId === currentUserId && post.type === 'material' && (
                          <button className="text-xs font-bold text-rose-700 underline" disabled={busy === post.id} onClick={() => void removeOwnPost(post.id)} type="button">
                            {t('deleteMyPdf')}
                          </button>
                        )}
                        {post.authorId === currentUserId && post.type === 'lost_found' && post.postStatus !== 'resolved' && (
                          <button className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-extrabold text-emerald-700" disabled={busy === post.id} onClick={() => void removeOwnPost(post.id, true)} type="button">
                            {t('foundIt')}
                          </button>
                        )}
                        {post.authorId !== currentUserId && <button
                          className="text-xs font-semibold text-slate-600 underline"
                          disabled={busy === post.id}
                          onClick={() => void report(post.id)}
                          type="button"
                        >
                          <ShieldAlert className="mr-1 inline h-3.5 w-3.5" />
                          {t('report')}
                        </button>}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}